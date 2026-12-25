// 후반부 전환 ① 리워드 블롭 -> #fans 줌아웃 도킹(스크럽)  ② 영상 카드 덱 -> 부채 펼침 -> 마퀴 이어짐
// - 진행원은 scroll.js 하나(onSection 콜백의 actualY = 실제 scrollY). 새 scroll 리스너·pin 없음. 문서 좌표는 onMeasure에서만 읽어 캐시한다.
// - ①은 원본 [data-reward-frame]에 개별 `transform`/`opacity`만 쓴다(리본이 측정하는 씬 박스·scale/translate 속성은 건드리지 않음).
//   블롭 -> 사각 타일 변환은 path morph 대신 마지막 구간의 크로스페이드(프레임 opacity 1->0, 도킹 타일 opacity 0->1).
// - ②는 도킹이 끝날 때 1회: 슬라이드의 개별 translate/rotate/scale/opacity를 WAAPI로(마퀴 트랙 transform과 분리).
// - 마퀴는 펼침이 끝날 때까지 paused(.is-intro). 시작 위상은 도킹 칸이 가운데 오도록 애니메이션 currentTime으로 맞춘다
//   (keyframes를 바꾸지 않아 루프 이음새가 생기지 않고, reel.js의 포커스 이동 계산도 그대로 유효).
// - 한 번 끝나면(마퀴 시작) 소비된다: 이후엔 리워드가 원래 자리에서 보통 스크롤. 새로고침 전 재생 없음.
// - reduced-motion·영상 재생 중·포커스 진입·오류: 연출 없이 최종(정적) 상태.
import { TIP } from './scroll.js';
import { EASE } from './ease.js';
import { AD_J, slatsFx } from './ad-slats.js';
import { rollText } from './micro.js';   // 헤드라인 롤링(?micro=0·reduced-motion이면 글자만 바뀐다)
import { AD_ALT, revealState, mountAltCompare } from './ad-alt.js';   // 12-24 비교 시안 ?adout=relay|iris|cols(확대 없음). AD_OUT은 'a'로 읽혀 A 축소·도킹을 그대로 쓴다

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
const easeInOut = bezier(.65, 0, .35, 1);   // 줌아웃 이동(old)
// 12-23 광고 퇴장 모션(팀 추천). ?adout=b(아이리스) · ?adout=old(이전 버전)로 비교. 배포 URL에서도 읽힌다(비교용 쿼리)
//  A(기본) 핀-축소 도킹: 꽉 찬 광고를 잡아 둔 채 '같은 장소(뉴욕 타임스퀘어)' 영상 카드로 줄여 안착. 착지는 길게 감속, 모서리는 카드 반경으로 둥글게
//  B 아이리스: 사진은 제자리에 둔 채 창(clip)만 카드 크기로 닫혀 같은 카드에 안착
//  C '점등 후 하강'(결정안 후보): 확대 없음(배율 ≤1). 0~15% 검은 오버레이(.c-reward__lamp) 0.08→0 점등 → 홀드 → 30~86% 하강·카드 반경 clip(A와 동일, 시작 배율만 1.0)
//     → 86% 지점을 넘으면 크로스페이드 대신 시간 기반 180ms 교체(역스크롤은 반대로). 모바일은 clip 없이 같은 하강 + 점등(카드 자리에 맞물린 뒤 교체)
//  D '마스크 리빌'(주력): 점등 없음. 배율 1 고정. 0~28% 프레임 clip을 사진 속 전광판 패널 모양(D_WIN)에서 전체로 열고(easeOut), 28~30% 홀드, 30~86% 하강. 모서리 반경은 D_R0(22px)에서 카드 반경까지 단조 증가(직각 구간 없음). 모바일은 점등 없이 정적 진입 + 하강/카드 수렴
const AD_OUT = (() => { const v = new URLSearchParams(location.search).get('adout'); return v === 'b' || v === 'c' || v === 'd' || v === 'e' || v === 'f' || v === 'g' || v === 'h' || v === 'i' || v === 'j' || v === 'k' || v === 'old' ? v : 'a'; })();
const FG = AD_OUT === 'f' || AD_OUT === 'g';   // F 「무연출」·G 「뒤로 지나가는 리본」: 홀드 없이 전광판이 리본과 함께 흘러 들어오다 곧바로 하강(리본 끝을 프레임 뒤에서 잘라 보이게 하던 핀 구간이 없다)
//  F: 리본은 처음부터 둥근 끝 그대로 위로 걷어 들인다(페더 0). G: ribbon.js가 경로를 전광판 뒤로 연장(오른쪽 화면 밖으로 빠짐)해서 걷지 않는다(데스크톱만, 모바일은 F와 같다)
const H_ = AD_OUT === 'h';   // H 「타이틀 선행」: 크림 배경에 큰 헤드라인이 먼저 서고 → 사진이 아래서 올라와 21:9 크롭으로 앵커 → 60%부터 샤악(축소·하강)해 NYC 카드에 챡. 헤드라인은 같이 내려오며 최종 크기로 수렴
const I_ = AD_OUT === 'i';   // I 「틴트 배경 + 인셋」: 전광판 구간만 짙은 남색 커튼(고정 레이어 opacity)이 깔리고 사진 가장자리가 남색에 녹는다. 타이틀은 사진 안쪽 위 흰색 → 하강하며 원래 자리·색으로 수렴. 배율 ≤1
// J 「조각 점등」: 배율 1 고정. 리본이 닿으면 세로 조각이 색으로 차오르고(js/ad-slats.js, 채움은 scroll.js) → t J_ON0~J_ON1에 하나씩 비켜나며 사진이 켜진다 → 홀드 → E와 같은 하강
//  J_ON0이 음수 = 화면에 고정되기 조금 전부터 켜지기 시작(색만 꽉 찬 채 머무는 구간을 줄인다). J_FULL 동안 채움 하한이 0→1(빠른 스크롤 대비)
const J_ON0 = -.16, J_ON1 = .34, J_FULL = .08;
const CD = AD_J || AD_OUT === 'c' || AD_OUT === 'd' || AD_OUT === 'e' || FG || H_ || I_;   // 확대 없는 연출 계열
const F_START = .6, F_POW = 1.5;               // FG: 하강을 시작할 때 프레임 중심의 화면 높이 비율 · 위치 가중치 지수(작을수록 일찍 내려간다)
const RIM = AD_OUT === 'e';                    // E '리본 착탄': 리본 끝 접점에서 보라→핑크 테두리 라인이 좌우로 번져 아래 중앙에서 만난다(0~28%) → 30%부터 하강(D와 동일). 점등·마스크 없음
const MASKISH = AD_J || AD_OUT === 'd' || RIM || FG || H_ || I_;        // D·E·F·G·H 공통: 교체 80ms, 리본 끝 페더 0
const RIM_W = 3, RIM_WM = 2;                   // 라인 두께(데스크톱·모바일 px)
const easeRim = bezier(.45, 0, .25, 1);          // 라인이 접점에서 서서히 번지기 시작해 끝에서 감속
const LAMP_OP = .08, SWAP_MS = 180;            // 점등 시작 어두움 · 프레임->도킹 카드 교체 시간
const SWAP_D_MS = 80;                          // D 데스크톱: 교체를 거의 컷에 가깝게(프레임이 겹쳐 남는 시간 최소). 모바일·C는 SWAP_MS
const D_OPEN = .28;                            // D: 마스크가 다 열리는 t
const HEAD_IN_F = .3, NAV_SAFE = 88;           // FG: 헤더 대기 해제 t · 헤더 윗변 최소 화면 y(내비 아래)
const HEAD_IN = .5, HEAD_GAP = 56;             // C·D 데스크톱: 헤더가 프레임 위에서 먼저 나타나는 t · 헤더 아랫변과 프레임 윗변 최소 간격(px)
// D: 처음 보이는 창 = 사진 속 주황 전광판 패널(실측: 2560×1440 원본에서 x 645~1200, y 187~800 → 프레임 비율 .25~.47 / .13~.56)에 약간 여유. 각 변에서 안쪽으로 들어간 비율이고, 네 변이 같은 e로 열린다
const D_WIN = { l: .24, r: .52, t: .115, b: .43 };
const D_R0 = 22;                               // D: 모서리 반경 시작값(px). 열림 동안 유지 → 하강에서 카드 반경(tileR)까지 단조 증가(0을 거치지 않는다)
const D_HOLD = .02;                            // D: 열림이 끝난 뒤 하강 전 홀드는 T_HOLD(.30) - D_OPEN(.28)
const easeLand = bezier(.33, 0, .2, 1);    // A·B: 부드럽게 출발해 오래 감속하며 카드에 닿는다(power2.out 계열, 출발 튐 없음)
const DOCK_MEDIA = 'nyc-times-square';     // A·B 도킹 칸: 전광판 사진과 같은 장소의 영상 카드
// 풀블리드로 부풀기: 흐름 토큰 EASE.flow 문자열(cubic-bezier)에서 숫자를 읽어 같은 곡선을 JS로 쓴다(값 중복 없음)
const easeOut = bezier(...EASE.flow.match(/-?[\d.]+/g).map(Number));

