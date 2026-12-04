// 시안 C — X 알림(Always Connected) 카드 등장. 레퍼런스 「트위터 알림 스크롤.html」 스크립트 이식.
// 런웨이 진행률 .12 / .38 / .64 를 넘을 때마다 카드가 한 장씩 뜨고, 빠르게 스크롤해도 최소 450ms 간격으로 차례대로 뜬다.
// 되감으면 즉시 걷힌다. reduced-motion이면 전부 보인 정지 화면(런웨이 해제는 css/alert.css).
// 진행률은 scroll.js onSection(mode 'pin') — 사이트의 유일한 진행원을 쓰고, 없으면 자체 scroll 리스너로 대신한다.
// 스크롤 게이트: 카드 3장이 다 뜨기 전에는 런웨이 끝(패널이 풀리는 지점) 아래로 못 내려간다. 위로는 항상 자유,
// 앵커·포커스 이동 같은 프로그램 스크롤은 통과, reduced-motion이면 게이트 없음.
const STEPS = [.12, .38, .64];
const MIN_GAP = 450; // ms

export function mountAlert(root, scroll) {
  if (!root) return;
  const cards = [...root.querySelectorAll('.notif-card')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let active = 0, target = 0, timer = 0, lastReveal = -Infinity;

  function step() {
    clearTimeout(timer); timer = 0;
    if (active > target) {
      while (active > target) cards[--active].classList.remove('is-shown');
      if (active === 0) lastReveal = -Infinity;
      return;
    }
    if (active === target) return;
    const wait = MIN_GAP - (performance.now() - lastReveal);
    if (wait > 0) { timer = setTimeout(step, wait); return; }
    cards[active++].classList.add('is-shown');
    lastReveal = performance.now();
    if (active < target) timer = setTimeout(step, MIN_GAP);
  }

  function update(progress) {
    if (reduced.matches) {
      clearTimeout(timer); timer = 0;
      cards.forEach((c) => c.classList.add('is-shown'));
      active = target = cards.length;
      return;
    }
    const next = STEPS.filter((t) => progress >= t).length;
    if (next !== target || active > next) { target = next; step(); }
  }

  mountGate(root, cards, reduced, () => active);

  if (typeof scroll?.onSection === 'function') {
    let last = 0;
    scroll.onSection(root, (p) => { last = p; update(p); }, { mode: 'pin' });
    // reduced 해제 시 전부 보인 상태에서 현재 진행률 기준으로 다시 맞춘다
    reduced.addEventListener('change', () => { target = -1; update(last); });
    return;
  }

  // 폴백: 레퍼런스와 같은 rAF 묶음 scroll 리스너
  const panel = root.querySelector('.promo-panel');
  let queued = false;
  const measure = () => {
    queued = false;
    const distance = Math.max(1, root.offsetHeight - panel.offsetHeight);
    update(Math.max(0, Math.min(1, -root.getBoundingClientRect().top / distance)));
  };
  const request = () => { if (!queued) { queued = true; requestAnimationFrame(measure); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', request);
  reduced.addEventListener('change', () => { target = -1; request(); });
  measure();
}

// ---- 스크롤 게이트 ----
// 사이트는 네이티브 스크롤(+ CSS scroll-behavior:smooth)이라 Lenis 없이 입력 이벤트에서 직접 막는다.
// 휠·키·터치로 끝을 넘으려는 입력은 끝까지만 보내고 나머지는 취소, 스크롤바 드래그·관성으로 넘으면 끝으로 되돌린다.
// 열려 있는 시간은 길어야 카드 등장 대기(최대 ~900ms)뿐이다(끝 지점은 진행률 1 → 남은 카드가 450ms 간격으로 곧 뜬다).
const KEY_STEP = { ArrowDown: 40, PageDown: 0.875, ' ': 0.875, End: Infinity };

function mountGate(root, cards, reduced, getActive) {
  const panel = root.querySelector('.promo-panel');
  if (!panel || !cards.length) return;
  const jump = (top) => window.scrollTo({ top, behavior: 'instant' }); // CSS smooth 무시
  // 런웨이 끝(문서 좌표). 레이아웃 읽기만 하므로 매번 계산해도 강제 재배치가 없다
  const gateY = () => Math.round(root.getBoundingClientRect().top + window.scrollY + root.offsetHeight - panel.offsetHeight);

  let bypass = false, bypassTimer = 0;
  // 프로그램 스크롤(앵커·뒤로가기·포커스 이동)은 스크롤이 멎을 때까지 통과시킨다
  const openBypass = () => {
    bypass = true;
    clearTimeout(bypassTimer);
    bypassTimer = setTimeout(() => { bypass = false; }, 600);
  };
  const locked = () => !bypass && !reduced.matches && getActive() < cards.length;

  // 끝 이전(또는 끝)에서 아래로 dy만큼 가려는 입력: 넘치면 끝까지만 보내고 true(취소 대상)
  function clampDown(dy) {
    if (!locked() || dy <= 0) return false;
    const end = gateY(), y = window.scrollY;
    if (y > end + 1 || y + dy <= end) return false; // 이미 아래에 있거나 끝에 못 미치면 그대로
    if (y < end) jump(end);
    return true;
  }

  addEventListener('wheel', (e) => {
    if (e.ctrlKey) return; // 핀치 줌
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
    if (clampDown(e.deltaY * unit)) e.preventDefault();
  }, { passive: false });

  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.key === ' ' && e.shiftKey)) return;
    const t = e.target;
    if (t instanceof Element && t.closest('input, textarea, select, [contenteditable], [role="slider"], [role="tablist"]')) return;
    const step = KEY_STEP[e.key];
    if (step === undefined) return;
    if (clampDown(step <= 1 ? step * innerHeight : step)) e.preventDefault();
  });

  let touchY = 0;
  addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  addEventListener('touchmove', (e) => {
    const y = e.touches[0].clientY;
    const dy = touchY - y; // 손가락이 위로 = 문서가 아래로
    touchY = y;
    if (e.cancelable && dy > 0 && clampDown(dy)) e.preventDefault();
  }, { passive: false });

  // 위에서 끝을 넘어 내려온 경우(스크롤바·터치 관성)만 되돌린다. 처음부터 아래에 있던 경우(새로고침 복원 등)는 건드리지 않는다
  let lastY = window.scrollY;
  addEventListener('scroll', () => {
    let y = window.scrollY;
    if (bypass) openBypass(); // 프로그램 스크롤이 계속되는 동안 통과 연장
    else if (locked()) {
      const end = gateY();
      if (lastY <= end + 1 && y > end + 1) { jump(end); y = end; }
    }
    lastY = y;
  }, { passive: true });

  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element && e.target.closest('a[href*="#"]');
    if (a && a.origin === location.origin && a.pathname === location.pathname) openBypass();
  }, true);
  addEventListener('hashchange', openBypass);
  addEventListener('popstate', openBypass);
  // 키보드 Tab으로 섹션 아래 요소에 포커스가 가면 브라우저가 스크롤한다 → 통과
  document.addEventListener('focusin', (e) => {
    if (!root.contains(e.target) && root.compareDocumentPosition(e.target) & Node.DOCUMENT_POSITION_FOLLOWING) openBypass();
  });
}
