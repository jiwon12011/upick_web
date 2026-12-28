// 화면 밖 표시: 요소가 뷰포트(+여유 margin) 밖이면 .is-offscreen을 단다.
// CSS가 이 클래스로 무한 CSS 애니메이션을 멈추거나(animation-play-state) will-change를 반납한다.
// 관찰자 하나를 공유한다. 첫 콜백 전에는 클래스가 없으므로 기본 = 동작 중(안전한 쪽).
let io = null;
export function markOffscreen(...els) {
  if (!('IntersectionObserver' in window)) return;
  io ||= new IntersectionObserver((entries) => {
    entries.forEach((e) => e.target.classList.toggle('is-offscreen', !e.isIntersecting));
  }, { rootMargin: '100px 0px' });
  els.filter(Boolean).forEach((el) => io.observe(el));
}
