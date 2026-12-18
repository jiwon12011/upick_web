// About 전용 동작 — GSAP·Lenis·scroll 리스너 없음(스크롤 연출은 js/about-motion.js 소유).
//  1) 스크롤 등장: [data-ab-stagger] 컨테이너가 화면에 들어오면 .is-in 한 번(이후 관찰 해제). 안의 .ab-rv에 순번 --i를 매겨 CSS가 stagger
//  2) 파트너 캐러셀: 화면 밖이면 .is-paused(CSS가 animation-play-state: paused)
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

/* ---------- 2) 파트너 캐러셀: 화면 밖이면 정지 ---------- */
const marquee = document.querySelector('[data-ab-marquee]');
if (marquee && hasIO) {
  new IntersectionObserver(([entry]) => {
    marquee.classList.toggle('is-paused', !entry.isIntersecting);
  }).observe(marquee);
}
