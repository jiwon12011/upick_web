// 정책 문서(terms · privacy) 목차: 데스크톱(≥1024)은 늘 펼침 + 현재 조항 표시, 그 아래는 접힌 상자로 시작(항목을 누르면 닫힌다).
// scroll 리스너 없음(scrollend·wheel만, 목차 클릭 잠금 해제용) — 현재 조항 = IntersectionObserver 띠(화면 위 20%~30%)에 걸린 마지막 h2.
import './focus.js';   // REVIEW-PLAN A-D3: Tab 이동 중엔 smooth 끔(html.is-keynav) + 포커스가 고정 내비 밑에 깔리지 않게 — 메인과 같은 모듈
const box = document.querySelector('.lg-toc__box');
const links = [...document.querySelectorAll('.lg-toc__list a')];
const wide = matchMedia('(min-width: 1024px)');

if (box) {
  // 첫 상태는 HTML이 정한다(닫힘 + ≥1024면 </details> 바로 뒤 인라인 스크립트가 열어 둠) → 여기 sync()는 값이 같아 아무것도 안 움직인다. 이후 폭 변화만 담당
  const sync = () => { box.open = wide.matches; };
  sync();
  wide.addEventListener('change', sync);
  // 데스크톱에서는 목차 제목을 눌러도 접히지 않게
  box.querySelector('summary').addEventListener('click', (e) => { if (wide.matches) e.preventDefault(); });
  box.addEventListener('click', (e) => { if (!wide.matches && e.target.closest('.lg-toc__list a')) box.open = false; });
}

const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
let current = null;
const mark = (a) => {
  if (!a || a === current) return;
  current?.removeAttribute('aria-current');
  a.setAttribute('aria-current', 'true');
  current = a;
  // 긴 목차(데스크톱 sticky)에서 현재 항목이 목록 밖이면 목록만 살짝 굴린다(페이지 스크롤은 건드리지 않음)
  const list = a.closest('.lg-toc__list');
  if (wide.matches && list) {
    const top = a.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop, bottom = top + a.offsetHeight;
    if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) list.scrollTop = top - list.clientHeight / 3;
  }
};
if (links.length && 'IntersectionObserver' in window) {
  // QA4 P2-3: 목차로 이동하면 띠 판정을 믿지 않는다 — 즉시 점프(reduced-motion)는 띠를 건너뛰고, 위로 가는 부드러운 스크롤은
  // 목표 h2가 띠(20%) 위 scroll-margin 자리에 멈춰 한 칸 아래 조항이 남는다. → 누른 항목을 바로 표시하고 스크롤이 끝날 때까지 IO를 잠근다.
  let pinned = null, pinTimer = 0;
  const unpin = () => {
    const was = pinned; clearTimeout(pinTimer);
    if (was) requestAnimationFrame(() => requestAnimationFrame(() => { if (pinned === was) pinned = null; }));  // 2프레임: 점프 직후 IO 항목이 먼저 처리되게
  };
  // 목표 h2가 scroll-margin 자리에 섰거나(±2) 페이지 끝이라 더 못 내려가면 '도착'. Chrome은 부드러운 스크롤 시작 직후에도 scrollend를 한 번 보낸다 → 도착 확인 필요
  const arrived = () => {
    const h = pinned && document.getElementById(pinned.hash.slice(1));
    if (!h) return true;
    const d = h.getBoundingClientRect().top - parseFloat(getComputedStyle(h).scrollMarginTop || 0);
    return Math.abs(d) < 2 || (d > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2);
  };
  const pin = (a) => {
    mark(a); pinned = a;
    clearTimeout(pinTimer); pinTimer = setTimeout(unpin, 3000);   // 안전망: scrollend 미지원 브라우저 · 도착 판정이 어긋난 경우
  };
  const io = new IntersectionObserver((entries) => {
    if (pinned) return;
    for (const e of entries) if (e.isIntersecting) mark(byId.get(e.target.id));
  }, { rootMargin: '-20% 0px -70% 0px' });
  byId.forEach((_, id) => { const h = document.getElementById(id); if (h) io.observe(h); });
  mark(links[0]);
  links.forEach((a) => a.addEventListener('click', () => pin(a)));
  addEventListener('scrollend', () => { if (pinned && arrived()) unpin(); });
  // 사용자가 직접 굴리기 시작하면 잠금 해제(부드러운 스크롤 도중 가로챈 경우)
  for (const t of ['wheel', 'touchstart']) addEventListener(t, unpin, { passive: true });
  // 조항 주소로 바로 들어온 경우(terms.html#art-5)도 같은 처리
  if (byId.has(location.hash.slice(1))) pin(byId.get(location.hash.slice(1)));
}
