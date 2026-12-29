// 모바일(≤767) 내비: 메뉴 버튼 ↔ 드롭다운 시트 + 스크롤 방향에 따른 바 숨김.
// 상태는 html 클래스 2개로만 노출한다 → CSS(style.css 내비 규칙)가 읽는다.
//   html.is-nav-open   시트 열림
//   html.is-nav-hidden 아래로 스크롤 중이라 바를 위로 뺀 상태
// 자체 scroll 리스너는 없다: onScroll(y)는 scroll.js 틱(main.js의 hero.onScroll)이 매 프레임 넘겨준다.
// 본문 스크롤은 잠그지 않는다(iOS에서 body 고정은 위치 점프·주소창 흔들림을 만든다) → 열린 채로 스크롤하면 닫는다.
const root = document.documentElement;
// 숨김 판정 대상 = 세로 폰(≤767) + 휴대폰 가로(터치·높이 ≤500, style.css C-2 블록과 같은 조건)
const mobile = matchMedia('(max-width: 767px), (pointer: coarse) and (max-height: 500px)');

const HIDE_AFTER = 120;   // 이 위(히어로 상단)에서는 늘 보인다
// 메인(히어로 있음) 세로 폰: 히어로를 다 지나기 전엔 숨기지 않는다(히어로 높이 − 15%H 뒤부터). 가로 폰·서브페이지는 HIDE_AFTER 그대로
const portrait = matchMedia('(max-width: 767px)');
const hero = document.querySelector('.c-hero');
// perf: 히어로 높이는 ResizeObserver로만 받아 둔다 — onScroll은 scroll.js 틱(리본·폰 쓰기 뒤)에서 불려 offsetHeight를 읽으면 매 프레임 강제 스타일·레이아웃이 돌았다
//   (innerHeight도 강제 계산 대상이라 resize에서만 읽는다)
let heroH = 0, winH = innerHeight;
if (hero && typeof ResizeObserver === 'function') new ResizeObserver(([e]) => { heroH = e.borderBoxSize?.[0]?.blockSize ?? e.target.offsetHeight; }).observe(hero);
addEventListener('resize', () => { winH = innerHeight; }, { passive: true });
const hideAfter = () => (hero && portrait.matches ? Math.max(HIDE_AFTER, (heroH || hero.offsetHeight) - winH * 0.15) : HIDE_AFTER);
const TRAVEL = 24;        // 방향 전환 뒤 이만큼 움직여야 숨김/표시(손떨림·관성 끝 흔들림 무시)
const CLOSE_ON_SCROLL = 48;

// 한 번만 붙는다: 랜딩은 index.html의 필수 모듈이 먼저 붙이고, main.js는 같은 인스턴스를 받아 틱(onScroll)만 넘긴다
let instance = null;
export function mountNav() { return (instance ||= create()); }

function create() {
  const nav = document.querySelector('.c-nav');
  const btn = nav?.querySelector('[data-nav-menu]');
  const sheet = nav?.querySelector('[data-nav-sheet]');
  const scrim = document.querySelector('[data-nav-scrim]');
  if (!nav || !btn || !sheet) return { onScroll() {} };

  let open = false, openY = 0, lastY = -1, anchorY = 0, dir = 0;

  const focusables = () => [...nav.querySelectorAll('a[href], button')].filter((el) => el.getClientRects().length);

  function setOpen(next, { restoreFocus = false, viaKey = false } = {}) {
    if (next === open) return;
    open = next;
    openY = lastY < 0 ? window.scrollY : lastY;
    root.classList.toggle('is-nav-open', open);
    if (open) root.classList.remove('is-nav-hidden');
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    if (open) {
      document.addEventListener('keydown', onKey, true);
      // 시트는 visibility 전환이 0s라 같은 프레임에 포커스 가능
      // 키보드로 열면 첫 링크에 포커스(링 표시). 탭·클릭으로 열면 시트 자체에 포커스 — 첫 링크(Vote)에만 링이 떠 '선택된 것처럼' 보이던 문제 방지
      if (viaKey) sheet.querySelector('a')?.focus({ preventScroll: true });
      else { if (!sheet.hasAttribute('tabindex')) sheet.setAttribute('tabindex', '-1'); sheet.focus({ preventScroll: true }); }
    } else {
      document.removeEventListener('keydown', onKey, true);
      if (restoreFocus) btn.focus({ preventScroll: true });
    }
  }

  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false, { restoreFocus: true }); return; }
    if (e.key !== 'Tab') return;
    // 포커스 트랩: 바(홈·버튼) + 시트 안에서만 돈다
    const list = focusables();
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1];
    const inside = nav.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (document.activeElement === last || !inside)) { e.preventDefault(); first.focus(); }
  }

  btn.addEventListener('click', (e) => setOpen(!open, { restoreFocus: open, viaKey: e.detail === 0 }));   // detail 0 = Enter/Space
  scrim?.addEventListener('click', () => setOpen(false));
  // 링크를 누르면 닫는다. 페이지 이동(서브페이지)·스토어(새 창)는 브라우저 기본
  sheet.addEventListener('click', (e) => { if (e.target instanceof Element && e.target.closest('a')) setOpen(false); });
  nav.querySelector('.c-nav__home a')?.addEventListener('click', () => setOpen(false));
  // 다른 드롭다운(언어 선택, js/lang.js)이 열리면 시트를 닫는다 → 바 아래에 둘이 겹치지 않게
  document.addEventListener('upick:popover-open', (e) => { if (e.detail?.source !== 'nav') setOpen(false); });
  // 숨은 바에 키보드 포커스가 들어오면 다시 보인다
  nav.addEventListener('focusin', () => root.classList.remove('is-nav-hidden'));
  // 데스크톱 폭으로 바뀌면 모바일 상태를 정리한다
  mobile.addEventListener('change', () => { if (!mobile.matches) { setOpen(false); root.classList.remove('is-nav-hidden'); } });

  // scroll.js 틱마다(같은 y로 여러 번 불려도 무해)
  function onScroll(y) {
    if (y === lastY) return;
    const prev = lastY < 0 ? y : lastY;
    lastY = y;
    if (!mobile.matches) return;
    if (open) { if (Math.abs(y - openY) > CLOSE_ON_SCROLL) setOpen(false); return; }
    const d = y > prev ? 1 : y < prev ? -1 : 0;
    if (d && d !== dir) { dir = d; anchorY = prev; }
    if (y < hideAfter()) root.classList.remove('is-nav-hidden');
    else if (dir > 0 && y - anchorY > TRAVEL) root.classList.add('is-nav-hidden');
    else if (dir < 0 && anchorY - y > TRAVEL) root.classList.remove('is-nav-hidden');
  }

  return { onScroll, close: () => setOpen(false) };
}
