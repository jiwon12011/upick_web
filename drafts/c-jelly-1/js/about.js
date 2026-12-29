// About 전용 동작 — GSAP·Lenis·scroll 리스너 없음(스크롤 연출은 js/about-motion.js 소유).
//  1) 스크롤 등장: 공용 js/reveal.js로 옮김(vote·portfolio·projects와 같은 시작선·리듬). [data-ab-stagger] → .is-in 한 번, .ab-rv에 순번 --i
//  2) 파트너 캐러셀: 화면 밖이면 .is-paused(CSS가 animation-play-state: paused)
// 숨김 CSS는 html.ab-js일 때만 걸린다 → 이 파일이 못 뜨면 내용은 그냥 다 보인다

import('./focus.js').catch(() => {});   // Tab 중 포커스가 화면 밖에 머물지 않게(보조 — 못 받아도 나머지는 동작)
import './reveal.js';   // 1) 스크롤 등장 = 공용(js/reveal.js): html.ab-js + [data-ab-stagger] .is-in(IO -15% 한 번), .ab-rv 순번 --i
const hasIO = 'IntersectionObserver' in window;

/* ---------- 2) 파트너 캐러셀: 화면 밖이면 정지 ---------- */
const marquee = document.querySelector('[data-ab-marquee]');
// 파트너 수는 숫자를 박지 않고 원본 목록(낭독 대상 한 벌)의 로고 개수로 — 로고를 더하거나 빼도 맞는다
const partnerSet = marquee?.querySelector('.ab-mq__set:not([aria-hidden])');
if (partnerSet) partnerSet.setAttribute('aria-label', `파트너사 ${partnerSet.querySelectorAll('.ab-logo').length}곳`);
if (marquee && hasIO) {
  new IntersectionObserver(([entry]) => {
    marquee.classList.toggle('is-paused', !entry.isIntersecting);
  }).observe(marquee);
}
