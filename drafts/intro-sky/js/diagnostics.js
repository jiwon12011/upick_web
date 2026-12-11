// Local, opt-in diagnostics. No sampling, observers or DOM in production / without ?perf=1.
import { dev } from './dev.js';

export function mountDiagnostics() {
  if (dev.get('perf') !== '1') return null;
  const panel = document.createElement('aside');
  panel.dataset.perfDiagnostics = '';
  panel.setAttribute('aria-label', '개발용 성능 진단');
  panel.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:10000;max-width:calc(100vw - 24px);padding:12px;background:#fff;color:#111;border:1px solid #999;border-radius:8px;font:12px/1.5 monospace;box-shadow:0 2px 10px #0002';
  const title = document.createElement('div');
  title.textContent = 'DEV PERF · 8초간 스크롤하며 측정';
  const start = document.createElement('button');
  start.type = 'button'; start.textContent = '측정 시작'; start.dataset.perfStart = '';
  const stop = document.createElement('button');
  stop.type = 'button'; stop.textContent = '측정 종료'; stop.disabled = true;
  stop.dataset.perfStop = '';
  const report = document.createElement('pre');
  report.dataset.perfReport = '';
  report.style.cssText = 'margin:8px 0 0;white-space:pre-wrap';
  report.textContent = '대기 · 화면 viewport 측정 / 실제 휴대폰 성능 아님';
  panel.append(title, start, stop, report);
  document.body.append(panel);

  const duration = 8000;
  let raf = 0, timer = 0, active = false, last = 0, began = 0;
  let frames = [], longCount = 0, longMs = 0, lcp = null;
  let longObserver = null, lcpObserver = null;
  const supported = typeof PerformanceObserver !== 'undefined' ? PerformanceObserver.supportedEntryTypes || [] : [];
  if (supported.includes('largest-contentful-paint')) {
    lcpObserver = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) lcp = entry.startTime;
    });
    lcpObserver.observe({ type: 'largest-contentful-paint', buffered: true });
  }
  function collectLong(entries) {
    for (const entry of entries) {
      if (entry.startTime >= began) { longCount++; longMs += entry.duration; }
    }
  }
  function finish(reason = '완료') {
    if (!active) return;
    active = false;
    cancelAnimationFrame(raf); clearTimeout(timer);
    if (longObserver) {
      collectLong(longObserver.takeRecords());
      longObserver.disconnect(); longObserver = null;
    }
    start.disabled = false; stop.disabled = true;
    const elapsed = performance.now() - began;
    const sorted = frames.slice().sort((a, b) => a - b);
    const total = frames.reduce((sum, ms) => sum + ms, 0);
    const fps = total ? frames.length * 1000 / total : 0;
    const p95 = sorted.length ? sorted[Math.ceil(sorted.length * .95) - 1] : 0;
    const slow = frames.filter((ms) => ms > 33).length;
    panel.dataset.perfState = 'done';
    report.textContent = `${reason} · ${(elapsed / 1000).toFixed(1)}초 · ${innerWidth}×${innerHeight} CSS px · DPR ${devicePixelRatio}\n평균 FPS: ${fps.toFixed(1)}\np95 프레임 간격: ${p95.toFixed(1)} ms\n>33ms 프레임: ${slow}/${frames.length}\nLong tasks: ${supported.includes('longtask') ? `${longCount} / ${longMs.toFixed(1)} ms` : '미지원'}\nLCP (탐색 시작 기준): ${lcp === null ? '미보고 / 미지원' : `${lcp.toFixed(1)} ms`}\nrAF 간격 지표이며 GPU 프레임·실제 휴대폰 성능 보장 아님`;
  }
  function tick(now) {
    if (!active) return;
    if (last) frames.push(now - last);
    last = now;
    raf = requestAnimationFrame(tick);
  }
  function begin() {
    if (active || document.hidden) return;
    frames = []; longCount = 0; longMs = 0; last = 0;
    began = performance.now(); active = true;
    panel.dataset.perfState = 'running';
    start.disabled = true; stop.disabled = false;
    report.textContent = '측정 중 · 8초 동안 스크롤하세요. 탭을 숨기면 측정을 종료합니다.';
    if (supported.includes('longtask')) {
      longObserver = new PerformanceObserver((list) => collectLong(list.getEntries()));
      longObserver.observe({ type: 'longtask', buffered: false });
    }
    raf = requestAnimationFrame(tick);
    timer = setTimeout(() => finish(), duration);
  }
  function visibility() { if (document.hidden) finish('탭 숨김으로 조기 종료'); }
  start.addEventListener('click', begin);
  stop.addEventListener('click', () => finish('수동 종료'));
  document.addEventListener('visibilitychange', visibility);
  return {
    destroy() {
      finish('종료'); lcpObserver?.disconnect();
      document.removeEventListener('visibilitychange', visibility);
      panel.remove();
    },
  };
}
