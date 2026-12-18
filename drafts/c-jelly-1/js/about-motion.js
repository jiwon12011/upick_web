// About 모션 — GSAP + ScrollTrigger 3.12.7 (메인과 같은 jsdelivr ESM). Lenis 없음.
// 소유: motion-engineer. 마크업 훅은 _backup/ABOUT-RENEWAL-SPEC.md 훅 계약 + 아래 보조 훅.
//   히어로  [data-ab-hero] / [data-ab-hero-word] / [data-ab-hero-line="ahead|korea"] / [data-ab-hero-grad](선택)
//           [data-ab-hero-sub] / [data-ab-hero-chips] / (A안) [data-ab-hero-u]
//   아이콘  [data-ab-icon] 안의 svg: [data-ic-stroke](pathLength=1) / [data-ic-fill]
//   연혁    [data-ab-tl-line] (부모=트랙, position:relative) / [data-ab-tl-node] / [data-ab-tl-year] / [data-ab-tl-month]
// 타임라인 소유자 구분: 히어로 진입(words) ≠ 히어로 scrub(lines/grad) ≠ 아이콘 ≠ 연혁. 같은 요소를 두 번 건드리지 않는다.
// .ab-rv 는 GSAP로 연출하는 요소에 붙이지 않는다.

const GSAP_URL = 'https://cdn.jsdelivr.net/npm/gsap@3.12.7/+esm';
const ST_URL = 'https://cdn.jsdelivr.net/npm/gsap@3.12.7/ScrollTrigger/+esm';
const root = document.documentElement;
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];
// 한 번만 실행. 앵커·서브내비로 구간을 통째로 건너뛰어도(onLeave) 역방향 진입(onEnterBack)에도 실행되도록 셋 다 같은 함수에 건다.
const once1 = (fn) => { let d = false; const run = () => { if (d) return; d = true; fn(); }; return { onEnter: run, onEnterBack: run, onLeave: run }; };
const onceBatch = (fn) => {
  const seen = new WeakSet();
  const run = (b) => { const f = b.filter((e) => !seen.has(e)); f.forEach((e) => seen.add(e)); if (f.length) fn(f); };
  return { onEnter: run, onEnterBack: run, onLeave: run };
};

// reduced-motion: GSAP를 받지 않는다. 최종 상태는 CSS 기본값(ab-motion 클래스 없음)이 담당.
// (init 호출은 파일 맨 아래)

// 히어로 진입(B안 글자 마스크 리빌, A안 U 등장)은 about-motion.css keyframes가 소유한다 — JS/CDN을 기다리지 않는다.
// 이 파일(GSAP)은 화면 밖 연출만: 히어로 scrub, 아이콘 드로우, 연혁.
const idle = (fn) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200));

async function init() {
  window.__abMo = 1; // head 인라인 게이트의 안전 해제 타이머가 보는 표식
  pauseNowOffscreen();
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
    ST.config({ ignoreMobileResize: true });

    mountHero(gsap);
    mountIcons(gsap, ST);
    mountTimeline(gsap, ST);
    mountOdometer(gsap, ST);
    mountFlow(gsap, ST);
    mountGallery(gsap, ST);
    mountPress(gsap, ST);
    mountCta(gsap, ST);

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
  if (!hero || root.classList.contains('is-hero-u')) return;
  const ahead = $('[data-ab-hero-line="ahead"]', hero);
  const korea = $('[data-ab-hero-line="korea"]', hero);
  const mm = gsap.matchMedia();
  mm.add({ m: '(max-width: 767px)', d: '(min-width: 768px)' }, (ctx) => {
    const vw = ctx.conditions.m ? 4 : 8;
    const s = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.6, invalidateOnRefresh: true },
    });
    if (ahead) s.to(ahead, { x: () => -innerWidth * vw / 100 }, 0);
    if (korea) s.to(korea, { x: () => innerWidth * vw / 100 }, 0);
  });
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
    // 월 항목: cur 이하 연도는 보이고, 그 아래 연도는 숨김(역스크롤 대응)
    yearTl.forEach((t, i) => { if (t) (i <= cur ? t.play() : t.reverse()); });
    // 링 퍼짐은 정방향으로 새 노드에 닿을 때 1회
    if (forward && cur >= 0 && !silent) {
      gsap.fromTo(rings[cur], { scale: 1, opacity: 0.18 },
        { scale: 2.2, opacity: 0, duration: 0.8, ease: 'power2.out', overwrite: true });
    }
  };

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

