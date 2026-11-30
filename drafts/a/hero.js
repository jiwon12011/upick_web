// 시안 A 히어로 — 크롬 U + 나선(helix) 카드 (한 three 씬)
// 휠/드래그가 progress 하나를 움직이고, 그 값이 카드의 세로 위치(phase)와 둘레 각도(angle)를 함께 민다.
//   phase = frac(startHeight - progress)   angle = startAngle + progress·2π   (카드별 시작값은 CONFIG.cards.start에 직접 기입)
// U와 카드 20장이 같은 씬·깊이 버퍼를 쓴다. 카드는 평면 메시 + 버텍스 셰이더(원통 곡률 + 상하 가장자리 휘어짐/스미어).
// rAF 루프 하나가 three 렌더 · 잔광 캔버스를 돌린다. 접근성은 sr-only <a> 목록이 맡는다.
// three 로드/WebGL 실패 시 정적 색 카드 링크 그리드로 폴백한다.

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.min.js';

/* ================= 조정 상수 ================= */
const CONFIG = {
  ring: {
    mobileMax: 640,         // 이 폭 이하 = 모바일 값 사용
    // 타원 궤도: 가로 반경 Rx = 화면 폭 * ratio, 깊이 반경 Rz = Rx * rzRatio (U는 중앙 z=0 — 카드가 앞뒤로 통과)
    rxRatio: 0.33, rxRatioMobile: 0.42, rzRatio: 0.5,
    ySpanRatio: 2.1,        // 세로 순환 길이 = 화면 높이 * 2.1 (한 화면 ≈ 9~10장, 나머지는 화면 밖에서 순환)
    sizeRatio: 0.072,       // 기준 카드 변 S = 화면 폭 * ratio (카드별 w·ratio로 변형)
    sizeRatioMobile: 0.2, 
    sizeMaxByHeight: 0.22,  // S ≤ 화면 높이 * 0.22
    yawDeg: 65,             // 카드 yaw = sin(angle) * 65° * (1 - face) — 옆면 근처 카드만 얇아진다
    fov: 30,                // 카메라 FOV (레퍼런스 ≈ 30°)
    fovMobile: 38,          // 세로 화면은 더 넓혀 원근을 살린다
    backScale: 0.85,
    // 뒤 카드는 opacity 없이 셰이더에서 회색 쪽으로 탈색 + 흰 안개를 섞는다 — 겹쳐도 비침 없음, 칙칙한 갈색도 방지
    bendRest: 0.12,         // 카드 휘어짐(rad, 원통 호 중심각) — 정지 시
    bendBoost: 0.4,         // 빠르게 움직일 때 추가로 더 휘어지는 양 (boost와 함께 지수 감쇠)
    cornerRatio: 0.07,      // 모서리 반경 = 짧은 변 * 비율
    fogBackDesat: 0.78, fogBackWhite: 0.38, // 가장 뒤 카드의 탈색/흰 안개 비율
    grid: true,             // 뒤 반원 곡면 그리드 라인(아주 옅게)
    gridColor: 0xeceff5, gridDarkAlpha: 0.08, // 다크 배경: 흰 라인 알파
    gridLines: 14, gridRings: [-0.5, 0.5], // 큰 세로 패널 느낌 (뒤 반원)
  },
  // 화면 상·하단 가장자리: 카드가 가장자리 쪽으로 휘며 늘어나고 색이 번진다
  // 카드가 위/아래로 빠질 때 효과: 'none'(휘어짐+스미어) | 'led'(전광판 픽셀 분해). URL ?fx= 로 전환 (그 외 값은 led)
  fx: 'led',
  devPanel: true,           // 시안 비교 패널(왼쪽 아래: fx·크롬 즉시 전환 + 효과 미리보기). 확정되면 false 또는 패널 블록 삭제
  edge: {
    start: 0.78, end: 1.1,  // |클립 y| 이 구간에서 0→1 — 화면 맨 위/아래 ~10%에서만
    stretch: 0.2,           // 정점이 가장자리 쪽으로 늘어나는 양 (보이는 반높이 대비)
    squeeze: 0.1,           // 가장자리에서 가로로 좁아지는 양
    smear: 0.15,            // 프래그먼트 세로 스미어 길이(uv)
    fade: 0.85,             // 가장자리 알파 페이드
    samples: 5, samplesMobile: 3,
    reducedScale: 0.3,      // reduced-motion에선 강도 축소
  },
  // 나선 진행: 휠/드래그 → target, progress가 target을 따라간다
  flow: {
    drift: 0.012,           // 자동 드리프트 (cycle/s) — 아주 느리게
    wheelUnit: 1,           // target += deltaY * unit / (H*2)
    wheelClamp: 240,        // 한 이벤트 최대 deltaY(px)
    dragK: 0.8, dragXK: 0.45, // 세로/가로 드래그 → target (화면 높이/폭 비율)
    dragSlop: 6,            // 이 이상 움직이면 드래그(클릭 아님)
    lerpRate: 5.3,          // progress += (target-progress)*(1-exp(-dt*rate))
    velSat: 0.45,           // 이 속도(cycle/s)에서 휘어짐 boost 최대
  },
  cards: {
    seed: 20261130,         // 크기·비율 난수 시드 (배치는 start 표가 결정 — 시드 아님)
    sizeMin: 1, sizeMax: 1.45,
    ratios: [0.72, 0.72, 0.8, 1, 1.6, 1.6], // 가로/세로 — 세로 포스터·정사각·16:10 가로
    // 카드 20장의 시작 배치 (시드 아님 — 숫자를 직접 조정) :
    // [startAngle(deg), startHeight(0=위..1=아래), 가로 반경 배율, tiltZ(deg), tiltX(deg), face(0~0.4: 카메라 쪽으로 틀기), 깊이 반경 배율(작을수록 U 앞을 가깝게 지남)]
    // 높이는 위→아래 순·간격 불균일, 인접 높이끼리 각도 차 ≥ 100°, 보이는 9~10장이 같은 x에 3장 이상 쌓이지 않게 탐색한 값 (0°=앞, 90°=오른쪽, 180°=뒤)
    start: [
      [95, 0.011, 1.02, -14, 6, 0.1, 1],
      [-140, 0.073, 1.02, 9, -9, 0.3, 1],
      [-40, 0.12, 1.04, 16, 4, 0, 0.8],
      [60, 0.165, 1.03, -12, -7, 0.4, 1],
      [160, 0.225, 0.96, 13, 10, 0.2, 0.9],
      [-100, 0.255, 1.0, -17, -5, 0.35, 1],
      [0, 0.339, 1.05, 6, 8, 0.05, 0.78],
      [100, 0.375, 1.03, -9, -10, 0.25, 1],
      [-160, 0.419, 1.03, 15, 3, 0.4, 1],
      [-60, 0.48, 0.98, -13, 7, 0.15, 0.85],
      [40, 0.534, 1.05, 11, -6, 0, 0.8],
      [140, 0.575, 1.04, -16, 9, 0.3, 1],
      [-120, 0.613, 0.93, 8, -8, 0.2, 1],
      [-20, 0.695, 1.01, -6, 5, 0.4, 0.9],
      [80, 0.72, 0.98, 17, -4, 0.1, 1],
      [-180, 0.775, 0.94, -11, 10, 0.35, 1],
      [-80, 0.841, 1.0, 14, -9, 0.05, 0.82],
      [20, 0.865, 0.95, -8, 6, 0.25, 0.88],
      [120, 0.93, 1.0, 12, -3, 0.15, 1],
      [-98, 0.981, 0.96, -15, 8, 0.3, 1],
    ],
  },
  spin: {
    dtMax: 0.05,
    freezeRate: 10,         // speedScale → 0 : 1-exp(-dt*10)
    resumeRate: 3.5,        // speedScale → 1 : 1-exp(-dt*3.5)
    resumeDelay: 0.15,      // s
  },
  boost: {                  // 움직임 속도 → 곡률 boost
    tauUp: 0.08,
    tauDown: 0.6,
  },
  snap: {                   // 탭/포커스 스냅: 카드를 세로 중앙 근처·U 옆(가로 lo~hi, 화면 폭 비율)에 세운다
    spotDeg: 38, spotDegMobile: 26, // 선택 카드가 서는 각도(앞쪽, U 옆)
    phaseRange: 0.2, lo: 0.14, hi: 0.34, loMobile: 0.1, hiMobile: 0.24,
  },
  touch: { tapSlop: 12, idleMs: 5000, hint: '한 번 더 탭하면 이동합니다' },
  intro: {
    uDur: 0.9, uScaleFrom: 0.92, uUnwind: 1.6, // U 페이드+스케일, 등장 시 감기는 회전(rad)
    cardsAt: 0.15, cardDur: 0.9, stagger: 0.03, radiusFrom: 0.6,
    spinFrom: 0.6, total: 2.2,
    reducedFade: 0.4,
  },
  u: {
    U_SPIN_SPEED: 0.5,      // 토글 ON일 때 U 자전 목표 속도 rad/s (카드와 같은 방향). 기본 OFF = 정면 스웨이
    spinLerp: 2.2,          // 속도 0↔목표 전환 / OFF 시 가장 가까운 정면 바퀴로 복귀하는 속도
    spinFlowK: 0.25,        // 휠/드래그 진행값이 U 자전에 섞이는 비율 (카드가 U와 함께 도는 느낌)
    chrome: 'C',            // 크롬 톤: 'C'(기본, 다크 글로시) | 'A'(톤다운) | 'B'(톤다운+홀로) — URL ?chrome=a|b|c 로도 전환
    scale: 1.14,            // U 높이 ≈ 화면 높이의 0.62 (사용자 제공 레퍼런스 비율)
    // 토글 OFF 기본 모션: 마우스를 아주 살짝, 느리게 따라가며 가볍게 흔들흔들 떠 있는 느낌 (자전 ON일 땐 이 위에 미세 흔들림만)
    motion: {
      followRate: 1.6,                        // 마우스 추종 lerp (≈ 0.6~0.8s 지연감)
      mouseRy: 0.18, mouseRx: 0.12, mousePos: 0.06, // 커서 쪽 기울기(rad)·위치(월드)
      // 서로 다른 주기(초)의 sin 2개 합 — [진폭(rad|world), 주기1, 주기2, 위상1, 위상2] (4~9초대, 위상 어긋남)
      wobbleRy: [0.14, 7.3, 4.7, 0, 1.3],
      wobbleRz: [0.05, 8.9, 5.3, 0.7, 2.2],
      wobbleRx: [0.07, 6.1, 4.3, 2.9, 0.4],
      floatY:   [0.04, 5.7, 8.1, 0, 1.7],
    },
    shadowLocalY: -1.7,     // 접촉 그림자 기준점(U 로컬 바닥)
    shadowWidth: 1.15,
    dprMobile: 1.25, dprDesktop: 1.5, dprMin: 1, // 적응형 DPR: 프레임 평균이 24ms 넘으면 0.25씩 하향
    camZ: 10.6, camZMobileHalfW: 3.2, // 데스크톱 카메라 거리 / 세로 화면에서 U가 가로로 차지할 반폭(유닛)
  },
  // 배경 밝게/어둡게 (URL ?bg=dark, 패널로 전환). 셰이더의 등장 페이드·안개·헤어라인 색이 배경을 따라간다
  bg: 'light',
  bgTheme: {
    light: { base: [1, 1, 1], fog: [0.94, 0.95, 0.98], line: [0.07, 0.08, 0.16], glowK: 1, uLift: 0 },
    // #0b0d14 딥 네이비 — 안개는 배경 쪽으로 어둡게(흰 안개면 회색 떡), 헤어라인은 밝게(검은 카드 실루엣), 글로우 알파 ↑, U 림 보강
    dark:  { base: [0.043, 0.051, 0.078], fog: [0.07, 0.08, 0.115], line: [0.85, 0.88, 0.96], glowK: 1.7, uLift: 1 },
  },
  trail: {
    ink: '64,78,138',       // 흰 배경용 쿨 잉크
    inkDark: '205,218,255', // 다크 배경용 쿨 화이트 (가산 'lighter')
    strokeAlpha: 1.1,       // 스트로크 알파 배율
    cursorAlpha: 0.55,      // 커서 halo/beam 알파 배율
    lifeMs: 520,
    maxPoints: 90,
    tapMs: 650,             // 모바일 탭 잔광 수명
  },
};

