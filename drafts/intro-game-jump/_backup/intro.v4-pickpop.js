// 시안 인트로 "sky" — 영상은 참고만, 유픽 버전. 인트로 = 히어로의 시작(한 장면으로 이어진다).
//
// [4차] 엔딩 = 하트 PICK 버튼(광택 젤리 셰이더) → u가 꾹 눌러 펀치 → 하트 아이리스로 히어로 노출 → 핸드오프(글자 팝·점 없음). 잼 = 매트 스프라이트(assets/jam-*-sway.webp)
// 타임라인(초, t0 = 하늘 배경 CSS 애니메이션 시작 기준). 전역 배율 PACE(아래)로 한 번에 느긋하게/빠르게 조절한다. 아래는 PACE 1.1 + 로고 머묾 0.4s 기준 값(데스크톱)
//   0.00~0.22  라벤더-블루 하늘(CSS 그라데이션), 카메라가 살짝 위로 흐르는 드리프트(CSS 1.76s = 1.6 x PACE, 첫 페인트부터)
//   [구름 점프 플랫포머 — intro-game-jump 변형] 낙하 구간을 JUMP(0~2.94s, mountIntro 안)로 교체. 이후 장면은 기존 간격 그대로 D(= JUMP_END - 1.595)만큼 뒤로 민다
//   0.00~0.40  하늘이 켜지고 u가 첫 구름 발판(왼쪽 아래)에 "착" 떨어진다. 착지 스쿼시 + 구름도 눌렸다 스프링으로 튄다(발판 3개는 0.02/0.14/0.26s에 차례로 떠오름)
//   0.54~1.96  이륙 스쿼시 → 공중 스트레치 → 착지 스쿼시(+젤리 잔떨림)를 일정 리듬(0.68s 간격)으로 2번 반복해 오른쪽 위 발판 3개를 밟는다. 발판마다 잼 1개(핑크·블루·핑크)를 먹는다
//              (히트스톱 0.04s = u 시계만 정지, 흡수 + 별 스파크, 숫자·텍스트 없음). 카메라는 u를 따라 화면 높이의 12%만 완만하게 상승(회전 없음)
//   1.96~2.94  마지막 발판에서 깊게 웅크렸다(발판도 크게 눌림) 슈퍼 점프: 세로 스트레치 + 테이퍼 리본 + 발판 아래 반짝 링 → 가운데 위에서 감속·hang 0.14s → 점. 발판·잼은 DOM 구름이 올라오는 동안 옅어진다
//   이하(기존, 점프 시작 전 시각 + D): 구름 상승 0.99 / 하늘 → 히어로 새벽빛 전환 1.43 / U 글로우 스프링 1.60 / 점 1.98 / upick 팝 1.98~2.53 / 머묾 0.4s / 핸드오프 2.93 / cover 3.22(3D U 교체) / 종료 4.6 → 지금은 ≈5.95s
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
// 구름 점프(JUMP, mountIntro 안)가 끝나는 시각 = bIn. 그 뒤는 새 엔딩: 하트 PICK 버튼 → 꾹 눌러 펀치 → 하트 아이리스로 히어로 노출 → (기존) 핸드오프 → 3D U
const JUMP_END = 3.13,   // = JUMP.JE(2.68) + 히트스톱 3x0.04 + 임팩트 홀드 0.05 + hang 0.28
  D = JUMP_END - P(1.45);
