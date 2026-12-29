// 공용 스크롤 등장(M4). 짝 CSS = css/reveal.css(+ css/about.css의 .ab-js [data-ab-stagger] 규칙).
//   1) 섹션 머리: [data-ab-stagger] 컨테이너가 화면 아래 15% 선을 넘으면 .is-in 한 번 → 안의 .ab-rv가 순서대로(아이브로 → 제목 줄 마스크 → 리드).
//      about.html은 마크업에 이미 있고, vote·portfolio·projects의 .ab-head/.vote-head는 여기서 같은 마크업으로 바꿔 끼운다
//      (h2 글자를 .ab-line > .ab-line__in으로 감쌈 — 글자·크기·굵기·색은 그대로, 모션만). #grand-pick은 제외(작업 중).
//   2) 카드: revealCards(nodes) — 같은 순간 들어온 카드끼리 60ms 간격(최대 6장까지만 누적), 16px 상승 .6s --ease-out(CSS).
//      revealGroup(box, items) — 가로 캐러셀처럼 화면 밖 카드가 옆에 숨어 있는 목록은 상자 하나만 보고 한꺼번에.
//   숨김은 html.ab-js(이 파일이 켬) + 동작 줄이기 아님일 때만 → JS 실패·reduced에선 처음부터 최종 상태. GSAP 불필요(CSS 전환/애니메이션).
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hasIO = 'IntersectionObserver' in window;
// 모바일(≤767): 엄지 플릭 한 번(≈90vh)에 카드 3~4장이 한꺼번에 들어오므로 선을 낮추고(8%) 누적을 4장까지만 —
// 마지막 카드가 ≈.57초에 선다(간격 40ms·.45s·12px는 css/reveal.css). 판정은 로드 때 한 번(IO rootMargin은 고정값)
const MOBILE = matchMedia('(max-width: 767px)').matches;
const MARGIN = MOBILE ? '0px 0px -8% 0px' : '0px 0px -15% 0px';   // 등장 시작선 하나: 화면 아래 15%(모바일 8%) 위
const MAX_STEP = MOBILE ? 3 : 6;   // --rv-i 상한(0부터) — 모바일 최대 4장, 데스크톱 기존 그대로
root.classList.add('ab-js');

const show = (els) => els.forEach((el, i) => { el.style.setProperty('--rv-i', String(Math.min(i, MAX_STEP))); el.classList.add('is-in'); el.__rvOnIn?.(el); });

const io = hasIO ? new IntersectionObserver((entries) => {
  const hit = [];
  for (const e of entries) { if (!e.isIntersecting) continue; io.unobserve(e.target); hit.push(e.target); }
  if (!hit.length) return;
  // 같은 콜백에 들어온 것끼리 화면 순서(위→아래, 왼→오)로 간격
  hit.sort((a, b) => { const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); return (ra.top - rb.top) || (ra.left - rb.left); });
  const groups = hit.filter((el) => el.__rvItems);
  const singles = hit.filter((el) => !el.__rvItems);
  show(singles);
  groups.forEach((g) => { show(g.__rvItems()); g.classList.add('is-in'); });
}, { rootMargin: MARGIN }) : null;

// 모바일 첫 화면(≤767): 서브 히어로 아래에 걸친 다음 섹션 머리('● 라벨')는 −8% 선 아래라 io만 기다리면 스크롤 전까지 빈칸이고,
// 이 모듈은 보통 첫 페인트 뒤에 돌아 JS 전 상태로 이미 보이던 라벨이 ab-js와 함께 사라졌다 나타난다(깜빡임).
// → 머리를 등록하는 순간 화면 안에 조금이라도 들어와 있으면 io를 기다리지 않고 같은 작업에서 최종 상태로(전환 없이) 고정한다.
//   = 라벨은 페이지와 함께 처음부터 그 자리에 있다. 숨김 → 재등장 없음. 화면 밖 머리는 평소처럼 io.
//   나중에 등록되는 머리(js/vote/grand-pick.js의 revealStagger)도 같은 길. 데스크톱·reduced-motion은 해당 없음(MOBILE은 로드 때 판정)
function early(g) {
  if (!io || !MOBILE || reduced.matches) return;
  const r = g.getBoundingClientRect();   // 이 측정이 스타일을 한 번 계산해(ab-js 숨김) 그냥 켜면 .6s 전환이 돈다 → 전환을 잠시 끄고 켠 뒤 다음 프레임에 원복
  if (!r.height || r.top >= innerHeight || r.bottom <= 0) return;
  const kids = [...g.querySelectorAll('.ab-rv')];
  kids.forEach((k) => { k.style.transition = 'none'; });
  io.unobserve(g); show([g]); void g.offsetWidth;
  requestAnimationFrame(() => kids.forEach((k) => { k.style.transition = ''; }));
}

