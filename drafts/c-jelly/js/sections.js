// 시안 C 하단 섹션 — 영상 마퀴(js/reel.js) · 다운로드/푸터 노출 신호
// 벤토는 iframe(assets/bento-reference.html, js/bento-frame.js)이라 여기서 마운트하지 않는다. X 알림은 js/alert.js.
// 자체 scroll 리스너는 쓰지 않는다(진행원은 scroll.js 하나).
import { mountReel } from './reel.js';

/* =================== 다운로드: 스토어 숨김 신호 =================== */
// 다운로드 섹션(또는 그 아래 푸터)이 보이는 동안 html.is-download-visible → style.css가 고정 .c-store를 숨긴다
// targets = [[요소, 최소 노출 비율], ...]. 다운로드는 15% 이상 보일 때부터, 푸터는 조금이라도 보이면.
// 푸터는 화면보다 훨씬 길 수 있어(모바일) 비율 기준을 쓰면 푸터 한가운데서 조건이 깨져 스토어 버튼이 다시 뜬다.
function mountStoreSignal(targets) {
  const need = new Map(targets.filter(([el]) => el));
  if (!need.size) return;
  const shown = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting && e.intersectionRatio >= need.get(e.target) ? shown.add(e.target) : shown.delete(e.target)));
    document.documentElement.classList.toggle('is-download-visible', shown.size > 0);
  }, { threshold: [0, 0.15] });
  need.forEach((_, el) => io.observe(el));
}

export function mountSections() {
  mountReel(document.querySelector('[data-reel]'));
  mountStoreSignal([[document.querySelector('[data-get]'), 0.15], [document.querySelector('[data-upf]'), 0]]);
}
