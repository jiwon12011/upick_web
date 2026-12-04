// 시안 D — 구간별 장면 (motion-engineer)
//
// 장면 k마다 THREE.Group 하나가 월드 y = -k · DROP 에 놓여 있다(stage.js). 오브젝트는 ctx.group에 붙이면 되고,
// 구간 밖(presence 0)이면 stage가 group.visible = false로 끈다. 구간을 넘나드는 오브젝트(막대·카드 링·와이프)는 scene 루트에 붙여 직접 visible을 관리한다.
//
// 호출 순서 (stage.js)
//   setup(ctx)   three 준비 직후 1회 — 지오메트리·재질 생성
//   update(ctx)  presence > 0인 동안 매 프레임 + 0이 된 직후 1회(원상 복구용). U 자세가 적용되기 '전'에 불린다
//
// 구간 인덱스 — 섹션을 끼우면 SEC만 고치면 된다(아래 J 타이밍은 전부 `J - SEC.xxx` 상대값). stage.js KEYS/PORTRAIT도 같은 순서로 한 줄씩 추가.
//   0 HERO · 1 VOTE · 2 CHECK · 3 ORBIT · 4 PICK · 5 REWARD · 6 DOWNLOAD
//
// 장면 소유권 (타임라인 소유자는 구간당 하나) · 전환 7종
//   0→1  카메라 dolly-through (camZ/fov 범프 · 스핀 정지)                         — 구간 0 훅
//   1→2  카드 7장 흡입 · 마지막 카드에서 광량 번쩍 → U 눕힘                         — 구간 1 훅
//   2→3  막대 3개가 가라앉고 같은 자리 둘레로 카드 링이 stagger로 펼쳐짐            — 구간 2·3 훅
//   3→4  링 수축 · 10장 stagger 페이드 · 한 장만 정면에 남음 → U 정면               — 구간 3·4 훅 (orbit.js)
//   4→5  풀스크린 브랜드 그라데이션 노이즈 와이프(오버레이 쿼드 1개)                 — 구간 4·5 훅 (브랜드 그라데이션은 여기가 주인)
//   5→6  LED 도트가 step(noise, p)로 흩어지며 꺼짐                                   — 구간 5 훅
//   6→푸터 카메라 dolly-back 줌아웃 (st.tail)                                         — 구간 6 훅
// U 환경색(uEnvTint)은 장면 셋이 같이 쓰므로 슬롯별로 값을 적고 compose()가 곱해서 한 번에 쓴다.
// 셰이더 variant: 유리(카드·막대 공용) · 전광판 · 카드 링 · 와이프 (스크린 효과 오버레이 = 와이프 1곳). 매 프레임 할당 없음(스크래치 재사용).

import { U_SIZE } from './chrome-u.js';
import { createOrbit } from './orbit.js';

const SEC = { hero: 0, vote: 1, check: 2, orbit: 3, pick: 4, reward: 5, download: 6 };
const BRAND = [[1.0, 0.61, 0.39], [1.0, 0.44, 0.56], [0.73, 0.61, 0.95]];   // #FF9B63 → #FF6F8E → #B99BF2
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeOut = (x) => 1 - Math.pow(1 - x, 3);

/* ---------- 구간 1 파라미터 ---------- */
const CARDS = 7, LIFE = 0.2, T0 = 0.3, TSTEP = 0.07;   // 카드 흡수 시점 t_i = T0 + i·TSTEP (섹션 진행값 p)
/* ---------- 구간 2 파라미터: 막대 (U 밖 · 카메라 상대 화면 비율 좌표) ---------- */
const BAR_Z = -1.2;
const BAR_L = { x: [-0.097, 0.007, 0.111], h: [0.3, 0.55, 0.8], base: -0.2, w: 0.07 };   // 가로: 누운 U(왼쪽)와 패널(오른쪽) 사이 빈 공간 · 1440 기준 간격 ≈ 75px
const BAR_P = { x: [-0.46, 0, 0.46], h: [0.1, 0.18, 0.26], base: -0.16, w: 0.05 };       // 세로: 누운 U 아래, 패널 위
/* ---------- 구간 5 파라미터 ---------- */
const BOARD_CROP = 0.14;                                // 이미지 아래쪽 어두운 14%는 잘라낸다 (빈 검은 슬랩 방지)
const BOARD_ASPECT = 1709 / (967 * (1 - BOARD_CROP));

