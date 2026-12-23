// 시안 F-3D — 젤리 U (F의 jelly-u.js 포크: 원본 셰이더 + 원근 카메라·안개 연동)
// 변경점: ① 튜브·캡·점을 한 지오메트리로 합쳐 draw 1회 ② 액체 분기 제거(F-3D는 안 씀) ③ 림 색 #C9A8FF ④ 뷰 깊이 기반 안개(크림 → 라벤더)
// 재질: 브랜드 그라데이션 + 가짜 두께(SSS) + 노멀 오프셋 가짜 굴절 + 프레넬 림 + 큰 소프트 하이라이트 1 + 점 하이라이트 1 + 버텍스 흔들림(uWob/uSway/uBreath)
// 색 일관성: 조명 곱이 1.0 근처가 되게 잡았다. 보간·출력은 sRGB 그대로(셰이더가 색공간 변환을 하지 않음).

// U 외곽 크기(shape 로컬 유닛, tilt 전)
export const U_SIZE = { h: 3.32, w: 2.7, cy: 0.31 };

import { BRAND_COLORS, BRAND_STOPS, readBrandColors } from './brand.js';
export { readBrandColors };
const DEFAULT_COLORS = BRAND_COLORS;
const glf = (v) => v.toFixed(4);
const [, S1, S2] = BRAND_STOPS;
const hexToRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

// ---------- 물들임 색 섞기(CPU, 정지점 4개만 → 픽셀 비용 0) ----------
// oklch 극좌표 보간: 명도·채도는 선형, 색상각은 짧은 호. sRGB lerp처럼 보색 사이에서 무채색(회색)으로 꺼지지 않는다.
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => { c = Math.min(1, Math.max(0, c)); return c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055; };
function oklch([r, g, b]) {
  r = toLin(r); g = toLin(g); b = toLin(b);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
function linFromOklch(L, C, h) {
  const A = C * Math.cos(h), B = C * Math.sin(h);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.2914855480 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s,
  ];
}
// sRGB 밖이면 채도만 줄여 안으로(채널 자르기는 하늘·민트 쪽에서 형광 시안이 됐다)
function fromOklch(L, C, h) {
  const inG = (c) => c.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  let rgb = linFromOklch(L, C, h);
  if (!inG(rgb)) {
    let lo = 0, hi = C;
    for (let i = 0; i < 14; i++) { const mid = (lo + hi) / 2; if (inG(linFromOklch(L, mid, h))) lo = mid; else hi = mid; }
    rgb = linFromOklch(L, lo, h);
  }
  return rgb.map(toSrgb);
}
// 색상각 경로: 짧은 호가 황록(올리브, ~100–150°)을 지나면 반대 호로 돈다(민트 흡수 때 주황 정지점이 올리브로 탁해지던 것).
//   예) 민트(183°): 주황·분홍 정지점은 보라 → 파랑 쪽으로 돌아 하늘·민트로. 레몬(86°): 라벤더 정지점은 분홍 → 주황 쪽으로
const TAU2 = Math.PI * 2, OLIVE = (125 / 180) * Math.PI;
const crosses = (a, d) => { const t = (((OLIVE - a) % TAU2) + TAU2) % TAU2; return d >= 0 ? t <= d : TAU2 - t <= -d && t > 0; };
export function mixTint(base, tint, k, linear = false) {
  const a = oklch(base), b = oklch(tint);
  if (linear) {   // 액체 팔레트 사이색: 명도·채도·색상각 모두 k 그대로(올리브 회피 경로는 같이)
    let dh = (((b[2] - a[2]) % TAU2) + TAU2) % TAU2; if (dh > Math.PI) dh -= TAU2;
    if (crosses(a[2], dh)) { const alt = dh > 0 ? dh - TAU2 : dh + TAU2; if (!crosses(a[2], alt)) dh = alt; }
    return fromOklch(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + dh * k);
  }
  // 색상각은 k보다 빨리(1-(1-k)⁴: 정착 k .33 → 80%, 섬광 .55 → 96%) → 흡수한 색 계열로 또렷이. 명도는 k 그대로(젤리 음영 유지)
  const hk = 1 - (1 - k) ** 4;
  let dh = (((b[2] - a[2]) % TAU2) + TAU2) % TAU2;   // 0..2π(증가 호)
  if (dh > Math.PI) dh -= TAU2;                     // 짧은 호
  if (crosses(a[2], dh)) { const alt = dh > 0 ? dh - TAU2 : dh + TAU2; if (!crosses(a[2], alt)) dh = alt; }
  return fromOklch(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * hk, a[2] + dh * hk);   // 채도도 색상각과 같이: 도착한 색의 채도(파스텔)를 따른다 → 하늘·민트 쪽이 형광으로 뜨지 않게
}

