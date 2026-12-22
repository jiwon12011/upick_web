// 시안 C — X 알림(Always Connected) 카드 등장. 레퍼런스 「트위터 알림 스크롤.html」 스크립트 이식.
// 런웨이 진행률 .12 / .38 / .64 를 넘을 때마다 카드가 한 장씩 뜨고, 빠르게 스크롤해도 최소 450ms 간격으로 차례대로 뜬다.
// 되감으면 즉시 걷힌다. reduced-motion이면 전부 보인 정지 화면(런웨이 해제는 css/alert.css).
// 진행률·게이트는 scroll.js 하나. 엔진이 없으면 카드 전부를 정지 상태로 표시한다.
// 스크롤 게이트: 카드 3장이 다 뜨기 전에는 런웨이 끝(패널이 풀리는 지점) 아래로 못 내려간다. 위로는 항상 자유,
// 앵커·포커스 이동 같은 프로그램 스크롤은 통과, reduced-motion이면 게이트 없음.
const STEPS = [.12, .38, .64];
const MIN_GAP = 450; // ms
const BADGE_DELAY = 240; // ms: 마지막 카드 스프링(520ms)이 정점을 지나 안착하는 시점

export function mountAlert(root, scroll) {
  if (!root) return;
  const cards = [...root.querySelectorAll('.notif-card')];
  const badge = root.querySelector('.x-badge');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0, target = 0, timer = 0, popTimer = 0, lastReveal = -Infinity;

  // 마지막 카드가 떨어져 안착할 즈음(~240ms) X 배지가 통통 튄다. 되감으면 해제 → 다시 다 채우면 또 튄다
  function setPop(on) {
    clearTimeout(popTimer); popTimer = 0;
    if (!badge) return;
    if (!on) { badge.classList.remove('is-pop'); return; }
    popTimer = setTimeout(() => { popTimer = 0; badge.classList.add('is-pop'); }, BADGE_DELAY);
  }

  function step() {
    clearTimeout(timer); timer = 0;
    if (active > target) {
      while (active > target) cards[--active].classList.remove('is-shown');
      if (active === 0) lastReveal = -Infinity;
      setPop(false);
      return;
    }
    if (active === target) return;
    const wait = MIN_GAP - (performance.now() - lastReveal);
    if (wait > 0) { timer = setTimeout(step, wait); return; }
    cards[active++].classList.add('is-shown');
    lastReveal = performance.now();
    if (active === cards.length && !reduced.matches) setPop(true);
    if (active < target) timer = setTimeout(step, MIN_GAP);
  }

  function update(progress) {
    if (reduced.matches) {
      clearTimeout(timer); timer = 0;
      setPop(false);
      cards.forEach((c) => c.classList.add('is-shown'));
      active = target = cards.length;
      return;
    }
    const next = STEPS.filter((t) => progress >= t).length;
    if (next !== target || active > next) { target = next; step(); }
  }

  scroll?.registerAlertGate?.(root, cards, () => active);

  if (typeof scroll?.onSection === 'function') {
    let last = 0;
    scroll.onSection(root, (p) => { last = p; update(p); }, { mode: 'pin' });
    // reduced 해제 시 전부 보인 상태에서 현재 진행률 기준으로 다시 맞춘다
    reduced.addEventListener('change', () => { target = -1; update(last); });
    return;
  }

  // 스크롤 엔진이 없으면 별도 리스너 없이 읽을 수 있는 완성 상태로 둔다.
  cards.forEach((card) => card.classList.add('is-shown'));
}