/* ================= 3차: 새 섹션 모션 ================= */
// 훅(마크업은 developer, 최종 확정은 인계 후):
//  A  [data-ab-odo] > [data-ab-odo-value="숫자"](실제 숫자 텍스트) · 같은 [data-ab-stat] 안 [data-ab-odo-obj]
//  B  [data-ab-flow] > [data-ab-flow-step] xN · [data-ab-flow-media] xN(같은 칸에 겹침, DOM 순서=쌓임) · [data-ab-flow-num](step 안, 부모 overflow:hidden)
//     [data-ab-flow-bar] xN(진행바 채움, scaleX) · [data-ab-flow-label] xN
//  C  [data-ab-gal-track](scroll-snap 트랙) · [data-ab-gal-card] · [data-ab-gal-img](카드보다 넓게: about-motion.css) · [data-ab-gal-glass](모션 대상 아님)
//  언론 [data-ab-press-rule]   D  [data-ab-cta-title] · [data-ab-magnet] · [data-ab-swap]

/* ---------- A 오도미터 ---------- */
function buildOdo(el) {
  const text = (el.textContent || '').trim() || Number(el.dataset.abOdoValue || 0).toLocaleString('en-US');
  const sr = document.createElement('span');
  sr.className = 'ab-odo__sr';
  sr.textContent = text;
  const roll = document.createElement('span');
  roll.className = 'ab-odo__roll';
  roll.setAttribute('aria-hidden', 'true');
  const cols = [];
  for (const ch of text) {
    if (/\d/.test(ch)) {
      const win = document.createElement('span');
      win.className = 'ab-odo__d';
      const col = document.createElement('span');
      col.className = 'ab-odo__col';
      for (let i = 0; i < 20; i++) { const s = document.createElement('span'); s.textContent = i % 10; col.appendChild(s); }
      win.appendChild(col);
      roll.appendChild(win);
      cols.push({ col, d: +ch });
    } else {
      const s = document.createElement('span');
      s.className = 'ab-odo__s';
      s.textContent = ch;
      roll.appendChild(s);
    }
  }
  el.textContent = '';
  el.append(sr, roll);
  return cols;
}

function mountOdometer(gsap, ST) {
  $$('[data-ab-odo-value]').forEach((el) => {
    const item = el.closest('[data-ab-stat]') || el.closest('[data-ab-odo]') || el.parentElement;
    const obj = $('[data-ab-odo-obj]', item) || $('[data-ab-odo-obj]', item.parentElement);
    const cols = buildOdo(el);
    ST.create({
      trigger: item, start: 'top 85%',
      ...once1(() => {
        const tl = gsap.timeline();
        cols.forEach(({ col, d }, i) => {
          // 20칸 중 (d+10)번째로 굴려 항상 한 바퀴 이상 돈 뒤 멈춘다. cubic-bezier(.2,.8,.2,1)에 가장 가까운 expo.out
          tl.fromTo(col, { yPercent: 0 }, { yPercent: -(d + 10) * 5, duration: 0.9, ease: 'expo.out' }, i * 0.08);
        });
        if (obj) tl.fromTo(obj, { opacity: 0, y: 24, rotate: -6 }, { opacity: 1, y: 0, rotate: 0, duration: 0.9, ease: 'expo.out' }, 0);
      }),
    });
  });
}

