// 후반부 전환 ① 전광판 -> #fans 축소 도킹(스크럽) + 「갈라진 제목」  ② 영상 카드 덱 -> 부채 펼침 -> 마퀴 이어짐
// - 진행원은 scroll.js 하나(onSection 콜백의 actualY = 실제 scrollY). 새 scroll 리스너·pin 없음. 문서 좌표는 onMeasure에서만 읽어 캐시한다.
// - ①은 원본 [data-reward-frame]에 개별 `transform`/`opacity`/`clip-path`만 쓴다(리본이 측정하는 씬 박스·scale/translate 속성은 건드리지 않음).
//   프레임은 끝까지 1배 이하(확대·화면 꽉 채움 없음): 화면 가운데에 잠시 머물렀다가(T_HOLD) 줄어들며 같은 장소(NYC) 영상 카드 자리로 내려앉는다(T_MOVE).
//   마지막 구간은 크로스페이드(프레임 opacity 1->0, 도킹 타일 opacity 0->1). 모바일·터치 태블릿은 축소 없이 크로스페이드만.
// - 제목 「갈라진 제목」(데스크톱·마우스): #fans 실제 제목을 두 덩어리(.c-relay__p)로 나눠, 사진이 열리는 선 위·아래에 서 있다가 좌상·우하로 갈라지고
//   축소·하강에서 다시 붙어 카드 위 제목 자리에 앉는다(relayApply). 사진 열림·물러남은 scroll.js renderDock(리본 스크럽) → revealState로 받는다.
//   모바일·터치(크로스페이드 경로)는 사진 위에 글자를 띄우지 않는다: 제목은 원래 자리에 숨어 있다가 착지 즈음 줄 마스크로 오른다(.is-mask, css/dock.css).
// - ②는 도킹이 끝날 때 1회: 슬라이드의 개별 translate/rotate/scale/opacity를 WAAPI로(마퀴 트랙 transform과 분리).
// - 마퀴는 펼침이 끝날 때까지 paused(.is-intro). 시작 위상은 도킹 칸이 가운데 오도록 애니메이션 currentTime으로 맞춘다
//   (keyframes를 바꾸지 않아 루프 이음새가 생기지 않고, reel.js의 포커스 이동 계산도 그대로 유효).
// - 한 번 끝나면(마퀴 시작) 소비된다: 이후엔 리워드가 원래 자리에서 보통 스크롤. 머묾 전·제목이 화면 밖인 자리까지 되감으면 다시 걸린다(canRearm).
// - reduced-motion·영상 재생 중·포커스 진입·오류: 연출 없이 최종(정적) 상태.
import { TIP, revealState } from './scroll.js';
import { EASE } from './ease.js';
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
const DOCK_MEDIA = 'nyc-times-square';     // 도킹 칸(데스크톱): 전광판 사진과 같은 장소의 영상 카드

