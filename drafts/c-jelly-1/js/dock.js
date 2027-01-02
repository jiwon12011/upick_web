// 후반부 전환 ① 전광판 → #fans 축소 도킹(스크럽) + 갈라진 제목  ② 영상 카드 덱 → 부채 펼침 → 마퀴 이어짐
// - 진행원은 scroll.js 하나(onSection 콜백의 actualY = 실제 scrollY). 새 scroll 리스너·pin 없음. 문서 좌표는 onMeasure에서만 읽어 캐시한다.
// - ①은 원본 [data-reward-frame]에 개별 `transform`/`opacity`/`clip-path`만 쓴다(리본이 측정하는 씬 박스·scale 속성은 건드리지 않음).
// - 화면 고정분은 ScrollTimeline(translate, 합성 스레드)이 맡고 JS transform은 그 나머지만 쓴다(setPins) → rAF가 스크롤보다 늦어도 떨리지 않는다.
//   미지원 브라우저는 고정분까지 JS가 쓴다. 모양 진행 t만 데스크톱에서 짧게 감쇠 추종(휠 한 칸의 계단을 편다).
//   프레임은 끝까지 1배 이하: 화면 가운데에 잠시 머물렀다가(T_HOLD) 줄어들며 같은 장소(NYC) 영상 카드 자리로 내려앉는다(T_MOVE).
//   마지막 구간은 크로스페이드(프레임 opacity 1→0, 도킹 타일 opacity 0→1). 터치 태블릿·가로 폰(≥768)도 같은 축소 도킹(모양 진행은 손가락 직결), 폰(≤767)은 풀백 리빌.
// - 갈라진 제목(≥768, 마우스·터치 공통): #fans 실제 제목을 두 덩어리(.c-relay__p)로 나눠, 사진이 열리는 선 위·아래에 서 있다가 좌상·우하로 갈라지고
//   축소·하강에서 다시 붙어 카드 위 제목 자리에 앉는다(relayApply). 사진 열림·물러남은 scroll.js renderDock(리본 스크럽) → revealState로 받는다.
//   폰(≤767)은 사진 위에 글자를 띄우지 않는다: 제목은 원래 자리에 숨어 있다가 착지 즈음 줄 마스크로 오른다(.is-mask, css/dock.css).
// - ②는 도킹이 끝날 때 1회: 슬라이드의 개별 translate/rotate/scale/opacity를 WAAPI로(마퀴 트랙 transform과 분리).
// - 마퀴는 펼침이 끝날 때까지 paused(.is-intro). 시작 위상은 도킹 칸이 가운데 오도록 애니메이션 currentTime으로 맞춘다
//   (keyframes를 바꾸지 않아 루프 이음새가 생기지 않고, reel.js의 포커스 이동 계산도 그대로 유효).
// - 한 번 끝나면(마퀴 시작) 소비된다: 이후엔 리워드가 원래 자리에서 보통 스크롤. 머묾 전·제목이 화면 밖인 자리까지 되감으면 다시 걸린다(canRearm).
// - reduced-motion·영상 재생 중·포커스 진입·오류: 연출 없이 최종(정적) 상태.
import { TIP, revealState } from './scroll.js';
import { EASE } from './ease.js';
import { dev } from './dev.js';
import { rollText } from './micro.js';   // 제목 덩어리 롤링(?micro=0·reduced-motion이면 글자만 바뀐다)

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, f) => a + (b - a) * f;

// cubic-bezier(x1,y1,x2,y2) -> x(0..1)에 대한 y. 이분 탐색(단조 곡선이라 안전)
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, s = x;
    for (let i = 0; i < 18; i++) {
      s = (lo + hi) / 2;
      if (((ax * s + bx) * s + cx) * s < x) lo = s; else hi = s;
    }
    return ((ay * s + by) * s + cy) * s;
  };
}
const easeInOut = bezier(.65, 0, .35, 1);   // 모바일 크로스페이드
const easeLand = bezier(.33, 0, .2, 1);     // 축소: 부드럽게 출발해 오래 감속하며 카드에 닿는다(출발 튐 없음)
// 흐름 토큰 EASE.flow 문자열(cubic-bezier)에서 숫자를 읽어 같은 곡선을 JS로 쓴다(값 중복 없음)
const easeOut = bezier(...EASE.flow.match(/-?[\d.]+/g).map(Number));
const easeInOut3 = (x) => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const DOCK_MEDIA = 'nyc-times-square';     // 도킹 칸: 전광판 사진과 같은 장소의 영상 카드

// 진행 구간(스크롤 t 0..1): 화면 가운데 머묾 -> 축소·이동 -> 크로스페이드.
// 크로스페이드는 짧게: 전광판 사진과 카드 포스터가 다른 컷이라 오래 겹치면 이중 노출로 읽힌다
const T_HOLD = .30, T_MOVE = .92;
const SHAPE_TAU = .08;   // 모양 진행 t의 추종 시간상수(s). 화면 1장 넘는 점프는 감쇠 없이 바로
const NATIVE_PIN = typeof ScrollTimeline === 'function' && CSS.supports('animation-range-start', '0px') && !dev.get('vscroll') && !dev.get('hp');   // 디버그 가상 스크롤은 타임라인이 못 따라온다
// 교체: 스크롤 진행에 묶으면 휠 한 칸에 한 프레임 만에 사진이 바뀐다 →
// 착지(T_MOVE) 뒤 문턱을 넘는 순간 .25s 시간 크로스페이드(되감으면 같은 길로). 문턱 사이 히스테리시스로 경계 들락날락 없음
const SWAP_ON = .95, SWAP_OFF = .93, SWAP_MS = 250, SWAP_BACK_MS = 120;   // 되감기는 프레임이 곧바로 움직이므로 짧게(어긋난 이중 노출 줄임)
// 폰(≤767) 풀백 리빌: 머묾이 시작되면 제목(아이브로우·h2)이 착지 자리에 먼저 서고(줄 마스크),
// 사진은 U 광고 클로즈업(세로 창)에서 스크롤만큼 뒤로 빠지며 주로 오른쪽으로 펼쳐져 16:9 사진 전체가 된다 → 칩 · 리드 → 그 비율 그대로 첫 카드 칸에 내려앉는다.
// 창(프레임 clip)은 줄어들기만 한다(위 고정 · 아랫변이 올라옴, 착지 때 폭만 카드 폭으로) — 확대·꽉 채움 없음. 제목·카드 칸은 끝 상태 그대로의 화면 자리에 고정돼 있어 착지가 '제자리'다.
// 사진 창 = 원본(정규화 0..1) 위 사각형 R을 보간. R0 = U 전광판 중심(가로 36%·세로 40%)의 3:4 · R1 = 사진 전체(카드 비율로 자름).
// SVG 사용자 단위: 이미지 상자 2133.33×1200(style.css ≤767, viewBox 900×1200). 창 위쪽은 viewBox y 0에 붙는다(clip은 아래만).
const PULL_R0 = { x: .20625, y: 1 / 30, w: .3125 };   // 높이는 창 비율에서 계산(3:4 → .7407)
// perf: 풀백은 합성만 — HTML <img>(.c-reward__pan-img, 기본 상자 = R0 클로즈업 크기, css/dock.css)의 transform과
//   창(.c-reward__pan-win)의 세로 이동(+ 사진은 그만큼 반대로)만 매 프레임 쓴다. clip-path·SVG <image> transform(매 프레임 다시 그리기·디코드) 없음.
//   창 아랫변 = 창 상자를 위로 e만큼 올리고(overflow 잘림이 같이 올라감) 사진을 e만큼 내린다. 윗변은 바깥 상자(.c-reward__pan)가 잡는다.
// 교체(폰): 착지 순간 카드를 프레임 밑에 바로 깔고(전환 없음) 프레임만 짧게 걷는다 → 배경이 비치는 반투명 겹침 없음
const PAN_SWAP_MS = 160, PAN_BACK_MS = 120;
const FAN_IDLE_MS = 150;   // 폰: 착지 뒤 스크롤이 이만큼 멈춰야 부채를 편다(손가락이 움직이는 동안 카드가 흔들리지 않게)
// 머묾 처음(위 섹션 1위 폰이 제목 자리를 비우기 전, pull.tm)은 리본만 걷히고 → 제목이 오른 뒤 풀백 → .75 끝 · .7~T_MOVE 착지(카드 폭으로 축소)
const T_PULL = .75, T_LAND = .7;
const LEAD_ON = .74, LEAD_OFF = .68, CHIP_ON = .8, CHIP_OFF = .7;   // 리드 줄 마스크 · 칩(풀백 진행 k 기준) 히스테리시스
const PIN_TOP = 72;   // 제목 윗변 최소 화면 y(1920 기준 px × px): 모바일 내비 하단 56 + 16
const GROUP_Y = .5;   // 제목 묶음(제목 ~ 보이는 창) 세로 위치: 남는 높이 중 위쪽 비율(.5 = 정가운데)
const easePull = bezier(.4, 0, .6, 1);   // 스크롤 1px당 이동량이 고르게 읽히도록 약한 이징
const FAN_MS = 650, FAN_STAGGER = 55, FAN_BACK = .6;
// 제목 덩어리(1920 기준 px, 실제 값은 × px = 1920 초과 비례 · css --px와 같은 규칙):
//  GAP_T·GAP = 위·아래 덩어리와 사진 가장자리 간격(위는 디센더 p가 사진에 붙어 보여 더 띄운다 → 글자 기준 위 18 / 아래 24) · SIDE = 화면 좌우 최소 여백 · DODGE = 아래 덩어리가 줄어드는 사진 오른쪽을 비켜 갈 간격
//  NAV = 큰 상태 배율을 정할 때 위 덩어리 윗변의 기준 화면 y · CLEAR = 실제 고정 내비 아랫변과의 최소 간격(모자라면 머묾 자리를 그만큼 내린다) · FOOT = 아래 덩어리 아랫변 최소 화면 아래 여백 · BIG = 큰 상태 목표 글자 크기 [최소, 최대]
const RL = { GAP_T: 16, GAP: 10, SIDE: 16, DODGE: 14, NAV: 88, CLEAR: 24, FOOT: 16, BIG: [72, 136] };
// 모바일 줄 마스크: 크로스페이드 진행 t가 이 값을 넘으면 제목이 오르고(타일은 t .75에 다 깔리고 사진은 .9에 다 걷힌다 → 그 사이),
// 되감아 MASK_OFF 아래로 내려가면 다시 숨는다(문턱 사이는 그대로 → 경계에서 들락날락 없음)
const MASK_ON = .8, MASK_OFF = .74;

