// 히어로 젤리 U. 히어로에서는 숨쉬기·커서 틸트·등장만 하고, 스크롤하면 U가 원판(.c-breath) 가운데 하단으로 내려와
// 원판 구간 내내 그 자리에서 고개·축하 한 바퀴를 하고, 원판이 끝나면 브랜드 그라데이션 와이프 띠에 덮여 퇴장한다.
//
// 소유권: fixed U 레이어(.c-jelly), 히어로 → 숨 고르기 커튼 전환(stage·오브·카피·.c-breath의 CSS 변수),
//         원판 끝 → .c-flow 와이프(같은 three 캔버스의 풀스크린 쿼드). 리본 진행(drawn)은 scroll.js가 소유한다.
// 위치·크기·커튼·와이프는 실제 scrollY의 순수 함수라 되감아도 같은 장면이 나온다. 시간 기반은 장식뿐: 등장 스프링·숨쉬기·출렁임·커서 틸트.
//
// 경로: 키프레임 사이를 Hermite로 잇고 각 키프레임에 '속도'를 준다.
//   K0 히어로 홈(0) → KA 원판 가운데 하단(.c-breath pin p = BREATH.settle, A 구간 안) → KH pin 끝까지 그 자리(앞면 유지 + 고개 ±15°, 띠가 녹는 p .76–.84 축하 한 바퀴)
// 와이프(WIPE): pin 끝(축하 한 바퀴 직후)부터 WIPE.len·H 스크롤 동안 띠가 왼쪽 위 → 오른쪽 아래로 화면을 쓸고 지나간다.
//   그동안 캔버스는 '풀 모드'(화면 크기, 카메라 프러스텀으로 U를 같은 화면 위치에 그림) — WebGL 컨텍스트는 하나 그대로.
//   띠가 U를 다 덮으면 U를 렌더 대상에서 빼고(되감으면 복원), 띠가 지나간 자리엔 이미 .c-flow(리본은 화면 밖에서 흘러 들어오는 중)가 있다.
// 모바일(≤767, reduced 아님): 원판·회전·와이프 없음. U는 히어로에서 따라와 .c-breath__u-slot(소개 한 장의 U 자리)에 내려앉고 문서와 함께 올라간다(layout의 dock).
//   화면 위로 다 나가면 alpha 0 → 렌더 루프 정지.
// 원판 구간(js/breath.js)과의 계약: breathU() = 가운데 하단 U의 화면 좌표(색점 흡수 목표), tint.* = 셰이더 물들임 상태(보간은 여기 tick).
import { U_SIZE, readBrandColors, mixTint } from './jelly-u.js';
import { BRAND_STOPS } from './brand.js';
import { dev } from './dev.js';

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.min.js';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const r1 = (v) => Math.round(v * 10) / 10;
// 위치는 기기 픽셀 격자에 맞춘다(0.1px 반올림은 3x 화면에서 격자와 어긋나 늘려 그린 캔버스가 미세하게 출렁였다)
const rpx = (v) => { const d = devicePixelRatio || 1; return Math.round(v * d) / d; };
const easeOutCubic = (t) => 1 - (1 - clamp(t)) ** 3;

// 원판 구간(.c-breath pin)의 U: 가운데 하단(0.5W, 바닥 0.99H, 높이 UhF×0.82). pin p 0.13(A 구간) 안에 자리를 잡는다
// hMax = 높이 상한(H 배수): 낮은 가로 화면에서 U가 색점 정점·칸3을 밀어 올리지 않게(1440×900 영향 없음)
// 모바일(≤767, pin 없는 소개 한 장): mhMax = 자리의 U 높이 상한(높이 = min(50vw, 23svh)). 이동은 아래 MOB
const BREATH = { settle: 0.13, g: 0.99, h: 0.90, mhMax: 0.23, hMax: 0.40 };
// 모바일(≤767) U 이동: '히어로와 함께 올라가다가 → 소개 카드가 다가오면 자리로 톡 뛰어들어 앉는다'.
//   s = 히어로 구간 U·카피의 화면 속도(페이지 대비, 0.45 = 페이지보다 천천히 따라 올라감), k = 히어로 구간 끝 크기 배율,
//   slot = 자리(U 바닥)가 화면 이 높이(H 배수)까지 올라오면 뛰어든다, gap = 그 전에 카드 윗변이 U 바닥에 이만큼(H 배수) 다가오면 먼저 뛰어든다,
//   hyst = 되감기 여유(H 배수, 경계에서 왔다 갔다 하지 않게), inMs·outMs = 뛰어들기·돌아가기 시간, arc = 뛰어들 때 살짝 떠오르는 높이(H 배수),
//   sq = 착지 한 번 눌림(세로 −sq, 가로 +0.8sq)·sqMs, fade = 카피가 다 사라지는 스크롤(H 배수, 선형)
//   위치(히어로 구간)는 scrollY의 순수 함수, 뛰어들기만 시간 기반(멈춘 자리에서 U가 카드 윗변에 걸쳐 떠 있는 상태가 없다).
const MOB = { s: 0.45, k: 0.92, slot: 0.88, gap: 0.07, hyst: 0.08, inMs: 520, outMs: 420, arc: 0.035, sq: 0.05, sqMs: 380, fade: 0.35 };
const easeInOutCubic = (t) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
// 원판 구간 U 회전: 응원 띠 7겹이 브랜드 그라데이션으로 녹는 동안(p .76–.84) 축하 한 바퀴.
//   그 전엔 문구 회전 속도(breath.js가 넘김)만큼 ±15° 이내로 고개만 돌린다
const SPIN = { from: 0.76, to: 0.84, sway: 15 * Math.PI / 180 };
// 와이프(원판 끝 → .c-flow): pin 끝(축하 한 바퀴 직후)부터 len·H 스크롤. p 0..burst = U 중심에서 브랜드 그라데이션 원이 톡 터지며 커져
//   U를 덮고, 이어서 대각 노이즈 띠가 그 원 가장자리에서 피어나 왼쪽 위 → 오른쪽 아래로 쓸고 지나간다.
//   pos1 = 끝(p 1)의 띠 선두 d(띠 뒤가 오른쪽 아래 모서리를 다 지난 값), r0 = 원 시작 반지름, bloom = 띠가 원에서 퍼지는 속도(반지름/p, 화면 높이 단위).
//   cards: 이 p부터 원판 문구·색점을 숨긴다(띠 아래에 있을 때 — 띠 뒤로 드러나는 원판 잔여 영역은 .c-flow와 같은 빈 크림).
const WIPE = { len: 1.2, burst: 0.20, r0: 0.03, pos1: 2.65, bloom: 11, cards: 0.45 };
// 시험 토글 ?wipe=circle(로컬 미리보기 전용, 기본은 위 대각 띠): 'U가 문을 연다' — 같은 원 터짐(burst)으로 U를 덮은 뒤
//   원은 화면 끝까지 선명하게 커지고(out: p burst → .6), U 자리에서 크림 구멍(hole: p .25 → 1)이 따라 열려 .c-flow를 드러낸다 → 브랜드 링이 바깥으로 퍼지며 빠진다.
//   노이즈·번짐 없음(가장자리 1px 미만 smoothstep). 같은 풀스크린 쿼드 한 장(새 레이어·clip-path 없음) → 합성 비용은 대각 띠와 같거나 적다
const WIPE_CIRCLE = dev.get('wipe') === 'circle';
const CIRC = { out: 0.6, hole: [0.25, 1] };
// 커튼(히어로 → .c-breath): 데스크톱 / 모바일(≤767)
const CURTAIN = {
  d: { end: 1.00, s: 0.06, r: 32, y: 0.30, dark: 0.06, orbY: 0.10, orbS: 0.06, copyY: 0.12, waveY: 1.08 },
  m: { end: 0.95, s: 0.04, r: 20, y: 0.22, dark: 0.05, orbY: 0.06, orbS: 0.04, copyY: 0.08, waveY: 0.96 },
};
// 탭 눌림(시간 임펄스, 히어로 홈에서만)
const PRESS_MS = 380;
const pressAt = (ms) => {
  if (!(ms >= 0) || ms > PRESS_MS) return 0;
  const t = ms / 1000;
  return smooth(ms / 40) * Math.exp(-t / 0.09) * Math.cos(t * Math.PI * 2 / 0.30);
};

