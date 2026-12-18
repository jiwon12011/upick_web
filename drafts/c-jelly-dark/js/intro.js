// 시안 C 인트로(B안) — 차콜 화면(테두리 프레임)의 UPICK 로고 → PICK 낙하·U 가운데로 → U 뒤 paper 원이 화면을 덮음
//   → 덮인 프레임에 같은 자리·크기의 3D 젤리 U로 교체(실측 보정, 2D는 2프레임 뒤 컷) → y 2π 회전·홈 위 호버 한 박자 → 착지(elastic) → 오브·제목 글자 팝·내비 낙하·서브카피.
// 히어로 → 다음(커튼·U 하강·착지·리본·모바일 바톤)은 건드리지 않는다: 인트로가 끝나면 젤리 U는 홈 포즈에서 일반 pose(y)로 이어진다.
//
// 구조
// - 재생 여부: index.html head 인라인 스크립트가 첫 페인트 전에 html.intro-on을 붙인다(매 방문 재생. 생략 = 해시 딥링크·reduced-motion, 개발용 ?intro=0/1).
// - 1단계(테두리 프레임·로고 팝·색 순환·그라데이션 고정)는 css/intro.css 애니메이션 → JS 도착 전, 첫 페인트부터 돈다.
//   t0 = 그 CSS 애니메이션의 startTime. 이후 시각은 모두 t0 기준.
// - 2단계부터 DOM은 WAAPI(transform/opacity/개별 scale·translate, 글자 색 계단)만. 젤리 U 포즈는 jelly-hero의 rAF가 poseAt(now)로 읽는다.
//   이산 이벤트(낙하 시작·블롭 시작·덮기·출렁임·끝)는 rAF 한 루프가 시각만 본다. GSAP 불필요.
// - 스킵 없음(사용자 결정): 인트로 동안 휠·터치 이동·스크롤 키는 preventDefault로 막고(overflow 잠금 없음 = CLS 0) 끝나면 즉시 리스너를 뗀다.
//   스크롤바 드래그는 막을 수 없다 → scrollY가 바뀌어도 그대로 두고 계속 재생(끝나면 히어로가 그 y에서 이어진다).
//   리사이즈 = 재측정만. 탭 숨김 = 전체 일시정지(t0를 숨긴 시간만큼 민다) → 돌아오면 이어 재생.
//   안전장치만 강제 종료: 덮기가 cap(데스크톱 3.0s·모바일 2.4s)까지 안 되면(느린 기기·늦은 JS) 오버레이를 걷고 최종 상태.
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
const p2out = (t) => 1 - (1 - t) ** 3;
const el7 = elasticOut(1, 0.7);

// 로고 viewBox(11 5 626 308)와 U 글리프(getBBox 실측)
const LOGO = { x: 11, y: 5, w: 626 };
const XFADE = 0.09;   // 2D → 3D U 교체: 3D가 2D와 같은 정지 포즈로 머무는 시간(s, 실제 cover() 호출 시각 기준). 2D는 이 안(U_OUT)에 빠진다
// 2D U 퇴장: 페이드 없이 2프레임(33ms) 불투명 유지 뒤 컷. 3D 점이 2D 점보다 지름 15~20% 작고 왼쪽 아래로 7~8px(1440) 어긋나
// 반투명 겹침 프레임(예전 ease-in 80ms의 불투명도 ~.55)에서 점이 둘로 보였다 → 겹침 프레임 자체를 없앤다(불투명 2D가 3D 첫 프레임을 가린다)
const U_OUT = { ms: 33, easing: 'steps(1, end)' };
const U_GLYPH = { cx: 76.85, cy: 137.23, bottom: 220.05, h: 165.65 };
// 3D 메시(튜브+캡+점)는 글리프보다 몸통이 크게 나온다: k = 글리프 높이/Ubase 그대로면 몸통 폭 +5.6%·높이 +9.3%(왼쪽 줄기 윗단 17px 위, 1440).
// 2D·3D를 같은 포즈로 찍어 비교(CDP, 1440×900·1920×1080·1440×700·390×844 일치)한 보정: 배율 ×0.93(바닥 고정), x −0.9% 글리프 높이.
// 보정 뒤 몸통 폭 −1.7%·높이 +1.1%, 바닥 0~1px. 점은 메시 쪽이 지름 −25%라 크기를 못 맞추고 2D 점 안쪽에 들어오게만 맞췄다
const U_FIT = { k: 0.93, x: -0.009 };

