// About 전용 동작 — GSAP·Lenis·scroll 리스너 없음.
//  1) 스크롤 등장: [data-ab-stagger] 컨테이너가 화면에 들어오면 .is-in 한 번(이후 관찰 해제). 안의 .ab-rv에 순번 --i를 매겨 CSS가 stagger
//  2) 연혁 현재 연도: 읽기 띠(화면 35%)를 넘은 마지막 그룹 → 링크 aria-current + 막대 위치를 한 함수(activate)에서 같이 바꾼다
//  3) 히어로 U 기울기: 포인터(마우스) 기기만, ±9°, 빛 이동. 움직일 때만 rAF 하나가 돌고 제자리에 닿으면 멈춘다
// 숨김 CSS는 html.ab-js일 때만 걸린다 → 이 파일이 못 뜨면 내용은 그냥 다 보인다. 동작 줄이기는 CSS가 숨김 자체를 안 걸고, 기울기도 안 붙는다

const root = document.documentElement;
root.classList.add('ab-js');

/* ---------- 1) 스크롤 등장 ---------- */
const groups = document.querySelectorAll('[data-ab-stagger]');
groups.forEach((group) => {
  group.querySelectorAll('.ab-rv').forEach((el, i) => el.style.setProperty('--i', i));
});

if ('IntersectionObserver' in window) {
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

/* ---------- 2) 연혁 현재 연도 ---------- */
const yearNav = document.querySelector('[data-ab-years]');
if (yearNav && 'IntersectionObserver' in window) {
  const pill = yearNav.querySelector('.ab-tl__pill');
  const links = new Map(
    [...yearNav.querySelectorAll('a[href^="#"]')].map((a) => [a.hash.slice(1), a]),
  );
  let current = null;

  // 알약 위치 = 링크 li의 offsetTop(목록 기준). 레이아웃 읽기는 연도가 바뀔 때·크기가 바뀔 때만
  const place = () => {
    if (current) pill.style.transform = `translateY(${current.parentElement.offsetTop}px)`;
  };
  const activate = (link) => {
    if (!link || link === current) return;
    current?.removeAttribute('aria-current');
    link.setAttribute('aria-current', 'true');
    current = link;
    place();
  };

  activate(links.values().next().value);   // 첫 연도로 시작(전환 없이 제자리)
  yearNav.classList.add('is-ready');
  requestAnimationFrame(() => yearNav.classList.add('is-armed'));   // 첫 배치 뒤부터 젤리 전환

  // 현재 연도 = 읽기 띠(화면 35%)를 이미 넘은 그룹 중 마지막. IO는 "어떤 그룹이 띠를 넘나들었다"는 신호로만 쓰고 판단은 위치로 한다
  // (앵커·Home 키처럼 크게 점프하면 상태가 안 바뀐 그룹은 IO 항목이 오지 않아, 항목만 보면 엉뚱한 연도에 남는다)
  const pairs = [...links]
    .map(([id, link]) => [document.getElementById(id), link])
    .filter(([group]) => group);
  const pick = () => {
    const band = innerHeight * 0.35;
    let link = pairs[0]?.[1];
    for (const [group, l] of pairs) if (group.getBoundingClientRect().top <= band) link = l;
    activate(link);
  };
  const yearIO = new IntersectionObserver(pick, { rootMargin: '-35% 0px -60% 0px' });
  pairs.forEach(([group]) => yearIO.observe(group));
  // 섹션 머리도 신호로: 아래에서 머리로 바로 점프하면 어떤 그룹도 띠를 넘지 않는다 → 첫 연도로 되돌리는 계기
  const head = yearNav.closest('section')?.querySelector('.ab-head');
  if (head) yearIO.observe(head);

  // 글자 크기(--vw)가 바뀌면 링크 간격도 바뀐다 → 알약 재배치
  if ('ResizeObserver' in window) new ResizeObserver(place).observe(yearNav);
}

/* ---------- 3) 히어로 U 기울기 ---------- */
const tiltU = document.querySelector('[data-ab-tilt]');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
if (tiltU) {
  const hero = tiltU.closest('section');
  const light = tiltU.querySelector('.ab-hero__u-light');
  const MAX = 9;          // 최대 기울기(도)
  const LIGHT = 22;       // 빛 이동 폭(SVG 좌표)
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