/* ================= 카드 데이터 =================
   CARDS 한 곳이 진실. 항목: { color, label, href, img?, border?, y, w, ratio }
   - y: -1(위)..1(아래), w: 크기 배율, ratio: 가로/세로 (0.72 세로 · 1 정사각 · 1.6 가로)
   - 기본값은 시드로 생성, 개별 카드는 CARD_OVERRIDES로 덮어쓴다 (예: { 3: { img: '...', ratio: 1.6 } })
   - y를 직접 지정한 카드는 겹침 해소에서 움직이지 않는다 */
const PALETTE = [
  '#FF2E63', '#FF5A36', '#FF8A00', '#FFB800', '#F2D600', '#B5E61D', '#5BD642', '#00C16E', '#00C9A7', '#00B8D9',
  '#1E9BFF', '#2F6BFF', '#5B4BFF', '#8A3DFF', '#B53DFF', '#E03DE0', '#FF3DA5', '#FF7A9E', '#111111', '#CDD2DA',
];
const CARD_OVERRIDES = {
  // 0: { img: './img/vote-1.jpg' },
};

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const deg = (d) => (d * Math.PI) / 180;
const CARDS = (() => {
  const K = CONFIG.cards;
  const rand = mulberry32(K.seed);
  return PALETTE.map((color, i) => {
    const st = K.start[i % K.start.length];
    const base = {
      color,
      label: `투표 ${i + 1}`,
      href: `#vote-${i + 1}`,
      border: color === '#CDD2DA', // 흰 배경에 묻히는 색만 임시 1px 보더
      w: K.sizeMin + rand() * (K.sizeMax - K.sizeMin),
      ratio: K.ratios[Math.floor(rand() * K.ratios.length)],
      startAngle: st[0],   // deg
      startHeight: st[1],  // 0=위 .. 1=아래
      rk: st[2] ?? 1,      // 반경 배율
      rzk: st[6] ?? 1,     // 깊이(z) 반경 배율 — U 관통 금지 범위 안에서만 줄인다
      tiltZ: deg(st[3] ?? 0),
      tiltX: deg(st[4] ?? 0),
      face: st[5] ?? 0,
    };
    // 개별 덮어쓰기 예: { 3: { startAngle: 60, startHeight: 0.4, rk: 0.9, img: '...' } }
    return { ...base, ...(CARD_OVERRIDES[i] || {}) };
  });
})();

