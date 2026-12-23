// 벤토 iframe(../f/assets/bento-reference.html)을 그대로 표시하되, 내부 스크롤 없이 높이를 내용에 맞춘다(F js/bento-frame.js에서 복사).
// F-3D 변경점: 유휴 선로딩을 빼고 main.js가 정거장 거리로 붙였다/뗐다 한다(setBentoNear).
//   가까우면 src를 넣고, 멀어지면 about:blank로 바꿔 iframe 문서(레이아웃·타이머·이미지 메모리)를 내린다.
//   한 번 맞춘 높이(style.height)는 떼어도 남겨 스페이서 높이(= 진행값 J)가 흔들리지 않게 한다.
const frame = document.querySelector('[data-bento-frame]');
const NAV_SAFE = 72;   // 상단 고정 내비 높이
let attached = false;

if (frame) {
  frame.addEventListener('load', () => {
    if (!attached) return;   // about:blank 로드는 무시
    const doc = frame.contentDocument;
    const content = doc?.body?.firstElementChild;
    if (!content) return;

    // 높이는 ResizeObserver 콜백에서만 계산(콜백은 레이아웃 직후라 강제 Layout 없음)
    let applied = 0;
    const ro = new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize?.[0]?.blockSize ?? entry.contentRect.height;
      const height = Math.ceil(content.offsetTop + box + 2);
      if (height > 0 && Math.abs(applied - height) > 1) {
        applied = height;
        frame.style.height = `${height}px`;
      }
    });
    ro.observe(content);
    doc.defaultView.addEventListener('pagehide', () => ro.disconnect(), { once: true });

    // 키보드 포커스가 iframe 안으로 들어오면 고정 내비 밑에 깔리지 않게 보정(같은 출처라 직접 듣는다)
    doc.addEventListener('focusin', (e) => {
      const el = e.target;
      if (!(el instanceof doc.defaultView.Element) || !el.matches(':focus-visible')) return;
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (doc.activeElement !== el) return;
        const r = el.getBoundingClientRect(), f = frame.getBoundingClientRect();
        const top = f.top + r.top, bottom = f.top + r.bottom, safe = NAV_SAFE + 12;
        if (top >= safe && bottom <= innerHeight - 12) return;
        const room = innerHeight - safe;
        const dy = r.height <= room ? top - safe - (room - r.height) / 2 : top - safe;
        window.scrollTo({ top: window.scrollY + dy, behavior: 'instant' });
      }));
    });
  });
}

/** @param {boolean} near 벤토 정거장이 가까운가(main.js가 히스테리시스를 둬서 부른다) */
export function setBentoNear(near) {
  if (!frame || near === attached) return;
  // 포커스가 iframe 안에 있으면 떼지 않는다(키보드 사용자가 길을 잃지 않게)
  if (!near && document.activeElement === frame) return;
  attached = near;
  frame.src = near ? frame.dataset.src : 'about:blank';
}
