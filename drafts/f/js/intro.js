// 시안 인트로 "sky" — 영상은 참고만, 유픽 버전. 인트로 = 히어로의 시작(한 장면으로 이어진다).
//
// 타임라인(초, t0 = 하늘 배경 CSS 애니메이션 시작 기준). 전역 배율 PACE(아래)로 한 번에 느긋하게/빠르게 조절한다. 아래는 PACE 1.1 + 로고 머묾 0.4s 기준 값(데스크톱)
//   0.00~0.22  라벤더-블루 하늘(CSS 그라데이션), 카메라가 살짝 위로 흐르는 드리프트(CSS 1.76s = 1.6 x PACE, 첫 페인트부터)
//   0.22~1.60  [낙하] 빛나는 흰 u가 거의 수직(~4°)으로 낙하. 뒤로 굵은 한 줄 꼬리 리본(피치→코랄→라벤더핑크)과 큰 따뜻한 글로우가 따라붙고,
//              독립 곡선 유성(파스텔 5개, 머리는 4방향 반짝 별·캡슐 띠)과 점 별·십자 빛줄기 반짝 별이 흩어져 흐른다
//   0.99~2.0   핑크·라벤더 뭉게구름이 낙하 끝 무렵 아래에서 올라온다(최대 불투명 .85 = 빈 화면으로 안 덮는다)
//   1.43~1.76  하늘 레이어가 구름 사이로 페이드아웃 → 히어로 자체 배경(새벽빛 하늘 + 하단 구름 + 반짝이)이 드러난다. 배경은 걷히지 않고 그대로 히어로 배경
//   1.60~1.74  U 글로우가 가운데서 스프링으로 커지고(꼬리 겹쳐 옅어짐) → 1.74~1.98 회전하며 작아져 점으로(canvas)
//   1.94~2.7   점이 톡 눌렸다 튀며 부드러운 라벤더-화이트 빛 번짐 2겹(WAAPI, 링·방울 없음), 1.98~2.53 흰 "upick" 글자 순차 젤리 팝(u→p→i→c→k 0.033s 간격, 스프링). 태그라인 없음(사용자 결정 12-12)
//   2.53~2.93  [로고 머묾 0.4s] 완성된 로고가 가만히 선다(빛 번짐 여운 + GL 부팅 재개)
//   2.93~3.22  핸드오프: P·I·C·K가 반짝이듯 위로 흩어지며 사라짐(0.21s), u는 0.08s 뒤 가운데로 이동 + 흰색 → 브랜드 그라데이션(배경은 이미 히어로 그대로)
//   3.22       cover(): 같은 자리·크기의 3D 젤리 U로 교체 → 회전·호버 → 착지(elastic, ≈3.92s) → 오브·제목 글자 팝·내비 낙하·스토어(기존 연출), 종료 ≈4.6s(모바일 ≈4.5)
// 히어로 → 다음(커튼·U 하강·착지·리본·모바일 바톤)은 건드리지 않는다: 인트로가 끝나면 젤리 U는 홈 포즈에서 일반 pose(y)로 이어진다.
//
// 구조
// - 재생 여부: index.html head 인라인 스크립트가 첫 페인트 전에 html.intro-on을 붙인다(매 방문 재생. 생략 = 해시 딥링크·reduced-motion, 개발용 ?intro=0/1).
//   reduced-motion이면 오버레이를 제거하고 노을 히어로 최종 상태로 바로(히어로 배경·반짝이는 정적 HTML/CSS라 인트로와 무관하게 존재).
// - DOM 연출은 전부 WAAPI(transform/opacity·개별 translate)로 mount 때 한꺼번에 예약(절대 시각 delay). 하늘만 CSS 애니메이션 → JS 도착 전에도 돈다.
// - 캔버스(리본·스파크·U 글로우)는 rAF 한 루프 안에서 draw(t). bEnd 이후 숨김. DPR 상한 데스크톱 2 / 모바일 1.5. 글로우는 mount 때 한 번 구운 스프라이트를 drawImage(매 프레임 shadowBlur·filter 없음).
//   이산 이벤트(히어로 준비·핸드오프·덮기·출렁임·끝)도 같은 rAF 루프가 시각만 본다. GSAP 불필요.
// - 스킵 없음(사용자 결정): 인트로 동안 휠·터치 이동·스크롤 키는 preventDefault로 막고(overflow 잠금 없음 = CLS 0) 끝나면 즉시 리스너를 뗀다.
//   스크롤바 드래그는 막을 수 없다 → scrollY가 바뀌어도 그대로 두고 계속 재생(끝나면 히어로가 그 y에서 이어진다).
//   리사이즈 = 재측정만. 탭 숨김 = 전체 일시정지(t0를 숨긴 시간만큼 민다) → 돌아오면 이어 재생.
//   안전장치만 강제 종료: 덮기가 cap(5.0s)까지 안 되면(느린 기기·늦은 JS) 오버레이를 걷고 최종 상태.
// - 끝(같은 프레임): 오버레이 제거·html.intro-on 해제·애니메이션 cancel(최종값 = 원래 CSS 값)·리스너 해제·젤리 U 일반 모드·relayout,
//   그리고 main.js가 미뤄 둔 mountMotion, bento iframe(upick:intro-end 이벤트) 시작.