/* ================= 유틸 ================= */
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smoothstep = (a, b, v) => { const x = clamp01((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const approach = (rate, dt) => 1 - Math.exp(-dt * rate);
const wrapAngle = (a) => ((a % TAU) + TAU) % TAU;

/* ================= 환경 / DOM ================= */
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const mqCoarse = matchMedia('(pointer: coarse)');
let reduced = mqReduce.matches;

const hero = document.querySelector('[data-hero]');
const stage = hero.querySelector('[data-stage]');
const uCanvas = stage.querySelector('[data-u]');
const trailCanvas = stage.querySelector('[data-trail]');
const uShadow = stage.querySelector('[data-u-shadow]');
const hint = hero.querySelector('[data-hint]');

const view = { w: 0, h: 0, top: 0, dpr: 1, dprCap: 0, mobile: false };

/* ================= 카드 생성 ================= */
const srList = document.createElement('nav');
srList.className = 'sr-only';
srList.setAttribute('aria-label', '투표 카드');
const cards = CARDS.map((d, i) => {
  const a = document.createElement('a');
  a.href = d.href;
  a.textContent = d.label;     // sr-only 목록 — aria-label과 동일
  a.setAttribute('aria-label', d.label);
  srList.append(a);
  return { a, d, wpx: 0, hpx: 0, hover: 0, dim: 0, pull: 0, angDelta: 0, phDelta: 0 };
});
stage.after(srList);
const focusRing = document.createElement('div'); // 포커스 링: 캔버스 위 오버레이 (흰 + 잉크 2겹)
focusRing.className = 'focus-ring';
focusRing.setAttribute('aria-hidden', 'true');
stage.append(focusRing);

/* ================= 상태 ================= */
// 이탈 fx · 크롬 톤은 런타임 상태 — 패널에서 새로고침 없이 바꾼다 (초기값: URL > CONFIG)
const FX_MODES = ['none', 'led'];   // 인덱스 = 카드 셰이더 uFx
const CHROME_KEYS = ['C', 'A', 'B'];
const qs = new URLSearchParams(location.search);
const look = {
  bg: qs.get('bg') === 'dark' ? 'dark' : qs.get('bg') === 'light' ? 'light' : CONFIG.bg,
  fx: !qs.has('fx') ? CONFIG.fx : (qs.get('fx').toLowerCase() === 'none' ? 'none' : 'led'),   // 알 수 없는 값은 led로 폴백
  chrome: CHROME_KEYS.includes((qs.get('chrome') || '').toUpperCase()) ? qs.get('chrome').toUpperCase() : CONFIG.u.chrome,
};
const ring = { speedScale: 1, boost: 0 };
const uSpin = { on: false, speed: 0, angle: 0, mix: 0, flowDelta: 0 }; // U 자전 토글 런타임 상태 (저장 안 함, 기본 OFF)
const flow = { target: 0, progress: 0 };   // 나선 진행값 (1 = 한 바퀴 + 세로 한 주기)
const lay = { rx: 0, rz: 0, span: 0 };      // 궤도(px) — placeCards가 채움
let activeCard = null;
const hold = { focusVisible: false, hover: null, focus: null, touch: null, releasedAt: -Infinity };
const pointer = {
  x: 0, y: 0, tx: 0, ty: 0, clientY: 0,     // 스테이지 로컬 좌표
  nx: 0, ny: 0,                             // 마우스 기울기용 -1..1
  angle: 0, targetAngle: 0, last: 0, active: false, hasPrev: false, px: 0, py: 0,
};
const light = { k: 0 };                     // 잔광/접촉광 에너지 (원본 uStripK)
let heroVisible = true;
let introT = 0;
let gl = null;                              // three 준비되면 채워짐
let uReadyAt = 0;
let dirty = true;

/* ================= 카드 링 ================= */
const isHeld = () => !!(hold.hover || hold.focus || hold.touch);

function updateActive() {
  activeCard = hold.touch || hold.focus || hold.hover;
  hero.style.cursor = hold.hover ? 'pointer' : '';
}

function setHold(key, card) {
  hold[key] = card;
  if (!isHeld()) hold.releasedAt = performance.now() / 1000;
  updateActive();
  dirty = true;
  kick();
}

const frac = (x) => x - Math.floor(x);
const cardPhase = (c, p) => frac(c.d.startHeight - p);
const cardAngle = (c, p) => deg(c.d.startAngle) + p * TAU;

// 카드를 화면 안(세로 중앙 근처, U 옆 가로 lo~hi, 가능하면 앞쪽)으로 오게 target을 정한다
function snapTo(card) {
  const S = CONFIG.snap, W = view.w;
  const lo = (view.mobile ? S.loMobile : S.lo) * W, hi = (view.mobile ? S.hiMobile : S.hi) * W;
  let bestP = 0, bestCost = Infinity;
  for (let k = -12; k <= 12; k++) {
    const ph = 0.5 + (k / 12) * S.phaseRange;
    const p = card.d.startHeight - ph;
    const ang = cardAngle(card, p);
    const x = Math.abs(Math.sin(ang)) * lay.rx * card.d.rk, z = Math.cos(ang);
    let cost = Math.abs(ph - 0.5) * 5;
    if (x < lo) cost += ((lo - x) / W) * 10;
    if (x > hi) cost += ((x - hi) / W) * 10;
    if (z < 0) cost += 2 * (1 - z);
    if (cost < bestCost) { bestCost = cost; bestP = p; }
  }
  flow.target = bestP + Math.round(flow.target - bestP);   // 현재 target에서 가장 가까운 주기
  // 남은 오차는 카드 하나만 "스포트라이트" 위치(U 옆 앞쪽 ±spotDeg, 세로 중앙)로 끌어당긴다 — 나선 배치는 그대로
  const angN = cardAngle(card, flow.target);
  const spot = (Math.sin(angN) >= 0 ? 1 : -1) * deg(view.mobile ? S.spotDegMobile : S.spotDeg);
  card.angDelta = ((spot - angN + Math.PI) % TAU + TAU) % TAU - Math.PI;
  card.phDelta = 0.5 - cardPhase(card, flow.target);
  if (reduced) flow.progress = flow.target;
  dirty = true;
  kick();
}

function updateFlow(dt, now) {
  const S = CONFIG.spin, B = CONFIG.boost, F = CONFIG.flow;
  if (isHeld()) ring.speedScale += (0 - ring.speedScale) * approach(S.freezeRate, dt);
  else if (now - hold.releasedAt > S.resumeDelay) ring.speedScale += (1 - ring.speedScale) * approach(S.resumeRate, dt);

  if (!reduced) flow.target += F.drift * ring.speedScale * dt;   // 입력은 이 위에 더해진다
  const prev = flow.progress;
  if (reduced) flow.progress = flow.target;                       // 관성 없음
  else flow.progress += (flow.target - flow.progress) * approach(F.lerpRate, dt);
  const v = dt > 0 ? Math.abs(flow.progress - prev) / dt : 0;
  const tb = reduced ? 0 : Math.min(1, v / F.velSat);
  ring.boost += (tb - ring.boost) * (1 - Math.exp(-dt / (tb > ring.boost ? B.tauUp : B.tauDown)));
  flow.moving = v > 0.004;
  uSpin.flowDelta += flow.progress - prev;
}

/* ================= 잔광 캔버스 (흰 배경: multiply + 쿨 잉크) ================= */
// [선 굵기, 알파] — 바깥 번짐 → 심지 순서
const TRAIL_LAYERS = [[34, 0.016], [20, 0.032], [9, 0.085], [3, 0.23]];

const trail = (() => {
  const ctx = trailCanvas.getContext('2d');
  const T = CONFIG.trail;
  const pts = [];
  const taps = [];
  let painted = false;
  let inkRGB = T.ink, comp = 'multiply';
  const ink = (a) => `rgba(${inkRGB},${a})`;
  // 흰 배경 = multiply + 쿨 잉크, 다크 배경 = lighter(가산) + 쿨 화이트 (원본 잔광 방식)
  function setDark(on) { inkRGB = on ? T.inkDark : T.ink; comp = on ? 'lighter' : 'multiply'; }

  function resize() {
    // 부드러운 번짐이라 DPR 1이면 충분 (픽셀 수 1/4~1/9)
    trailCanvas.width = Math.round(view.w);
    trailCanvas.height = Math.round(view.h);
    pts.length = 0;
    painted = false;
  }

  function add(x, y, t) {
    pts.push({ x, y, t });
    if (pts.length > T.maxPoints) pts.splice(0, pts.length - T.maxPoints);
  }

  function tap(x, y, t) { taps.push({ x, y, t }); }

  // 원본의 리본형 halo + beam (원형 헤일로 없음)
  function cursor(x, y, angle, intensity, hit) {
    const a = intensity * T.cursorAlpha;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.save();
    ctx.scale(92 + hit * 55, 9 + hit * 8);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    halo.addColorStop(0, ink(a * (0.24 + hit * 0.18)));
    halo.addColorStop(0.32, ink(a * (0.09 + hit * 0.07)));
    halo.addColorStop(1, ink(0));
    ctx.fillStyle = halo; ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    ctx.scale(74 + hit * 48, 2.5 + hit * 1.8);
    const beam = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    beam.addColorStop(0, ink(a * 0.8));
    beam.addColorStop(0.2, ink(a * 0.3));
    beam.addColorStop(1, ink(0));
    ctx.fillStyle = beam; ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }

  function draw(now, intensity, hit) {
    while (pts.length && now - pts[0].t > T.lifeMs) pts.shift();
    while (taps.length && now - taps[0].t > T.tapMs) taps.shift();
    const showCursor = intensity * 0.55 > 0.005;
    if (!pts.length && !taps.length && !showCursor) {
      if (painted) { ctx.clearRect(0, 0, view.w, view.h); painted = false; }
      return;
    }
    ctx.clearRect(0, 0, view.w, view.h);
    painted = true;
    ctx.save();
    ctx.globalCompositeOperation = comp;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    // 120ms 이상 끊기면 별도 경로 — 경로당 한 번의 스트로크라 이음새 점이 안 생김
    const paths = [];
    for (const p of pts) {
      let path = paths[paths.length - 1];
      if (!path || p.t - path[path.length - 1].t > 120) { path = []; paths.push(path); }
      path.push(p);
    }
    for (const points of paths) {
      if (points.length < 2) continue;
      const first = points[0], last = points[points.length - 1];
      const life = Math.pow(Math.max(0, 1 - (now - last.t) / T.lifeMs), 2);
      const dx = last.x - first.x, dy = last.y - first.y;
      for (const [width, alpha0] of TRAIL_LAYERS) {
        const alpha = alpha0 * T.strokeAlpha;
        ctx.lineWidth = width;
        const g = ctx.createLinearGradient(first.x, first.y, last.x + (Math.hypot(dx, dy) < 1 ? 1 : 0), last.y);
        g.addColorStop(0, ink(0));
        g.addColorStop(0.35, ink(alpha * life * 0.45));
        g.addColorStop(1, ink(alpha * life));
        ctx.strokeStyle = g;
        ctx.beginPath(); ctx.moveTo(first.x, first.y);
        for (let i = 1; i < points.length - 1; i++) {
          const p = points[i], q = points[i + 1];
          ctx.quadraticCurveTo(p.x, p.y, (p.x + q.x) / 2, (p.y + q.y) / 2);
        }
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
    }

    for (const t of taps) {
      const k = 1 - (now - t.t) / T.tapMs;
      cursor(t.x, t.y, 0, 0.55 * k * k, 0);
    }
    if (showCursor) cursor(pointer.x, pointer.y, pointer.angle, intensity * 0.55, gl ? gl.hitK : 0);
    ctx.restore();
  }

  return { resize, add, tap, draw, setDark };
})();


/* ================= 카드 실린더 (three 메시) ================= */
// 카드 1장 = PlaneGeometry(공유) 1개 + ShaderMaterial 1개. 버텍스 셰이더가 원통 곡률(uBend)을 만든다.
// 모서리는 프래그먼트 SDF + alphaToCoverage, 뒤 카드는 탈색 + 흰 안개(셰이더), 호버는 uDim + 글로우 메시 1개.
const CARD_VERT = `
  uniform float uBend; uniform vec4 uEdge; uniform float uTanHalf;
  varying vec2 vUv; varying float vA; varying float vDist; varying float vEdge;
  void main(){
    vUv = uv;
    float b = max(uBend, 0.02);
    float a = position.x * b;            // x ∈ [-.5,.5] → 호의 중심각 b
    vec3 p = position;
    p.x = sin(a) / b;                    // 메시 scale.z = scale.x라 z도 카드 폭 단위
    p.z = -(1.0 - cos(a)) / b;           // 가장자리가 안쪽으로 감긴다
    vA = a;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // 화면 상·하단: 가장자리 쪽으로 늘어나며 말려 들어간다 (uEdge = start, end, stretch, squeeze)
    float yN = (projectionMatrix * mv).y / (projectionMatrix * mv).w;
    float e = smoothstep(uEdge.x, uEdge.y, abs(yN));
    float halfH = -mv.z * uTanHalf;
    mv.y += sign(yN) * e * e * uEdge.z * halfH;
    mv.x *= 1.0 - e * uEdge.w * 0.5;
    mv.z -= e * e * uEdge.z * halfH * 0.5;
    vEdge = e;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const CARD_FRAG = `
  uniform vec3 uColor; uniform sampler2D uMap;
  uniform float uHasMap, uTexAspect, uAspect, uRadius, uDim, uFade, uBorder, uFogNear, uFogFar, uFogDesat, uFogWhite, uSmear, uEdgeFade, uCell;
  uniform vec4 uEdge; uniform vec2 uRes, uSeed;
  uniform vec3 uBgCol, uFogCol, uLineCol; uniform float uDark;
  uniform int uFx;   // 이탈 fx: 0 = 휘어짐+스미어, 1 = 전광판. 유니폼이라 런타임 전환에 재컴파일 없음
  varying vec2 vUv; varying float vA; varying float vDist; varying float vEdge;
  float sdRB(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main(){
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float d = sdRB(p, vec2(uAspect, 1.0) * 0.5, uRadius);
    float aa = max(fwidth(d), 1e-5);
    float alpha = 1.0 - smoothstep(-aa * 0.5, aa * 0.5, d);
    alpha *= 1.0 - smoothstep(0.55, 1.0, vEdge) * uEdgeFade;   // 가장자리 알파 페이드
    if (alpha < 0.01) discard;
    vec2 uv = vUv;
    if (!gl_FrontFacing) uv.x = 1.0 - uv.x;           // 뒷면은 미러
    vec2 dux = dFdx(uv), duy = dFdy(uv);               // 미분은 분기 밖에서
    float led = 0.0, hsh = 0.5;
    if (uFx == 1) {
      // 전광판: 화면 픽셀 정렬 셀 격자(모아레 없음). 셀 중심의 uv/가장자리 값을 구해 셀 단위로 양자화
      vec2 fc = gl_FragCoord.xy;
      vec2 cellId = floor(fc / uCell);
      vec2 cen = (cellId + 0.5) * uCell;
      uv += dux * (cen.x - fc.x) + duy * (cen.y - fc.y);
      float eC = smoothstep(uEdge.x, uEdge.y, abs(cen.y / uRes.y * 2.0 - 1.0));
      hsh = fract(sin(dot(cellId + uSeed, vec2(12.9898, 78.233))) * 43758.5453);
      if (eC > hsh * 0.9 + 0.08) discard;             // 셀별 랜덤 임계값: 가장자리에서 먼저 꺼진다 / 들어올 때 켜진다
      vec2 cf = fract(fc / uCell);
      float ledGap = step(0.14, cf.x) * step(0.14, cf.y);
      led = smoothstep(0.0, 0.25, eC);
      alpha *= mix(1.0, ledGap, led);                 // 셀 사이 얇은 간격
      if (alpha < 0.01) discard;
    }
    vec3 col = uColor;
    float gloss = smoothstep(0.6, 0.0, (1.0 - uv.y) * 0.6 + uv.x * 0.4); // 응원봉 광택(왼쪽 위)
    if (uHasMap > 0.5) {
      vec2 s = uAspect > uTexAspect ? vec2(1.0, uTexAspect / uAspect) : vec2(uAspect / uTexAspect, 1.0); // cover
      float L = vEdge * uSmear;                          // 가장자리일수록 세로로 길게 번지는 색
      vec3 acc = vec3(0.0);
      for (int k = 0; k < SMEAR_N; k++) {
        float t = (float(k) / float(SMEAR_N - 1) - 0.5) * L;
        acc += texture2D(uMap, (vec2(uv.x, clamp(uv.y + t, 0.0, 1.0)) - 0.5) * s + 0.5).rgb;
      }
      col = acc / float(SMEAR_N);
      gloss *= 0.0;
    } else {
      col = mix(col, col + (1.0 - col) * 0.35, vEdge * vEdge); // 색 박스: 가장자리에서 밝게 번진다
    }
    col += (1.0 - col) * gloss * 0.28;
    col *= 1.0 + vA * 0.12;                              // 곡면 음영
    col = mix(col, uLineCol, smoothstep(-2.0 * aa, -1.0 * aa, d) * 0.14 * max(uBorder, uDark)); // 헤어라인: 밝게=흰 카드만, 어둡게=전 카드(검은 카드 실루엣)
    if (!gl_FrontFacing) col *= 0.95;
    float k = smoothstep(uFogNear, uFogFar, vDist);      // 뒤로 갈수록 회색 쪽 탈색 + 흰 안개
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(l), k * uFogDesat);
    col = mix(col, uFogCol, k * uFogWhite);           // 밝게=흰 안개, 어둡게=배경색 쪽으로
    col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114))), uDim * 0.4);    // 다른 카드 호버/선택 시: 채도 낮춤 (약하게)
    col = mix(col, vec3(1.0), uDim * 0.08);                                   // + 살짝 밝게 (반투명 아님)
    col *= 1.0 + led * (hsh - 0.5) * 0.35;           // 셀별 밝기 편차 (LED 느낌, led=0이면 무효)
    col = mix(uBgCol, col, uFade);                     // 등장 페이드는 배경색에서
    gl_FragColor = vec4(col, alpha);
  }`;
const GLOW_FRAG = `
  uniform vec3 uColor; uniform float uAspect, uRadius, uOpacity;
  varying vec2 vUv;
  float sdRB(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main(){
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0;
    float d = sdRB(p, vec2(uAspect, 1.0) * 0.5, uRadius);
    float a = exp(-max(d, 0.0) / 0.14) * 0.27 * smoothstep(0.0, 0.02, d);   // 번짐 반경 ×0.7, 알파 ×0.45, 흰 테두리 얇게
    vec2 e = abs(vUv - 0.5) * 2.0;
    a *= 1.0 - smoothstep(0.75, 1.0, max(e.x, e.y));
    gl_FragColor = vec4(uColor, a * uOpacity);
  }`;
const GLOW_SIZE = 2.0;

function buildCards(THREE, scene, camera, uMeshes) {
  let FX;   // setFx()가 갱신 (look.fx = 런타임 상태)
  const C = CONFIG.ring, I = CONFIG.intro, E = CONFIG.edge;
  const coarse = mqCoarse.matches;
  const group = new THREE.Group();
  scene.add(group);
  const geo = new THREE.PlaneGeometry(1, 1, coarse ? 16 : 28, coarse ? 8 : 12); // 세로 분할: 가장자리 휘어짐용
  const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  dummy.needsUpdate = true;
  const shared = {
    uEdge: { value: new THREE.Vector4(E.start, E.end, E.stretch, E.squeeze) }, uTanHalf: { value: 0.27 },
    uSmear: { value: E.smear }, uEdgeFade: { value: E.fade },
    uFogNear: { value: 10 }, uFogFar: { value: 14 },
    uFogDesat: { value: C.fogBackDesat }, uFogWhite: { value: C.fogBackWhite },
    uRes: { value: new THREE.Vector2(1, 1) }, uCell: { value: 8 }, uFx: { value: 0 },
    uBgCol: { value: new THREE.Vector3(1, 1, 1) }, uFogCol: { value: new THREE.Vector3() }, uLineCol: { value: new THREE.Vector3() }, uDark: { value: 0 },
  };
  const loader = new THREE.TextureLoader();
  const hexToVec = (h) => new THREE.Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const meshes = [];

  for (const c of cards) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: CARD_VERT, fragmentShader: CARD_FRAG,
      defines: { SMEAR_N: coarse ? E.samplesMobile : E.samples },
      side: THREE.DoubleSide, alphaToCoverage: true,
      uniforms: {
        ...shared,
        uBend: { value: C.bendRest }, uColor: { value: hexToVec(c.d.color) }, uMap: { value: dummy }, uHasMap: { value: 0 }, uTexAspect: { value: 1 },
        uAspect: { value: 1 }, uRadius: { value: C.cornerRatio }, uDim: { value: 0 }, uFade: { value: 1 },
        uBorder: { value: c.d.border ? 1 : 0 }, uSeed: { value: new THREE.Vector2(cards.indexOf(c) * 7.13, cards.indexOf(c) * 3.77) },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.card = c;
    mesh.frustumCulled = false; // 셰이더가 정점을 옮기므로 컬링 박스 신뢰 불가
    group.add(mesh);
    meshes.push(mesh);
    mesh.rotation.order = 'YXZ';
    c.mesh = mesh; c.mat = mat; c.ww = 1; c.hw = 1; c.yw = 0;
    if (c.d.img) {
      loader.load(c.d.img, (t) => {
        t.colorSpace = THREE.NoColorSpace;
        mat.uniforms.uMap.value = t;
        mat.uniforms.uTexAspect.value = t.image.width / t.image.height;
        mat.uniforms.uHasMap.value = 1;
        dirty = true; kick();
      });
    }
  }

  // 호버/선택 카드 뒤 컬러 글로우 (메시 1개 재사용)
  const glowMat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Vector3() }, uAspect: { value: 1 }, uRadius: { value: C.cornerRatio }, uOpacity: { value: 0 } },
  });
  const glow = new THREE.Mesh(geo, glowMat);
  glow.rotation.order = 'YXZ'; glow.visible = false; glow.renderOrder = 1; glow.frustumCulled = false;
  group.add(glow);

  // 뒤 반원 곡면 그리드 (옅은 라인, 드로우콜 1)
  let grid = null;
  if (C.grid) {
    const pos = [];
    const back = (a) => Math.cos(a) < 0.3;
    const NL = C.gridLines;
    for (let k = 0; k < NL; k++) {
      const a = (k / NL) * TAU;
      if (back(a)) pos.push(Math.sin(a), -1, Math.cos(a), Math.sin(a), 1, Math.cos(a));
    }
    for (const y of C.gridRings) {
      for (let k = 0; k < 96; k++) {
        const a0 = (k / 96) * TAU, a1 = ((k + 1) / 96) * TAU;
        if (back(a0) && back(a1)) pos.push(Math.sin(a0), y, Math.cos(a0), Math.sin(a1), y, Math.cos(a1));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: C.gridColor, transparent: true, depthWrite: false }));
    grid.frustumCulled = false;
    scene.add(grid);
  }

  const rc = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickList = meshes.concat(uMeshes);
  const tmp = new THREE.Vector3();
  const rect = { l: 0, t: 0, w: 0, h: 0 };
  let ppu = 100;
  const lw = { rx: 3, rz: 2, span: 6 };

  // resize 때만: px 레이아웃 → 월드 유닛
  function resize() {
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    ppu = view.h / (2 * camera.position.z * tanHalf); // z=0 평면에서 1유닛 = ppu px
    lw.rx = lay.rx / ppu; lw.rz = lay.rz / ppu; lw.span = lay.span / ppu;
    group.rotation.x = 0;
    shared.uTanHalf.value = tanHalf;
    for (const c of cards) {
      c.ww = c.wpx / ppu; c.hw = c.hpx / ppu;
      const asp = c.wpx / c.hpx;
      c.mat.uniforms.uAspect.value = asp;
      c.mat.uniforms.uRadius.value = C.cornerRatio * Math.min(asp, 1);
    }
    shared.uFogNear.value = camera.position.z - lw.rz * 0.9;
    shared.uFogFar.value = camera.position.z + lw.rz * 0.9;
    if (grid) {
      const Rg = lw.rx * 1.5;
      grid.scale.set(Rg, (camera.position.z + Rg) * tanHalf * 1.1, Rg);
    }
    shared.uRes.value.set(view.w * view.dpr, view.h * view.dpr);
    shared.uCell.value = Math.max(4, Math.round((coarse ? 7 : 8) * view.dpr));   // 정수 px — 모아레 방지
    applyEdgeStrength();
  }

  // 배경 밝게/어둡게: 카드 셰이더 색 + 그리드 + 글로우 세기
  let glowK = 1;
  function setBg(T, dark) {
    shared.uBgCol.value.fromArray(T.base); shared.uFogCol.value.fromArray(T.fog); shared.uLineCol.value.fromArray(T.line);
    shared.uDark.value = dark ? 1 : 0;
    glowK = T.glowK;
    if (grid) { grid.material.color.set(dark ? 0xffffff : C.gridColor); grid.material.opacity = dark ? C.gridDarkAlpha : 1; }
  }

  // 이탈 fx 런타임 전환 (none ↔ led)
  function setFx(mode) {
    FX = mode === 'none' ? 'none' : 'led';
    shared.uFx.value = FX_MODES.indexOf(FX);
    applyEdgeStrength();
  }
  setFx(look.fx);

  function applyEdgeStrength() {
    const none = FX === 'none';
    const k = none ? (reduced ? E.reducedScale : 1) : 0;   // led에선 휘어짐·스미어 끔 (픽셀 분해가 대신 연출)
    shared.uEdge.value.set(E.start, E.end, E.stretch * k, E.squeeze * k);
    shared.uSmear.value = E.smear * k;
    shared.uEdgeFade.value = none ? E.fade : 0;
  }

  function update(dt, t) {
    const motion = !reduced;
    const bend = C.bendRest + (motion ? C.bendBoost * ring.boost : 0);
    let top = null, topH = 0.02;
    const hasActive = !!activeCard;
    const p = flow.progress;
    const yawMax = deg(C.yawDeg);
    const pullCard = hold.touch || (hold.focusVisible ? hold.focus : null);
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      c.pull += ((c === pullCard ? 1 : 0) - c.pull) * (reduced ? 1 : approach(8, dt));
      const ang = cardAngle(c, p) + c.pull * c.angDelta, sa = Math.sin(ang), ca = Math.cos(ang);
      const e = motion ? easeOutCubic(clamp01((introT - I.cardsAt - i * I.stagger) / I.cardDur)) : 1;
      const depth = smoothstep(0, 1, (1 - ca) * 0.5);
      c.hover += ((c === activeCard ? 1 : 0) - c.hover) * approach(14, dt);
      c.dim += ((hasActive && c !== activeCard ? 1 : 0) - c.dim) * approach(10, dt);
      const rr = c.d.rk * (I.radiusFrom + (1 - I.radiusFrom) * e);
      const sc = (0.78 + 0.22 * e) * (1 - (1 - C.backScale) * depth) * (1 + 0.06 * c.hover);
      // 세로: 카드마다 다른 높이 — 휠 아래로 → progress↑ → phase↓ → 위로 흐른다
      c.mesh.position.set(sa * lw.rx * rr, (0.5 - cardPhase(c, p) - c.pull * c.phDelta) * lw.span, ca * lw.rz * rr * c.d.rzk);
      c.mesh.rotation.set(c.d.tiltX, sa * yawMax * (1 - c.d.face), c.d.tiltZ); // order YXZ
      c.mesh.scale.set(c.ww * sc, c.hw * sc, c.ww * sc);
      const u = c.mat.uniforms;
      u.uDim.value = c.dim;
      u.uFade.value = e;
      u.uBend.value = bend;
      if (c.hover > topH) { top = c; topH = c.hover; }
    }
    if (top) {
      const u = glowMat.uniforms;
      u.uColor.value.copy(top.mat.uniforms.uColor.value);
      u.uAspect.value = top.mat.uniforms.uAspect.value;
      u.uRadius.value = top.mat.uniforms.uRadius.value;
      u.uOpacity.value = Math.min(1, topH * glowK);
      glow.position.copy(top.mesh.position);
      glow.rotation.copy(top.mesh.rotation);
      glow.translateZ(-0.05 * top.ww);
      const s = 1 + 0.06 * top.hover;
      glow.scale.set(top.ww * s * GLOW_SIZE, top.hw * s * GLOW_SIZE, 1);
      glow.visible = true;
    } else glow.visible = false;
  }

  // 화면 좌표(스테이지 로컬 px) → 카드 (U가 더 앞이면 null)
  function pick(x, y) {
    ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2);
    rc.setFromCamera(ndc, camera);
    const hit = rc.intersectObjects(pickList, false)[0];
    return hit ? hit.object.userData.card || null : null;
  }

  // 카드의 화면 투영 사각형 (포커스 링용) — 렌더 직후 호출
  function focusRect(c) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let k = 0; k < 4; k++) {
      tmp.set(k & 1 ? 0.5 : -0.5, k & 2 ? 0.5 : -0.5, 0).applyMatrix4(c.mesh.matrixWorld).project(camera);
      const px = (tmp.x * 0.5 + 0.5) * view.w, py = (0.5 - tmp.y * 0.5) * view.h;
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (py < y0) y0 = py; if (py > y1) y1 = py;
    }
    rect.l = x0; rect.t = y0; rect.w = x1 - x0; rect.h = y1 - y0;
    return rect;
  }

  return { resize, update, pick, focusRect, applyEdgeStrength, setFx, setBg };
}

/* ================= 크롬 U (three) ================= */
function createChromeU(THREE) {
  const coarse = mqCoarse.matches;
  const renderer = new THREE.WebGLRenderer({ canvas: uCanvas, antialias: true, alpha: true, /* 카드 모서리 alphaToCoverage에 MSAA 필요 — 모바일 포함 */ powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.ring.fov, 1, 0.1, 100);
  camera.position.set(0, 0, CONFIG.u.camZ);

  const U = {
    uTime: { value: 0 }, uLight: { value: new THREE.Vector3(-0.6, 0.7, 0.5) },
    uHit: { value: new THREE.Vector3() }, uHitK: { value: 0 },
    uStripPos: { value: new THREE.Vector3(0, 2, 4) }, uStripAxis: { value: new THREE.Vector3(1, 0, 0) },
    uStripK: { value: 0 }, uImpactAge: { value: 2 }, uFade: { value: 1 },
    uBgCol: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: 0 },   // 배경색(등장 페이드) · 다크 배경 실루엣 보강
  };
  // 크롬 톤다운 (designer 안 A/B) — 셰이더 상수. 톤 전환 = 프래그먼트 재생성 + needsUpdate (three가 프로그램을 캐시해 두 번째부턴 즉시)
  const base = { // 공통(A/B) 톤다운 값
    tone: '1.5', cmp: '0.80,0.83,0.88', cmpK: '0.65', ground: '0.72,0.75,0.80', groundAdd: '0.12', noise: '0.008', spark: '0.12', energy: '0.35',
    skyLo: '0.72,0.76,0.83', skyHi: '0.97,0.98,1.0', tint: '0.93,0.96,1.0', holo: '0',
    hor: '-0.35,0.3', band: '0.12', bandLo: '0.5', hlA: '3.0', hlB: '0.25', hlC: '0.6', specK: '0.45', specP: '60.0', rimP: '3.0', rimK: '0.35', gamma: '1.0',
  };
  const CHROMES = {
    A: base,
    B: { ...base, tone: '2.1', cmp: '0.88,0.90,0.94', cmpK: '0.45', ground: '0.82,0.84,0.90', noise: '0.006', spark: '0.25', energy: '0.30', skyLo: '0.80,0.84,0.92', skyHi: '0.95,0.95,0.95', tint: '0.94,0.97,1.0', holo: '1' },
    // C: 다크 글로시 크롬 (최초 셰이더 값 기반 — 몸통은 거의 검정, 위쪽 흰 스튜디오 반사선, 강한 대비). 노이즈 입자는 적게, 접촉광은 둥글고 부드럽게
    C: { ...base, tone: '2.1', cmpK: '1.0', ground: '0.02,0.02,0.03', groundAdd: '0.06', skyHi: '0.80,0.82,0.86', skyLo: '0.22,0.24,0.28', tint: '0.94,0.97,1.0',
         noise: '0.008', spark: '0.12', energy: '0.45', hor: '-0.06,0.1', band: '0.9', bandLo: '0.80', hlA: '10.0', hlB: '0.5', hlC: '1.4', specK: '1.2', specP: '90.0', rimP: '4.5', rimK: '0.6', gamma: '1.18' },
  };
  const mat = new THREE.ShaderMaterial({
    transparent: false,     // 알파는 항상 1 — 블렌딩/정렬 비용 제거
    defines: coarse ? { MOBILE: '' } : {},
    uniforms: U,
    vertexShader: `
      varying vec3 vWN; varying vec3 vWP; varying vec3 vLP;
      void main(){
        vWN = normalize(mat3(modelMatrix) * normal);
        vec4 wp = modelMatrix * vec4(position,1.0);
        vWP = wp.xyz; vLP = position;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: chromeFrag(CHROMES[look.chrome] || CHROMES.C),
  });
  function chromeFrag(K) { return `
      uniform float uTime; uniform vec3 uLight; uniform vec3 uHit; uniform float uHitK; uniform vec3 uStripPos; uniform vec3 uStripAxis; uniform float uStripK; uniform float uImpactAge; uniform float uFade; uniform vec3 uBgCol; uniform float uLift;
      varying vec3 vWN; varying vec3 vWP; varying vec3 vLP;
      float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float vnoise(vec3 x){
        vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z);
      }
      float fbm(vec3 p){ return vnoise(p)*0.55 + vnoise(p*2.1)*0.3 + vnoise(p*4.3)*0.15; }
      vec3 env(vec3 r){
        float up = r.y;
        vec3 sky = mix(vec3(${K.skyHi}), vec3(${K.skyLo}), smoothstep(0.0,0.85,up)); // 흰 배경용 밝은 스튜디오 톤
        float cl = smoothstep(0.48,0.78, fbm(r*2.6 + vec3(uTime*0.02,0.0,0.0)));
        sky = mix(sky, vec3(1.0), cl*smoothstep(-0.05,0.35,up));
        // 흰 배경용: 바닥 반사를 올려 U 하단이 구멍처럼 꺼지지 않게
        vec3 ground = vec3(${K.ground}) + vec3(${K.groundAdd})*smoothstep(-0.25,0.0,up);
        vec3 c = mix(ground, sky, smoothstep(${K.hor},up));
        c *= 1.0 - ${K.band}*smoothstep(${K.bandLo},${(parseFloat(K.bandLo) < 0.7 ? '1.0' : '0.98')}, sin(atan(r.x,r.z)*2.0 + 0.6)); // 크롬 띠는 남기되 흰 배경에서 검게 뭉치지 않게
        c += vec3(1.0) * smoothstep(0.97,1.0, sin(atan(r.x,r.z)*5.0 + 2.0)) * 0.8 * smoothstep(-0.1,0.2,up);
        float d = dot(r, normalize(uLight));
        c += vec3(1.0) * (pow(max(d,0.0), 220.0)*${K.hlA} + pow(max(d,0.0), 18.0)*${K.hlB});
        c += vec3(1.0) * smoothstep(0.93,0.99, dot(r, normalize(vec3(0.7,0.4,0.6)))) * ${K.hlC};
        return c;
      }
      void main(){
        vec3 n = normalize(vWN);
        vec3 gp = vLP * 55.0;
#ifdef MOBILE
        float gn = vnoise(gp)-0.5; // 모바일: 노이즈 1회로 표면 결 근사
        n = normalize(n + ${K.noise}*vec3(gn, -gn*0.7, gn*0.4));
#else
        n = normalize(n + ${K.noise}*vec3(vnoise(gp)-0.5, vnoise(gp+7.3)-0.5, vnoise(gp+13.1)-0.5));
#endif
        vec3 v = normalize(cameraPosition - vWP);
        vec3 r = reflect(-v, n);
        float ang = clamp(dot(n,v), 0.0, 1.0);
        float ea = uTime*0.18;
        vec3 rr = vec3(cos(ea)*r.x - sin(ea)*r.z, r.y, sin(ea)*r.x + cos(ea)*r.z);
        vec3 e = env(rr);
#if ${K.holo}
        e += 0.10*vec3(0.5+0.5*sin(rr.y*5.0), 0.5+0.5*sin(rr.y*5.0+2.1), 0.5+0.5*sin(rr.y*5.0+4.2))*(1.0-ang); // B: 홀로 틴트
#endif
        vec3 metal = e * vec3(${K.tint}); // 살짝 쿨 틴트
#ifndef MOBILE
        metal += vec3(pow(vnoise(vLP*150.0 + r*4.0), 14.0)) * ${K.spark} * (0.3 + e.r); // 회절 스파클
#endif
        vec3 L = normalize(uLight);
        metal += vec3(pow(max(dot(reflect(-L,n),v),0.0), ${K.specP})) * ${K.specK};
        metal += vec3(0.95) * pow(1.0-ang, ${K.rimP}) * ${K.rimK};
        // 다크 배경: 어두운 몸통이 배경에 묻히지 않게 쿨 림 + 하늘 반사를 살짝 올린다 (uLift 0=밝게)
        metal += uLift * (vec3(0.80, 0.86, 1.0) * pow(1.0-ang, 2.4) * 0.9 + e * 0.12);
        metal = 1.0 - exp(-metal*${K.tone});
        metal = mix(vec3(${K.cmp}), metal, ${K.cmpK}); // 대비 압축 — A/B만 (C는 1.0 = 압축 없음)
        metal = pow(max(metal, vec3(0.0)), vec3(${K.gamma}));
        // 접촉광: 히트점 중심의 둥글고 부드러운 광원 (월드 거리 가우시안, σ ≈ 튜브 반경). 띠 성분 없음.
        vec3 delta = vWP-uHit;
        float d2 = dot(delta,delta);
        float g = exp(-d2/0.22);              // 핵: σ≈0.47 (튜브 반경 ≈0.47)
        float g2 = exp(-d2/0.9);              // 넓은 번짐
        float energy = uHitK*uStripK*${K.energy};
        float amt = clamp(energy*(g*2.4 + g2*0.6), 0.0, 0.85);   // 상한 — 하얗게 날아가지 않게
        vec3 lightCol = vec3(0.97,0.99,1.0) + 0.03*vec3(sin(d2*6.0), sin(d2*6.0+2.1), sin(d2*6.0+4.2)); // 은은한 쿨/홀로 틴트
        metal = mix(metal, lightCol, amt);
        gl_FragColor = vec4(mix(uBgCol, metal, uFade),1.0); // 등장 페이드는 배경색으로 섞는다 (캔버스 opacity는 카드와 공유라 못 씀)
      }`; }
  // 다크 실루엣 보강은 다크 글로시(C)에만 온전히 — 이미 밝은 A/B에 다 얹으면 우윳빛으로 뜬다
  const liftOf = (key) => (key === 'C' ? 1 : 0.25);
  let bgLift = 0;
  function setBg(T, dark) {
    U.uBgCol.value.fromArray(T.base);
    bgLift = T.uLift; U.uLift.value = bgLift * liftOf(look.chrome);
    cardsApi.setBg(T, dark);
  }
  function setChrome(key) {
    const K = CHROMES[key];
    if (!K) return;
    U.uLift.value = bgLift * liftOf(key);
    mat.fragmentShader = chromeFrag(K);
    mat.needsUpdate = true;
  }

  // U자 경로 (원본 그대로)
  const R = 0.8, TUBE = 0.55, pts = [];
  for (let y = 1.0; y >= 0; y -= 0.2) pts.push(new THREE.Vector3(-R, y, 0));
  for (let a = Math.PI; a <= Math.PI * 2; a += Math.PI / 24) pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0));
  for (let y = 0.2; y <= 0.45; y += 0.2) pts.push(new THREE.Vector3(R, y, 0));
  const curve = new THREE.CatmullRomCurve3(pts);

  const shape = new THREE.Group();
  shape.add(new THREE.Mesh(new THREE.TubeGeometry(curve, coarse ? 120 : 160, TUBE, coarse ? 40 : 64, false), mat));
  const capGeo = new THREE.SphereGeometry(TUBE, coarse ? 40 : 64, coarse ? 30 : 48);
  [pts[0], pts[pts.length - 1]].forEach((p) => { const m = new THREE.Mesh(capGeo, mat); m.position.copy(p); shape.add(m); });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.42, coarse ? 40 : 64, coarse ? 30 : 48), mat);
  dot.position.set(0.8, 1.55, 0);
  shape.add(dot);
  shape.position.y = -0.3;
  const hitMeshes = shape.children.slice();

  const holder = new THREE.Group();
  const tilt = new THREE.Group(); tilt.rotation.set(0.05, 0, -0.35); // 왼쪽 위 → 오른쪽 아래로 기운 U
  const spinner = new THREE.Group();
  spinner.add(shape); tilt.add(spinner); holder.add(tilt); scene.add(holder);

  const rc = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const cardsApi = buildCards(THREE, scene, camera, hitMeshes);
  const hitNormal = new THREE.Vector3(), viewAtHit = new THREE.Vector3(), desiredLight = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const cur = { x: 0, y: 0 };
  let ctxLost = false;
  let contactWas = false, impactStarted = -10000;
  const api = {
    hitK: 0, resize, update, pick: cardsApi.pick, focusRect: cardsApi.focusRect, applyEdgeStrength: cardsApi.applyEdgeStrength,
    setFx: cardsApi.setFx, setChrome, setBg,
    get lost() { return ctxLost; },
    // 셰이더 컴파일을 끝낸 뒤 인트로 시작 (첫 프레임 끊김 방지)
    ready: renderer.compileAsync ? renderer.compileAsync(scene, camera).catch(() => {}) : Promise.resolve(),
  };

  // GPU 컨텍스트 유실(모바일 백그라운드 등) 대비 — 복구되면 크기 재설정
  uCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ctxLost = true; });
  uCanvas.addEventListener('webglcontextrestored', () => { ctxLost = false; resize(); dirty = true; kick(); });

  function resize() {
    renderer.setPixelRatio(view.dpr);
    renderer.setSize(view.w, view.h, false);
    const aspect = view.w / view.h;
    const portrait = aspect < 1;
    camera.fov = portrait ? CONFIG.ring.fovMobile : CONFIG.ring.fov;
    camera.aspect = aspect;
    camera.position.z = portrait
      ? CONFIG.u.camZMobileHalfW / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(aspect, 0.55))
      : CONFIG.u.camZ;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    cardsApi.resize();

    // 접촉 그림자: U 바닥점을 화면에 투영해서 CSS 그림자를 정확히 붙인다 (resize 때만 계산)
    const s = CONFIG.u.scale;
    tmp.set(0, CONFIG.u.shadowLocalY, 0).applyEuler(tilt.rotation).multiplyScalar(s).project(camera);
    const pxPerUnit = view.h / (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    uShadow.style.setProperty('--sx', `${(tmp.x * 0.5 * view.w).toFixed(1)}px`);
    uShadow.style.setProperty('--sy', `${((0.5 - tmp.y * 0.5) * view.h).toFixed(1)}px`);
    uShadow.style.setProperty('--sw', `${(2.9 * s * pxPerUnit * CONFIG.u.shadowWidth).toFixed(1)}px`);
  }

  function update(dt, nowMs, t, uT) {
    const C = CONFIG.u, I = CONFIG.intro;
    const motion = !reduced;
    const M = C.motion;
    const f = approach(M.followRate, dt);
    cur.x += ((motion ? pointer.nx : 0) - cur.x) * f;
    cur.y += ((motion ? pointer.ny : 0) - cur.y) * f;

    U.uTime.value = motion ? t : 0;
    U.uLight.value.set(cur.x * 1.2 - 0.2, -cur.y * 1.0 + 0.6, 0.6);

    // 등장: 페이드 + scale .92→1 + 살짝 감기는 회전
    const e = motion ? easeOutCubic(clamp01(uT / I.uDur)) : 1;
    U.uFade.value = e;
    holder.scale.setScalar(C.scale * (I.uScaleFrom + (1 - I.uScaleFrom) * e));
    // U 자전 토글: ON이면 속도 0→목표로 lerp, OFF면 속도를 줄이며 가장 가까운 정면 바퀴로 복귀 (툭 끊기지 않게)
    const spinOn = uSpin.on && motion;
    uSpin.speed += ((spinOn ? C.U_SPIN_SPEED : 0) - uSpin.speed) * approach(C.spinLerp, dt);
    if (spinOn) uSpin.angle += uSpin.speed * dt + uSpin.flowDelta * C.spinFlowK * TAU;
    else uSpin.angle += (Math.round(uSpin.angle / TAU) * TAU - uSpin.angle) * approach(C.spinLerp, dt) + uSpin.speed * dt;
    uSpin.flowDelta = 0;
    uSpin.mix += ((spinOn ? 1 : 0) - uSpin.mix) * approach(C.spinLerp, dt); // 스웨이는 자전 중엔 줄인다
    spinner.rotation.y = (motion ? (1 - e) * I.uUnwind : 0) + uSpin.angle;
    const wob = (w) => w[0] * (0.6 * Math.sin((t * TAU) / w[1] + w[3]) + 0.4 * Math.sin((t * TAU) / w[2] + w[4]));
    holder.rotation.y = motion ? wob(M.wobbleRy) + cur.x * M.mouseRy : 0;
    holder.rotation.x = motion ? wob(M.wobbleRx) + cur.y * M.mouseRx : 0;
    holder.rotation.z = motion ? wob(M.wobbleRz) : 0;
    holder.position.x = cur.x * M.mousePos;
    holder.position.y = motion ? wob(M.floatY) - cur.y * M.mousePos : 0;
    if (uCanvas.style.opacity !== '1') uCanvas.style.opacity = '1';
    if (e < 1 || uShadow.style.opacity !== '1') uShadow.style.opacity = e.toFixed(3);

    cardsApi.update(dt, t);

    // 커서 ↔ U 접촉
    U.uStripK.value = light.k;
    U.uStripAxis.value.set(Math.cos(pointer.angle), -Math.sin(pointer.angle), 0);
    scene.updateMatrixWorld(true);
    let hit = null;
    if (pointer.active && motion) {
      ndc.set((pointer.x / view.w) * 2 - 1, 1 - (pointer.y / view.h) * 2);
      rc.setFromCamera(ndc, camera);
      hit = rc.intersectObjects(hitMeshes, false)[0] || null;
    }
    const contactWas0 = contactWas;
    if (hit && !contactWas) impactStarted = nowMs;
    contactWas = !!hit;
    U.uImpactAge.value = (nowMs - impactStarted) / 1000;
    if (hit) {
      if (contactWas0) U.uHit.value.lerp(hit.point, approach(14, dt)); else U.uHit.value.copy(hit.point); // 히트점은 lerp로 따라가 끊김 없이
      hitNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      viewAtHit.copy(hit.point).sub(camera.position).normalize().reflect(hitNormal);
      desiredLight.copy(hit.point).addScaledVector(viewAtHit, 3.2);
      U.uStripPos.value.lerp(desiredLight, approach(24, dt));
    }
    U.uHitK.value += ((hit ? 1 : 0) - U.uHitK.value) * approach(8, dt); // 들어올 때/나갈 때 ≈0.3s 페이드
    api.hitK = U.uHitK.value;

    if (!ctxLost) renderer.render(scene, camera);
  }

  return api;
}