/* ---------- 공용(지연 생성) ---------- */
let S = null;

const GLASS_VERT = `
  varying vec3 vN; varying vec3 vWP; varying vec3 vLP;
  void main(){
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWP = wp.xyz; vLP = position;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
// 프레넬 + 절차 env 그라디언트 + 림 (transmission 없음). 알파 .15~.35
const GLASS_FRAG = `
  uniform float uAlpha; uniform float uGlow; uniform float uTime; uniform vec3 uTint; uniform vec2 uBox;
  varying vec3 vN; varying vec3 vWP; varying vec3 vLP;
  void main(){
    vec3 n = normalize(vN);
    vec3 v = normalize(cameraPosition - vWP);
    if (dot(n, v) < 0.0) n = -n;
    float nv = clamp(dot(n, v), 0.0, 1.0);
    float fr = pow(1.0 - nv, 2.5);
    vec3 r = reflect(-v, n);
    // 어두운 밤하늘 env + 지평선 띠 + 소프트박스 (대비를 크게: 중앙은 거의 비치고 반사만 밝다)
    float up = smoothstep(-0.2, 0.9, r.y);
    vec3 env = mix(vec3(0.015, 0.025, 0.08), vec3(0.50, 0.66, 1.0), up * up);
    env += vec3(0.95, 0.97, 1.0) * pow(max(dot(r, normalize(vec3(-0.3, 0.7, 0.6))), 0.0), 24.0) * 1.2;
    // 사선 스펙큘러 스트릭: 면 위 대각선 + 반사 방향 + 시간 → 회전·시간에 따라 훑고 지나간다
    float s = dot(vLP.xy, vec2(0.8, 0.6)) * 1.6 + r.x * 1.4 + uTime * 0.12;
    float f1 = abs(fract(s * 0.6) - 0.5), f2 = abs(fract(s * 0.6 + 0.37) - 0.5);
    float streak = smoothstep(0.07, 0.0, f1) * 0.9 + smoothstep(0.025, 0.0, f2) * 0.7;
    // 가장자리 두께감: 바깥 하이라이트 띠 + 안쪽 어두운 띠
    vec2 e = uBox - abs(vLP.xy);
    float em = min(e.x, e.y);
    float edge = smoothstep(min(0.07, uBox.x * 0.3), 0.0, em), inner = smoothstep(0.0, 0.03, em) * smoothstep(0.1, 0.05, em) * 0.5;
    vec3 hi = mix(vec3(0.9, 0.96, 1.0), uTint * 1.1, step(5.0, uBox.y) * 0.8);   // 막대는 하이라이트도 각자의 색
    vec3 col = env * (0.25 + 0.9 * fr) + hi * (fr * 1.1 + edge * 0.85 + streak * (0.35 + 0.65 * fr)) + uTint * (fr * 0.6 + uGlow) + inner * 0.08;
    float a = clamp(0.5 * uAlpha + 0.4 * fr + edge * 0.35 + streak * 0.3 + uGlow * 0.12, 0.0, 0.85);
    // 막대(uBox.y 큼) 끝 캡: 로컬 y가 위쪽 끝에 가까우면 밝게
    if (uBox.y > 5.0) {   // 막대: 각자 색이 주도 (흰색 과노출 방지) + 윗 끝 캡
      float cap = smoothstep(0.9, 0.985, vLP.y);
      col = uTint * (0.3 + 0.7 * fr + edge * 0.6 + uGlow * 0.5 + cap * 0.7) + env * 0.15 + vec3(1.0) * (streak * 0.12 + cap * 0.35);
      a = clamp(0.4 + fr * 0.4 + edge * 0.3 + cap * 0.4, 0.0, 0.9);
    }
    gl_FragColor = vec4(col, a);
  }`;

// LED 전광판: 이미지를 셀 중심색으로 샘플(픽셀화) → 원형 도트 마스크 · 줄 단위 켜짐(uOn)/꺼짐(uOff) · 바깥 헤일로
const BOARD_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const BOARD_FRAG = `
  uniform sampler2D uTex; uniform float uOn; uniform float uOff; uniform vec2 uGrid; uniform float uTime; uniform float uGain;
  varying vec2 vUv;
  const float M = 0.0;   // 바깥 헤일로 없음 (갈색 프레임 제거)
  const float CROP = ${BOARD_CROP};
  float hash(float n){ return fract(sin(n * 91.3458) * 47453.5453); }
  void main(){
    vec2 iuv = (vUv - 0.5) / (1.0 - 2.0 * M) + 0.5;
    vec2 q = clamp(iuv, 0.0, 1.0);
    float out_ = length(iuv - q);
    float rowOut = 1.0 - q.y;
    vec3 halo = vec3(0.0);
    vec3 col = halo;
    if (out_ < 0.0001) {
      vec2 cell = iuv * uGrid;
      vec2 id = floor(cell), f = fract(cell) - 0.5;
      vec2 cuv = (id + 0.5) / uGrid;
      vec3 c = texture2D(uTex, vec2(cuv.x, CROP + cuv.y * (1.0 - CROP))).rgb;
      float lum = dot(c, vec3(0.3, 0.59, 0.11));
      c = pow(c, vec3(0.8)) * (0.12 + 0.88 * smoothstep(0.06, 0.3, lum));   // 어두운 영역 도트는 아주 흐리게, 밝은 포스터는 또렷하게
      float dotm = smoothstep(0.5, 0.3, length(f));
      float rowT = 1.0 - (id.y + 0.5) / uGrid.y;
      float dz = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
      float keep = smoothstep(uOff - 0.02, uOff + 0.02, dz);   // 꺼짐: 도트마다 step(noise, p) — 흩어지며 사라진다
      float fl = 0.92 + 0.08 * hash(id.y + floor(uTime * 7.0));
      float lit = (1.0 - smoothstep(uOn - 0.03, uOn, rowT)) * keep * fl;
      float lead = exp(-pow((rowT - uOn) / 0.012, 2.0)) * step(uOn, 0.999) * step(0.001, uOn);
      col = c * dotm * lit * 1.1 * uGain + vec3(1.0, 0.92, 0.85) * dotm * lead * 0.9 + halo;
    }
    gl_FragColor = vec4(col, 1.0);
  }`;

// 4→5 와이프: 풀스크린 쿼드(카메라 무관). 대각선 좌표 + 노이즈로 일렁이는 경계, 띠 안은 브랜드 그라데이션(주황→분홍→라벤더)
const WIPE_VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const WIPE_FRAG = `
  uniform float uP; uniform float uAspect; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
  void main(){
    vec2 q = vec2(vUv.x * uAspect, vUv.y);
    float d = vUv.x * 0.75 + (1.0 - vUv.y) * 0.55;                 // 좌상 → 우하
    float n = vn(q * 3.2) * 0.6 + vn(q * 7.5 + 4.0) * 0.4;
    float e = d + (n - 0.5) * 0.34;
    float pos = uP * 3.0 - 0.3, width = 1.0;
    float lead = smoothstep(pos, pos - 0.05, e);
    float trail = smoothstep(pos - width - 0.25, pos - width, e);
    float g = clamp((e - (pos - width)) / width, 0.0, 1.0);
    vec3 c0 = vec3(1.0, 0.61, 0.39), c1 = vec3(1.0, 0.44, 0.56), c2 = vec3(0.73, 0.61, 0.95);
    vec3 col = mix(mix(c0, c1, smoothstep(0.0, 0.5, g)), c2, smoothstep(0.5, 1.0, g));
    col += 0.3 * exp(-pow((e - pos + 0.04) / 0.035, 2.0));          // 선두 경계 하이라이트
    gl_FragColor = vec4(col, lead * trail * 0.97);
  }`;

// ExtrudeGeometry 둥근 박스 (z 중심 정렬). 카드·막대가 같은 빌더
function roundedBox(THREE, w, h, d, r, seg, bev) {
  const x = -w / 2, y = -h / 2, s = new THREE.Shape();
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  const b = bev ?? d * 0.28;
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: b, bevelSize: b * 0.8, bevelSegments: 2, curveSegments: seg });
  g.translate(0, 0, -d / 2);
  return g;
}

function ensure(ctx) {
  if (S) return S;
  const { THREE, u, view } = ctx;
  const uTime = { value: 0 };                                   // 세 재질이 공유하는 시간 유니폼 (스트릭 이동)
  const mk = (tint, alpha, box) => new THREE.ShaderMaterial({
    vertexShader: GLASS_VERT, fragmentShader: GLASS_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uAlpha: { value: alpha }, uGlow: { value: 0 }, uTime: uTime, uTint: { value: new THREE.Vector3(...tint) }, uBox: { value: new THREE.Vector2(...box) } },
  });
  S = {
    uTime,
    matCard: mk([0.45, 0.65, 1.0], 0.15, [0.55, 0.35]),        // 같은 프로그램(셰이더 1개) · 유니폼만 다른 인스턴스
    matBars: [mk([0.1, 0.85, 1.0], 0.5, [0.5, 10]), mk([0.5, 0.45, 1.0], 0.5, [0.5, 10]), mk([1.0, 0.45, 0.7], 0.55, [0.5, 10])],   // OPEN 청록 · MID 청보라 · FINAL 분홍빛 흰색
    cardGeo: roundedBox(THREE, 1.1, 0.7, 0.05, 0.1, 5),
    barGeo: roundedBox(THREE, 0.9, 0.9, 0.9, 0.1, 3, 0.05).translate(0, 0.5, 0),
    cards: [], bars: [], barsG: null, board: null, boardMat: null, boardLoaded: false,
    env: [{ c: new THREE.Vector3(1, 1, 1), k: 0 }, { c: new THREE.Vector3(1, 1, 1), k: 0 }, { c: new THREE.Vector3(1, 1, 1), k: 0 }],   // [vote, pick, reward]
    tmp: new THREE.Vector3(), eul: new THREE.Euler(), qh: new THREE.Quaternion(), qS: new THREE.Quaternion(), qU: new THREE.Quaternion(),
    qA: new THREE.Quaternion(), qB: new THREE.Quaternion(), yAxis: new THREE.Vector3(0, 1, 0),
    A: new THREE.Vector3(), C: new THREE.Vector3(), E: new THREE.Vector3(), M: new THREE.Vector3(), P: new THREE.Vector3(), T: new THREE.Vector3(),
    brand: new THREE.Vector3(), view, orbit: null, wipe: null, wipeMat: null,
  };
  // 막대: U 밖, 월드(scene)에 직접 — 위치는 updateBars가 카메라 기준 화면 비율로 매 프레임 지정
  S.barsG = new THREE.Group(); S.barsG.visible = false;
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(S.barGeo, S.matBars[i]);
    m.scale.y = 0.0001; m.renderOrder = 12; m.visible = false; m.frustumCulled = false;
    S.bars.push(m); S.barsG.add(m);
  }
  ctx.group.parent.add(S.barsG);
  // 4→5 와이프 오버레이 (scene 루트, 항상 마지막에 그림)
  S.wipeMat = new THREE.ShaderMaterial({ vertexShader: WIPE_VERT, fragmentShader: WIPE_FRAG, transparent: true, depthTest: false, depthWrite: false, uniforms: { uP: { value: 0 }, uAspect: { value: 1.6 } } });
  S.wipe = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), S.wipeMat);
  S.wipe.renderOrder = 100; S.wipe.visible = false; S.wipe.frustumCulled = false;
  ctx.group.parent.add(S.wipe);
  return S;
}

// U shape 로컬 점 → 홀더 기준 월드 오프셋 (x 절대, y는 카메라 기준선 baseY 대비). 자세 p로 직접 계산(적용 전 단계라)
function uScale(ctx, p) {
  let s = (p.h * 2 * ctx.view.halfH) / U_SIZE.h;
  if (ctx.view.portrait) s = Math.min(s, (0.86 * 2 * ctx.view.halfW) / U_SIZE.w);
  return s;
}
function uPt(ctx, p, lx, ly, out) {
  const { tmp, eul, qh } = S;
  tmp.set(lx, ly - 0.3, 0).applyQuaternion(ctx.u.tilt.quaternion).multiplyScalar(uScale(ctx, p));
  qh.setFromEuler(eul.set(p.rx, p.ry, p.rz));
  tmp.applyQuaternion(qh);
  return out.set(p.x * ctx.view.halfW + tmp.x, p.y * ctx.view.halfH + tmp.y, tmp.z);
}

// U 환경색 합성: 슬롯별 (색, 세기)를 곱해서 한 번에 — 구간 1·3·4가 서로 덮어쓰지 않게
function setEnv(ctx, slot, r, g, b, k) { S.env[slot].c.set(r, g, b); S.env[slot].k = k; compose(ctx); }
function compose(ctx) {
  const { uEnvTint, uEnvTintK } = ctx.u.uniforms;
  uEnvTint.value.set(1, 1, 1);
  for (const e of S.env) {
    uEnvTint.value.x *= 1 + (e.c.x - 1) * e.k; uEnvTint.value.y *= 1 + (e.c.y - 1) * e.k; uEnvTint.value.z *= 1 + (e.c.z - 1) * e.k;
  }
  uEnvTintK.value = 1;
}
function brandAt(t, out) {
  const x = clamp01(t) * 2, i = Math.min(1, Math.floor(x)), f = x - i, a = BRAND[i], b = BRAND[i + 1];
  return out.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f);
}

// 막대 (구간 2 훅). 막대는 U 밖, 카메라 기준 화면 비율 좌표에 선다.
//   x: 시야 반폭 비율, base: 밑동 높이(시야 반높이 비율, 위가 +), 길이·굵기: 시야 반높이 비율 → 1440/1920 비율 유지
//   z = BAR_Z (U 뒤 — U가 지나가며 막대를 관통해 보이지 않게). 원근 보정 dz로 화면 px 위치·크기 유지
//   등장: 구간 2 진입(jt -0.7~) 아래에서 솟음 · 퇴장: ORBIT 전환(jt 0.15~0.7)에서 가라앉으며 같은 자리 둘레로 카드 링이 펼쳐짐
function updateBars(ctx) {
  const { bars, barsG } = S, { view, pose } = ctx, jt = ctx.J - SEC.check;
  S.uTime.value = ctx.reduced ? 0 : ctx.time;
  const L = view.portrait ? BAR_P : BAR_L;
  const f = clamp01((jt - 0.05) / 0.4);                   // 가라앉는 정도
  const dz = (ctx.camera.position.z - BAR_Z) / ctx.camera.position.z;
  const cx = pose.camX * view.halfW, cy = -ctx.J * ctx.DROP + pose.camY * view.halfH;
  let any = false;
  for (let i = 0; i < 3; i++) {
    const r = ctx.reduced ? 1 : easeOut(clamp01((jt + 0.7 - i * 0.12) / 0.5));
    const len = L.h[i] * r * (1 - smooth(i * 0.08, 0.55 + i * 0.08, f));   // 계단 순서로(OPEN부터) 가라앉는다
    const m = bars[i];
    m.scale.set(L.w * view.halfH * dz, Math.max(len * view.halfH * dz, 0.0001), L.w * view.halfH * dz);
    m.position.set(cx + L.x[i] * view.halfW * dz, cy + L.base * view.halfH * dz, BAR_Z);
    m.visible = len > 0.02;
    any = any || m.visible;
  }
  barsG.visible = any;
  S.matBars[0].uniforms.uGlow.value = S.matBars[1].uniforms.uGlow.value = 0.3;
  S.matBars[2].uniforms.uGlow.value = 0.4;
}

// 4→5 풀스크린 와이프: 브랜드 그라데이션 띠가 노이즈 경계로 대각선(좌상→우하)을 쓸고 지나간다 (쿼드 1개, 블룸 없음)
//   J 구간: PICK(4) 기준 jt 0.2~0.85. 띠가 화면 대부분을 덮는 중간(≈0.5)에 U·카메라·전광판이 바뀐다.
function updateWipe(ctx) {
  const jt = ctx.J - SEC.pick;
  const p = ctx.reduced ? 0 : clamp01((jt - 0.2) / 0.65);
  S.wipeMat.uniforms.uP.value = p;
  S.wipeMat.uniforms.uAspect.value = ctx.view.w / Math.max(1, ctx.view.h);
  S.wipe.visible = p > 0.001 && p < 0.999;
}

// ORBIT 링 구동 — 구간 3·4 훅이 같은 프레임에 불러도 orbit.js가 한 번만 처리한다. 링은 U 중심을 따라가고(카메라 상대), 정면에 남는 첫 장은 PICK 패널 옆 자리로 간다
function orbitTick(ctx) {
  if (!S.orbit) return;
  const { pose, view } = ctx, baseY = -ctx.J * ctx.DROP;
  S.orbit.tick(ctx, ctx.J - SEC.orbit, pose.x * view.halfW, baseY + pose.y * view.halfH,
    (view.portrait ? 0 : -0.03) * view.halfW + pose.camX * view.halfW, baseY + (view.portrait ? -0.23 : 0.05) * view.halfH);
}

/* ---------- 구간 4: 전광판 텍스처 (필요해진 시점에 로드 → 첫 프레임 뒤 업로드) ---------- */
function loadBoard(ctx) {
  if (S.boardLoaded) return;
  S.boardLoaded = true;
  const small = ctx.view.coarse || ctx.view.portrait;
  const url = new URL(small ? '../img/billboard-900.webp' : '../img/billboard.webp', import.meta.url).href;
  new ctx.THREE.TextureLoader().load(url, (tex) => {
    S.boardMat.uniforms.uTex.value = tex;
    ctx.renderer?.initTexture?.(tex);   // GPU 업로드·밉맵 생성을 구간 4 첫 프레임이 아니라 지금(구간 3, 전광판이 안 보일 때)
    S.boardReady = true;
  });
}


export const SCENES = [
  /* ===== 0 HERO — 0→1 카메라 dolly-through: 카메라가 U 쪽으로 파고들며 FOV가 살짝 넓어졌다가, U가 VOTE 자리로 줄어들며 반대편으로 빠져나온다 ===== */
  {
    id: 'hero',
    setup() {},
    update(ctx) {
      const { pose, reduced } = ctx;
      const f = clamp01((ctx.J - SEC.hero - 0.15) / 0.7);                // stage의 키프레임 보간 구간과 같은 창
      const bump = reduced ? 0 : Math.sin(Math.PI * f);
      const k = bump * bump * (3 - 2 * bump);
      pose.camZ -= 8.0 * k;                                              // 카메라 z 10.6 → 1.8 (U 앞면 바로 앞)
      pose.fov += 12 * k;                                                // 통과 순간 FOV 살짝 확대
      pose.camX += pose.x * k; pose.camY += pose.y * k; pose.look += pose.y * k * 0.5;   // U 중심을 향해
      pose.spin *= 1 - smooth(0.15, 0.55, k);                            // 통과 직전 정면으로 돌아와 홈이 카메라를 향한다
    },
  },

  /* ===== 1 VOTE: 유리 카드가 화면 가장자리 궤도를 돌다 U 입구로 한 장씩 흡수 ===== */
  {
    id: 'vote',
    setup(ctx) {
      ensure(ctx);
      for (let i = 0; i < CARDS; i++) {
        const m = new ctx.THREE.Mesh(S.cardGeo, S.matCard);
        m.renderOrder = 10; m.visible = false; m.frustumCulled = false;
        ctx.group.add(m); S.cards.push(m);
      }
    },
    update(ctx) {
      const { cards, A, C, E, M, P, qA, qB, qU, qS, qh, eul, matCard } = S;
      const { view, pose, J, time, reduced } = ctx;
      const p = ctx.progress, step = reduced ? 0 : 1;
      const cy = (ctx.k - J) * ctx.DROP;
      matCard.uniforms.uGlow.value = 0.02;
      S.uTime.value = reduced ? 0 : time;

      // U 입구(위)와 홈 안쪽, 그리고 흡입 곡선의 제어점 — 자세는 이미 확정(구간 1에서는 다른 훅이 pose를 안 건드림)
      uPt(ctx, pose, 0, 1.0, M); uPt(ctx, pose, 0, 0.45, E); uPt(ctx, pose, 0, 1.7, C);
      M.y += cy; E.y += cy; C.y += cy;
      qh.setFromEuler(eul.set(pose.rx, pose.ry, pose.rz));
      qS.setFromAxisAngle(S.yAxis, ctx.u.spinner.rotation.y);
      qU.copy(qh).multiply(ctx.u.tilt.quaternion).multiply(qS);
      const su = uScale(ctx, pose);
      const base = Math.min(1, view.halfW * 0.22);          // 세로 화면에서 카드 축소
      const ox = view.halfW * 0.88, oy = view.halfH * 0.68, cx = ctx.camera.position.x;

      let L = 0, flash = 0;
      for (let i = 0; i < CARDS; i++) {
        const ti = T0 + TSTEP * i;
        L += smooth(ti - 0.01, ti + 0.02, p);
        const d = (p - ti) / 0.018;
        flash += Math.exp(-d * d) * (i === CARDS - 1 ? 1.5 : 0.4);

        const m = cards[i];
        let u = (p - (ti - LIFE)) / LIFE;
        if (reduced) u = i < 3 ? 0.45 : -1;                 // 정적 폴백: 궤도에 카드 3장
        if (u <= 0 || u >= 1) { m.visible = false; continue; }
        m.visible = true;
        const th = i * 2.4 + time * 0.28 * step;
        A.set(cx + Math.cos(th) * ox, cy + Math.sin(th) * oy, Math.sin(th * 1.3 + i) * 1.2 - 0.4);
        qA.setFromEuler(eul.set(0.4 * Math.sin(th + i), -0.7 * Math.cos(th), 0.25 * Math.sin(2 * th)));
        const s = smooth(0.55, 1.0, u), a = 1 - s;
        // 2차 베지어 A → C → E (입구 위에서 홈 속으로)
        P.set(a * a * A.x + 2 * a * s * C.x + s * s * E.x, a * a * A.y + 2 * a * s * C.y + s * s * E.y, a * a * A.z + 2 * a * s * C.z + s * s * E.z);
        m.position.copy(P);
        m.quaternion.slerpQuaternions(qA, qU, s);
        m.scale.setScalar((base + (0.33 * su - base) * s) * smooth(0, 0.25, u) * (1 - smooth(0.82, 1, s)) + 0.0001);
      }
      if (reduced) { L = 4.5; flash = 0; }
      L /= CARDS;
      // 광량: 흡수마다 한 단계 · 마지막 카드에서 번쩍 → 구간 2로 넘어가며 서서히 가라앉음
      const k = smooth(0, 0.6, ctx.presence);
      ctx.u.uniforms.uFlash.value = flash * k;
      setEnv(ctx, 0, 1 + 0.55 * L + 0.6 * flash, 1 + 0.7 * L + 0.7 * flash, 1 + 1.0 * L + 0.9 * flash, k);
    },
  },

  /* ===== 2 CHECK: 누운 U 옆 빈 공간에 유리 막대 3개가 아래에서 솟아 계단을 이룬다. 2→3에서 가라앉으며 같은 자리에서 카드 링이 펼쳐진다 ===== */
  {
    id: 'check',
    setup(ctx) { ensure(ctx); },
    update(ctx) {
      updateBars(ctx);
      S.orbit?.load();                                   // 카드 아틀라스 지연 로드 시작 (첫 프레임 뒤, 구간 2 진입 시)
    },
  },

  /* ===== 3 ORBIT: 서 있는 U가 천천히 자전하고, 카드 11장 링이 둘레를 돈다 (스크롤하면 샥 빨라짐) ===== */
  {
    id: 'orbit',
    setup(ctx) {
      ensure(ctx);
      S.orbit = createOrbit(ctx.THREE, ctx);
      ctx.group.parent.add(S.orbit.mesh);
    },
    update(ctx) { orbitTick(ctx); },
  },

  /* ===== 4 YOUR PICK: 링이 수축하고 한 장만 정면에 남는다. 4→5 브랜드 와이프로 이어짐 (브랜드 그라데이션 주인은 와이프 — 환경색 번짐은 약하게) ===== */
  {
    id: 'pick',
    setup(ctx) { ensure(ctx); },
    update(ctx) {
      orbitTick(ctx);
      updateWipe(ctx);
      if (ctx.presence > 0.05) loadBoard(ctx);               // 구간 5 전광판 텍스처 미리 디코드 (업로드는 initTexture)
      brandAt(ctx.progress, S.brand);
      setEnv(ctx, 1, 1 + (S.brand.x * 1.4 - 1) * 0.45, 1 + (S.brand.y * 1.4 - 1) * 0.45, 1 + (S.brand.z * 1.4 - 1) * 0.45, smooth(0, 0.7, ctx.presence));   // 와이프와 중복되지 않게 강도 ↓
    },
  },

  /* ===== 5 REWARD: 카메라가 올려다보는 U 뒤로 LED 전광판이 한 줄씩 켜지고, 5→6에서 도트가 흩어지며 꺼진다 ===== */
  {
    id: 'reward',
    setup(ctx) {
      ensure(ctx);
      const { THREE } = ctx;
      S.boardMat = new THREE.ShaderMaterial({
        vertexShader: BOARD_VERT, fragmentShader: BOARD_FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,   // 색만 더하고 알파는 건드리지 않는다 (캔버스가 불투명 검정 사각형이 되는 것 방지)
        uniforms: { uTex: { value: null }, uOn: { value: 0 }, uOff: { value: -0.05 }, uGrid: { value: new THREE.Vector2(150, 85) }, uTime: { value: 0 }, uGain: { value: 0.95 } },
      });
      S.board = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), S.boardMat);
      S.board.renderOrder = 1; S.board.visible = false; S.board.frustumCulled = false;
      ctx.group.add(S.board);
    },
    update(ctx) {
      const { board, boardMat } = S, { view, J } = ctx, jt = J - SEC.reward;
      updateWipe(ctx);
      loadBoard(ctx);
      const on = ctx.reduced ? 1 : clamp01((jt + 0.55) / 0.5);           // 켜짐: 와이프가 지나간 뒤 위에서 아래로 한 줄씩
      const dis = ctx.reduced ? 0 : clamp01((jt - 0.3) / 0.65);          // 꺼짐: 도트별 노이즈 임계로 흩어짐
      const lit = on * (1 - dis);
      const ready = !!S.boardReady && lit > 0.002 && ctx.presence > 0;
      board.visible = ready;
      setEnv(ctx, 2, 1.55, 1.1, 0.8, 0.8 * lit * ctx.presence);          // 전광판이 U에 비춘다 (주황 톤)
      if (!ready) return;
      const W = (view.portrait ? 2.2 : 0.95) * view.halfW, z = -3.5;
      board.scale.set(W, W / BOARD_ASPECT, 1);
      board.position.set(view.portrait ? 0 : -0.28 * view.halfW, (view.portrait ? 0.78 : 0.28) * view.halfH, z);
      const cols = view.portrait ? 56 : 96;
      boardMat.uniforms.uGrid.value.set(cols, Math.round(cols / BOARD_ASPECT));
      boardMat.uniforms.uOn.value = ctx.reduced ? 1.2 : on * 1.06;
      boardMat.uniforms.uOff.value = -0.05 + dis * 1.1;
      boardMat.uniforms.uTime.value = ctx.time;
    },
  },

  /* ===== 6 DOWNLOAD: 중앙 정지 + 숨쉬기. 푸터로 스크롤하면 카메라가 dolly-back (st.tail) ===== */
  {
    id: 'download',
    setup() {},
    update(ctx) {
      if (ctx.reduced) return;
      ctx.pose.h *= 1 + 0.025 * ctx.presence * Math.sin(ctx.time * 1.6);
      const t = ctx.tail * ctx.tail * (3 - 2 * ctx.tail);
      ctx.pose.camZ += 7 * t;                                            // 뒤로 빠지며 U가 작아지고 푸터가 시트처럼 덮는다
      ctx.pose.fov -= 5 * t;
    },
  },
];