// 진행 구간(스크롤 t 0..1): 화면 가운데 머묾 -> 축소·이동 -> 크로스페이드.
// 크로스페이드는 짧게(.92~1): 전광판 사진과 카드 포스터가 다른 컷이라 오래 겹치면 이중 노출로 읽힌다(designer DETAIL-BB-A §8)
const T_HOLD = .30, T_MOVE = .92;
// 교체(A-M3, 12-25): 스크롤 진행에 묶으면 휠 한 칸(≈100px)에 .92→1이 지나 한 프레임 만에 사진이 바뀌었다 →
// 착지(T_MOVE) 뒤 문턱을 넘는 순간 .25s 시간 크로스페이드(되감으면 같은 길로). 문턱 사이 히스테리시스로 경계 들락날락 없음
const SWAP_ON = .95, SWAP_OFF = .93, SWAP_MS = 250;
// B3(12-25) 폰: 사진이 화면에 다 들어온 순간부터 가운데 붙어 있는 동안(t 0 → T_PAN)까지 스크롤만큼 왼쪽 끝 → 오른쪽 끝(scrub). 그 뒤 데스크톱과 같은 문법으로 카드 칸에 내려앉는다
// (예전: 1.6s 시간 팬 + 제자리 크로스페이드 → 끝에서 사진이 하얗게 바래 빈 프레임이 남았다 · A-M2).
// PAN_X = 이미지 상자 폭 2133.33 − viewBox 900(SVG 사용자 단위, style.css ≤767과 같은 값).
// v2: 리워드 아래 여백(45svh)은 걷었다 — 되감을 때 릴과 전광판 사이, 착지 직전에 크림 빈칸이 보였다. 머묾은 원래 도킹 구간(프레임 중심 → 카드 칸) 안에서 소화하고,
//   팬은 프레임이 화면에 다 들어오는 순간(아랫변 98%)부터 시작해 길이를 번다 → 390×844 팬 ≈ 360px(그중 머묾 ≈ 190) · 착지 ≈ 170px · 그동안 아래엔 영상 섹션이 바로 붙어 있다
const T_PAN = .5, PAN_X = 1233.33;
const FAN_MS = 650, FAN_STAGGER = 55, FAN_BACK = .6;
// 제목 덩어리(1920 기준 px, 실제 값은 × px = 1920 초과 비례 · css --px와 같은 규칙):
//  GAP_T·GAP = 위·아래 덩어리와 사진 가장자리 간격(위는 디센더 p가 사진에 붙어 보여 더 띄운다 → 글자 기준 위 18 / 아래 24) · SIDE = 화면 좌우 최소 여백 · DODGE = 아래 덩어리가 줄어드는 사진 오른쪽을 비켜 갈 간격
//  NAV = 위 덩어리 윗변 최소 화면 y(고정 내비 아래) · FOOT = 아래 덩어리 아랫변 최소 화면 아래 여백 · BIG = 큰 상태 목표 글자 크기 [최소, 최대]
const RL = { GAP_T: 16, GAP: 10, SIDE: 16, DODGE: 14, NAV: 88, FOOT: 16, BIG: [72, 136] };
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
  if (!scene || !frame || !section || !carousel || !stage || !track || !main) { reveal(); return; }
  if (typeof scroll?.onSection !== 'function' || typeof scroll?.onMeasure !== 'function') { reveal(); return; }
  const slides = [...track.children];
  if (slides.length < 4) { reveal(); return; }

  const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
  const compactMq = matchMedia('(pointer: coarse), (max-width: 767px)');
  const phoneMq = matchMedia('(max-width: 767px)');
  const panImg = frame.querySelector('.c-reward__vector image');   // B3 폰 팬 대상(SVG <image>)
  if (reduceMq.matches) { reveal(); return; }   // 정적 최종 상태(CSS 기본값)

  let m = null;               // 측정 캐시(문서 좌표)
  let dockSlide = null;
  let inited = false, primed = false, consumed = false;
  let fanned = false, fanDone = false, token = 0, anims = [];
  let lastT = 0;
  const last = { tf: null, op: null, zoom: null, will: null, tile: null, tileTf: null, wait: null, clip: null, swap: null, pan: null };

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

  // 갈라진 제목 인라인 상태를 비운다(모바일 경로로 바뀔 때 · 연출 끝). 덩어리 글자는 원문으로 즉시(굴리던 중이면 마무리)
  function clearRelay() {
    if (!rl) return;
    rl.parts.forEach((p, i) => { p.style.transform = ''; p.style.willChange = ''; p.classList.remove('is-halo'); rollText(p, rl.texts[i]); });
    Object.assign(rl, { shown: [false, false], tf: ['', ''], will: false, tone: ['', ''], hd: '' });
    head.style.removeProperty('--rl-dy');
    head.style.position = ''; head.style.zIndex = '';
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
      // 폰 제외(폰은 스와이프 시작 칸 = reel.js의 2번 카드와 맞춘다): 같은 장소 카드로 도킹. 왼쪽이 비지 않는 첫 복제본
      if (!phoneMq.matches) {
        const same = slides.map((s, i) => (s.querySelector('[data-video*="' + DOCK_MEDIA + '"]') ? i : -1)).filter((i) => i >= 0);
        const pick = same.find((i) => center - lefts[i] <= 0) ?? same[same.length - 1];
        if (pick !== undefined) { k = pick; x = center - lefts[k]; }
      }
      const phase = clamp(-x / loop, 0, .9999);

      const compact = compactMq.matches;
      const pan = phoneMq.matches && !!panImg;   // 폰: 가운데 머묾 팬 + 카드 착지(데스크톱 문법). 터치 태블릿은 예전 크로스페이드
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
      const yS = Math.max(cy - vh * .5, dockY);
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
        dockSlide.style.opacity = ''; dockSlide.style.translate = ''; dockSlide.style.transition = '';
        last.tile = last.tileTf = last.swap = null;
      }
      dockSlide = slides[k];
      dockSlide.classList.add('is-dock');

      // 제목 방식: 데스크톱·마우스 = 갈라진 제목(relay) · 모바일·터치 = 줄 마스크(mask). 회전·창 크기로 경로가 바뀌면 여기서 다시 고른다
      const relay = !!rl && !compact;
      if (rl && !relay && m?.relay) clearRelay();
      if (relay) maskOn = false;
      m = { cw, vh, px, W, H, cut, cx, cy, tileCx, tileCy, tw, th, tileR, stageMid, sEnd, yS, yE, R: Math.max(1, yE - yS), compact, relay, k, phase, items, aMax, pan, hold: pan ? T_PAN : T_HOLD };
      if (pan) { m.p0 = Math.min(cy + H / 2 - vh * .98, yS - 1); m.p1 = yS + T_PAN * m.R; }   // 팬 시작(프레임 아랫변이 화면 98%) · 끝(머묾 끝)
      last.wait = null;   // 좌표가 바뀌었으니 대기 판정 다시
      if (relay && hr) {
        // 덩어리의 원래 자리(문서 좌표, transform 무관한 offset*) · 큰 배율 S(머묾 상태 프레임 위·아래 빈 칸과 내비에 맞춘다)
        const hx = hr.left, hy0 = hr.top + sy;
        rl.nat = rl.parts.map((p) => ({ x: hx + p.offsetLeft, y: hy0 + p.offsetTop, w: p.offsetWidth, h: p.offsetHeight }));
        const fs = parseFloat(getComputedStyle(rlTitle).fontSize) || 48;
        const T0 = cy - yS - H / 2, B0 = T0 + H;   // 머묾 상태 프레임 위·아래(화면)
        const [a, b] = rl.nat;
        const big = clamp(cw * .075, RL.BIG[0] * px, RL.BIG[1] * px);
        rl.S = Math.max(1, Math.min(big / fs, (T0 - (RL.GAP_T + RL.NAV) * px) / a.h, (vh - (RL.FOOT + RL.GAP) * px - B0) / b.h, W / Math.max(a.w, b.w)));
      }

      // 마퀴 시작 위상(아직 안 돌고 있을 때만). 일시정지 중에도 currentTime 설정은 유지된다.
      if (anim && loopMs) anim.currentTime = phase * loopMs;

      if (!inited) {
        inited = true;
        section.classList.add('is-deck', 'is-dock-wait');
        carousel.classList.add('is-intro');
        frame.classList.add('is-dock-live');   // 연출 동안 그림자 filter 전환(0.5s blur 애니메이션) 끔
      }
      frame.classList.toggle('is-pan-scrub', pan);   // style.css: 시간 팬(.is-panned) 끄고 인라인 이동만
      if (rl) {
        // css/dock.css — is-relay: 대기 중에도 제목(덩어리)은 보이고 아이브로우·리드·컨트롤만 숨는다 / is-mask: 제목도 줄 마스크 아래에 숨어 있다
        section.classList.toggle('is-relay', relay);
        section.classList.toggle('is-mask', !relay);
        if (relay) { head.style.position = 'relative'; head.style.zIndex = '5'; }   // 덩어리 위치 기준 · 끌어올린 제목이 전광판(.c-flow) 위에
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
    frame.style.transform = ''; frame.style.opacity = ''; frame.style.willChange = ''; frame.style.clipPath = ''; frame.style.transition = '';
    if (panImg && frame.classList.contains('is-pan-scrub')) panImg.style.transform = `translateX(${-PAN_X}px)`;   // 소비 뒤 제자리 = 팬 끝(오른쪽)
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
  // y = 실제 scrollY. 진행 t와 화면 고정 항을 같은 값으로 계산해야 빠른 스크롤에서도 프레임이 화면에 붙어 있다
  function apply(t, y) {
    let tf = '', op = '', tile = '0', tileTf = '', clip = '', wait = t < 1, swap = false;
    let Fx = m.cx, Fy = m.cy - y, Fs = 1, Fo = 1, Fc = 0;   // 프레임 화면 중심·배율·불투명도·위아래 잘림(스케일 전 px) — 제목 덩어리가 따라간다
    if (t > 0) {
      if (m.compact && !m.pan) {
        // 터치 태블릿: 축소 없이 opacity + 소량 translateY 크로스페이드. 전광판이 다 사라지기 전에 타일이 나타나 빈 화면이 없게 겹친다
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
        // (아직 아래에 있는 칸을 향해 프레임이 먼저 툭 떨어져 위가 비던 것 방지 = '그 자리에서 카드가 됨')
        const p = clamp((t - m.hold) / (T_MOVE - m.hold));
        const u = easeLand(p), s = lerp(1, m.sEnd, u), w = p * p;
        // 줄어드는 동안 모서리를 카드 반경으로, 위아래는 비율 차의 반씩 잘라(스케일 전 좌표라 반경은 /s). 착지 순간 카드와 같은 크기·모양 → 윤곽은 그대로, 안쪽 그림만 바뀐다
        Fc = u * m.cut / 2;
        if (u > 0) clip = `inset(${Fc.toFixed(2)}px 0 round ${(u * m.tileR / s).toFixed(2)}px)`;
        const tx = w * (m.tileCx - m.cx);
        const ty = (1 - w) * (y - m.yS) + w * (m.tileCy - m.cy);
        tf = `translate3d(${tx.toFixed(2)}px,${ty.toFixed(2)}px,0) scale(${s.toFixed(5)})`;
        Fx = m.cx + tx; Fy = m.cy + ty - y; Fs = s;
        // 교체(A-M3): 착지한 뒤 문턱을 넘으면 .25s 시간 크로스페이드 — 카드가 먼저 깔리고(0s) 프레임은 뒤따라 걷힌다(.06s 늦게)
        swap = last.swap ? t >= SWAP_OFF : t >= SWAP_ON;
        op = swap ? '0' : '';
        tile = swap ? '1' : '0';
      }
    }
    if (m.relay && rl.nat) wait = relayApply(t, y, Fx, Fy, Fs, Fc);
    else if (rl) {
      // 모바일 줄 마스크: 사진이 거의 걷히고 카드가 깔린 뒤 오른다 · 되감으면 숨는다
      maskOn = m.pan ? (maskOn ? t >= SWAP_OFF : t >= SWAP_ON) : (maskOn ? t >= MASK_OFF : t >= MASK_ON);   // 폰(착지 경로): 카드 교체와 같은 문턱
      wait = !maskOn;
    }
    const zoom = last.zoom ? t > 0 : t > .01;   // 히스테리시스: 켜는 문턱 .01 · 끄는 문턱 0 (모바일 CTA가 문턱에서 들락날락하지 않게)
    const will = t < 1 && y > m.yS - m.vh * .3;
    if (tf !== last.tf) { frame.style.transform = tf; last.tf = tf; }
    if (op !== last.op) { frame.style.opacity = op; last.op = op; }
    if (clip !== last.clip) { frame.style.clipPath = clip; last.clip = clip; }
    if (zoom !== last.zoom) { frame.classList.toggle('is-zooming', zoom); last.zoom = zoom; }
    if (will !== last.will) { frame.style.willChange = will ? 'transform, opacity' : ''; last.will = will; }
    if (swap !== last.swap) {
      // 교체 방식일 때만 시간 전환을 건다(터치 태블릿 크로스페이드는 스크롤 직결 그대로)
      const z = !m.compact || m.pan;
      frame.style.transition = z ? `opacity ${SWAP_MS}ms var(--ease-flow) ${swap ? 60 : 0}ms` : '';
      dockSlide.style.transition = z ? `opacity ${SWAP_MS}ms var(--ease-flow) ${swap ? 0 : 60}ms` : '';
      last.swap = swap;
    }
    if (m.pan) {
      // B3: 가운데 머묾 동안 스크롤만큼 왼쪽 → 오른쪽(이동만, 확대 없음). 머묾 전(t 0)은 왼쪽 끝 = 되감으면 같은 길로 돌아온다
      const px = (-PAN_X * easeInOut3(clamp((y - m.p0) / (m.p1 - m.p0)))).toFixed(1);
      if (px !== last.pan) { panImg.style.transform = `translateX(${px}px)`; last.pan = px; }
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
        // 덩어리 2: 목표는 '지금 덩어리 1 바로 옆 줄 자리'(원래 간격 × 현재 배율) → 배율이 남아 있어도 띄어쓰기가 먹히지 않는다(붙어 'possibleby' 되던 것).
        //  길: 프레임 오른쪽 바깥(R + DODGE)으로 비스듬히 나가며 올라가고(ky2) → 프레임 윗변을 넘은 뒤 왼쪽으로 미끄러져 덩어리 1 옆에 붙는다(kx2).
        const ky2 = easeInOut3(clamp((p - .02) / .66)), kx2 = easeInOut3(clamp((p - .5) / .5));
        const lx = x1 + (nx - n[0].x) * S, ly = y1 + (ny - (n[0].y - y)) * S;
        const side = Math.min(R + RL.DODGE * px, m.cw - RL.SIDE * px - w);   // 좁은 화면(마우스 768 등): 화면 밖으로 나가지 않게 오른쪽 여백에서 멈춘다(그땐 프레임 가장자리에 걸칠 수 있다 → 후광)
        yy = lerp(fy, ly, ky2);
        x = lerp(lerp(fx, Math.max(fx, side), easeOut(clamp(ky2 / .45))), lx, kx2);
        const ov = clamp((Math.min(bot + gp, yy + h) - Math.max(top - gp, yy)) / h);   // 프레임 높이(± 간격)와 겹치는 비율: 겹치는 동안은 바깥에 머문다
        if (p > 0 && ov > 0 && kx2 < 1) x = lerp(x, Math.max(x, side), ov);   // 모일 때만(머묾 전엔 아랫변 오른끝에 그대로)
      }
      const dx = x - nx, dy = yy - ny;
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
    // 아이브로우·리드는 제목과 한 덩어리로 내려온다(--rl-dy, css/dock.css): 착지 전에 먼저 떠서 제목과 겹치던 것 방지. 착지에서 0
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
    const n0 = rlBase.parts[0].getBoundingClientRect();
    if (n0.top < m.vh) return false;   // 원래 제목이 아직 화면 안
    const oy = revealState.on ? revealState.oy : .1;
    return (m.cy - y) - m.H / 2 + m.H * oy - n0.height * 3 > m.vh;   // 쌓인 덩어리 1(배율 포함 여유)도 화면 아래 밖
  }
  function rearm() {
    awayIo?.disconnect(); awayIo = null;
    frame.style.opacity = ''; frame.style.transition = '';
    consumed = false; primed = true; inited = false; fanned = false; fanDone = false; lastT = 0; token++;
    Object.keys(last).forEach((k) => { last[k] = null; });
    rl = makeRl();
    layout();
    // 폰(스와이프 칸): 사용자가 넘겨 둔 칸을 도킹 칸(2번 카드)으로 되돌린다 — 화면 밖이라 보이지 않는다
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
    const a = m.compact && !m.pan ? .2 : m.hold, b = m.compact && !m.pan ? .7 : T_MOVE;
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
      trimRibbon(t, y, consumed);
      if (consumed) return;
      if (!primed) {
        primed = true;
        if (t >= 1) { finish(); return; }   // 이미 지나간 위치로 복원/진입: 연출 없이 최종 상태
      }
      lastT = t;
      apply(t, y);
      reveal();   // 첫 적용이 끝난 뒤에 프레임을 보인다(연출 구간에서 새로고침하면 원본이 잠깐 보였다 바뀌던 것 방지)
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
