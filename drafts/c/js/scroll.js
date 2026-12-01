// 네이티브 스크롤 위치를 유일한 진행원으로 사용한다. 정지 후에는 rAF도 멈춘다.
const clamp = value => Math.min(1, Math.max(0, value));
const smoothstep = value => { const p = clamp(value); return p * p * (3 - 2 * p); };

export function mountScroll({ flow, lines, phones = [] } = {}) {
  if (!flow) return { refresh() {}, destroy() {} };
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const texts = Array.from(flow.querySelectorAll('.c-step__text'), node => ({ node, effect: node, y: 0 }));
  const rewards = Array.from(flow.querySelectorAll('[data-blob]'), node => ({ node, effect: node.querySelector('img') || node, y: 0 }));
  const phoneItems = phones.filter(phone => phone.box).map(phone => ({ ...phone, node: phone.box }));
  const original = new Map([...texts, ...rewards].map(item => [item.effect, item.effect.getAttribute('style')]));
  phoneItems.forEach(item => original.set(item.box, item.box.getAttribute('style')));
  const readNumber = (style, name, fallback) => {
    const value = parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) ? value : fallback;
  };
  phoneItems.forEach(item => {
    const style = getComputedStyle(item.box);
    item.base = {
      rx: readNumber(style, '--rx', 0), ry: readNumber(style, '--ry', 0),
      rz: readNumber(style, '--rz', 0), gx: readNumber(style, '--gx', 30),
    };
  });

  let reduced = preference.matches;
  let frame = 0;
  let dead = false;
  let needsMeasure = true;
  let targetY = window.scrollY;
  let currentY = targetY;
  let lastTime = 0;
  let viewportHeight = innerHeight;
  let flowTop = 0;
  let flowHeight = 1;
  let documentHeight = viewportHeight;

  function measure() {
    viewportHeight = innerHeight;
    const actualY = window.scrollY;
    const flowRect = flow.getBoundingClientRect();
    flowTop = flowRect.top + actualY;
    flowHeight = flowRect.height;
    documentHeight = Math.max(viewportHeight, document.documentElement?.scrollHeight || 0, document.body?.scrollHeight || 0, flowTop + flowHeight);
    // 측정은 이벤트 후 한 프레임에 모으고, 이미 적용한 텍스트 이동만 뺀다.
    [...texts, ...rewards, ...phoneItems].forEach(item => {
      const rect = item.node.getBoundingClientRect();
      item.top = rect.top + actualY - (texts.includes(item) ? item.y : 0);
      item.height = rect.height;
    });
    lines?.resize?.();
    needsMeasure = false;
  }

  function render() {
    // 마지막 한 화면에서는 선단이 화면 아래까지 부드럽게 내려가 끝까지 완성된다.
    // 바닥 도착 순간 p=1로 뛰지 않고, 시작과 끝 기울기가 0인 보정으로 연결한다.
    const maxScroll = Math.max(0, documentHeight - viewportHeight);
    const tailRange = Math.min(viewportHeight, maxScroll);
    const tail = tailRange > 0 ? smoothstep((currentY - (maxScroll - tailRange)) / tailRange) : 1;
    const documentTipY = currentY + viewportHeight * (0.65 + 0.35 * tail);
    const lineProgress = reduced ? 1 : lines?.getProgressForY
      ? lines.getProgressForY(documentTipY)
      : clamp((documentTipY - flowTop) / Math.max(1, flowHeight));
    lines?.setProgress(Math.round(lineProgress * 100000) / 100000);

    texts.forEach(item => {
      const p = reduced ? 1 : smoothstep((currentY + viewportHeight * 0.94 - item.top) / (viewportHeight * 0.4));
      item.y = (1 - p) * 18;
      item.effect.style.transform = `translate3d(0,${item.y.toFixed(2)}px,0)`;
      item.effect.style.opacity = (0.72 + p * 0.28).toFixed(3);
    });
    rewards.forEach(item => {
      const p = reduced ? 1 : smoothstep((currentY + viewportHeight * 0.94 - item.top) / (viewportHeight * 0.6));
      item.effect.style.transform = `translate3d(0,${((1 - p) * 22).toFixed(2)}px,0) scale(${(0.98 + p * 0.02).toFixed(4)})`;
      item.effect.style.opacity = (0.82 + p * 0.18).toFixed(3);
    });
    phoneItems.forEach(item => {
      if (reduced) { item.setPose(item.base); return; }
      const p = smoothstep((currentY + viewportHeight - item.top) / Math.max(1, viewportHeight + item.height));
      const phase = p * 2 - 1;
      const direction = item.base.ry < 0 ? -1 : 1;
      item.setPose({
        rx: +(item.base.rx - phase * 1.8).toFixed(3),
        ry: +(item.base.ry + direction * phase * 4).toFixed(3),
        rz: +(item.base.rz - direction * phase * 0.9).toFixed(3),
        gx: +(item.base.gx + phase * 16).toFixed(2),
      });
    });
  }

  function tick(time) {
    frame = 0;
    if (dead || document.hidden) return;
    if (needsMeasure) measure();
    const dt = lastTime ? Math.min(0.064, (time - lastTime) / 1000) : 1 / 60;
    lastTime = time;
    currentY = reduced ? targetY : currentY + (targetY - currentY) * (1 - Math.exp(-dt / 0.14));
    if (Math.abs(targetY - currentY) < 0.05) currentY = targetY;
    render();
    if (currentY !== targetY) frame = requestAnimationFrame(tick);
    else lastTime = 0;
  }
  function requestTick() {
    if (!dead && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }
  function onScroll() { targetY = window.scrollY; requestTick(); }
  function refresh() { needsMeasure = true; targetY = window.scrollY; requestTick(); }
  function onMotionChange() {
    reduced = preference.matches;
    currentY = targetY = window.scrollY;
    refresh();
  }
  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(frame); frame = 0; lastTime = 0;
    } else {
      currentY = targetY = window.scrollY;
      refresh();
    }
  }
  function onPageShow() { currentY = targetY = window.scrollY; refresh(); }
  function onPageHide(event) { if (!event.persisted) destroy(); else onVisibility(); }
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(refresh) : null;
  observer?.observe(flow);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', refresh, { passive: true });
  window.addEventListener('load', refresh);
  window.addEventListener('hashchange', refresh);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('pagehide', onPageHide);
  flow.addEventListener('load', refresh, true);
  document.addEventListener('visibilitychange', onVisibility);
  preference.addEventListener('change', onMotionChange);
  document.fonts?.ready.then(() => { if (!dead) refresh(); });

  function destroy() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', refresh);
    window.removeEventListener('load', refresh);
    window.removeEventListener('hashchange', refresh);
    window.removeEventListener('pageshow', onPageShow);
    window.removeEventListener('pagehide', onPageHide);
    flow.removeEventListener('load', refresh, true);
    document.removeEventListener('visibilitychange', onVisibility);
    preference.removeEventListener('change', onMotionChange);
    original.forEach((style, node) => style === null ? node.removeAttribute('style') : node.setAttribute('style', style));
    lines?.setProgress(1);
  }
  // 초기 딥링크와 복원된 스크롤 위치를 첫 화면부터 그대로 사용한다.
  measure();
  render();
  return { refresh, destroy };
}
