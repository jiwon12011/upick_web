// About 전용 동작 — GSAP·Lenis·scroll 리스너 없음(스크롤 연출은 js/about-motion.js 소유).
//  1) 스크롤 등장: [data-ab-stagger] 컨테이너가 화면에 들어오면 .is-in 한 번(이후 관찰 해제). 안의 .ab-rv에 순번 --i를 매겨 CSS가 stagger
//  2) 히어로 비교 토글: 타이포(기본) ↔ 젤리 U. 첫 적용은 about.html head 인라인 스크립트, 여기선 클릭 처리만(저장은 클릭할 때만)
//  2-b) 캐러셀 흐름 토글(교차 기본 ↔ 벽돌)  2-c) 리워드 갤러리 이전/다음 버튼
//  3) 파트너 캐러셀: 화면 밖이면 .is-paused(CSS가 animation-play-state: paused)
//  4) A안 U 기울기: 포인터(마우스) 기기만, ±13°, 빛 이동. 움직일 때만 rAF 하나가 돌고 제자리에 닿으면 멈춘다
// 숨김 CSS는 html.ab-js일 때만 걸린다 → 이 파일이 못 뜨면 내용은 그냥 다 보인다

const root = document.documentElement;
root.classList.add('ab-js');
const hasIO = 'IntersectionObserver' in window;

/* ---------- 1) 스크롤 등장 ---------- */
const groups = document.querySelectorAll('[data-ab-stagger]');
groups.forEach((group) => {
  group.querySelectorAll('.ab-rv').forEach((el, i) => el.style.setProperty('--i', i));
});

if (hasIO) {
  const revealIO = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      revealIO.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -10% 0px' });
  groups.forEach((group) => revealIO.observe(group));
} else {
  groups.forEach((group) => group.classList.add('is-in'));
}

/* ---------- 2) 히어로 비교 토글 ---------- */
// 쿼리(?hero=u) > localStorage > 타이포. 쿼리만으로는 저장하지 않는다(공유 링크가 받는 사람 선택을 덮지 않게)
const HERO_KEY = 'upick-about-hero';
const heroSwitch = document.querySelector('[data-ab-hero-switch]');
if (heroSwitch) {
  const sync = () => {
    const cur = root.classList.contains('is-hero-u') ? 'u' : 'type';
    heroSwitch.querySelectorAll('[data-hero]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.hero === cur)));
  };
  sync();
  heroSwitch.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-hero]') : null;
    if (!b) return;
    const val = b.dataset.hero === 'u' ? 'u' : 'type';
    try { localStorage.setItem(HERO_KEY, val); } catch { /* 저장 불가 환경 무시 */ }
    const url = new URL(location.href);
    if (url.searchParams.has('hero')) { url.searchParams.set('hero', val); history.replaceState(history.state, '', url); }
    // 히어로 진입·scrub 연출은 로드 시점의 안으로 짜인다(about-motion.js) → 안을 바꾸면 새로 불러 그 안의 연출로 다시 시작
    if ((val === 'u') !== root.classList.contains('is-hero-u')) location.reload();
  });
}

/* ---------- 2-b) 캐러셀 흐름 비교 토글: 교차(기본) ↔ 벽돌(html.is-marquee-brick). CSS만 바뀌므로 새로고침 없음 ---------- */
// 키 v3: 기본이 교차로 바뀌어 예전 키('한 방향' 저장값)는 읽지 않는다. 쿼리 alt(예전 교차)도 교차로 받는다(head 인라인 스크립트)
const MQ_KEY = 'upick-about-marquee-v3';
const mqSwitch = document.querySelector('[data-ab-marquee-switch]');
if (mqSwitch) {
  const sync = () => {
    const cur = root.classList.contains('is-marquee-brick') ? 'brick' : 'alt';
    mqSwitch.querySelectorAll('[data-marquee]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.marquee === cur)));
  };
  sync();
  mqSwitch.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-marquee]') : null;
    if (!b) return;
    const val = b.dataset.marquee === 'brick' ? 'brick' : 'alt';
    try { localStorage.setItem(MQ_KEY, val); } catch { /* 저장 불가 환경 무시 */ }
    const url = new URL(location.href);
    if (url.searchParams.has('marquee')) { url.searchParams.set('marquee', val); history.replaceState(history.state, '', url); }
    root.classList.toggle('is-marquee-brick', val === 'brick');
    sync();
  });
}

