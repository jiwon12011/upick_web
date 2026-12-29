// 장면형 인트로(기본 earth)의 공통 생명주기. 연출(장면)은 모르고 "틀"만 맡는다 — 장면 계약은 js/intro-variant.js 머리말.
// sky안(js/intro.js)과 같은 규칙을 따른다:
// - 스킵 없음이 기본: 인트로 동안 휠·터치 이동·스크롤 키만 preventDefault(overflow 잠금 없음 = CLS 0), 끝나면 즉시 리스너 해제
// - 탭 숨김 = 전체 일시정지(시계 t0를 숨긴 시간만큼 민다, WAAPI·오버레이 CSS 애니메이션도 멈춤) → 돌아오면 이어 재생
// - 재생 중 reduced-motion을 켜면 / cap(벽시계 5.0s)을 넘기면 forceEnd(150ms 페이드 → end)
// - hold(true|false): 장면이 "기다려"를 걸면 장면 시계만 멈춘다(영상 버퍼링 등). rAF·onFrame은 계속 돌고(재개 감지), 멈춘 시간은 t0를 밀어 cap에서도 빠진다.
//   상한 HOLD_CAP(누적 벽시계)을 넘기면 셸이 스스로 풀어 준다(장면 버그로 영원히 멈춰 있지 않게)
// - end() 2단(종료 프레임 롱태스크 분할): ① 같은 프레임 = 장면 정리·애니메이션 cancel·오버레이 제거·젤리 U 일반 모드
//   ② 다음 태스크 = html.intro-on·intro-run·data-intro 해제(문서 전체 스타일 재계산: color-scheme 전환) → relayout → upick:intro-end → done
// - 셸은 main.js보다 먼저 뜬다(head가 module script로 시작, js/intro-variant.js) → 젤리 U는 attach(jelly)로 나중에 받는다
// 미리보기 옵션(배포 URL에서도 동작): ?introskip=1 건너뛰기 버튼(+Esc), ?intronce=1 끝날 때 sessionStorage 기록(head가 다음 로드에서 생략)
// 개발 옵션(localhost만, dev.js): ?introt=2.5 → 시계를 장면 2.5s에 고정(프레임 검수·캡처용. cap 끔), ?intropace=1.2 → PACE 덮어쓰기
import { dev } from './dev.js';
import { BRAND_COLORS as B } from './brand.js';
import { INK, titleTint } from './hero-title-tint.js';

const SCROLL_KEYS = new Set([' ', 'Spacebar', 'PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End']);
const CAP = 5.0;          // 벽시계 상한(s). 장면이 DURATION(장면 초) × PACE를 더 길게 선언하면 그만큼 + 0.6s로 늘린다
const FADE_MS = 150;      // forceEnd·건너뛰기 페이드
const HOLD_CAP = 12;      // hold 누적 상한(s, 벽시계). 장면이 자기 예산(intro-earth HOLD_MAX)을 먼저 쓰고, 이건 최후 안전장치
const SEEN_KEY = 'upick:intro-seen';
const mark = (name) => { try { performance.mark(name); } catch {} };

// ---------- 히어로 핸드오프(sky안 intro.js cover()·heroIn()과 같은 언어, 장면형용으로 짧게) ----------
// 패널이 걷히기 전에(오버레이 아래) 3D 젤리 U 등장 포즈를 걸고 제목·오브·내비·스토어 등장을 예약한다 → 걷힐 때 이미 들어오는 중
const ENTER = 0.8;     // U 등장 길이(s, 실제 시간). 끝 포즈 = 홈 → 이후 jelly.intro.end()로 이음매 없이 일반 모드
const HERO = { orb: 0.18, orbDur: 0.7, h1: 0.22, nav: 0.2, store: 0.24 };   // 핸드오프 기준 지연(s)
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
function elasticOut(a, p) {
  const s = p / (2 * Math.PI) * Math.asin(1 / a);
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : a * 2 ** (-10 * t) * Math.sin((t - s) * 2 * Math.PI / p) + 1);
}
const el5 = elasticOut(1, 0.5), el6 = elasticOut(1, 0.6);
const linearOK = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
const toEasing = (fn, fb) => (linearOK ? `linear(${Array.from({ length: 41 }, (_, i) => +fn(i / 40).toFixed(3)).join(', ')})` : fb);
const E_POP = toEasing(el5, 'cubic-bezier(.34,1.56,.64,1)'), E_SOFT = toEasing(el6, 'cubic-bezier(.34,1.4,.64,1)');
const P3OUT = 'cubic-bezier(.25,1,.5,1)';

