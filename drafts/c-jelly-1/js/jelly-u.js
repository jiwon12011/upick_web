// 시안 C — 젤리 U (three 메시 + 단일 패스 셰이더)
// 출처: drafts/d/js/chrome-u.js 의 U 지오메트리(튜브 + 끝 캡 + 점)만 복사해 포크했다. D 파일은 수정하지 않는다.
// 재질: 브랜드 그라데이션(리본과 같은 --b1~b4) + 가짜 두께(SSS) + 노멀 오프셋 가짜 굴절 + 프레넬 림 + 큰 소프트 하이라이트 1 + 점 하이라이트 1
//       + 버텍스 흔들림(uWob/uSway/uBreath). transmission·포스트프로세싱·환경맵 없음 → 드로 콜 4, 삼각형 수만 조절.
// 색 일관성: 조명 곱이 1.0 근처가 되게 잡아 정면 평균색이 SVG 리본과 같다. 보간·출력은 sRGB 그대로(셰이더가 색공간 변환을 하지 않음).

// U 외곽 크기(shape 로컬 유닛, tilt 전): stage가 '화면 대비 U 높이'를 스케일로 바꿀 때 쓴다
export const U_SIZE = { h: 3.32, w: 2.7, cy: 0.31 };   // cy = U 외곽 세로 중심(로컬 y)

// 색·정지점은 리본과 같은 출처(js/brand.js). CSS 변수 --b1~b4가 있으면 그 값을 쓴다.
// readBrandColors는 jelly-hero.js가 이 모듈에서 가져가므로 그대로 다시 내보낸다.
import { BRAND_COLORS, BRAND_STOPS, readBrandColors } from './brand.js';
export { readBrandColors };
const DEFAULT_COLORS = BRAND_COLORS;
// 셰이더 상수용 GLSL float 리터럴(항상 소수점 포함): 정지점 s1·s2와 구간 길이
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
  varying vec3 vN; varying vec3 vL;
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
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;