const B = ['#FF9B63', '#FF6F8E', '#E96AB4', '#B99BF2'];
const INK = '#1B1030';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const SCROLL_KEYS = new Set([' ', 'Spacebar', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End']);
const mark = (name, startTime) => { try { performance.mark(name, startTime === undefined ? undefined : { startTime }); } catch {} };

// GSAP elastic.out(amp, period)과 같은 식
function elasticOut(a, p) {
  const s = p / (2 * Math.PI) * Math.asin(1 / a);
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : a * 2 ** (-10 * t) * Math.sin((t - s) * 2 * Math.PI / p) + 1);
}
const linearOK = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
const toEasing = (fn, fallback) => (linearOK ? `linear(${Array.from({ length: 41 }, (_, i) => +fn(i / 40).toFixed(3)).join(', ')})` : fallback);
const E_POP = toEasing(elasticOut(1, 0.5), 'cubic-bezier(.34,1.56,.64,1)');    // 제목 글자
const E_SOFT = toEasing(elasticOut(1, 0.6), 'cubic-bezier(.34,1.4,.64,1)');     // 오브·내비
const P2IN = 'cubic-bezier(.32,0,.67,0)', P2IO = 'cubic-bezier(.65,0,.35,1)', P3OUT = 'cubic-bezier(.25,1,.5,1)';
const E_LOGO = 'cubic-bezier(.22,.8,.3,1)';
const p2out = (t) => 1 - (1 - t) ** 3;
const el7 = elasticOut(1, 0.7);

// 로고 viewBox(11 5 626 308)와 U 글리프(getBBox 실측)
const LOGO = { x: 11, y: 5, w: 626 };
const XFADE = 0.09;   // 2D → 3D U 교체: 3D가 2D와 같은 정지 포즈로 머무는 시간(s, 실제 cover() 호출 시각 기준). 2D는 이 안(U_OUT)에 빠진다
// 2D U 퇴장: 페이드 없이 2프레임(33ms) 불투명 유지 뒤 컷(3D 점과 반투명으로 겹치는 프레임을 없앤다)
const U_OUT = { ms: 33, easing: 'steps(1, end)' };
const U_GLYPH = { cx: 76.85, cy: 137.23, bottom: 220.05, h: 165.65 };
// 3D 메시는 글리프보다 몸통이 크게 나온다: 2D·3D를 같은 포즈로 찍어 비교한 보정(배율 ×0.93 바닥 고정, x −0.9% 글리프 높이)
const U_FIT = { k: 0.93, x: -0.009 };

// u 글리프(= index.html #lg-u: 몸통 path + 점 circle). 캔버스용 Path2D. 글리프 bbox x 11.3~140.7 · y 54.4~220.05, 중심 (76, 137.23)
const U_D = 'M116.02,111.39c-13.61,0-24.63,10.24-24.63,22.88v25.73c0,7.88-6.9,14.3-15.39,14.3-8.49,0-15.4-6.41-15.4-14.29v-48.6c0-12.63-11.04-22.87-24.65-22.87-13.61,0-24.63,10.24-24.63,22.88v48.6c.01,33.1,29.03,60.03,64.68,60.03,35.66,0,64.66-26.94,64.66-60.05v-25.73c0-12.63-11.04-22.87-24.64-22.87Z';
const UC = { x: 76, y: 137.23, h: 165.65 };
const SPR = { w: 420, h: 460 };   // 글로우 스프라이트 크기(글리프 1배 = 높이 165.65 기준)

// 낙하 방향: 거의 수직(~4°). u·굵은 꼬리 리본·유성이 같은 흐름으로 위에서 아래로 떨어진다
const DIR = { x: Math.sin(0.07), y: Math.cos(0.07) };
// 독립 유성(레퍼런스 구조): 각자 위치·파스텔 색·굵기·길이·휘어짐(bend, 한 호)을 가진 곡선 꼬리 + 머리의 4방향 반짝 별(cap이면 별 없이 굵고 짧은 캡슐 띠로 화면 밖에서 들어옴).
// x = 시작 가로 비율(가운데 u 리본 열 밖, 좌우 균형), d = 시작 지연(시차), v = 속도 배율, wf = 굵기(H 비율), len = 꼬리 길이(H 비율), s = 별 크기, m = 모바일에도 표시
const MET = [
  { x: 0.12, d: 0.05, v: 1.0, c: [255, 170, 215], wf: 0.012, len: 0.42, bend: -0.07, s: 1.0, m: 1 },   // 핑크, 가는 호
  { x: 0.30, d: 0.32, v: 0.92, c: [168, 232, 206], wf: 0.02, len: 0.3, bend: 0.05, s: 1.0 },           // 민트, 중간
  { x: 0.72, d: 0.18, v: 1.08, c: [150, 205, 250], wf: 0.01, len: 0.5, bend: 0.09, s: 0.9, m: 1 },     // 하늘색, 가늘고 긴 호
  { x: 0.9, d: 0.42, v: 0.88, c: [255, 208, 160], wf: 0.036, len: 0.26, bend: 0.02, cap: 1, m: 1 },    // 피치 캡슐 띠(굵고 짧음)
  { x: 0.2, d: 0.62, v: 1.0, c: [202, 182, 250], wf: 0.016, len: 0.36, bend: -0.05, s: 0.85 },         // 라벤더
];
// 배경 반짝임(고정 위치, 천천히 깜빡임): 가운데 u 열 밖에 흩어짐.
// TW = 4방향 반짝 별 [x, y, 크기(H 비율), 빛줄기 여부] — 큰 것 몇 개만 십자 빛줄기, m = 모바일에도 표시
const TW = [
  [0.08, 0.2, 0.024, 1, 1], [0.86, 0.14, 0.03, 1, 1], [0.9, 0.62, 0.018, 1, 0],
  [0.2, 0.58, 0.012, 0, 1], [0.32, 0.1, 0.01, 0, 0], [0.7, 0.36, 0.011, 0, 1], [0.12, 0.84, 0.014, 0, 0], [0.78, 0.86, 0.012, 0, 1],
];
// 작은 점 별: 시드 고정 의사난수로 한 번 만들어 둔다(가운데 열 0.38~0.62는 비움)
const DOTS = (() => {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const out = [];
  while (out.length < 40) {
    const x = rnd(), y = rnd() * 0.9, r = 0.0016 + rnd() * 0.0024, ph = rnd() * 6.28;
    if (x > 0.38 && x < 0.62) continue;
    out.push([x, y, r, ph]);
  }
  return out;
})();

// 교체 뒤 3D U의 한 바퀴(2π → 0)는 위치·크기 진행(Th)보다 짧은 구간에서 끝낸다(배율). 옆모습(캡슐처럼 보이는 순간)이 짧아진다. 시작·끝 각도는 그대로(정면 = 2D u와 같은 포즈)
const SPIN_K = 0.65;
// 착지 출렁임 세기(jelly-hero uWob 임펄스 + 스웨이). 1이면 착지 뒤 ~0.5s 동안 몸통이 노멀 방향으로 부풀어 울퉁불퉁·넓적하게 눌려 보였다(사용자 피드백 12-12) → 말랑함만 남기게 약하게
const KICK = 0.55;
// 전역 페이싱: 이 값 하나로 인트로 시각표·WAAPI duration·캔버스 램프가 같이 늘고 준다(1 = 이전 속도). 착지 elastic 자체 길이(spin - land)와 히어로 등장 스프링은 말랑함 유지를 위해 배율을 안 탄다
const PACE = 1.1;
const HOLD = 0.4;   // 로고 완성 → 흩어짐 시작 사이 머무는 시간(s). PACE와 별개로 고정
const P = (s) => +(s * PACE).toFixed(3);   // 초
const Pms = (ms) => Math.round(ms * PACE); // 밀리초
// 시각표(초, t0 기준). 히어로 등장은 덮기(cover) 기준 상대값. 인트로 앞부분은 데스크톱·모바일 공통
// 낙하 구간은 길게 여유 있게, 뒤쪽(구름 상승 ↔ 글로우 수축 ↔ 빛 번짐 ↔ 글자 팝)은 겹쳐 압축. 글자 팝이 끝난 뒤 HOLD만큼 정적으로 머문 다음 흩어진다
const BASE = {
  skyIn: P(0.20), fallDur: P(1.25), cloudAt: P(0.90), swap: P(1.30), swapDur: P(0.30), bIn: P(1.45), bGrow: P(0.16), bShrink: P(1.58), bEnd: P(1.80), burst: P(1.76),
  logo: P(1.80), logoGap: P(0.03), popDur: P(0.38), fallDur2: P(0.26), fallGap: P(0.025), ufillDur: P(0.22),
};
const hand = BASE.logo + 4 * BASE.logoGap + BASE.popDur + HOLD;   // 글자 팝 완료 + 머묾 = 핸드오프 시작
const COMMON = {
  ...BASE,
  glResume: BASE.bEnd + 0.05,                // 캔버스가 끝난 직후 GL 부팅 재개 → 머묾 구간 동안 3D U가 준비된다(폴백 SVG U가 보이지 않게)
  // u 이동은 PICK이 조금 걷힌 뒤(+0.08s) 출발: 지나가는 u와 아직 옅어지는 p가 겹쳐 보이지 않게. 끝 = cover 그대로
  hand, fall: hand, move: [hand + 0.08, hand + BASE.fallDur2], ufill: [hand, BASE.ufillDur],
  cover: hand + BASE.fallDur2, cap: 5.0,
};
const DESK = { ...COMMON, land: 0.70, hover: 0.10, spin: 0.96, kick: 0.70, orb: 0.56, orbDur: 0.7, h1: 0.52, h1Gap: 0.018, nav: 0.56, store: 0.56 };
const MOB = { ...COMMON, land: 0.62, hover: 0.08, spin: 0.87, kick: 0.62, orb: 0.46, orbDur: 0.6, h1: 0.48, h1Gap: 0.04, nav: 0.46, store: 0.46 };

export function mountIntro({ jelly } = {}) {
  const html = document.documentElement;
  const overlay = document.querySelector('[data-intro]');
  const off = { active: false, done: Promise.resolve() };
  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  if (!html.classList.contains('intro-on') || !overlay || !jelly?.intro || reducedMq.matches) {
    overlay?.remove();
    html.classList.remove('intro-on');
    jelly?.intro?.end();
    return off;
  }
  html.classList.add('intro-run');   // css 안전장치(JS 없을 때 6.5s 자동 걷힘) 해제

  const mobile = matchMedia('(max-width: 767px)').matches;
  const T = mobile ? MOB : DESK;
  const q = (s) => overlay.querySelector(s);
  const sky = q('[data-intro-sky]');
  const fx = q('[data-intro-fx]');
  const cloudBox = q('[data-intro-clouds]');
  const burst = q('[data-intro-burst]');
  const logo = q('[data-intro-logo]');
  const chars = [...logo.querySelectorAll('.c-intro__ch')];
  const uCh = logo.querySelector('.c-intro__ch--u');
  const uGrad = uCh?.querySelector('.c-intro__ugrad');
  const pick = chars.filter((c) => c !== uCh);
  const stage = document.querySelector('[data-hero-stage]');
  const title = stage?.querySelector('.c-hero__title > [aria-hidden="true"]');
  const units = title ? [...title.querySelectorAll(mobile ? '.c-hero__w' : '.c-hero__ch')] : [];
  const orb = stage?.querySelector('.c-hero__orb');
  const air = stage?.querySelector('[data-hero-air]');
  const nav = document.querySelector('.c-nav');
  const store = document.querySelector('.c-store');

  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  const anims = [];
  let ended = false, covered = false, forced = false, raf = 0, G = null, uMove = null, hiddenAt = 0, tc = 0;

  // t0 = 하늘 CSS 애니메이션 시작 시각(문서 타임라인 = performance.now 기준). 아직 대기 중이면 지금으로 두고 준비되면 보정
  let t0 = performance.now();
  const first = sky?.getAnimations?.()[0];
  if (first?.startTime != null) t0 = first.startTime;
  else first?.ready.then(() => { if (first.startTime != null && !covered) t0 = first.startTime - skip * 1000; }).catch(() => {});
  // 개발용 스크린샷 보조: ?introt=1.4 → 시계를 그만큼 앞으로(헤드리스 캡처용, 평소 쓰지 않음)
  const skip = +new URLSearchParams(location.search).get('introt') || 0;
  t0 -= skip * 1000;
  mark('intro:start', t0);

  const at = (sec) => t0 + sec * 1000 - performance.now();   // WAAPI delay(ms). 음수면 그만큼 진행된 상태로 시작
  const add = (el, kf, opts) => {
    if (!el) return null;
    const a = el.animate(kf, opts);
    anims.push(a);
    return a;
  };

  // ---------- 캔버스 2D: 리본 · 유성 · U 글로우 ----------
  const ctx = fx.getContext('2d');
  let W = 0, H = 0, dpr = 1, fxOn = !!ctx;
  const UP = new Path2D(U_D);
  UP.moveTo(118 + 24.38, 78.78);
  UP.arc(118, 78.78, 24.38, 0, Math.PI * 2);
  const SPARK = new Path2D();   // 4방향 반짝 별(✦): 끝 반지름 1, 변은 가운데로 오목하게 휜 곡선
  SPARK.moveTo(0, -1);
  [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([x, y]) => SPARK.quadraticCurveTo(0, 0, x, y));
  SPARK.closePath();
  // 글로우 스프라이트: u(몸통+점)에 겹겹 부드러운 흰·분홍 번짐. 한 번 구워 두고 drawImage만 한다
  const uSpr = document.createElement('canvas');
  uSpr.width = SPR.w; uSpr.height = SPR.h;
  const sc = uSpr.getContext('2d');
  if (sc) {
    sc.translate(SPR.w / 2 - UC.x, SPR.h / 2 - UC.y);
    sc.fillStyle = '#fff';
    [[120, 'rgba(233,106,180,.55)'], [70, 'rgba(255,140,200,.8)'], [26, 'rgba(255,255,255,.95)']].forEach(([b, col]) => { sc.shadowColor = col; sc.shadowBlur = b; sc.fill(UP); });
  }
  // 둥근 후광 스프라이트(U 뒤 은은한 빛무리)
  const halo = document.createElement('canvas');
  halo.width = halo.height = 256;
  const hc = halo.getContext('2d');
  if (hc) {
    const g = hc.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.25, 'rgba(228,196,250,.6)'); g.addColorStop(0.6, 'rgba(200,170,245,.22)'); g.addColorStop(1, 'rgba(200,170,245,0)');
    hc.fillStyle = g; hc.fillRect(0, 0, 256, 256);
  }
  // u 뒤 크고 따뜻한 흰-연노랑 빛무리(가장자리 완전 투명, 미리 구운 gradient)
  const warm = document.createElement('canvas');
  warm.width = warm.height = 256;
  const wc = warm.getContext('2d');
  if (wc) {
    const g = wc.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,252,232,.95)'); g.addColorStop(0.3, 'rgba(255,240,196,.55)'); g.addColorStop(0.65, 'rgba(255,226,180,.18)'); g.addColorStop(1, 'rgba(255,226,180,0)');
    wc.fillStyle = g; wc.fillRect(0, 0, 256, 256);
  }
  function sizeFx() {
    W = overlay.clientWidth || innerWidth; H = overlay.clientHeight || innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2);   // 모바일 상한 1.5
    fx.width = Math.round(W * dpr); fx.height = Math.round(H * dpr);
  }
  sizeFx();

  function drawU(cx, cy, uH, rot, a, sx = 1, sy = 1) {
    const s = uH / UC.h;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sx, sy); ctx.globalAlpha = a;   // 눌림은 U 자기 축 기준(회전 뒤 scale) — 화면 축으로 누르면 회전 중 비스듬히 찌그러져 보인다
    ctx.drawImage(uSpr, -SPR.w / 2 * s, -SPR.h / 2 * s, SPR.w * s, SPR.h * s);
    ctx.scale(s, s); ctx.translate(-UC.x, -UC.y);
    ctx.fillStyle = '#fff'; ctx.fill(UP);
    ctx.restore();
  }
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

  // ---- 낙하 구간(레퍼런스 구조): u 뒤 큰 따뜻한 글로우 + 굵은 꼬리 리본 한 줄 + 독립 곡선 유성 + 작은 반짝 별 ----
  const PERP = { x: DIR.y, y: -DIR.x };
  // 4방향 반짝 별: (glow) 둥근 빛무리 → (rays) 끝으로 갈수록 옅어지는 가는 십자 빛줄기 → 흰 ✦ 본체 + 가운데 밝은 점
  function drawSpark(x, y, r, rot, a, glow, rays) {
    if (a <= 0) return;
    ctx.save();
    ctx.translate(x, y);
    if (glow) { ctx.globalAlpha = a * 0.5; ctx.drawImage(halo, -r * 2.6, -r * 2.6, r * 5.2, r * 5.2); }
    ctx.rotate(rot);
    if (rays) {
      const L = r * 2.6;
      ctx.lineCap = 'round'; ctx.lineWidth = Math.max(r * 0.07, 0.6);
      for (const [dx, dy] of [[1, 0], [0, 1]]) {
        const g = ctx.createLinearGradient(-dx * L, -dy * L, dx * L, dy * L);
        g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${0.9 * a})`); g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g; ctx.beginPath(); ctx.moveTo(-dx * L, -dy * L); ctx.lineTo(dx * L, dy * L); ctx.stroke();
      }
    }
    ctx.globalAlpha = a; ctx.scale(r, r);
    ctx.fillStyle = '#fff'; ctx.fill(SPARK);
    ctx.restore();
  }
  // 굵은 리본 한 줄: u 기둥 굵기급, 머리는 u 몸통 안에서 시작해 u(불투명)에 가려지고, 위로 갈수록 살짝 옅어지는 거의 직선. 피치→코랄→라벤더핑크
  function drawTrail(t, hx, hy, uH, a) {
    const R = uH * 1.6;
    ctx.globalAlpha = a * 0.9; ctx.drawImage(warm, hx - R, hy - R, R * 2, R * 2); ctx.globalAlpha = 1;
    const ar = a * clamp((t - T.skyIn) / P(0.2));
    if (ar <= 0) return;
    const len = H * 1.0, x0 = hx, y0 = hy + uH * 0.2, ex = x0 - DIR.x * len, ey = y0 - DIR.y * len;
    const g = ctx.createLinearGradient(x0, y0, ex, ey);
    g.addColorStop(0, rgba([255, 176, 122], 0.96 * ar)); g.addColorStop(0.45, rgba([255, 140, 172], 0.8 * ar)); g.addColorStop(1, rgba([226, 160, 232], 0.3 * ar));
    ctx.strokeStyle = g; ctx.lineWidth = uH * 0.56; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(ex, ey); ctx.stroke();
  }
  // 독립 유성: 매끈한 한 호(2차 곡선 오프셋)의 꼬리(위로 갈수록 가늘고 옅게) + 머리 4방향 반짝 별. 서로 교차하지 않도록 x가 떨어져 있고 방향은 같은 흐름
  function drawMeteors(t, a) {
    const list = mobile ? MET.filter((m) => m.m) : MET;
    list.forEach((m) => {
      const tau = t - m.d;
      if (tau < 0) return;
      const sp = H * m.v, hx = m.x * W + DIR.x * sp * tau, hy = -0.16 * H + DIR.y * sp * tau, len = H * m.len, w0 = H * m.wf;
      if (hy - len * DIR.y > H * 1.1) return;
      const N = 14, Lp = [], Rp = [];
      for (let k = 0; k <= N; k++) {
        const d = k / N, px = hx - DIR.x * len * d + PERP.x * m.bend * len * d * d, py = hy - DIR.y * len * d + PERP.y * m.bend * len * d * d;
        const hw = (w0 * (m.cap ? 1 : 1 - 0.8 * d)) / 2;
        Lp.push(px + PERP.x * hw, py + PERP.y * hw); Rp.push(px - PERP.x * hw, py - PERP.y * hw);
      }
      const g = ctx.createLinearGradient(hx, hy, hx - DIR.x * len, hy - DIR.y * len);
      g.addColorStop(0, rgba(m.c, 0.92 * a)); g.addColorStop(0.5, rgba(m.c, 0.55 * a)); g.addColorStop(1, rgba(m.c, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(Lp[0], Lp[1]);
      for (let k = 1; k <= N; k++) ctx.lineTo(Lp[k * 2], Lp[k * 2 + 1]);
      for (let k = N; k >= 0; k--) ctx.lineTo(Rp[k * 2], Rp[k * 2 + 1]);
      ctx.closePath(); ctx.fill();
      if (m.cap) { ctx.fillStyle = rgba(m.c, 0.92 * a); ctx.beginPath(); ctx.arc(hx, hy, w0 / 2, 0, Math.PI * 2); ctx.fill(); }
      else {
        // 머리 반짝 별: 살짝 맥동하는 크기 + 아주 천천히 기울어짐(빙글 돌지 않게)
        const r = H * 0.03 * m.s * (1 + 0.12 * Math.sin(tau * 9 + m.x * 10));
        drawSpark(hx, hy, r, 0.12 * Math.sin(tau * 1.5), a, true, true);
      }
    });
  }
  function drawTwinkles(t, a) {
    const ta0 = t - T.skyIn;
    // 점 별: 먼저 깔림, 천천히 숨쉬듯 깜빡임
    const nd = mobile ? 20 : DOTS.length;
    ctx.fillStyle = '#fff';
    for (let i = 0; i < nd; i++) {
      const [x, y, r, ph] = DOTS[i];
      const al = a * clamp((ta0 + 0.15 - (i % 8) * 0.03) / P(0.3)) * (0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.1 + ph)));
      if (al <= 0) continue;
      ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(x * W, y * H, Math.max(r * H, 0.8), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // 4방향 반짝 별: 순서대로 켜지고, 천천히 커졌다 작아지며 반짝
    TW.forEach(([x, y, s, rays, m], i) => {
      if (mobile && !m) return;
      const ta = clamp((ta0 - i * P(0.05)) / P(0.25));
      if (ta <= 0) return;
      const pulse = 0.5 + 0.5 * Math.sin(t * 1.9 + i * 1.7);
      drawSpark(x * W, y * H, H * s * (0.7 + 0.3 * pulse) * ta, 0, a * ta * (0.5 + 0.5 * pulse), rays, rays);
    });
  }

  // 한 장면 크기 기준(데스크톱 = 가로·세로 중 작은 쪽 비율, 모바일 = 가로 비율로 크게)
  const uSizeA = () => (mobile ? W * 0.27 : Math.min(W * 0.1, H * 0.17));
  const uSizeB = () => (mobile ? Math.min(H * 0.46, W * 0.9) : Math.min(H * 0.5, W * 0.6));

  function draw(t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    const fallEnd = T.skyIn + T.fallDur;
    if (t < fallEnd) {
      // 1) 주인공 구간: 빛나는 u가 기울어진 한 직선(DIR)을 따라 낙하 + 평행 브랜드 리본 묶음 + 평행 스파크
      const p = clamp((t - T.skyIn) / T.fallDur), pe = p ** 1.5;
      const uH = uSizeA() * (0.85 + 0.45 * p);
      const D = H * 0.74 * (1 - pe);
      const hx = W / 2 - DIR.x * D, hy = H / 2 - DIR.y * D;
      drawTwinkles(t, 1);
      drawMeteors(t, 1);
      if (t >= T.skyIn - 0.05) {
        drawTrail(t, hx, hy, uH, 1);
        drawU(hx, hy, uH, Math.sin(t * 3.1) * 0.04, 1);
      }
    } else if (t < T.bEnd + 0.04) {
      // 2) 구름을 뚫고 가운데서 커졌다(스프링) → 회전하며 작아져 점으로. 리본·스파크 꼬리는 낙하 끝에서 이어 옅어진다(비트 오버랩)
      const uA = uSizeA() * 1.3, uB = uSizeB();
      const g = clamp((t - T.bIn) / T.bGrow), c1 = 1.25;
      const eg = 1 + (c1 + 1) * (g - 1) ** 3 + c1 * (g - 1) ** 2;   // easeOutBack: 살짝 넘쳤다 돌아온다
      const e = clamp((t - T.bShrink) / (T.bEnd - T.bShrink)) ** 2.1;
      const size = Math.max(lerp(uA, uB, eg) * (1 - e), uB * 0.012);
      const cx = W / 2, cy = H / 2;
      const ra = 1 - clamp((t - T.bIn) / P(0.2));
      if (ra > 0) { drawTwinkles(t, ra); drawMeteors(t, ra); drawTrail(t, cx, cy, uA, ra); }
      const a = clamp((t - T.bIn) / P(0.15));
      const R = lerp(uB * 0.95, uB * 0.22, e) * (0.6 + 0.4 * eg);
      ctx.globalAlpha = a * (0.55 + 0.45 * e);
      ctx.drawImage(halo, cx - R, cy - R, R * 2, R * 2);
      const sq = clamp((t - (T.burst - P(0.12))) / P(0.1));   // 터지기 직전 말랑하게 눌림(squash)
      drawU(cx, cy, size, Math.sin(t * 3.1) * 0.04 * (1 - g) - Math.PI * 2.2 * e, 1, 1 + 0.08 * sq, 1 - 0.12 * sq);   // u는 항상 불투명(뒤 리본이 비치지 않게)
    } else if (fxOn) {
      fxOn = false;
      ctx.clearRect(0, 0, W, H);
      fx.style.visibility = 'hidden';
    }
  }

  // ---------- 장면 예약: 구름 · 하늘→노을(히어로) 전환 · 링/물방울 · 글자 젤리 팝 ----------
  const ORG = ['10.4% 70%', '34.2% 70%', '51.4% 70%', '71.2% 70%', '91.2% 70%'];   // 글자 밑중앙(로고 viewBox 11 5 626 308 기준 u·p·i·c·k)
  function buildScene() {
    const fr = (n) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
    // 구름층: 3행 × 4열(모바일 3열). 홀수 행은 살짝 밀어 엇갈림. 아래 행이 먼저 올라온다. 최대 불투명 .85 = 화면을 완전히 덮지 않는다
    const R = 3, C = mobile ? 3 : 4, sp = 100 / C;
    for (let r = 0; r < R; r++) {
      for (let c = 0; c < C; c++) {
        const k = 1.1 + fr(r * 4 + c + 7) * 0.25, tone = (r + c) % 3;
        const x = sp * (c + 0.5) + (r % 2 ? sp * 0.18 : -sp * 0.12) + (fr(r * 4 + c + 3) - 0.5) * 6, y = 34 + r * 26 + fr(r * 4 + c + 19) * 6;
        const cl = document.createElement('i');
        cl.className = 'c-intro__cl' + (tone === 0 ? ' c-intro__cl--p' : tone === 1 ? ' c-intro__cl--l' : '');
        cl.style.cssText = `left:${x.toFixed(1)}%;top:${y.toFixed(1)}%;width:calc(var(--cs) * ${k.toFixed(2)});aspect-ratio:1`;
        cloudBox.appendChild(cl);
        const base = 'translate(-50%, -50%)';
        add(cl, [
          { transform: `${base} translate3d(0, 62svh, 0) scale(.65)`, opacity: 0, easing: P3OUT },
          { transform: `${base} translate3d(0, 0, 0) scale(1)`, opacity: 0.85, offset: 0.36 },
          { transform: `${base} translate3d(0, 0, 0) scale(1.02)`, opacity: 0.85, offset: 0.5, easing: 'cubic-bezier(.45,0,.9,.6)' },
          { transform: `${base} translate3d(0, -34svh, 0) scale(1.4)`, opacity: 0 },
        ], { duration: Pms(920), delay: at(T.cloudAt + (R - 1 - r) * P(0.05) + c * P(0.02)), fill: 'both' });
      }
    }
    // 하늘 → 노을: 하늘 레이어만 구름 사이로 페이드아웃하면 아래의 히어로 배경(노을·하단 구름·반짝이)이 드러난다. 그 뒤로 걷히는 장면은 없다
    add(sky, [{ opacity: 1 }, { opacity: 0 }], { duration: T.swapDur * 1000, delay: at(T.swap), easing: 'ease-in-out', fill: 'both' });
    add(sky, [{ visibility: 'visible' }, { visibility: 'hidden' }], { duration: 1, delay: at(T.swap + T.swapDur + 0.05), fill: 'forwards' });   // 가려진 뒤 하늘 레이어는 더 안 그린다
    // 히어로 노을 레이어(air)의 느린 돌리: 카메라가 하단 기준으로 살짝 물러난다(cover 직후 끝 = 최종 CSS 값과 같다)
    add(air, [{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: (T.cover - T.swap + 0.15) * 1000, delay: at(T.swap), easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'backwards' });
    // 부드러운 빛 번짐: U가 점으로 모인 자리에서 윤곽선 없는 라벤더-화이트 빛무리가 한 번 훅 퍼졌다 사라진다(미리 구운 radial-gradient, transform/opacity만). 링·방울·테두리 없음
    burst.querySelectorAll('.c-intro__bloom').forEach((el, i) => {
      add(el, [{ opacity: 0, transform: 'scale(.2)' }, { opacity: i ? 0.8 : 0.95, transform: 'scale(.85)', offset: 0.32 }, { opacity: 0, transform: 'scale(1.5)' }],
        { duration: Pms(680 + i * 120), delay: at(T.burst + i * P(0.05)), easing: 'cubic-bezier(.2,.7,.3,1)' });
    });
    // 로고: 글자 순차 젤리 팝(u → p → i → c → k). 글자마다 밑중앙 기준 스프링(E_POP), 아래서 늘어난 채 튀어 오른다. filter 없음(transform·opacity만)
    const glow = logo.querySelector('.c-intro__lg-glow');
    chars.forEach((c, i) => {
      c.style.transformOrigin = ORG[i] || '50% 70%';
      const d = at(T.logo + i * T.logoGap);
      add(c, [{ opacity: 0 }, { opacity: 1 }], { duration: Pms(160), delay: d, easing: 'ease-out', fill: 'both' });
      add(c, [{ transform: 'translate3d(0, calc(var(--vw) * 2.2), 0) scale(.4, .55)' }, { transform: 'translate3d(0, 0, 0) scale(1, 1)' }],
        { duration: T.popDur * 1000, delay: d, easing: E_POP, fill: 'both' });
    });
    add(glow, [{ opacity: 0 }, { opacity: 1 }], { duration: Pms(420), delay: at(T.logo), easing: 'ease-out', fill: 'both' });
    add(glow, [{ opacity: 1 }, { opacity: 0 }], { duration: Pms(300), delay: at(T.hand), fill: 'forwards' });
  }
  buildScene();

  // ---------- 측정(핸드오프 때, 리사이즈 때 다시) ----------
  function measure() {
    const r = logo.getBoundingClientRect();
    const s = r.width / LOGO.w;
    const m = jelly.intro.metrics();
    const w = m.W || overlay.clientWidth, h = m.H || overlay.clientHeight;
    const ux = r.left + (U_GLYPH.cx - LOGO.x) * s, uh = U_GLYPH.h * s;
    G = {
      W: w, H: h,
      dx: w / 2 - ux,                                   // U를 가운데(x = W/2 = 홈 x)로
      gx: w / 2 + U_FIT.x * uh,                         // 3D U 교체 위치(실측 보정, U_FIT)
      gy: r.top + (U_GLYPH.bottom - LOGO.y) * s,        // 3D U 바닥 = 2D U 바닥
      k: (uh / (m.Ubase || 1)) * U_FIT.k,               // 3D U 배율
    };
  }

  // ---------- 젤리 U 포즈(교체 후): jelly-hero의 rAF가 매 프레임 읽는다 ----------
  function poseAt(now) {
    const home = jelly.intro.home();
    // 한 박자 착지: 교체(XFADE) 정지 → ease-in-out 회전·이동(끝 속도 0) → 호버(T.hover, 스트레치 최대·거의 정지) → T_land 착지(elastic)
    // 기준은 명목 시각이 아니라 cover()가 실제로 불린 시각(tc)
    const ts = (now - tc) / 1000, Th = T.land - T.hover, EP = 0.94, EH = 0.97;
    const u1 = clamp((ts - XFADE) / (Th - XFADE));
    const eio = u1 < 0.5 ? 4 * u1 ** 3 : 1 - (-2 * u1 + 2) ** 3 / 2;   // 시작 완만·끝 감속: 교체 직후 속도 점프 없음
    const ul = clamp((ts - T.land) / (T.spin - T.land));
    const landed = ts >= T.land;
    const e = landed ? lerp(EH, 1, p2out(ul)) : ts >= Th ? lerp(EP, EH, clamp((ts - Th) / T.hover)) : EP * eio;
    const el = el7(ul);
    // 회전 전용 진행(같은 ease-in-out, 더 짧은 구간): 정면에서 시작해 정면으로 끝
    const us = clamp((ts - XFADE) / ((Th - XFADE) * SPIN_K));
    const es = us < 0.5 ? 4 * us ** 3 : 1 - (-2 * us + 2) ** 3 / 2;
    // 스트레치 A: 0에서 ease-in으로 올라 호버에서 최대(.46) 유지 → 착지 시 elastic으로 스쿼시까지 뒤집힘
    const A = landed ? 0.46 * (1 - el) : 0.46 * u1 * u1;
    const gyE = lerp(G.gy, home.gy, EH);
    // 바닥 그림자 1회 눌림: 착지 순간 .9 → 1.0 → .9
    const press = landed ? 0.1 * Math.sin(Math.PI * clamp(ul / 0.6)) : 0;
    return {
      gx: lerp(G.gx, home.gx, e), gy: landed ? lerp(gyE, home.gy, el) : lerp(G.gy, home.gy, e), k: lerp(G.k, home.k, e),
      sx: 1 - A * 0.09, sy: 1 + A * 0.22, rot: Math.PI * 2 * (1 - es), tiltZ: -0.12 * e, idleW: e, shadow: 0.9 * e + press,
    };
  }

  // ---------- 이벤트 ----------
  // 핸드오프: P·I·C·K가 반짝이듯 위로 흩어지며 사라짐, u 가운데로 + 흰색→그라데이션. 배경은 그대로(히어로 노을) → cover에서 3D U 교체
  function handoff() {
    measure();
    pick.forEach((c, i) => add(c, [
      { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)', opacity: 1 },
      { transform: `translate3d(0, calc(var(--vw) * -1.6), 0) rotate(${i % 2 ? 5 : -5}deg) scale(1.14)`, opacity: 0 },
    ], { duration: T.fallDur2 * 1000 * (i ? 0.75 : 0.5), delay: at(T.fall + i * T.fallGap), easing: 'cubic-bezier(.3,0,.5,1)', fill: 'forwards' }));   // 짧게: u가 지나갈 때 p가 이미 걷혀 있다(u 바로 옆 p는 절반 길이 — u 이동과 겹치는 마지막 잔상 제거)
    uMove = add(uCh, moveKf(), { duration: (T.move[1] - T.move[0]) * 1000, delay: at(T.move[0]), easing: P2IO, fill: 'forwards' });
    add(uGrad, [{ opacity: 0 }, { opacity: 1 }], { duration: T.ufill[1] * 1000, delay: at(T.ufill[0]), fill: 'forwards' });
  }
  const moveKf = () => [{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${G.dx.toFixed(1)}px, 0, 0)` }];

  // 리사이즈: 레이아웃만 다시 잰다(캔버스 크기·U 이동 끝점·3D 교체 포즈). 시각표는 그대로. jelly-hero의 ResizeObserver(rAF) 뒤에 읽게 2프레임 미룬다
  let rz = 0;
  function onResize() {
    if (ended) return;
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(() => { rz = requestAnimationFrame(() => {
      if (ended) return;
      sizeFx();
      if (!G) return;
      measure();
      uMove?.effect?.setKeyframes(moveKf());
    }); });
  }

  // 히어로 등장: 지금(오버레이 아래) 시작 상태로 두고(fill backwards) 덮기 뒤 시각에 각각 튀어나온다.
  // LCP: 제목·서브는 첫 페인트부터 완성 상태로 칠해져 있었다(여기서 처음 줄인다)
  function heroIn() {
    const c = T.cover;
    title?.parentElement.classList.add('is-pop');   // 글자 inline-block(transform 가능). 끝에서 뗀다
    add(orb, [{ scale: '0' }, { scale: '1' }], { duration: T.orbDur * 1000, delay: at(c + T.orb), easing: E_SOFT, fill: 'backwards' });
    units.forEach((el, i) => {
      const d = at(c + T.h1 + i * T.h1Gap);
      // 세로(튀어 오름·늘어남)만 스프링 오버슛, 가로 배율은 넘치지 않게(P3OUT) → 커진 단어가 옆 단어와 붙어 보이지 않는다(모바일 "worldcreated")
      add(el, [{ transform: 'translate3d(0, .15em, 0) scaleY(.6)' }, { transform: 'none' }], { duration: 550, delay: d, easing: E_POP, fill: 'backwards' });
      add(el, [{ scale: '.6 1' }, { scale: '1 1' }], { duration: 550, delay: d, easing: P3OUT, fill: 'backwards' });
      add(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, delay: d, fill: 'backwards' });
      // 색: 브랜드 4색을 계단으로 한 바퀴(글자마다 시작색이 하나씩 밀린다) → 잉크로 끝
      const k = i % 4;
      add(el, [0, 1, 2, 3].map((j) => ({ color: B[(k + j) % 4], easing: 'steps(1, end)' })).concat({ color: INK }),
        { duration: 480, delay: d, fill: 'backwards' });
    });
    // 내비: CSS transform(translateX -50%)과 안 겹치게 개별 translate 속성
    add(nav, [{ translate: '0 calc(-100% - 40px)' }, { translate: '0 0' }], { duration: 800, delay: at(c + T.nav), easing: E_SOFT, fill: 'backwards' });
    add(store, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: at(c + T.store), fill: 'backwards' });
  }

  function cover() {
    covered = true;
    tc = performance.now();                   // poseAt의 정지·회전 기준(2D 퇴장 애니메이션과 같은 시작점)
    mark('cover');
    overlay.classList.add('is-covered');      // scene·캔버스·구름·PICK 숨김 → 2D u만 남는다(히어로 paper 위)
    jelly.intro.play(poseAt);                 // 같은 자리·크기의 3D U(또는 폴백 SVG U)가 아래에서 보인다(XFADE 동안 정지)
    // 2D U는 2프레임 불투명으로 3D 첫 프레임을 가린 뒤 한 번에 빠진다(33ms < XFADE 90ms) → 점 두 개가 반투명으로 겹치는 프레임 없음
    add(uCh, [{ opacity: 1 }, { opacity: 0 }], { duration: U_OUT.ms, easing: U_OUT.easing, fill: 'forwards' });
  }

  const endAt = T.cover + Math.max(T.spin, T.nav + 0.8, T.orb + T.orbDur, T.h1 + Math.max(0, units.length - 1) * T.h1Gap + 0.55);
  const events = [
    // 복잡한 구간(리본·구름)엔 GL 부팅 단계 진행을 멈추고, 로고가 머무는 정적 구간에 재개. 못 끝내면 폴백 SVG U가 이어받는다
    { t: 0.25, fn: () => { if (!jelly.intro.glReady) jelly.intro.pauseGL(true); } },
    { t: 0.9, fn: heroIn },
    { t: T.glResume, fn: () => jelly.intro.pauseGL(false) },
    { t: T.hand, fn: handoff },
    { t: T.cover, fn: cover },
    { t: T.cover + Math.max(T.kick, XFADE + 0.1), fn: () => jelly.intro.kick(KICK) },   // 출렁임 임펄스는 교체가 끝난 뒤(착지 무렵)
    { t: endAt, fn: end },
  ];

  function loop(now) {
    raf = 0;
    if (ended || hiddenAt) return;   // 숨김 동안 시계 정지(돌아오면 onVis가 다시 건다)
    const tt = (now - t0) / 1000;
    if (!covered && tt > T.cap) { forceEnd(); return; }   // 덮기가 늦으면(느린 기기·늦은 JS) 강제 종료(안전장치)
    while (!forced && events.length && tt >= events[0].t) events.shift().fn();
    if (!ended && fxOn && ctx) draw(tt);
    if (!ended) raf = requestAnimationFrame(loop);
  }

  // ---------- 안전장치 강제 종료(덮기 전에만): 히어로를 최종 상태로(오버레이 아래), 젤리 U는 홈, 오버레이는 150ms 페이드 ----------
  function forceEnd() {
    if (ended || forced) return;
    forced = true;
    removeInputs();
    anims.forEach((a) => a.cancel());
    anims.length = 0;
    jelly.intro.end();
    const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'forwards' });
    overlay.style.pointerEvents = 'none';
    fade.finished.then(end, end);
  }

  function end() {
    if (ended) return;
    ended = true;
    cancelAnimationFrame(raf);
    cancelAnimationFrame(rz);
    removeInputs();
    anims.forEach((a) => a.cancel());   // 모든 끝값 = 원래 CSS 값 → cancel이 곧 최종 상태(인라인 흔적 없음)
    anims.length = 0;
    title?.parentElement.classList.remove('is-pop');
    overlay.remove();
    html.classList.remove('intro-on', 'intro-run');
    jelly.intro.end();
    jelly.relayout?.();                  // 제목 글자 상자(카피 회피)를 최종 레이아웃으로 다시 잰다
    jelly.intro.pauseGL(false);
    setTimeout(() => jelly.intro.pauseGL(false), 300);
    mark('intro:end');
    document.dispatchEvent(new CustomEvent('upick:intro-end'));
    resolveDone();
  }

  // ---------- 입력: 스킵 없음. 인트로 동안 스크롤 입력만 막고(preventDefault, overflow 잠금 없음) 끝나면 즉시 리스너를 뗀다 ----------
  const block = (e) => { if (e.cancelable) e.preventDefault(); };
  const onKey = (e) => { if (SCROLL_KEYS.has(e.key) && !e.target?.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) e.preventDefault(); };
  // 탭 숨김: 인트로 전체(오버레이 CSS 애니메이션 + WAAPI)를 멈추고 t0를 숨긴 시간만큼 민다 → 돌아오면 같은 장면부터 이어 재생
  let held = [];
  const onVis = () => {
    if (ended || forced) return;
    if (document.hidden) {
      if (hiddenAt) return;
      hiddenAt = performance.now();
      held = [...new Set(overlay.getAnimations({ subtree: true }).concat(anims))].filter((a) => a.playState === 'running');
      held.forEach((a) => a.pause());
    } else if (hiddenAt) {
      const away = performance.now() - hiddenAt;
      t0 += away;
      if (tc) tc += away;   // 교체 뒤 숨겼으면 젤리 U 포즈 시계도 같이 민다
      hiddenAt = 0;
      held.forEach((a) => a.play());   // 멈췄던 것만(끝난 애니메이션을 다시 돌리지 않게)
      held = [];
      if (!raf) raf = requestAnimationFrame(loop);
    }
  };
  const onReduce = () => { if (reducedMq.matches) forceEnd(); };   // 재생 중 모션 줄이기를 켜면 바로 정적 최종 상태
  let inputsOn = true;
  addEventListener('wheel', block, { passive: false });
  addEventListener('touchmove', block, { passive: false });
  addEventListener('keydown', onKey);
  addEventListener('resize', onResize);
  document.addEventListener('visibilitychange', onVis);
  reducedMq.addEventListener?.('change', onReduce);
  function removeInputs() {
    if (!inputsOn) return;
    inputsOn = false;
    removeEventListener('wheel', block, { passive: false });
    removeEventListener('touchmove', block, { passive: false });
    removeEventListener('keydown', onKey);
    removeEventListener('resize', onResize);
    document.removeEventListener('visibilitychange', onVis);
    reducedMq.removeEventListener?.('change', onReduce);
  }
  if (document.hidden) onVis();   // 백그라운드 탭으로 열렸으면 보일 때 시작

  raf = requestAnimationFrame(loop);
  return { active: true, done };
}