/* ================= 레이아웃 (resize 때만 layout read) ================= */
// 카드 px 크기·반경·세로·각도 계산 (resize 때만). 겹침 최소화: 회전 12 위상에서 투영 겹침 0인 후보를 리젝션 샘플링.
function placeCards() {
  const C = CONFIG.ring;
  const S = Math.min(view.w * (view.mobile ? C.sizeRatioMobile : C.sizeRatio), view.h * C.sizeMaxByHeight);
  for (const c of cards) {
    const k = Math.pow(c.d.ratio, 0.8); // 가로형은 더 넓게, 세로 포스터는 좁게 (레퍼런스: 가로 .11~.14W / 세로·정사각 ≈ .08W)
    c.wpx = S * c.d.w * k;
    c.hpx = c.wpx / c.d.ratio;
  }
  lay.rx = view.w * (view.mobile ? C.rxRatioMobile : C.rxRatio);
  lay.rz = lay.rx * C.rzRatio;
  lay.span = view.h * C.ySpanRatio;
}

function layout() {
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, mqCoarse.matches ? CONFIG.u.dprMobile : CONFIG.u.dprDesktop, view.dprCap || Infinity);
  view.top = rect.top + scrollY;
  // 같은 크기면 조기 종료 (100svh라 모바일 주소창 출렁임엔 크기가 안 바뀐다)
  if (Math.round(rect.width) === Math.round(view.w) && Math.round(rect.height) === Math.round(view.h) && dpr === view.dpr) return;
  view.w = Math.max(1, rect.width);
  view.h = Math.max(1, rect.height);
  view.dpr = dpr;

  const C = CONFIG.ring;
  view.mobile = innerWidth <= C.mobileMax;
  placeCards();

  trail.resize();
  gl?.resize(); // 카메라 확정 후 px → 월드 유닛 변환
  dirty = true;
  kick();
}