const FRAG = `
  precision highp float;
  uniform vec3 uC1, uC2, uC3, uC4;
  // 원판 구간 물들임: 물든 정지점 색 uT1~uT4(CPU에서 oklch로 섞어 넣는다, setTint). 물들임 0이면 uT = uC 그대로 → 원래 U와 픽셀 동일
  //   예전: 셰이더에서 sRGB lerp(mix(uC, uTint, k)) → 보색(분홍 U + 민트)이 중간에서 은회색으로 탁해졌다
  uniform vec3 uT1, uT2, uT3, uT4;
  // 응원 액체(원판 1안 '응원이 모여 브랜드색이 된다'): 흡수한 응원색이 젤리 안에 액체처럼 아래부터 차오른다.
  //   색 = 아래 → 위 7색 연속 그라데이션(uPal 13점: 7색 + CPU에서 oklch로 만든 사이색 6 → sRGB 보간이어도 탁해지지 않는다) + 느린 마블 번짐.
  //   uFill = 수위(0..7 겹 단위, JS 스프링: ease-out + 살짝 오버슈트), 수면 = 약한 물결(시간·출렁임·고개) + 가장자리 메니스커스.
  //   uDrop = 흡수 잉크 번짐(xy 로컬 위치, z 나이 0..1, w 세기), uDropCol = 그 색. uMelt = 브랜드로 녹음(마블 모양으로 풀려 사라짐).
  //   uBandK = 전체 세기(0이면 분기 전체를 건너뜀 → 원래 U와 픽셀 동일)
  uniform vec3 uPal[13];
  uniform float uFill, uBandK, uMelt;
  uniform vec4 uDrop; uniform vec3 uDropCol;
  uniform float uTime, uWob, uSway;
  float hs3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float vn3(vec3 p){   // 값 노이즈(3D, 액체 분기에서만)
    vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(hs3(i), hs3(i + vec3(1,0,0)), f.x), mix(hs3(i + vec3(0,1,0)), hs3(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hs3(i + vec3(0,0,1)), hs3(i + vec3(1,0,1)), f.x), mix(hs3(i + vec3(0,1,1)), hs3(i + vec3(1,1,1)), f.x), f.y), f.z);
  }
  uniform float uAlpha, uGloss;
  varying vec3 vN; varying vec3 vL;
  vec3 grad(float g){
    g = clamp(g, 0.0, 1.0);
    vec3 c1 = uT1, c2 = uT2, c3 = uT3, c4 = uT4;
    return g < ${glf(S1)} ? mix(c1, c2, g / ${glf(S1)}) : g < ${glf(S2)} ? mix(c2, c3, (g - ${glf(S1)}) / ${glf(S2 - S1)}) : mix(c3, c4, (g - ${glf(S2)}) / ${glf(1 - S2)});
  }
  void main(){
    vec3 n = normalize(vN);
    vec3 V = vec3(0.0, 0.0, 1.0);                  // 정사영 카메라: 시선 방향 고정
    float facing = clamp(n.z, 0.0, 1.0);           // 1 = 튜브 중심선(두꺼운 곳), 0 = 가장자리
    float fres = pow(1.0 - facing, 2.2);
    // 그라데이션 좌표: 왼쪽 위(주황) → 오른쪽 아래(라벤더) — 리본의 시작 → 끝 방향과 같다
    float g = 0.55 * (vL.x + 1.35) / 2.7 + 0.45 * (1.97 - vL.y) / 3.32;
    g = (g - 0.08) / 0.84;                          // U 범위(≈0.08~0.92)를 0~1로 펴서 주황~라벤더가 모두 보이게
    // 가짜 굴절: 노멀 쪽으로 샘플 좌표를 밀어 안쪽 색이 휘어 보이게 한다(가장자리일수록 크게)
    float bend = (1.0 - facing);
    vec3 base = grad(g + (n.x * 0.10 - n.y * 0.13) * (0.35 + bend));
    if (uBandK > 0.0) {
      // 높이 좌표: 바닥(-1.35) 0 → 점 꼭대기(1.97) 7. 가짜 굴절을 조금 실어 액체도 젤리 안에서 휘어 보이게
      float b = clamp((vL.y + 1.35) / 3.32 + (n.x * 0.10 - n.y * 0.13) * (0.35 + bend) * 0.35, 0.0, 1.0) * 7.0;
      // 마블: 느리게 위로 흐르는 노이즈로 색 좌표를 ±0.5겹 휘게(층 경계 대신 잉크가 번진 결)
      float mn = vn3(vL * 1.7 + vec3(0.0, -uTime * 0.22, uTime * 0.07));
      float t = clamp(b + (mn - 0.5) * (0.7 + 0.6 * uMelt), 0.5, 6.5);   // 마블 진폭 1.0 → .7(가득 찬 점이 덜 산만하게)
      float u = (t - 0.5) * 2.0;                       // 13점 사슬 보간(0..12)
      vec3 lc = uPal[0];
      for (int i = 0; i < 12; i++) lc = mix(lc, uPal[i + 1], clamp(u - float(i), 0.0, 1.0));
      // 흡수 잉크: 색점이 닿은 곳(uDrop.xy)에서 고리로 퍼지며 옅어진다(수위가 뒤따라 오른다)
      if (uDrop.w > 0.0) {
        float dd = length(vL.xy - uDrop.xy) + (mn - 0.5) * 0.35;
        float rr = 0.25 + uDrop.z * 1.9;
        float ink = smoothstep(rr, rr - 0.55, dd) * (1.0 - uDrop.z) * uDrop.w;
        base = mix(base, uDropCol, ink * 0.75);
        lc = mix(lc, uDropCol, ink * 0.5);
      }
      // 수면: 약한 물결 2개(시간) + 출렁임(uWob)·고개(uSway)로 기울고 흔들림, 가장자리(프레넬)는 메니스커스로 살짝 올라간다
      float s = uFill
        + 0.07 * sin(vL.x * 2.6 + vL.z * 1.3 + uTime * 2.1) + 0.04 * sin(vL.x * 5.3 - vL.z * 2.0 - uTime * 3.3)
        + (uSway * 0.9 + uWob * 0.25 * sin(uTime * 9.0 + vL.x * 3.0)) * vL.x
        + 0.16 * fres;
      s = uFill >= 6.999 ? 8.0 : s;                    // 다 차면 수면 없음(점 꼭대기까지 액체)
      float m = smoothstep(s + 0.07, s - 0.07, b);
      // 녹음: 마블 모양대로 풀려 브랜드 그라데이션으로(경계도 잉크처럼)
      float mk = vn3(vL * 0.55 + vec3(0.0, -uTime * 0.12, 0.0));   // 녹음 전용 저주파 노이즈: 고주파(mn)로 풀면 작은 얼룩이 남았다
      float keep = 1.0 - smoothstep(mk - 0.25, mk + 0.1, uMelt * 1.35 - 0.25);   // melt 0 → -.25 ≤ mk-.25(전부 유지), 1 → 1.1 ≥ mk+.1(전부 풀림)
      float k = m * keep * uBandK;
      // 수면 띠: 얇게 밝은 선(빛이 수면에 걸린 듯). 다 차면 없음
      float lip = exp(-pow((b - s) / 0.11, 2.0)) * keep * uBandK * step(uFill, 6.999) * step(0.02, uFill);
      base = mix(base, lc, k);
      base += vec3(1.0, 0.97, 0.98) * lip * 0.09;   // 은은하게(.18은 흰 이음선처럼 보였다)
    }
    // 가짜 두께(SSS): 중심은 깊고 채도 높게, 가장자리는 얇아서 빛이 투과된 듯 밝고 연하게
    vec3 deep = base * base * 1.12;
    vec3 col = mix(base, deep, facing * 0.55);
    col = mix(col, mix(base, vec3(1.0, 0.93, 0.95), 0.62), fres * 0.55);
    // 조명: 위-왼쪽 키 + 아래에서 올라오는 따뜻한 바운스(주황)
    vec3 L1 = normalize(vec3(-0.45, 0.65, 0.62));
    float diff = dot(n, L1) * 0.5 + 0.5;
    col *= 0.84 + 0.26 * diff;
    col += uT1 * 0.20 * smoothstep(0.1, -0.9, n.y) * (0.4 + 0.6 * bend);
    // 하이라이트: 큰 소프트 1 + 점 1
    float soft = pow(max(dot(n, normalize(L1 + V)), 0.0), 26.0) * 0.50 * uGloss;
    vec3 L2 = normalize(vec3(-0.22, 0.88, 0.42));
    float dotH = smoothstep(0.986, 0.998, dot(n, normalize(L2 + V))) * 0.95 * uGloss;
    col += vec3(1.0, 0.97, 0.96) * (soft + dotH);
    // 반투명: 중심은 약간 비치고 가장자리(프레넬)는 더 불투명한 림
    float a = mix(0.86, 0.985, fres) * uAlpha;
    gl_FragColor = vec4(col * a, a);              // premultiplied
  }`;