// Hermite(값 p0→p1, 기울기 m0/m1은 '구간 길이 1' 기준)
const h3 = (p0, p1, m0, m1, t) => {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
};
const d3 = (p0, p1, m0, m1, t) => {
  const t2 = t * t;
  return (6 * t2 - 6 * t) * p0 + (3 * t2 - 4 * t + 1) * m0 + (-6 * t2 + 6 * t) * p1 + (3 * t2 - 2 * t) * m1;
};
// 와이프 띠(+ 원 터짐 항): 풀스크린 쿼드(카메라 무관). 노이즈 2옥타브로 일렁이는 대각 경계, 띠 안은 브랜드 그라데이션.
//   d = 좌상 0 → 우하 1.3. 원(uC 중심, uR 반지름) ∪ (선두 반평면 ∩ 원에서 퍼지는 반지름 uR2) − 띠 뒤(trail).
//   색은 원·띠 모두 같은 g(띠 좌표) 식 → 원 안은 분홍~라벤더, 띠로 이어질 때 이음매 없음. 경계 하이라이트도 같은 톤.
//   색 = brand.js(--b1~b4 우선)의 b1·b2·b4 세 점(g 0 / .5 / 1). 와이프 룩(3색 smoothstep) 유지를 위해 BRAND_STOPS 4점은 쓰지 않는다.
//   셰이더 상수처럼 sRGB 값을 그대로 넣는다(THREE.Color는 선형 변환이 끼어 색이 바뀐다 — jelly-u.js와 같은 방식).
const hexToVec = (THREE, hex) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
const WIPE_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const WIPE_FRAG = `
  uniform float uPos; uniform float uAspect; uniform vec2 uC; uniform float uR; uniform float uR2; uniform vec3 uCol0, uCol1, uCol2; uniform vec3 uW[7]; uniform float uWN; uniform float uMode; uniform float uRh; varying vec2 vUv;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
  vec3 pal(float gs){
    vec3 col = mix(mix(uCol0, uCol1, clamp(gs * 2.0, 0.0, 1.0)), uCol2, clamp(gs * 2.0 - 1.0, 0.0, 1.0));
    if (uWN > 0.5) { float x = gs * 6.0; col = uW[0]; for (int i = 1; i < 7; i++) col = mix(col, uW[i], smoothstep(float(i) - 1.0, float(i), x)); }
    return col;
  }
  void main(){
    vec2 q = vec2(vUv.x * uAspect, vUv.y);
    if (uMode > 0.5) {   // B4 원형 리빌(?wipe=circle): 바깥 원 uR − 크림 구멍 uRh, 선명한 경계
      float rc = length(q - vec2(uC.x * uAspect, uC.y));
      float aa = 1.5 / 900.0;
      float a = smoothstep(uR, uR - aa, rc) * (uRh > 0.0 ? smoothstep(uRh - aa, uRh, rc) : 1.0);
      float gs = smoothstep(0.0, 1.0, clamp((vUv.x * 0.75 + (1.0 - vUv.y) * 0.55) / 1.3, 0.0, 1.0));   // 색은 화면 대각(띠와 같은 축) — 반지름 기준은 과녁 줄무늬처럼 보였다
      vec3 col = pal(gs);
      col += (uWN > 0.5 ? 0.07 : 0.12) * exp(-pow((rc - uR + 0.012) / 0.012, 2.0));   // 바깥 가장자리 하이라이트 한 줄
      col += (h(gl_FragCoord.xy) - 0.5) / 255.0;
      gl_FragColor = vec4(col, a);
      return;
    }
    float d = vUv.x * 0.75 + (1.0 - vUv.y) * 0.55;                 // 좌상 → 우하
    float n = vn(q * 3.2) * 0.6 + vn(q * 7.5 + 4.0) * 0.4;
    float e = d + (n - 0.5) * 0.34;
    float rd = length(q - vec2(uC.x * uAspect, uC.y)) + (n - 0.5) * 0.12;   // 원 경계도 같은 노이즈(진폭만 작게)
    float pos = uPos, width = 0.85;
    float circ = smoothstep(uR, uR - 0.03, rd);
    float bloom = smoothstep(uR2, uR2 - 0.1, rd);
    float lead = smoothstep(pos, pos - 0.05, e) * bloom;
    float trail = smoothstep(pos - width - 0.30, pos - width, e);   // p=1: pos1 - width - 0.30 = 1.50 >= 노이즈 포함 최대 e 1.47 -> 잔상 0
    float g = clamp((e - (pos - width)) / width, 0.0, 1.0);
    vec3 c0 = uCol0, c1 = uCol1, c2 = uCol2;                         // 브랜드 b1 · b2 · b4(js/brand.js, mountJellyHero가 넣는다)
    float gs = smoothstep(0.0, 1.0, g);                               // 양 끝만 눕히고 가운데는 선형 2구간 보간(b2 평탄 구간 없음)
    vec3 col = mix(mix(c0, c1, clamp(gs * 2.0, 0.0, 1.0)), c2, clamp(gs * 2.0 - 1.0, 0.0, 1.0));
    if (uWN > 0.5) {   // 원판 1안: 응원 7색(breath.js가 넘긴 색점 순서) 그라데이션. 구간마다 부드럽게 이어 붙인다
      float x = gs * 6.0; col = uW[0];
      for (int i = 1; i < 7; i++) col = mix(col, uW[i], smoothstep(float(i) - 1.0, float(i), x));
    }
    float hl = exp(-pow((e - pos + 0.04) / 0.05, 2.0)) * bloom + exp(-pow((rd - uR + 0.025) / 0.025, 2.0)) * (1.0 - lead);
    col += (uWN > 0.5 ? 0.07 : 0.12) * min(hl, 1.0);                  // 선두·원 경계 하이라이트(7색 잔향 팔레트는 대비를 낮춰 은은하게)
    col += (h(gl_FragCoord.xy) - 0.5) / 255.0;                       // 디더(밴딩 완화)
    gl_FragColor = vec4(col, max(circ, lead) * trail);
  }`;