let resizeQueued = false;
addEventListener('resize', () => {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => { resizeQueued = false; layout(); });
});

/* ================= 루프 (단 하나) ================= */
let running = false;
let lastMs = 0;

const canRun = () => heroVisible && !document.hidden && !(gl && gl.lost);
const keepRunning = () =>
  canRun() && (!reduced || introT < CONFIG.intro.reducedFade || Math.abs(flow.target - flow.progress) > 1e-4 || dirty);

// 적응형 DPR: 프레임 평균이 24ms를 넘으면 0.25씩 낮춘다 (최소 dprMin)
const perf = { ema: 0.016, lastAdapt: 0 };
function adaptDpr(raw, ms) {
  if (raw <= 0 || raw > 0.25) return;
  perf.ema += (raw - perf.ema) * 0.05;
  if (perf.ema > 0.024 && ms - perf.lastAdapt > 1500 && view.dpr > CONFIG.u.dprMin) {
    perf.lastAdapt = ms;
    view.dpr = Math.max(CONFIG.u.dprMin, view.dpr - 0.25);
    view.dprCap = view.dpr;
    gl?.resize();
    perf.ema = 0.016;
  }
}

function kick() {
  if (running || !canRun()) return;
  running = true;
  lastMs = 0;
  requestAnimationFrame(frame);
}