function watch(el) {
  if (!io || reduced.matches) { el.__rvItems ? (show(el.__rvItems()), el.classList.add('is-in')) : el.classList.add('is-in'); return; }
  io.observe(el);
}

/** 섹션 머리 등 [data-ab-stagger] 컨테이너: 안의 .ab-rv에 순번 --i(CSS가 간격) */
export function revealStagger(groups) {
  groups.forEach((g) => {
    if (g.__rvBound) return; g.__rvBound = true;
    g.querySelectorAll('.ab-rv').forEach((el, i) => el.style.setProperty('--i', i));
    watch(g);
    early(g);
  });
}

/** 카드 하나하나(세로 목록·그리드). 다시 그린 카드도 다시 부르면 된다. onIn(el) = 등장 순간 덧붙일 연출(간격은 el의 --rv-i) */
export function revealCards(nodes, onIn) {
  for (const n of nodes) {
    if (!(n instanceof Element) || n.__rvBound) continue;
    n.__rvBound = true;
    if (onIn) n.__rvOnIn = onIn;
    n.classList.add('rv-card');
    watch(n);
  }
}

/** 목록을 바꿔 끼운 직후(js/list-swap.js): 화면에 걸친 카드는 IO를 기다리지 않고 지금 등장 시작. 아래쪽 카드는 평소처럼 IO */
export function flushCards(box) {
  const now = [...box.querySelectorAll('.rv-card:not(.is-in)')].filter((el) => el.getBoundingClientRect().top < innerHeight);
  now.forEach((el) => io?.unobserve(el));
  show(now);
}

/** 상자가 들어오면 items()가 돌려주는 카드들을 한꺼번에(간격 60ms) — 가로 캐러셀용 */
export function revealGroup(box, items) {
  if (!box || box.__rvBound) return;
  box.__rvBound = true;
  const list = () => [...items()].filter((n) => n instanceof Element);
  list().forEach((n) => n.classList.add('rv-card'));
  box.__rvItems = () => { const l = list(); l.forEach((n) => n.classList.add('rv-card')); return l; };
  watch(box);
}

// 섹션 머리를 공용 마크업으로(about.html처럼): 아이브로·리드·필터 = .ab-rv, h2 글자 = 줄 마스크
function upgradeHead(head) {
  if (head.hasAttribute('data-ab-stagger') || head.closest('#grand-pick')) return;
  const h2 = head.querySelector(':scope > .ab-h2');
  if (!h2) return;
  if (!h2.querySelector('.ab-line')) {
    const line = document.createElement('span'); line.className = 'ab-line';
    const inner = document.createElement('span'); inner.className = 'ab-line__in';
    inner.append(...h2.childNodes); line.append(inner); h2.append(line);
  }
  h2.querySelector('.ab-line__in').classList.add('ab-rv');
  [...head.children].forEach((c) => { if (c !== h2 && !c.classList.contains('ab-rv')) c.classList.add('ab-rv'); });
  head.setAttribute('data-ab-stagger', '');
  head.classList.add('rv-head');
}

// 아직 안 들어온 컨테이너·카드에 키보드 포커스가 먼저 닿으면 그 자리에서 등장을 끝낸다
// (보이는 건 css/reveal.css :focus-within이 즉시, 여기선 .is-in 고정 → 포커스가 다음으로 가도 다시 숨지 않음)
document.addEventListener('focusin', (e) => {
  const t = e.target;
  if (!(t instanceof Element)) return;
  const done = [t.closest('[data-ab-stagger]:not(.is-in)'), t.closest('.rv-card:not(.is-in)')].filter(Boolean);
  if (!done.length) return;
  // 연출 없이 바로 최종 상태(.rv-now: 머리 전환은 한 프레임만 끄고, 카드 등장 animation은 끈 채로 — 다른 animation 없음)
  done.forEach((el) => { io?.unobserve(el); el.classList.add('rv-now'); });
  show(done);
  void t.offsetWidth;
  requestAnimationFrame(() => done.forEach((el) => { if (!el.classList.contains('rv-card')) el.classList.remove('rv-now'); }));
});

document.querySelectorAll('.ab-sec > .ab-wrap > :is(.ab-head, .vote-head)').forEach(upgradeHead);
revealStagger(document.querySelectorAll('[data-ab-stagger]'));

