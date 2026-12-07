// 시안 C 인트로(B안) — 플럼 화면의 UPICK 로고 → PICK 낙하·U 가운데로 → U 뒤 paper 원이 화면을 덮음
//   → 덮인 프레임에 같은 자리·크기의 3D 젤리 U로 교체(0.12s) → y 2π 회전·홈 착지(elastic) → 오브·제목 글자 팝·내비 낙하·서브카피.
// 히어로 → 다음(커튼·U 하강·착지·리본·모바일 바톤)은 건드리지 않는다: 인트로가 끝나면 젤리 U는 홈 포즈에서 일반 pose(y)로 이어진다.
//
// 구조
// - 재생 여부: index.html head 인라인 스크립트가 첫 페인트 전에 html.intro-on을 붙인다(재방문·새로고침/뒤로·해시·reduced·데이터 절약이면 생략, ?intro=0/1).
// - 1단계(로고 팝·색 순환·그라데이션 고정·라벨·아이콘)는 css/intro.css 애니메이션 → JS 도착 전, 첫 페인트부터 돈다.
//   t0 = 그 CSS 애니메이션의 startTime. 이후 시각은 모두 t0 기준.
// - 2단계부터 DOM은 WAAPI(transform/opacity/개별 scale·translate, 글자 색 계단)만. 젤리 U 포즈는 jelly-hero의 rAF가 poseAt(now)로 읽는다.
//   이산 이벤트(낙하 시작·블롭 시작·덮기·출렁임·끝)는 rAF 한 루프가 시각만 본다. GSAP 불필요.
// - 스킵: 휠·터치·키·클릭·스크롤(y>0, main.js)·리사이즈·탭 숨김 → 250ms 안에 히어로 최종 상태. 덮기가 cap(데스크톱 3.0s·모바일 2.4s)까지 안 되면 강제 스킵.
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
const P2IN = 'cubic-bezier(.32,0,.67,0)', P2OUT = 'cubic-bezier(.33,1,.68,1)', P2IO = 'cubic-bezier(.65,0,.35,1)', P3OUT = 'cubic-bezier(.25,1,.5,1)';
const p2out = (t) => 1 - (1 - t) ** 3;
const el7 = elasticOut(1, 0.7);

// 로고 viewBox(11 5 626 308)와 U 글리프(getBBox 실측)
const LOGO = { x: 11, y: 5, w: 626 };
const XFADE = 0.12;   // 2D → 3D U 교체 크로스페이드(s)
const U_GLYPH = { cx: 76.85, cy: 137.23, bottom: 220.05, h: 165.65 };

// 시각표(초, t0 기준). 히어로 등장은 덮기(cover) 기준 상대값
const DESK = {
  fall: 2.00, fallDur: 0.40, fallGap: 0.04, move: [2.05, 2.50], ufill: [2.05, 0.30],
  blob: 2.25, blobDur: 0.55, blobs: [[0, 0, 1, 2.25], [-0.30, 0.35, 0.6, 2.32], [0.25, -0.35, 0.55, 2.39], [0.35, 0.30, 0.5, 2.46]],
  cover: 2.80, spin: 1.0, kick: 0.90, orb: 0.20, orbDur: 0.9, h1: 0.45, h1Gap: 0.035, nav: 0.80, store: 0.90, sub: 1.10, subDur: 0.5, cap: 3.0,
};
const MOB = {
  fall: 1.40, fallDur: 0.30, fallGap: 0.04, move: [1.42, 1.80], ufill: [1.42, 0.20],
  blob: 1.55, blobDur: 0.40, blobs: [[0, 0, 1, 1.55], [-0.30, 0.35, 0.6, 1.62]],
  cover: 1.95, spin: 0.8, kick: 0.70, orb: 0.15, orbDur: 0.8, h1: 0.35, h1Gap: 0.06, nav: 0.60, store: 0.70, sub: 0.85, subDur: 0.45, cap: 2.4,
};