function frame(ms) {
  if (!canRun()) { running = false; return; }
  const raw = lastMs ? (ms - lastMs) / 1000 : 0;
  const dt = Math.min(raw, CONFIG.spin.dtMax);
  lastMs = ms;
  if (!reduced && gl) adaptDpr(raw, ms);
  const now = ms / 1000;
  introT += dt;
  dirty = false;

  // 포인터 스무딩 + 잔광 에너지
  pointer.x += (pointer.tx - pointer.x) * approach(18, dt);
  pointer.y += (pointer.ty - pointer.y) * approach(18, dt);
  pointer.angle += (pointer.targetAngle - pointer.angle) * approach(9, dt);
  const moving = Math.exp(-Math.max(0, ms - pointer.last - 100) / 420);
  const energy = pointer.active && !reduced ? 0.35 + 0.65 * moving : 0;
  light.k += (energy - light.k) * approach(8, dt);

  updateFlow(dt, now);
  if (gl) {
    gl.update(dt, ms, introT, introT - uReadyAt);
    // 호버 raycast는 포인터가 움직였을 때만 (프레임당 최대 1회)
    if (flow.moving && pointer.active && !isTouchPointer) pickReq = true; // 카드가 흐르는 동안은 커서 아래 카드가 바뀐다
    if (pickReq) {
      pickReq = false;
      const c = pointer.active && !isTouchPointer ? gl.pick(pointer.tx, pointer.ty) : null;
      if (c !== hold.hover) setHold('hover', c);
    }
    updateFocusRing();
  }
  if (!reduced) trail.draw(ms, light.k, gl ? gl.hitK : 0);

  if (reduced) stage.style.opacity = clamp01(introT / CONFIG.intro.reducedFade).toFixed(3);

  if (keepRunning()) requestAnimationFrame(frame);
  else running = false;
}