const VERT = `
  uniform float uTime, uWob, uSway, uBreath;
  varying vec3 vN; varying vec3 vL; varying float vD;
  void main(){
    vec3 p = position;
    float h = clamp((p.y + 1.35) / 3.3, 0.0, 1.0);        // 0 바닥 → 1 윗끝
    // 젤리 출렁임: 표면 노멀 방향 파동(스프링 진폭 uWob) + 윗부분이 더 쏠리는 스웨이(uSway) + 아주 약한 숨쉬기(uBreath)
    float wave = sin(p.y * 3.4 + p.x * 2.1 + uTime * 10.0);
    p += normal * (wave * 0.055 * uWob + sin(uTime * 1.7 + p.y * 1.2) * 0.024 * uBreath);
    p.x += uSway * h * h * 0.38;
    p.y += uSway * uSway * h * -0.05;
    vL = position;
    vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vD = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = `
  precision highp float;
  uniform vec3 uC1, uC2, uC3, uC4;
  uniform vec3 uT1, uT2, uT3, uT4;      // 물든 정지점(CPU에서 oklch로 섞음). 물들임 0이면 uC 그대로
  uniform vec3 uRim, uFogA, uFogB;
  uniform float uFogNear, uFogFar, uAlpha, uGloss;
  varying vec3 vN; varying vec3 vL; varying float vD;
  vec3 grad(float g){
    g = clamp(g, 0.0, 1.0);
    return g < ${glf(S1)} ? mix(uT1, uT2, g / ${glf(S1)}) : g < ${glf(S2)} ? mix(uT2, uT3, (g - ${glf(S1)}) / ${glf(S2 - S1)}) : mix(uT3, uT4, (g - ${glf(S2)}) / ${glf(1 - S2)});
  }
  void main(){
    vec3 n = normalize(vN);
    vec3 V = vec3(0.0, 0.0, 1.0);
    float facing = clamp(n.z, 0.0, 1.0);           // 1 = 튜브 중심선(두꺼운 곳), 0 = 가장자리
    float fres = pow(1.0 - facing, 2.2);
    float g = 0.55 * (vL.x + 1.35) / 2.7 + 0.45 * (1.97 - vL.y) / 3.32;
    g = (g - 0.08) / 0.84;
    float bend = (1.0 - facing);
    vec3 base = grad(g + (n.x * 0.10 - n.y * 0.13) * (0.35 + bend));
    // 가짜 두께(SSS): 중심은 깊고 채도 높게, 가장자리는 얇아서 빛이 투과된 듯 밝고 연하게(림 = 라벤더)
    vec3 deep = base * base * 1.12;
    vec3 col = mix(base, deep, facing * 0.55);
    col = mix(col, mix(base, uRim, 0.62), fres * 0.6);
    vec3 L1 = normalize(vec3(-0.45, 0.65, 0.62));
    float diff = dot(n, L1) * 0.5 + 0.5;
    col *= 0.84 + 0.26 * diff;
    col += uT1 * 0.20 * smoothstep(0.1, -0.9, n.y) * (0.4 + 0.6 * bend);
    float soft = pow(max(dot(n, normalize(L1 + V)), 0.0), 26.0) * 0.50 * uGloss;
    vec3 L2 = normalize(vec3(-0.22, 0.88, 0.42));
    float dotH = smoothstep(0.986, 0.998, dot(n, normalize(L2 + V))) * 0.95 * uGloss;
    col += vec3(1.0, 0.97, 0.96) * (soft + dotH);
    float f = smoothstep(uFogNear, uFogFar, vD);   // 안개: 앞 크림 → 뒤 라벤더
    col = mix(col, mix(uFogA, uFogB, f), f);
    float a = mix(0.86, 0.985, fres) * uAlpha;
    gl_FragColor = vec4(col * a, a);              // premultiplied
  }`;

// 위치·노멀·인덱스만 합친다(튜브 + 캡 2 + 점 → draw 1회). 캡·점은 위치를 지오메트리에 굽는다(셰이더의 vL이 튜브와 같은 좌표계)
function mergeBasic(THREE, geos) {
  let vn = 0, ni = 0;
  geos.forEach((g) => { vn += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; });
  const pos = new Float32Array(vn * 3), nor = new Float32Array(vn * 3), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  geos.forEach((g) => {
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
    const c = g.attributes.position.count;
    if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo;
    else for (let i = 0; i < c; i++) idx[io++] = vo + i;
    vo += c;
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/**
 * @param THREE  main이 넘긴 three 모듈
 * @param opts.coarse  모바일(세그먼트 축소) · opts.shared 안개 uniform(uFogNear/uFogFar/uFogA/uFogB/uRim) 공유 객체
 * @returns {{ holder, tilt, spinner, uniforms, material, mesh, setColors, setTint, dispose, triangles, drawCalls }}
 */
export function createJellyU(THREE, { coarse = false, colors = readBrandColors(), shared = {} } = {}) {
  const U = {
    uTime: shared.uTime || { value: 0 }, uWob: { value: 0 }, uSway: { value: 0 }, uBreath: { value: 1 },
    uAlpha: { value: 1 }, uGloss: { value: 1 },
    uC1: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() },
    uC3: { value: new THREE.Vector3() }, uC4: { value: new THREE.Vector3() },
    uT1: { value: new THREE.Vector3() }, uT2: { value: new THREE.Vector3() },
    uT3: { value: new THREE.Vector3() }, uT4: { value: new THREE.Vector3() },
    uRim: shared.uRimU || { value: new THREE.Vector3(...hexToRgb('#C9A8FF')) },
    uFogA: shared.uFogA || { value: new THREE.Vector3(1, 0.984, 0.89) },
    uFogB: shared.uFogB || { value: new THREE.Vector3(0.953, 0.918, 1) },
    uFogNear: shared.uFogNear || { value: 6 }, uFogFar: shared.uFogFar || { value: 38 },
  };
  let tintKey = '', tintRgb = [1, 1, 1], tintK = 0;
  function applyTint() {
    const t = tintRgb, k = tintK;
    const targets = [t.map((c) => c + (1 - c) * 0.18), t, t, t.map((c) => c * 0.85)];
    ['uC1', 'uC2', 'uC3', 'uC4'].forEach((name, i) => {
      const base = U[name].value, out = U[`uT${i + 1}`].value;
      if (k <= 0) { out.copy(base); return; }
      out.fromArray(mixTint([base.x, base.y, base.z], targets[i], k));
    });
  }
  function setTint(rgb, k) {
    const key = `${rgb[0].toFixed(4)},${rgb[1].toFixed(4)},${rgb[2].toFixed(4)},${k.toFixed(4)}`;
    if (key === tintKey) return;
    tintKey = key; tintRgb = rgb.slice(); tintK = k;
    applyTint();
  }
  function setColors(list) {
    ['uC1', 'uC2', 'uC3', 'uC4'].forEach((k, i) => U[k].value.fromArray(hexToRgb(list[i] || DEFAULT_COLORS[i])));
    applyTint();
  }
  setColors(colors);

  const material = new THREE.ShaderMaterial({
    uniforms: U, vertexShader: VERT, fragmentShader: FRAG,
    transparent: true, premultipliedAlpha: true, depthWrite: true,
  });

  // U자 경로(F 원본과 동일)
  const R = 0.8, TUBE = 0.55, pts = [];
  for (let y = 1.0; y >= 0; y -= 0.2) pts.push(new THREE.Vector3(-R, y, 0));
  for (let a = Math.PI; a <= Math.PI * 2; a += Math.PI / 24) pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0));
  for (let y = 0.2; y <= 0.45; y += 0.2) pts.push(new THREE.Vector3(R, y, 0));
  const uniq = pts.filter((q, i) => i === 0 || q.distanceTo(pts[i - 1]) > 1e-3);   // 중복점 제거(튜브 프레임 꼬임 방지)
  const curve = new THREE.CatmullRomCurve3(uniq);

  const tubeSeg = coarse ? 70 : 110, radial = coarse ? 20 : 32;
  const sphW = coarse ? 22 : 32, sphH = coarse ? 16 : 22;
  const tubeGeo = new THREE.TubeGeometry(curve, tubeSeg, TUBE, radial, false);
  const capGeos = [pts[0], pts[pts.length - 1]].map((p) => { const g = new THREE.SphereGeometry(TUBE, sphW, Math.ceil(sphH / 2), 0, Math.PI * 2, 0, Math.PI / 2); g.translate(p.x, p.y, p.z); return g; });
  const dotGeo = new THREE.SphereGeometry(0.42, sphW, sphH);
  dotGeo.translate(0.8, 1.55, 0);
  const geo = mergeBasic(THREE, [tubeGeo, ...capGeos, dotGeo]);
  const triangles = geo.index.count / 3;
  [tubeGeo, ...capGeos, dotGeo].forEach((g) => g.dispose());
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;   // 버텍스 흔들림·큰 스케일로 바운딩이 어긋나지 않게
  const shape = new THREE.Group();
  shape.add(mesh);
  shape.position.y = -0.3;

  const holder = new THREE.Group();
  const tilt = new THREE.Group(); tilt.rotation.set(0.04, 0, -0.12);
  const spinner = new THREE.Group();
  spinner.add(shape); tilt.add(spinner); holder.add(tilt);

  return {
    holder, tilt, spinner, uniforms: U, material, mesh, setColors, setTint,
    drawCalls: 1, triangles,
    dispose() { geo.dispose(); material.dispose(); },
  };
}
