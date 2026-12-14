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
  uniform vec3 uTint; uniform float uTintK;   // 원판 구간 물들임(js/breath.js → jelly-hero tick이 시간 기준으로 보간). 0이면 원래 색
  uniform float uAlpha, uGloss;
  varying vec3 vN; varying vec3 vL;
  // 물들임: C1은 tint를 18% 밝게, C2·C3은 tint 그대로, C4는 15% 어둡게 섞는다(uniform만 바뀜 → 재컴파일 없음)
  vec3 tc1(){ return mix(uC1, mix(uTint, vec3(1.0), 0.18), uTintK); }
  vec3 tc4(){ return mix(uC4, uTint * 0.85, uTintK); }
  vec3 grad(float g){
    g = clamp(g, 0.0, 1.0);
    vec3 c1 = tc1(), c2 = mix(uC2, uTint, uTintK), c3 = mix(uC3, uTint, uTintK), c4 = tc4();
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
    // 가짜 두께(SSS): 중심은 깊고 채도 높게, 가장자리는 얇아서 빛이 투과된 듯 밝고 연하게
    vec3 deep = base * base * 1.12;
    vec3 col = mix(base, deep, facing * 0.55);
    col = mix(col, mix(base, vec3(1.0, 0.93, 0.95), 0.62), fres * 0.55);
    // 조명: 위-왼쪽 키 + 아래에서 올라오는 따뜻한 바운스(주황)
    vec3 L1 = normalize(vec3(-0.45, 0.65, 0.62));
    float diff = dot(n, L1) * 0.5 + 0.5;
    col *= 0.84 + 0.26 * diff;
    col += tc1() * 0.20 * smoothstep(0.1, -0.9, n.y) * (0.4 + 0.6 * bend);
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
 * 젤리 재질만(셰이더·조명은 U와 같다). 정적 오브젝트 렌더(tools/render-objects.html)가 쓴다 — 런타임 사이트 코드는 쓰지 않는다.
 * 주의: 그라데이션 좌표(g)는 지오메트리 로컬 좌표(vL = position)를 쓰므로, 오브젝트는 U와 같은 로컬 범위(x ±1.35, y -1.35~1.97)에 구워 둔다.
 */
export function createJellyMaterial(THREE, { colors = readBrandColors(), gloss = 1 } = {}) {
  const U = {
    uTime: { value: 0 }, uWob: { value: 0 }, uSway: { value: 0 }, uBreath: { value: 0 },
    uAlpha: { value: 1 }, uGloss: { value: gloss },
    uC1: { value: new THREE.Vector3() }, uC2: { value: new THREE.Vector3() },
    uC3: { value: new THREE.Vector3() }, uC4: { value: new THREE.Vector3() },
    uTint: { value: new THREE.Vector3(1, 1, 1) }, uTintK: { value: 0 },
  };
  ['uC1', 'uC2', 'uC3', 'uC4'].forEach((k, i) => U[k].value.fromArray(hexToRgb(colors[i] || DEFAULT_COLORS[i])));
  const material = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, premultipliedAlpha: true, depthWrite: true });
  return { material, uniforms: U };
}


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
    uTint: { value: new THREE.Vector3(1, 1, 1) }, uTintK: { value: 0 },
  };
  function setColors(list) {
    ['uC1', 'uC2', 'uC3', 'uC4'].forEach((k, i) => U[k].value.fromArray(hexToRgb(list[i] || DEFAULT_COLORS[i])));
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
    holder, tilt, spinner, uniforms: U, material, setColors,
    drawCalls: 4,
    triangles: Math.round(tris(tubeGeo) + tris(capGeos[0]) * 2 + tris(dotGeo)),
    dispose() { tubeGeo.dispose(); capGeos.forEach((g) => g.dispose()); dotGeo.dispose(); material.dispose(); },
  };
}
