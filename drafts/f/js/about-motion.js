// About 모션 — GSAP + ScrollTrigger 3.12.7 (메인과 같은 jsdelivr ESM). Lenis 없음.
// 소유: motion-engineer. 마크업 훅:
//   히어로  [data-ab-hero] / [data-ab-hero-word] / [data-ab-hero-line="ahead|korea"] / [data-ab-hero-grad](선택)
//           [data-ab-hero-sub] / [data-ab-hero-chips]
//   카드    [data-ab-card](핵심가치 ±6deg) · [data-ab-tilt="2"](언론 카드) — 포인터 틸트 --rx/--ry + 빛 위치 --mx/--my(GSAP 없음, fine pointer만)
//   아이콘  [data-ab-icon] 안의 svg: [data-ic-stroke](pathLength=1) / [data-ic-fill]
//   연혁    [data-ab-tl-line] (부모=트랙, position:relative) / [data-ab-tl-node] / [data-ab-tl-year] / [data-ab-tl-month]
//   언론    [data-ab-rule] 구분선 scaleX draw(카드 본문 윗선 + 리스트 행 아랫선)
// 타임라인 소유자 구분(같은 요소를 둘이 건드리지 않는다):
//   히어로 진입(words, CSS keyframes) ≠ 히어로 scrub(lines/grad) ≠ 카드 틸트·빛(li/article의 CSS 변수 → transform, 이 파일 · GSAP 없음) ≠ 아이콘 드로우 ≠ 연혁 ≠ 구분선.
//   호버 상승·그림자·테두리 진하기·썸네일 확대·화살표 밀림 = CSS(transition) 소유. 파트너 캐러셀 = CSS keyframes + js/about.js(.is-paused).
//   .ab-rv 등장(opacity + translate/scale 속성)은 js/about.js + CSS 소유 → GSAP 대상엔 .ab-rv를 붙이지 않는다(틸트는 transform 속성이라 등장과 충돌 없음).
// ?hero=constellation이면 히어로 scrub은 js/about-hero-constellation.js 소유(mountHero 건너뜀).

import { GSAP_URL, ST_URL } from './gsap-load.js';   // URL 단일 출처
const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
// 한 번만 실행. 앵커·서브내비로 구간을 통째로 건너뛰어도(onLeave) 역방향 진입(onEnterBack)에도 실행되도록 셋 다 같은 함수에 건다.
const onceBatch = (fn) => {
  const seen = new WeakSet();
  const run = (b) => { const f = b.filter((e) => !seen.has(e)); f.forEach((e) => seen.add(e)); if (f.length) fn(f); };
  return { onEnter: run, onEnterBack: run, onLeave: run };
};

// reduced-motion: GSAP를 받지 않는다. 최종 상태는 CSS 기본값(ab-motion 클래스 없음)이 담당.
// (init 호출은 파일 맨 아래)

// 히어로 진입(B안 글자 마스크 리빌, A안 U 등장)은 about-motion.css keyframes가 소유한다 — JS/CDN을 기다리지 않는다.
// 이 파일(GSAP)은 화면 밖 연출만: 히어로 scrub, 아이콘 드로우, 연혁, 언론 구분선.
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 600 }) : setTimeout(fn, 200));

async function init() {
  window.__abMo = 1; // head 인라인 게이트의 안전 해제 타이머가 보는 표식
  pauseNowOffscreen();
  mountCardTilt();   // GSAP 불필요 → 바로(진입 전 호버는 CSS만으로도 깊이가 보인다)
  mountHeroTilt();
  idle(load);
}

async function load() {
  // 준비 클래스(ab-motion)는 head 인라인이 첫 페인트 전에 붙였다. 실패하면 반드시 풀어 콘텐츠를 살린다.
  root.classList.add('ab-motion');
  try {
    const [gm, sm] = await Promise.race([
      Promise.all([import(GSAP_URL), import(ST_URL)]),
      new Promise((_, rej) => setTimeout(() => rej(new Error('gsap timeout')), 6000)),
    ]);
    const gsap = gm.gsap || gm.default;
    const ST = sm.ScrollTrigger || sm.default;
    gsap.registerPlugin(ST);
    // 대기 중 ticker 공회전 줄이기(RESP-PERF P2-4): GSAP 기본은 마지막 애니메이션 뒤 120프레임(≈2s) 더 돌다 잠든다 → 30프레임.
    // 새 트윈·scrub·quickTo는 GSAP가 스스로 ticker를 깨우므로 연출은 그대로다. (about 페이지에서 GSAP를 쓰는 건 이 파일뿐)
    gsap.config({ autoSleep: 30 });
    ST.config({ ignoreMobileResize: true });

    mountHero(gsap);
    mountIcons(gsap, ST);
    mountTimeline(gsap, ST);
    mountRules(gsap, ST);

    // 이미지·폰트 로드 후 위치 재계산 — 1회만
    const loaded = document.readyState === 'complete' ? Promise.resolve() : new Promise((r) => addEventListener('load', r, { once: true }));
    Promise.all([loaded, document.fonts?.ready]).then(() => requestAnimationFrame(() => ST.refresh()));
  } catch (e) {
    root.classList.remove('ab-motion');
    console.warn('[about-motion] 연출 생략:', e);
  }
}