// 진행 구간(스크롤 t 0..1): 부풀기 -> 홀드 -> 줌아웃·이동 -> 크로스페이드
const T_INFLATE = .15, T_HOLD = .30, T_MOVE = .86;
const DESC0 = FG ? 0 : I_ || AD_J ? .42 : T_HOLD;   // I: 남색 홀드를 길게(타이틀을 읽을 시간)   // 하강 시작 t
const FAN_MS = 650, FAN_STAGGER = 55, FAN_BACK = .6;
// H: 구간(t) — 0~H_RISE0 헤드라인만 · H_RISE0~H_RISE1 사진이 아래서 올라온다 · ~H_DESC0 앵커 홀드 · H_DESC0~T_MOVE 샤악(축소·하강)→챡
const H_RISE0 = .06, H_RISE1 = .30, H_DESC0 = .58;
const H_G0 = 48, H_R0 = 32;                    // 헤드라인 아랫변↔사진 윗변 간격(px) · 앵커 상태 모서리 반경(px). 하강하며 카드 반경으로 수렴
// relay(안 A): 제목 덩어리와 사진 가장자리 간격(px) · 제목 큰 상태 목표 글자 크기(px, 데스크톱 · 모바일)
const RL_GAP = 10, RL_IN = 14, RL_BIG = [72, 136], RL_BIG_M = [34, 44];   // RL_IN = 모바일: 사진 안쪽 여백(px)
const easeInOut3 = (x) => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);

