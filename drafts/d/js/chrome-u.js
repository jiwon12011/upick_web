// 시안 D — 크롬 U (three 메시 + 셰이더)
// 출처: 시안 A hero.js createChromeU (크롬 톤 C/D · 밤하늘 보정 uNight). A 파일은 수정하지 않고 필요한 부분만 복사·정리했다.
// A와 다른 점: 렌더러·카메라·씬은 stage.js가 소유한다 — 여기는 U 리그(그룹)와 재질만 만든다.
//   빠진 것: 카드·브랜드 그라데이션(G/H)·유리(Q/T)·홀로·melt 인트로·커서 접촉광·라이트 배경 바운스광 (D에서 안 쓰는 분기)
//   더한 것: uEnvTint/uEnvTintK (구간 3 환경색 훅) · uFlash는 장면 전환 펄스 훅으로 남김

// 크롬 톤 (A hero.js C_DARK / D 그대로). 셰이더 상수라 톤 전환 = 프래그먼트 재생성
const C_DARK = {
  tone: '2.1', cmp: '0.80,0.83,0.88', cmpK: '1.0', ground: '0.02,0.02,0.03', groundAdd: '0.06',
  skyHi: '0.80,0.82,0.86', skyLo: '0.22,0.24,0.28', tint: '0.94,0.97,1.0',
  noise: '0.008', spark: '0.12', hor: '-0.06,0.1', band: '0.9', bandLo: '0.80',
  hlA: '10.0', hlB: '0.5', hlC: '1.4', specK: '1.2', specP: '90.0', rimP: '4.5', rimK: '0.6', gamma: '1.18',
  grain: '55.0,55.0,55.0', lift: 1,
};
export const TONES = {
  C: C_DARK,   // 다크 글로시 (기본)
  D: { ...C_DARK, cmp: '0.30,0.32,0.36', cmpK: '0.88', band: '0.80', hlA: '8.0', hlC: '1.2', specK: '1.05', gamma: '1.14', lift: 0.85 },   // 순한
};

// 밤하늘 보정 (A THEMES.night.uNight 그대로). 값 의미는 A hero.js THEMES.night 주석 참고
export const NIGHT = {
  k: 1, top: [0.17, 0.25, 0.52], hor: [0.22, 0.19, 0.36], glowA: [0.10, 0.04, 0.05], glowB: [0.06, 0.045, 0.13],
  amb: [0.006, 0.010, 0.026], moon: [0.85, 0.92, 1.10], spec: [0.88, 0.94, 1.05], grade: [0.98, 1.0, 1.04], star: 2.0, soft: 0.1, lift: 0.6,
};

// U 외곽 크기(shape 로컬 유닛, tilt 전) — stage가 '화면 높이 대비 U 높이'를 스케일로 바꿀 때 쓴다
export const U_SIZE = { h: 3.32, w: 2.7 };