// 엔딩 시각표(초): 낙하 → 꾹(press) 홀드 0.14s → 펀치(하트가 튕기며 카메라 쪽으로 커진다) → 화면을 덮음(full) → 하트 구멍(아이리스)이 열려 히어로가 드러남 → 구멍이 화면 밖으로(iris)
const FIN = { fall: JUMP_END, press: JUMP_END + 0.30, punch: JUMP_END + 0.44, full: JUMP_END + 0.82, iris: JUMP_END + 1.30 };
const BASE = {
  skyIn: P(0.20), cloudAt: P(0.90) + D, swap: FIN.full - 0.02, swapDur: 0.1, bIn: JUMP_END, fallDur2: P(0.26), ufillDur: P(0.22),
};
const hand = FIN.iris + 0.02;   // 구멍이 열린 직후 u(웹 로고 u)가 가운데로 가며 핸드오프
const COMMON = {
  ...BASE,
  glResume: FIN.fall,   // 하트 셰이더가 도는 동안 3D U GL 부팅도 재개(cover까지 약 1.7s 여유)
  hand, fall: hand, move: [hand + 0.08, hand + BASE.fallDur2], ufill: [hand, BASE.ufillDur],
  cover: hand + BASE.fallDur2, cap: hand + BASE.fallDur2 + 1.8,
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
  else first?.ready.then(() => { if (first.startTime != null && !covered) { const nt = first.startTime - skip * 1000, dl = nt - t0; t0 = nt; if (HOLD_T == null) anims.forEach((a) => { try { const tm = a.effect.getTiming(); a.effect.updateTiming({ delay: tm.delay + dl }); } catch { /* 끝난 애니메이션 */ } }); } }).catch(() => {});   // 캔버스·DOM이 한 시계(t0)를 쓰도록: t0가 보정되면 이미 만든 WAAPI delay도 같은 만큼 민다
  // 개발용 스크린샷 보조: ?introt=1.4 → 시계를 그만큼 앞으로(헤드리스 캡처용, 평소 쓰지 않음)
  const skip = +new URLSearchParams(location.search).get("introt") || 0;
  const HOLD_T = new URLSearchParams(location.search).get("introhold") ? skip : null;
  t0 -= skip * 1000;
  mark('intro:start', t0);

  const at = (sec) => t0 + sec * 1000 - performance.now();   // WAAPI delay(ms). 음수면 그만큼 진행된 상태로 시작
  const add = (el, kf, opts) => {
    if (!el) return null;
    const a = el.animate(kf, opts);
    if (HOLD_T != null) a.pause();   // 개발용 시계 고정: 생성 직후 멈추면 명목 시각 = introt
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

  // 점프 구간 전용 옵션 o: gs = 글로우 반경 배율, ga = 글로우 알파 배율(번져서 외곽이 뭉개지지 않게 줄임), tc/tn = 잼 색 틴트(rgb 문자열, 알파), rim = 흰 내부 림
  function drawU(cx, cy, uH, rot, a, sx = 1, sy = 1, o = null) {
    const s = uH / UC.h, gs = o?.gs ?? 1;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sx, sy); ctx.globalAlpha = a * (o?.ga ?? 1);   // 눌림은 U 자기 축 기준(회전 뒤 scale) — 화면 축으로 누르면 회전 중 비스듬히 찌그러져 보인다
    if (!o?.ng) ctx.drawImage(uSpr, -SPR.w / 2 * s * gs, -SPR.h / 2 * s * gs, SPR.w * s * gs, SPR.h * s * gs);
    ctx.globalAlpha = a;
    ctx.scale(s, s); ctx.translate(-UC.x, -UC.y);
    ctx.fillStyle = '#fff'; ctx.fill(UP);
    if (o?.tc && o.tn > 0.01) { ctx.save(); if ((o.tf ?? 1) < 1) { ctx.beginPath(); ctx.rect(0, 0, 300, 54.4 + o.tf * 165.65); ctx.clip(); } ctx.globalAlpha = a * o.tn; ctx.fillStyle = `rgb(${o.tc})`; ctx.fill(UP); ctx.restore(); ctx.globalAlpha = a; }
    if (o?.rim) { ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3 / s; ctx.lineJoin = 'round'; ctx.save(); ctx.clip(UP); ctx.stroke(UP); ctx.restore(); }   // 1.5px 안쪽 림(클립으로 바깥 절반을 잘라낸다)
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
    const list = (mobile ? [0, 3] : [0, 2, 3]).map((i) => MET[i]);   // 유성 3줄기(모바일 2줄기), 중앙 ±20%는 피한다(x .12 / .72 / .9)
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
      const pulse = Math.min(1, 0.5 + 0.5 * Math.sin(t * 1.9 + i * 1.7) + 0.3 * beat(t) * (i % 2 ? 1 : 0.6));   // 점프 박자(착지)에 맞춰 은근히 더 반짝
      drawSpark(x * W, y * H, H * s * (0.7 + 0.3 * pulse) * ta, 0, a * ta * (0.5 + 0.5 * pulse), rays, rays);
    });
  }

  // 한 장면 크기 기준(데스크톱 = 가로·세로 중 작은 쪽 비율, 모바일 = 가로 비율로 크게)
  const uSizeA = () => (mobile ? W * 0.27 : Math.min(W * 0.125, H * 0.21));
  const uSizeB = () => (mobile ? Math.min(H * 0.46, W * 0.9) : Math.min(H * 0.5, W * 0.6));
  // ---- 비행 구간(게임형 C: 구름 점프 플랫포머): u가 구름 발판 3개를 통통 밟으며 오른쪽 위로 올라가 잼 3개(핑크·블루·핑크)를 먹고, 마지막 발판에서 슈퍼 점프로 화면 가운데로 솟는다 ----
  // 시각표(τ = 히트스톱을 뺀 게임 시계, 초). 낙하 착지 → (이륙 → 공중 → 착지) x2 → 슈퍼 점프. 화면 회전 없음, 카메라는 완만하게 위로만 따라간다(상승 12% H)
  const JUMP = { L: [0.40, 1.08, 1.76], take: [0.54, 1.22, 1.96], air: 0.54, JE: 2.68, hang: 0.28, imp: 0.05, HS: 0.04, camTo: 0.12 };
  const JAMS = [{ col: 'p' }, { col: 'b' }, { col: 'p' }];
  JUMP.eat = [JUMP.L[0] - 0.1, JUMP.take[0] + JUMP.air * 0.45, JUMP.take[1] + JUMP.air * 0.45];       // 잼 먹는 시각(τ): 1번 = 낙하 착지 직전, 2·3번 = 점프 아크 착지 직전
  JUMP.eatR = JUMP.eat.map((e, i) => e + JUMP.HS * i);                                              // 같은 시각의 실시간(앞선 히트스톱만큼 밀림)
  JUMP.impR = JUMP.take[2] + 3 * JUMP.HS;                                                           // 발사 순간 임팩트 프레임 홀드(0.05s) 시작(실시간)
  JUMP.JER = JUMP.JE + 3 * JUMP.HS + JUMP.imp;                                                      // 정점 도착 = hang 시작(실시간). hang은 실시간 0.28s, 안쪽은 시간 스케일 약 0.35로 느리게(slow-in/out)
  const HANG_T = JUMP.hang * (1 - 1.3 / Math.PI);                                                   // hang 동안 흐르는 게임 시간 τ(≈0.16s)
  const ss = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const warp = (t) => {   // 게임 시계 τ: 히트스톱(잼) + 발사 임팩트 홀드 + 정점 슬로모션(sin 모양 시간 스케일, 가운데 0.35)
    const a = JUMP.eatR.reduce((s, e) => s - clamp(t - e, 0, JUMP.HS), t) - clamp(t - JUMP.impR, 0, JUMP.imp);
    const hr = JUMP.hang, dR = clamp(t - JUMP.JER, 0, hr), x = dR / hr;
    return a - (dR - hr * (x - 0.65 * (1 - Math.cos(Math.PI * x)) / Math.PI));
  };
  const camAt = (tau) => H * JUMP.camTo * ss((tau - 0.3) / 1.6);                                   // 카메라 상승량(px): 느리게 시작·끝, 급가속 없음
  const PLT_M = [[0.3, 0.78], [0.5, 0.65], [0.7, 0.52]], PLT_D = [[0.33, 0.76], [0.53, 0.63], [0.73, 0.5]], PLT_A = mobile ? PLT_M : PLT_D, PLT = () => PLT_A;   // 좌하 → 우상 계단(가로 18~22%, 세로 12~15%)
  const baseU = () => uSizeA() * 0.85;
  // 구름 발판: 핑크·라벤더 뭉게구름을 한 번 구워 둔 스프라이트. 윗면을 평평하게 눌러 밟을 수 있는 면으로, 아래는 둥글게
  const CS = { w: 420, h: 210, ys: 66 };
  // 발판 실루엣 3종: A 납작 2로브 / B 3로브 / C 넓은 5로브
  const SHAPES = {
    A: [[130, 132, 68], [290, 132, 68], [210, 146, 60], [64, 156, 34], [358, 156, 34]],
    B: [[210, 128, 80], [124, 140, 60], [296, 140, 60], [70, 152, 40], [350, 152, 40], [166, 108, 52], [254, 108, 52], [210, 98, 56], [112, 118, 36], [308, 118, 36]],
    C: [[70, 140, 46], [140, 118, 54], [210, 106, 58], [280, 118, 54], [350, 140, 46], [210, 142, 68], [112, 152, 48], [308, 152, 48], [38, 158, 30], [382, 158, 30]],
  };
  function bakeCloud(top, mid, bot, shape = 'B') {   // 면 위 → 아랫배 3색. 솔리드 뭉치를 한 번만 블러해서(bake 때 1회) 구슬 같은 알갱이 없이 폭신하게
    const cv = document.createElement('canvas'); cv.width = CS.w; cv.height = CS.h;
    const g = cv.getContext('2d'); if (!g) return cv;
    g.filter = 'blur(5px)'; g.fillStyle = '#fff';
    SHAPES[shape].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); });
    g.filter = 'none';
    // 윗면 평탄화: 면(ys) 위쪽을 부드럽게 지운다
    g.globalCompositeOperation = 'destination-out';
    const cut = g.createLinearGradient(0, CS.ys - 14, 0, CS.ys + 3);
    cut.addColorStop(0, 'rgba(0,0,0,1)'); cut.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = cut; g.fillRect(0, 0, CS.w, CS.ys + 3);
    // 색: 밟는 면은 밝게, 아랫배로 갈수록 구름 톤(핑크/라벤더)이 짙어진다
    g.globalCompositeOperation = 'source-atop';
    const sh = g.createLinearGradient(0, CS.ys, 0, CS.h);
    sh.addColorStop(0, top); sh.addColorStop(0.28, mid); sh.addColorStop(1, bot);
    g.fillStyle = sh; g.fillRect(0, 0, CS.w, CS.h);
    const under = g.createLinearGradient(0, CS.h * 0.7, 0, CS.h);   // 아랫면 음영(아래 30%, #d9a8d8 계열 알파 .35)
    under.addColorStop(0, 'rgba(217,168,216,0)'); under.addColorStop(1, 'rgba(217,168,216,.35)');
    g.fillStyle = under; g.fillRect(0, CS.h * 0.7, CS.w, CS.h * 0.3);
    // 면 가장자리 하이라이트(밟는 면이 있다는 신호) + 윗면 좌우 끝은 둥글게 안쪽으로 잦아든다
    const rim = g.createLinearGradient(0, CS.ys, 0, CS.ys + 16);
    rim.addColorStop(0, 'rgba(255,255,255,.95)'); rim.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rim; g.fillRect(0, CS.ys, CS.w, 16);
    g.globalCompositeOperation = 'source-over';
    return cv;
  }
  const cloudSpr = [bakeCloud('#ffeef7', '#ffd6ea', '#f1a8d2', 'B'), bakeCloud('#f3eeff', '#e2d6ff', '#b9a2ee', 'A'), bakeCloud('#ffeef7', '#ffd6ea', '#f1a8d2', 'C')];   // 경로 발판 = 핑크 3로브 / 라벤더 납작 2로브 / 핑크 넓은 5로브
  const cloudGeo = () => { const cw = baseU() * (mobile ? 2.25 : 2.7), k = cw / CS.w; return { cw, k, Sh: (CS.h - CS.ys) * k }; };
  // 발판 눌림 d(τ): 착지 때 눌렸다 스프링으로 튀고, 이륙 때 한 번 더 눌렸다 튀어 오른다(감쇠 진동). 발판마다 세기가 다르다
  // 마지막 발판 = 착지 후 0.07s부터 깊게 눌려 홀드(펀치) → 이륙 순간 스프링으로 크게 반동(슈퍼 점프)
  const LAND_AMP = [1.0, 0.95, 1.25], TAKE_AMP = [0.5, 0.65];
  const cloudD = (i, tau) => {
    const a = tau - JUMP.L[i], b = tau - JUMP.take[i];
    let d = a > 0 ? LAND_AMP[i] * Math.sin(a * 22) * Math.exp(-a * 5.5) : 0;
    if (i === 2) { if (a > 0.07) d += 1.1 * (b <= 0 ? ss((a - 0.07) / 0.06) : Math.exp(-b * 5) * Math.cos(b * 18)); }
    else if (b > 0) d += TAKE_AMP[i] * Math.sin(b * 20) * Math.exp(-b * 4.5);
    return d;
  };
  const cloudShow = (i, t) => ss((t - [0.02, 0.14, 0.26][i]) / 0.3);   // 발판이 차례로 톡 떠오른다
  // 한 발판의 윗면 y(눌림 반영)
  function surfY(i, tau) {
    const { Sh } = cloudGeo(), c = camAt(tau);
    return PLT()[i][1] * H + c + Sh * 0.2 * cloudD(i, tau);
  }
  // 박자(별 반짝임이 점프에 은근히 맞춘다): 착지·이륙 직후 1 → 0으로 사그라든다
  const beat = (t) => { const tau = warp(t); let b = 0; JUMP.L.forEach((l) => { if (tau > l) b = Math.max(b, Math.exp(-(tau - l) * 7)); }); return b; };
  // 카메라 줌(캔버스 전체, 흔들림 없음): 웅크림 홀드 1.00 → 1.05, 발사 뒤 1.05 → 0.94로 빠르게 풀고(달리 아웃) 0.4s에 걸쳐 1.00으로 돌아온다(≈6%)
  const zoomAt = (tau) => zoomBase(tau) * (1 + [0, 1].reduce((s, i) => (tau > JUMP.L[i] ? s + 0.012 * Math.exp(-(tau - JUMP.L[i]) * 8) : s), 0));   // 발판을 밟을 때마다 살짝 줌 펀치(+1.2%)
  const zoomBase = (tau) => {
    const L2 = JUMP.L[2], T2 = JUMP.take[2];
    if (tau < T2) return 1 + 0.05 * ss((tau - (L2 + 0.07)) / 0.13);
    const u = tau - T2;
    return lerp(1.05, 1, ss(u / 0.3));   // 줌아웃(0.94)은 스테이지 가장자리가 비쳐서 1.0까지만 되돌린다
  };
  // u 상태(시각 t의 순수 함수): 중심 좌표·높이·회전·스쿼시/스트레치·공중 가중치. 발에 발판이 닿아 있는 동안은 발 y 고정
  // 연기: 착지 = 첫 눌림(임팩트) → 되튐 → 이륙 직전 웅크림(예비 동작, 발판마다 강약 다름) → 공중 스트레치 + 젤리 잔떨림 + 진행 방향으로 기울기
  const SQ_LAND = [0.19, 0.16, 0.17], SQ_ANT = [0.12, 0.16, 0.38];   // 스쿼시는 Y .8~.85 / X 1.1~1.15 안(마지막 웅크림만 깊게: Y .62)
  const ARC = [0.72, 1.2];   // 점프 높이 에스컬레이션(1.0 / 1.15 / 슈퍼 1.3 = 먼지·퍼프도 같은 비율)
  function uState(t) {
    const tau = warp(Math.max(0, t)), { L, take, air, JE } = JUMP, uH0 = baseU(), plat = PLT_A;
    const px = (i) => plat[i][0] * W;
    const put = (x, foot, uH, sx, sy, rot, wAir, apex = 0) => ({ x, y: foot - 0.5 * uH * sy, uH, sx, sy, rot, air: wAir, apex });
    let wAir = 1;
    for (let i = 0; i < 3; i++) { const d = tau < L[i] ? L[i] - tau : tau > take[i] ? tau - take[i] : 0; wAir = Math.min(wAir, clamp(d / 0.12)); }
    if (tau < L[0]) {   // 낙하: 위에서 가속하며 내려온다(착지 직전 살짝 길어짐)
      const p = tau / L[0], foot = lerp(-uH0, surfY(0, tau), p ** 1.7);
      return put(px(0), foot, uH0, 1 - 0.1 * p, 1 + 0.2 * p, 0, wAir);
    }
    for (let i = 0; i < 3; i++) {
      if (tau <= take[i] + (i === 2 ? 1e-4 : 0)) {   // 발판 위(마지막 발판은 임팩트 홀드 동안에도 웅크린 채 유지)
        const c = take[i] - L[i], s = Math.min(tau - L[i], c), lp = 0.07;
        const q = s < lp ? SQ_LAND[i] * Math.sin(Math.PI * s / lp) : i === 2 ? SQ_ANT[2] * ss((s - lp) / 0.06) : SQ_ANT[i] * Math.sin(Math.PI * clamp((s - lp) / (c - lp))) ** 0.9;
        return put(px(i), surfY(i, Math.min(tau, take[i])), uH0, 1 + q * 0.7, 1 - q, 0, wAir, 0);
      }
      if (i < 2 && tau < L[i + 1]) {   // 포물선 점프: 속도에 비례해 길어지고(정점에서 원래대로), 진행 방향(오른쪽)으로 기운다
        const p = (tau - take[i]) / air, ep = lerp(p, ss(p), 0.5), v = Math.abs(1 - 2 * p), a = tau - take[i];
        const str = 0.14 * v ** 1.4, jig = Math.exp(-a * 9) * Math.sin(a * 32) * 0.06;   // 이륙 직후 젤리 잔떨림
        const foot = lerp(surfY(i, tau), PLT()[i + 1][1] * H + camAt(tau), ep) - Math.sin(Math.PI * p) * H * 0.17 * ARC[i];
        return put(lerp(px(i), px(i + 1), ep), foot, uH0, 1 - 0.5 * str - jig, 1 + str + jig, 0.16 * (1 - 2 * p) * Math.min(1, 1.4 - p), wAir, Math.sin(Math.PI * p));
      }
    }
    // 슈퍼 점프: 마지막 발판 → 화면 가운데. 발사 0.3s는 세로 1.6배 스미어, 그 뒤 2바퀴 감속 스핀(정점 hang 안에서 정면으로 멈춘다), 도착 뒤 hang 동안 천천히 떠 있다
    const p = clamp((tau - take[2]) / (JE - take[2])), e = 1 - (1 - p) ** 2.6, uJ = lerp(uH0, uSizeA() * 1.3, e);
    const x0 = px(2), y0 = surfY(2, take[2]) - 0.5 * uH0, m = clamp(1 - (tau - take[2]) / 0.3);
    const str = 0.15 * (1 - p) ** 0.8 * (1 - 0.5 * ss((p - 0.1) / 0.3));
    const sp = clamp((tau - take[2] - 0.08) / (JE + HANG_T * 0.6 - take[2] - 0.08) * 0.85);   // 85% 지점에서 정자세 도착: 정자세 체류를 늘린다
    const hp = clamp((tau - JE) / HANG_T), bob = Math.sin(Math.PI * hp) * H * 0.018;
    return { x: lerp(x0, W / 2, e), y: lerp(y0, H / 2, e) - bob, uH: uJ, sx: 1 - 0.67 * str - 0.2 * m, sy: 1 + str + 0.45 * m, rot: -Math.PI * 4 * (1 - (1 - sp) ** 2), air: 1, apex: Math.sin(Math.PI * Math.min(1, p * 1.1)) };
  }
  // 잼: 부드러운 2D(글로우 + 그라데이션 원 + 흰 하트). 한 번 구운 스프라이트를 drawImage
  const jamSpr = {};
  function bakeJam(c0, c1, c2, glow) {
    const S = 192, cv = document.createElement('canvas'); cv.width = cv.height = S;
    const g = cv.getContext('2d'); if (!g) return cv;
    const m = S / 2;
    const gl = g.createRadialGradient(m, m, 0, m, m, m);
    gl.addColorStop(0, `rgba(${glow},.55)`); gl.addColorStop(0.45, `rgba(${glow},.22)`); gl.addColorStop(1, `rgba(${glow},0)`);
    g.fillStyle = gl; g.fillRect(0, 0, S, S);
    const R = S * 0.25;
    const bg = g.createRadialGradient(m - R * 0.4, m - R * 0.5, R * 0.05, m, m, R * 1.1);
    bg.addColorStop(0, c0); bg.addColorStop(0.38, c1); bg.addColorStop(1, c2);
    g.fillStyle = bg; g.beginPath(); g.arc(m, m, R, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,.95)';                                  // 흰 하트
    g.save(); g.translate(m, m + R * 0.08); g.scale(R / 40, R / 40);
    g.beginPath(); g.moveTo(0, 22); g.bezierCurveTo(-3, 19, -17, 10, -17, 1); g.bezierCurveTo(-17, -7, -6, -10, 0, -3); g.bezierCurveTo(6, -10, 17, -7, 17, 1); g.bezierCurveTo(17, 10, 3, 19, 0, 22); g.closePath(); g.fill();
    g.restore();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.ellipse(m - R * 0.45, m - R * 0.52, R * 0.2, R * 0.12, -0.6, 0, Math.PI * 2); g.fill();   // 하이라이트: 좌상단 타원 1 + 우하단 작은 반사 1
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(m + R * 0.5, m + R * 0.5, R * 0.1, R * 0.06, -0.7, 0, Math.PI * 2); g.fill();   // 하이라이트
    return cv;
  }
  jamSpr.p = bakeJam('#ffe9f9', '#ffa9d8', '#ee5299', '255,150,205');
  jamSpr.b = bakeJam('#eaf9ff', '#9dc8ff', '#5c82e7', '140,185,255');
  // 매트 잼 스프라이트(3D로 만든 15프레임 yaw 흔들림 스트립): mount 때 한 번 디코드 → 작은 크기로 프리스케일한 스트립 캔버스에 bake. 로드 전·실패 시엔 위의 bake 볼로 폴백
  const JFR = 15, JFS = mobile ? 112 : 144, jamStrip = {};
  ['p', 'b'].forEach((k) => {
    const im = new Image(); im.decoding = 'async'; im.src = `./assets/jam-${k === 'p' ? 'pink' : 'blue'}-sway.webp`;
    im.onload = async () => {
      try { await im.decode?.().catch(() => {});
        const cv = document.createElement('canvas'); cv.width = JFS * JFR; cv.height = JFS; const g = cv.getContext('2d'); if (!g) return;
        g.imageSmoothingQuality = 'high'; g.drawImage(im, 0, 0, im.naturalWidth, im.naturalHeight, 0, 0, cv.width, cv.height); jamStrip[k] = cv;
      } catch { /* 폴백 유지 */ }
    };
  });
  const pingF = (n) => { const m = n % ((JFR - 1) * 2); return m < JFR ? m : (JFR - 1) * 2 - m; };
  // 잼 위치(월드 y, 카메라 제외): 먹는 순간 u 중심과 같은 자리에 둔다 → 한 번만 계산
  let jamPos = null;
  const jamAt = () => jamPos || (jamPos = JUMP.eatR.map((te) => { const s = uState(te), c = camAt(warp(te)); return [s.x, s.y - c]; }));
  // 리본: u 중심이 지나온 자취(머리 → 꼬리). 길이 u 높이의 1.5배 이내, 폭은 u 몸통 100% → 끝 5%로 테이퍼, 알파 1 → 0, 진행 방향을 따라 굽는다. #ff9a8a → 핑크 투명
  function drawRibbon(t, st, a, ar, tailT) {
    const hx = st.x, hy = st.y + st.uH * 0.05, R = st.uH * 1.5;
    ctx.globalAlpha = 0.5 * a * (0.35 + 0.65 * st.air); ctx.drawImage(warm, hx - R, hy - R, R * 2, R * 2); ctx.globalAlpha = 1;
    ar *= a * st.air;
    if (ar <= 0.01) return;
    const raw = [];
    const NS = mobile ? 12 : 24; const lagOn = ss((warp(t) - JUMP.take[2]) / 0.05); for (let k = 0; k <= NS; k++) { const ts = t - tailT * (k / NS) - 0.08 * lagOn * Math.min(1, k / 2), s = uState(ts), tw = warp(ts), wv = ss((tw - (JUMP.JE - 0.3)) / 0.2) * (1 - ss((tw - JUMP.JE - 0.05) / 0.1)); let rx = s.x, ry = s.y + st.uH * 0.05; if (wv > 0.001) { const ph = (tw - JUMP.JE) * 16; rx += st.uH * 0.9 * wv * Math.cos(ph); ry += st.uH * 0.9 * wv * Math.sin(ph); } raw.push([rx, ry]); }
    const maxL = st.uH * 1.5, pts = [raw[0]]; let acc = 0;
    for (let k = 1; k < raw.length; k++) {
      const d = Math.hypot(raw[k][0] - raw[k - 1][0], raw[k][1] - raw[k - 1][1]);
      if (acc + d >= maxL) { const f = (maxL - acc) / (d || 1); pts.push([lerp(raw[k - 1][0], raw[k][0], f), lerp(raw[k - 1][1], raw[k][1], f)]); acc = maxL; break; }
      acc += d; pts.push(raw[k]);
    }
    const N = pts.length - 1, e = pts[N];
    if (N < 2 || Math.hypot(e[0] - hx, e[1] - hy) < 3) return;
    ar *= ss(acc / (st.uH * 0.9));   // 막 출발해 자취가 짧을 땐 옅게(납작한 조각이 보이지 않게)
    const Lp = [], Rp = [], w0 = st.uH * 0.5;
    for (let k = 0; k <= N; k++) {
      const p0 = pts[Math.max(0, k - 1)], p1 = pts[Math.min(N, k + 1)];
      let dx = p1[0] - p0[0], dy = p1[1] - p0[1]; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
      const hw = (w0 * Math.sin(Math.PI / 2 * Math.min(1, (1 - k / N) * 1.25)) ** 1.6) / 2;   // 부드러운 테이퍼, 끝은 0에 수렴(둥근 끝)
      Lp.push([pts[k][0] - dy * hw, pts[k][1] + dx * hw]); Rp.push([pts[k][0] + dy * hw, pts[k][1] - dx * hw]);
    }
    const g = ctx.createLinearGradient(hx, hy, e[0], e[1]);
    g.addColorStop(0, rgba([255, 154, 138], 0.5 * ar)); g.addColorStop(0.4, rgba([255, 150, 185], 0.28 * ar)); g.addColorStop(1, rgba([255, 170, 215], 0));   // 최대 알파 0.5, 거리 따라 페이드
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(Lp[0][0], Lp[0][1]);
    for (let k = 1; k <= N; k++) ctx.lineTo(Lp[k][0], Lp[k][1]);
    ctx.arc(e[0], e[1], w0 * 0.025, 0, Math.PI * 2);   // 끝은 둥글게
    for (let k = N; k >= 0; k--) ctx.lineTo(Rp[k][0], Rp[k][1]);
    ctx.closePath(); ctx.fill();

  }
  const tailLen = (t) => lerp(0.4, 0.8, ss((warp(t) - JUMP.take[2]) / 0.25));
  // 구름 먼지 퍼프 스프라이트(부드러운 흰-핑크 원) + 잼 색 번짐(u가 잠깐 물드는 글로우)
  const puffSpr = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); if (!g) return c;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.5, 'rgba(255,236,246,.6)'); gr.addColorStop(1, 'rgba(255,226,242,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
  })();
  const TINT = { p: '233,163,190', b: '157,180,227', x: '255,176,140' };   // x = 슈퍼 점프 전 반짝 변신(피치)
  const tintSpr = {};
  ['p', 'b', 'x'].forEach((k) => {
    const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); if (!g) { tintSpr[k] = c; return; }
    const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
    gr.addColorStop(0, `rgba(${TINT[k]},.6)`); gr.addColorStop(0.5, `rgba(${TINT[k]},.22)`); gr.addColorStop(1, `rgba(${TINT[k]},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 96, 96); tintSpr[k] = c;
  });
  const SXV = [1, 0.9, 1.12];   // 발판 가로 변주(scaleX 0.85~1.15)
  // 착지 먼지: 양옆으로 퐁 튀는 작은 퍼프 3개씩. 세기 I는 발판마다 다르다. 마지막 발판 이륙(슈퍼 점프)에는 아래로 반짝 링 + 큰 퍼프
  const PUFF_I = [1, 1.15, 1.3];   // 착지 퍼프 크기·개수 에스컬레이션(점프 높이 1.0 / 1.15 / 1.3과 같은 비율)
  function drawDust(tau, fade) {
    const { cw, Sh } = cloudGeo(), c = camAt(tau), uH = baseU();
    const burst = (cx, y, s, I, dur, half) => {
      if (s <= 0 || s >= dur) return;
      const q = s / dur, eo = 1 - (1 - q) ** 3;
      const nP = I < 1.1 ? 2 : I < 1.2 ? 3 : 4; for (let side = -1; side <= 1; side += 2) for (let k = 0; k < nP; k++) {
        const x = cx + side * (half * 0.5 + cw * (0.05 + 0.08 * k) * eo * I), py = y - uH * (0.04 + 0.05 * k) * Math.sin(Math.PI * Math.min(1, q * 1.15)) * I;
        const r = uH * (0.17 + 0.04 * k) * (0.7 + 0.7 * eo) * Math.sqrt(I);
        ctx.globalAlpha = 0.8 * (1 - q) ** 1.4 * fade; ctx.drawImage(puffSpr, x - r, py - r, r * 2, r * 2);
      }
      ctx.globalAlpha = 1;
    };
    for (let i = 0; i < 3; i++) {
      if (cloudShow(i, 9) <= 0) continue;
      const cx = PLT()[i][0] * W, y = PLT()[i][1] * H + c + Sh * 0.04;
      burst(cx, y, tau - JUMP.L[i], PUFF_I[i], 0.5, cw * SXV[i] * 0.4); { const s = tau - JUMP.L[i]; if (s > 0 && s < 0.3) { const q = s / 0.3, eo = 1 - (1 - q) ** 3, rx = cw * SXV[i] * (0.3 + 0.45 * eo) * PUFF_I[i]; ctx.globalAlpha = 0.5 * (1 - q) * fade; ctx.lineWidth = Math.max(uH * 0.04 * (1 - q), 0.8); ctx.strokeStyle = 'rgba(255,246,252,1)'; ctx.beginPath(); ctx.ellipse(cx, y, rx, rx * 0.2, 0, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1; } }   // 착지 링 파동(0.3s)
    }
    // 슈퍼 점프 이륙: 발판 아래로 퍼지는 얇은 반짝 링 + 큰 퍼프
    const s = tau - JUMP.take[2], dur = 0.6;
    if (s > 0 && s < dur) {
      const q = s / dur, eo = 1 - (1 - q) ** 3, cx = PLT()[2][0] * W, y = PLT()[2][1] * H + c + Sh * 0.55;
      burst(cx, PLT()[2][1] * H + c + Sh * 0.04, s, 1.8, 0.55, cw * SXV[2] * 0.4);
      const rx = cw * (0.25 + 0.75 * eo), ry = rx * 0.2;
      ctx.save(); ctx.globalAlpha = 0.85 * (1 - q) * fade; ctx.lineWidth = Math.max(uH * 0.05 * (1 - q), 0.8);
      ctx.strokeStyle = 'rgba(255,240,250,1)'; ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.4 * (1 - q) * fade; ctx.lineWidth = Math.max(uH * 0.12 * (1 - q), 1);
      ctx.strokeStyle = 'rgba(255,200,230,1)'; ctx.beginPath(); ctx.ellipse(cx, y, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.7, d = cw * (0.2 + 0.5 * eo); drawSpark(cx + Math.cos(a) * d, y + Math.sin(a) * d * 0.35, uH * 0.09 * (1 - q), 0, (1 - q) * fade, false, false); }
    }
  }
  function drawClouds(t, fade) {
    const { cw, k, Sh } = cloudGeo(), tau = warp(t), c = camAt(tau); let rip = 0; JUMP.L.forEach((l) => { const s = tau - l - 0.12; if (s > 0) rip += Math.exp(-s * 5) * Math.sin(s * 22); }); rip *= baseU() * 0.09;
    // 원경 구름(패럴랙스 절반 속도, 천천히 흐른다): 좌상단·우상단·우하단. 화면 35~55% 높이(로고 자리)는 비워 둔다. 먼 보라 구름이라 흐리게(.3)
    [[0.12, 0.17, 0.6, 1, 0.010], [0.88, 0.13, 0.5, 1, 0.006], [0.86, 0.92, 0.55, 1, 0.014]].forEach(([x, y, s, n, v]) => {
      const w = cw * s, h = w * (CS.h / CS.w);
      ctx.globalAlpha = 0.3 * fade * ss(t / 0.5); ctx.drawImage(cloudSpr[n], (x + v * t) * W - w / 2, y * H + c * 0.45 - h / 2 + rip, w, h);
    });
    for (let i = 0; i < 3; i++) {
      const show = cloudShow(i, t); if (show <= 0) continue;
      const [x, y] = PLT()[i], d = cloudD(i, tau), bob = Math.sin(t * 2.1 + i * 1.7) * baseU() * 0.015;
      const sy = 1 - 0.2 * d, sxk = (1 + 0.09 * d) * SXV[i], sc2 = 0.82 + 0.18 * show;
      const bottom = y * H + c + Sh + bob, w = cw * sxk * sc2, h = CS.h * k * sy * sc2;
      ctx.globalAlpha = 0.12 * show * fade; ctx.fillStyle = 'rgb(150,120,210)';   // 발판 아래 소프트 그림자(폭 80%, 높이 12%)
      ctx.beginPath(); ctx.ellipse(x * W, bottom - Sh * 0.04, w * 0.4, h * 0.06, 0, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 0.85 * show * fade;   // 근경 구름 불투명도 상한 .85
      ctx.drawImage(cloudSpr[i], x * W - w / 2, bottom - Sh * sy * sc2 - CS.ys * k * sy * sc2, w, h);
    }
    ctx.globalAlpha = 1;
  }
  // 근경 구름 조각: 화면 가장자리 쪽(위·아래)을 스쳐 지나간다. 작고 옅게, u·발판을 가리지 않는 높이에서만
  function drawNear(t, fade) {
    const { cw } = cloudGeo(), c = camAt(warp(t));
    [[0.07, 0.4, 0.2, 0, 0.16], [0.95, 0.34, 0.7, 0, 0.2]].forEach(([y, s, off, n, v]) => {
      const w = cw * s, h = w * (CS.h / CS.w), x = (((off + v * t) % 1.5) - 0.25) * W;
      ctx.globalAlpha = 0.4 * fade * ss(t / 0.6); ctx.drawImage(cloudSpr[n], x - w / 2, y * H + c * 1.4 - h / 2, w, h);
    });
    ctx.globalAlpha = 1;
  }
  // 색 있는 4방향 별(잼 색 스파크용). 흰 별 SPARK 경로를 색만 바꿔 그린다
  function starC(x, y, r, rot, a, col) {
    if (a <= 0.01) return;
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(r, r); ctx.globalAlpha = a; ctx.fillStyle = col; ctx.fill(SPARK); ctx.restore();
  }
  const topGlow = (() => {   // 하늘 상단만 살짝 밝히는 세로 그라데이션(bake). 전체 플래시 아님: 알파 ≤ .1, 화면 위 55%만
    const c = document.createElement('canvas'); c.width = 4; c.height = 128; const g = c.getContext('2d'); if (!g) return c;
    const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128); return c;
  })();
  // 슈퍼 점프 돌파: 근경 구름층이 아래로 빠르게 지나가고, u가 구름층을 뚫는 지점에서 원형 파동 고리가 퍼진다. 하늘 상단만 +10% 밝아진다
  const BRK = [[0.12, 0, 1.3, 0], [0.38, 0.12, 1.1, 2], [0.66, 0.05, 1.4, 0], [0.9, 0.2, 1.2, 2]];
  function drawBreak(t, tau, fade) {
    const T2 = JUMP.take[2], q = (tau - T2 - 0.03) / 0.5;
    if (q <= 0 || q >= 1.2) return;
    const { cw } = cloudGeo(), uH = baseU();
    const gl = Math.sin(Math.PI * clamp((tau - T2 - 0.1) / 0.5));
    if (gl > 0.01) { ctx.globalAlpha = 0.1 * gl; ctx.drawImage(topGlow, 0, 0, W, H * 0.55); }
    for (let i = 0; i < BRK.length; i++) {
      const [x, off, s, n] = BRK[i], qq = clamp(q * 1.15 - off);
      if (qq <= 0 || qq >= 1) continue;
      const w = cw * s, h = w * (CS.h / CS.w);
      ctx.globalAlpha = 0.5 * Math.sin(Math.PI * qq); ctx.drawImage(cloudSpr[n], x * W - w / 2, H * (-0.25 + 1.6 * qq ** 1.25) - h / 2, w, h);
    }
    const sR = tau - (T2 + 0.18), dur = 0.45;   // 구름층 윗면 통과 시점(발사 0.18s 뒤)
    if (sR > 0 && sR < dur) {
      const qr = sR / dur, eo = 1 - (1 - qr) ** 3, x0 = PLT_A[2][0] * W, y0 = surfY(2, T2) - 0.5 * baseU();
      const cx = lerp(x0, W / 2, 0.53), cy = lerp(y0, H / 2, 0.53) + uH * 0.5, rx = cw * (0.2 + 0.9 * eo);
      ctx.globalAlpha = 0.8 * (1 - qr) * fade; ctx.lineWidth = Math.max(uH * 0.07 * (1 - qr), 1); ctx.strokeStyle = 'rgba(255,244,252,1)';
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, rx * 0.25, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.4 * (1 - qr) * fade; ctx.strokeStyle = 'rgba(205,188,246,1)'; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 0.8, rx * 0.2, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // 발사 직후 0.3s: u 잔상 3겹(알파 .35/.2/.1) + 셀 스타일 속도선 7줄(흰색 → 라벤더, 굵기 제각각)이 아래로 흐른다
  const SL = { x: [-0.17, -0.11, -0.06, 0.06, 0.1, 0.15, 0.2], w: [3.5, 2, 4.5, 2.5, 3.2, 1.8, 3], v: [1, 0.8, 1.2, 0.9, 1.1, 0.7, 1], l: [0.24, 0.16, 0.3, 0.2, 0.26, 0.14, 0.22], c: ['#ffffff', '#d6c8fa', '#ffffff', '#c8b6f6', '#ffffff', '#d6c8fa', '#c8b6f6'] };
  const GHOST = [0.35, 0.2, 0.1];
  function drawSmear(t, tau, st) {
    const T2 = JUMP.take[2], m = clamp(1 - (tau - T2) / 0.3);
    if (tau <= T2 || m <= 0) return;
    for (let k = 3; k >= 1; k--) { const s = uState(t - 0.035 * k); drawU(s.x, s.y, s.uH, s.rot, GHOST[k - 1] * clamp(m * 1.6), s.sx, s.sy, { ng: true }); }
    const q = (tau - T2 - 0.02) / 0.25;
    if (q > 0 && q < 1) {
      ctx.lineCap = 'round'; const k = mobile ? 0.7 : 1;
      for (let i = 0; i < 7; i++) {
        const top = st.y + st.uH * 0.4 + q * H * 0.55 * SL.v[i], len = H * SL.l[i];
        ctx.globalAlpha = 0.75 * (1 - q) * ss(q * 8); ctx.strokeStyle = SL.c[i]; ctx.lineWidth = SL.w[i];
        ctx.beginPath(); ctx.moveTo(st.x + SL.x[i] * W * k, top); ctx.lineTo(st.x + SL.x[i] * W * k, top + len); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }
  // 2바퀴 감속 스핀의 나선 별 꼬리(u 뒤 자취를 따라 돌며 hang 동안 사라진다)
  function drawSpiral(t, st) {
    const tau = warp(t), T2 = JUMP.take[2];
    if (tau < T2 + 0.06) return;
    const fade = 1 - ss((t - JUMP.JER) / JUMP.hang);
    if (fade <= 0.01) return;
    for (let k = 1; k <= 8; k++) {
      const s = uState(t - 0.03 * k), ang = k * 0.85 + tau * 9, rr = s.uH * (0.55 + 0.04 * k), f = 1 - k / 9;
      drawSpark(s.x + Math.cos(ang) * rr, s.y + Math.sin(ang) * rr * 0.85, s.uH * 0.1 * f, ang, 0.9 * f * fade, false, false);
    }
  }
  // 정점의 정적(hang): 반짝 링 한 겹 + 잼 색 작은 별이 천천히 흩어진다(실시간 0.28s 구간, 안쪽 시간은 느리게 흐른다)
  const HANG_COL = ['rgba(255,150,205,1)', 'rgba(150,190,255,1)', 'rgba(255,150,205,1)', 'rgba(210,190,255,1)', 'rgba(150,190,255,1)', 'rgba(255,190,225,1)'];
  function drawHang(t, ra) {
    const s = t - JUMP.JER;
    if (s <= 0 || s > 0.5) return;
    const q = s / 0.5, eo = 1 - (1 - q) ** 2, uH = uSizeA() * 1.3, cx = W / 2, cy = H / 2;
    ctx.globalAlpha = 0.7 * (1 - q) * ra; ctx.lineWidth = Math.max(uH * 0.05 * (1 - q), 0.8); ctx.strokeStyle = 'rgba(255,244,252,1)';
    ctx.beginPath(); ctx.arc(cx, cy, uH * (0.9 + 1.8 * eo), 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.4 + q * 0.6, d = uH * (0.7 + 1.1 * eo); starC(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, uH * 0.07 * (1 - q * 0.5), a, 0.9 * (1 - q) * ra, HANG_COL[i]); }
  }
  // 로고 연결: 정점의 점이 작은 별로 터지고, 별 4개가 upick 글자(p·i·c·k) 자리로 날아가 팝을 유도한다
  let logoR = null;
  const LOGO_X = [0.342, 0.514, 0.712, 0.912];
  function drawLogoStars(t) {
    const s0 = T.bEnd - 0.08, dt = t - s0;
    if (dt < 0 || dt > 0.45) return;
    if (!logoR) { const r = logo.getBoundingClientRect(); logoR = { x: r.left, y: r.top + r.height * 0.55, w: r.width }; }
    const uB = uSizeB(), cx = W / 2, cy = H / 2;
    const qb = clamp(dt / 0.2);
    for (let i = 0; i < 6; i++) {   // 점이 터지는 작은 별 방사
      const a = i * 1.047 + 0.3, d = uB * 0.05 * (1 + 2.5 * (1 - (1 - qb) ** 3));
      drawSpark(cx + Math.cos(a) * d, cy + Math.sin(a) * d, uB * 0.018 * (1 - qb * 0.7), a, 1 - qb, false, false);
    }
    for (let i = 0; i < 4; i++) {
      const q = clamp((dt - 0.05 - i * 0.025) / 0.26), eo = 1 - (1 - q) ** 3;
      if (q <= 0) continue;
      const x = lerp(cx, logoR.x + logoR.w * LOGO_X[i], eo), y = lerp(cy, logoR.y, eo) - Math.sin(Math.PI * q) * H * 0.07;
      drawSpark(x, y, H * 0.022 * (1 - 0.3 * q), q * 3, ss(q * 6) * (1 - ss((q - 0.8) / 0.2)), true, false);
    }
  }
  function drawFlight(t) {   // 카메라 줌(캔버스 전체 스케일, 흔들림 없음)은 여기서 한 번만 건다
    const z = zoomAt(warp(t));
    ctx.save();
    if (z !== 1) { ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); }
    drawFlightBody(t);
    ctx.restore();
  }
  function drawFlightBody(t) {
    const st = uState(t), cur = baseU(), tau = warp(t);
    const fade = 1 - clamp((t - (JUMP.take[2] + 3 * JUMP.HS + JUMP.imp + 0.25)) / 0.5);   // 슈퍼 점프 중 발판·잼은 뒤로 흩어진다(DOM 구름이 올라와 이어받는다)
    drawTwinkles(t, 1);
    drawMeteors(t, 0.45 * (1 - clamp((t - 1.3) / 0.6)));   // 유성은 알파 .5 미만(주인공보다 뒤)
    drawClouds(t, fade);
    drawDust(tau, fade);
    drawNear(t, fade);
    drawBreak(t, tau, fade);
    // 잼: 지름 = u 폭의 .85배(≈ u 높이 .66배). 발판 위 점프 높이 60~70% 지점에서 둥실둥실 idle, u가 가까워지면 살짝 끌려온다(자석)
    const jc = camAt(tau), uH = cur, jOff = (mobile ? 1.2 : 0.5) * uH;   // 모바일은 u 위 높이 1.0~1.2배에 떠 u와 안 겹치게
    JAMS.forEach((jm, j) => {
      const [jx, jy0] = jamAt()[j], te = JUMP.eatR[j], tt = t - te;
      const near = ss((t - (te - 0.6)) / 0.25) * fade;
      let sc = (0.7 + 0.3 * ss((t - (te - 0.6)) / 0.6)) * near * (1 + 0.05 * Math.sin(t * 5 + j * 2));
      let x = jx + Math.sin(t * 2.3 + j * 1.9) * uH * 0.05, y = jy0 + jc - jOff + Math.sin(t * 3.2 + j) * uH * 0.07, al = 1;
      if (tt < 0) { const m = ss((t - (te - 0.3)) / 0.3) * 0.22; x = lerp(x, st.x, m); y = lerp(y, st.y, m); }
      let q = 0;
      if (tt > 0) {
        q = clamp(tt / 0.16);
        sc *= 1 + 0.25 * Math.sin(Math.PI * Math.min(1, q * 1.2)) - 0.9 * q * q;
        x = lerp(x, st.x, q * q); y = lerp(y, st.y, q * q); al = 1 - q * q * 0.5;
        if (q >= 1) return;
      }
      const R = uH * 0.66 * sc;   // 잼 구체 지름 = R
      const strip = jamStrip[jm.col];
      if (strip) {
        const D2 = R * 1.25;   // 프레임 한 변(구체가 프레임의 약 80%)
        ctx.globalAlpha = al * 0.14; ctx.fillStyle = 'rgb(150,110,140)'; ctx.beginPath(); ctx.ellipse(x, y + R * 0.62, R * 0.36, R * 0.07, 0, 0, Math.PI * 2); ctx.fill();   // 은은한 소프트 그림자
        ctx.globalAlpha = al; ctx.drawImage(strip, pingF(Math.floor(t * 13 + j * 5)) * JFS, 0, JFS, JFS, x - D2 / 2, y - D2 / 2, D2, D2);
      } else { ctx.globalAlpha = al; ctx.drawImage(jamSpr[jm.col], x - R, y - R, R * 2, R * 2); }
      ctx.globalAlpha = 1;
      if (tt < 0) drawSpark(x + uH * 0.4, y - uH * 0.42, uH * 0.1 * near, 0, 0.55 * near * (0.6 + 0.4 * Math.sin(t * 4 + j)), false, false);
    });
    drawSmear(t, tau, st);
    drawRibbon(t, st, 1, clamp((t - T.skyIn) / P(0.2)) * (1 - ss((warp(t) - (JUMP.take[2] + 0.1)) / 0.1)), tailLen(t));   // 슈퍼 점프(앞구르기·정점·하트 등장)에서는 꼬리 끔
    drawSpiral(t, st);
    drawHang(t, fade);
    // 먹는 순간: 별 스파크 방사 + 은은한 빛 번짐 (숫자·텍스트 없음)
    JAMS.forEach((jm, j) => {
      const tt = t - JUMP.eatR[j];
      if (tt < 0 || tt > 0.6) return;
      const jx = st.x, jy = st.y, q = clamp(tt / 0.6), r0 = uH * 0.4;
      ctx.globalAlpha = 0.45 * (1 - q) * fade; const HR = uH * (0.8 + 0.8 * q); ctx.drawImage(halo, jx - HR, jy - HR, HR * 2, HR * 2); ctx.globalAlpha = 1;
      for (let i = 0; i < 6; i++) {
        const a = i * 1.047 + j * 0.5, d = r0 * (0.6 + 2.0 * (1 - (1 - q) ** 3));
        drawSpark(jx + Math.cos(a) * d, jy + Math.sin(a) * d, uH * 0.1 * (1 - q * 0.8), 0, (1 - q) * fade, false, false);
      }
    });
    // 먹은 직후: u가 톡 부풀었다 돌아오고, 잼 색으로 잠깐 물든다(은은한 글로우 + 몸 위 옅은 색 틴트)
    let pop = 0, tint = 0, tcol = 'p', tf = 1;
    JUMP.eatR.forEach((te, j) => {
      const tt = t - te - JUMP.HS;
      if (tt >= 0 && tt < 0.1) pop += 0.12 * Math.sin(Math.PI * tt / 0.1);   // 0.1s 동안 scale 1.12로 부풀었다 돌아온다
      if (tt >= -JUMP.HS && tt < 0.7) { const v = ss((tt + JUMP.HS) / 0.08) * Math.exp(-Math.max(0, tt) * 4.5); if (v > tint) { tint = v; tcol = JAMS[j].col; tf = ss((tt + JUMP.HS) / 0.2); } }   // 흡수한 색이 몸 위에서 아래로 번지듯 채워진다
    });
    // 변신 비트: 잼을 먹을 때마다 u가 공처럼 말렸다 풀리고(2·3번째는 앞구르기 한 바퀴), 먹을수록 조금씩 커진다. 슈퍼 점프 직전 웅크림 홀드에서는 피치로 반짝 변신
    let curlS = 0, curlR = 0, grow = 1;
    JUMP.eatR.forEach((te, j) => { const tt = t - te - JUMP.HS; grow += 0.05 * ss(tt / 0.2); if (tt >= 0 && tt < 0.26) { const k = tt / 0.26; curlS += Math.sin(Math.PI * k); if (j > 0) curlR -= Math.PI * 2 * ss(k); } });
    const cs = tau >= JUMP.L[2] + 0.05 ? ss((tau - (JUMP.L[2] + 0.05)) / 0.08) * (1 - ss((tau - (JUMP.take[2] + 0.35)) / 0.2)) : 0;
    if (cs > tint) { tint = cs; tcol = 'x'; tf = 1; }
    if (cs > 0.05) for (let i = 0; i < 4; i++) { const a = i * 1.57 + t * 6; starC(st.x + Math.cos(a) * st.uH * 0.75, st.y + Math.sin(a) * st.uH * 0.7, st.uH * 0.09 * cs, a, 0.9 * cs, 'rgba(255,200,160,1)'); }
    // 접촉 그림자: 발판에 닿아 있을 때 진한 핑크 타원(알파 .25)
    const contact = 1 - st.air;
    if (contact > 0.03) { ctx.globalAlpha = 0.25 * contact * fade; ctx.fillStyle = 'rgb(214,90,150)'; ctx.beginPath(); ctx.ellipse(st.x, st.y + 0.5 * st.uH * st.sy, st.uH * 0.42 * st.sx, st.uH * 0.07, 0, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1; }
    if (tint > 0.01) { const R2 = st.uH * 1.3; ctx.globalAlpha = 0.5 * tint; ctx.drawImage(tintSpr[tcol], st.x - R2, st.y - R2, R2 * 2, R2 * 2); ctx.globalAlpha = 1; }
    drawU(st.x, st.y, st.uH * grow, st.rot + curlR, 1, st.sx * (1 + pop) * (1 - 0.18 * curlS), st.sy * (1 + pop) * (1 - 0.22 * curlS), { gs: 0.79 * (1 + 0.12 * (st.apex || 0)), ga: 0.67, rim: true, tc: TINT[tcol], tn: tint * (tcol === 'x' ? 0.5 : 0.35), tf });   // 글로우 반경 1.4 → 1.1배, 알파 .6 → .4, 정점에서만 +12%
  }

  // ===== 엔딩: 광택 젤리 하트 PICK 버튼 → 꾹 → 펀치 → 하트 아이리스 =====
  const WORD = ["M116.02,111.39c-13.61,0-24.63,10.24-24.63,22.88v25.73c0,7.88-6.9,14.3-15.39,14.3-8.49,0-15.4-6.41-15.4-14.29v-48.6c0-12.63-11.04-22.87-24.65-22.87-13.61,0-24.63,10.24-24.63,22.88v48.6c.01,33.1,29.03,60.03,64.68,60.03,35.66,0,64.66-26.94,64.66-60.05v-25.73c0-12.63-11.04-22.87-24.64-22.87Z","M225.45,88.53c-36.33,0-65.79,29.42-65.88,65.73h0v136.76c0,12.13,9.83,21.96,21.96,21.96h.06c12.13,0,21.96-9.83,21.96-21.96v-74.53c6.86,2.42,14.21,3.81,21.9,3.81,36.39,0,65.88-29.5,65.88-65.88s-29.5-65.88-65.88-65.88ZM225.45,181.25c-14.82,0-26.84-12.02-26.84-26.84s12.02-26.84,26.84-26.84,26.84,12.02,26.84,26.84-12.02,26.84-26.84,26.84Z","M457.33,169.74c-5.13,7.37-13.86,12.04-23.65,11.46-13.77-.8-25.03-12.61-25.23-26.41-.21-15,11.89-27.23,26.84-27.23,7.98,0,15.15,3.49,20.06,9.02,4.81,5.41,11.83,8.31,18.94,6.91h0c14.58-2.86,20.78-20.38,11.17-31.72-13.49-15.9-34.37-25.31-57.36-22.87-30.28,3.21-54.9,27.68-58.26,57.95-4.42,39.76,26.59,73.43,65.46,73.43,21.85,0,41.21-10.65,53.18-27.03,8.51-11.65,2-28.2-12.2-30.79l-1.77-.32c-6.74-1.23-13.25,1.97-17.17,7.59Z","M601.78,155.63l28.73-28.73c8.58-8.58,8.58-22.48,0-31.06-8.58-8.58-22.48-8.58-31.06,0l-49.47,49.47V27.52c0-12.13-9.83-21.96-21.96-21.96h0c-12.13,0-21.96,9.83-21.96,21.96v170.81c0,12.13,9.83,21.96,21.96,21.96h0c6.88,0,12.94-3.23,16.97-8.18.55-.46,1.15-.84,1.66-1.36l24.07-24.07,27.5,27.5c8.58,8.58,22.48,8.58,31.06,0,8.58-8.58,8.58-22.48,0-31.06l-27.51-27.51Z"].map(d=>new Path2D(d));
  const FRAG = `
 precision highp float;
 varying vec2 uv;
 uniform vec2 halfPlane,center,tilt,shape;
 uniform float radius,iris,press,light,aa,rot,lift;
 float sat(float x){return clamp(x,0.,1.);}
 float heart(vec2 p){
  float x=sqrt(p.x*p.x+.0016+.019*(1.-smoothstep(-.6,.1,p.y)))-.45,y=p.y-.24;
  return (x+y>0.||y>0.?length(vec2(x,y)):(x-y)*.70710678)-.55;
 }
 vec2 gradient(vec2 p){
  vec2 h=vec2(.002,0);
  return normalize(vec2(heart(p+h)-heart(p-h),heart(p+h.yx)-heart(p-h.yx))+.000001);
 }
 float shiny(vec3 n,vec3 l,float power){return pow(max(0.,dot(n,normalize(l))),power);}
 void main(){
  vec2 xy=uv*halfPlane-center;
  vec2 p=mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*xy/(radius*shape);
  float d=heart(p);
  float pix=aa/radius;
  if(d>pix)discard;
  float opacity=1.-smoothstep(-pix,pix,d);
  float gi=0.;
  if(iris>.08){gi=heart(uv*halfPlane/iris)*iris;if(gi< -aa)discard;opacity*=smoothstep(-aa,aa,gi);}
  vec2 v=gradient(p);
  float bevel=.306-.074*press;
  float q=sat(1.+d/bevel);q*=1.-.81*exp(-36.*abs(p.x))*(1.-smoothstep(-.23,-.025,d));
  vec2 N=v*q*q*.95+p*.35*(1.-q*.58)+tilt*.58*(1.-q*.62);
  vec3 n=normalize(vec3(N,sqrt(max(.018,1.-dot(N,N)))));
  vec3 coral=vec3(1.,.447,.287),rose=vec3(.936,.235,.418),violet=vec3(.584,.435,.841);
  float m=sat(.51+p.x*.343-p.y*.34+.088*n.x-.07*n.y);
  vec3 col=mix(mix(coral,rose,smoothstep(.01,.54,m)),violet,smoothstep(.54,1.,m));
  col+=vec3(.044,.097,.119)*sat(.48+.6*n.y-.29*n.x);
  col*=.95+.086*n.y+.06*n.z;
  col=mix(col,vec3(.98,.907,1.),.44*pow(1.-n.z,1.75));
  float strip=shiny(n,vec3(-.39+light,.67,.85),17.);
  col+=vec3(.13,.15,.129)*strip;
  col+=vec3(.108,.112,.19)*shiny(n,vec3(.48,.49,.7),16.);
  col+=vec3(.21,.127,.05)*shiny(n,vec3(-.22,-.7,.65),12.);
  col+=vec3(.16,.143,.15)*exp(-pow(abs(d+.026)*51.,2.))*sat(n.y*.53+.45);
  col+=vec3(.06,.062,.1)*shiny(n,vec3(light+.65,.31,.48),64.);
  col+=vec3(.041,.04,.055)*pow(sat(-n.x*.24+n.y*.33+.25),2.);
  if(iris>.08){
   vec2 l=uv*halfPlane/iris;
   float g=gi;
   float w=min(iris*.165,54.);
   float e=1.-smoothstep(0.,w*1.48,g);
   vec2 j=gradient(l);
   float side=dot(j,vec2(-.55,.83));
   vec3 lip=mix(vec3(1.,.76,.72),vec3(.48,.09,.23),side*.5+.5);
   lip+=vec3(.41,.45,.39)*exp(-pow((g/w-.72)*5.,2.))*(1.-side)*.5;
   lip+=vec3(.37,.24,.27)*exp(-pow((g/w-.065)*19.,2.));
   col=mix(col,lip,e);
  }
  col=mix(col,vec3(1.,.84,.91),lift);   // 하트 면이 화면을 덮을 땐 파스텔로 밝혀 밝기 출렁임을 줄인다(구멍 안은 영향 없음)
  gl_FragColor=vec4(clamp(col,0.,1.)*opacity,opacity);
 }`.replace('smoothstep(.63,.5,n.y)','(1.-smoothstep(.5,.63,n.y))').replace('pow((d+.072)*20.,2.)','pow(abs(d+.072)*20.,2.)').replaceAll('pow((g/w-','pow(abs(g/w-')
;
  const heartD = (x, y) => { const X = Math.sqrt(x * x + 0.0016 + 0.019 * (1 - ss((y + 0.6) / 0.7))) - 0.45, Y = y - 0.24; return (X + Y > 0 || Y > 0 ? Math.hypot(X, Y) : (X - Y) * 0.70710678) - 0.55; };
  const CONTOUR = new Path2D();   // 하트 윤곽(로컬 좌표, 반지름 1 기준, 화면 y 아래가 +). 폴백 하트·동심 하트 자국·아이리스 폴백
  for (let i = 0; i <= 160; i++) {
    const a = Math.PI * 2 * i / 160, x = Math.cos(a), y = Math.sin(a); let lo = 0, hi = 1.5;
    for (let n = 0; n < 16; n++) { const r = (lo + hi) / 2; if (heartD(r * x, r * y) < 0) lo = r; else hi = r; }
    CONTOUR.lineTo(x * lo, -y * lo);
  }
  CONTOUR.closePath();
  const PICK_PATH = new Path2D();   // "PICK" 레터링(p·i·c·k 글리프, u 제외)
  [1, 2, 3].forEach((i) => PICK_PATH.addPath(WORD[i]));
  PICK_PATH.moveTo(354.81, 55); PICK_PATH.arc(332.81, 55, 22, 0, Math.PI * 2);
  if (PICK_PATH.roundRect) PICK_PATH.roundRect(310.85, 88.53, 43.92, 131.76, 22); else PICK_PATH.rect(310.85, 88.53, 43.92, 131.76);
  let gloss = null, glossTried = false, tcNow = 0;
  const FORCE_GL = new URLSearchParams(location.search).get('introgl') === 'force';
  function makeGloss() {
    const a = document.createElement('canvas');
    const g = a.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !FORCE_GL });   // 소프트웨어 렌더러면 컨텍스트가 안 만들어져 2D 폴백 하트로 간다(개발: ?introgl=force 로 우회). drawImage를 같은 태스크에서 바로 하므로 preserveDrawingBuffer 불필요
    if (!g) return null;
    const program = g.createProgram();
    const sh = (type, body) => { const s = g.createShader(type); g.shaderSource(s, body); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(s)); g.attachShader(program, s); };
    sh(g.VERTEX_SHADER, 'attribute vec2 pos;varying vec2 uv;void main(){uv=pos;gl_Position=vec4(pos,0.,1.);}');
    sh(g.FRAGMENT_SHADER, FRAG);
    g.linkProgram(program); if (!g.getProgramParameter(program, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(program));
    g.useProgram(program);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    const pos = g.getAttribLocation(program, 'pos'); g.vertexAttribPointer(pos, 2, g.FLOAT, false, 0, 0); g.enableVertexAttribArray(pos);
    const u = {}; for (const n of ['halfPlane', 'center', 'tilt', 'radius', 'shape', 'iris', 'press', 'light', 'aa', 'rot', 'lift']) u[n] = g.getUniformLocation(program, n);
    a.width = a.height = 1; g.viewport(0, 0, 1, 1); g.uniform2f(u.halfPlane, 1, 1); g.uniform1f(u.radius, 1); g.uniform2f(u.shape, 1, 1); g.drawArrays(g.TRIANGLE_STRIP, 0, 4);   // 1x1 워밍: 첫 실제 draw의 셰이더 최종 링크·할당 비용을 미리 치른다
    a.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gloss = null; });
    const c64 = (x) => Math.ceil(x / 64) * 64;
    return (radius, x, y, sx, sy, angle, tx, ty, press, iris, lift) => {
      const w = Math.min(W / 2, c64(radius * 1.35 + Math.abs(x) + 10)), h = Math.min(H / 2, c64(radius * 1.32 + Math.abs(y) + 10));
      const d = Math.floor(Math.min(dpr, mobile ? 1.1 : 1.7, Math.sqrt((mobile ? 0.9e6 : 1.5e6) / (4 * w * h))) * 20) / 20;   // 0.05 단위로 내림: 연속 변화로 드로잉 버퍼가 매 프레임 재할당되지 않게   // 화면 가득일 때 해상도 캡(셰이더 비용 = 픽셀 수)
      const pw = Math.ceil(2 * w * d), ph = Math.ceil(2 * h * d);
      if (a.width !== pw || a.height !== ph) { a.width = pw; a.height = ph; g.viewport(0, 0, pw, ph); }
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      g.uniform2f(u.halfPlane, w, h); g.uniform2f(u.center, x, -y); g.uniform2f(u.tilt, tx, -ty); g.uniform2f(u.shape, sx, sy);
      g.uniform1f(u.radius, radius); g.uniform1f(u.lift, lift); g.uniform1f(u.press, press); g.uniform1f(u.iris, iris); g.uniform1f(u.aa, 0.91 / d); g.uniform1f(u.rot, angle); g.uniform1f(u.light, 0.078 * Math.sin(tcNow * 4));
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(a, W / 2 - w, H / 2 - h, w * 2, h * 2);
    };
  }
  const HEART_STOPS = [[0, '#ff996f'], [0.16, '#ffb9ad'], [0.34, '#d64b61'], [0.5, '#b43c60'], [0.66, '#e26389'], [0.82, '#e8a9b9'], [1, '#a15ab1']];
  function fallbackHeart(radius, x, y, sx, sy, angle, iris) {   // WebGL 실패 시: 그라데이션 하트(+ 아이리스는 evenodd 클립)
    ctx.save(); ctx.translate(W / 2, H / 2);
    if (iris > 0.1) { const clip = new Path2D(); clip.rect(-W, -H, W * 2, H * 2); clip.addPath(CONTOUR, new DOMMatrix().scale(iris)); ctx.clip(clip, 'evenodd'); }
    ctx.translate(x, y); ctx.rotate(angle); ctx.scale(radius * sx, radius * sy);
    const g = ctx.createLinearGradient(-0.97, 0, 1, 0); HEART_STOPS.forEach(([o, c]) => g.addColorStop(o, c));
    ctx.fillStyle = g; ctx.fill(CONTOUR); ctx.restore();
  }
  const ensureGloss = () => { if (glossTried) return; glossTried = true; try { gloss = makeGloss(); } catch { gloss = null; } };
  // 버튼 기하: 화면 아래쪽 구름 쿠션 위 큰 하트
  const btnR = () => (mobile ? W * 0.3 : Math.min(W * 0.21, H * 0.25));
  const btnY = () => H * (mobile ? 0.7 : 0.64);
  // 하트 상태(t): 등장(elastic 팝) → 꾹(press, 홀드) → 펀치(리바운드 + 부풂) → 카메라 쪽으로 커지며 화면 중앙으로(z)
  function heartAt(t) {
    const R = btnR(), tP = FIN.press, tR = FIN.punch, t0 = JUMP.JER - 0.1;
    const en = t < t0 ? 0 : el7(clamp((t - t0) / 0.4));
    const press = ss((t - tP) / 0.1) * (1 - ss((t - tR) / 0.08)), pk = Math.sin(Math.PI * clamp((t - tR) / 0.3));
    let r = R * en * (1 - 0.05 * press + 0.07 * pk) * (1 + (t < tR ? 0.018 * Math.sin(t * 5.9) * (1 - press) : 0));
    const sx = 1 + 0.08 * press - 0.07 * pk, sy = 1 - 0.1 * press + 0.12 * pk;
    let y = btnY() - H / 2 + R * en * 0.06 * press;
    const z = ss((t - tR) / (FIN.full - tR));   // 팽창은 기하(지수) 보간 → 체감 속도 일정, 전화면 단색 구간 최소
    r = r * (Math.hypot(W, H) * 1.4 / Math.max(r, 1)) ** z; y = lerp(y, 0, z);
    return { R, en, press, pk, r, sx, sy, y, z };
  }
  // 하트 구멍(아이리스) 반지름: full에서 톡 열리고(오버슛) → 가속하며 화면 밖으로
  const irisH0 = () => (mobile ? W * 0.34 : Math.min(W * 0.3, H * 0.4));
  function holeAt(t) {
    if (t < FIN.full) return 0;
    const q1 = clamp((t - FIN.full) / 0.3), q2 = clamp((t - FIN.full - 0.32) / (FIN.iris - FIN.full - 0.32)), c1 = 1.25;
    const eg = 1 + (c1 + 1) * (q1 - 1) ** 3 + c1 * (q1 - 1) ** 2;
    return irisH0() * eg + Math.hypot(W, H) * 0.95 * q2 ** 2.3;
  }
  let logoU = null;   // 로고 u 글리프 자리(핸드오프가 이어받는 DOM u와 같은 위치·크기)
  const getLogoU = () => {
    if (!logoU) { const r = logo.getBoundingClientRect(), s = r.width / LOGO.w, uh = U_GLYPH.h * s; logoU = { x: r.left + (U_GLYPH.cx - LOGO.x) * s, y: r.top + (U_GLYPH.bottom - LOGO.y) * s - 0.5 * uh, h: uh }; }
    return logoU;
  };
  // 하트 위의 u: 낙하(스트레치) → 꾹 스쿼시 → 펀치로 튕겨 로고 u 자리로 휘리릭(1바퀴) 날아가 DOM u에게 바통
  const feetOf = (h) => H / 2 + h.y - 0.62 * h.r * h.sy;
  function drawFinaleU(t, h) {
    if (t < FIN.fall || t >= FIN.full) return;
    const uA = uSizeA() * 1.3, L = getLogoU();
    let x = W / 2, y, uH = uA, sx = 1, sy = 1, rot = 0, ga = 0.67;
    if (t < FIN.press) { const q = (t - FIN.fall) / (FIN.press - FIN.fall); sy = 1 + 0.25 * q; sx = 1 - 0.12 * q; y = lerp(H / 2, feetOf(h) - 0.5 * uH * sy, q ** 1.8); }
    else if (t < FIN.punch) { const k = ss((t - FIN.press) / 0.05); sy = lerp(1.25, 0.66, k); sx = lerp(0.88, 1.25, k); y = feetOf(h) - 0.5 * uH * sy; }
    else {
      const q = clamp((t - FIN.punch) / (FIN.full - FIN.punch)), y0 = feetOf(heartAt(FIN.punch)) - 0.33 * uH, s = 0.35 * (1 - q) ** 1.4;
      x = lerp(W / 2, L.x, ss(q)); y = lerp(y0, L.y, 1 - (1 - q) ** 3) - Math.sin(Math.PI * q) * H * 0.1;
      uH = lerp(uA, L.h, q); rot = -Math.PI * 2 * ss(Math.min(1, q / 0.5)); sy = 1 + s; sx = 1 - 0.5 * s; ga = 0.67 * (1 - q);
    }
    drawU(x, y, uH, rot, 1, sx, sy, { gs: 0.79, ga, rim: true });
  }
  const DOTS_X = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];
  function drawFinale(t) {
    if (t < JUMP.JER - 0.12 || t > FIN.iris + 0.04) return;
    tcNow = t;
    const h = heartAt(t); if (h.en <= 0.001) return;
    const R = h.R, bx = W / 2, by0 = btnY(), fadeS = 1 - ss(h.z / 0.5), tR = FIN.punch;
    if (fadeS > 0.01) {
      // 쿠션 구름(맨 위 구름): 하트 아래에서 눌렸다 튀어 오른다
      const cw = R * 4.4, k = cw / CS.w, sc = 0.7 + 0.3 * Math.min(1, h.en), syc = 1 - 0.06 * h.press + 0.05 * h.pk, surf = by0 + R * 0.58 + R * 0.03 * h.press;
      ctx.globalAlpha = 0.85 * Math.min(1, h.en) * fadeS; ctx.drawImage(cloudSpr[2], bx - cw * sc / 2, surf - CS.ys * k * sc * syc, cw * sc, CS.h * k * sc * syc);
      // 도트 그리드: 하트가 누르면 점들이 바깥으로 밀리며 작아진다
      ctx.fillStyle = '#fff';
      for (let iy = 0; iy < 3; iy++) for (let i = 0; i < DOTS_X.length; i++) {
        const gx = DOTS_X[i] * R * 0.36, gy = R * (0.62 + iy * 0.15), dist = Math.hypot(gx, gy - R * 0.5) / R, fall = Math.exp(-dist * dist), push = h.press * R * 0.09 * fall, ang = Math.atan2(gy - R * 0.5, gx);
        ctx.globalAlpha = 0.6 * Math.min(1, h.en) * fadeS; ctx.beginPath(); ctx.arc(bx + gx + Math.cos(ang) * push, by0 + gy + Math.sin(ang) * push, R * 0.02 * (1 - 0.4 * h.press * fall) * (1 - iy * 0.12), 0, Math.PI * 2); ctx.fill();
      }
      // 동심 하트 자국: 꾹 누를 때 쿠션 위로 하트 링이 퍼진다
      const s = t - FIN.press;
      if (s > 0 && s < 0.75) {
        for (let i = 0; i < 4; i++) {
          const kk = R * (1.12 + 0.3 * i + 0.55 * (1 - (1 - clamp(s / 0.5)) ** 2)), al = (0.7 - 0.13 * i) * ss(s / 0.05) * (1 - ss((s - 0.3) / 0.45)) * fadeS;
          if (al <= 0.01) continue;
          ctx.save(); ctx.translate(bx, by0 + R * 0.02); ctx.scale(kk, kk * 0.975);
          ctx.globalAlpha = al; ctx.lineWidth = 2.2 / kk; ctx.strokeStyle = '#fff'; ctx.stroke(CONTOUR);
          ctx.translate(0, 2.4 / kk); ctx.globalAlpha = al * 0.55; ctx.strokeStyle = '#d9a8e6'; ctx.stroke(CONTOUR); ctx.restore();
        }
      }
      ctx.globalAlpha = 1;
    }
    // 광택 젤리 하트 본체(+ 아이리스 구멍)
    const rel = t < tR ? 1 : 0.3, tx = -0.093 * Math.cos(t * 2) * (1 - 0.8 * h.press) * rel, ty = 0.068 * Math.sin(t * 3.1) * (1 - 0.8 * h.press) * rel;
    const ang = 0.017 * Math.sin(t * 4) * (1 - h.press) + 0.07 * h.pk, hole = holeAt(t);
    if (gloss) gloss(h.r, 0, h.y, h.sx, h.sy, ang, tx, ty, h.press, hole, 0.5 * ss(h.z / 0.5)); else fallbackHeart(h.r, 0, h.y, h.sx, h.sy, ang, hole);
    ctx.globalAlpha = 1;
    // PICK 레터링(펀치 직후 사라진다)
    const la = (1 - ss((t - tR) / 0.12)) * Math.min(1, h.en);
    if (la > 0.01 && h.z < 0.3) {
      ctx.save(); ctx.translate(W / 2, H / 2 + h.y); ctx.rotate(ang - 0.01); ctx.scale(h.sx, h.sy); ctx.translate(h.r * tx * 0.32, h.r * (-0.082 + ty * 0.32));
      const k = h.r * 1.245 / 630; ctx.scale(k, k); ctx.translate(-395, -165);
      ctx.globalAlpha = la * 0.29; ctx.fillStyle = '#9b365f'; ctx.translate(0, 7); ctx.fill(PICK_PATH); ctx.translate(0, -7);
      ctx.globalAlpha = la; ctx.fillStyle = '#fffcf9'; ctx.fill(PICK_PATH); ctx.restore(); ctx.globalAlpha = 1;
    }
    drawFinaleU(t, h);
    // 아이리스가 열릴 때 별이 바깥으로 퍼진다
    const dt = t - FIN.full;
    if (dt > 0 && dt < 0.7) {
      const N = mobile ? 12 : 20, q = dt / 0.7, eo = 1 - (1 - q) ** 2, h0 = irisH0();
      for (let i = 0; i < N; i++) {
        const a = i * 2.399, f1 = (i * 0.37) % 1, f2 = (i * 0.73) % 1, d = h0 * 0.55 + H * (0.55 + 0.5 * f1) * eo;
        drawSpark(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d * 0.8, H * (0.012 + 0.012 * f2) * (1 - 0.3 * q), a * 0.3 + dt * 2, (1 - q) * 0.95, true, false);
      }
    }
  }
  function draw(t) {
    if (t > 0.35) ensureGloss();   // 셰이더 컴파일은 점프 중간에 미리(정점 hang에서 끊기지 않게)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    if (t < T.bIn) {
      drawFlight(t);   // 1) 주인공 구간: 비행 + 잼 먹기(위 drawFlight)
      drawFinale(t);   // 정점 직전부터 아래쪽 구름 위에 하트 PICK 버튼이 팝으로 나타난다
    } else if (t < FIN.iris + 0.04) {
      // 2) 엔딩: 리본 꼬리는 낙하 끝에서 옅어지고, 하트 PICK 버튼 → 꾹 → 펀치 → 하트 아이리스(위 drawFinale)
      const ra = 1 - clamp((t - T.bIn) / P(0.2));
      if (ra > 0) { drawTwinkles(t, ra); drawHang(t, ra); }
      drawFinale(t);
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
          { transform: `${base} translate3d(0, 0, 0) scale(1)`, opacity: 0.55, offset: 0.36 },
          { transform: `${base} translate3d(0, 0, 0) scale(1.02)`, opacity: 0.55, offset: 0.5, easing: 'cubic-bezier(.45,0,.9,.6)' },
          { transform: `${base} translate3d(0, -34svh, 0) scale(1.4)`, opacity: 0 },
        ], { duration: Pms(920), delay: at(T.cloudAt + (R - 1 - r) * P(0.05) + c * P(0.02)), fill: 'both' });
      }
    }
    // 하늘 → 노을: 하늘 레이어만 구름 사이로 페이드아웃하면 아래의 히어로 배경(노을·하단 구름·반짝이)이 드러난다. 그 뒤로 걷히는 장면은 없다
    add(sky, [{ opacity: 1 }, { opacity: 0 }], { duration: T.swapDur * 1000, delay: at(T.swap), easing: 'ease-in-out', fill: 'both' });
    add(sky, [{ visibility: 'visible' }, { visibility: 'hidden' }], { duration: 1, delay: at(T.swap + T.swapDur + 0.05), fill: 'forwards' });   // 가려진 뒤 하늘 레이어는 더 안 그린다
    // 히어로 노을 레이어(air)의 느린 돌리: 카메라가 하단 기준으로 살짝 물러난다(cover 직후 끝 = 최종 CSS 값과 같다)
    add(air, [{ transform: 'scale(1.1)' }, { transform: 'scale(1)' }], { duration: (T.cover - T.swap + 0.15) * 1000, delay: at(T.swap), easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'backwards' });
    // 로고 자리의 u 하나만(글자 순차 팝 없음): 하트 아이리스가 화면을 덮는 순간 같은 자리·크기로 나타나 짧게 젤리 팝 → 이후는 기존 핸드오프(가운데로 이동 + 그라데이션 → 3D U)
    uCh.style.transformOrigin = ORG[0];
    add(uCh, [{ opacity: 0 }, { opacity: 1 }], { duration: 1, delay: at(FIN.full), fill: 'both' });   // 캔버스 u가 로고 u 자리·크기에 정확히 도착하는 프레임에 한 번에 교체(크로스페이드 없음 = 이중상 방지)
    add(uCh, [{ transform: 'scale(.9, 1.12)' }, { transform: 'scale(1, 1)' }], { duration: 300, delay: at(FIN.full), easing: E_POP, fill: 'both' });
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
      sizeFx(); jamPos = null; logoR = null;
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
    if (ended || hiddenAt) return;   // 숨김 동안 시계 정지(돌아오면 onVis가 다시 건다)
    const tt = HOLD_T != null ? HOLD_T : (now - t0) / 1000;   // 개발용 ?introhold=1: 시계 고정(스크린샷)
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