/**
 * @param THREE  동적 import한 three 모듈
 * @param opts.coarse   모바일(터치) — 세그먼트 축소
 * @param opts.colors   [b1,b2,b3,b4] hex (기본: CSS --b1~b4)
 * @returns {{ holder, tilt, spinner, uniforms, material, setColors, dispose, triangles, drawCalls }}
 */
export function createJellyU(THREE, { coarse = false, colors = readBrandColors() } = {}) {
  const U = {
    uTime: { value: 0 }, uWob: { value: 0 }, uSway: { value: 0 }, uBreath: { value: 1 },
    uAlpha: { value: 1 }, uGloss: { value: 1 },
    uC1: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() },
    uC3: { value: new THREE.Vector3() }, uC4: { value: new THREE.Vector3() },
    uT1: { value: new THREE.Vector3() }, uT2: { value: new THREE.Vector3() },
    uT3: { value: new THREE.Vector3() }, uT4: { value: new THREE.Vector3() },
    uPal: { value: Array.from({ length: 13 }, () => new THREE.Vector3(1, 1, 1)) },
    uFill: { value: 0 }, uBandK: { value: 0 }, uMelt: { value: 0 },
    uDrop: { value: new THREE.Vector4(0, 0.48, 1, 0) }, uDropCol: { value: new THREE.Vector3(1, 1, 1) },
  };
  // 응원 액체(js/jelly-hero.js tick → setBands·setDrop). 색은 setPalette(rgb 7개 → 사이색을 oklch 중간값으로 끼워 13점)
  function setPalette(list) {
    const c = list.slice(0, 7);
    for (let i = 0; i < 7; i++) {
      U.uPal.value[i * 2].fromArray(c[i] || [1, 1, 1]);
      if (i < 6) U.uPal.value[i * 2 + 1].fromArray(mixTint(c[i] || [1, 1, 1], c[i + 1] || [1, 1, 1], 0.5, true));
    }
  }
  function setBands(fill, k, melt) {
    U.uFill.value = fill; U.uMelt.value = melt;
    U.uBandK.value = k > 0.0005 && fill > 0.0005 && melt < 0.999 ? k : 0;   // 0 = 분기 생략(픽셀 동일)
  }
  function setDrop(rgb, age, k) {
    if (rgb) U.uDropCol.value.fromArray(rgb);
    U.uDrop.value.z = age; U.uDrop.value.w = age < 1 ? k : 0;
  }
  // 물들임(js/jelly-hero.js tick → setTint(rgb, k)). 정지점별 목표: C1 = tint 18% 밝게, C2·C3 = tint, C4 = tint ×0.85(예전 셰이더와 같은 목표색)
  let tintKey = '', tintRgb = [1, 1, 1], tintK = 0;
  function applyTint() {
    const t = tintRgb, k = tintK;
    const targets = [t.map((c) => c + (1 - c) * 0.18), t, t, t.map((c) => c * 0.85)];
    ['uC1', 'uC2', 'uC3', 'uC4'].forEach((name, i) => {
      const base = U[name].value, out = U[`uT${i + 1}`].value;
      if (k <= 0) { out.copy(base); return; }   // 물들임 0 = 원래 색 그대로(정확히 같은 float)
      out.fromArray(mixTint([base.x, base.y, base.z], targets[i], k));
    });
  }
  function setTint(rgb, k) {
    const key = `${rgb[0].toFixed(4)},${rgb[1].toFixed(4)},${rgb[2].toFixed(4)},${k.toFixed(4)}`;
    if (key === tintKey) return;   // 값이 바뀔 때만(매 프레임 호출돼도 비용 없음)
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

  // U자 경로 (chrome-u.js 원본과 동일)
  const R = 0.8, TUBE = 0.55, pts = [];
  for (let y = 1.0; y >= 0; y -= 0.2) pts.push(new THREE.Vector3(-R, y, 0));
  for (let a = Math.PI; a <= Math.PI * 2; a += Math.PI / 24) pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0));
  for (let y = 0.2; y <= 0.45; y += 0.2) pts.push(new THREE.Vector3(R, y, 0));
  // 이음새의 중복점(-R, 0)이 Catmull-Rom 구간을 퇴화시켜 튜브 프레네 프레임이 꼬이는(팔 중간의 어두운 선) 문제 방지
  const uniq = pts.filter((q, i) => i === 0 || q.distanceTo(pts[i - 1]) > 1e-3);
  const curve = new THREE.CatmullRomCurve3(uniq);

  const tubeSeg = coarse ? 90 : 130, radial = coarse ? 24 : 40;
  const sphW = coarse ? 28 : 40, sphH = coarse ? 20 : 28;
  const shape = new THREE.Group();
  const tubeGeo = new THREE.TubeGeometry(curve, tubeSeg, TUBE, radial, false);
  shape.add(new THREE.Mesh(tubeGeo, material));
  // 캡 = 팔 끝 방향(+y)의 반구만(전체 구면 절반이 튜브 안에 겹치면 반투명 몸통 너머로 어두운 원판이 비친다). 캡·점은 위치를 지오메트리에 굽는다: 셰이더의 그라데이션 좌표(vL)·출렁임이 튜브와 같은 좌표계를 쓰도록(메시 position이면 구 로컬 좌표라 색/이음새가 어긋난다)
  const capGeos = [pts[0], pts[pts.length - 1]].map((p) => { const g = new THREE.SphereGeometry(TUBE, sphW, Math.ceil(sphH / 2), 0, Math.PI * 2, 0, Math.PI / 2); g.translate(p.x, p.y, p.z); shape.add(new THREE.Mesh(g, material)); return g; });
  const dotGeo = new THREE.SphereGeometry(0.42, sphW, sphH);
  dotGeo.translate(0.8, 1.55, 0);
  shape.add(new THREE.Mesh(dotGeo, material));
  shape.position.y = -0.3;

  const holder = new THREE.Group();
  const tilt = new THREE.Group(); tilt.rotation.set(0.04, 0, -0.12);   // 크롬 때(-0.35)보다 덜 기울인다: 선 위에 서 있는 느낌
  const spinner = new THREE.Group();
  spinner.add(shape); tilt.add(spinner); holder.add(tilt);

  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return {
    holder, tilt, spinner, uniforms: U, material, setColors, setTint, setPalette, setBands, setDrop,
    drawCalls: 4,
    triangles: Math.round(tris(tubeGeo) + tris(capGeos[0]) * 2 + tris(dotGeo)),
    dispose() { tubeGeo.dispose(); capGeos.forEach((g) => g.dispose()); dotGeo.dispose(); material.dispose(); },
  };
}