/* ---------- 2-c) 리워드 갤러리: 이전/다음 버튼 + 키보드 ----------
   트랙은 네이티브 가로 스크롤(scroll-snap). 버튼 = 카드 한 장(+간격)만큼 scrollBy, 끝에 닿으면 그쪽 버튼 disabled.
   끝 판정은 트랙 scroll 이벤트 대신 첫·마지막 카드의 IntersectionObserver(트랙 기준)로 — 스크롤 리스너를 늘리지 않는다.
   키보드: 트랙(tabindex=0)에 포커스하면 ←/→가 브라우저 기본 가로 스크롤로 동작 */
const galTrack = document.querySelector('[data-ab-gal-track]');
if (galTrack) {
  const prev = document.querySelector('[data-ab-gal-prev]');
  const next = document.querySelector('[data-ab-gal-next]');
  const items = galTrack.children;
  const step = () => {
    const card = galTrack.querySelector('[data-ab-gal-card]') || items[0];
    const gap = parseFloat(getComputedStyle(galTrack).columnGap) || 0;
    return card ? card.getBoundingClientRect().width + gap : galTrack.clientWidth * 0.8;
  };
  const go = (dir) => galTrack.scrollBy({ left: dir * step(), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  prev?.addEventListener('click', () => go(-1));
  next?.addEventListener('click', () => go(1));
  if (hasIO && items.length && prev && next) {
    const first = items[0];
    const last = items[items.length - 1];
    // 첫 카드가 거의 다 보이면 맨 앞(이전 불가), 마지막 카드가 거의 다 보이면 맨 끝(다음 불가)
    const edgeIO = new IntersectionObserver((entries) => {
      for (const en of entries) {
        const atEdge = en.intersectionRatio > 0.95;
        if (en.target === first) prev.disabled = atEdge;
        if (en.target === last) next.disabled = atEdge;
      }
    }, { root: galTrack, threshold: [0, 0.95, 1] });
    edgeIO.observe(first);
    edgeIO.observe(last);
  }
}

/* ---------- 3) 파트너 캐러셀: 화면 밖이면 정지 ---------- */
const marquee = document.querySelector('[data-ab-marquee]');
if (marquee && hasIO) {
  new IntersectionObserver(([entry]) => {
    marquee.classList.toggle('is-paused', !entry.isIntersecting);
  }).observe(marquee);
}

/* ---------- 4) A안 U 기울기 ---------- */
const tiltU = document.querySelector('[data-ab-tilt]');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
if (tiltU) {
  const hero = tiltU.closest('section');
  const light = tiltU.querySelector('.ab-hero__u-light');
  const MAX = 13;         // 최대 기울기(도)
  const LIGHT = 26;       // 빛 이동 폭(SVG 좌표) — 기울기에 비례해 조금 늘림
  let tx = 0, ty = 0;     // 목표(-1~1)
  let x = 0, y = 0;       // 현재
  let raf = 0;
  let box = null;         // U 중심·반경(포인터 들어올 때 한 번 읽음)

  const render = () => {
    x += (tx - x) * 0.12;
    y += (ty - y) * 0.12;
    const done = Math.abs(tx - x) < 0.002 && Math.abs(ty - y) < 0.002;
    if (done) { x = tx; y = ty; }
    tiltU.style.transform = `perspective(900px) rotateX(${(-y * MAX).toFixed(2)}deg) rotateY(${(x * MAX).toFixed(2)}deg)`;
    if (light) light.style.transform = `translate(${(x * LIGHT).toFixed(2)}px, ${(y * LIGHT).toFixed(2)}px)`;
    raf = done ? 0 : requestAnimationFrame(render);
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(render); };
  const clamp1 = (v) => Math.max(-1, Math.min(1, v));
  const enabled = (e) => finePointer.matches && !reduceMotion.matches && e.pointerType === 'mouse';

  hero.addEventListener('pointerenter', (e) => {
    if (!enabled(e)) return;
    const r = tiltU.getBoundingClientRect();
    box = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, rx: Math.max(r.width, 200), ry: Math.max(r.height, 200) };
  });
  hero.addEventListener('pointermove', (e) => {
    if (!box || !enabled(e)) return;
    tx = clamp1((e.clientX - box.cx) / box.rx);
    ty = clamp1((e.clientY - box.cy) / box.ry);
    kick();
  });
  hero.addEventListener('pointerleave', () => { box = null; tx = ty = 0; kick(); });
  // 동작 줄이기로 바뀌면 즉시 제자리
  reduceMotion.addEventListener('change', () => {
    if (!reduceMotion.matches) return;
    cancelAnimationFrame(raf); raf = 0; tx = ty = x = y = 0;
    tiltU.style.transform = ''; if (light) light.style.transform = '';
  });
}
