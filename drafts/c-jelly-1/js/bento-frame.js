// 첨부된 벤토 페이지를 그대로 표시하되, 내부 스크롤 없이 높이를 내용에 맞춘다.
const frame = document.querySelector('[data-bento-frame]');
const ringRoom = () => 12 * Math.max(1, innerWidth / 1920);   // 포커스 링(3 + 6) 여유, 1920 초과는 --px처럼 폭 비례
// 상위 문서의 고정 내비 아랫변 + 링 여유(js/focus.js navSafe와 같은 식 — 한쪽을 못 받아도 돌게 import 대신 사본)
const navSafe = () => {
  const nav = document.querySelector('.c-nav');
  return (nav ? Math.max(0, nav.offsetTop + nav.offsetHeight) : 72) + ringRoom();
};

if (frame) {
  // 높이는 ResizeObserver 콜백에서만 계산한다: 콜백은 레이아웃 직후에 불리므로 읽기가 강제 Layout을 만들지 않는다.
  // (load 시 동기 getBoundingClientRect는 강제 Layout을 만든다. 첫 관찰 콜백이 그 역할을 대신하고,
  //  웹폰트 교체로 높이가 바뀌어도 같은 콜백이 다시 불린다)
  frame.addEventListener('load', () => {
    const content = frame.contentDocument?.body?.firstElementChild;
    if (!content) return;

    let applied = 0;
    new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
      const height = Math.ceil(content.offsetTop + box + 2); // offsetTop: 레이아웃이 깨끗한 시점이라 비용 없음
      if (height > 0 && Math.abs(applied - height) > 1) {
        applied = height;
        frame.style.height = `${height}px`;
      }
    }).observe(content);

    // 키보드 포커스가 iframe 안으로 들어오면 브라우저는 요소를 화면 끝에 겨우 걸치게 스크롤해 고정 내비 밑에 깔린다.
    // 상위 focus.js는 iframe 안 focusin을 못 듣는다(같은 출처라 여기서 직접 듣는다). 키보드 판정 = 안쪽 :focus-visible
    const doc = frame.contentDocument;
    doc.addEventListener('focusin', (e) => {
      const el = e.target;
      if (!(el instanceof doc.defaultView.Element) || !el.matches(':focus-visible')) return;
      requestAnimationFrame(() => requestAnimationFrame(() => {   // 브라우저 포커스 스크롤이 끝난 뒤 판정
        if (doc.activeElement !== el) return;
        const r = el.getBoundingClientRect(), f = frame.getBoundingClientRect();
        const top = f.top + r.top, bottom = f.top + r.bottom, safe = navSafe();
        if (top >= safe && bottom <= innerHeight - ringRoom()) return;
        const room = innerHeight - safe;
        const dy = r.height <= room ? top - safe - (room - r.height) / 2 : top - safe;
        window.scrollTo({ top: window.scrollY + dy, behavior: 'instant' });
      }));
    });
  });

  // 로드 시점: loading="lazy"는 스크롤 도중(벤토 근처)에 문서를 띄워 첫 Layout(4x에서 ~200ms)이 스크롤과 겹쳤다.
  // 첫 화면 load가 끝난 뒤 유휴 시간에 미리 띄운다. 유휴가 안 오거나 먼저 가까이 스크롤하면 그때 즉시.
  const start = () => {
    if (frame.src) return;
    frame.src = frame.dataset.src;
    io.disconnect();
  };
  const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) start(); }, { rootMargin: '1500px 0px' });
  io.observe(frame);
  const idle = window.requestIdleCallback ?? ((cb) => setTimeout(cb, 1200));
  const onLoad = () => idle(start, { timeout: 4000 });
  // 인트로(js/intro.js) 재생 중이면 선로딩은 인트로가 끝난 뒤로(끝 이벤트가 안 오면 6s 안전장치)
  const afterIntro = () => {
    if (!document.documentElement.classList.contains('intro-on')) { onLoad(); return; }
    let fired = false;
    const go = () => { if (!fired) { fired = true; onLoad(); } };
    document.addEventListener('upick:intro-end', go, { once: true });
    setTimeout(go, 6000);
  };
  if (document.readyState === 'complete') afterIntro();
  else window.addEventListener('load', afterIntro, { once: true });
}
