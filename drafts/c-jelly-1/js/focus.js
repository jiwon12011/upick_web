// 키보드 포커스가 항상 화면 안에 보이게 한다(스크롤 리스너 없음 — 진행원은 scroll.js 하나).
// ① Tab을 누르는 동안 html.is-keynav → scroll-behavior: auto(style.css). smooth면 먼 요소로 갈 때 1~2초간 포커스가 화면 밖에 있다.
// ② 브라우저 포커스 스크롤 다음 프레임에도 화면 밖이면(핀·transform·연출 정리로 계산이 빗나간 경우) 직접 세로 위치를 맞춘다.
const root = document.documentElement;
// 상단 고정 내비 아랫변 + 포커스 링 여유(12, 1920 초과는 --px처럼 폭 비례)까지는 가려진 것으로 본다(js/bento-frame.js와 같은 식).
// rect가 아니라 offset으로 잰다: 모바일에서 숨은 바(transform)는 위로 스크롤하면 곧 돌아오므로 '돌아왔을 때' 자리를 비워 둔다
const navSafe = () => {
  const nav = document.querySelector('.c-nav');
  return (nav ? Math.max(0, nav.offsetTop + nav.offsetHeight) : 72) + 12 * Math.max(1, innerWidth / 1920);
};

addEventListener('keydown', (e) => { if (e.key === 'Tab') root.classList.add('is-keynav'); }, true);
addEventListener('pointerdown', () => root.classList.remove('is-keynav'), true);

document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (!root.classList.contains('is-keynav') || !(el instanceof Element) || el.tagName === 'IFRAME') return;
  if (el.closest('.c-nav')) return;   // 고정 내비는 늘 보인다
  // 두 프레임 뒤: 다른 focusin 처리(dock 연출 정리·릴 위치 이동)와 브라우저 스크롤이 모두 반영된 뒤 판정
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (document.activeElement !== el) return;
    const r = el.getBoundingClientRect();
    if (!r.width && !r.height) return;
    const top = el.closest('[data-hero-stage]') ? 0 : navSafe();   // 히어로는 내비와 겹쳐도 보인다
    if (r.top >= top && r.bottom <= innerHeight) return;
    const room = innerHeight - top;
    // 화면에 들어가면 가운데로, 더 크면 윗변을 안전 영역 위에 맞춘다
    const dy = r.height <= room ? r.top - top - (room - r.height) / 2 : r.top - top - 8;
    window.scrollTo({ top: window.scrollY + dy, behavior: 'instant' });
  }));
});
