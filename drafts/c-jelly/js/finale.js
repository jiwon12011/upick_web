// 피날레 연출: 다운로드 제목 흐림→선명(레퍼런스 원리만 채택, 그래픽·카피 복제 없음)
//  IntersectionObserver만 쓴다(scroll 리스너 없음). CSS(sections.css 4-1)가 데스크톱/모바일/reduced를 나눈다.
//  (예전 [3] 전광판 깔때기 수렴은 리본 round cap + 원형 clip hand-off로 대체되어 제거됨)
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasIO = 'IntersectionObserver' in window;

function mountGetTitle() {
  const title = document.querySelector('.c-get__title');
  if (!title) return;
  const root = document.documentElement;
  if (reduced || !hasIO) return;
  // 이미 화면 안(해시 딥링크·bfcache)이어도 IO가 첫 콜백으로 곧바로 is-in을 준다(짧은 등장 1회)
  root.classList.add('has-get-reveal');
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    title.classList.add('is-in');
    io.disconnect();
  }, { threshold: 0.4 });
  io.observe(title);
}

mountGetTitle();
