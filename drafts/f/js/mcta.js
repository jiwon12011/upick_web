// 모바일(≤767) 하단 고정 다운로드 CTA(css/mcta.css).
// 버튼 하나가 기기에 맞는 스토어로 보낸다: Android → Google Play, iOS(iPadOS 포함) → App Store, 그 밖(데스크톱 에뮬 등) → #download 섹션.
// 스토어 주소는 새로 적지 않고 내비 시트의 스토어 링크에서 읽는다(주소가 바뀌면 index.html 한 군데씩만 고치면 됨).
// 표시 = 히어로를 지났고 && 다운로드·푸터가 안 보이고 && 흐름(01~03 폰 목업)·전광판 장면이 화면 가운데를 차지하지 않을 때.
// 메뉴 시트가 열리면 CSS(html.is-nav-open)가, 전광판 → 캐러셀 전환 중에는 css/dock.css(.is-zooming)가 따로 숨긴다.
// 스크롤 리스너 없이 IntersectionObserver로 판정한다.
const root = document.documentElement;

export function mountMobileCta() {
  const bar = document.querySelector('[data-mcta]');
  const btn = bar?.querySelector('[data-mcta-btn]');
  if (!bar || !btn) return;

  const ua = navigator.userAgent;
  const ios = /iP(hone|od|ad)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const store = (host) => document.querySelector(`.c-nav__store[href*="${host}"]`)?.href;
  const url = android ? store('play.google.com') : ios ? store('apps.apple.com') : null;
  if (url) {
    btn.href = url;
    btn.target = '_blank';
    btn.rel = 'noopener';
    btn.setAttribute('aria-label', `UPICK 앱 다운로드 — ${android ? 'Google Play' : 'App Store'} (새 창)`);
  }

  const hero = document.querySelector('[data-hero]');
  // 벤토(자체 Download 카드)·다운로드 U 마감·푸터에서는 숨는다 — 같은 버튼이 두 번 보이거나 스토어 버튼을 가리지 않게
  const ends = [document.querySelector('[data-bento-frame]'), document.querySelector('[data-get]'), document.querySelector('[data-upf]')].filter(Boolean);
  // 흐름·전광판(.c-flow, 전광판 씬 포함): 폰 목업 설명과 전광판·갈라진 제목이 화면 아래쪽까지 쓰는 장면 → 그 동안 바를 내려 둔다.
  // 판정 띠 = 화면 가운데 30%(위·아래 35% 제외): 장면 가장자리가 살짝 걸친 정도로는 들락거리지 않는다
  const flow = document.querySelector('.c-flow');
  let past = false, flowIn = false;
  const endIn = new Set();
  const sync = () => {
    const show = past && !endIn.size && !flowIn;
    root.classList.toggle('is-mcta-on', show);
    bar.inert = !show;   // 숨은 동안 탭·낭독 제외(visibility와 같은 뜻, 구형 브라우저용 이중 안전)
  };
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.target === hero) past = !e.isIntersecting && e.boundingClientRect.top < 0;
      else if (e.isIntersecting) endIn.add(e.target);
      else endIn.delete(e.target);
    });
    sync();
  });
  hero && io.observe(hero);
  ends.forEach((el) => io.observe(el));
  if (flow) new IntersectionObserver(([e]) => { flowIn = !!e?.isIntersecting; sync(); }, { rootMargin: '-35% 0px -35% 0px' }).observe(flow);
  sync();
}