// NOW 알약 링 맥동: 화면 밖에서는 정지(GSAP 불필요)
function pauseNowOffscreen() {
  const now = $('[data-ab-now]');
  if (!now || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([en]) => now.classList.toggle('is-paused', !en.isIntersecting)).observe(now);
}

/* ---------- 히어로 scrub: AHEAD ←, KOREA → (모바일 ±4vw) ---------- */
function mountHero(gsap) {
  const hero = $('[data-ab-hero]');
  // ?hero=constellation: 히어로 scrub 소유자는 js/about-hero-constellation.js(지도 줌/페이드) → 여기선 손대지 않는다
  if (!hero || root.dataset.hero === 'constellation') return;
  const ahead = $('[data-ab-hero-line="ahead"]', hero);
  const korea = $('[data-ab-hero-line="korea"]', hero);
  const mm = gsap.matchMedia();
  mm.add({ m: '(max-width: 767px)', d: '(min-width: 768px)' }, (ctx) => {
    const vw = ctx.conditions.m ? 4 : 8;
    const s = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
    });
    // ?hero= 새 안: KOREA에 깊이 시차만 얹는다(같은 타임라인·같은 소유자, x는 그대로)
    const alt = root.dataset.hero;
    const kz = alt === 'stack' ? { rotationX: -6, z: -60 } : alt === 'ribbon-depth' ? { z: -40 } : {};
    if (ahead) s.to(ahead, { x: () => -innerWidth * vw / 100 }, 0);
    if (korea) s.to(korea, { x: () => innerWidth * vw / 100, ...kz }, 0);
  });
}

/* ---------- 카드 틸트 + 빛: pointermove -> rAF로 묶어 --rx/--ry · --mx/--my(빛 위치 %). fine pointer에서만(동작 줄이기면 init 자체가 없음)
   핵심가치 카드 [data-ab-card] = ±6deg · 언론 카드 [data-ab-tilt="2"] = 값만큼(같은 재질의 더 잔잔한 버전) ---------- */
function mountCardTilt() {
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  $$('[data-ab-card], [data-ab-tilt]').forEach((el) => {
    const MAX = +el.dataset.abTilt || 6;
    let raf = 0, px = 0.5, py = 0.5;
    const paint = () => {
      raf = 0;
      el.style.setProperty('--ry', ((px - 0.5) * 2 * MAX).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (-(py - 0.5) * 2 * MAX).toFixed(2) + 'deg');
      el.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      el.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    };
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      const r = el.getBoundingClientRect();
      px = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      py = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      el.classList.add('is-tracking');
      if (!raf) raf = requestAnimationFrame(paint);
    });
    el.addEventListener('pointerleave', () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      el.classList.remove('is-tracking');   // 느린 이징으로 0 복귀(빛은 opacity로 꺼지므로 위치는 그대로 둔다)
      el.style.removeProperty('--rx');
      el.style.removeProperty('--ry');
    });
  });
}

/* ---------- ?hero=stack 포인터 틸트(±4deg, fine pointer만). 워드마크에 --hx/--hy ---------- */
function mountHeroTilt() {
  if (root.dataset.hero !== 'stack' || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const hero = $('[data-ab-hero]');
  const mark = $('.ab-hero__mark', hero || document);
  if (!hero || !mark) return;
  let raf = 0, x = 0, y = 0;
  const paint = () => { raf = 0; mark.style.setProperty('--hy', (x * 4).toFixed(2) + 'deg'); mark.style.setProperty('--hx', (-y * 4).toFixed(2) + 'deg'); };
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    x = ((e.clientX - r.left) / r.width - 0.5) * 2;
    y = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (!raf) raf = requestAnimationFrame(paint);
  });
  hero.addEventListener('pointerleave', () => { x = y = 0; if (!raf) raf = requestAnimationFrame(paint); });
}