/* ================= 포커스 링 (캔버스 위 오버레이) ================= */
let pickReq = false;
let isTouchPointer = false;
let ringKey = '';
function updateFocusRing() {
  const c = hold.focus;
  if (!c || !hold.focusVisible || !gl) {
    if (ringKey) { focusRing.style.opacity = '0'; ringKey = ''; }
    return;
  }
  const r = gl.focusRect(c);
  const key = `${r.l | 0},${r.t | 0},${r.w | 0},${r.h | 0}`;
  if (key === ringKey) return;
  ringKey = key;
  focusRing.style.transform = `translate(${r.l.toFixed(1)}px, ${r.t.toFixed(1)}px)`;
  focusRing.style.width = `${r.w.toFixed(1)}px`;
  focusRing.style.height = `${r.h.toFixed(1)}px`;
  focusRing.style.opacity = '1';
}

/* ================= 입력 ================= */
// 마우스/펜: 커서 잔광 + U 기울기
addEventListener('pointermove', (e) => {
  const lx = e.clientX, ly = e.clientY + scrollY - view.top;
  pointer.clientY = e.clientY;
  isTouchPointer = e.pointerType === 'touch';
  if (!isTouchPointer) pickReq = true;
  if (e.pointerType !== 'touch') {
    pointer.nx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ny = (e.clientY / innerHeight) * 2 - 1;
  }
  if (pointer.hasPrev) {
    const dx = lx - pointer.px, dy = ly - pointer.py;
    if (Math.hypot(dx, dy) > 2) {
      let a = Math.atan2(dy, dx);
      while (a - pointer.targetAngle > Math.PI / 2) a -= Math.PI;
      while (a - pointer.targetAngle < -Math.PI / 2) a += Math.PI;
      pointer.targetAngle = a;
    }
  }
  if (!pointer.active) { pointer.x = lx; pointer.y = ly; }
  pointer.tx = lx; pointer.ty = ly;
  const now = performance.now();
  pointer.last = now; pointer.active = true;
  if (!reduced && (!pointer.hasPrev || Math.hypot(lx - pointer.px, ly - pointer.py) > 0.7)) trail.add(lx, ly, now);
  pointer.px = lx; pointer.py = ly; pointer.hasPrev = true;
  kick();
}, { passive: true });

// 모바일: 탭 지점에 잔광
addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || reduced) return;
  const lx = e.clientX, ly = e.clientY + scrollY - view.top;
  pointer.x = pointer.tx = lx; pointer.y = pointer.ty = ly;
  pointer.last = performance.now(); pointer.active = true;
  trail.tap(lx, ly, pointer.last);
  kick();
}, { passive: true });

function leaveLight() {
  pointer.active = false; pointer.hasPrev = false;
  if (hold.hover) setHold('hover', null);
}
document.documentElement.addEventListener('mouseleave', leaveLight);
addEventListener('blur', leaveLight);
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') leaveLight(); });
addEventListener('pointercancel', leaveLight);

// 나선 입력: 휠 / 드래그 → flow.target (페이지 스크롤은 없다 — 한 화면 히어로)
const F = CONFIG.flow;
const drag = { id: -1, x: 0, y: 0, dist: 0 };
hero.addEventListener('wheel', (e) => {
  if (e.target.closest?.('[data-u-toggle]')) return;
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.h : 1; // deltaMode 정규화
  const dy = Math.max(-F.wheelClamp, Math.min(F.wheelClamp, e.deltaY * unit));
  const dx = Math.max(-F.wheelClamp, Math.min(F.wheelClamp, e.deltaX * unit));
  flow.target += ((dy + dx * 0.5) * F.wheelUnit) / (view.h * 2);
  if (!isTouchPointer) pickReq = true;
  dirty = true; kick();
}, { passive: false });

hero.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || e.target.closest?.('[data-u-toggle]')) return; // 토글 클릭은 드래그가 아니다
  drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.dist = 0;
  hero.setPointerCapture?.(e.pointerId);
});
hero.addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  drag.dist += Math.abs(dx) + Math.abs(dy);
  if (drag.dist > F.dragSlop) {
    flow.target += (-dy / view.h) * F.dragK + (dx / view.w) * F.dragXK;  // 위로 끌면 카드가 위로
    dirty = true; kick();
  }
});
const endDrag = (e) => { if (e.pointerId === drag.id) drag.id = -1; };
hero.addEventListener('pointerup', endDrag);
hero.addEventListener('pointercancel', endDrag);

// U 자전 토글 (라벨 없는 스위치) — reduced-motion이면 비활성
const uToggle = hero.querySelector('[data-u-toggle]');
function syncToggle() {
  uToggle.disabled = reduced;
  if (reduced && uSpin.on) { uSpin.on = false; uToggle.setAttribute('aria-checked', 'false'); }
}
uToggle.addEventListener('click', () => {
  uSpin.on = !uSpin.on;
  uToggle.setAttribute('aria-checked', String(uSpin.on));
  dirty = true; kick();
});
syncToggle();

// 카드: 키보드 포커스 (sr-only 링크) — 포커스 = 정면 스냅 + freeze + 하이라이트 + 링 오버레이
for (const c of cards) {
  c.a.addEventListener('focus', () => {
    hold.focusVisible = c.a.matches(':focus-visible');
    setHold('focus', c);
    if (hold.focusVisible) snapTo(c); // 마우스 클릭 포커스는 스냅 안 함
  });
  c.a.addEventListener('blur', () => { if (hold.focus === c) { hold.focusVisible = false; setHold('focus', null); } });
}

// 마우스 클릭: 호버 중인 카드로 이동 (터치는 아래 touchend가 처리하고 합성 click을 막는다)
hero.addEventListener('click', (e) => { if (e.target.closest?.('[data-u-toggle]')) return; if (drag.dist <= F.dragSlop && hold.hover) location.href = hold.hover.a.href; }); // 드래그 끝의 click은 무시

// 모바일 터치: 첫 탭 = 정면 스냅 + 힌트, 같은 카드 재탭 = 이동
const tap = { start: null, timer: 0 };

function releaseTouch() {
  clearTimeout(tap.timer);
  if (!hold.touch) return;
  hint.classList.remove('is-on');
  hint.textContent = '';
  setHold('touch', null);
}

function selectTouch(c) {
  setHold('touch', c);
  snapTo(c);
  hint.textContent = CONFIG.touch.hint;
  hint.classList.add('is-on');
  clearTimeout(tap.timer);
  tap.timer = setTimeout(releaseTouch, CONFIG.touch.idleMs);
}

