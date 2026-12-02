// 첨부된 벤토 페이지를 그대로 표시하되, 내부 스크롤 없이 높이를 내용에 맞춘다.
const frame = document.querySelector('[data-bento-frame]');

if (frame) {
  frame.addEventListener('load', () => {
    const doc = frame.contentDocument;
    if (!doc) return;
    const content = doc.body.firstElementChild;
    if (!content) return;

    const resize = () => {
      const height = Math.ceil(content.getBoundingClientRect().bottom + 2);
      if (height > 0 && Math.abs(frame.clientHeight - height) > 1) frame.style.height = `${height}px`;
    };
    new ResizeObserver(resize).observe(content);
    doc.fonts?.ready.then(resize);
    resize();
  });
}