export function mountJellyHero({ stage, ribbon }) {
  const root = document.querySelector('[data-jelly]');
  const body = root?.querySelector('[data-jelly-body]');
  const canvas = root?.querySelector('[data-jelly-canvas]');
  const shadow = root?.querySelector('[data-jelly-shadow]');
  const copy = stage.querySelector('[data-hero-copy]');
  const orb = stage.querySelector('.c-hero__orb');
  const waves = stage.querySelector('[data-hero-waves]');
  const shade = stage.querySelector('[data-hero-shade]');
  const breath = document.querySelector('.c-breath');
  const uSlot = breath?.querySelector('[data-breath-u-slot]');   // 모바일 소개 한 장의 U 자리(데스크톱 display:none)
  if (!root || !body || !shadow) return null;

  // 투명한 버튼은 U 위에만 놓고, 포즈·스크롤 연출은 기존 렌더 루프가 계속 소유한다.
  root.removeAttribute('aria-hidden');
  const playButton = document.createElement('button');
  playButton.type = 'button';
  playButton.className = 'c-jelly__play';
  playButton.setAttribute('aria-label', '젤리 U 흔들기');
  // 재생 가능 여부는 disabled 대신 aria-disabled + tabindex로 표시한다: disabled는 포커스된 버튼에서 포커스를 날려
  // (스크롤로 히어로를 벗어나는 순간) 키보드 위치가 문서 처음으로 튄다. 클릭 차단은 [aria-disabled] pointer-events(css/hero.css)
  playButton.setAttribute('aria-disabled', 'true');
  playButton.tabIndex = -1;
  const playHint = document.createElement('span');
  playHint.id = 'jelly-play-hint';
  playHint.className = 'sr-only';
  playHint.textContent = '누르면 통통 튀며 별가루가 퍼집니다.';
  playButton.setAttribute('aria-describedby', playHint.id);
  ['✦', '✧', '✦', '✧'].forEach((glyph, i) => {
    const spark = document.createElement('span');
    spark.className = `c-jelly__spark c-jelly__spark--${i + 1}`;
    spark.textContent = glyph;
    spark.setAttribute('aria-hidden', 'true');
    playButton.append(spark);
  });
  body.append(playButton);
  root.append(playHint);   // 버튼 밖 형제: 설명이 버튼 내용(이름 계산)에 섞이지 않게
  let playOn = false;

  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMq = matchMedia('(max-width: 767px)');
  // 태블릿 세로처럼 긴 화면: U를 키우고 올린다. css/hero.css의 같은 미디어쿼리(카피 top·폴백 U)와 문자열이 같아야 한다
  const tallMq = matchMedia('(min-width: 768px) and (max-aspect-ratio: 10/11)');
  const coarse = matchMedia('(pointer: coarse)').matches;
  const lowGpu = coarse || mobileMq.matches;   // 렌더러 품질 분기(antialias·DPR 상한). 부팅 시 1회 판정
  let interactionReady = false, pendingPointerTap = null;

  // ---- 레이아웃(화면 크기 비율에서만 계산) ----
  let W = 0, H = 0, UhH = 0, UhF = 0, Ubase = 0, jw = 0, stroke = 0, mobile = false, kf = [];
  let breathTop = 0, breathSpan = 1, breathU = null;
  let dock = null;   // 모바일: { y: 자리로 뛰어드는 scrollY, b: 자리의 U 바닥(문서 좌표), g: 홈 U 바닥(화면), h: 자리의 U 높이 }. 데스크톱·reduced는 null
  let hopIn = null, hopT0 = -1e9, hopFrom = { D: 0, h: 0, y: 0 }, hopBusy = false;   // 모바일 뛰어들기 상태(null = 아직 판정 전 → 첫 판정은 애니메이션 없이)
  let dockH = 0, dockW = 0;   // 모바일 착지 계산용 기준 높이: 폭이 같고 높이 변화가 15% 미만(주소창 접힘·펼침)이면 그대로 둔다
  let spinK = 1;              // idle 좌우 돌기 가중치(apply가 씀)
  let docked = false;         // 모바일: 인트로가 끝나면 .c-jelly를 늘 문서 좌표(absolute)로 → 브라우저 스크롤이 직접 옮긴다(메인 스레드가 바빠도 히어로·카드와 같이 움직인다)
  let wipeY0 = 0, wipeLen = 1, wipeHideP = 1;   // 와이프 시작 스크롤(= pin 끝)·길이(px), U가 원에 다 덮이는 p
  const wg = { cx: 0.5, cy: 0.2, r1: 0.3, pos0: 1, rMax: 1.2 };   // 와이프 기하: 원 중심(uv, 아래 = 0)·최종 반지름(화면 높이 단위)·띠 시작 pos

  let y = window.scrollY, lastY = -1, lastSetT = 0, velY = 0, moveT = 0;
  let sway = 0, swayV = 0, wob = 0, tapT0 = -1e9, lastTap = -1e9;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, lx: 0, lt: 0 };
  let bobY = 0, uAlpha = 1, lastKey = '', copyOp = -1, curtainKey = '';
  let scrollTurn = 0, swayT = 0;   // swayT: 원판 문구 회전 속도(-1..1, breath.js)
  let wipeP = 0, full = false, fullW = 0, fullH = 0, uHidden = false, wipedCards = false;   // 와이프 진행·캔버스 풀 모드·U 렌더 제외·원판 문구 숨김
  // 원판 구간 물들임(js/breath.js가 상태만 넘긴다: absorb·base·preview·release). 보간은 tick에서 시간 기준 → ju.setTint(색, k)가 CPU(oklch)에서 정지점 4색을 섞어 uT1~uT4 uniform만 바꾼다(js/jelly-u.js mixTint)
  //   base = 흡수된 마지막 색 33%(HOLD_K)(색은 시간상수 0.22s로 교차), flash = 흡수 순간 0→55%(0.3s)→33%(0.5s), preview = 탭 0.15s→80%·0.55s 유지·0.3s→0
  //   release = 스크롤 함수(F 구간 1→0). 최종 k = (base·flash 중 큰 값 → preview 섞기) × release
  const tint = { col: [1, 1, 1], k: 0, tCol: null, tK: 0, flash: null, prev: null, rel: 1, out: [1, 1, 1], outK: 0, pe: 0 };
  // 응원 띠(원판 1안): breath.js가 찬 겹 수(set)·녹음(melt, 스크롤 함수)·색(colors)을 넘긴다. 차오름은 시간 기준(tick)
  // 수위는 스프링(ω 10, ζ .62 → ease-out + ~7% 오버슈트 후 정착), 흡수 잉크(drop)는 닿은 지점에서 0.65s 동안 퍼진다
  const band = { tgt: 0, cur: 0, v: 0, t0: 0, melt: 0, hex: null, drop: null };
  let copyBoxes = [], stageTop = 0, copyY0 = 0, hyKey = '', cur = { s: 1, ty: 0, hy: 0 };   // 히어로 카피 글자 상자(stage 좌표, 변형 전)와 현재 커튼 값
  const introT0 = performance.now() + 150;
  // 인트로(sky안, js/intro.js): html.intro-on이면 U 포즈를 인트로가 소유한다.
  //   hold: 숨김(running false) → play(poseAt): 2D 로고 U 자리에서 교체·회전 착지 → end(): 일반 pose(y)로(마지막 포즈 = 홈이라 이음매 없음)
  //   기존 등장 스프링(introOf)은 쓰지 않는다. GL 부팅은 단계별로 프레임을 나누고 인트로가 멈출 수 있다(pauseGL)
  const introOn = document.documentElement.classList.contains('intro-on') && !reducedMq.matches;
  let intro = introOn ? { hold: true } : null;
  let introRot = 0, introTiltZ = -0.12, idleW = 1;   // 인트로 y회전(2π→0)·기울기 z(0→-0.12)·idle 가중치(0→1)
  let dprHoldUntil = introOn ? Infinity : 0;          // 적응형 DPR 정지(인트로 종료 +500ms까지)
  let glPause = null, glNotBefore = 0;
  let introDone = y > 40 || introOn;

  // 히어로 카피 글자 상자를 stage 좌표(변형 전)로: 범위 상자 - 카피 상자를 현재 stage 배율로 나눠 되돌리고 offset 위치를 더한다
  // 제목은 글자 span으로 분해돼 있다(인트로 팝) → .sr-only 원문은 빼고, 같은 줄의 글자 상자는 하나로 합친다(copyGap 비용 유지)
  function measureCopy() {
    copyBoxes = [];
    if (!copy) return;
    stageTop = (stage.parentElement?.offsetTop || 0) + stage.offsetTop;
    const cr = copy.getBoundingClientRect(), sc = cr.width / (copy.offsetWidth || cr.width || 1) || 1;
    const lines = [];
    const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.parentElement?.closest('.sr-only')) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const q of range.getClientRects()) {
        if (q.width <= 1) continue;
        const line = lines.find((L) => Math.abs(L.t - q.top) < 2 && Math.abs(L.b - q.bottom) < 2);
        if (line) { line.l = Math.min(line.l, q.left); line.r = Math.max(line.r, q.right); }
        else lines.push({ l: q.left, r: q.right, t: q.top, b: q.bottom });
      }
    }
    for (const q of lines) {
      copyBoxes.push({ l: copy.offsetLeft + (q.l - cr.left) / sc, r: copy.offsetLeft + (q.r - cr.left) / sc, t: copy.offsetTop + (q.t - cr.top) / sc, b: copy.offsetTop + (q.b - cr.top) / sc });
    }
  }
  // U 상자와 히어로 카피 글자 사이 최소 간격(px, 화면). 커튼 변형(배율·이동)과 카피 이동을 반영
  function copyGap(x, bottom, uh, uw) {
    let g = Infinity;
    const cx = W / 2, by = stageTop + H;   // 배율 기준 = stage 아래 가운데
    for (const q of copyBoxes) {
      const map = (sx, sy) => [cx + (sx - cx) * cur.s, by + (stageTop + sy + cur.hy - by) * cur.s + cur.ty - y];
      const [l, t] = map(q.l, q.t), [r, b] = map(q.r, q.b);
      const gx = Math.max(l - (x + uw / 2), (x - uw / 2) - r, 0), gy = Math.max(t - bottom, (bottom - uh) - b, 0);
      g = Math.min(g, Math.hypot(gx, gy));
    }
    return g;
  }

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H) return;
    mobile = mobileMq.matches;
    const tall = tallMq.matches;
    if (breath) {
      breathTop = breath.getBoundingClientRect().top + window.scrollY;
      breathSpan = Math.max(H * 0.72, breath.offsetHeight - H);   // = pin 길이(sticky stage 100svh, 데스크톱)
    }
    const aspect = U_SIZE.w / U_SIZE.h;
    const px = Math.max(1, innerWidth / 1920);   // css --px: 1920 넘는 화면은 리본 상한도 폭에 비례(js/ribbon.js)
    stroke = ribbon?.stroke || (mobile ? W * 0.26 : clamp(W * 0.24, 240 * px, 560 * px));
    UhH = mobile ? Math.min(W * 0.70, H * 0.40) : tall ? Math.min(W * 0.55, H * 0.40) : Math.min(W * 0.34, H * 0.54);   // 히어로의 젤리 U를 키우되 카피·네비와의 안전 간격으로 최종 제한
    UhF = stroke * 0.92 / aspect;                                                // 원판 U 크기 기준: 외곽 폭 = 리본 굵기 × 0.92
    measureCopy();
    // 홈 U는 제목과 고정 내비 사이에 놓는다. 낮은 가로 화면에서도 실루엣 상단을 확보한다.
    const copyTop = copyBoxes.length ? Math.min(...copyBoxes.map((q) => q.t)) : H;
    copyY0 = copyTop;
    // 모바일: U 바닥과 제목 사이 숨 쉴 간격 6.5% H(28~64px, 그림자 포함 보이는 틈 ≈ 제목 한 줄 높이). 홈 .62(카피 69%와 짝, css/hero.css ≤767)
    const gapU = mobile ? clamp(H * 0.065, 28, 64) : 18;
    const home = { x: W * 0.5, g: Math.min(H * (mobile ? 0.62 : tall ? 0.66 : 0.73), copyTop - gapU) };
    const navBottom = document.querySelector('.c-nav')?.getBoundingClientRect().bottom || 0;
    UhH = Math.max(1, Math.min(UhH, home.g - navBottom - 20));
    Ubase = Math.max(UhH, UhF);
    jw = Ubase * 1.38;
    body.style.setProperty('--jw', `${jw}px`);
    shadow.style.setProperty('--sw', `${Ubase * aspect * 0.9}px`);

    // ---- U 경로 키프레임(화면 좌표 x, g=U 바닥) ----
    const K0 = { y: 0, x: home.x, g: home.g, h: UhH, v: [0, 0] };
    // 원판 구간: 가운데 하단. 홈에서 곧장 내려와(커튼과 같은 박자) A 구간 안에 정지 → pin 끝까지 그 자리에서 회전만
    // 모바일(소개 한 장): U 자리(.c-breath__u-slot) 바닥 − 4px에 앉는다. 자리 바닥·카드 윗변은 문서 좌표로 여기서만 잰다(측정·리사이즈 때만).
    //   히어로 구간: U 바닥 = 홈 − MOB.s·scrollY(카피와 한 몸으로 페이지보다 천천히 올라간다, 카드가 그 위로 덮어 온다)
    //   dock.y(뛰어드는 scrollY) = 자리 바닥이 화면 MOB.slot·H까지 올라온 때. 단 그 전에 카드 윗변이 U 바닥 MOB.gap·H 앞까지 오면 그때(걸쳐 보이지 않게)
    //   자리가 공간을 미리 차지해 레이아웃 점프 없음, 문서 좌표라 iOS 주소창(innerHeight 변화)과 무관(svh 기반 크기)
    const hM = Math.min(Ubase, W * 0.5, H * BREATH.mhMax);
    const restB = mobile && uSlot && !reducedMq.matches ? uSlot.getBoundingClientRect().bottom + window.scrollY - 4 : NaN;
    if (!dockH || W !== dockW || Math.abs(H - dockH) > dockH * 0.15) { dockH = H; dockW = W; }
    if (Number.isFinite(restB) && restB > 0) {
      const cardTop = breath.getBoundingClientRect().top + window.scrollY;
      const ySlot = restB - dockH * MOB.slot;
      const yGap = (cardTop - home.g - dockH * MOB.gap) / (1 - MOB.s);
      dock = { y: Math.max(1, Math.min(ySlot, yGap)), b: restB, g: home.g, h: hM };
    } else { dock = null; hopIn = null; }
    const KB = { x: W * 0.5, g: dock ? dock.b - dock.y : H * BREATH.g, h: mobile ? hM : Math.min(UhF * BREATH.h, H * BREATH.hMax), v: [0, 0] };
    breathU = { x: KB.x, bottom: KB.g, h: KB.h };
    const yE = breathTop + breathSpan;
    const yA = Math.min(breathTop + BREATH.settle * breathSpan, yE - 1);
    kf = dock ? [K0, { ...KB, y: dock.y }] : [K0, { ...KB, y: yA }, { ...KB, y: yE }];
    // 와이프: 원 중심 = U 중심(화면). 최종 반지름 = U 외접 반지름 + 0.1H(노이즈 경계까지 U를 다 덮는다) → 원이 U를 다 덮으면 U는 렌더에서 빠진다.
    //   띠 시작 pos0 = 원 중심의 d + |∇d|·반지름(원 가장자리에서 선두가 이어지게)
    wipeLen = WIPE.len * H; wipeY0 = yE;
    const uR = Math.hypot(KB.h * aspect / 2, KB.h / 2) / H;
    wg.cx = KB.x / W; wg.cy = 1 - (KB.g - KB.h / 2) / H; wg.r1 = uR + 0.1;
    wg.pos0 = wg.cx * 0.75 + (1 - wg.cy) * 0.55 + Math.hypot(0.75 / (W / H), 0.55) * wg.r1;
    { const A = W / H, cx = wg.cx * A; wg.rMax = Math.max(...[[0, 0], [A, 0], [0, 1], [A, 1]].map(([x, yv]) => Math.hypot(x - cx, yv - wg.cy))) + 0.02; }   // 원형 리빌: 가장 먼 모서리까지
    wipeHideP = WIPE.burst * (1 - Math.cbrt(1 - clamp((uR + 0.06 - WIPE.r0) / (wg.r1 - WIPE.r0))));   // easeOutCubic 역함수
    sizeRenderer();
  }

  // ---------- pose ----------
  // 키프레임 Hermite. 반환 {x,g,h,vx,vy}. 마지막 키프레임(KH, pin 끝) 뒤로는 그 자리(와이프가 덮는다)
  function descend(yy) {
    if (yy <= 0) return { x: kf[0].x, g: kf[0].g, h: kf[0].h, vx: 0, vy: 0 };
    let i = 0;
    while (i < kf.length - 2 && yy > kf[i + 1].y) i++;
    const a = kf[i], b = kf[i + 1], D = Math.max(1, b.y - a.y), t = clamp((yy - a.y) / D);
    return {
      x: h3(a.x, b.x, a.v[0] * D, b.v[0] * D, t), g: h3(a.g, b.g, a.v[1] * D, b.v[1] * D, t), h: lerp(a.h, b.h, smooth(t)),
      vx: d3(a.x, b.x, a.v[0] * D, b.v[0] * D, t) / D, vy: d3(a.g, b.g, a.v[1] * D, b.v[1] * D, t) / D,
    };
  }
  const preLean = (vx) => 6 * clamp(vx / 2, -1, 1);   // 하강 중: 수평 이동 방향으로 최대 6°
  // 와이프 진행(스크롤의 순수 함수). reduced면 0
  const wipeAt = (yy) => (reducedMq.matches || dock ? 0 : clamp((yy - wipeY0) / wipeLen));   // 모바일: 와이프 없음
  // p → 원 반지름(터짐: easeOutCubic)·띠 선두 pos·띠가 원에서 퍼진 반지름(화면 높이 단위)
  function wipeShape(p) {
    const b = WIPE.burst, r = p < b ? lerp(WIPE.r0, wg.r1, easeOutCubic(p / b)) : wg.r1;
    const t = Math.max(0, p - b);
    if (WIPE_CIRCLE) {
      // 원: 터짐(burst) 뒤 화면 끝(rMax)까지 · 구멍: CIRC.hole 구간에 0 → rMax(+여유). 화면 높이 단위
      const ro = p < b ? r : lerp(wg.r1, wg.rMax, easeOutCubic(clamp((p - b) / (CIRC.out - b))));
      const hp = clamp((p - CIRC.hole[0]) / (CIRC.hole[1] - CIRC.hole[0]));
      return { r: ro, rh: hp > 0 ? wg.rMax * (hp < 0.5 ? 4 * hp ** 3 : 1 - (-2 * hp + 2) ** 3 / 2) : 0, pos: 0, r2: 0 };
    }
    return { r, pos: wg.pos0 + t / (1 - b) * (WIPE.pos1 - wg.pos0), r2: r + t * WIPE.bloom };
  }

  // 모바일 U(문서 좌표 D = U 바닥, 높이 h, 착지 눌림 sx·sy). 히어로 경로는 scrollY의 순수 함수, 자리 ↔ 히어로 전환만 시간 기반
  function heroD(yy) { return dock.g - MOB.s * Math.max(0, yy) + Math.max(0, yy); }
  function heroH(yy) { return UhH * (1 - (1 - MOB.k) * smooth(yy / dock.y)); }
  function mobPose(yy, now) {
    const R = { D: heroD(yy), h: heroH(yy), sx: 1, sy: 1, busy: false };
    if (!hopIn && hopIn !== false) return R;   // 판정 전(인트로 중 등): 히어로 경로
    const tD = hopIn ? dock.b : R.D, tH = hopIn ? dock.h : R.h;
    const dur = hopIn ? MOB.inMs : MOB.outMs, u = (now - hopT0) / dur;
    if (u >= 1) {
      R.D = tD; R.h = tH;
      const q = hopIn ? (now - hopT0 - dur) / MOB.sqMs : 1;   // 착지 눌림 한 번(루프 없음)
      if (q < 1) { const w = Math.sin(Math.PI * clamp(q)); R.sy = 1 - MOB.sq * w; R.sx = 1 + 0.8 * MOB.sq * w; R.busy = true; }
      return R;
    }
    const e = hopIn ? easeInOutCubic(u) : easeOutCubic(u);
    // 뛰어들기 출발점은 히어로 경로를 계속 따라간다(빠른 플릭에서 U가 문서에 붙어 화면 위로 끌려 올라갔다 떨어지지 않게)
    const fD = hopIn ? hopFrom.D + heroD(yy) - heroD(hopFrom.y) : hopFrom.D;
    R.D = lerp(fD, tD, e) - (hopIn ? MOB.arc * H * 4 * u * (1 - u) : 0);   // 뛰어들 때 살짝 떠올랐다 떨어진다
    R.h = lerp(hopFrom.h, tH, e);
    R.busy = true;
    return R;
  }
  // 상태 판정(apply에서 매 프레임): 경계를 넘으면 지금 위치에서 출발하는 전환을 시작한다(되감기는 MOB.hyst만큼 여유)
  function mobState(now) {
    if (!dock || intro || reducedMq.matches) return;
    const want = hopIn === null ? y > dock.y : hopIn ? y > dock.y - MOB.hyst * H : y > dock.y;
    if (hopIn === null) { hopIn = want; hopT0 = -1e9; return; }
    if (want === hopIn) return;
    const M = mobPose(y, now);
    hopFrom = { D: M.D, h: M.h, y };
    hopIn = want; hopT0 = now;
  }

  function pose(yy, now = performance.now()) {
    const P = { gx: W / 2, gy: 0, h: UhH, sx: 1, sy: 1, lean: 0, alpha: 1, shadow: 0, turn: 0 };
    if (reducedMq.matches) { P.gy = kf[0].g - yy; P.shadow = 0.9; if (mobile && P.gy < -2) P.alpha = 0; return P; }   // 모바일: 화면 위로 나가면 숨김   // 정지: 히어로에 그대로
    // 원판 구간(.c-breath pin): 정점·교체 구간에서 옆면(막대)으로 보이지 않게 앞면 유지 + 문구 속도만큼 고개(±15°, breath.js → breathSway).
    // 응원 띠가 녹는 동안(p .76–.84) 축하 한 바퀴(끝 = 2π = 앞면). 위치는 키프레임(KA~KH)이 가운데 하단에 둔다
    const bp = clamp((yy - breathTop) / breathSpan), spin = smooth((bp - SPIN.from) / (SPIN.to - SPIN.from));
    P.turn = dock ? 0 : spin * Math.PI * 2 + (bp > 0 && bp < 1 ? swayT * SPIN.sway * (1 - spin) : 0);   // 모바일: 회전·고개 없음
    const D = descend(yy);
    P.gx = D.x; P.gy = D.g; P.h = D.h; P.lean = preLean(D.vx);
    P.shadow = 0.9 * (1 - smooth((yy - H * 0.12) / (H * 0.2)));
    // 모바일: 자리에 닿은 뒤로는 문서와 함께 올라가고, 화면 위로 다 나가면 숨긴다(alpha 0 → running() false → 렌더 정지)
    if (dock) {
      const M = mobPose(yy, now);
      P.gy = M.D - yy; P.h = M.h; P.sx = M.sx; P.sy = M.sy;
      P.gx = W / 2; P.lean = 0;
      P.alpha = P.gy < -2 ? 0 : 1;
      return P;
    }
    // 퇴장: GL이면 띠가 U를 다 덮는 순간 렌더에서 뺀다(apply). 폴백 SVG U(띠 없음)는 같은 구간에서 옅어진다
    const w = wipeAt(yy);
    P.alpha = w >= 0.999 ? 0 : glReady ? 1 : 1 - smooth((w - 0.08) / Math.max(0.01, wipeHideP - 0.08));
    return P;
  }

  // ---------- 커튼(히어로 → 숨 고르기). CSS 변수만 쓰고, 값이 바뀔 때만 쓴다 ----------
  const setVar = (el, name, v) => el && el.style.setProperty(name, v);
  function curtain(yy) {
    const C = mobile ? CURTAIN.m : CURTAIN.d;
    // hx = 히어로 퇴장 진행값(0~1). reduced-motion이면 커튼(p)은 0이고, 원판 뒤 배경 이음매(--bd-y)만 hx를 쓴다
    const hx = clamp((yy - 0.05 * H) / ((C.end - 0.05) * H));
    const p = reducedMq.matches ? 0 : hx;
    const dark = C.dark;
    const s = 1 - C.s * easeOutCubic(p);
    const r = Math.round(C.r * clamp(p / 0.35));
    const ty = Math.round(C.y * H * p * 10) / 10;
    // .c-breath: 아치 바깥 배경도 히어로 shade와 같은 --c-d로 어두워진다(흰 틈 제거, 새 리스너 없이 여기서 함께 쓴다)
    // 모바일: 카피를 U와 같은 화면 속도(MOB.s)로 — stage 변형(이동·세로 배율)을 되돌려 카피 윗줄이 홈 − MOB.s·scrollY에 오게 한다
    const hyM = dock && !reducedMq.matches ? (copyY0 - MOB.s * Math.max(0, yy) - ty + Math.max(0, yy) - H) / s + H - copyY0 : null;
    cur = { s, ty, hy: hyM ?? -C.copyY * H * p };
    if (hyM !== null) { const hk = hyM.toFixed(1); if (hk !== hyKey) { hyKey = hk; setVar(copy, '--h-y', `${hk}px`); } }
    else hyKey = '';
    const key = `${hx.toFixed(4)}|${p > 0}|${mobile}`;
    if (key === curtainKey) return;
    curtainKey = key;
    setVar(stage, '--c-s', s.toFixed(4));
    setVar(stage, '--c-y', `${ty}px`);
    setVar(stage, '--c-r', `${r}px`);
    // 이음매 띠(stage::after): 원판 아치 바깥(--paper-lo)과 히어로 하단이 만나는 수평 경계가 퇴장 초반부터 보여 빨리 올린다
    setVar(stage, '--seam-a', smooth(p / 0.06).toFixed(4));
    const d = (dark * p).toFixed(4);
    setVar(shade, '--c-d', d);
    setVar(stage, '--c-d', d);   // 이음매 띠(stage::after)가 shade와 같은 어두움을 색에 섞는다(상속 없음 → ::after에서 inherit)
    setVar(breath, '--bd', d);   // 미등록 변수라 ::before가 상속
    // 원판 뒤 배경(::before)을 위로 민 양: hx 0 = 한 화면(윗변 = 히어로 하단 톤) → 1 = 0(화면 고정, 기존과 같음).
    // 1-hx³: 아치가 대부분을 덮을 때까지 이음매를 하단 톤으로 붙잡는다. 같은 키 안에서만 써서 추가 비용 없음
    setVar(breath, '--bd-y', `${(-H * (1 - hx * hx * hx)).toFixed(1)}px`);   // classic도 같은 방식(이음매 띠 ::after와 짝)
    setVar(orb, '--o-y', `${(C.orbY * H * p).toFixed(1)}px`);
    setVar(orb, '--o-s', (1 + C.orbS * p).toFixed(4));
    setVar(waves, '--wave-y', `${(-C.waveY * H * easeOutCubic(p)).toFixed(1)}px`);
    setVar(waves, '--wave-a', (1 - 0.22 * smooth(p)).toFixed(4));
    if (hyM === null) setVar(copy, '--h-y', `${(-C.copyY * H * p).toFixed(1)}px`);
  }

  // ---------- 적용 ----------
  function introOf(now) {
    if (introDone || reducedMq.matches) return { k: 1, a: 1 };
    const u = clamp((now - introT0) / 1100);
    if (u >= 1) { introDone = true; return { k: 1, a: 1 }; }
    return { k: lerp(0.55, 1, 1 - Math.exp(-u * 7) * Math.cos(u * 14)), a: clamp(u * 4) };
  }
  function apply(now = performance.now()) {
    if (!W) return;
    curtain(y);
    mobState(now);
    let P = pose(y, now);
    hopBusy = !!dock && !intro && mobPose(y, now).busy;
    const I = introOf(now);
    idleW = 1; introRot = 0; introTiltZ = -0.12;
    if (intro) {
      const Q = intro.poseAt ? intro.poseAt(now) : null;
      if (!Q) P = { ...P, alpha: 0, shadow: 0 };   // hold: 오버레이 아래에서 숨김
      else {
        P = { ...P, gx: Q.gx, gy: Q.gy, h: Q.k * Ubase, sx: Q.sx, sy: Q.sy, lean: 0, alpha: 1, shadow: Q.shadow ?? 0.9 * Q.idleW };
        idleW = Q.idleW; introRot = Q.rot; introTiltZ = Q.tiltZ;
      }
    }
    const idleK = reducedMq.matches ? 0 : 1 - smooth(y / (H * 0.12));
    spinK = dock ? idleK : 1;   // 모바일: idle 좌우 돌기는 히어로 홈에서만(따라오는 중·자리에서는 앞면으로 가만히)
    // 커서 쏠림(히어로 홈에서만): 틸트와 같은 pointer 값으로 x ±2.5%W · y ±2%W
    const lookK = idleK * idleW;
    const gx = P.gx + pointer.x * W * 0.025 * lookK;
    const gy = P.gy + bobY * idleK * idleW + pointer.y * W * 0.02 * lookK;
    const k = (P.h / Ubase) * I.k;
    const pr = reducedMq.matches ? 0 : pressAt(now - tapT0);
    // 인트로 회전: GL이면 셰이더 메시가 y로 돈다(renderOnce). 폴백 SVG면 scaleX = cos(회전)으로 도는 것처럼
    const tapMs = now - tapT0;
    const tapLean = !reducedMq.matches && tapMs >= 0 && tapMs < 640
      ? -12 * Math.sin(tapMs / 1000 * Math.PI * 6) * Math.exp(-tapMs / 320) : 0;
    const sx = P.sx * (1 + 0.17 * pr) * (!glReady ? Math.cos(introRot + P.turn) : 1), sy = P.sy * (1 - 0.20 * pr);
    const alpha = P.alpha * I.a;
    const canPlay = !reducedMq.matches && !intro && y <= H * 0.035 && alpha > 0.95;
    interactionReady = canPlay;
    if (playOn !== canPlay) {
      playOn = canPlay;
      playButton.setAttribute('aria-disabled', String(!canPlay));
      // 탭 순서에서만 빠진다. 이미 포커스가 있으면 그대로 두어 포커스를 잃지 않는다(재생은 playJelly의 interactionReady가 막는다)
      playButton.tabIndex = canPlay ? 0 : -1;
    }
    scrollTurn = P.turn || 0;
    const lean = P.lean + tapLean;
    // 와이프: 띠가 보이는 동안만 캔버스 풀 모드. U는 같은 화면 위치에 그대로 그려지고(place → renderOnce의 카메라 프러스텀), 띠가 다 덮으면 렌더에서 빠진다
    wipeP = intro ? 0 : wipeAt(y);
    const wantFull = glReady && wipeP > 0.001 && wipeP < 0.999;
    // 모바일 주소창 접힘/펼침으로 innerHeight만 소폭(<15%) 바뀌면 setSize(버퍼 재할당·깜빡임)를 반복하지 않는다. 큰 변화(회전 등)만 재할당.
    const switched = wantFull !== full || (full && Math.abs(innerHeight - fullH) > fullH * 0.15);
    if (switched) { full = wantFull; sizeRenderer(false); }
    uHidden = full && wipeP >= wipeHideP;
    const wc = wipeP >= WIPE.cards;
    if (wc !== wipedCards) { wipedCards = wc; breath?.classList.toggle('is-wiped', wc); }
    place.x = gx; place.y = gy - 0.362 * jw * sy * k; place.kx = sx * k; place.ky = sy * k;
    // 모바일(인트로 뒤): 문서 좌표로 쓴다(.c-jelly absolute). 자리에 앉은 뒤엔 값이 스크롤과 무관해져 쓰기도 멈춘다
    const dk = !!dock && !intro && !full;
    if (dk !== docked) { docked = dk; root.classList.toggle('is-docked', dk); }
    const oy = dk ? y : 0;
    const key = `${r1(gx)}|${r1(gy + oy)}|${k.toFixed(3)}|${sx.toFixed(3)}|${sy.toFixed(3)}|${lean.toFixed(1)}|${P.turn.toFixed(3)}|${alpha.toFixed(3)}|${P.shadow.toFixed(2)}|${full}`;
    if (key !== lastKey) {
      lastKey = key;
      // 풀 모드: 몸체 = 화면(0,0, 배율 1). 원점은 U 바닥(50% 86.2%, CSS transform-origin)
      body.style.transform = full ? 'translate3d(0px, 0px, 0)'
        : `translate3d(${rpx(gx - jw * 0.5)}px, ${rpx(gy + oy - jw * 0.862)}px, 0) rotate(${lean.toFixed(2)}deg) scale(${(sx * k).toFixed(3)}, ${(sy * k).toFixed(3)})`;
      body.style.opacity = alpha.toFixed(3);
      root.style.visibility = alpha < 0.004 ? 'hidden' : '';
      uAlpha = alpha;
      shadow.style.transform = `translate3d(${rpx(gx)}px, ${rpx(P.gy + oy + Ubase * k * 0.01)}px, 0) scale(${k.toFixed(3)}, ${k.toFixed(3)})`;
      shadow.style.opacity = (P.shadow * I.a).toFixed(3);
    }
    if (switched) renderOnce(now);   // 크기 전환으로 비워진 캔버스를 같은 프레임에 다시 그린다(빈 프레임 방지)
    // 히어로 카피: U가 지나가기 전에 먼저 사라진다
    // 홈의 idle 이동은 제목 명도에 영향을 주지 않는다. 스크롤 경로가 글자에 접근하면 0까지 페이드한다.
    if (copy) {
      // 모바일: 카피는 U와 한 몸으로 천천히 올라가며 선형으로 늦게 사라진다(0 → MOB.fade·H)
      let op = reducedMq.matches ? 1 : dock ? 1 - clamp(y / (H * MOB.fade)) : 1 - smooth(y / (H * 0.32));
      if (!reducedMq.matches && y > 0 && op > 0 && copyBoxes.length) {
        const uh = P.h * sy, uw = uh * (U_SIZE.w / U_SIZE.h) * (sx / sy);
        const g = copyGap(P.gx, P.gy, uh, uw);
        op = Math.min(op, smooth((g - 20) / 10));
      }
      op = +op.toFixed(3);
      if (op !== copyOp) { copyOp = op; copy.style.opacity = op; }
    }
  }

  // ---------- 스크롤 입력(scroll.js) ----------
  // 스크롤이 멈춰도 drawn이 수렴하는 동안 scroll.js가 계속 부른다 → 같은 y여도 apply(키 비교로 쓰기는 변할 때만)
  function setScroll(ny) {
    const now = performance.now();
    if (ny !== lastY) {
      const dt = Math.max(0.008, (now - lastSetT) / 1000);
      if (lastY >= 0) {
        velY = (ny - lastY) / dt;
        if (!dock) wob = Math.max(wob, clamp(Math.abs(velY) / 4000, 0, 0.6));   // 모바일: 스크롤 속도로 출렁이지 않는다(안착감)
      }
      lastSetT = now; moveT = now; lastY = ny; y = ny;
      if (introDone === false && ny > 40) introDone = true;
    }
    apply(now);
    // 풀 모드(와이프)는 띠가 스크롤에 직결 → DOM과 같은 프레임에 그린다(tick은 같은 프레임이면 건너뛴다)
    if (full) { renderOnce(now); lastRender = now; }
    wake();
  }
  function relayout() { lastKey = ''; curtainKey = ''; hyKey = ''; layout(); apply(); }

  // ---------- three / 렌더 ----------
  let THREE = null, renderer = null, scene = null, camera = null, ju = null, glReady = false;
  let dprBase = 1, dpr = 1, dprFloor = 0.8, ema = 16, wipeMesh = null, camKey = '';
  const place = { x: 0, y: 0, kx: 1, ky: 1 };   // U 월드 원점(캔버스 중심)의 화면 좌표·배율(apply가 쓴다, 풀 모드 카메라용)

  // 캔버스 크기: 평소 = U 상자(jw, CSS transform으로 움직임) / 풀 모드 = 화면(와이프 동안만, 스크롤 1회 진입·이탈 때만 재할당)
  // 버퍼 픽셀 예산(디바이스 px, 풀 모드·평소 공통): 노이즈 셰이더 채움·재할당 비용이 화면 넓이에 비례 → 큰 모니터(2560@2 = 8.3MP)도 ≤2.5MP.
  //   1 하한은 두지 않는다(2560×1440@1 = 3.7MP로 예산 초과). U는 와이프 진입 몇 %만에 원에 덮이고 띠는 부드러운 노이즈라 해상도 차이가 안 보인다.
  const FULL_PX_BUDGET = 2.5e6;
  let bufKey = '';
  function sizeRenderer(draw = true) {
    if (!renderer || !jw) return;
    if (full) { fullW = W; fullH = innerHeight; }
    body.style.width = full ? `${fullW}px` : '';
    body.style.height = full ? `${fullH}px` : '';
    const w = Math.round(full ? fullW : jw), h = Math.round(full ? fullH : jw);
    // 풀 모드 DPR 상한: 데스크톱 1.5 / 터치·모바일 1.0 / 픽셀 예산(√(예산/CSS 넓이))
    // 평소(U 상자)도 같은 2.5MP 예산: 2560@2(jw ≈1070 → 2140² = 4.6MP)·4K에서만 걸린다. 1440@2는 1342² = 1.8MP라 그대로(같은 버퍼·같은 선명도)
    const pr = Math.min(full ? Math.min(dpr, lowGpu ? 1 : 1.5) : dpr, Math.sqrt(FULL_PX_BUDGET / (w * h)));
    // 실제 버퍼 크기가 같으면 건너뛴다: canvas.width 대입은 값이 같아도 버퍼를 비우고 재할당한다(adaptDpr가 풀 모드 상한 위에서 오르내릴 때 등)
    const key = `${w}|${h}|${Math.floor(w * pr)}|${Math.floor(h * pr)}`;
    if (key === bufKey) return;
    bufKey = key;
    // 1회 할당: setPixelRatio는 내부에서 setSize(재할당)를 한 번 더 부르므로 쓰지 않는다. 스타일 크기는 CSS(body)가 맡는다
    renderer.setDrawingBufferSize(w, h, pr);
    if (draw && glReady) renderOnce(performance.now());   // 재할당이 캔버스를 비우므로 같은 프레임에 다시 그린다(빈 프레임 방지)
  }
  // 카메라: 평소 = U 상자 대칭 프러스텀 / 풀 모드 = 화면 전체(U 원점이 place에 오게, 배율 kx·ky). 바뀔 때만 행렬 갱신
  function placeCamera() {
    const half = (U_SIZE.h * 1.38) / 2, u = (2 * half) / jw;
    const f = full
      ? [-place.x * u / place.kx, (fullW - place.x) * u / place.kx, place.y * u / place.ky, -(fullH - place.y) * u / place.ky]
      : [-half, half, half, -half];
    const key = f.map((v) => v.toFixed(4)).join('|');
    if (key === camKey) return;
    camKey = key;
    [camera.left, camera.right, camera.top, camera.bottom] = f;
    camera.updateProjectionMatrix();
  }

  const idle = () => new Promise((res) => (window.requestIdleCallback ? requestIdleCallback(() => res(), { timeout: 1000 }) : setTimeout(res, 50)));
  const nextFrame = () => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));   // 이번 프레임 렌더 직후
  const mark = (name) => { try { performance.mark(name); } catch {} };
  // staged(인트로): idle을 기다리지 않고 바로 시작하되 단계마다 프레임을 나눈다.
  //   import는 즉시(네트워크), 무거운 단계(context·메시·setSize·compile·워밍 render)는 glNotBefore(로고 색 순환 구간) 이후,
  //   인트로가 pauseGL(true)하면(블롭 구간) 다음 단계에서 멈췄다가 풀리면 이어간다.
  async function bootGL(staged = false) {
    const gate = async (heavy) => {
      if (!staged) return;
      await nextFrame();
      for (;;) {
        if (glPause) { await glPause.p; continue; }
        const w = heavy ? glNotBefore - performance.now() : 0;
        if (w > 1) { await new Promise((res) => setTimeout(res, w)); continue; }
        return;
      }
    };
    try {
      // three 평가(모바일 수백 ms 한 덩어리)도 색 순환 구간으로: 받기는 head modulepreload가 이미 시작했다
      await gate(true);
      THREE = await import(THREE_URL);
      mark('three:imported');
      await gate(false);
      const { createJellyU } = await import('./jelly-u.js');
      await gate(true);
      // MSAA는 모바일도 켠다 — 끄면 U 윤곽이 계단처럼 지글거린다. 버퍼는 U 상자뿐이고 2.5MP 예산이 상한이라 비용이 작다
      const glOpts = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' };
      const gl = canvas.getContext('webgl2', glOpts) || canvas.getContext('webgl', glOpts);
      if (!gl) throw new Error('no webgl');
      renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true });
      renderer.setClearColor(0x000000, 0);
      dprBase = Math.min(devicePixelRatio || 1, 2);   // 상한 2(낮추면 3x 화면에서 U가 흐리고 계단진다. 버퍼는 U 상자 ≈ 200²px). 적응형 DPR은 이 아래에서만 오르내린다
      dpr = dprBase;
      dprFloor = lowGpu ? Math.min(dprBase, 1.5) : 0.8;   // 적응형 하한: 모바일은 1.5 아래로 내리면 U가 지글거린다
      await gate(true);
      scene = new THREE.Scene();
      const half = (U_SIZE.h * 1.38) / 2;
      camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 20);
      camera.position.set(0, 0, 8);
      const brand = readBrandColors();
      ju = createJellyU(THREE, { coarse, colors: brand });
      scene.add(ju.holder);
      // 와이프 쿼드(풀 모드에서만 보임): 카메라 무관, 항상 마지막(U 위)에 그린다. 아래 선컴파일에 포함되게 보이는 상태로 추가
      wipeMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
        vertexShader: WIPE_VERT, fragmentShader: WIPE_FRAG, transparent: true, depthTest: false, depthWrite: false,
        uniforms: { uPos: { value: 0 }, uAspect: { value: 1.6 }, uC: { value: new THREE.Vector2(0.5, 0.2) }, uR: { value: 0 }, uR2: { value: 0 }, uMode: { value: WIPE_CIRCLE ? 1 : 0 }, uRh: { value: 0 },
          uCol0: { value: hexToVec(THREE, brand[0]) }, uCol1: { value: hexToVec(THREE, brand[1]) }, uCol2: { value: hexToVec(THREE, brand[3]) },
          uW: { value: Array.from({ length: 7 }, () => new THREE.Vector3()) }, uWN: { value: 0 } },
      }));
      wipeMesh.renderOrder = 100; wipeMesh.frustumCulled = false;
      if (band.hex) applyPalette();
      scene.add(wipeMesh);
      if (reducedMq.matches) { ju.uniforms.uBreath.value = 0; ju.spinner.rotation.y = -0.28; }
      await gate(true);
      sizeRenderer();
      // 셰이더 선컴파일: 첫 렌더의 콜드 컴파일(수백 ms long task)이 스크롤 중에 걸리지 않게 유휴 시간에 미리 한다.
      // compileAsync(KHR_parallel_shader_compile)가 있으면 메인 스레드를 막지 않는다. 그동안 폴백 SVG U가 보인다
      if (staged) await gate(true); else await idle();
      if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
      wipeMesh.visible = false;
      mark('gl:compiled');
      if (staged) await gate(true); else await idle();
      glReady = true;
      renderOnce(performance.now());   // 워밍 render(인트로 중이면 숨긴 상태에서 1회)
      mark('gl:warm');
      root.classList.add('is-gl');
      setTimeout(() => root.classList.add('is-gl-done'), 450);
      wake();
    } catch (err) {
      glReady = false;   // 폴백 SVG U가 그대로 남는다(pose는 계속 동작)
      console.info('[jelly] WebGL 폴백:', err && err.message);
    }
  }

  function renderOnce(now) {
    if (!glReady) return;
    const t = now / 1000, U = ju.uniforms;
    U.uTime.value = t; U.uWob.value = wob; U.uSway.value = sway;
    placeCamera();
    ju.holder.visible = !uHidden;
    wipeMesh.visible = full;
    if (full) {
      const U = wipeMesh.material.uniforms, S = wipeShape(wipeP);
      U.uPos.value = S.pos; U.uR.value = S.r; U.uR2.value = S.r2; U.uRh.value = S.rh || 0;
      U.uAspect.value = fullW / Math.max(1, fullH); U.uC.value.set(wg.cx, wg.cy);
    }
    ju.setTint?.(tint.out, tint.outK);   // 물든 정지점 색은 jelly-u.js가 oklch로 섞는다(값이 바뀔 때만 계산)
    // 응원 띠: 7겹 다 차면 꼭대기 경계를 점 위로 밀어 올려 전부 덮는다. 녹음(melt) 동안 경계가 넓어지며(번짐) 세기 → 0 = 브랜드 그라데이션
    // 응원 액체: 수위(7 = 가득, 오버슈트 뒤 정착 진동에도 수면이 다시 생기지 않게 6.9 위는 가득으로) · 녹음 · 미리보기 동안 비켜 줌
    const fill = band.tgt === 7 && band.cur > 6.9 ? 7 : Math.max(0, band.cur);
    ju.setBands?.(fill, 1 - tint.pe, band.melt);
    const dAge = band.drop ? (performance.now() - band.drop.t0) / 650 : 1;
    ju.setDrop?.(band.drop?.rgb, clamp(dAge), dAge >= 0 && dAge < 1 ? 1 - band.melt : 0);
    if (!reducedMq.matches) {
      // idle(숨쉬는 좌우 흔들림·커서 틸트)은 인트로 착지 동안 0→1로 서서히, 인트로 회전(2π→0)은 그 위에 더한다
      ju.spinner.rotation.y = (Math.sin(t * 0.55) * 0.30 + pointer.x * 0.35) * idleW * spinK + introRot + scrollTurn;
      ju.tilt.rotation.x = 0.04 + pointer.y * 0.12 * idleW;
      ju.tilt.rotation.z = introTiltZ;
    }
    renderer.render(scene, camera);
  }

  // ---------- 물들임(시간 기준). 진행 중이면 true(tick의 moving 조건) ----------
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  // 물들임 색은 흰색 22%를 섞은 파스텔로 쓴다: 원색을 젤리 음영과 섞으면 칙칙한 올리브/회색이 된다
  const tintRgb = (h) => hexRgb(h).map((c) => c + (1 - c) * 0.22);
  const tintRgbBand = (h) => hexRgb(h).map((c) => c + (1 - c) * 0.20);   // 액체 색 = 흰색 20%(덜 섞으면 민트가 쨍한 시안으로 뜬다)
  const FLASH_K = 0.3;    // 섬광(은은하게): 아직 액체가 안 찬 윗부분이 잠깐 그 색으로. 흡수 신호는 닿은 지점의 잉크 번짐 + 수위가 맡는다
  const HOLD_K = 0;       // 정착 물들임 없음: 흡수 상태는 응원 띠(쌓기)가 보여 준다
  function tintStep(now, dt) {
    const T = tint;
    const a = 1 - Math.exp(-dt / 0.22);
    let busy = false;
    let fk = 0;
    if (T.flash) {
      const t = now - T.flash.t0;
      if (t >= 0) {
        if (!T.flash.hit) {   // 색점이 U에 닿는 순간: 출렁임 0.3s + 바탕색을 이 색 25%로(교차)
          T.flash.hit = true;
          if (T.k < 0.01) T.col = T.flash.col.slice();
          T.tCol = T.flash.col; T.tK = HOLD_K;
          wob = Math.max(wob, 0.7); swayV += 1.1;
        }
        fk = t < 300 ? FLASH_K * easeOutCubic(t / 300) : lerp(FLASH_K, HOLD_K, smooth((t - 300) / 500));
        if (t > 800) T.flash = null;
      }
      busy = true;
    }
    if (T.tCol) for (let i = 0; i < 3; i++) T.col[i] = lerp(T.col[i], T.tCol[i], a);
    T.k = lerp(T.k, T.tK, a);
    if (Math.abs(T.k - T.tK) < 0.002) T.k = T.tK; else busy = true;
    if (T.tCol && Math.abs(T.col[0] - T.tCol[0]) + Math.abs(T.col[1] - T.tCol[1]) + Math.abs(T.col[2] - T.tCol[2]) > 0.004) busy = true;
    // 흡수 섬광 동안은 섬광 색을 그대로 쓴다(바탕색 교차 0.22s 동안 두 응원색이 섞여 회갈색이 되지 않게)
    let col = T.flash && fk > T.k ? T.flash.col : T.col, k = Math.max(T.k, fk);
    if (T.prev) {
      const t = now - T.prev.t0;
      const e = t < 150 ? easeOutCubic(t / 150) : t < 700 ? 1 : 1 - smooth((t - 700) / 300);
      if (t > 1000) T.prev = null;
      else {
        col = (k > 0.004 ? col : T.prev.col).map((c, i) => lerp(c, T.prev.col[i], e));
        k = lerp(k, 0.8, e);
        busy = true;
      }
    }
    T.out = col; T.outK = k * T.rel;
    // 미리보기 동안은 쌓인 띠를 비켜 준다(탭한 색이 U 전체에 보이게, 끝나면 띠 복귀)
    T.pe = T.prev ? (() => { const t = now - T.prev.t0; return t < 150 ? easeOutCubic(t / 150) : t < 700 ? 1 : 1 - smooth((t - 700) / 300); })() : 0;
    // 띠 차오름: 흡수 비행이 닿는 시점(t0)부터 τ .12s로 한 겹. 되감기는 바로 줄어든다
    if (now >= band.t0 && (band.cur !== band.tgt || band.v !== 0)) {
      const W0 = 10, Z = 0.62;
      band.v += ((band.tgt - band.cur) * W0 * W0 - 2 * Z * W0 * band.v) * dt;
      band.cur += band.v * dt;
      if (Math.abs(band.tgt - band.cur) < 0.003 && Math.abs(band.v) < 0.02) { band.cur = band.tgt; band.v = 0; } else busy = true;
    } else if (band.cur !== band.tgt) busy = true;
    if (band.drop && now - band.drop.t0 < 700) busy = true;
    return busy;
  }

  // ---------- 루프 ----------
  let raf = 0, lastT = 0, lastRender = 0, prevTick = 0;
  const running = () => !document.hidden && (uAlpha > 0.004 || !introDone) && !reducedMq.matches;   // 등장 중(alpha 0에서 시작)에도 돈다
  function wake() { if (!raf && running()) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }

  function tick(now) {
    raf = 0;
    if (!running()) return;
    const introLive = !introDone || !!intro;
    const tinting = tintStep(now, Math.min(0.05, (now - lastT) / 1000));
    const moving = introLive || tinting || now - tapT0 < PRESS_MS || now - moveT < 220 || hopBusy || Math.abs(sway) > 0.004 || Math.abs(swayV) > 0.03 || wob > 0.012 || now - pointer.lt < 400;
    if (!moving && now - lastRender < 32) { raf = requestAnimationFrame(tick); return; }   // 정지: 30fps
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    // 스프링: 스크롤 속도에 끌려 쏠렸다가 출렁이며 돌아온다
    const target = dock ? 0 : clamp(-velY * 0.00022, -0.6, 0.6) * (now - moveT < 220 ? 1 : 0);   // 모바일: 스크롤 쏠림 스프링 없음
    swayV += (-120 * (sway - target) - 7 * swayV) * dt;
    sway += swayV * dt;
    wob *= Math.exp(-dt * 3.2);
    if (now - moveT > 220) velY *= Math.exp(-dt * 8);
    // 커서 추종: quickTo(0.6s)류 — 시간상수 0.2s(0.6s에 95%)
    pointer.x = lerp(pointer.x, pointer.tx, 1 - Math.exp(-dt * 5));
    pointer.y = lerp(pointer.y, pointer.ty, 1 - Math.exp(-dt * 5));
    bobY = Math.sin(now / 1000 * 1.3) * H * 0.006;   // 호버 밥(히어로 홈에서만 보이도록 apply에서 idleK를 곱한다)
    apply(now);
    // 풀 모드: setScroll이 이번 프레임에 이미 그렸으면 건너뛰고, U가 띠 아래로 빠진 뒤 정지 상태면 다시 그릴 것이 없다
    if (!(full && (now - lastRender < 8 || (uHidden && !moving)))) { renderOnce(now); lastRender = now; }
    if (moving && glReady && now >= dprHoldUntil) {   // adaptDpr(인트로 중·종료 +500ms까지 정지: setSize가 캔버스를 비우고 재할당한다)
      ema = ema * 0.92 + (now - (prevTick || now)) * 0.08;
      if (ema > 24 && dpr > dprFloor) { dpr = Math.max(dprFloor, dpr * 0.85); sizeRenderer(); ema = 16; }
      else if (ema < 14 && dpr < dprBase) { dpr = Math.min(dprBase, dpr * 1.08); sizeRenderer(); }
    }
    prevTick = now;
    raf = requestAnimationFrame(tick);
  }

  // 포인터: 마우스만(터치는 스크롤과 충돌). 위치 → 틸트, 속도 → 스웨이 킥
  function onPointer(e) {
    if (e.pointerType !== 'mouse' || reducedMq.matches) return;
    const nx = e.clientX / innerWidth * 2 - 1, ny = e.clientY / innerHeight * 2 - 1;
    const now = performance.now();
    if (pointer.lt) {
      const vx = (nx - pointer.lx) / Math.max(0.008, (now - pointer.lt) / 1000);
      swayV += clamp(vx * 0.35, -2, 2);
      wob = Math.max(wob, clamp(Math.abs(vx) * 0.25, 0, 0.5));
    }
    pointer.lx = nx; pointer.lt = now; pointer.tx = nx; pointer.ty = ny;
    wake();
  }
  addEventListener('pointermove', onPointer, { passive: true });
  function playJelly(clientX = null, clientY = null) {
    const now = performance.now();
    if (!interactionReady || now - lastTap < 620) return;
    lastTap = now;
    tapT0 = now;
    const hit = playButton.getBoundingClientRect();
    const ox = clientX == null ? 0.5 : clamp((clientX - hit.left) / Math.max(1, hit.width));
    const oy = clientY == null ? 0.5 : clamp((clientY - hit.top) / Math.max(1, hit.height));
    playButton.style.setProperty('--spark-x', `${(ox * 100).toFixed(1)}%`);
    playButton.style.setProperty('--spark-y', `${(oy * 100).toFixed(1)}%`);
    wob = Math.max(wob, 1.25);
    swayV += 1.7;
    playButton.classList.remove('is-playing');
    void playButton.offsetWidth;
    playButton.classList.add('is-playing');
    wake();
  }
  // 버튼 hit-test가 다른 레이어의 stacking context에 막혀도 U 위치에서 탭을 안정적으로 인식한다.
  // 포인터를 눌렀다가 스크롤한 경우는 10px 이동 기준으로 걸러 세로 스크롤을 보존한다.
  const onPlayPointerDown = (e) => {
    if (!interactionReady || (e.target instanceof Element && e.target.closest('a,button,input,textarea,select,[role="button"]') && !playButton.contains(e.target))) return;
    const r = playButton.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    pendingPointerTap = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPlayPointerUp = (e) => {
    const p = pendingPointerTap;
    if (!p || p.id !== e.pointerId) return;
    pendingPointerTap = null;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 10) playJelly(e.clientX, e.clientY);
  };
  const onPlayPointerCancel = () => { pendingPointerTap = null; };
  addEventListener('pointerdown', onPlayPointerDown, { capture: true, passive: true });
  addEventListener('pointerup', onPlayPointerUp, { capture: true, passive: true });
  addEventListener('pointercancel', onPlayPointerCancel, { capture: true, passive: true });
  playButton.addEventListener('click', (e) => { if (e.detail === 0) playJelly(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  // 리사이즈(stage 크기 변화): rAF로 묶어 다시 레이아웃
  let rz = 0;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(relayout); }) : null;
  ro?.observe(stage);
  mobileMq.addEventListener?.('change', relayout);
  tallMq.addEventListener?.('change', relayout);
  reducedMq.addEventListener?.('change', () => { relayout(); wake(); });

  layout();
  apply();
  wake();

  // three는 load → idle 뒤에 받는다(LCP·초기 스크립트 경합 회피). 폴백 U가 먼저 보인다.
  // 인트로 재생 중이면 지금 바로 단계별로(무거운 단계는 로고 색 순환 구간 = 시작 +0.7s(모바일 +0.4s)부터, head가 three를 미리 받아 둔다)
  if (introOn) {
    glNotBefore = performance.now() + (mobileMq.matches ? 400 : 700);
    bootGL(true);
  } else {
    const start = () => (window.requestIdleCallback ? requestIdleCallback(() => bootGL(false), { timeout: 2500 }) : setTimeout(() => bootGL(false), 400));
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  }

  // 인트로(js/intro.js) 제어면. 인트로가 없으면 쓰이지 않는다
  const introApi = {
    get glReady() { return glReady; },
    metrics: () => ({ W, H, Ubase }),
    home: () => ({ gx: kf[0] ? kf[0].x : W / 2, gy: kf[0] ? kf[0].g : H * 0.62, k: (kf[0] ? kf[0].h : UhH) / (Ubase || 1) }),
    // 교체: poseAt(now) -> { gx, gy(U 바닥), k(Ubase 배율), sx, sy, rot, tiltZ, idleW }. 같은 프레임에 그려 빈 캔버스 프레임이 없게
    play(poseAt) {
      intro = { poseAt };
      lastKey = '';
      const now = performance.now();
      apply(now);
      renderOnce(now);
      wake();
    },
    kick(v = 1) { wob = Math.max(wob, v); swayV += 0.8 * v; wake(); },   // 착지 출렁임(uWob 임펄스). 스웨이도 같은 세기 비율로
    end() {
      if (!intro) return;
      intro = null;
      lastKey = '';
      dprHoldUntil = performance.now() + 500;
      apply();
      wake();
    },
    // 블롭 구간: GL 부팅 단계 진행 정지(진행 중인 단계 다음에서 멈춤) / 재개
    pauseGL(on) {
      if (on && !glPause) { let res; const p = new Promise((r) => { res = r; }); glPause = { p, res }; }
      else if (!on && glPause) { const g = glPause; glPause = null; g.res(); }
    },
  };

  // 원판 구간(js/breath.js) 제어면: 상태 대입 + wake만(탭 INP). 보간·uniform 쓰기는 tick
  const tintApi = {
    absorb(hex, delay = 0) { tint.flash = { col: tintRgb(hex), t0: performance.now() + delay, hit: false }; wake(); },
    base(hex) {   // 흡수 상태가 바뀜(되감기·건너뛰기): 깜빡임 없이 바탕색만
      tint.flash = null;
      if (hex) { tint.tCol = tintRgb(hex); if (tint.k < 0.01) tint.col = tint.tCol.slice(); tint.tK = HOLD_K; } else tint.tK = 0;
      wake();
    },
    preview(hex) { tint.prev = { col: tintRgb(hex), t0: performance.now() }; wob = Math.max(wob, 0.4); swayV += 0.6; wake(); },
    release(k) { if (k !== tint.rel) { tint.rel = k; wake(); } },
  };
  // 응원 띠 제어면(js/breath.js): set(n, delay) 찬 겹 수(delay < 0 = 즉시), melt(m) 0..1(스크롤 함수), colors(hex 7개, 색점 순서)
  function applyPalette() {
    if (!ju || !band.hex) return;
    ju.setPalette?.(band.hex.map(tintRgbBand));
    if (wipeMesh) {
      // 와이프 = 브랜드 그라데이션 위주 + 7색은 잔향만: 각 응원색을 같은 위치(i/6)의 브랜드색 쪽으로
      // oklch 60% 당기고(탁해지지 않는 극좌표 보간) 흰색 8%로 채도를 살짝 낮춘다 → 무지개가 아니라 브랜드 띠에 색 기운만
      const br = readBrandColors().map(hexRgb);
      const brandAt = (t) => {
        let j = 0; while (j < BRAND_STOPS.length - 2 && t > BRAND_STOPS[j + 1]) j++;
        const k = clamp((t - BRAND_STOPS[j]) / (BRAND_STOPS[j + 1] - BRAND_STOPS[j]));
        return mixTint(br[j], br[j + 1], k, true);
      };
      band.hex.forEach((h, i) => {
        const c = mixTint(hexRgb(h), brandAt(i / 6), 0.6, true).map((v) => v + (1 - v) * 0.08);
        wipeMesh.material.uniforms.uW.value[i]?.fromArray(c);
      });
      wipeMesh.material.uniforms.uWN.value = 1;
    }
  }
  const bandApi = {
    colors(list) { band.hex = list.slice(0, 7); applyPalette(); wake(); },
    set(n, delay = -1) {
      if (n === band.tgt) return;
      const grow = n > band.tgt;
      band.tgt = n;
      if (delay < 0) { band.cur = n; band.v = 0; band.drop = null; }
      else {
        band.t0 = performance.now() + (grow ? delay : 0);
        // 흡수 잉크: 닿는 순간(delay 뒤) U 중심(색점 비행 목표)에서 그 색이 퍼지고, 수위가 뒤따라 오른다(t0를 잉크보다 90ms 늦춤)
        if (grow && band.hex?.[n - 1]) { band.drop = { t0: band.t0, rgb: tintRgbBand(band.hex[n - 1]) }; band.t0 += 90; }
      }
      wake();
    },
    melt(m) { if (m !== band.melt) { band.melt = m; wake(); } },
  };

  const api = {
    setScroll, relayout, intro: introApi, tint: tintApi, bands: bandApi,
    breathU: () => breathU,
    // 원판 문구 회전 속도(-1..1) → U 고개(±15°). 값 대입 + wake만(apply는 다음 tick)
    breathSway(v) { if (v !== swayT) { swayT = v; moveT = performance.now(); wake(); } },
    stats() {
      return { calls: renderer?.info.render.calls ?? 0, triangles: renderer?.info.render.triangles ?? 0, dpr, ema: +ema.toFixed(1), canvas: Math.round(jw), gl: glReady };
    },
    info() { return { H, W, stroke, UhF, UhH, wipeY0, wipeLen, wipeHideP, wipeP, full, uHidden, sway, wob, dock, kf: kf.map((k) => ({ y: k.y, x: k.x, g: k.g })) }; },
    pose: (yy) => pose(yy),
    destroy() { ro?.disconnect(); removeEventListener('pointermove', onPointer); removeEventListener('pointerdown', onPlayPointerDown, true); removeEventListener('pointerup', onPlayPointerUp, true); removeEventListener('pointercancel', onPlayPointerCancel, true); cancelAnimationFrame(raf); ju?.dispose(); renderer?.dispose(); },
  };
  if (dev.get('jelly') === '1') window.__jelly = api;   // 디버그: 렌더 통계·좌표
  return api;
}