/* ---------- 핵심가치 아이콘: 선 드로우 -> 포인트 면 ---------- */
function mountIcons(gsap, ST) {
  const icons = $$('[data-ab-icon]');
  if (!icons.length) return;
  // 사전 상태는 CSS(ab-motion)가 이미 만들었다. 길이 정규화는 pathLength=1 + dasharray 1 2.
  ST.batch(icons, {
    start: 'top 85%',
    interval: 0.12,
    batchMax: 4,
    ...onceBatch((batch) => {
      const tl = gsap.timeline({ delay: 0.25 }); // 카드 등장이 먼저
      batch.forEach((el, i) => {
        const strokes = $$('[data-ic-stroke]', el);
        const fills = $$('[data-ic-fill]', el);
        const at = i * 0.12;
        tl.fromTo(strokes, { strokeDashoffset: 1 },
          { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut', stagger: 0.07 }, at);
        tl.to(fills, { opacity: 1, duration: 0.4, ease: 'power1.out' }, at + 0.7);
      });
    }),
  });
}

/* ---------- 연혁: 진행선 + 노드 + 월 항목 ---------- */
function mountTimeline(gsap, ST) {
  const line = $('[data-ab-tl-line]');
  const nodes = $$('[data-ab-tl-node]');
  if (!line || !nodes.length) return;
  const track = line.parentElement;

  // 헤드 점(JS가 만든다) + 노드 링
  const head = document.createElement('span');
  head.className = 'ab-tl__head';
  head.setAttribute('aria-hidden', 'true');
  track.appendChild(head);
  gsap.set(head, { xPercent: -50, yPercent: -50, x: 0, y: 0 });
  const rings = nodes.map((n) => {
    const r = document.createElement('span');
    r.className = 'ab-tl__ring';
    r.setAttribute('aria-hidden', 'true');
    n.appendChild(r);
    return r;
  });

  // 연도별 월 항목 타임라인(역재생으로 되돌림)
  const yearTl = nodes.map((n) => {
    const wrap = n.closest('[data-ab-tl-year]') || n.closest('li') || n.parentElement;
    const months = $$('[data-ab-tl-month]', wrap);
    return months.length
      ? gsap.timeline({ paused: true }).fromTo(months, { x: 16, opacity: 0 },
          { x: 0, opacity: 1, duration: 0.55, ease: 'expo.out', stagger: 0.06, immediateRender: false })
      : null;
  });

  let H = 0, lineTop = 0, nodeY = [];
  const measure = () => {
    H = line.offsetHeight;
    lineTop = line.offsetTop;
    const tr = track.getBoundingClientRect();
    const cx = line.offsetLeft + line.offsetWidth / 2;
    gsap.set(head, { x: cx });
    nodeY = nodes.map((n) => {
      const r = n.getBoundingClientRect();
      return r.top - tr.top + r.height / 2 - lineTop;
    });
  };

  const setScale = gsap.quickSetter(line, 'scaleY');
  const setHeadY = gsap.quickSetter(head, 'y', 'px');
  const state = { p: 0 };
  let idx = -2; // 아직 적용 전

  const apply = (silent) => {
    const y = state.p * H;
    setScale(state.p);
    setHeadY(lineTop + y);
    let cur = -1;
    for (let i = 0; i < nodeY.length; i++) if (nodeY[i] <= y + 0.5) cur = i;
    if (cur === idx) return;
    const forward = cur > idx;
    idx = cur;
    nodes.forEach((n, i) => {
      n.classList.toggle('is-past', i < cur);
      n.classList.toggle('is-active', i === cur);
    });
    // 월 항목은 진행선이 아니라 카드가 화면에 들어올 때 따로 켠다(아래 yearTl 트리거) — 빈 카드가 먼저 보이던 문제(F-SUB-R1-QA #4)
    // 링 퍼짐은 정방향으로 새 노드에 닿을 때 1회
    if (forward && cur >= 0 && !silent) {
      gsap.fromTo(rings[cur], { scale: 1, opacity: 0.18 },
        { scale: 2.2, opacity: 0, duration: 0.8, ease: 'power2.out', overwrite: true });
    }
  };

  // 월 항목: 카드(.ab-tl__list) 윗변이 화면 88%에 닿으면 재생, 카드가 화면 아래로 완전히 내려가면 되돌림(역스크롤 대응 유지)
  yearTl.forEach((t, i) => {
    if (!t) return;
    const card = $('[data-ab-tl-month]', nodes[i].closest('[data-ab-tl-year]') || nodes[i].parentElement)?.closest('.ab-tl__list') || nodes[i].parentElement;
    ST.create({ trigger: card, start: 'top 88%', onEnter: () => t.play(), onEnterBack: () => t.play() });
    ST.create({ trigger: card, start: 'top bottom', onLeaveBack: () => t.reverse() });
  });

  measure();
  const smooth = gsap.quickTo(state, 'p', { duration: 0.5, ease: 'power3.out', onUpdate: () => apply() });
  ST.create({
    trigger: track,
    start: 'top 60%',
    end: 'bottom 60%',
    invalidateOnRefresh: true,
    onRefresh: (self) => { measure(); state.p = self.progress; idx = -2; apply(true); },
    onUpdate: (self) => smooth(self.progress),
  });
}

/* ---------- 언론 구분선 draw: 왼→오 ---------- */
function mountRules(gsap, ST) {
  const rules = $$('[data-ab-rule]');
  if (!rules.length) return;
  ST.batch(rules, {
    start: 'top 92%', interval: 0.1,
    ...onceBatch((b) => gsap.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: 'power3.out', stagger: 0.08 })),
  });
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) init();