export function mountIntro({ jelly } = {}) {
  const html = document.documentElement;
  const overlay = document.querySelector('[data-intro]');
  const off = { active: false, done: Promise.resolve(), skip() {} };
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
  const decor = [...overlay.querySelectorAll('.c-intro__label, .c-intro__icons')];
  const blobEls = [...overlay.querySelectorAll('.c-intro__blob')].slice(0, T.blobs.length);
  const stage = document.querySelector('[data-hero-stage]');
  const title = stage?.querySelector('.c-hero__title > [aria-hidden="true"]');
  const units = title ? [...title.querySelectorAll(mobile ? '.c-hero__w' : '.c-hero__ch')] : [];
  const sub = stage?.querySelector('.c-hero__sub');
  const orb = stage?.querySelector('.c-hero__orb');
  const nav = document.querySelector('.c-nav');
  const store = document.querySelector('.c-store');

  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  const anims = [];
  let ended = false, covered = false, skipping = false, raf = 0, skipT0 = 0, skipFrom = null, G = null;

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

  // ---------- 측정(낙하 시작 때 1회; 이후 리사이즈는 스킵) ----------
  function measure() {
    const r = logo.getBoundingClientRect();
    const s = r.width / LOGO.w;
    const m = jelly.intro.metrics();
    const W = m.W || overlay.clientWidth, H = m.H || overlay.clientHeight;
    const ux = r.left + (U_GLYPH.cx - LOGO.x) * s;
    G = {
      W, H,
      dx: W / 2 - ux,                                   // U를 가운데(x = W/2 = 홈 x)로
      ucy: r.top + (U_GLYPH.cy - LOGO.y) * s,           // 블롭 중심 = U 중심
      gy: r.top + (U_GLYPH.bottom - LOGO.y) * s,        // 3D U 바닥(교체 위치)
      k: (U_GLYPH.h * s) / (m.Ubase || 1),              // 3D U 배율(2D U 높이 = Ubase × k)
    };
  }

  // ---------- 젤리 U 포즈(교체 후): jelly-hero의 rAF가 매 프레임 읽는다 ----------
  function poseAt(now) {
    const home = jelly.intro.home();
    // 교체 크로스페이드(0.12s) 동안은 2D U와 정확히 같은 정지 포즈, 그 뒤 회전·홈 이동(끝 시각은 cover + spin 유지)
    const u = clamp((now - t0 - (T.cover + XFADE) * 1000) / ((T.spin - XFADE) * 1000));
    const e = p2out(u), el = el7(u), ov = el - e;   // ov = elastic 출렁임 몫(스쿼시·스트레치)
    const P = {
      gx: home.gx, gy: lerp(G.gy, home.gy, el), k: lerp(G.k, home.k, e),
      sx: 1 - ov * 0.25, sy: 1 + ov * 0.5, rot: Math.PI * 2 * (1 - e), tiltZ: -0.12 * e, idleW: e,
    };
    if (!skipping) return P;
    const f = p2out(clamp((now - skipT0) / 200));
    const S = skipFrom || P;
    return {
      gx: home.gx, gy: lerp(S.gy, home.gy, f), k: lerp(S.k, home.k, f), sx: lerp(S.sx, 1, f), sy: lerp(S.sy, 1, f),
      rot: lerp(S.rot, 0, f), tiltZ: lerp(S.tiltZ, -0.12, f), idleW: lerp(S.idleW, 1, f),
    };
  }

  // ---------- 이벤트 ----------
  function fall() {
    measure();
    // P·I·C·K: 아래로 떨어지며 사라짐(±8° 교대), 라벨·아이콘은 걷힘
    pick.forEach((c, i) => add(c, [
      { transform: 'translate3d(0, 0, 0) rotate(0deg)', opacity: 1 },
      { transform: `translate3d(0, 30svh, 0) rotate(${i % 2 ? 4 : -4}deg)`, opacity: 1, offset: 0.5 },
      { transform: `translate3d(0, 60svh, 0) rotate(${i % 2 ? 8 : -8}deg)`, opacity: 0 },
    ], { duration: T.fallDur * 1000, delay: at(T.fall + i * T.fallGap), easing: P2IN, fill: 'forwards' }));
    decor.forEach((d) => add(d, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, delay: at(T.fall), fill: 'forwards' }));
    // U: 가운데로 + 로컬 대각 그라데이션(3D U와 같은 색 축)으로 크로스페이드
    add(uCh, [{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${G.dx.toFixed(1)}px, 0, 0)` }],
      { duration: (T.move[1] - T.move[0]) * 1000, delay: at(T.move[0]), easing: P2IO, fill: 'forwards' });
    add(uGrad, [{ opacity: 0 }, { opacity: 1 }], { duration: T.ufill[1] * 1000, delay: at(T.ufill[0]), fill: 'forwards' });
    // 덮는 원: 최종 지름 div를 scale .1 → 1(단색 paper, 보더·그림자 없음). R = U 중심에서 가장 먼 모서리 × 1.05
    const cx = G.W / 2, cy = G.ucy;
    const R = Math.hypot(Math.max(cx, G.W - cx), Math.max(cy, G.H - cy)) * 1.05;
    blobEls.forEach((b, i) => {
      const [ox, oy, rf, t] = T.blobs[i];
      const r = rf * R, x = cx + ox * G.H, yy = cy + oy * G.H;
      b.style.cssText = `left:${(x - r).toFixed(1)}px;top:${(yy - r).toFixed(1)}px;width:${(2 * r).toFixed(1)}px;height:${(2 * r).toFixed(1)}px;will-change:transform`;
      add(b, [{ transform: 'scale(.1)' }, { transform: 'scale(1)' }], { duration: T.blobDur * 1000, delay: at(t), easing: P3OUT, fill: 'forwards' });
    });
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
    add(sub, [{ transform: 'translate3d(0, .5em, 0)', opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: T.subDur * 1000, delay: at(c + T.sub), easing: P2OUT, fill: 'backwards' });
    // 내비: CSS transform(translateX -50%)과 안 겹치게 개별 translate 속성
    add(nav, [{ translate: '0 calc(-100% - 40px)' }, { translate: '0 0' }], { duration: 800, delay: at(c + T.nav), easing: E_SOFT, fill: 'backwards' });
    add(store, [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: at(c + T.store), fill: 'backwards' });
  }

  function cover() {
    covered = true;
    mark('cover');
    overlay.classList.add('is-covered');      // 배경·블롭·라벨·PICK 숨김(paper = 히어로 배경) → 2D U만 남는다
    jelly.intro.play(poseAt);                 // 같은 자리·크기의 3D U(또는 폴백 SVG U)가 아래에서 보인다
    add(uCh, [{ opacity: 1 }, { opacity: 0 }], { duration: XFADE * 1000, fill: 'forwards' });
  }

  const endAt = T.cover + Math.max(T.spin, T.sub + T.subDur, T.nav + 0.8, T.h1 + (units.length - 1) * T.h1Gap + 0.55);
  const events = [
    { t: T.fall, fn: fall },
    { t: T.blob, fn: blobStart },
    { t: T.cover, fn: cover },
    { t: T.cover + T.kick, fn: () => jelly.intro.kick(1) },
    { t: endAt, fn: end },
  ];

  function loop(now) {
    raf = 0;
    if (ended) return;
    const tt = (now - t0) / 1000;
    if (!covered && tt > T.cap) { skip(); return; }   // 덮기가 늦으면(느린 기기·늦은 JS) 강제 종료
    while (!skipping && events.length && tt >= events[0].t) events.shift().fn();
    if (!ended) raf = requestAnimationFrame(loop);
  }

  // ---------- 스킵: 250ms 안에 히어로 최종 상태 ----------
  function skip() {
    if (ended || skipping) return;
    const now = performance.now();
    if (covered) skipFrom = poseAt(now);
    skipping = true;
    skipT0 = now;
    removeInputs();
    if (!covered) {
      // 덮기 전: 히어로를 최종 상태로(오버레이 아래), 젤리 U는 홈, 오버레이는 200ms 페이드
      anims.forEach((a) => a.cancel());
      anims.length = 0;
      jelly.intro.end();
      const fade = overlay.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' });
      overlay.style.pointerEvents = 'none';
      fade.finished.then(end, end);
      return;
    }
    // 덮은 뒤: 남은 애니메이션을 200ms 안에 끝나도록 가속, 젤리 U는 poseAt이 홈으로 200ms 블렌드
    anims.forEach((a) => {
      const tm = a.effect?.getComputedTiming();
      const left = tm ? tm.endTime - (a.currentTime || 0) : 0;
      if (left > 200) a.updatePlaybackRate(left / 200);
    });
    setTimeout(end, 220);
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

  // ---------- 입력 → 스킵. 인트로 동안만 스크롤 입력을 막고(preventDefault) 즉시 리스너를 뗀다(overflow 잠금 없음) ----------
  const onWheel = (e) => { e.preventDefault(); skip(); };
  const onTouchMove = (e) => { if (e.cancelable) e.preventDefault(); skip(); };
  const onKey = (e) => { if (SCROLL_KEYS.has(e.key)) e.preventDefault(); skip(); };
  const onAny = () => skip();
  const onVis = () => { if (document.hidden) skip(); };
  let inputsOn = true;
  addEventListener('wheel', onWheel, { passive: false });
  addEventListener('touchmove', onTouchMove, { passive: false });
  addEventListener('touchstart', onAny, { passive: true });
  addEventListener('pointerdown', onAny, { passive: true });
  addEventListener('keydown', onKey);
  addEventListener('resize', onAny);
  document.addEventListener('visibilitychange', onVis);
  reducedMq.addEventListener?.('change', onAny);
  function removeInputs() {
    if (!inputsOn) return;
    inputsOn = false;
    removeEventListener('wheel', onWheel, { passive: false });
    removeEventListener('touchmove', onTouchMove, { passive: false });
    removeEventListener('touchstart', onAny, { passive: true });
    removeEventListener('pointerdown', onAny, { passive: true });
    removeEventListener('keydown', onKey);
    removeEventListener('resize', onAny);
    document.removeEventListener('visibilitychange', onVis);
    reducedMq.removeEventListener?.('change', onAny);
  }

  raf = requestAnimationFrame(loop);
  return { active: true, done, skip };
}
