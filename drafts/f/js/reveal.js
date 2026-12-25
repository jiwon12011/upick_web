// 공용 스크롤 등장(M4) — 소유: motion-engineer. 짝 CSS = css/reveal.css(+ css/about.css의 .ab-js [data-ab-stagger] 규칙).
//   1) 섹션 머리: [data-ab-stagger] 컨테이너가 화면 아래 15% 선을 넘으면 .is-in 한 번 → 안의 .ab-rv가 순서대로(아이브로 → 제목 줄 마스크 → 리드).
//      about.html은 마크업에 이미 있고, vote·portfolio·projects의 .ab-head/.vote-head는 여기서 같은 마크업으로 바꿔 끼운다
//      (h2 글자를 .ab-line > .ab-line__in으로 감쌈 — 글자·크기·굵기·색은 그대로, 모션만). #grand-pick은 제외(작업 중).
//   2) 카드: revealCards(nodes) — 같은 순간 들어온 카드끼리 60ms 간격(최대 6장까지만 누적), 16px 상승 .6s --ease-out(CSS).
//      revealGroup(box, items) — 가로 캐러셀처럼 화면 밖 카드가 옆에 숨어 있는 목록은 상자 하나만 보고 한꺼번에.
//   숨김은 html.ab-js(이 파일이 켬) + 동작 줄이기 아님일 때만 → JS 실패·reduced에선 처음부터 최종 상태. GSAP 불필요(CSS 전환/애니메이션).
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const hasIO = 'IntersectionObserver' in window;
// 모바일(≤767, MOBILE-OPT-MOTION #9): 엄지 플릭 한 번(≈90vh)에 카드 3~4장이 한꺼번에 들어오므로 선을 낮추고(8%) 누적을 4장까지만 —
// 마지막 카드가 .9초 뒤에야 서던 것을 ≈.57초로(간격 40ms·.45s·12px는 css/reveal.css). 판정은 로드 때 한 번(IO rootMargin은 고정값)
const MOBILE = matchMedia('(max-width: 767px)').matches;
const MARGIN = MOBILE ? '0px 0px -8% 0px' : '0px 0px -15% 0px';   // 등장 시작선 하나(D4): 화면 아래 15%(모바일 8%) 위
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

document.querySelectorAll('.ab-sec > .ab-wrap > :is(.ab-head, .vote-head)').forEach(upgradeHead);
revealStagger(document.querySelectorAll('[data-ab-stagger]'));
