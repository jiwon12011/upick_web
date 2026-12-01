// geo.js — 벡터/slerp/카메라 순수 수학. DOM·캔버스 의존 없음.
// 좌표계: 단위구, y=북극, lon0=+z, lon90=+x. 뷰: x 오른쪽, y 위, z 관찰자 쪽.

export const TAU = Math.PI * 2;
export const D2R = Math.PI / 180;

export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export const easeInOutQuad = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
/** 각도 차이를 (-π, π] 로 */
export const wrapPi = (a) => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };

export function llToVec(lat, lon, out, o = 0) {
  const la = lat * D2R, lo = lon * D2R, c = Math.cos(la);
  out[o] = c * Math.sin(lo); out[o + 1] = Math.sin(la); out[o + 2] = c * Math.cos(lo);
  return out;
}

export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** 단위벡터 slerp. Ω<1e-4 면 선형 보간 후 정규화(0 나눗셈 가드). out 은 a/b 와 달라야 한다. */
export function slerp3(a, b, t, out) {
  const d = clamp(dot3(a, b), -1, 1), w = Math.acos(d);
  let k1, k2;
  if (w < 1e-4) { k1 = 1 - t; k2 = t; }
  else { const s = Math.sin(w); k1 = Math.sin((1 - t) * w) / s; k2 = Math.sin(t * w) / s; }
  const x = a[0] * k1 + b[0] * k2, y = a[1] * k1 + b[1] * k2, z = a[2] * k1 + b[2] * k2;
  if (w < 1e-4) { const l = Math.hypot(x, y, z) || 1; out[0] = x / l; out[1] = y / l; out[2] = z / l; }
  else { out[0] = x; out[1] = y; out[2] = z; }
  return out;
}

/** a→b 대권 아크(반경 방향으로 h*sin(πt) 만큼 띄움). 초기화 때만 호출. */
export function makeArc(a, b, h, n) {
  const out = new Float32Array((n + 1) * 3), tmp = new Float64Array(3);
  for (let i = 0; i <= n; i++) {
    const t = i / n; slerp3(a, b, t, tmp);
    const r = 1 + h * Math.sin(Math.PI * t);
    out[i * 3] = tmp[0] * r; out[i * 3 + 1] = tmp[1] * r; out[i * 3 + 2] = tmp[2] * r;
  }
  return out;
}

/** 점 c 의 접평면 직교 기저 e1(동),e2(북) (링 그리기용) */
export function tangentBasis(c, e1, e2) {
  let x = c[2], z = -c[0];
  let l = Math.hypot(x, z);
  if (l < 1e-6) { x = 1; z = 0; l = 1; }
  e1[0] = x / l; e1[1] = 0; e1[2] = z / l;
  e2[0] = c[1] * e1[2] - c[2] * e1[1];
  e2[1] = c[2] * e1[0] - c[0] * e1[2];
  e2[2] = c[0] * e1[1] - c[1] * e1[0];
  return e1;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64I = new Int8Array(128).fill(-1);
for (let i = 0; i < 64; i++) B64I[B64.charCodeAt(i)] = i;

/** land.js 문자열(점당 4글자) → Float32Array xyz. 초기화 때 1회. */
export function decodeLandDots(str) {
  const n = (str.length / 4) | 0, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const j = i * 4;
    const v = (B64I[str.charCodeAt(j)] << 18) | (B64I[str.charCodeAt(j + 1)] << 12) | (B64I[str.charCodeAt(j + 2)] << 6) | B64I[str.charCodeAt(j + 3)];
    llToVec((v >> 11) / 5 - 90, (v & 2047) / 5 - 180, out, i * 3);
  }
  return out;
}

/** 피보나치 구면 격자 (바다 점용) */
export function fibonacci(n, out = new Float32Array(n * 3)) {
  const g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), th = i * g;
    out[i * 3] = r * Math.cos(th); out[i * 3 + 1] = y; out[i * 3 + 2] = r * Math.sin(th);
  }
  return out;
}

// ---------------------------------------------------------------- 카메라 (yaw/pitch 자유 회전)

export function makeCam() {
  return { r: new Float64Array(3), u: new Float64Array(3), fw: new Float64Array(3) };
}

/** 시선 중심 = (위도 pitch, 경도 yaw)[rad]. up=북극을 시선에 수직 투영, roll 없음. 프레임당 1회. */
export function camFromYawPitch(yaw, pitch, cam) {
  const cp = Math.cos(pitch), fx = cp * Math.sin(yaw), fy = Math.sin(pitch), fz = cp * Math.cos(yaw);
  let ux = -fy * fx, uy = 1 - fy * fy, uz = -fy * fz;
  let ul = Math.sqrt(ux * ux + uy * uy + uz * uz);
  if (ul < 1e-6) { ux = 0; uy = 0; uz = -1; ul = 1; }
  ux /= ul; uy /= ul; uz /= ul;
  cam.fw[0] = fx; cam.fw[1] = fy; cam.fw[2] = fz;
  cam.u[0] = ux; cam.u[1] = uy; cam.u[2] = uz;
  // r = u × f
  cam.r[0] = uy * fz - uz * fy; cam.r[1] = uz * fx - ux * fz; cam.r[2] = ux * fy - uy * fx;
  return cam;
}
