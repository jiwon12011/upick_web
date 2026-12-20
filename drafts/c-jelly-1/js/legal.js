// 정책 문서(terms · privacy) 목차: 데스크톱(≥1024)은 늘 펼침 + 현재 조항 표시, 그 아래는 접힌 상자로 시작(항목을 누르면 닫힌다).
// 스크롤 리스너 없음 — 현재 조항 = IntersectionObserver 띠(화면 위 20%~30%)에 걸린 마지막 h2.
const box = document.querySelector('.lg-toc__box');
const links = [...document.querySelectorAll('.lg-toc__list a')];
const wide = matchMedia('(min-width: 1024px)');

if (box) {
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
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) mark(byId.get(e.target.id));
  }, { rootMargin: '-20% 0px -70% 0px' });
  byId.forEach((_, id) => { const h = document.getElementById(id); if (h) io.observe(h); });
  mark(links[0]);
}