hero.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1 || e.target.closest?.('[data-u-toggle]')) { tap.start = null; return; }
  const t = e.touches[0];
  tap.start = { x: t.clientX, y: t.clientY, moved: false };
}, { passive: true });

hero.addEventListener('touchmove', (e) => {
  if (!tap.start) return;
  const t = e.touches[0];
  if (Math.hypot(t.clientX - tap.start.x, t.clientY - tap.start.y) >= CONFIG.touch.tapSlop) tap.start.moved = true;
}, { passive: true });

hero.addEventListener('touchend', (e) => {
  const s = tap.start;
  tap.start = null;
  if (!s || s.moved) return;
  const t = e.changedTouches[0];
  const card = gl ? gl.pick(t.clientX, t.clientY + scrollY - view.top) : null;
  if (card) {
    if (e.cancelable) e.preventDefault(); // 합성 click 차단 — 첫 탭에 바로 이동하지 않게
    if (hold.touch === card) {
      const href = card.a.href;
      releaseTouch();
      location.href = href;
    } else {
      selectTouch(card);
    }
  } else if (hold.touch) {
    releaseTouch(); // 빈 곳 탭 → 해제
  }
}, { passive: false });

/* ================= 가시성 / 모션 설정 ================= */
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  if (!heroVisible) releaseTouch();
  kick();
}).observe(hero);

document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

mqReduce.addEventListener('change', (e) => {
  reduced = e.matches;
  stage.style.opacity = '';
  gl?.applyEdgeStrength();
  syncToggle();
  if (reduced) flow.progress = flow.target;
  if (reduced) { leaveLight(); trail.resize(); } // 남은 잔광 지우기
  dirty = true;
  kick();
});

/* ================= 폴백 (WebGL 불가) ================= */
// 정적 색 카드 링크 그리드 — 링크 목록이 sr-only 중복이 되지 않게 숨긴다
function showFallback() {
  if (hero.querySelector('.fallback')) return;
  const box = document.createElement('div');
  box.className = 'fallback';
  for (const c of cards) {
    const a = document.createElement('a');
    a.href = c.d.href;
    a.setAttribute('aria-label', c.d.label);
    a.style.setProperty('--c', c.d.color);
    if (c.d.img) a.style.backgroundImage = `url("${c.d.img}")`;
    box.append(a);
  }
  hero.append(box);
  srList.remove();         // 링크 중복 방지 — 폴백 그리드가 대신한다
  focusRing.remove();
  stage.hidden = true;
}

/* ================= 배경 밝게/어둡게 ================= */
// CSS(:root[data-bg]) · 잔광 합성 방식 · 셰이더 색을 한 번에 바꾼다. gl 생성 전이면 CSS·잔광만, 생성 후 다시 호출된다
function applyBg(bg) {
  look.bg = bg === 'dark' ? 'dark' : 'light';
  const dark = look.bg === 'dark';
  document.documentElement.dataset.bg = look.bg;
  trail.setDark(dark);
  trail.resize();   // 이전 합성 방식으로 그린 잔광 지우기
  gl?.setBg(CONFIG.bgTheme[look.bg], dark);
  dirty = true; kick();
}
applyBg(look.bg);

/* ================= 시안 비교 패널 (검토용 — CONFIG.devPanel) =================
   카드 이탈 fx · U 크롬 톤을 새로고침 없이 전환 + '효과 미리보기'(진행값을 한 번 크게 밀기).
   선택은 URL(?fx= ?chrome= ?bg=)에 replaceState로 동기화 → 새로고침해도 유지.
   시안 확정 후엔 이 블록(스타일 포함)을 통째로 지우면 된다. */
function mountDevPanel() {
  const GROUPS = [
    { key: 'fx', label: '카드 이탈 효과', opts: [['none', '기본 휘어짐'], ['led', '전광판 픽셀']] },
    { key: 'chrome', label: 'U 크롬', opts: [['C', '다크 글로시'], ['A', '새틴 실버'], ['B', '펄 크롬']] },
    { key: 'bg', label: '배경', opts: [['light', '밝게'], ['dark', '어둡게']] },
  ];
  const css = document.createElement('style');
  css.textContent = `
    .dp { position: absolute; z-index: 10; left: max(16px, env(safe-area-inset-left)); bottom: max(16px, env(safe-area-inset-bottom));
      width: 236px; padding: 10px; border-radius: 14px; font-size: 11.5px; line-height: 1.2; color: var(--ink);
      --dp-bg: rgba(255, 255, 255, .66); --dp-chip: rgba(18, 21, 42, .06); --dp-chip-h: rgba(18, 21, 42, .12); --dp-edge: rgba(18, 21, 42, .08);
      background: var(--dp-bg); -webkit-backdrop-filter: blur(14px) saturate(1.3); backdrop-filter: blur(14px) saturate(1.3);
      box-shadow: 0 0 0 1px var(--dp-edge), 0 10px 30px -12px rgba(0, 0, 0, .3); touch-action: manipulation; cursor: default; }
    :root[data-bg="dark"] .dp { --dp-bg: rgba(22, 26, 40, .62); --dp-chip: rgba(255, 255, 255, .08); --dp-chip-h: rgba(255, 255, 255, .16); --dp-edge: rgba(255, 255, 255, .1); }
    .dp[data-folded] { width: auto; padding: 6px 6px 6px 12px; }
    .dp__head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .dp__title { font-weight: 700; letter-spacing: .02em; opacity: .55; }
    .dp__fold { width: 22px; height: 22px; border: 0; border-radius: 50%; background: var(--dp-chip); color: inherit; font: inherit; font-size: 13px; cursor: pointer; }
    .dp__body { display: grid; gap: 10px; margin-top: 8px; }
    .dp[data-folded] .dp__body { display: none; }
    .dp__label { display: block; margin-bottom: 5px; font-weight: 600; opacity: .55; }
    .dp__opts { display: flex; flex-wrap: wrap; gap: 4px; }
    .dp__opt { padding: 5px 8px; border: 0; border-radius: 999px; background: var(--dp-chip); color: inherit; font: inherit; cursor: pointer;
      transition: background-color .2s var(--ease), color .2s var(--ease); }
    .dp__opt:hover { background: var(--dp-chip-h); }
    .dp__opt[aria-checked="true"] { background: var(--ink); color: var(--bg); }
    .dp__go { padding: 7px 10px; border: 0; border-radius: 9px; background: #ff3d7f; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .dp__go:active { transform: translateY(1px); }
    .dp button:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--ink); }
    @media (prefers-reduced-motion: reduce) { .dp__opt { transition: none; } }`;
  document.head.append(css);

  const panel = document.createElement('aside');
  panel.className = 'dp';
  panel.setAttribute('aria-label', '시안 비교');
  panel.innerHTML = `
    <div class="dp__head"><span class="dp__title">시안 비교</span>
      <button class="dp__fold" type="button" aria-expanded="true" aria-controls="dp-body" aria-label="패널 접기">–</button></div>
    <div class="dp__body" id="dp-body">
      ${GROUPS.map((g) => `<div><span class="dp__label" id="dp-${g.key}">${g.label}</span>
        <div class="dp__opts" role="radiogroup" aria-labelledby="dp-${g.key}" data-group="${g.key}">
          ${g.opts.map(([v, l]) => `<button class="dp__opt" type="button" role="radio" data-value="${v}">${l}</button>`).join('')}
        </div></div>`).join('')}
      <button class="dp__go" type="button" data-preview>효과 미리보기</button>
    </div>`;
  hero.append(panel);

  // 패널 위 입력이 캔버스(휠=카드 흐름, 드래그, 카드 클릭/탭, 잔광)로 새지 않게
  for (const t of ['wheel', 'pointerdown', 'pointermove', 'click', 'touchstart', 'touchmove', 'touchend']) {
    panel.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  }
  panel.addEventListener('pointerenter', leaveLight);

  const apply = {
    fx: (v) => { look.fx = v; gl?.setFx(v); },
    chrome: (v) => { look.chrome = v; gl?.setChrome(v); },
    bg: applyBg,
  };
  function syncUrl() {
    const u = new URL(location.href);
    u.searchParams.set('fx', look.fx);
    u.searchParams.set('chrome', look.chrome.toLowerCase());
    u.searchParams.set('bg', look.bg);
    history.replaceState(history.state, '', u);
  }
  function render(group) {
    for (const b of group.querySelectorAll('[role="radio"]')) {
      const on = b.dataset.value === look[group.dataset.group];
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;   // 로빙 tabindex — 그룹당 Tab 정지 1회
    }
  }
  function select(group, btn) {
    apply[group.dataset.group](btn.dataset.value);
    render(group);
    syncUrl();
    dirty = true; kick();
  }
  for (const group of panel.querySelectorAll('[role="radiogroup"]')) {
    render(group);
    group.addEventListener('click', (e) => { const b = e.target.closest('[role="radio"]'); if (b) select(group, b); });
    group.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const all = [...group.querySelectorAll('[role="radio"]')];
      const next = all[(all.indexOf(document.activeElement) + step + all.length) % all.length];
      select(group, next);
      next.focus();
    });
  }

  // 효과 미리보기: 휠을 세게 굴린 것처럼 진행값을 한 번 크게 민다 → 카드가 위로 흘러 빠지며 선택한 효과가 보인다
  panel.querySelector('[data-preview]').addEventListener('click', () => {
    flow.target += 0.35;
    dirty = true; kick();
  });

  const fold = panel.querySelector('.dp__fold');
  fold.addEventListener('click', () => {
    const open = panel.toggleAttribute('data-folded') === false;
    fold.setAttribute('aria-expanded', String(open));
    fold.setAttribute('aria-label', open ? '패널 접기' : '패널 펼치기');
    fold.textContent = open ? '–' : '+';
  });
}
if (CONFIG.devPanel) mountDevPanel();

/* ================= 시작 ================= */
if (reduced) stage.style.opacity = '0'; // 0.4s 페이드 시작점 (깜빡임 방지)
layout();
kick();

const withTimeout = (pr, ms) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(new Error('three import timeout')), ms))]);
withTimeout(import(THREE_URL), 8000)
  .then(async (THREE) => {
    try { gl = createChromeU(THREE); } catch (err) { gl = null; throw err; }
    gl.resize();
    applyBg(look.bg);
    await gl.ready;        // 셰이더 컴파일 후 인트로 시작
    introT = 0; uReadyAt = 0;
    dirty = true;
    kick();
  })
  .catch((err) => { console.warn('[시안 A] three/WebGL 실패 — 정적 카드 그리드로 폴백합니다.', err); showFallback(); });