/* ---------- B 서비스 흐름: ≥1024 핀 / ≤1023 단계별 1회 ---------- */
function mountFlow(gsap, ST) {
  const sec = $('[data-ab-flow]');
  if (!sec) return;
  const steps = $$('[data-ab-flow-step]', sec);
  const medias = $$('[data-ab-flow-media]', sec);
  const bars = $$('[data-ab-flow-bar]', sec);
  const labels = $$('[data-ab-flow-label]', sec);
  const n = steps.length;
  if (!n) return;
  const nums = steps.map((s) => $('[data-ab-flow-num]', s));
  const CLIP0 = 'inset(0% 0% 100% 0%)', CLIP1 = 'inset(0% 0% 0% 0%)';
  const mm = gsap.matchMedia();

  mm.add('(min-width: 1024px)', () => {
    const setActive = (a) => {
      steps.forEach((s, i) => s.classList.toggle("is-current", i === a));
      labels.forEach((l, i) => { l.classList.toggle("is-active", i === a); l.classList.toggle("is-past", i < a); });
    };
    const tl = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: sec, start: 'top top', end: `+=${n * 75}%`, pin: true, scrub: 0.5,
        anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: (self) => setActive(Math.min(n - 1, Math.floor(self.progress * n))),
        onRefresh: (self) => setActive(Math.min(n - 1, Math.floor(self.progress * n))),
      },
    });
    steps.forEach((s, i) => {
      const reveal = { duration: 0.6, ease: 'power3.out' };
      if (i === 0) {
        tl.set(s, { opacity: 1, y: 0 }, 0);
        if (medias[i]) tl.set(medias[i], { clipPath: CLIP1 }, 0);
        if (nums[i]) tl.set(nums[i], { yPercent: 0, y: 0 }, 0);
      } else {
        tl.fromTo(s, { opacity: 0, y: 24 }, { opacity: 1, y: 0, ...reveal }, i);
        if (medias[i]) tl.fromTo(medias[i], { clipPath: CLIP0 }, { clipPath: CLIP1, ...reveal }, i);
        if (nums[i]) tl.fromTo(nums[i], { yPercent: 100, y: 0 }, { yPercent: 0, y: 0, ...reveal }, i);
      }
      if (i < n - 1) tl.to(s, { opacity: 0.25, duration: 0.3, ease: 'power1.out' }, i + 1); // 지난 단계
      if (bars[i]) tl.fromTo(bars[i], { scaleX: 0 }, { scaleX: 1, duration: 1 }, i);
    });
    tl.to({}, { duration: 0.001 }, n - 0.001); // 길이를 정확히 n으로
  });

  mm.add('(max-width: 1023px)', () => {
    steps.forEach((s, i) => {
      const m = medias[i];
      ST.create({
        trigger: s, start: 'top 82%',
        ...once1(() => {
          gsap.fromTo(s, { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' });
          if (m) gsap.fromTo(m, { clipPath: CLIP0 }, { clipPath: CLIP1, duration: 0.6, ease: 'power3.out', delay: 0.1 });
        }),
      });
    });
  });
}

/* ---------- C 리워드 갤러리 ---------- */
function mountGallery(gsap, ST) {
  const track = $('[data-ab-gal-track]');
  if (!track) return;
  const cards = $$('[data-ab-gal-card]', track);
  const imgs = $$('[data-ab-gal-img]', track);

  // 진입: 클립 와이프 .9s 시차 .1 + 내부 scale 1.15→1
  ST.create({
    trigger: track, start: 'top 85%',
    ...once1(() => {
      const tl = gsap.timeline();
      tl.fromTo(cards, { clipPath: 'inset(0% 100% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.9, ease: 'power3.inOut', stagger: 0.1 }, 0);
      tl.fromTo(imgs, { scale: 1.15 }, { scale: 1, duration: 0.9, ease: 'power3.out', stagger: 0.1 }, 0);
    }),
  });

  // 패럴랙스: scroll 이벤트(passive)는 진행도만 저장 -> quickTo 하나가 rAF로 적용
  if (!imgs.length) return;
  const amp = () => (matchMedia('(max-width: 767px)').matches ? 4 : 8);
  const state = { p: 0 };
  const setters = imgs.map((im) => gsap.quickSetter(im, 'xPercent'));
  const apply = () => { const x = (state.p - 0.5) * 2 * amp(); setters.forEach((s) => s(-x)); };
  const smooth = gsap.quickTo(state, 'p', { duration: 0.5, ease: 'power3.out', onUpdate: apply });
  const read = () => {
    const max = track.scrollWidth - track.clientWidth;
    smooth(max > 0 ? track.scrollLeft / max : 0.5);
  };
  track.addEventListener('scroll', read, { passive: true });
  state.p = 0.5; apply();
}

/* ---------- 언론 구분선 draw ---------- */
function mountPress(gsap, ST) {
  const rules = $$('[data-ab-press-rule]');
  if (!rules.length) return;
  ST.batch(rules, {
    start: 'top 90%', interval: 0.1,
    ...onceBatch((b) => gsap.fromTo(b, { scaleX: 0 }, { scaleX: 1, duration: 1, ease: "power3.out", stagger: 0.1 })),
  });
}

/* ---------- D CTA: h2 마스크 리빌 · 마그네틱 · 글자 스왑 · 탭 스케일 ---------- */
function mountCta(gsap, ST) {
  // 버튼 라벨 스왑(CSS 호버): 같은 글자를 위·아래로 겹쳐 놓고 CSS가 위로 민다
  $$('[data-ab-swap]').forEach((el) => {
    if (el.querySelector('.ab-swap__a')) return;
    const t = el.textContent.trim();
    el.setAttribute('aria-label', el.getAttribute('aria-label') || t);
    el.innerHTML = `<span class="ab-swap" aria-hidden="true"><span class="ab-swap__a">${t}</span><span class="ab-swap__b">${t}</span></span>`;
  });

  // h2 단어 마스크 리빌(화면 밖일 때만 쪼갠다 — 이미 보이면 깜빡임 방지로 생략)
  const title = $('[data-ab-cta-title]');
  if (title && title.getBoundingClientRect().top > innerHeight) {
    const t = title.textContent.trim();
    title.setAttribute('aria-label', t);
    title.innerHTML = t.split(/\s+/).map((w) => `<span class="ab-mask" aria-hidden="true"><span class="ab-mask__in">${w}</span></span>`).join(' ');
    const ins = $$('.ab-mask__in', title);
    gsap.set(ins, { yPercent: 110, y: 0 });
    ST.create({
      trigger: title, start: 'top 88%',
      ...once1(() => gsap.to(ins, { yPercent: 0, duration: 0.8, ease: "expo.out", stagger: 0.07 })),
    });
  }

  const magnets = $$('[data-ab-magnet]');
  if (!magnets.length) return;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!fine) return; // 터치: 탭 눌림(scale .97)은 about.css의 .ab-btn:active{scale}가 담당 — gsap가 inline scale을 쓰면 충돌하므로 JS는 손대지 않는다
  const R = 90, MAX = 12;
  const items = magnets.map((el) => ({
    el, qx: gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3.out' }), qy: gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3.out' }),
  }));
  let px = 0, py = 0, raf = 0, on = false;
  const tick = () => {
    raf = 0;
    items.forEach(({ el, qx, qy }) => {
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = px - cx, dy = py - cy;
      const ox = Math.max(0, Math.abs(dx) - r.width / 2), oy = Math.max(0, Math.abs(dy) - r.height / 2);
      if (Math.hypot(ox, oy) < R) {
        qx(Math.max(-MAX, Math.min(MAX, dx / (r.width / 2 + R) * MAX)));
        qy(Math.max(-MAX, Math.min(MAX, dy / (r.height / 2 + R) * MAX)));
      } else { qx(0); qy(0); }
    });
  };
  const move = (e) => { px = e.clientX; py = e.clientY; if (!raf) raf = requestAnimationFrame(tick); };
  const reset = () => items.forEach(({ qx, qy }) => { qx(0); qy(0); });
  // 섹션이 화면에 있을 때만 포인터를 듣는다
  const host = magnets[0].closest('section') || magnets[0].parentElement;
  new IntersectionObserver(([en]) => {
    if (en.isIntersecting && !on) { on = true; addEventListener('pointermove', move, { passive: true }); }
    else if (!en.isIntersecting && on) { on = false; removeEventListener('pointermove', move); reset(); }
  }).observe(host);
  document.addEventListener('pointerleave', reset);
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) init();