export function mountDock({ scroll, ribbon } = {}) {
  const root = document.documentElement;
  // 첫 페인트 가림(index.html의 html.dock-pending)은 어떤 경로로 끝나든 반드시 푼다
  const reveal = () => root.classList.remove('dock-pending');
  const scene = document.querySelector('[data-reward]');
  const frame = document.querySelector('[data-reward-frame]');
  const section = document.getElementById('fans');
  const carousel = section?.querySelector('[data-reel]');
  const stage = carousel?.querySelector('[data-reel-stage]');
  const track = carousel?.querySelector('[data-reel-track]');
  const head = section?.querySelector('.c-sec__head');
  const main = document.getElementById('main');
  const nav = document.querySelector('.c-nav');   // 고정 내비: 머묾 제목이 비켜설 아랫변
  if (!scene || !frame || !section || !carousel || !stage || !track || !main) { reveal(); return; }
  if (typeof scroll?.onSection !== 'function' || typeof scroll?.onMeasure !== 'function') { reveal(); return; }
  const slides = [...track.children];
  if (slides.length < 4) { reveal(); return; }

  const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
  // 좁은 경로(폰 풀백 · 풀백 요소가 없을 때의 크로스페이드)는 폭으로만 고른다. 터치 태블릿·가로 폰(≥768)은 데스크톱 축소 도킹을 그대로 쓴다
  // (예전 터치 크로스페이드: 머묾 동안 제목이 없고 큰 사진이 반투명으로 남은 채 다른 작은 카드가 떠올라 중간에 멈추면 깨져 보였다)
  const touchMq = matchMedia('(pointer: coarse)');   // 모양 진행 감쇠 추종을 끄는 데만 쓴다(손가락 직결)
  const phoneMq = matchMedia('(max-width: 767px)');
  const panBox = frame.querySelector('.c-reward__pan');             // 폰 풀백(합성 전용): 바깥 상자 · 창 · 사진
  const panWin = panBox?.querySelector('.c-reward__pan-win');
  const panImg = panBox?.querySelector('.c-reward__pan-img');
  const chip = frame.querySelector('.c-reward__chip');               // 폰 풀백 끝 장소 칩(없어도 동작)
  if (reduceMq.matches) { reveal(); return; }   // 정적 최종 상태(CSS 기본값)

  let m = null;               // 측정 캐시(문서 좌표)
  let dockSlide = null;
  let inited = false, primed = false, consumed = false;
  let fanned = false, fanDone = false, token = 0, anims = [];
  let lastT = 0, shapeT = null, lastY = 0, warm = false;
  let pins = [], pinKey = '', pinH = 0;   // 화면 고정 애니메이션 · 마지막 apply에서 그 몫으로 뺀 px
  let fanTimer = 0, n0Top = null;         // 폰 부채 유휴 대기 · 되감기 재무장 판정용 제목 문서 y(소비 뒤 1회 읽어 캐시)
  const last = { tf: null, op: null, zoom: null, will: null, tile: null, tileTf: null, wait: null, clip: null, swap: null, pan: null, pin: null, chipTf: null, win: null, rad: null };

  // #fans 실제 제목을 두 덩어리(앞 절반 단어 · 뒤 절반)로 나눈다. 글자는 그대로(textContent 동일 → 낭독·흐름 표시 이름 불변).
  // 다른 모듈이 이미 제목을 쪼갰으면(자식 요소 있음) 건드리지 않고 이 연출만 뺀다(축소·도킹은 그대로)
  let rl = null, rlBase = null;
  const makeRl = () => ({ ...rlBase, nat: null, S: 1, shown: [false, false], tf: ['', ''], will: false, tone: ['', ''], hd: '' });
  const rlTitle = head?.querySelector('.c-sec__title');
  if (rlTitle && !rlTitle.children.length) {
    const words = rlTitle.textContent.trim().split(/\s+/);
    if (words.length >= 2) {
      const cut = Math.ceil(words.length / 2);
      const parts = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].map((t) => { const sp = document.createElement('span'); sp.className = 'c-relay__p'; sp.textContent = t; return sp; });
      rlTitle.replaceChildren(parts[0], ' ', parts[1]);
      rlBase = { parts, texts: parts.map((p) => p.textContent) };
      rl = makeRl();
    }
  }

  let maskOn = false;   // 모바일 줄 마스크: 지금 제목이 올라와 있는가(히스테리시스 상태)
  let leadOn = false, chipOn = false, pinDy = 0;   // 폰 풀백: 리드 줄 마스크 · 장소 칩 · 제목 고정 이동량(px, 측정 때 빼서 자연 위치를 얻는다)

  // 갈라진 제목 인라인 상태를 비운다(모바일 경로로 바뀔 때 · 연출 끝). 덩어리 글자는 원문으로 즉시(굴리던 중이면 마무리)
  function clearRelay() {
    if (!rl) return;
    rl.parts.forEach((p, i) => { p.style.transform = ''; p.style.willChange = ''; p.classList.remove('is-halo'); rollText(p, rl.texts[i]); });
    Object.assign(rl, { shown: [false, false], tf: ['', ''], will: false, tone: ['', ''], hd: '' });
    head.style.removeProperty('--rl-dy');
    head.style.position = ''; head.style.zIndex = '';
  }

  // 폰 풀백 인라인 상태 비우기(경로 전환·연출 끝)
  function clearPull() {
    if (panImg) { panImg.style.transform = ''; panImg.style.willChange = ''; }
    if (panWin) { panWin.style.transform = ''; panWin.style.willChange = ''; panWin.style.borderRadius = ''; }
    if (panBox) panBox.style.borderRadius = '';
    if (head && (pinDy || head.style.transform)) { head.style.transform = ''; head.style.position = ''; head.style.zIndex = ''; }
    pinDy = 0; leadOn = false; chipOn = false;
    frame.classList.remove('is-chip');
    if (chip) chip.style.transform = '';
    section.classList.remove('is-lead-wait', 'is-ctl-wait');
    last.pan = last.pin = last.chipTf = last.win = last.rad = null;
  }

  // ---------- 화면 고정(스크롤 타임라인) ----------
  // yS ~ yS + pinLen 동안 스크롤한 만큼 translate로 따라 내려 화면에 붙든다. 문서 좌표가 바뀔 때만 다시 건다
  const pinAt = (y) => (pins.length ? clamp(y - m.yS, 0, m.pinLen) : 0);
  function unpin() {
    pins.forEach((a) => a.cancel());
    pins = []; pinKey = ''; pinH = 0;
  }
  function setPins() {
    const els = !NATIVE_PIN || (m.compact && !m.pan) ? [] : [frame, ...(m.pan ? [head] : m.relay ? rl.parts : [])];
    const a = m.yS.toFixed(1), b = (m.yS + m.pinLen).toFixed(1);
    const key = els.length ? `${a}|${b}|${els.length}|${m.pan}` : '';
    if (key === pinKey) return;
    unpin();
    pins = els.map((el) => el.animate({ translate: ['0px 0px', `0px ${m.pinLen.toFixed(1)}px`] },
      { fill: 'both', timeline: new ScrollTimeline({ source: root }), rangeStart: `${a}px`, rangeEnd: `${b}px` }));
    pinKey = key;
    Object.keys(last).forEach((k) => { last[k] = null; });   // 고정 몫이 바뀌었으니 transform을 다시 쓴다
    if (rl) rl.tf = [null, null];
  }

  // ---------- 측정(onMeasure에서만) ----------
  function layout() {
    if (consumed) return;
    try {
      // 읽기 먼저(애니메이션 타이밍·레이아웃), 쓰기(--dx 등)는 뒤에 몰아서 강제 레이아웃을 한 번으로
      const anim = track.getAnimations().find((a) => a.animationName === 'c-reel-loop');
      const loopMs = anim ? anim.effect.getComputedTiming().duration : 0;
      const cw = root.clientWidth, vh = scroll?.viewportHeight || innerHeight, sy = window.scrollY;
      const px = Math.max(1, innerWidth / 1920);   // css --px: max(1px, 100vw / 1920)
      const sr = scene.getBoundingClientRect();     // 씬은 변형이 없다(변형은 프레임에만)
      const st = stage.getBoundingClientRect();
      const hr = head ? head.getBoundingClientRect() : null;   // 헤더 자체는 변형하지 않는다(움직이는 건 제목 덩어리뿐)
      const tw = slides[0].offsetWidth, th = slides[0].offsetHeight;
      if (!sr.width || !sr.height || !tw || !th) return;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const padTop = parseFloat(getComputedStyle(stage).paddingTop) || 0;
      const pitch = tw + gap, half = slides.length / 2, loop = half * pitch;
      const lefts = slides.map((s) => s.offsetLeft);   // 변형 무관 레이아웃 위치

      // 도킹 칸: 원본 1번 카드가 가운데 오도록 트랙을 밀면 왼쪽이 빈다(폭이 좁은 모바일 제외) -> 루프 한 바퀴 뒤 복제본을 쓴다.
      // 같은 모양이 반복되는 루프라 위상만 다를 뿐 이음새가 없고, 왼쪽도 앞 카드들로 채워진다.
      const center = (cw - tw) / 2;
      let k = 1, x = center - lefts[1];
      if (x > 0 && slides.length > half + 1) { k = half + 1; x = center - lefts[k]; }
      // 같은 장소 카드로 도킹(사진이 다른 도시로 바뀌지 않게). 왼쪽이 비지 않는 첫 복제본 · 폰은 복제 묶음이 숨어 있어 원본 = reel.js 스와이프 시작 칸
      const same = slides.map((s, i) => (s.querySelector('[data-video*="' + DOCK_MEDIA + '"]') ? i : -1)).filter((i) => i >= 0);
      const pick = phoneMq.matches ? same[0] : same.find((i) => center - lefts[i] <= 0) ?? same[same.length - 1];
      if (pick !== undefined) { k = pick; x = center - lefts[k]; }
      const phase = clamp(-x / loop, 0, .9999);

      const compact = phoneMq.matches;
      const pan = phoneMq.matches && !!panImg && !!panWin && !!hr;   // 폰: 풀백 리빌 + 카드 착지(풀백 요소가 없으면 아래 크로스페이드)
      const W = sr.width, H = sr.height;
      const cx = sr.left + W / 2, cy = sr.top + sy + H / 2;
      const tileCx = st.left + st.width / 2, tileCy = st.top + sy + padTop + th / 2;
      const stageMid = st.top + sy + st.height / 2;
      const sEnd = tw / W;
      const cut = Math.max(0, H - th / sEnd);   // 프레임(1709:967)과 카드(16:9) 비율 차(스케일 전 px): 축소하며 위아래 반씩 잘라 착지 때 카드와 같은 높이
      const tileR = parseFloat(getComputedStyle(slides[0].firstElementChild || slides[0]).borderTopLeftRadius) || 0;   // 카드 모서리 반경(착지 때 맞춘다)

      // 시작: 씬 중앙이 화면 중앙이고, 리본이 윤곽을 다 그린(도킹) 뒤. 끝: 도킹 타일 중심이 화면 56% 높이.
      const tip = ribbon?.total && typeof ribbon.tipPoint === 'function' ? ribbon.tipPoint(ribbon.total) : null;
      const dockY = tip ? tip.y - TIP * vh + vh * .04 : -Infinity;
      let yS = Math.max(cy - vh * .5, dockY);
      let yE = Math.max(tileCy - vh * .56, yS + vh * .5);
      let pull = null;
      // 갈라진 제목(≥768): 머묾 상태의 큰 배율을 먼저 정하고, 위 덩어리가 고정 내비에 걸리면 머묾 자리(프레임)를 아래 빈 칸만큼 내린다.
      // 내려도 모자라면 배율을 줄인다(1배 자리는 style.css --fit-w가 확보). 넉넉한 화면은 그대로
      let bigS = 1;
      if (!phoneMq.matches && rl && hr) {
        const [a, b] = rl.parts.map((p) => ({ w: p.offsetWidth, h: p.offsetHeight }));
        const fs = parseFloat(getComputedStyle(rlTitle).fontSize) || 48;
        const big = clamp(cw * .075, RL.BIG[0] * px, RL.BIG[1] * px);
        const top = (nav ? nav.offsetTop + nav.offsetHeight : 0) + (RL.CLEAR + RL.GAP_T) * px;   // 위 덩어리 아래로 필요한 프레임 윗변 최소 y
        const foot = vh - (RL.FOOT + RL.GAP) * px;
        const T0 = cy - yS - H / 2;
        const want = Math.min(big / fs, (T0 - (RL.GAP_T + RL.NAV) * px) / a.h, (foot - T0 - H) / b.h, W / Math.max(a.w, b.w));
        bigS = Math.max(1, Math.min(want, (foot - H - top) / (a.h + b.h)));
        const shift = clamp(top + a.h * bigS - T0, 0, Math.max(0, foot - b.h * bigS - T0 - H));
        // 리본 끝이 늦게 도착해도 제목이 내비 아래에서 먼저 멈춘다.
        yS -= shift;
      }
      const headOff = pinDy + (pan && pins.length ? pinAt(sy) - pinH : 0);   // 지금 제목에 걸린 이동량(transform + 고정 translate)
      if (pan && hr) {
        // 폰 풀백: 제목 묶음(제목 윗변 ~ 보이는 창 아랫변, 높이 G + 창)을 화면 세로 가운데(GROUP_Y)에 둔다 — 창이 아래부터 줄어드는 만큼 묶음이 함께 내려와
        // 아래 절반이 비지 않는다. 끝 상태(yE) = 묶음(제목 + 카드)이 가운데인 자연 배치 · 머묾 시작(yS) = 프레임 윗변이 그 자리에 닿을 때(리본이 다 그려진 뒤)
        const headTop = hr.top + sy - headOff;
        const G = tileCy - th / 2 - headTop;                  // 제목 윗변 → 카드 윗변(문서 거리, 고정)
        // 가운데 정렬 기준 높이 = 화면, 단 다음 섹션(#fans 아랫변)이 화면 안으로 올라오면 그 윗변까지 → 사진과 다음 섹션 사이도 위아래 같은 여백
        const fansBottom = section.getBoundingClientRect().bottom + sy;
        const gTop = (h, yy) => Math.max(PIN_TOP * px, (Math.min(vh, fansBottom - yy) - (G + h)) * GROUP_Y);
        // 끝 상태: 묶음 윗변 g = 제목 화면 y → yE = headTop − g. 다음 섹션이 화면 안이면 g = GY(D − G − th + g) 꼴이라 닫힌 해로
        let gE = Math.max(PIN_TOP * px, (vh - G - th) * GROUP_Y);
        if (fansBottom - headTop + gE < vh) gE = Math.max(PIN_TOP * px, GROUP_Y * (fansBottom - headTop - G - th) / (1 - GROUP_Y));
        yE = headTop - gE;
        const g0 = Math.max(PIN_TOP * px, (vh - (G + H)) * GROUP_Y);
        yS = Math.max(cy - H / 2 - (g0 + G), dockY);
        if (yE - yS < vh * .4) yE = yS + vh * .4;             // 안전: 머묾이 너무 짧아지지 않게(배치상 보통 ≈ .8화면)
        const a = th / tw;                                     // 끝 창 비율 = 카드 비율
        const r1h = Math.min(1, a * 16 / 9), r1w = Math.min(1, 9 / 16 / a);
        // 제목이 오를 시점 tm: 위 섹션 내용(1위 폰, 리워드 윗변 − 12)이 제목 자리(PIN_TOP − 8) 위로 빠진 뒤(그 전엔 폰과 겹친다)
        const rw = scene.closest('.c-reward');
        const clearY = rw ? rw.getBoundingClientRect().top + sy - 12 * px - g0 + 8 * px : yS;
        pull = {
          G, g0, gTop,
          tm: clamp((clearY - yS) / Math.max(1, yE - yS), 0, .3),
          P0: cy - H / 2 - yS, FT: tileCy - th / 2 - yE,       // 머묾 시작 프레임 윗변 · 착지 카드 윗변(화면)
          R0: { ...PULL_R0, h: PULL_R0.w * (H / W) * 16 / 9 },
          R1: { x: (1 - r1w) / 2, y: (1 - r1h) * .4, w: r1w, h: r1h },
        };
      }

      // 덱: 가운데 칸으로 모이는 오프셋(화면에 보일 수 있는 범위만)
      const maxD = Math.min(slides.length, Math.ceil(cw / 2 / pitch) + 1);
      const items = [];
      let aMax = 1;
      slides.forEach((s, i) => {
        const d = i - k, a = Math.abs(d);
        if (a <= maxD) {
          const dx = lefts[k] - lefts[i];
          s.style.setProperty('--dx', `${dx}px`);
          s.style.setProperty('--ds', a === 0 ? '1' : a === 1 ? '.96' : '.92');
          s.style.setProperty('--z', String(10 - Math.min(a, 9)));
          if (a) { items.push({ el: s, d, dx }); aMax = Math.max(aMax, a); }
        } else {
          s.style.removeProperty('--dx'); s.style.removeProperty('--ds'); s.style.removeProperty('--z');
        }
      });
      if (dockSlide && dockSlide !== slides[k]) {
        dockSlide.classList.remove('is-dock');
        dockSlide.style.opacity = ''; dockSlide.style.translate = ''; dockSlide.style.transition = '';
        last.tile = last.tileTf = last.swap = null;
      }
      dockSlide = slides[k];
      dockSlide.classList.add('is-dock');

      // 제목 방식: 데스크톱·마우스 = 갈라진 제목(relay) · 모바일·터치 = 줄 마스크(mask). 회전·창 크기로 경로가 바뀌면 여기서 다시 고른다
      const relay = !!rl && !compact;
      if (rl && !relay && m?.relay) clearRelay();
      if (relay) maskOn = false;
      m = { touch: touchMq.matches, headTop: pull ? hr.top + sy - headOff : 0, pinLen: pan ? yE - yS : Math.max(1, yE - yS) * T_MOVE, cw, vh, px, W, H, cut, cx, cy, tileCx, tileCy, tw, th, tileR, stageMid, sEnd, yS, yE, R: Math.max(1, yE - yS), compact, relay, k, phase, items, aMax, pan, pull, hold: pan ? T_LAND : T_HOLD };
      last.wait = null;   // 좌표가 바뀌었으니 대기 판정 다시
      if (relay && hr) {
        // 덩어리의 원래 자리(문서 좌표, transform 무관한 offset*) · 큰 배율 S(위에서 머묾 상태 프레임 위·아래 빈 칸과 내비에 맞춰 정했다)
        const hx = hr.left, hy0 = hr.top + sy;
        rl.nat = rl.parts.map((p) => ({ x: hx + p.offsetLeft, y: hy0 + p.offsetTop, w: p.offsetWidth, h: p.offsetHeight }));
        rl.S = bigS;
      }

      // 마퀴 시작 위상(아직 안 돌고 있을 때만). 일시정지 중에도 currentTime 설정은 유지된다.
      if (anim && loopMs) anim.currentTime = phase * loopMs;

      if (!inited) {
        inited = true;
        section.classList.add('is-deck', 'is-dock-wait');
        carousel.classList.add('is-intro');
        frame.classList.add('is-dock-live');   // 연출 동안 그림자 filter 전환(0.5s blur 애니메이션) 끔
      }
      frame.classList.toggle('is-pull', pan);   // style.css ≤767: 장소 칩을 쓰는 경로
      section.classList.toggle('is-pull', pan);  // css/dock.css: 리드·컨트롤 2단 대기
      if (!pan) clearPull();
      if (rl) {
        // css/dock.css — is-relay: 대기 중에도 제목(덩어리)은 보이고 아이브로우·리드·컨트롤만 숨는다 / is-mask: 제목도 줄 마스크 아래에 숨어 있다
        section.classList.toggle('is-relay', relay);
        section.classList.toggle('is-mask', !relay);
        if (relay) { head.style.position = 'relative'; head.style.zIndex = '5'; }   // 덩어리 위치 기준 · 끌어올린 제목이 전광판(.c-flow) 위에
      }
      setPins();
    } catch {
      finish();
    }
  }

  // ---------- 상태 정리(최종/정적 상태) ----------
  function finish() {
    consumed = true;
    token++;
    clearTimeout(fanTimer); fanTimer = 0; n0Top = null;
    anims.forEach((a) => a.cancel());
    anims = [];
    unpin();
    section.classList.remove('is-warm');
    frame.style.transform = ''; frame.style.opacity = ''; frame.style.willChange = ''; frame.style.clipPath = ''; frame.style.transition = '';
    clearPull();   // 소비 뒤 제자리 = 클로즈업(CSS 기본) · 제목 자연 위치
    frame.classList.remove('is-pull'); section.classList.remove('is-pull');
    if (head) { head.style.position = ''; head.style.zIndex = ''; }
    if (rl) {
      clearRelay();
      section.classList.remove('is-relay', 'is-mask');
      rl = null;
    }
    maskOn = false;
    // 그림자 복귀는 즉시: is-zooming을 먼저 떼고(전환 없음 상태에서 filter 복귀) 스타일이 반영된 다음 프레임에 전환 차단을 푼다
    frame.classList.remove('is-zooming');
    requestAnimationFrame(() => requestAnimationFrame(() => frame.classList.remove('is-dock-live')));
    section.classList.remove('is-deck', 'is-dock-wait', 'is-fanning');
    carousel.classList.remove('is-intro');
    slides.forEach((s) => {
      s.classList.remove('is-dock');
      s.style.removeProperty('--dx'); s.style.removeProperty('--ds'); s.style.removeProperty('--z');
    });
    if (dockSlide) { dockSlide.style.opacity = ''; dockSlide.style.translate = ''; dockSlide.style.transition = ''; }
    reveal();
  }

  // ---------- ① 프레임·도킹 타일 ----------
  // y = 실제 scrollY(화면 고정 항) · t = 모양 진행(데스크톱은 y를 짧게 뒤따른다)
  function apply(t, y) {
    let tf = '', op = '', tile = '0', tileTf = '', clip = '', wait = t < 1, swap = false;
    let Fx = m.cx, Fy = m.cy - y, Fs = 1, Fo = 1, Fc = 0;   // 프레임 화면 중심·배율·불투명도·위아래 잘림(스케일 전 px) — 제목 덩어리가 따라간다
    pinH = pinAt(y);   // translate(스크롤 타임라인)가 이미 맡은 몫 → JS transform에서 뺀다
    if (m.pan) {
      // 폰 풀백(머묾 전 t 0 = 클로즈업 그대로, 프레임은 문서와 함께). 창 = 아랫변만 올라오고(clip) 묶음 가운데 정렬로 함께 내려옴, 사진은 R0 → R1
      const P = m.pull, k = easePull(clamp((t - P.tm) / (T_PULL - P.tm)));
      const rx = lerp(P.R0.x, P.R1.x, k), ry = lerp(P.R0.y, P.R1.y, k), rw = lerp(P.R0.w, P.R1.w, k), rh = lerp(P.R0.h, P.R1.h, k);
      const wh = m.W * (rh * 9) / (rw * 16);                     // 창 높이(스케일 전 px) — 비율이 R과 같다
      // 사진: 기본 상자(폭 W / R0.w, 16:9) 기준 배율 kk ≤ 1 → 클로즈업이 원래 크기라 축소만(합성 텍스처 확대 흐림 없음)
      const e = Math.max(0, m.H - wh), Wb = m.W / PULL_R0.w, kk = PULL_R0.w / rw;
      const wt = e > .01 ? `translate3d(0,${(-e).toFixed(2)}px,0)` : '';
      if (wt !== last.win) { panWin.style.transform = wt; last.win = wt; }
      const it = `translate3d(${(-rx * Wb * kk).toFixed(2)}px,${(-ry * Wb * 9 / 16 * kk + e).toFixed(2)}px,0) scale(${kk.toFixed(5)})`;
      if (it !== last.pan) { panImg.style.transform = it; last.pan = it; }
      const L = easeLand(clamp((t - T_LAND) / (T_MOVE - T_LAND)));
      const s = lerp(1, m.sEnd, L);
      // 모서리: 프레임이 s배로 줄어도 화면 반경 = 카드 반경(스케일 전 값 tileR / s). 착지 구간에서만 바뀌고 .5px 단위로만 쓴다
      const rad = t > 0 ? Math.round(m.tileR / s * 2) / 2 : null;
      if (rad !== last.rad) { const v = rad === null ? '' : `${rad}px`; panBox.style.borderRadius = v; panWin.style.borderRadius = v; last.rad = rad; }
      // 창 윗변(화면) = 묶음 윗변 + G. 묶음은 지금 보이는 창 높이(wh × s)로 가운데 정렬 · 리본 대기로 머묾이 늦게 시작했으면(P0 ≠ g0 + G) 풀백 동안 그 차이를 걷는다
      // 착지 구간(w)에서 카드 윗변으로 옮겨 붙는다 → 교체 순간 사진과 카드가 같은 자리(어긋난 이중 노출 없음), 그 뒤로는 카드와 함께 올라간다
      const w = clamp((t - T_LAND) / (T_MOVE - T_LAND)) ** 2;
      const Yw = lerp(P.gTop(wh * s, Math.min(y, m.yE)) + P.G + (P.P0 - P.g0 - P.G) * (1 - k), m.tileCy - m.th / 2 - y, w);
      if (t > 0) {
        const tx = L * (m.tileCx - m.cx);
        const ty = Yw - (m.cy - y) + s * m.H / 2 - pinH;
        tf = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) scale(${s.toFixed(5)})`;
        swap = last.swap ? t >= SWAP_OFF : t >= SWAP_ON;
        op = swap ? '0' : '';
        tile = swap ? '1' : '0';
      }
      // 장소 칩: 창 아랫변을 따라간다(프레임 안 · 스케일 전 px). 풀백이 거의 끝나면 시간 페이드로 켜지고 카드 교체 때 꺼진다
      if (chip) {
        const ct = `translate3d(-50%,${(-(m.H - wh)).toFixed(2)}px,0)`;
        if (ct !== last.chipTf) { chip.style.transform = ct; last.chipTf = ct; }
        const on = !swap && (chipOn ? k >= CHIP_OFF : k >= CHIP_ON);
        if (on !== chipOn) { chipOn = on; frame.classList.toggle('is-chip', on); }
      }
      // 제목 = 창 윗변 − G(묶음). 머묾 전엔 프레임과 같은 간격으로 문서와 함께 · 끝(yE)에서 0 = 자연 위치
      const dy = t <= 0 ? (m.cy - m.H / 2) - P.G - m.headTop : t >= 1 ? 0 : (Yw - P.G) - (m.headTop - y);
      const pk = `${(dy - pinH).toFixed(2)}|${+!!dy}`;
      if (pk !== last.pin) {
        head.style.transform = dy - pinH ? `translate3d(0,${(dy - pinH).toFixed(2)}px,0)` : '';
        if (!pinDy !== !dy) { head.style.position = dy ? 'relative' : ''; head.style.zIndex = dy ? '5' : ''; }   // 걷혀 가는 리본 위
        last.pin = pk;
      }
      pinDy = dy;
    } else if (t > 0) {
      if (m.compact && !m.pan) {
        // 폰 예비(풀백 요소 없음): 축소 없이 opacity + 소량 translateY 크로스페이드. 전광판이 다 사라지기 전에 타일이 나타나 빈 화면이 없게 겹친다
        const u = easeInOut(clamp((t - .2) / .7));
        const f = clamp((t - .15) / .6);
        const lift = u * Math.min(24 * m.px, m.cw * .05);
        tf = `translate3d(0,${(-lift).toFixed(2)}px,0)`;
        Fy -= lift; Fo = 1 - u;
        op = u > 0 ? Fo.toFixed(3) : '';
        tile = f.toFixed(3);
        tileTf = `0 ${((1 - f) * 16 * m.px).toFixed(2)}px`;
      } else {
        // 데스크톱: T_HOLD까지 화면 가운데 고정 → 크기는 먼저 줄고(easeLand) 자리 이동은 뒤에 몰아(p²) 카드 칸으로 내려앉는다
        // (아직 아래에 있는 칸을 향해 프레임이 먼저 떨어져 위가 비지 않게 = '그 자리에서 카드가 됨')
        const p = clamp((t - m.hold) / (T_MOVE - m.hold));
        const u = easeLand(p), s = lerp(1, m.sEnd, u), w = p * p;
        // 줄어드는 동안 모서리를 카드 반경으로, 위아래는 비율 차의 반씩 잘라(스케일 전 좌표라 반경은 /s). 착지 순간 카드와 같은 크기·모양 → 윤곽은 그대로, 안쪽 그림만 바뀐다
        Fc = u * m.cut / 2;
        if (u > 0) clip = `inset(${Fc.toFixed(2)}px 0 round ${(u * m.tileR / s).toFixed(2)}px)`;
        const tx = w * (m.tileCx - m.cx);
        const ty = lerp(clamp(y - m.yS, 0, m.pinLen), m.tileCy - m.cy, w);
        tf = `translate3d(${tx.toFixed(2)}px,${(ty - pinH).toFixed(2)}px,0) scale(${s.toFixed(5)})`;
        Fx = m.cx + tx; Fy = m.cy + ty - y; Fs = s;
        // 교체: 착지한 뒤 문턱을 넘으면 .25s 시간 크로스페이드 — 카드가 먼저 깔리고(0s) 프레임은 뒤따라 걷힌다(.06s 늦게)
        swap = last.swap ? t >= SWAP_OFF : t >= SWAP_ON;
        op = swap ? '0' : '';
        tile = swap ? '1' : '0';
      }
    }
    if (m.relay && rl.nat) wait = relayApply(t, y, Fx, Fy, Fs, Fc);
    else if (rl) {
      // 모바일 줄 마스크: 사진이 거의 걷히고 카드가 깔린 뒤 오른다 · 되감으면 숨는다
      if (m.pan) {
        // 폰 풀백: 제목은 머묾 시작에 먼저(고정 자리에서 줄 마스크) → 리드는 풀백 뒤 → 컨트롤은 카드 교체 뒤
        const tr = (y - m.yS) / m.R;
        maskOn = maskOn ? tr >= m.pull.tm - .06 : tr >= m.pull.tm;
        leadOn = leadOn ? t >= LEAD_OFF : t >= LEAD_ON;
        section.classList.toggle('is-lead-wait', !leadOn);
        section.classList.toggle('is-ctl-wait', !swap);
      } else maskOn = maskOn ? t >= MASK_OFF : t >= MASK_ON;
      wait = !maskOn;
    }
    const zoom = last.zoom ? t > 0 : t > .01;   // 히스테리시스: 켜는 문턱 .01 · 끄는 문턱 0 (모바일 CTA가 문턱에서 들락날락하지 않게)
    const will = t < 1 && y > m.yS - m.vh * .3;
    if (tf !== last.tf) { frame.style.transform = tf; last.tf = tf; }
    if (op !== last.op) { frame.style.opacity = op; last.op = op; }
    if (clip !== last.clip) { frame.style.clipPath = clip; last.clip = clip; }
    if (zoom !== last.zoom) { frame.classList.toggle('is-zooming', zoom); last.zoom = zoom; }
    if (will !== last.will) {
      frame.style.willChange = will ? 'transform, opacity' : '';
      // 폰 풀백 레이어: 클로즈업(배율 1)에서 레이어가 잡히도록 머묾 전부터 · 끝나면 풀어 최종 크기로 다시 선명하게 래스터
      if (m.pan) { panWin.style.willChange = will ? 'transform' : ''; panImg.style.willChange = will ? 'transform' : ''; }
      last.will = will;
    }
    if (swap !== last.swap) {
      // 교체 방식일 때만 시간 전환을 건다(폰 예비 크로스페이드는 스크롤 직결 그대로)
      const z = !m.compact || m.pan;
      const ms = swap ? SWAP_MS : SWAP_BACK_MS;
      if (m.pan) {
        // 폰: 카드는 즉시 깔고(밑) 프레임만 160ms 걷는다 / 되감기: 프레임이 120ms에 다 덮은 뒤 카드를 뺀다
        frame.style.transition = `opacity ${swap ? PAN_SWAP_MS : PAN_BACK_MS}ms var(--ease-flow)`;
        dockSlide.style.transition = swap ? 'none' : `opacity 0s linear ${PAN_BACK_MS}ms`;
      } else {
        frame.style.transition = z ? `opacity ${ms}ms var(--ease-flow) ${swap ? 60 : 0}ms` : '';
        dockSlide.style.transition = z ? `opacity ${ms}ms var(--ease-flow) ${swap ? 0 : 40}ms` : '';
      }
      last.swap = swap;
    }
    if (tile !== last.tile) { dockSlide.style.opacity = tile; last.tile = tile; }
    if (tileTf !== last.tileTf) { dockSlide.style.translate = tileTf; last.tileTf = tileTf; }
    if (wait !== last.wait) { section.classList.toggle('is-dock-wait', wait); last.wait = wait; }
  }

  // 제목 두 덩어리(데스크톱·마우스 경로 전용). 모든 값은 (t, y, 프레임 화면 기하, 리빌 상태)의 순수 함수 → 되감으면 같은 길로 돌아온다.
  //  ① 리빌 전: 두 덩어리가 접점 선(리본이 닿는 프레임 윗부분) 위·아래에 가운데 정렬로 쌓여 있다(프레임과 함께 문서로 올라온다)
  //  ② 사진이 그 선에서 위아래로 열리면 덩어리 1은 열린 윗변을, 덩어리 2는 아랫변을 따라 갈라지고 좌·우 끝으로 벌어진다
  //  ③ 하강(T_HOLD~T_MOVE): 배율 S → 1, 원래 제목 자리로 모여 한 줄이 된다. 덩어리 2는 줄어드는 프레임 오른쪽으로 비켜 올라간다
  // 반환: 아이브로우·리드·컨트롤 대기 여부(.is-dock-wait)
  function relayApply(t, y, Fx, Fy, Fs, Fc) {
    const n = rl.nat, rs = revealState, px = m.px;
    const rv = rs.on ? rs.rv : 0, oy = rs.on ? rs.oy : .1;
    const L = Fx - Fs * m.W / 2, R = Fx + Fs * m.W / 2, top = Fy - Fs * (m.H / 2 - Fc), bot = Fy + Fs * (m.H / 2 - Fc);
    const T = top + Fs * m.H * oy * (1 - rv), B = bot - Fs * m.H * (1 - oy) * (1 - rv);   // 보이는 사진의 윗변·아랫변(열리기 전엔 둘 다 접점 선)
    const topEnd = m.tileCy - m.th / 2 - y;   // 착지(p=1) 때 보이는 프레임 윗변 = 카드 윗변(화면) — 모이는 목표를 이 차이만큼 띄워 두면 착지에서 정확히 0
    const p = clamp((t - T_HOLD) / (T_MOVE - T_HOLD));
    const ky = easeInOut3(clamp((p - .04) / .78));   // 세로가 먼저 모이고
    const kx = easeInOut3(clamp((p - .14) / .86));   // 가로는 끝에 맞춰 붙는다
    const S = lerp(rl.S, 1, Math.max(easeLand(p), ky));   // 가로로 붙기 전에 원래 크기 → 두 덩어리가 겹치지 않고 띄어쓰기 자리에 맞물린다
    const spread = easeOut(rv);
    const gp = RL.GAP * px;
    const vis = [], tones = [];
    let x1 = 0, y1 = 0, dy1 = 0;   // 덩어리 1의 현재 자리(덩어리 2가 붙을 기준)
    for (let i = 0; i < 2; i++) {
      const w = n[i].w * S, h = n[i].h * S;
      const cs = clamp(Fx, w / 2 + RL.SIDE * px, m.cw - w / 2 - RL.SIDE * px);   // 쌓인 상태는 프레임(= 분할선) 가운데 → 펼침 이동도 좌우 대칭
      const fx = lerp(cs - w / 2, i ? R - w : L, spread);
      const fy = i ? B + gp : T - RL.GAP_T * px - h;
      const nx = n[i].x, ny = n[i].y - y;
      let x, yy;
      if (!i) {
        // 덩어리 1: '줄어드는 프레임 기준' 원래 자리(카드 대비 상대 위치)로 → 프레임 위로만 내려앉고 사진 위를 지나지 않는다. 착지(p=1)에선 원래 자리와 정확히 같다
        x = lerp(fx, nx + (Fx - m.tileCx), kx); yy = lerp(fy, ny + (top - topEnd), ky);
        x1 = x; y1 = yy; dy1 = yy - ny;
      } else {
        // 덩어리 2: 목표는 '지금 덩어리 1 바로 옆 줄 자리'(원래 간격 × 현재 배율) → 배율이 남아 있어도 띄어쓰기가 유지된다.
        //  길: 프레임 오른쪽 바깥(R + DODGE)으로 비스듬히 나가며 올라가고(ky2) → 프레임 윗변을 넘은 뒤 왼쪽으로 미끄러져 덩어리 1 옆에 붙는다(kx2).
        const ky2 = easeInOut3(clamp((p - .02) / .66)), kx2 = easeInOut3(clamp((p - .5) / .5));
        const lx = x1 + (nx - n[0].x) * S, ly = y1 + (ny - (n[0].y - y)) * S;
        const side = Math.min(R + RL.DODGE * px, m.cw - RL.SIDE * px - w);   // 좁은 화면(마우스 768 등): 화면 밖으로 나가지 않게 오른쪽 여백에서 멈춘다(그땐 프레임 가장자리에 걸칠 수 있다 → 후광)
        yy = lerp(fy, ly, ky2);
        x = lerp(lerp(fx, Math.max(fx, side), easeOut(clamp(ky2 / .45))), lx, kx2);
        const ov = clamp((Math.min(bot + gp, yy + h) - Math.max(top - gp, yy)) / h);   // 프레임 높이(± 간격)와 겹치는 비율: 겹치는 동안은 바깥에 머문다
        if (p > 0 && ov > 0 && kx2 < 1) x = lerp(x, Math.max(x, side), ov);   // 모일 때만(머묾 전엔 아랫변 오른끝에 그대로)
      }
      const dx = x - nx, dy = yy - ny - pinH;
      const tf = Math.abs(dx) < .05 && Math.abs(dy) < .05 && S < 1.0002 ? '' : `translate3d(${dx.toFixed(2)}px,${dy.toFixed(2)}px,0) scale(${S.toFixed(5)})`;
      if (tf !== rl.tf[i]) { rl.parts[i].style.transform = tf; rl.tf[i] = tf; }
      vis.push(yy);
      // 덩어리가 사진에 걸치는 건 좁은 화면에서 오른쪽 여백에 멈췄을 때뿐 → 그 동안만 크림 후광
      tones.push(yy + h > T && yy < B && x + w > L && x < R ? 'halo' : '');
    }
    const will = t < 1 && y > m.yS - m.vh * 2.5;
    if (will !== rl.will) { rl.parts.forEach((el) => { el.style.willChange = will ? 'transform' : ''; }); rl.will = will; }
    tones.forEach((tone, i) => {
      if (tone === rl.tone[i]) return;
      rl.parts[i].classList.toggle('is-halo', tone === 'halo');
      rl.tone[i] = tone;
    });
    // 아이브로우·리드는 제목과 한 덩어리로 내려온다(--rl-dy, css/dock.css) — 착지 전에 제목과 겹치지 않게. 착지에서 0
    const hd = dy1.toFixed(2);
    if (hd !== rl.hd) { head.style.setProperty('--rl-dy', `${hd}px`); rl.hd = hd; }
    // 굴러 들어오기(덩어리마다 1회): 그 덩어리 윗변이 화면 아래 8%선 위로 들어오는 순간(아래 덩어리는 펼칠 때 화면 밖으로 나갔다가 다시 들어오면 다시).
    // 화면 아래로 완전히 빠지면(되감기 포함) 원문으로 되돌려 둔다 — 문턱 사이(92~100%)는 그대로(들락날락 없음)
    rl.parts.forEach((el, i) => {
      if (vis[i] < m.vh * .92 && !rl.shown[i]) { rl.shown[i] = true; rollText(el, rl.texts[i], { from: '', duration: 420, stagger: 34, maxTotal: 720 }); }
      else if (vis[i] > m.vh && rl.shown[i]) { rl.shown[i] = false; rollText(el, rl.texts[i]); }
    });
    return p < .8;
  }

  // ---------- ② 덱 -> 부채 ----------
  // 펼침 동안 스테이지·캐러셀은 세로 overflow를 연다(.is-fanning, css/dock.css) → 기울어 올라간 모서리가 잘리지 않는다
  function fan() {
    if (carousel.querySelector('video')) { finish(); return; }   // 재생 중 영상이 있으면 연출 건너뜀
    fanned = true; fanDone = false;
    const mine = ++token;
    const narrow = m.compact;
    const rotMax = narrow ? 3 : 4;   // 바깥 카드 최대 기울기(가운데에서 멀수록 비례)
    section.classList.add('is-fanning');
    section.classList.remove('is-deck');          // 아래 애니메이션이 fill: backwards로 첫 프레임(덱)을 잡고 있다
    anims = m.items.map(({ el, d, dx }) => {
      const a = Math.abs(d);
      const rot = Math.sign(d) * rotMax * a / m.aMax;
      const arc = Math.min(narrow ? 4 * m.px : m.cw * .024, a * a * m.cw * .004);   // (|d|²) × 0.4vw 만큼 위로
      const ds = a === 1 ? .96 : .92;
      return el.animate([
        { translate: `${dx}px 0px`, rotate: '0deg', scale: ds, opacity: 1, offset: 0, easing: EASE.flow },
        { translate: `${(dx * .3).toFixed(1)}px ${(-arc).toFixed(1)}px`, rotate: `${rot.toFixed(2)}deg`, scale: 1.02, opacity: 1, offset: FAN_BACK, easing: EASE.jelly },
        { translate: '0px 0px', rotate: '0deg', scale: 1, opacity: 1, offset: 1 },
      ], { duration: FAN_MS, delay: a * FAN_STAGGER, fill: 'backwards' });
    });
    Promise.allSettled(anims.map((a) => a.finished)).then(() => {
      if (mine !== token || !fanned || consumed) return;
      fanDone = true;
      section.classList.remove('is-fanning');   // 캡션 페이드인
      settle();
    });
  }

  // 펼침이 끝나면서 도킹이 완료된(t>=1) 상태: 마퀴를 풀고 연출을 소비한다.
  // 소비하면 프레임 transform이 풀려 원래 자리로 돌아간다 → 그 자리가 아직 화면 위 가장자리에 걸쳐 있으면
  // 빌보드가 툭 나타나므로, 씬이 화면에서 벗어날 때(또는 되감아 절반 이상 다시 보일 때 페이드로) 복구한다.
  function settle() {
    if (consumed || !fanned || !fanDone || lastT < 1) return;
    finish();
    hideUntilAway();
  }
  let awayIo = null;
  function hideUntilAway() {
    if (typeof IntersectionObserver !== 'function') return;
    frame.style.opacity = '0';
    const io = awayIo = new IntersectionObserver(([e]) => {
      if (!e) return;
      if (!e.isIntersecting) { frame.style.opacity = ''; io.disconnect(); }
      else if (e.intersectionRatio >= .5) {
        frame.style.transition = 'opacity .4s ease-out';
        frame.style.opacity = '';
        frame.addEventListener('transitionend', () => { frame.style.transition = ''; }, { once: true });
        io.disconnect();
      }
    }, { threshold: [0, .5] });
    io.observe(scene);
  }

  // 되감기 재무장: 연출을 소비(펼침 끝)한 뒤 위로 충분히 되감으면 처음 상태로 다시 걸어 둔다 → 다시 내려오면 갈라진 제목·도킹·펼침이 같은 길로 한 번 더.
  // 바꿔치기가 보이지 않는 자리에서만: 머묾 전(t ≤ 0)·사진이 아직 안 열렸고(rv 0), 원래 제목과 쌓일 덩어리 자리가 둘 다 화면 아래 밖일 때.
  // 재생 중 영상·카드 안 포커스가 있으면 하지 않는다(사용자가 카드를 만지는 중)
  function canRearm(t, y) {
    if (!rlBase || !m || t > 0 || (revealState.on && revealState.rv > 0)) return false;
    if (carousel.querySelector('video') || carousel.contains(document.activeElement)) return false;
    // perf: 제목 자리는 소비 뒤 처음 필요할 때 한 번만 읽는다(매 프레임 rect 읽기 = 리본·폰 쓰기 뒤 강제 레이아웃). 소비 뒤엔 변형이 없어 문서 y가 고정
    if (!n0Top) { const r = rlBase.parts[0].getBoundingClientRect(); n0Top = { top: r.top + window.scrollY, h: r.height }; }
    if (n0Top.top - y < m.vh) return false;   // 원래 제목이 아직 화면 안
    const oy = revealState.on ? revealState.oy : .1;
    return (m.cy - y) - m.H / 2 + m.H * oy - n0Top.h * 3 > m.vh;   // 쌓인 덩어리 1(배율 포함 여유)도 화면 아래 밖
  }
  function rearm() {
    awayIo?.disconnect(); awayIo = null;
    frame.style.opacity = ''; frame.style.transition = '';
    consumed = false; primed = true; inited = false; fanned = false; fanDone = false; lastT = 0; shapeT = null; warm = false; token++; n0Top = null;
    Object.keys(last).forEach((k) => { last[k] = null; });
    rl = makeRl();
    layout();
    // 폰(스와이프 칸): 사용자가 넘겨 둔 칸을 도킹 칸으로 되돌린다 — 화면 밖이라 보이지 않는다
    if (phoneMq.matches && dockSlide) stage.scrollLeft += (dockSlide.getBoundingClientRect().left + dockSlide.offsetWidth / 2) - (stage.getBoundingClientRect().left + stage.clientWidth / 2);
  }

  // 펼침 도중/직후 되감김(소비 전): 덱으로 즉시 되돌려 역방향도 같은 장면이 된다
  function unfan() {
    fanned = false; fanDone = false;
    token++;
    anims.forEach((a) => a.cancel());
    anims = [];
    section.classList.add('is-deck');
    section.classList.remove('is-fanning');
  }

  // 리본 끝 걷어 들이기: 머묾 동안 전광판은 화면에 고정인데 리본(문서)은 올라가서, 전광판 밑에 숨어 있던 끝(round cap)이
  // 전광판이 떠날 때 '띡 끊긴 선'으로 드러난다. 끝을 이동 구간 동안 길이로 되감아 화면 위 밖(-0.6 x 굵기)까지 걷어 들인다.
  // y·t만의 순수 함수(되감으면 그대로 되돌아온다). 새 레이어·장식 없음 — ribbon.setCap(상한)만 쓰므로 타일 flush 경로 그대로.
  function trimRibbon(t, y, consumedNow) {
    if (!ribbon || typeof ribbon.setCap !== 'function') return;
    // 폰 풀백: 제목이 프레임 위에 서므로 리본 끝은 제목이 오르기 전(머묾 시작 ~ pull.tm)에 걷어 들인다(같은 setCap, 시점만)
    const a = m.pan ? 0 : m.compact ? .2 : m.hold, b = m.pan ? Math.max(.12, m.pull.tm) : m.compact ? .7 : T_MOVE;
    // 소비(펼침 끝) 뒤 되감기: 프레임이 제자리라 끝은 다시 가려진다 -> 도킹이 완전히 끝난 구간(t>=1)에서만 유지
    const q = consumedNow && t < 1 ? 0 : easeInOut(clamp((t - a) / (b - a)));
    if (q <= 0) { ribbon.setCap(Infinity, 0); return; }
    const top = Math.min(ribbon.total, ribbon.lengthAtY(y - ribbon.stroke * .6));
    // 둥근 끝이 보이지 않게 끝점 둘레를 알파로 녹인다(굵기 유지, 투명도만). 전광판에 가려진 초반엔 q가 작아 거의 0
    ribbon.setCap(lerp(ribbon.total, top, q), Math.min(1, q * 5));
  }

  function update(_p, info) {
    if (!m) return;
    try {
      // 실제 scrollY 기준(보간값 아님): 프레임이 문서와 함께 네이티브로 움직이므로 같은 값이어야 화면 고정이 밀리지 않는다
      const y = Number.isFinite(info.actualY) ? info.actualY : info.y;
      const t = clamp((y - m.yS) / m.R);
      if (consumed && canRearm(t, y)) rearm();
      if (consumed) { trimRibbon(t, y, true); return; }
      if (!primed) {
        primed = true;
        if (t >= 1) { trimRibbon(t, y, false); finish(); return; }   // 이미 지나간 위치로 복원/진입: 연출 없이 최종 상태
      }
      // 모양 진행: 마우스 경로만 y를 감쇠 추종(터치는 손가락에 직결). 첫 적용·점프는 바로, 0.001 안으로 오면 수렴
      let s = t;
      if (!m.compact && !m.touch && shapeT !== null && Math.abs(y - lastY) < m.vh) {
        s = lerp(shapeT, t, 1 - Math.exp(-(info.dt || 1 / 60) / SHAPE_TAU));
        // 끝(t 1)에 닿으면 빠르게 마저 따라붙는다: 늦으면 빠른 스크롤에서 스테이지를 지나쳐 부채 펼침이 빠진다. 스테이지가 곧 지나가면 바로 끝으로
        if (t >= 1) s = y > m.stageMid - m.vh * .15 ? 1 : Math.min(1, Math.max(s, shapeT + (info.dt || 1 / 60) * 2.5));
        if (Math.abs(t - s) < .001) s = t;
      }
      // 빠른 스크롤에서도 고정 구간을 지나기 전에 사진 축소가 따라붙도록 한다.
      if (m.relay) s = clamp(s, t - .055, t + .055);
      shapeT = s; lastY = y; lastT = s;
      // 덱 카드 미리 그리기(css/dock.css .is-warm): opacity 0인 카드는 래스터가 미뤄져 부채 첫 프레임이 끊긴다
      if (!warm && y > m.yS - m.vh) { warm = true; section.classList.add('is-warm'); }
      else if (warm && y < m.yS - m.vh * 2) { warm = false; section.classList.remove('is-warm'); }   // 멀리 되감으면 레이어를 푼다
      trimRibbon(t, y, false);   // 전광판 밑에서 걷히는 끝이라 감쇠가 필요 없다(매 프레임 다시 그리기 줄임)
      apply(s, y);
      reveal();   // 첫 적용이 끝난 뒤에 프레임을 보인다(연출 구간 새로고침 시 깜빡임 방지)
      if (s >= 1 && !fanned) {
        // 빠른 스크롤·점프로 스테이지 절반 이상이 이미 화면 위로 지나갔으면 펼침은 아무도 못 본다 → 최종 상태
        if (y > m.stageMid) { finish(); return; }
        if (m.pan) {
          // 폰: 스크롤이 FAN_IDLE_MS 멈춘 뒤 편다(스크롤마다 다시 잰다). 그 사이 되감으면(s < 1) 취소
          clearTimeout(fanTimer);
          fanTimer = setTimeout(() => {
            fanTimer = 0;
            if (consumed || fanned || lastT < 1 || !m) return;
            if (lastY > m.stageMid) { finish(); return; }
            fan();
          }, FAN_IDLE_MS);
        } else fan();
      } else if (fanned && !fanDone && y > m.stageMid + m.vh * .5) { finish(); return; }   // 펼치는 중 스테이지를 지나쳐 버림
      else if (fanned && s < T_MOVE) unfan();   // 프레임이 다시 타일 위를 완전히 덮는 지점까지 되감으면 덱으로
      if (fanTimer && s < 1) { clearTimeout(fanTimer); fanTimer = 0; }   // 폰 부채 대기 중 되감음
      settle();
      return !consumed && s !== t ? 'again' : undefined;
    } catch {
      finish();
    }
  }

  scroll.onMeasure(layout);
  if (consumed || !m) { finish(); return; }
  scroll.onSection(main, update);

  // 키보드 포커스가 카드로 들어오면(reel.js가 마퀴 위치를 옮긴다) 연출은 끝낸다
  carousel.addEventListener('focusin', () => finish());
  reduceMq.addEventListener('change', (e) => { if (e.matches) finish(); });
}