const VERT = `
  varying vec3 vWN; varying vec3 vWP; varying vec3 vLP;
  void main(){
    vWN = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWP = wp.xyz; vLP = position;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;

function chromeFrag(K) {
  return `
  uniform float uTime; uniform vec3 uLight; uniform float uLift; uniform float uFlash;
  uniform float uNight; uniform float uNSoft; uniform float uNStar; uniform vec3 uNTop; uniform vec3 uNHor; uniform vec3 uNGlowA; uniform vec3 uNGlowB; uniform vec3 uNAmb; uniform vec3 uNMoon; uniform vec3 uNSpec; uniform vec3 uNGrade;
  uniform vec3 uEnvTint; uniform float uEnvTintK;
  varying vec3 vWN; varying vec3 vWP; varying vec3 vLP;
  float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  float vnoise(vec3 x){
    vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
               mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z);
  }
  float fbm(vec3 p){ return vnoise(p)*0.55 + vnoise(p*2.1)*0.3 + vnoise(p*4.3)*0.15; }
  // 절차 생성 스튜디오 환경 (env 파일 없음 — A와 동일)
  vec3 env(vec3 r){
    float up = r.y;
    vec3 sky = mix(vec3(${K.skyHi}), vec3(${K.skyLo}), smoothstep(0.0,0.85,up));
    float cl = smoothstep(0.48,0.78, fbm(r*2.6 + vec3(uTime*0.02,0.0,0.0)));
    sky = mix(sky, vec3(1.0), cl*smoothstep(-0.05,0.35,up));
    vec3 ground = vec3(${K.ground}) + vec3(${K.groundAdd})*smoothstep(-0.25,0.0,up);
    vec3 c = mix(ground, sky, smoothstep(${K.hor},up));
    float pole = 1.0 - smoothstep(0.55, 0.92, abs(r.y));   // 극점 근처에서 세로 줄무늬가 한 점으로 모여 X자로 보이는 것 방지
    c *= 1.0 - ${K.band}*pole*smoothstep(${K.bandLo},0.98, sin(atan(r.x,r.z)*2.0 + 0.6));
    c += vec3(1.0) * smoothstep(0.95,1.0, sin(atan(r.x,r.z)*5.0 + 2.0)) * 0.8 * pole * smoothstep(-0.1,0.2,up);
    float d = dot(r, normalize(uLight));
    c += vec3(1.0) * (pow(max(d,0.0), 220.0)*${K.hlA} + pow(max(d,0.0), 18.0)*${K.hlB});
    c += vec3(1.0) * smoothstep(0.93,0.99, dot(r, normalize(vec3(0.7,0.4,0.6)))) * ${K.hlC};
    return c;
  }
  // 밤하늘 환경: 스튜디오 반사의 밝기 구조만 남기고 색·노출을 하늘 팔레트로 다시 칠한다 (A 그대로)
  vec3 nightEnv(vec3 r, vec3 e){
    float L = dot(e, vec3(0.2126, 0.7152, 0.0722));
    float up = r.y;
    vec3 c = mix(uNHor, uNTop, smoothstep(-0.05, 0.6, up)) * min(L, 1.0) + uNMoon * log(1.0 + max(L - 1.0, 0.0));
    c += mix(uNGlowA, uNGlowB, 0.5 + 0.5 * sin(atan(r.x, r.z) + 1.2)) * exp(-pow((up + 0.08) / 0.16, 2.0));
    c += uNAmb;
    vec3 q = r * 15.0, f = fract(q) - 0.5;
    c += uNMoon * uNStar * step(0.975, hash(floor(q) + 3.1)) * smoothstep(0.2, 0.0, length(f)) * smoothstep(0.05, 0.35, up);
    return c;
  }
  void main(){
    vec3 n = normalize(vWN);
    vec3 gp = vLP * vec3(${K.grain});
#ifdef MOBILE
    float gn = vnoise(gp)-0.5;
    n = normalize(n + ${K.noise}*vec3(gn, -gn*0.7, gn*0.4));
#else
    n = normalize(n + ${K.noise}*vec3(vnoise(gp)-0.5, vnoise(gp+7.3)-0.5, vnoise(gp+13.1)-0.5));
#endif
    vec3 v = normalize(cameraPosition - vWP);
    vec3 r = reflect(-v, n);
    if (uNight > 0.0) r = normalize(mix(r, n, uNSoft * uNight));
    float ang = clamp(dot(n,v), 0.0, 1.0);
    float ea = uTime*0.18;
    vec3 rr = vec3(cos(ea)*r.x - sin(ea)*r.z, r.y, sin(ea)*r.x + cos(ea)*r.z);
    vec3 e = env(rr);
    if (uNight > 0.0) e = mix(e, nightEnv(rr, e), uNight);
    e *= mix(vec3(1.0), uEnvTint, uEnvTintK);   // 장면 훅: 환경 반사 색 (구간 3 브랜드 보간) — K 0이면 그대로
    vec3 lc = mix(vec3(1.0), uNSpec, uNight);
    vec3 metal = e * vec3(${K.tint});
#ifndef MOBILE
    metal += vec3(pow(vnoise(vLP*150.0 + r*4.0), 14.0)) * ${K.spark} * (0.3 + e.r) * lc;
#endif
    vec3 L = normalize(uLight);
    metal += vec3(pow(max(dot(reflect(-L,n),v),0.0), ${K.specP})) * ${K.specK} * lc;
    metal += vec3(0.95) * pow(1.0-ang, ${K.rimP}) * ${K.rimK} * lc;
    metal += uLift * (vec3(0.80, 0.86, 1.0) * pow(1.0-ang, 2.4) * 0.9 + e * 0.12);   // 다크 배경 실루엣 보강
    metal = 1.0 - exp(-metal*${K.tone});
    metal = mix(vec3(${K.cmp}), metal, ${K.cmpK});
    metal = pow(max(metal, vec3(0.0)), vec3(${K.gamma}));
    if (uNight > 0.0) metal *= mix(vec3(1.0), uNGrade, uNight);
    // 전환 펄스 (uFlash 0→피크→0): 광원 쪽 스페큘러 + 림
    metal += vec3(0.97, 0.99, 1.0) * lc * uFlash * (1.4 * pow(max(dot(reflect(-L,n),v),0.0), 36.0) + 0.3 * pow(1.0-ang, 3.0));
    gl_FragColor = vec4(metal, 1.0);
  }`;
}

/**
 * 크롬 U 리그를 만든다. 씬에 붙이는 건 호출자(stage) 몫.
 * @param THREE  three 모듈
 * @param opts.coarse  모바일(터치) — 세그먼트·노이즈 축소
 * @param opts.tone    'C' | 'D'
 * @param opts.night   밤하늘 보정 값(NIGHT) — null이면 보정 없음
 * @param opts.bgLift  배경의 다크 림 보강 배율 (A THEMES[].uLift, 밤하늘 1)
 * @returns {{ holder, tilt, spinner, uniforms, material, setTone, meshes }}
 *   holder = 구간 자세(위치·스케일·회전)를 받는 그룹 · tilt = 기본 기울기(A와 같음) · spinner = 자전(y)
 */
export function createChromeU(THREE, { coarse = false, tone = 'C', night = NIGHT, bgLift = 1 } = {}) {
  const N = night;
  const v3 = (a) => new THREE.Vector3().fromArray(a);
  const U = {
    uTime: { value: 0 }, uLight: { value: new THREE.Vector3(-0.2, 0.6, 0.6) }, uFlash: { value: 0 }, uLift: { value: 0 },
    uNight: { value: N ? N.k : 0 }, uNSoft: { value: N ? N.soft : 0 }, uNStar: { value: N ? N.star : 0 },
    uNTop: { value: v3(N?.top ?? [0, 0, 0]) }, uNHor: { value: v3(N?.hor ?? [0, 0, 0]) },
    uNGlowA: { value: v3(N?.glowA ?? [0, 0, 0]) }, uNGlowB: { value: v3(N?.glowB ?? [0, 0, 0]) },
    uNAmb: { value: v3(N?.amb ?? [0, 0, 0]) }, uNMoon: { value: v3(N?.moon ?? [0, 0, 0]) },
    uNSpec: { value: v3(N?.spec ?? [1, 1, 1]) }, uNGrade: { value: v3(N?.grade ?? [1, 1, 1]) },
    uEnvTint: { value: new THREE.Vector3(1, 1, 1) }, uEnvTintK: { value: 0 },
  };
  const liftFor = (key) => bgLift * (N?.lift ?? 1) * (TONES[key]?.lift ?? 1);
  U.uLift.value = liftFor(tone);

  const material = new THREE.ShaderMaterial({
    defines: coarse ? { MOBILE: '' } : {},
    uniforms: U,
    vertexShader: VERT,
    fragmentShader: chromeFrag(TONES[tone] || C_DARK),
  });
  function setTone(key) {
    const K = TONES[key];
    if (!K) return;
    U.uLift.value = liftFor(key);
    material.fragmentShader = chromeFrag(K);
    material.needsUpdate = true;
  }

  // U자 경로 (A 원본 그대로)
  const R = 0.8, TUBE = 0.55, pts = [];
  for (let y = 1.0; y >= 0; y -= 0.2) pts.push(new THREE.Vector3(-R, y, 0));
  for (let a = Math.PI; a <= Math.PI * 2; a += Math.PI / 24) pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0));
  for (let y = 0.2; y <= 0.45; y += 0.2) pts.push(new THREE.Vector3(R, y, 0));
  const curve = new THREE.CatmullRomCurve3(pts);

  const shape = new THREE.Group();
  shape.add(new THREE.Mesh(new THREE.TubeGeometry(curve, coarse ? 120 : 160, TUBE, coarse ? 40 : 64, false), material));
  const capGeo = new THREE.SphereGeometry(TUBE, coarse ? 40 : 64, coarse ? 30 : 48);
  [pts[0], pts[pts.length - 1]].forEach((p) => { const m = new THREE.Mesh(capGeo, material); m.position.copy(p); shape.add(m); });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.42, coarse ? 40 : 64, coarse ? 30 : 48), material);
  dot.position.set(0.8, 1.55, 0);
  shape.add(dot);
  shape.position.y = -0.3;
  const meshes = shape.children.slice();

  const holder = new THREE.Group();
  const tilt = new THREE.Group(); tilt.rotation.set(0.05, 0, -0.35);   // 왼쪽 위 → 오른쪽 아래로 기운 U (A와 같음)
  const spinner = new THREE.Group();
  spinner.add(shape); tilt.add(spinner); holder.add(tilt);

  return { holder, tilt, spinner, uniforms: U, material, setTone, meshes };
}
