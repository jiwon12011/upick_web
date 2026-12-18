// About 전용 동작 — GSAP·Lenis·scroll 리스너 없음(스크롤 연출은 js/about-motion.js 소유).
//  1) 스크롤 등장: [data-ab-stagger] 컨테이너가 화면에 들어오면 .is-in 한 번(이후 관찰 해제). 안의 .ab-rv에 순번 --i를 매겨 CSS가 stagger
//  2) 캐러셀 흐름 토글(교차 기본 ↔ 벽돌). 첫 적용은 about.html head 인라인 스크립트, 여기선 클릭 처리만
//  3) 파트너 캐러셀: 화면 밖이면 .is-paused(CSS가 animation-play-state: paused)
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

/* ---------- 2) 캐러셀 흐름 비교 토글: 교차(기본) ↔ 벽돌(html.is-marquee-brick). CSS만 바뀌므로 새로고침 없음 ---------- */
// 키 v3: 기본이 교차로 바뀌어 예전 키('한 방향' 저장값)는 읽지 않는다. 쿼리 alt(예전 교차)도 교차로 받는다(head 인라인 스크립트)
const MQ_KEY = 'upick-about-marquee-v3';
const mqSwitch = document.querySelector('[data-ab-marquee-switch]');
if (mqSwitch) {
  const sync = () => {
    const cur = root.classList.contains('is-marquee-brick') ? 'brick' : 'alt';
    mqSwitch.querySelectorAll('[data-marquee]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.marquee === cur)));
  };
  sync();
  mqSwitch.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-marquee]') : null;
    if (!b) return;
    const val = b.dataset.marquee === 'brick' ? 'brick' : 'alt';
    try { localStorage.setItem(MQ_KEY, val); } catch { /* 저장 불가 환경 무시 */ }
    const url = new URL(location.href);
    if (url.searchParams.has('marquee')) { url.searchParams.set('marquee', val); history.replaceState(history.state, '', url); }
    root.classList.toggle('is-marquee-brick', val === 'brick');
    sync();
  });
}

/* ---------- 3) 파트너 캐러셀: 화면 밖이면 정지 ---------- */
const marquee = document.querySelector('[data-ab-marquee]');
if (marquee && hasIO) {
  new IntersectionObserver(([entry]) => {
    marquee.classList.toggle('is-paused', !entry.isIntersecting);
  }).observe(marquee);
}