// 시각표(초, t0 기준). 히어로 등장은 덮기(cover) 기준 상대값
const DESK = {
  fall: 2.00, fallDur: 0.40, fallGap: 0.04, move: [2.05, 2.50], ufill: [2.05, 0.30],
  blob: 2.25, blobDur: 0.55, blobs: [[0, 0, 1, 2.25], [-0.30, 0.35, 0.6, 2.32], [0.25, -0.35, 0.55, 2.39], [0.35, 0.30, 0.5, 2.46]],
  cover: 2.80, land: 0.88, hover: 0.11, spin: 1.18, kick: 0.88, orb: 0.98, orbDur: 0.8, h1: 0.91, h1Gap: 0.02, nav: 0.95, store: 0.95, cap: 3.0,
};
const MOB = {
  fall: 1.40, fallDur: 0.30, fallGap: 0.04, move: [1.42, 1.80], ufill: [1.42, 0.20],
  blob: 1.55, blobDur: 0.40, blobs: [[0, 0, 1, 1.55], [-0.30, 0.35, 0.6, 1.62]],
  cover: 1.95, land: 0.70, hover: 0.09, spin: 0.95, kick: 0.70, orb: 0.78, orbDur: 0.7, h1: 0.73, h1Gap: 0.04, nav: 0.75, store: 0.75, cap: 2.4,
};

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
  html.classList.add('intro-run');   // css 안전장치(JS 없을 때 3.6s 자동 걷힘) 해제

  const mobile = matchMedia('(max-width: 767px)').matches;
  const T = mobile ? MOB : DESK;
  const logo = overlay.querySelector('[data-intro-logo]');
  const chars = [...logo.querySelectorAll('.c-intro__ch')];
  const uCh = logo.querySelector('.c-intro__ch--u');
  const uGrad = uCh?.querySelector('.c-intro__ugrad');
  const pick = chars.filter((c) => c !== uCh);
  const blobEls = [...overlay.querySelectorAll('.c-intro__blob')].slice(0, T.blobs.length);
  const stage = document.querySelector('[data-hero-stage]');
  const title = stage?.querySelector('.c-hero__title > [aria-hidden="true"]');
  const units = title ? [...title.querySelectorAll(mobile ? '.c-hero__w' : '.c-hero__ch')] : [];
  const orb = stage?.querySelector('.c-hero__orb');
  const nav = document.querySelector('.c-nav');
  const store = document.querySelector('.c-store');

  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  const anims = [];
  let ended = false, covered = false, forced = false, raf = 0, G = null, uMove = null, hiddenAt = 0, tc = 0;

  // t0 = 1단계 CSS 애니메이션 시작 시각(문서 타임라인 = performance.now 기준). 아직 대기 중이면 지금으로 두고 준비되면 보정
  let t0 = performance.now();
  const first = chars[0]?.getAnimations?.()[0];
  if (first?.startTime != null) t0 = first.startTime;
  else first?.ready.then(() => { if (first.startTime != null && !covered) t0 = first.startTime; }).catch(() => {});
  mark('intro:start', t0);

  const at = (sec) => t0 + sec * 1000 - performance.now();   // WAAPI delay(ms). 음수면 그만큼 진행된 상태로 시작
  const add = (el, kf, opts) => {
    if (!el) return null;
    const a = el.animate(kf, opts);
    anims.push(a);
    return a;
  };

  // ---------- 측정(낙하 시작 때, 리사이즈 때 다시) ----------
  function measure() {
    const r = logo.getBoundingClientRect();
    const s = r.width / LOGO.w;
    const m = jelly.intro.metrics();
    const W = m.W || overlay.clientWidth, H = m.H || overlay.clientHeight;
    const ux = r.left + (U_GLYPH.cx - LOGO.x) * s, uh = U_GLYPH.h * s;
    G = {
      W, H,
      dx: W / 2 - ux,                                   // U를 가운데(x = W/2 = 홈 x)로
      ucy: r.top + (U_GLYPH.cy - LOGO.y) * s,           // 블롭 중심 = U 중심
      gx: W / 2 + U_FIT.x * uh,                         // 3D U 교체 위치(실측 보정, U_FIT)
      gy: r.top + (U_GLYPH.bottom - LOGO.y) * s,        // 3D U 바닥 = 2D U 바닥
      k: (uh / (m.Ubase || 1)) * U_FIT.k,               // 3D U 배율
    };
  }

  // ---------- 젤리 U 포즈(교체 후): jelly-hero의 rAF가 매 프레임 읽는다 ----------
  function poseAt(now) {
    const home = jelly.intro.home();
    // 한 박자 착지: 교체(XFADE) 정지 → ease-in-out 회전·이동(끝 속도 0) → 호버(T.hover, 스트레치 최대·거의 정지) → T_land 착지(elastic)
    // 기준은 명목 시각이 아니라 cover()가 실제로 불린 시각(tc): 명목 기준이면 3D가 뜨자마자 회전·확대가 시작돼 높이가 샜다
    const ts = (now - tc) / 1000, Th = T.land - T.hover, EP = 0.94, EH = 0.97;
    const u1 = clamp((ts - XFADE) / (Th - XFADE));
    const eio = u1 < 0.5 ? 4 * u1 ** 3 : 1 - (-2 * u1 + 2) ** 3 / 2;   // 시작 완만·끝 감속: 교체 직후 속도 점프 없음
    const ul = clamp((ts - T.land) / (T.spin - T.land));
    const landed = ts >= T.land;
    const e = landed ? lerp(EH, 1, p2out(ul)) : ts >= Th ? lerp(EP, EH, clamp((ts - Th) / T.hover)) : EP * eio;
    const el = el7(ul);
    // 스트레치 A: 0에서 ease-in으로 올라 호버에서 최대(.46) 유지 → 착지 시 elastic으로 스쿼시까지 뒤집힘
    const A = landed ? 0.46 * (1 - el) : 0.46 * u1 * u1;
    const gyE = lerp(G.gy, home.gy, EH);
    // 바닥 그림자 1회 눌림: 착지 순간 .9 → 1.0 → .9
    const press = landed ? 0.1 * Math.sin(Math.PI * clamp(ul / 0.6)) : 0;
    return {
      gx: lerp(G.gx, home.gx, e), gy: landed ? lerp(gyE, home.gy, el) : lerp(G.gy, home.gy, e), k: lerp(G.k, home.k, e),
      sx: 1 - A * 0.09, sy: 1 + A * 0.22, rot: Math.PI * 2 * (1 - e), tiltZ: -0.12 * e, idleW: e, shadow: 0.9 * e + press,
    };
  }

  // ---------- 이벤트 ----------
  function fall() {
    measure();
    // P·I·C·K: 아래로 떨어지며 사라짐(±8° 교대)
    pick.forEach((c, i) => add(c, [
      { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1 },
      { transform: `translate3d(0, 30svh, 0) rotate(${i % 2 ? 4 : -4}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate3d(0, 60svh, 0) rotate(${i % 2 ? 8 : -8}deg)`, opacity: 0 },
    ], { duration: T.fallDur * 1000, delay: at(T.fall + i * T.fallGap), easing: P2IN, fill: 'forwards' }));
    // U: 가운데로 + 로컬 대각 그라데이션(3D U와 같은 색 축)으로 크로스페이드
    uMove = add(uCh, moveKf(), { duration: (T.move[1] - T.move[0]) * 1000, delay: at(T.move[0]), easing: P2IO, fill: 'forwards' });
    add(uGrad, [{ opacity: 0 }, { opacity: 1 }], { duration: T.ufill[1] * 1000, delay: at(T.ufill[0]), fill: 'forwards' });
    placeBlobs();
    blobEls.forEach((b, i) => {
      add(b, [{ transform: 'scale(.1)' }, { transform: 'scale(1)' }], { duration: T.blobDur * 1000, delay: at(T.blobs[i][3]), easing: P3OUT, fill: 'forwards' });
    });
  }
  const moveKf = () => [{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${G.dx.toFixed(1)}px, 0, 0)` }];
  // 덮는 원: 최종 지름 div를 scale .1 → 1(단색 paper, 보더·그림자 없음). R = U 중심에서 가장 먼 모서리 × 1.05
  function placeBlobs() {
    const cx = G.W / 2, cy = G.ucy;
    const R = Math.hypot(Math.max(cx, G.W - cx), Math.max(cy, G.H - cy)) * 1.05;
    blobEls.forEach((b, i) => {
      const [ox, oy, rf] = T.blobs[i];
      const r = rf * R, x = cx + ox * G.H, yy = cy + oy * G.H;
      b.style.cssText = `left:${(x - r).toFixed(1)}px;top:${(yy - r).toFixed(1)}px;width:${(2 * r).toFixed(1)}px;height:${(2 * r).toFixed(1)}px;will-change:transform`;
    });
  }
  // 리사이즈: 레이아웃만 다시 잰다(U 이동 끝점·블롭 자리·3D 교체 포즈). 시각표는 그대로. jelly-hero의 ResizeObserver(rAF) 뒤에 읽게 2프레임 미룬다
  let rz = 0;
  function onResize() {
    if (!G || ended) return;
    cancelAnimationFrame(rz);
    rz = requestAnimationFrame(() => { rz = requestAnimationFrame(() => {
      if (ended) return;
      measure();
      uMove?.effect?.setKeyframes(moveKf());
      placeBlobs();
    }); });
  }

  function blobStart() {
    mark('blob:start');
    // 블롭 1.1s 동안 GL 부팅(import·compile·첫 render·setSize)을 하지 않는다. 아직이면 폴백 SVG U로 교체·회전
    if (!jelly.intro.glReady) jelly.intro.pauseGL(true);
    heroIn();
  }

  // 히어로 등장: 지금(오버레이 아래, 블롭 시작) 시작 상태로 두고(fill backwards) 덮기 뒤 시각에 각각 튀어나온다.
  // LCP: 제목·서브는 첫 페인트부터 완성 상태로 칠해져 있었다(여기서 처음 줄인다)
  function heroIn() {
    const c = T.cover;
    title?.parentElement.classList.add('is-pop');   // 글자 inline-block(transform 가능). 끝에서 뗀다
    add(orb, [{ scale: '0' }, { scale: '1' }], { duration: T.orbDur * 1000, delay: at(c + T.orb), easing: E_SOFT, fill: 'backwards' });
    units.forEach((el, i) => {
      const d = at(c + T.h1 + i * T.h1Gap);
      add(el, [{ transform: 'translate3d(0, .15em, 0) scale(.6)' }, { transform: 'none' }], { duration: 550, delay: d, easing: E_POP, fill: 'backwards' });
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
    overlay.classList.add('is-covered');      // 배경·블롭·PICK 숨김(paper = 히어로 배경) → 2D U만 남는다
    jelly.intro.play(poseAt);                 // 같은 자리·크기의 3D U(또는 폴백 SVG U)가 아래에서 보인다(XFADE 동안 정지)
    // 2D U는 2프레임 불투명으로 3D 첫 프레임을 가린 뒤 한 번에 빠진다(33ms < XFADE 90ms) → 점 두 개가 반투명으로 겹치는 프레임 없음
    add(uCh, [{ opacity: 1 }, { opacity: 0 }], { duration: U_OUT.ms, easing: U_OUT.easing, fill: 'forwards' });
  }

  const endAt = T.cover + Math.max(T.spin, T.nav + 0.8, T.orb + T.orbDur, T.h1 + (units.length - 1) * T.h1Gap + 0.55);
  const events = [
    { t: T.fall, fn: fall },
    { t: T.blob, fn: blobStart },
    { t: T.cover, fn: cover },
    { t: T.cover + Math.max(T.kick, XFADE + 0.1), fn: () => jelly.intro.kick(1) },   // 출렁임 임펄스는 교체가 끝난 뒤(착지 무렵)
    { t: endAt, fn: end },
  ];

  function loop(now) {
    raf = 0;
    if (ended || hiddenAt) return;   // 숨김 동안 시계 정지(돌아오면 onVis가 다시 건다)
    const tt = (now - t0) / 1000;
    if (!covered && tt > T.cap) { forceEnd(); return; }   // 덮기가 늦으면(느린 기기·늦은 JS) 강제 종료(안전장치)
    while (!forced && events.length && tt >= events[0].t) events.shift().fn();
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
    removeInputs();
    anims.forEach((a) => a.cancel());   // 모든 끝값 = 원래 CSS 값 → cancel이 곧 최종 상태(인라인 흔적 없음)
    anims.length = 0;
    title?.parentElement.classList.remove('is-pop');
    overlay.remove();
    html.classList.remove('intro-on', 'intro-run');
    jelly.intro.end();
    jelly.relayout?.();                  // 제목 글자 상자(카피 회피)를 최종 레이아웃으로 다시 잰다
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
