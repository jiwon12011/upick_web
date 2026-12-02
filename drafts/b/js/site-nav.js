// site-nav.js — 상단 네비 · 오른쪽 반투명 패널 · 서울 시계 · 모바일 시트. 시안 A(drafts/a hero.js)의 상단 UI를 그대로 옮긴 것.
// 마크업은 index.html 의 .topbar / #site-panel. Esc 는 ui.js 의 단일 핸들러가 우선순위(플레이어 > 시트 > 카드)로 처리한다.

/* ================= 상단 UI 링크 (네비 · 패널) =================
   주소는 여기만 바꾼다 — 마크업의 [data-link="키"] href에 적용된다. '#' = 아직 미정.
   외부 링크(SNS·스토어·X)의 target=_blank rel=noopener는 마크업에 직접 있다 */
const GOOGLE_PLAY = 'https://play.google.com/store/apps/details?id=com.aheadkorea.upick';
const APP_STORE = 'https://apps.apple.com/kr/app/%EC%9C%A0%ED%94%BD-upick-%EA%B8%80%EB%A1%9C%EB%B2%8C-%ED%8C%AC%EB%8D%A4%ED%94%8C%EB%9E%AB%ED%8F%BC/id6443780271';
const LINKS = {
  home: '#',
  nav1: '#', nav2: '#', nav3: '#', nav4: '#', // 네비 텍스트 링크 (임시 문구 "upick")
  instagram: 'https://www.instagram.com/upick_official_/',
  youtube: 'https://www.youtube.com/channel/UCHYS3hBmHNv_-Dj4f_m-nDA',
  blog: 'https://blog.naver.com/upickapp',
  googlePlay: GOOGLE_PLAY, appStore: APP_STORE, // 앱 다운로드 2분할 카드
  x: 'https://x.com/UPICK_twt',               // X(트위터) — 미디어 카드
};
const SHEET_MAX = 640; // 이 폭 이하 = 메뉴 버튼 + 시트 (style.css 의 @media (max-width: 640px) 와 같은 값)

export function initSiteNav({ onSheet = () => {} } = {}) {
  const panel = document.querySelector('[data-panel]');
  const menuBtn = document.querySelector('[data-menu]');
  const tabs = [...panel.querySelectorAll('[data-site-tab]')];
  const contents = [...panel.querySelectorAll('[data-site-content]')];
  const closeBtn = panel.querySelector('[data-panel-close]');
  const reopenBtn = document.querySelector('[data-panel-reopen]');

  function selectTab(name, focus = false) {
    for (const tab of tabs) {
      const selected = tab.dataset.siteTab === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected && focus) tab.focus();
    }
    for (const content of contents) content.hidden = content.dataset.siteContent !== name;
  }
  for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab.dataset.siteTab));
    tab.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
      e.preventDefault();
      const index = tabs.indexOf(tab);
      const next = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1
        : (index + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      selectTab(tabs[next].dataset.siteTab, true);
    });
  }
  closeBtn.addEventListener('click', () => {
    panel.hidden = true;
    reopenBtn.hidden = false;
    reopenBtn.setAttribute('aria-expanded', 'false');
    reopenBtn.focus();
  });
  reopenBtn.addEventListener('click', () => {
    panel.hidden = false;
    reopenBtn.hidden = true;
    reopenBtn.setAttribute('aria-expanded', 'true');
    tabs.find((tab) => tab.getAttribute('aria-selected') === 'true').focus();
  });

  // 모바일 시트용 네비 링크 — 원본 목록 하나를 복제해 문구·링크의 진실을 한곳에 둔다.
  // 데스크톱에선 .panel-nav, 모바일에선 .nav__links가 display:none이라 스크린리더에 중복 노출되지 않는다
  {
    const sheetNav = document.createElement('nav');
    sheetNav.className = 'panel-nav';
    sheetNav.setAttribute('aria-label', '주요');
    const list = document.querySelector('[data-nav-links]').cloneNode(true);
    list.removeAttribute('data-nav-links');
    list.removeAttribute('class');
    sheetNav.append(list);
    panel.prepend(sheetNav);
  }

  // 링크 주소 적용 (LINKS 상수 → [data-link])
  for (const a of document.querySelectorAll('[data-link]')) {
    const url = LINKS[a.dataset.link];
    if (url != null) a.href = url;
  }

  // 서울 시계 (KST, HH:MM:SS) — 매 틱마다 다음 초 경계로 재예약(드리프트 없음), 탭이 숨겨지면 멈춘다.
  // hour12:false는 일부 엔진에서 자정을 '24'로 찍어서 hourCycle 'h23'으로 24시간제를 고정
  const clockEl = panel.querySelector('[data-clock]');
  const fmtKST = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  });
  let clockTimer = 0;
  let clockText = '';
  function tickClock() {
    const t = fmtKST.format(Date.now());
    if (t !== clockText) clockEl.textContent = clockText = t; // 값이 바뀔 때만 DOM 쓰기
    clockTimer = setTimeout(tickClock, 1000 - (Date.now() % 1000));
  }
  function stopClock() { clearTimeout(clockTimer); clockTimer = 0; }
  function startClock() { stopClock(); tickClock(); }
  document.addEventListener('visibilitychange', () => (document.hidden ? stopClock() : startClock()));
  if (!document.hidden) startClock();

  // 모바일(≤640): 메뉴 버튼 → 위에서 내려오는 시트. Esc / 바깥 탭으로 닫힘 (디스클로저 패턴 — 포커스는 버튼에 둔다)
  const mqSheet = matchMedia(`(max-width: ${SHEET_MAX}px)`);
  const isOpen = () => panel.hasAttribute('data-open');
  function setSheet(open) {
    if (open === isOpen()) return;
    panel.toggleAttribute('data-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    onSheet(open);
  }
  /** Esc 로 닫기 — 시트 안에 포커스가 있었으면 visibility:hidden 으로 사라지지 않게 버튼으로 돌려준다 */
  function closeByKey() {
    const inside = panel.contains(document.activeElement);
    setSheet(false);
    if (inside) menuBtn.focus();
  }
  menuBtn.addEventListener('click', () => setSheet(!isOpen()));
  // 캡처 단계 — 바깥 탭은 시트만 닫는다
  document.addEventListener('pointerdown', (e) => {
    if (isOpen() && !panel.contains(e.target) && !menuBtn.contains(e.target)) setSheet(false);
  }, true);
  mqSheet.addEventListener('change', () => {
    setSheet(false);
    panel.hidden = false;
    reopenBtn.hidden = true;
    reopenBtn.setAttribute('aria-expanded', 'true');
  }); // 화면 모드가 바뀌면 시트·데스크톱 닫힘 상태 초기화

  return { isOpen, close: () => setSheet(false), closeByKey };
}