export function createShell({ kind }) {
  const html = document.documentElement;
  const overlay = document.querySelector('.c-intro');   // 주의: '[data-intro]'는 html(data-intro="earth")이 먼저 걸린다
  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  if (!html.classList.contains('intro-on') || !overlay || reducedMq.matches) {
    overlay?.remove();
    html.classList.remove('intro-on');
    delete html.dataset.intro;
    return null;
  }
  html.classList.add('intro-run');   // css 안전장치(6.5s 자동 걷힘) 해제 — 장면 import가 늦으면 intro-variant.js의 대기 상한이 대신 끝낸다

  // sky안 자식은 쓰지 않는다(css가 첫 페인트부터 숨기고 있음) → 지우고 장면 무대를 붙인다
  [...overlay.children].forEach((c) => c.remove());
  const root = document.createElement('div');
  root.className = `c-intro__v c-intro__v--${kind}`;
  root.dataset.introV = kind;
  root.style.cssText = 'position:absolute;inset:0;overflow:hidden';
  overlay.append(root);

  const mobile = matchMedia('(max-width: 767px)').matches;
  const params = new URLSearchParams(location.search);
  const freezeAt = dev.get('introt') !== null && dev.get('introt') !== '' && isFinite(+dev.get('introt')) ? +dev.get('introt') : null;

  let resolveDone;
  const done = new Promise((r) => { resolveDone = r; });
  const ac = new AbortController();
  const anims = [];        // shell.animate로 만든 것(시계에 묶임)
  const events = [];       // { t, fn } 장면 초 오름차순
  const frames = new Set();
  let PACE = 1, cap = CAP, t0 = 0, started = false, ended = false, settled = false, forced = false, raf = 0, hiddenAt = 0, held = [], cleanup = null, skipBtn = null;
  let steady = false, lastFrame = 0;   // steady(): 긴 프레임 공백(화면이 통째로 멈춤)만큼 시계를 되돌린다
  let holdAt = 0, holdSum = 0, holdAnims = [];   // hold: 시작 시각(performance.now, 0 = 아님) · 누적(ms) · 멈춘 WAAPI
  let jelly = null;   // attach 전이면 null(main.js 부트 전). 붙을 때 이미 끝났으면 그때 일반 모드로
  let th = 0, tu = 0, tuScene = null, hand = {}, uDone = false, heroAnims = [];   // th = 핸드오프 실제 시각(performance.now, 0 = 아직) · tu = 3D U 등장 시작 · hand = handoff 옵션 · uDone = U 등장 종료 · heroAnims = 히어로 등장 애니메이션(오버레이 밖: end 뒤에도 끝까지 돈다)

  // 장면 시계(초, PACE 나눈 값). 시작 전 0, ?introt면 고정
  const clock = (now = performance.now()) => (freezeAt !== null ? freezeAt : started ? Math.max(0, ((holdAt || now) - t0) / 1000 / PACE) : 0);
  const wall = (now) => (now - t0) / 1000;

  const shell = {
    kind, root, overlay, mobile,
    get PACE() { return PACE; },
    dpr: Math.min(devicePixelRatio || 1, mobile ? 1.5 : 2),
    signal: ac.signal,                       // 장면이 붙인 리스너 정리용: addEventListener(..., { signal: shell.signal })
    get ended() { return ended; },
    now: () => clock(),
    at(t, fn) {                              // 장면 t초가 되는 첫 프레임에 한 번
      const i = events.findIndex((e) => e.t > t);
      events.splice(i < 0 ? events.length : i, 0, { t, fn });
      if (started) kick();
    },
    onFrame(fn) { frames.add(fn); if (started) kick(); return () => frames.delete(fn); },   // 매 프레임 fn(t) — rAF는 셸의 하나뿐
    // WAAPI를 장면 시계에 묶는다: at·dur = 장면 초(PACE 곱함), 기본 fill 'both'(지연 동안 첫 키프레임 유지 = 컷 연출에 맞다)
    animate(el, keyframes, { at = 0, dur = 0.3, ...opts } = {}) {
      const a = el.animate(keyframes, { fill: 'both', ...opts, delay: at * PACE * 1000, duration: Math.max(1, dur * PACE * 1000) });
      anims.push(a);
      sync(a);
      return a;
    },
    end: () => end(),
    // 장면 시계 멈춤/재개(영상 버퍼링 동안 연출이 앞서 가지 않게). 중복 호출 무해. 반환 = 현재 hold 여부
    hold(on) {
      if (!started || ended || forced || freezeAt !== null) return false;
      const now = performance.now();
      if (on && !holdAt) {
        if (holdSum >= HOLD_CAP * 1000) return false;
        holdAt = now;
        holdAnims = [...new Set(overlay.getAnimations({ subtree: true }).concat(anims))].filter((a) => a.playState === 'running');
        holdAnims.forEach((a) => a.pause());
      } else if (!on && holdAt) release(now);
      return !!holdAt;
    },
    get held() { return !!holdAt; },
    // 이 시점부터: 프레임이 100ms 넘게 비면(첫 래스터·셰이더 컴파일로 화면이 통째로 멈춤) 그만큼 시계를 되돌려 연출이 건너뛰지 않게 한다
    steady() { steady = true; lastFrame = 0; },
    // 장면이 패널을 걷기 ~0.4s 전에 부른다: at(t, () => …)와 같은 시각 의미. 안 부르면 end()가 그 자리에서 대신 한다
    // 옵션(선택, earth가 씀): { uAt, poseAt(now, J), uDur } — 3D U 등장만 장면 uAt초로 따로 미루고 장면이 준 포즈 함수로 등장시킨다
    //   heroDelay(s): 제목·오브·내비·스토어 등장 지연 추가(기본 0). quiet: 제목을 젤리 팝 대신 조용한 페이드업으로
    //   (2D u가 히어로 U 자리로 날아와 같은 프레임에 교체되는 "이어지는" 전환). J = jelly.intro(home(), metrics()). uDur = 등장 길이(s, 끝 포즈 = 홈)
    handoff: (t, o = {}) => { hand = o || {}; shell.at(t, handoff); if (hand.uAt != null) shell.at(hand.uAt, playU); },
    // 히어로 U의 홈 포즈·배율 기준(jelly.intro) — 2D를 3D 자리에 맞출 때. 젤리가 아직 없으면 null
    heroU: () => jelly?.intro || null,
    // 첫 프레임(3D 또는 같은 포즈의 SVG 폴백) 이후에만 위의 2D를 걷는다.
    // 고정 프레임 검수는 예약된 시각, 늦은 마운트는 실제 첫 렌더 시각을 사용한다.
    uBlend(t, span = .13) {
      if (tuScene === null) return 0;
      const p = clamp((t - tuScene) / span);
      return p * p * (3 - 2 * p);
    },
  };

  // 새 애니메이션을 현재 시계 상태에 맞춘다(시작 전·숨김·고정이면 멈춘 채 현재 시각으로)
  function sync(a) {
    if (freezeAt !== null) { a.pause(); a.currentTime = freezeAt * PACE * 1000; return; }
    if (!started || hiddenAt) {
      a.pause();
      a.currentTime = started ? (holdAt ? Math.min(holdAt, hiddenAt) : hiddenAt) - t0 : 0;
      if (hiddenAt) held.push(a);
      return;
    }
    if (holdAt) { a.pause(); a.currentTime = holdAt - t0; holdAnims.push(a); return; }
    a.startTime = t0;   // document.timeline 시각 = performance.now 기준
  }

  // intro-variant.js가 장면 모듈을 받은 뒤 부른다. scene = { run(shell), PACE?, DURATION? }
  shell.start = (scene) => {
    if (started || ended) return;
    PACE = +dev.get('intropace') || scene.PACE || 1;
    if (scene.DURATION) cap = Math.max(CAP, scene.DURATION * PACE + 0.6);
    started = true;
    t0 = performance.now();
    if (hiddenAt) hiddenAt = t0;    // 숨김 중에 시작: 보일 때 시계가 0부터
    mark('intro:start');
    try {
      const r = scene.run(shell);
      if (typeof r === 'function') cleanup = r;
    } catch (err) {
      console.error('[intro] scene run failed', err);
      forceEnd();
      return;
    }
    anims.forEach(sync);
    kick();
  };

  function release(now) {
    holdSum += now - holdAt;
    t0 += now - holdAt;
    holdAt = 0;
    holdAnims.forEach((a) => a.play());
    holdAnims = [];
  }

  function kick() { if (!raf && !ended && !hiddenAt) raf = requestAnimationFrame(loop); }
  function loop(now) {
    raf = 0;
    if (ended || hiddenAt) { lastFrame = 0; return; }
    if (steady && lastFrame && !holdAt && !forced && freezeAt === null && now - lastFrame > 100) {
      t0 += now - lastFrame - 33;
      anims.forEach((a) => { if (a.playState === 'running' || a.playState === 'finished') a.startTime = t0; });
    }
    lastFrame = now;
    if (holdAt && holdSum + now - holdAt >= HOLD_CAP * 1000) release(now);   // 최후 안전장치
    if (freezeAt === null && !forced && !holdAt && wall(now) > cap) { forceEnd(); return; }
    const t = clock(now);
    try {
      while (!forced && !ended && events.length && t >= events[0].t) events.shift().fn(t);
      if (!ended) frames.forEach((f) => f(t));
    } catch (err) {
      console.error('[intro] scene callback failed', err);   // 장면 버그로 페이지가 잠긴 채 남지 않게
      forceEnd();
      return;
    }
    if (!ended && (frames.size || events.length || freezeAt === null)) raf = requestAnimationFrame(loop);
  }

  // 안전장치·건너뛰기: 남은 연출을 버리고 150ms 페이드 뒤 end
  function forceEnd() {
    if (ended || forced) return;
    forced = true;
    removeInputs();
    overlay.style.pointerEvents = 'none';
    skipBtn?.remove();
    const fade = overlay.animate([{ opacity: getComputedStyle(overlay).opacity }, { opacity: 0 }], { duration: FADE_MS, easing: 'ease-out', fill: 'forwards' });
    fade.finished.then(end, end);
  }

  // ---------- 핸드오프 ----------
  function handoff() {
    if (th || forced) return;
    th = performance.now();
    if (jelly) heroEnter();
  }
  // U 등장 포즈: 홈 자리에서 작게 눌린 채 반 바퀴 돌며 스프링으로 부풀어 착지(바닥 고정). 끝 = 홈 정지 포즈
  function poseAt(now) {
    const home = jelly.intro.home();
    const u = clamp((now - tu) / 1000 / ENTER);
    const e = el6(u), eo = 1 - (1 - u) ** 3;
    const A = 0.3 * (1 - e);   // + 세로로 늘어남, − 눌림(오버슈트 때)
    return { gx: home.gx, gy: home.gy, k: home.k * lerp(0.35, 1, e), sx: 1 - A * 0.12, sy: 1 + A * 0.3, rot: Math.PI * (1 - eo), tiltZ: -0.12 * eo, idleW: eo, shadow: 0.9 * eo };
  }
  // 3D U 등장 시작: 기본 = 홈 자리 스핀 등장(poseAt), 장면 포즈가 있으면 그것(hand.poseAt)
  function playU() {
    if (forced || tu || !jelly) return;
    tu = performance.now();
    const pf = hand.poseAt ? (now) => hand.poseAt(now, jelly.intro) : poseAt;
    jelly.intro.play(pf);                  // 오버레이 아래에서 3D(또는 폴백) U 첫 렌더(같은 프레임)
    tuScene = freezeAt === null ? clock(tu) : (hand.uAt ?? freezeAt);
    jelly.intro.pauseGL?.(false);
    if (!hand.poseAt) setTimeout(() => !forced && jelly.intro.kick?.(0.55), ENTER * 450);
    setTimeout(releaseU, uDur() * 1000 + 20);
  }
  const uDur = () => (hand.poseAt ? hand.uDur ?? ENTER : ENTER);
  function heroEnter() {
    const mobile = shell.mobile;
    if (hand.uAt == null) playU();         // 기본: 핸드오프와 같은 순간에 U 등장
    const stage = document.querySelector('[data-hero-stage]');
    const title = stage?.querySelector('.c-hero__title > [aria-hidden="true"]');
    const units = title ? [...title.querySelectorAll(mobile ? '.c-hero__w' : '.c-hero__ch')] : [];
    const gap = mobile ? 0.04 : 0.018;
    const add = (el, kf, o) => { if (el) heroAnims.push(el.animate(kf, { fill: 'backwards', ...o })); };
    const lag = +hand.heroDelay || 0;      // (선택) 제목·오브·내비·스토어 등장만 뒤로 미룬다(s). 장면 U 착지에 글자 팝을 맞출 때
    const ms = (s) => Math.round((s + lag) * 1000);
    // 색은 is-pop(inline-block) 전에 잰다(글자 위치는 커닝 off라 두 상태가 같다)
    const tint = mobile && title && !hand.quiet ? new Map(titleTint([...title.querySelectorAll('.c-hero__ch')], title).map((q) => [q.el, q.color])) : null;
    title?.parentElement.classList.add('is-pop');
    add(stage?.querySelector('.c-hero__orb'), [{ scale: '0' }, { scale: '1' }], { duration: Math.round(HERO.orbDur * 1000), delay: ms(HERO.orb), easing: E_SOFT });
    units.forEach((el, i) => {
      if (hand.quiet) {
        const delay = ms(.17 + Math.min(i * (mobile ? .031 : .009), .14));
        add(el, [{ transform: 'translateY(.15em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, delay, easing: E_SOFT });
        return;
      }
      const d = ms(HERO.h1 + i * gap);
      add(el, [{ transform: 'translate3d(0, .15em, 0) scaleY(.6)' }, { transform: 'none' }], { duration: 550, delay: d, easing: E_POP });
      add(el, [{ scale: '.6 1' }, { scale: '1 1' }], { duration: 550, delay: d, easing: P3OUT });
      add(el, [{ opacity: 0 }, { opacity: 1 }], { duration: 150, delay: d });
      if (tint) {
        // 모바일: 단어 통째 4색 깜빡임(steps) 대신 글자마다 U 그라데이션 자리 색으로 들어와 잉크로 천천히 식는다(왼→오른쪽 물결)
        el.querySelectorAll('.c-hero__ch').forEach((ch, j) => {
          const c = tint.get(ch) || INK;
          add(ch, [{ color: c }, { color: c, offset: 0.38, easing: 'cubic-bezier(.45,0,.25,1)' }, { color: INK }], { duration: 980, delay: d + 60 + j * 14 });
        });
        return;
      }
      const k = i % 4;
      add(el, [0, 1, 2, 3].map((j) => ({ color: B[(k + j) % 4], easing: 'steps(1, end)' })).concat({ color: INK }), { duration: 480, delay: d });
    });
    add(document.querySelector('.c-nav'), [{ translate: '0 calc(-100% - 40px)' }, { translate: '0 0' }], { duration: 800, delay: ms(HERO.nav), easing: E_SOFT });
    add(document.querySelector('.c-store'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: ms(HERO.store) });
    const list = heroAnims.slice();
    Promise.all(list.map((a) => a.finished)).then(() => title?.parentElement.classList.remove('is-pop'), () => {});
  }
  // U 등장이 끝나면(그리고 오버레이가 걷혔으면) 일반 모드로. 끝 포즈 = 홈이라 이음매 없음
  function releaseU() {
    if (uDone || !ended || !jelly || !tu || performance.now() - tu < uDur() * 1000) return;
    uDone = true;
    jelly.intro.end();
  }
  // 건너뛰기·cap: 등장 없이 최종 상태
  function snapHero() {
    heroAnims.forEach((a) => a.cancel());
    heroAnims = [];
    document.querySelector('.c-hero__title > [aria-hidden="true"]')?.parentElement.classList.remove('is-pop');
    uDone = true;
    jelly?.intro?.end();
  }

  function end() {
    if (ended) return;
    if (!th && !forced) handoff();   // 장면이 handoff를 안 불렀으면 여기서(걷힌 뒤 등장)
    if (!tu && !forced) playU();     // U 등장을 미뤄 두고 그 전에 끝났으면 지금
    ended = true;
    // ① 같은 프레임: 오버레이를 걷는다. U는 등장 포즈가 끝나면 일반 모드(releaseU)
    cancelAnimationFrame(raf);
    removeInputs();
    try { cleanup?.(); } catch (err) { console.error('[intro] scene cleanup failed', err); }
    ac.abort();
    anims.forEach((a) => a.cancel());
    anims.length = 0;
    frames.clear();
    events.length = 0;
    skipBtn?.remove();
    overlay.remove();
    if (forced) snapHero(); else releaseU();
    mark('intro:end');
    // ② 다음 태스크: 문서 전체 스타일 재계산을 부르는 루트 상태 해제 + 재측정 + 알림
    setTimeout(settle, 0);
  }
  function settle() {
    settled = true;
    html.classList.remove('intro-on', 'intro-run');
    delete html.dataset.intro;          // 최종 상태 = 인트로 없이 연 페이지와 같다
    if (jelly) relayJelly();
    try { sessionStorage.setItem(SEEN_KEY, '1'); } catch {}   // 한 번 본 탭에서는 다시 재생하지 않는다(index.html head 판정)
    document.dispatchEvent(new CustomEvent('upick:intro-end'));
    resolveDone();
  }
  function relayJelly() { jelly.relayout?.(); jelly.intro?.pauseGL?.(false); }
  // main.js가 젤리 U를 넘긴다. 인트로가 이미 끝났으면 바로 일반 모드·재측정
  shell.attach = (j) => {
    jelly = j || null;
    if (!jelly) return;
    if (th && !forced) { heroEnter(); if (hand.uAt != null && (ended || shell.now() >= hand.uAt)) playU(); }   // 핸드오프가 붙기 전에 지났으면 지금 등장(이미 끝났으면 걷힌 뒤 등장)
    else if (ended) snapHero();
    if (settled) relayJelly();
  };

  // ---------- 입력 ----------
  const block = (e) => { if (e.cancelable) e.preventDefault(); };
  const onKey = (e) => {
    if (e.key === 'Escape' && skipBtn) { e.preventDefault(); forceEnd(); return; }
    // 인트로 동안 Tab은 잡아 둔다: 오버레이 뒤 요소로 포커스가 들어가 페이지가 밀리지 않게. 끝·건너뛰기 때 removeInputs가 리스너째 푼다
    if (e.key === 'Tab') { e.preventDefault(); skipBtn?.focus({ preventScroll: true }); return; }
    if (e.target === skipBtn) return;   // 버튼 위 Space/Enter는 버튼 동작
    if (SCROLL_KEYS.has(e.key) && !e.target?.isContentEditable && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) e.preventDefault();
  };
  const onVis = () => {
    if (ended || forced) return;
    if (document.hidden) {
      if (hiddenAt) return;
      hiddenAt = performance.now();
      cancelAnimationFrame(raf); raf = 0;
      held = [...new Set(overlay.getAnimations({ subtree: true }).concat(anims))].filter((a) => a.playState === 'running');
      held.forEach((a) => a.pause());
    } else if (hiddenAt) {
      if (started) { const dt = performance.now() - hiddenAt; t0 += dt; if (holdAt) holdAt += dt; }
      hiddenAt = 0;
      held.forEach((a) => a.play());   // 멈췄던 것만 → startTime이 밀린 t0와 맞게 다시 잡힌다
      held = [];
      if (started) kick();
    }
  };
  const onReduce = () => { if (reducedMq.matches) forceEnd(); };
  let inputsOn = true;
  addEventListener('wheel', block, { passive: false });
  addEventListener('touchmove', block, { passive: false });
  addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onVis);
  reducedMq.addEventListener?.('change', onReduce);
  function removeInputs() {
    if (!inputsOn) return;
    inputsOn = false;
    removeEventListener('wheel', block, { passive: false });
    removeEventListener('touchmove', block, { passive: false });
    removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
    reducedMq.removeEventListener?.('change', onReduce);
  }
  if (document.hidden) onVis();

  // ?introskip=1: 건너뛰기 버튼(오버레이는 aria-hidden이라 body 직속). 자동 포커스는 하지 않는다(첫 Tab에 닿는다)
  if (params.get('introskip') === '1') {
    // 스타일도 여기서(기본 경로 css 바이트 0)
    const st = document.createElement('style');
    st.textContent = '.c-intro-skip{position:fixed;right:max(16px,2.4vw);bottom:max(16px,3svh);z-index:61;padding:.55em 1.1em;border:1px solid rgba(255,251,227,.5);border-radius:999px;background:rgba(27,16,48,.55);color:#FFFBE3;font:600 13px/1 Pretendard Variable,Pretendard,system-ui,sans-serif;letter-spacing:.04em;cursor:pointer}.c-intro-skip:focus-visible{outline:2px solid #FFFBE3;outline-offset:3px}';
    document.head.append(st);
    skipBtn = document.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'c-intro-skip';
    skipBtn.textContent = 'Skip intro';
    skipBtn.addEventListener('click', forceEnd);
    document.body.prepend(skipBtn);   // 탭 순서 맨 앞(본문 건너뛰기 링크보다 먼저)
  }

  return { shell, done, forceEnd, attach: (j) => shell.attach(j) };
}