export function mountDock({ scroll, ribbon } = {}) {
  mountAltCompare();   // 개발용 시안 비교 토글(?adout=가 있을 때만)
  const root = document.documentElement;
  // 첫 페인트 가림(index.html의 html.dock-pending)은 어떤 경로로 끝나든 반드시 푼다
  const reveal = () => root.classList.remove('dock-pending');
  const skip = () => { reveal(); if (AD_J) slatsFx.finish(); };   // 연출을 붙이지 못한 경로: 사진이 조각에 가려진 채 남지 않게
  const scene = document.querySelector('[data-reward]');
  const frame = document.querySelector('[data-reward-frame]');
  const section = document.getElementById('fans');
  const carousel = section?.querySelector('[data-reel]');
  const stage = carousel?.querySelector('[data-reel-stage]');
  const track = carousel?.querySelector('[data-reel-track]');
  const head = section?.querySelector('.c-sec__head');
  const main = document.getElementById('main');
  if (!scene || !frame || !section || !carousel || !stage || !track || !main) { skip(); return; }
  if (typeof scroll?.onSection !== 'function' || typeof scroll?.onMeasure !== 'function') { skip(); return; }
  const slides = [...track.children];
  if (slides.length < 4) { skip(); return; }

  const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
  const compactMq = matchMedia('(pointer: coarse), (max-width: 767px)');
  // 폰 폭: 영상 섹션 헤더를 숨기지 않는다(숨기면 자리만 남아 블롭 아래가 빈 띠가 됐다). 크로스페이드라 헤더와 겹치지 않는다
  const phoneMq = matchMedia('(max-width: 767px)');
  if (reduceMq.matches) { skip(); return; }   // 정적 최종 상태(CSS 기본값)

  let m = null;               // 측정 캐시(문서 좌표)
  let dockSlide = null;
  let inited = false, primed = false, consumed = false;
  let fanned = false, fanDone = false, token = 0, anims = [];
  let lastT = 0;
  const last = { tf: null, op: null, zoom: null, will: null, tile: null, tileTf: null, wait: null, clip: null, rimG: null, rimOp: null, lamp: null, lampWill: null, hy: null, hw: null, hop: null, lead: null, nav: null, vig: null, navy: null, nwill: null };
  // 점등 오버레이(C·D): 프레임 안 맨 위. 스타일은 css/dock.css(.c-reward__lamp). 연출이 끝나면(finish) 제거
  let lamp = null;
  let rim = null;   // E: 테두리 라인 {svg, paths:[우,좌]} (layout에서 만들고 크기가 바뀌면 다시 그린다)
  if (AD_OUT === 'c') {   // 점등 오버레이는 C만(D는 마스크 리빌이라 점등 없음)
    lamp = document.createElement('i');
    lamp.className = 'c-reward__lamp';
    lamp.setAttribute('aria-hidden', 'true');
    lamp.style.opacity = '0';
    frame.appendChild(lamp);
    last.lamp = '0';
  }
  // I: 남색 커튼(고정 레이어, opacity만) + 사진 가장자리 비네트(프레임 안, opacity만). 연출이 끝나면(finish) 제거
  let navyEl = null, vigEl = null;
  if (I_) {
    navyEl = document.createElement('div'); navyEl.className = 'c-i-navy'; navyEl.setAttribute('aria-hidden', 'true'); (scene.closest('.c-flow') || document.body).appendChild(navyEl);   // 리본·씬이 있는 .c-flow(z 4) 스태킹 컨텍스트 안: 리본(0) < 커튼(6) < 씬(7)
    vigEl = document.createElement('i'); vigEl.className = 'c-reward__vig'; vigEl.setAttribute('aria-hidden', 'true'); frame.appendChild(vigEl);
  }
  if (AD_J && head) {   // 헤드라인 단어별 흐림 → 선명(css/ad-slats.css, .is-dock-wait가 떨어질 때 1회)
    const title = head.querySelector('.c-sec__title');
    if (title) title.replaceChildren(...title.textContent.trim().split(/\s+/).flatMap((w, i) => {
      const s = document.createElement('span'); s.className = 'c-reel__w'; s.style.setProperty('--i', i); s.textContent = w;
      return i ? [' ', s] : [s];
    }));
  }
  // 교체(프레임 -> 도킹 카드): 스크롤 t에 안 묶고 시간으로. swapF 0=프레임 1=카드. 목표는 t>=T_MOVE 여부
  let swapF = 0, swapTo = 0, swapRaf = 0, swapPrev = 0, lastY = 0, hyPx = 0;
  let headS = 1, headWait = true;   // H: 헤더에 지금 걸린 배율 · 지난 프레임의 대기 여부(롤링 트리거)
  const headTitle = (H_ || I_) ? head?.querySelector('.c-sec__title') : null, headLead = (H_ || I_) ? head?.querySelector('.c-sec__lead') : null;
  const headTitleText = headTitle ? headTitle.textContent : '';
  // relay(안 A): #fans 실제 제목을 두 덩어리(앞 절반 단어 · 뒤 절반)로 나눈다. 글자는 그대로(textContent 동일 → 낭독·흐름 표시 이름 불변).
  // 다른 모듈이 이미 제목을 쪼갰으면(자식 요소 있음) 건드리지 않고 이 연출만 뺀다
  let rl = null;
  const rlTitle = AD_ALT === 'relay' && head ? head.querySelector('.c-sec__title') : null;
  if (rlTitle && !rlTitle.children.length) {
    const words = rlTitle.textContent.trim().split(/\s+/);
    if (words.length >= 2) {
      const cut = Math.ceil(words.length / 2);
      const parts = [words.slice(0, cut).join(' '), words.slice(cut).join(' ')].map((t) => { const sp = document.createElement('span'); sp.className = 'c-relay__p'; sp.textContent = t; return sp; });
      rlTitle.replaceChildren(parts[0], ' ', parts[1]);
      head.style.position = 'relative'; head.style.zIndex = '5';   // 조각 위치 기준(offsetParent) · 끌어올린 제목이 전광판(.c-flow) 위에
      rl = { parts, texts: parts.map((p) => p.textContent), nat: null, S: 1, px: 1, shown: false, tf: ['', ''], will: false, op: '', photo: false };
    }
  }

  // E: 테두리 라인. 프레임 안(로컬 좌표 W×H)에 얹는 SVG 경로 둘(접점 -> 오른쪽/왼쪽 -> 아래, 접점과 같은 x의 아래 변에서 만남).
  // pathLength=1 + stroke-dashoffset만 스크럽(얇은 선이라 paint 비용 작음). 프레임 clip(둥근 모서리) 안쪽에 선 전체가 들어오도록 선 두께/2만큼 안쪽 사각을 그린다.
  // 접점 x = 리본 끝 중심(문서 x -> 프레임 로컬). 크기·접점이 같으면 다시 만들지 않는다
  function buildRim(tip) {
    const W = Math.max(1, m.W), H = Math.max(1, m.H), sw = m.compact ? RIM_WM : RIM_W, i = sw / 2;   // 음수·0 viewBox 방지(측정이 비정상이어도 콘솔 오류 없음)
    const r = m.compact ? 0 : D_R0, rr = Math.max(0, r - i);
    const lo = Math.min(W / 2, r + 8);
    const cxl = clamp(tip && Number.isFinite(tip.x) ? tip.x - (m.cx - W / 2) : W / 2, lo, W - lo);
    const key = [W, H, sw, r, Math.round(cxl)].join('|');
    if (rim && rim.key === key) return;
    if (rim) rim.svg.remove();
    const NS = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const svg = mk('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true', focusable: 'false' });
    Object.assign(svg.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none', zIndex: '2', opacity: '0' });
    const defs = mk('defs', {}), g = mk('linearGradient', { id: 'dock-rim-g', gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 0, y2: H });
    g.append(mk('stop', { offset: 0, 'stop-color': '#b899ee' }), mk('stop', { offset: 1, 'stop-color': '#ed4f94' }));
    defs.append(g); svg.append(defs);
    const x0 = i, x1 = W - i, y0 = i, y1 = H - i, c = cxl.toFixed(1);
    const dR = `M${c} ${y0}H${x1 - rr}A${rr} ${rr} 0 0 1 ${x1} ${y0 + rr}V${y1 - rr}A${rr} ${rr} 0 0 1 ${x1 - rr} ${y1}H${c}`;
    const dL = `M${c} ${y0}H${x0 + rr}A${rr} ${rr} 0 0 0 ${x0} ${y0 + rr}V${y1 - rr}A${rr} ${rr} 0 0 0 ${x0 + rr} ${y1}H${c}`;
    const paths = [dR, dL].map((d) => {
      const p = mk('path', { d, pathLength: 1, fill: 'none', stroke: 'url(#dock-rim-g)', 'stroke-width': sw, 'stroke-dasharray': '1 1', 'stroke-linecap': 'butt' });
      p.style.strokeDashoffset = '1';
      svg.append(p); return p;
    });
    frame.appendChild(svg);
    rim = { svg, paths, key };
    last.rimG = last.rimOp = null;
  }

  // ---------- 측정(onMeasure에서만) ----------
  function layout() {
    if (consumed) return;
    try {
      // 읽기 먼저(애니메이션 타이밍·레이아웃), 쓰기(--dx 등)는 뒤에 몰아서 강제 레이아웃을 한 번으로
      const anim = track.getAnimations().find((a) => a.animationName === 'c-reel-loop');
      const loopMs = anim ? anim.effect.getComputedTiming().duration : 0;
      const cw = document.documentElement.clientWidth, vh = scroll?.viewportHeight || innerHeight, sy = window.scrollY;
      const sr = scene.getBoundingClientRect();     // 씬은 변형이 없다(변형은 프레임에만)
      const st = stage.getBoundingClientRect();
      const hr = head ? head.getBoundingClientRect() : null;
      const hT = head ? parseFloat((getComputedStyle(head).translate || '').split(' ')[1]) || 0 : 0;   // 대기 중 아래로 밀린 16px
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
      // A·B(폰 제외 — 폰은 스와이프 시작 칸=2번 카드와 맞춘다): 같은 장소 카드로 도킹. 왼쪽이 비지 않는 첫 복제본
      if (AD_OUT !== 'old' && (!phoneMq.matches || CD)) {   // 폰은 C·D만 NYC(reel.js PHONE_START와 같은 카드)
        const same = slides.map((s, i) => (s.querySelector('[data-video*="' + DOCK_MEDIA + '"]') ? i : -1)).filter((i) => i >= 0);
        const pick = same.find((i) => center - lefts[i] <= 0) ?? same[same.length - 1];
        if (pick !== undefined) { k = pick; x = center - lefts[k]; }
      }
      const phase = clamp(-x / loop, 0, .9999);

      const compact = compactMq.matches;
      const W = sr.width, H = sr.height;
      const cx = sr.left + W / 2, cy = sr.top + sy + H / 2;
      const tileCx = st.left + st.width / 2, tileCy = st.top + sy + padTop + th / 2;
      const stageMid = st.top + sy + st.height / 2;
      // 헤더 아래 끝(문서). 숨김 상태면 translate 16px만큼 아래로 잡혀 여유가 된다
      const headBottom = hr ? hr.bottom + sy : -Infinity;
      const sFull = AD_ALT ? 1 : Math.max(1, Math.min(1.12, cw * .92 / W, vh * .92 / H));   // 비교 시안: 2차 부풀기 없음(확대 문법 제거)   // 살짝만 부풀기(최대 1.12배, 화면 92% 안). 풀블리드는 너무 커서 제한
      const sEnd = tw / W;
      const tileR = parseFloat(getComputedStyle(slides[0].firstElementChild || slides[0]).borderTopLeftRadius) || 0;   // 카드 모서리 반경(착지 때 맞춘다)

      // 시작: 씬 중앙이 화면 중앙이고, 리본이 윤곽을 다 그린(도킹) 뒤. 끝: 도킹 타일 중심이 화면 56% 높이.
      const tipLen = ribbon?.baseTotal || ribbon?.total;   // G: 경로를 연장했으면 연장 전 끝(전광판 중심) 기준
      const tip = tipLen && typeof ribbon.tipPoint === 'function' ? ribbon.tipPoint(tipLen) : null;
      const dockY = tip ? tip.y - TIP * vh + vh * .04 : -Infinity;
      const yS = Math.max(cy - vh * (FG ? F_START : .5), dockY);
      const yE = Math.max(tileCy - vh * .56, yS + vh * .5);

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
        dockSlide.style.opacity = ''; dockSlide.style.translate = '';
        last.tile = last.tileTf = null;
      }
      dockSlide = slides[k];
      dockSlide.classList.add('is-dock');

      const headTopN = hr ? hr.top + sy - hT - hyPx : -Infinity;   // H: 배율 transform의 원점이 윗변이라 윗변은 배율과 무관
      const headH = hr ? hr.height / (H_ || I_ ? headS : 1) : 0;   // H: 걸린 배율을 나눠 원래 높이
      const headBottomN = hr ? (H_ || I_ ? headTopN + headH : hr.bottom + sy - hT - hyPx) : -Infinity;   // 이미 걸린 헤더 이동분(hyPx)을 빼서 쓰기 없이 원래 자리를 구한다(강제 레이아웃 없음)
      const headGap = Math.max(0, Math.min(HEAD_GAP, tileCy - th / 2 - headBottomN));   // 끝 상태(제자리)의 실제 간격을 넘지 않게 → 끝에서 hy가 정확히 0
      m = { headH, headTopN, headBottomN, headGap, cw, vh, W, H, cx, cy, tileCx, tileCy, tw, th, tileR, stageMid, headBottom, sFull, sEnd, yS, yE, R: Math.max(1, yE - yS), compact, k, phase, items, aMax, padTop, pitch };
      last.wait = null;   // 좌표가 바뀌었으니 헤더 판정 다시
      if (rl && hr) {
        // 조각의 원래 자리(문서 좌표, transform 무관한 offset*) · 큰 배율 S(핀 상태 프레임 위·아래 빈 칸과 내비에 맞춘다)
        const hx = hr.left, hy0 = hr.top + sy - hT;
        rl.nat = rl.parts.map((p) => ({ x: hx + p.offsetLeft, y: hy0 + p.offsetTop, w: p.offsetWidth, h: p.offsetHeight }));
        const fs = parseFloat(getComputedStyle(rlTitle).fontSize) || 48;
        const T0 = compact ? (vh - H) / 2 : cy - yS - H / 2, B0 = T0 + H;   // 데스크톱 = 핀 상태 프레임 위·아래(화면) · 모바일 = 화면 가운데 왔을 때
        const px = rl.px = Math.max(1, cw / 1920);   // 1920 초과는 1920 구성을 비례 확대(css --px와 같은 규칙)
        const [a, b] = rl.nat, big = compact ? clamp(cw * .12, RL_BIG_M[0] * px, RL_BIG_M[1] * px) : clamp(cw * .075, RL_BIG[0] * px, RL_BIG[1] * px);
        rl.S = compact ? Math.max(1, Math.min(big / fs, (W * .64) / Math.max(a.w, b.w)))
          : Math.max(1, Math.min(big / fs, (T0 - (RL_GAP + NAV_SAFE) * px) / a.h, (vh - (16 + RL_GAP) * px - B0) / b.h, W / Math.max(a.w, b.w)));
      }
      if (H_ && head && headTitle) {
        // H 기하(전부 화면 좌표, 스케일 전 로컬은 /sB): 헤드라인+사진 스택을 내비 아래 영역 가운데에 앉힌다
        const mx = compact ? 20 : cw * .08, topMin = compact ? 76 : 96, botMin = compact ? 24 : 44;
        const fs = parseFloat(getComputedStyle(headTitle).fontSize) || 56;
        const rg = document.createRange(); rg.selectNodeContents(headTitle);
        const lineW = Math.max(1, ...[...rg.getClientRects()].map((r) => r.width)) / headS;   // 현재 걸린 배율을 나눈 가장 긴 줄 폭
        const bigPx = compact ? clamp(cw * .115, 38, 48) : clamp(cw * .07, 64, 112);
        const bigW = cw - 2 * mx, visHs = bigW / (compact ? 16 / 10 : 21 / 9);   // 사진: 좌우 여백 · 가로세로비(모바일 16:10, 데스크톱 21:9)
        const sB = bigW / W;
        let bigS = Math.min(bigPx / fs, (cw - 2 * (compact ? 20 : 48)) / lineW);   // 가장 긴 줄이 화면 밖으로 안 나가게
        bigS = Math.max(1, Math.min(bigS, (vh - topMin - botMin - H_G0 - visHs) / Math.max(1, headH)));   // 세로로 다 들어오게
        const stackH = headH * bigS + H_G0 + visHs;
        const stackTop = topMin + Math.max(0, (vh - topMin - botMin - stackH) / 2);
        const cut = Math.max(0, H - visHs / sB), cropT = cut * (compact ? .5 : .3);   // 데스크톱은 아래(군중)를 더 잘라낸다
        const visH = stackTop + headH * bigS + H_G0;                   // 앵커 상태 사진 윗변(화면)
        const centerH = visH + sB * (H / 2 - cropT);                   // 앵커 상태 프레임 중심(화면)
        m.h = { sB, bigS, cropT, cropB: cut - cropT, visH, centerH, offC: vh + 24 + sB * (H / 2 - cropT), endV: Math.max(0, (H - th / sEnd) / 2), gapNat: Math.max(0, tileCy - th / 2 - headBottomN), lineW };
      }
      if (I_ && !compact && head && headTitle) {
        // I(데스크톱): 타이틀을 사진 안쪽 위(여백 48)에 96px 이상으로. 사진 폭(W-96)·줄 폭에 맞춰 배율 결정
        const fs = parseFloat(getComputedStyle(headTitle).fontSize) || 56;
        const rg = document.createRange(); rg.selectNodeContents(headTitle);
        const lineW = Math.max(1, ...[...rg.getClientRects()].map((r) => r.width)) / headS;
        const bigS = Math.max(1, Math.min(clamp(cw * .067, 72, 104) / fs, (W - 96) / lineW, (H * .62) / Math.max(1, headH)));
        m.i = { bigS, inset: 48, gapNat: Math.max(0, tileCy - th / 2 - headBottomN) };
      }
      if (RIM) buildRim(tip);

      // 마퀴 시작 위상(아직 안 돌고 있을 때만). 일시정지 중에도 currentTime 설정은 유지된다.
      if (anim && loopMs) anim.currentTime = phase * loopMs;

      if (!inited) {
        inited = true;
        section.classList.add('is-deck');
        if (!phoneMq.matches || H_ || rl) section.classList.add('is-dock-wait');
        if (rl) section.classList.add('is-relay');   // css/dock.css: 대기 중에도 제목(조각)은 보이고 아이브로우·리드·컨트롤만 숨는다   // H는 폰에서도 헤더를 연출이 쥔다
        carousel.classList.add('is-intro');
        if (CD && head) { head.style.position = 'relative'; head.style.zIndex = I_ ? '8' : '5'; if (H_ || I_) head.style.transformOrigin = '50% 0'; }
        if (I_) scene.style.zIndex = '7';   // 씬(진입 모션으로 자체 스태킹 컨텍스트)을 남색 커튼(z 6) 위로: 사진·헤더는 커튼 위, 리본·다른 섹션은 커튼 아래   // 끌어올린 헤더가 위쪽 씬 박스에 덮이지 않게: 연출 구간 동안 1회 고정(finish에서 정리)
        frame.classList.add('is-dock-live');   // 연출 동안 그림자 filter 전환(0.5s blur 애니메이션) 끔
      }
    } catch {
      finish();
    }
  }

  // ---------- 상태 정리(최종/정적 상태) ----------
  function finish() {
    consumed = true;
    token++;
    anims.forEach((a) => a.cancel());
    anims = [];
    frame.style.transform = ''; frame.style.opacity = ''; frame.style.willChange = ''; frame.style.clipPath = '';
    if (swapRaf) { cancelAnimationFrame(swapRaf); swapRaf = 0; }
    if (lamp) { lamp.remove(); lamp = null; }
    if (rim) { rim.svg.remove(); rim = null; }
    if (AD_J) slatsFx.finish();
    if (navyEl) { navyEl.remove(); navyEl = null; }
    if (vigEl) { vigEl.remove(); vigEl = null; }
    if (I_) { scene.style.zIndex = ''; section.classList.remove('is-navy'); }
    if (head) { head.style.transform = ''; head.style.willChange = ''; head.style.position = ''; head.style.zIndex = ''; head.style.transformOrigin = ''; head.style.opacity = ''; }
    if (headLead) headLead.style.opacity = '';
    if (rl) { rl.parts.forEach((p, i) => { p.style.transform = ''; p.style.willChange = ''; p.style.opacity = ''; if (!rl.shown) rollText(p, rl.texts[i]); }); section.classList.remove('is-relay', 'is-relay-photo'); rl = null; }
    // 그림자 복귀는 즉시: is-zooming을 먼저 떼고(전환 없음 상태에서 filter 복귀) 스타일이 반영된 다음 프레임에 전환 차단을 푼다
    frame.classList.remove('is-zooming');
    requestAnimationFrame(() => requestAnimationFrame(() => frame.classList.remove('is-dock-live')));
    section.classList.remove('is-deck', 'is-dock-wait', 'is-fanning');
    carousel.classList.remove('is-intro');
    slides.forEach((s) => {
      s.classList.remove('is-dock');
      s.style.removeProperty('--dx'); s.style.removeProperty('--ds'); s.style.removeProperty('--z');
    });
    if (dockSlide) { dockSlide.style.opacity = ''; dockSlide.style.translate = ''; }
    reveal();
  }

  // ---------- ① 프레임·도킹 타일 ----------
  // y = 실제 scrollY. 진행 t와 화면 고정 항을 같은 값으로 계산해야 빠른 스크롤에서도 프레임이 화면에 붙어 있다
  function apply(t, y) {
    let tf = '', op = '', tile = '0', tileTf = '', wait = t < 1, clip = '', lampOp = '0', hy = '', vclip = 0, hop = '';
    let rimG = 0, rimOp = '0';
    let Fx = m.cx, Fy = m.cy - y, Fs = 1;   // relay: 프레임 중심(화면)·배율 — 아래 분기가 갱신
    lastY = y;
    if (H_ && m.h) {
      // H 「타이틀 선행」: t<=0 사진은 숨기고 헤드라인만(리본은 trimRibbon이 화면 위로 걷었다) → 사진이 아래서 올라와 21:9 앵커 → 하강
      const h = m.h;
      if (t <= 0) { op = '0'; swapTo = 0; swapF = 0; }
      else {
        const eR = easeOut(clamp((t - H_RISE0) / (H_RISE1 - H_RISE0)));
        const p = clamp((t - H_DESC0) / (T_MOVE - H_DESC0)), u = easeLand(p), w = p * p;
        const s = lerp(h.sB, m.sEnd, u);
        const ct = lerp(h.cropT, h.endV, u), cb = lerp(h.cropB, h.endV, u);   // 21:9 크롭 → 카드 비율(위·아래 인셋이 0에 수렴)
        const tyPin = lerp(h.offC, h.centerH, eR) - m.cy + y;                   // 화면에 고정된 중심 → 화면 위치
        const tx = w * (m.tileCx - m.cx);
        const ty = (1 - w) * tyPin + w * (m.tileCy - m.cy);                      // 하강: 자리 이동은 뒤에 몰아(p²) 카드로 챡
        tf = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        clip = `inset(${ct.toFixed(1)}px 0px ${cb.toFixed(1)}px 0px round ${(lerp(H_R0, m.tileR, u) / s).toFixed(1)}px)`;
        swapTo = t >= T_MOVE ? 1 : 0;
        if (swapF !== swapTo && !swapRaf) { swapPrev = 0; swapRaf = requestAnimationFrame(swapTick); }
        if (phoneMq.matches) { tile = easeOut(clamp(swapF / .7)).toFixed(3); op = swapF >= .7 ? '0' : ''; }
        else { tile = swapF > 0 ? '1' : '0'; op = swapF > 0 ? (1 - easeOut(swapF)).toFixed(3) : ''; }
        if (head) {
          // 헤드라인: 앵커 동안은 사진 윗변 위 48px에 고정. 하강하면 사진 윗변을 따라 내려오며 배율 bigS→1, 간격 48→자리 간격으로 수렴(86%에 hy=0·배율 1)
          const vis = t < H_DESC0 ? h.visH : m.cy + ty - y - s * (m.H / 2 - ct);
          const hsc = lerp(h.bigS, 1, u);
          const top = vis - lerp(H_G0, h.gapNat, u) - m.headH * hsc;
          const v = top + y - m.headTopN;
          if (Math.abs(v) > .4 || hsc > 1.002) hy = `translate3d(0,${v.toFixed(1)}px,0) scale(${hsc.toFixed(4)})`;
          wait = false;
        }
      }
      if (head && headLead && m.compact) { const lo = t > 0 ? clamp((easeLand(clamp((t - H_DESC0) / (T_MOVE - H_DESC0))) - .3) / .6).toFixed(2) : '0'; if (lo !== last.lead) { headLead.style.opacity = lo; last.lead = lo; } }   // 폰: 큰 배율이면 리드가 화면 폭을 넘어서 하강 중에 늦게 켠다
    } else if (CD) {
      // C·D 공통: 배율은 1 -> sEnd(1 초과 없음). 점등은 데스크톱 C와 모바일(C 처리)에만, D 데스크톱은 마스크 리빌
      const mask = !m.compact && AD_OUT === 'd';
      if (RIM) {
        rimG = easeRim(clamp(t / D_OPEN));   // 0~28% 테두리 한 바퀴(좌우 각각 접점→아래 중앙), 28~30% 홀드
        rimOp = rimG > 0 ? (1 - clamp((t - T_HOLD) / ((T_MOVE - T_HOLD) * .4))).toFixed(3) : '0';   // 하강 초반(~.52)에 사라진다 → 착지 땐 라인 0
      }
      if (AD_J) {
        const tj = (y - m.yS) / m.R;   // 고정 전(음수)까지 쓰려고 자르지 않은 t
        slatsFx.photo(clamp((tj - J_ON0) / (J_ON1 - J_ON0)), clamp((tj - J_ON0 + J_FULL) / J_FULL));
      }
      if (lamp) lampOp = (LAMP_OP * (1 - easeOut(clamp(t / T_INFLATE)))).toFixed(3);
      if (mask && t < D_OPEN) {
        const e = 1 - easeOut(clamp(t / D_OPEN)), w = m.W * e, h = m.H * e;
        clip = `inset(${(h * D_WIN.t).toFixed(1)}px ${(w * D_WIN.r).toFixed(1)}px ${(h * D_WIN.b).toFixed(1)}px ${(w * D_WIN.l).toFixed(1)}px round ${D_R0}px)`;
      } else if ((mask || ((RIM || I_ || AD_J) && !m.compact)) && t < DESC0) clip = `inset(0px round ${D_R0}px)`;   // 열림 끝~하강 전 홀드: clip을 비우지 않고 같은 반경으로 이어 붙인다(직각 구간 없음)
      if ((FG || AD_J) && !m.compact && t <= 0) clip = `inset(0px round ${D_R0}px)`;   // FG: 처음부터 둥근 모서리(22px) -> 하강에서 카드 반경까지 단조 증가
      if (t > 0) {
        const p = clamp((t - DESC0) / (T_MOVE - DESC0));
        let s = 1, u = 0;
        if (t >= DESC0) { u = easeLand(p); s = lerp(1, m.sEnd, u); }
        const w = FG ? Math.pow(p, F_POW) : p * p;   // FG: 리본(문서)과 함께 흘러가다 서서히 내려앉는다(핀 항 없음) · 그 외: 자리 이동은 뒤에 몰아(A와 동일)
        const tx = w * (m.tileCx - m.cx);
        const ty = FG ? w * (m.tileCy - m.cy) : (1 - w) * (y - m.yS) + w * (m.tileCy - m.cy);
        tf = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        if (!m.compact) {
          // D: 반경은 열림 끝 값(D_R0)에서 카드 반경까지(화면 기준 단조 증가, 스케일 전 좌표라 /s). C·A는 기존대로 0에서
          if (MASKISH) { if (t >= DESC0) clip = `inset(0 round ${(lerp(D_R0, m.tileR, u) / s).toFixed(1)}px)`; }
          else if (u > 0) clip = `inset(0 round ${(u * m.tileR / s).toFixed(1)}px)`;
        }
        // 모바일: 하강 구간에서만 clip inset. portrait 프레임을 카드(16:9) 모양으로 위아래만 줄인다(좌우 0, 면적 단조 감소) + 모서리는 round로
        // 끝 배율 sEnd에서 보이는 높이 = th/sEnd(프레임 로컬) → 위아래로 (H - th/sEnd)/2 씩. 교체 순간 프레임이 카드 영역을 넘지 않는다
        if (u > 0 && m.compact) {
          vclip = Math.max(0, (m.H - m.th / m.sEnd) / 2) * u;
          const v = vclip;
          clip = `inset(${v.toFixed(1)}px 0px ${v.toFixed(1)}px 0px round ${(u * m.tileR / s).toFixed(1)}px)`;
        }
        // 교체: 목표만 정하고 실제 값은 시간 기반 루프(swapTick)가 쓴다
        swapTo = t >= T_MOVE ? 1 : 0;
        if (swapF !== swapTo && !swapRaf) { swapPrev = 0; swapRaf = requestAnimationFrame(swapTick); }
        // 교체(이중상 최소): 위에 그려지는 쪽이 아래 쪽을 뒤늦게 걷는다. 데스크톱은 프레임이 위 → 카드를 먼저 불투명하게 깔고 프레임만 ease-out으로 빠르게 걷는다.
        // 모바일은 카드가 위 → 카드가 ease-out으로 덮은 뒤(.7) 프레임을 뗀다. 어느 쪽이든 중간에 배경이 비치지 않는다
        if (phoneMq.matches) { tile = easeOut(clamp(swapF / .7)).toFixed(3); op = swapF >= .7 ? '0' : ''; }
        else { tile = swapF > 0 ? '1' : '0'; op = swapF > 0 ? (1 - easeOut(swapF)).toFixed(3) : ''; }
        if (head && I_ && !m.compact && m.i) {
          // I(데스크톱): ① 앵커(p<.3): 타이틀은 사진 안쪽 위(여백 48)에 큰 배율, 하강이 시작되면 먼저 사그라든다(사진과 겹쳐 지나가지 않게)
          //              ② p>=.3: 원래 자리(사진 윗변 위 headGap)·크기로 앵커링해 하강 후반에 다시 켜진다(86%에 hy=0·배율 1)
          const vis = m.cy + ty - y - s * m.H / 2;
          let top, hsc, ha;
          if (p < .3) { top = vis + m.i.inset * s; hsc = m.i.bigS; ha = 1 - clamp(p / .2); }
          else { top = vis - m.i.gapNat - m.headH; hsc = 1; ha = clamp((p - .62) / .3); }
          const v = top + y - m.headTopN;
          if (Math.abs(v) > .4 || hsc > 1.002) hy = `translate3d(0,${v.toFixed(1)}px,0) scale(${hsc.toFixed(4)})`;
          wait = false;
          hop = ha >= .999 ? '1' : ha.toFixed(2);
          const lo = p < .3 ? '0' : '1';   // 사진 안에서는 리드를 숨긴다
          if (headLead && lo !== last.lead) { headLead.style.opacity = lo; last.lead = lo; }
        } else
        if (head) {
          // 헤더를 프레임(보이는 윗변) 위 headGap에 붙여 같이 내려오게 한다: 문서 자리보다 위로 올렸다가(hy<0) 하강이 끝나는 86%에 제자리(0). 겹침 0·위쪽 빈 영역 축소
          const vis = m.cy + ty - s * m.H / 2 + vclip * s - y;   // 화면 기준 보이는 윗변(모바일은 clip 위쪽만큼 안쪽)
          const gDesk = AD_OUT === 'g' && !m.compact;   // G(데스크톱): 헤더를 끌어올리지 않는다(리본 띠와 겹침 방지) — 프레임 윗변이 헤더 아래 40px 밑으로 내려오면 나타난다
          const v = gDesk ? 0 : Math.min(0, vis - m.headGap - (m.headBottomN - y));
          if (v < -.5) hy = `translate3d(0,${v.toFixed(1)}px,0)`;
          wait = gDesk ? vis < m.headBottomN - y + 40 : t < (FG ? HEAD_IN_F : HEAD_IN);
          if ((FG || AD_J) && !wait && m.headBottomN - y + v - m.headH < (AD_J ? Math.max(NAV_SAFE, m.cw * .06) : NAV_SAFE)) wait = true;   // FG·J: 헤더 윗변이 상단 내비 아래로 들어올 때까지 대기
        }
      } else { swapTo = 0; swapF = 0; }   // t<=0: 교체 상태 리셋(86% 뒤에서 위로 점프했다 다시 내려올 때 카드가 번쩍이지 않게)
    } else if (t > 0) {
      if (m.compact) {
        // 모바일: 줌 없이 opacity + 소량 translateY 크로스페이드. 빌보드가 다 사라지기 전에 타일이 나타나 빈 화면이 없게 겹친다
        const u = easeInOut(clamp((t - .2) / .7));
        const f = clamp((t - .15) / .6);
        tf = `translate3d(0,${(-u * Math.min(24, m.cw * .05)).toFixed(1)}px,0)`;
        Fy -= u * Math.min(24, m.cw * .05);
        op = u > 0 ? (1 - u).toFixed(3) : '';
        tile = f.toFixed(3);
        tileTf = `0 ${((1 - f) * 16).toFixed(1)}px`;
        wait = !phoneMq.matches && t < .3;   // 헤더는 타일과 함께(세로 블롭이 길어져 .45까지 기다리면 블롭 아래가 오래 비었다)
      } else if (AD_OUT === 'b') {
        // B 아이리스: 프레임은 끝까지 화면에 고정(사진이 움직이지 않음), 창만 도킹 칸(문서에 붙어 올라옴) 사각으로 닫힌다
        const s = t < T_INFLATE ? lerp(1, m.sFull, easeOut(t / T_INFLATE)) : m.sFull;
        const u = t < T_HOLD ? 0 : easeLand(clamp((t - T_HOLD) / (T_MOVE - T_HOLD)));
        // 프레임(사진)은 크기 그대로 뒤늦게(p²) 칸 쪽으로 내려앉는다 → 창이 프레임 밖으로 잘리지 않고, 끝엔 사진 한가운데가 카드가 된다
        const p = clamp((t - T_HOLD) / (T_MOVE - T_HOLD)), w = p * p;
        const tx = w * (m.tileCx - m.cx);
        const ty = (1 - w) * (y - m.yS) + w * (m.tileCy - m.cy);
        // 프레임 로컬 좌표(스케일 전)의 도킹 칸 사각
        const lx = (m.tileCx - (m.cx + tx)) / s, ly = (m.tileCy - (m.cy + ty)) / s;
        const hw = m.tw / 2 / s, hh = m.th / 2 / s;
        // 창은 항상 프레임 안(칸이 아직 아래에 있어도 프레임 가장자리에 붙어 기다린다) → 잘림·사라짐 없음
        const cly = clamp(ly, hh - m.H / 2, m.H / 2 - hh), clx = clamp(lx, hw - m.W / 2, m.W / 2 - hw);
        const ins = [m.H / 2 + cly - hh, m.W / 2 - clx - hw, m.H / 2 - cly - hh, m.W / 2 + clx - hw].map((v) => (u * v).toFixed(1));
        const f = clamp((t - T_MOVE) / (1 - T_MOVE));
        tf = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        clip = u > 0 ? `inset(${ins[0]}px ${ins[1]}px ${ins[2]}px ${ins[3]}px round ${(u * m.tileR / s).toFixed(1)}px)` : '';
        op = f > 0 ? (1 - f).toFixed(3) : '';
        tile = f.toFixed(3);
        // 창 윗변(문서 좌표)이 헤더 아래로 내려오면 헤더 페이드인
        if (u > 0 && m.cy + ty - s * (m.H / 2 - u * (m.H / 2 + cly - hh)) >= m.headBottom + 8) wait = false;
      } else {
        let s, u = 0;
        const land = AD_OUT === 'old' ? easeInOut : easeLand;
        if (t < T_INFLATE) s = lerp(1, m.sFull, easeOut(t / T_INFLATE));
        else if (t < T_HOLD) s = m.sFull;
        else { u = land(clamp((t - T_HOLD) / (T_MOVE - T_HOLD))); s = lerp(m.sFull, m.sEnd, u); }
        // A: 줄어드는 동안 모서리를 카드 반경으로(스케일 전 좌표라 /s). 착지 순간 카드와 같은 모양 → 크로스페이드 이음새가 안 보인다
        if (AD_OUT === 'a' && u > 0) clip = `inset(0 round ${(u * m.tileR / s).toFixed(1)}px)`;
        // 화면에 고정(홀드) -> 도킹 타일(문서에 붙음)로 이동
        // 위치 가중치: old = 크기와 같은 u. A = 크기는 먼저 줄고(easeLand) 자리 이동은 뒤에 몰아(p²) → 아직 아래에 있는 칸을 향해
        // 프레임이 먼저 툭 떨어져 위가 비던 것 방지(제자리에서 줄다가 마지막에 칸으로 내려앉는다 = sensei식 '그 자리에서 카드가 됨')
        const p = clamp((t - T_HOLD) / (T_MOVE - T_HOLD));
        const w = AD_OUT === 'old' ? u : p * p;
        const tx = w * (m.tileCx - m.cx);
        const ty = (1 - w) * (y - m.yS) + w * (m.tileCy - m.cy);
        const f = clamp((t - T_MOVE) / (1 - T_MOVE));
        tf = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        Fx = m.cx + tx; Fy = m.cy + ty - y; Fs = s;
        op = f > 0 ? (1 - f).toFixed(3) : '';
        tile = f.toFixed(3);
        // 헤더: 줄어드는 프레임의 윗변이 헤더 아래로 내려간 순간부터 페이드인(줌 후반). 이동 구간에서 윗변은 단조 증가라 다시 겹치지 않는다
        // A: 헤더는 프레임 윗변이 헤더 끝에 닿기 직전부터 미리 페이드인(400ms 전환이 끝날 즈음 겹침이 풀린다) → 줄어드는 동안 위가 비어 보이던 것 방지
        if (u > 0 && m.cy + ty - s * m.H / 2 >= m.headBottom + (AD_OUT === 'old' ? 8 : -m.vh * .12)) wait = false;
      }
    }
    if (rl && rl.nat) wait = relayApply(t, y, Fx, Fy, Fs);
    const zoom = last.zoom ? t > 0 : t > .01;   // 히스테리시스: 켜는 문턱 .01 · 끄는 문턱 0 (모바일 CTA가 문턱에서 들락날락하지 않게)
    const will = t < 1 && y > m.yS - m.vh * .3;
    if (I_ && navyEl) {
      // 커튼: 진입 전 약 .3vh에서 .15R까지 크림 → 남색(opacity), 60~90%에 남색 → 크림으로 복귀(캐러셀 착지 즈음). 비네트는 남색일 때만 켜져 하강 초반에 먼저 걷힌다
      const nIn = easeOut(clamp((y - (m.yS - m.vh * .3)) / (m.vh * .3 + .15 * m.R)));
      const nOut = 1 - easeInOut(clamp((t - .62) / .3));
      const n = Math.min(nIn, nOut), nS = n.toFixed(3);
      const vS = (nIn * (1 - clamp((t - .46) / .2))).toFixed(3);
      if (nS !== last.nav) { navyEl.style.opacity = nS; last.nav = nS; }
      if (vS !== last.vig) { vigEl.style.opacity = vS; last.vig = vS; }
      const nw = n > 0 && n < 1;
      if (nw !== last.nwill) { navyEl.style.willChange = nw ? 'opacity' : ''; last.nwill = nw; }
      const on = n > .5;
      if (on !== last.navy) { section.classList.toggle('is-navy', on); last.navy = on; }
    }
    if (tf !== last.tf) { frame.style.transform = tf; last.tf = tf; }
    if (op !== last.op) { frame.style.opacity = op; last.op = op; }
    if (clip !== last.clip) { frame.style.clipPath = clip; last.clip = clip; }
    if (head && hy !== last.hy) { head.style.transform = hy; hyPx = hy ? parseFloat(hy.split(',')[1]) : 0; headS = (H_ || I_) && hy ? parseFloat(hy.split('scale(')[1]) || 1 : 1; last.hy = hy; }   // 프레임마다 바꾸는 건 transform만(position·z-index는 inited에서 1회, will-change는 아래)
    if (head && I_ && hop !== last.hop) { head.style.opacity = hop; last.hop = hop; }   // I: 타이틀 사그라듦/다시 켜짐(t<=0은 '' → 클래스 대기 상태가 숨김)
    if (head && CD && !H_ && !(I_ && !m.compact)) { const hw = will; if (hw !== last.hw) { head.style.willChange = hw ? 'transform' : ''; last.hw = hw; } }
    if (rim) {
      const gs = rimG.toFixed(3);
      if (gs !== last.rimG) { const o = (1 - rimG).toFixed(3); rim.paths.forEach((p) => { p.style.strokeDashoffset = o; }); last.rimG = gs; }
      if (rimOp !== last.rimOp) { rim.svg.style.opacity = rimOp; last.rimOp = rimOp; }
    }
    if (lamp) {
      if (lampOp !== last.lamp) { lamp.style.opacity = lampOp; last.lamp = lampOp; }
      const lw = will && t < T_INFLATE && lampOp !== '0';   // 점등 구간에서만 합성 힌트
      if (lw !== last.lampWill) { lamp.style.willChange = lw ? 'opacity' : ''; last.lampWill = lw; }
    }
    if (zoom !== last.zoom) { frame.classList.toggle('is-zooming', zoom); last.zoom = zoom; }
    if (will !== last.will) { frame.style.willChange = will ? 'transform, opacity' : ''; last.will = will; }
    if (tile !== last.tile) { dockSlide.style.opacity = tile; last.tile = tile; }
    if (tileTf !== last.tileTf) { dockSlide.style.translate = tileTf; last.tileTf = tileTf; }
    if (wait !== last.wait) { section.classList.toggle('is-dock-wait', wait); last.wait = wait; }
    if ((H_ || I_) && headTitle && !(I_ && m.compact) && wait !== headWait) {   // 헤드라인이 서는 순간 빈 칸에서 굴러 들어온다(한 번). 되감아 숨으면 원문으로 되돌려 둔다
      headWait = wait;
      if (wait) rollText(headTitle, headTitleText); else rollText(headTitle, headTitleText, { from: '', duration: 420, stagger: 34, maxTotal: 720 });
    }
  }

  // relay(안 A) 제목 두 덩어리. 모든 값은 (t, y, 프레임 화면 기하, 리빌 상태)의 순수 함수 → 되감으면 같은 길로 돌아온다.
  //  ① 리빌 전: 두 덩어리가 접점 선(리본이 닿는 프레임 윗부분) 위·아래에 가운데 정렬로 쌓여 있다(프레임과 함께 문서로 올라온다)
  //  ② 사진이 그 선에서 위아래로 열리면 덩어리 1은 열린 윗변을, 덩어리 2는 아랫변을 따라 갈라지고 좌·우 끝으로 벌어진다(모바일은 가운데 그대로 위·아래)
  //  ③ 하강(T_HOLD~T_MOVE, 모바일은 크로스페이드): 배율 S → 1, 원래 제목 자리로 모여 한 줄이 된다. 덩어리 2는 줄어드는 프레임 오른쪽으로 비켜 올라간다
  // 반환: 아이브로우·리드·컨트롤 대기 여부(.is-dock-wait)
  function relayApply(t, y, Fx, Fy, Fs) {
    const n = rl.nat, rs = revealState, compact = m.compact;
    const rv = rs.on ? rs.rv : 0, oy = rs.on ? rs.oy : .1, ox = rs.on ? rs.ox : .5;
    const L = Fx - Fs * m.W / 2, R = Fx + Fs * m.W / 2, top = Fy - Fs * m.H / 2, bot = Fy + Fs * m.H / 2;
    const T = top + Fs * m.H * oy * (1 - rv), B = bot - Fs * m.H * (1 - oy) * (1 - rv);   // 보이는 사진의 윗변·아랫변(열리기 전엔 둘 다 접점 선)
    let kx, ky, S, wait;
    if (!compact) {
      const p = clamp((t - T_HOLD) / (T_MOVE - T_HOLD));
      ky = easeInOut3(clamp((p - .04) / .78));   // 세로가 먼저 모이고
      kx = easeInOut3(clamp((p - .14) / .86));   // 가로는 끝에 맞춰 붙는다
      S = lerp(rl.S, 1, Math.max(easeLand(p), ky));   // 가로로 붙기 전에 원래 크기 → 두 덩어리가 겹치지 않고 띄어쓰기 자리에 맞물린다
      wait = p < .8;
    } else {
      const k = easeInOut3(clamp((t - .08) / .72));   // 모바일 크로스페이드(u: .2~.9)와 같은 박자
      S = lerp(rl.S, 1, k); kx = ky = k;
      wait = k < .85;
    }
    const spread = easeOut(rv);
    const vis = [];
    for (let i = 0; i < 2; i++) {
      const w = n[i].w * S, h = n[i].h * S;
      let fx;
      if (compact) fx = i ? R - RL_IN * rl.px - w : L + RL_IN * rl.px;   // 모바일도 데스크톱처럼 대각(왼쪽 위 · 오른쪽 아래)
      else {
        const cs = clamp(L + ox * Fs * m.W, w / 2 + 16 * rl.px, m.cw - w / 2 - 16 * rl.px);   // 쌓인 상태는 리본 접점 x에 가운데(화면 안으로)
        fx = lerp(cs - w / 2, i ? R - w : L, spread);
      }
      // 모바일: 바로 위에 1위 폰이 붙어 있어 프레임 밖 위쪽엔 빈 칸이 없다 → 열리는 사진의 안쪽 위·아래 가장자리에 흰 글자로 앉는다
      const gp = RL_GAP * rl.px, ip = RL_IN * rl.px;
      const fy = compact ? (i ? B - ip - h : T + ip) : i ? B + gp : T - gp - h;
      const nx = n[i].x, ny = n[i].y - y;
      // 모이는 목표: 데스크톱은 '줄어드는 프레임 기준' 원래 자리(카드 대비 상대 위치) → 프레임 위로만 내려앉고 사진 위를 지나지 않는다. 끝(p=1)에선 프레임 = 카드라 원래 자리와 같다
      const gx = compact ? nx : Fx + (nx - m.tileCx), gy = compact ? ny : top + (n[i].y - (m.tileCy - m.th / 2));
      let x = lerp(fx, gx, kx);
      const yy = lerp(fy, gy, ky);
      if (i && !compact && ky > 0 && ky < 1) {   // 덩어리 2가 프레임 높이를 지나는 동안은 오른쪽 가장자리 밖으로 비켜 간다(사진 위로 지나가지 않게)
        const ov = clamp((Math.min(bot, yy + h) - Math.max(top, yy)) / h);
        if (ov > 0) x = lerp(x, Math.max(x, R + 14 * rl.px), ov);
      }
      const dx = x - nx, dy = yy - ny;
      const tf = Math.abs(dx) < .3 && Math.abs(dy) < .3 && S < 1.0005 ? '' : `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${S.toFixed(4)})`;
      if (tf !== rl.tf[i]) { rl.parts[i].style.transform = tf; rl.tf[i] = tf; }
      vis.push(yy);
    }
    const will = t < 1 && y > m.yS - m.vh * 2.5;
    if (will !== rl.will) { rl.parts.forEach((p) => { p.style.willChange = will ? 'transform' : ''; }); rl.will = will; }
    let op = '';
    if (compact) { const a = clamp((rv - .3) / .45); op = a >= 1 || kx > 0 ? '' : a.toFixed(3); }   // 사진이 충분히 열린 뒤 나타난다
    if (op !== rl.op) { rl.parts.forEach((p) => { p.style.opacity = op; }); rl.op = op; }
    const photo = compact && kx < .04;   // 사진 위(흰 글자) → 모이기 시작하면 크림 위(원래 잉크색, css 전환 .35s)
    if (photo !== rl.photo) { section.classList.toggle('is-relay-photo', photo); rl.photo = photo; }
    // 데스크톱: 아래 덩어리가 화면 아래 8%선 위로 들어오는 순간(모바일: 사진이 30% 열린 순간) 두 덩어리가 빈 칸에서 굴러 들어온다(1회). 다시 내려가면 원문으로 되돌려 둔다
    const shown = compact ? rv > .3 || kx > 0 : vis[1] < m.vh * .92;
    if (shown !== rl.shown) {
      rl.shown = shown;
      rl.parts.forEach((p, i) => (shown ? rollText(p, rl.texts[i], { from: '', duration: 420, stagger: 34, maxTotal: 720 }) : rollText(p, rl.texts[i])));
    }
    return wait;
  }

  // 교체 루프: 180ms 동안 swapF를 목표(0|1)로 선형 이동하며 매 프레임 apply로 값을 쓴다. 목표에 닿으면 멈춘다
  function swapTick(ts) {
    swapRaf = 0;
    if (consumed || !m) return;
    const dt = swapPrev ? ts - swapPrev : 16;
    swapPrev = ts;
    const step = dt / (MASKISH && !phoneMq.matches ? SWAP_D_MS : SWAP_MS);
    swapF = swapTo > swapF ? Math.min(swapTo, swapF + step) : Math.max(swapTo, swapF - step);
    apply(lastT, lastY);
    if (swapF !== swapTo && !swapRaf) swapRaf = requestAnimationFrame(swapTick);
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
      const arc = Math.min(narrow ? 4 : m.cw * .024, a * a * m.cw * .004);   // (|d|²) × 0.4vw 만큼 위로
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
  function hideUntilAway() {
    if (typeof IntersectionObserver !== 'function') return;
    frame.style.opacity = '0';
    const io = new IntersectionObserver(([e]) => {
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

  // 펼침 도중/직후 되감김(소비 전): 덱으로 즉시 되돌려 역방향도 같은 장면이 된다
  function unfan() {
    fanned = false; fanDone = false;
    token++;
    anims.forEach((a) => a.cancel());
    anims = [];
    section.classList.add('is-deck');
    section.classList.remove('is-fanning');
  }

  // 리본 끝 걷어 들이기: 홀드 동안 빌보드는 화면에 고정인데 리본(문서)은 올라가서, 빌보드 밑에 숨어 있던 끝(round cap)이
  // 빌보드가 떠날 때 '띡 끊긴 선'으로 드러난다. 끝을 빌보드 이동 구간 동안 길이로 되감아 화면 위 밖(-0.6 x 굵기)까지 걷어 들인다.
  // y·t만의 순수 함수(되감으면 그대로 되돌아온다). 새 레이어·장식 없음 — ribbon.setCap(상한)만 쓰므로 타일 flush 경로 그대로.
  function trimRibbon(t, y, consumedNow) {
    if (!ribbon || typeof ribbon.setCap !== 'function') return;
    if (H_) {   // H: 사진이 아래서 올라오기 전에 리본이 먼저 화면 위로 말려 올라가 크림 배경만 남긴다(스크롤 y 기준 순수 함수 → 되감으면 그대로 되돌아옴)
      const qh = consumedNow && t < 1 ? 0 : easeInOut(clamp((y - (m.yS - m.vh * .62)) / (m.vh * .62)));
      if (qh <= 0) { ribbon.setCap(Infinity, 0); return; }
      ribbon.setCap(lerp(ribbon.total, Math.min(ribbon.total, ribbon.lengthAtY(y - ribbon.stroke * .6)), qh), 0);
      return;
    }
    if (AD_OUT === 'g' && !m.compact) { ribbon.setCap(Infinity, 0); return; }   // G(데스크톱): 리본이 전광판 뒤로 이어지므로 걷지 않는다
    const a = FG ? 0 : m.compact && !CD ? .2 : T_HOLD, b = FG ? .5 : m.compact && !CD ? .7 : T_MOVE;
    // 소비(펼침 끝) 뒤 되감기: 프레임이 제자리라 끝은 다시 가려진다 -> 도킹이 완전히 끝난 구간(t>=1)에서만 유지
    const q = consumedNow && t < 1 ? 0 : easeInOut(clamp((t - a) / (b - a)));
    if (q <= 0) { ribbon.setCap(Infinity, 0); return; }
    const top = Math.min(ribbon.total, ribbon.lengthAtY(y - ribbon.stroke * .6));
    // 둥근 끝이 보이지 않게 끝점 둘레를 알파로 녹인다(굵기 유지, 투명도만). 빌보드에 가려진 초반엔 q가 작아 거의 0
    // D: 끝점을 알파로 녹이면(페더) 보라 리본 위에 크림색 후광 얼룩이 생겨서(마스크로 열린 사진 위쪽) 둥근 끝을 그대로 걷어 들인다(fade 0). C·A는 기존 그대로
    ribbon.setCap(lerp(ribbon.total, top, q), MASKISH ? 0 : Math.min(1, q * 5));
  }

  function update(_p, info) {
    if (!m) return;
    try {
      // 실제 scrollY 기준(보간값 아님): 프레임이 문서와 함께 네이티브로 움직이므로 같은 값이어야 화면 고정이 밀리지 않는다
      const y = Number.isFinite(info.actualY) ? info.actualY : info.y;
      const t = clamp((y - m.yS) / m.R);
      trimRibbon(t, y, consumed);
      if (consumed) return;
      if (!primed) {
        primed = true;
        if (t >= 1) { finish(); return; }   // 이미 지나간 위치로 복원/진입: 연출 없이 최종 상태
      }
      lastT = t;
      apply(t, y);
      reveal();   // 첫 적용이 끝난 뒤에 프레임을 보인다(줌 구간에서 새로고침하면 원본이 잠깐 보였다 바뀌던 것 방지)
      if (t >= 1 && !fanned) {
        // 빠른 스크롤·점프로 스테이지 절반 이상이 이미 화면 위로 지나갔으면 펼침은 아무도 못 본다 → 최종 상태
        if (y > m.stageMid) { finish(); return; }
        fan();
      } else if (fanned && !fanDone && y > m.stageMid + m.vh * .5) { finish(); return; }   // 펼치는 중 스테이지를 지나쳐 버림
      else if (fanned && t < T_MOVE) unfan();   // 프레임이 다시 타일 위를 완전히 덮는 지점까지 되감으면 덱으로
      settle();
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
