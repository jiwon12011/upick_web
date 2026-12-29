// 작은 화면 조각 도구: 요소 만들기, 아이콘, 알림, 미리보기 창
import { buildPreview, ROOT, media } from './site.js';
import { data } from './store.js';

export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list' && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((c) => c !== null && c !== undefined && c !== false && c !== ''));
  return el;
}
const PATHS = {
  grid: 'M3 3h5.5v5.5H3zM11.5 3H17v5.5h-5.5zM3 11.5h5.5V17H3zM11.5 11.5H17V17h-5.5z', rows: 'M3 5h14M3 10h14M3 15h14', check: 'M4 10.5l4 4 8-9',
  menu: 'M3 6h14M3 10h14M3 14h14', plus: 'M10 4v12M4 10h12', up: 'M5 12l5-5 5 5', down: 'M5 8l5 5 5-5', top: 'M4 4h12M5 13l5-5 5 5', table: 'M3 4h14v12H3zM3 8h14M8 8v8', copy: 'M7 7h10v10H7zM13 7V3H3v10h4', left: 'M12 5l-5 5 5 5', right: 'M8 5l5 5-5 5', star: 'M10 3l2.1 4.4 4.9.7-3.5 3.4.8 4.8L10 14l-4.3 2.3.8-4.8L3 8.1l4.9-.7z', search: 'M9 15A6 6 0 1 0 9 3a6 6 0 0 0 0 12zM13.5 13.5L17 17', home: 'M3 9l7-6 7 6v8h-5v-5H8v5H3z', trophy: 'M6 3h8v5a4 4 0 0 1-8 0zM6 5H3v1a3 3 0 0 0 3 3M14 5h3v1a3 3 0 0 1-3 3M10 12v3M7 17h6', play: 'M3 4h14v12H3zM8.5 7.5v5l4-2.5z', heart: 'M10 16.5S3 12.5 3 7.8A3.8 3.8 0 0 1 10 6a3.8 3.8 0 0 1 7 1.8c0 4.7-7 8.7-7 8.7z', link: 'M8.5 11.5a3.5 3.5 0 0 0 5 0l2-2a3.5 3.5 0 0 0-5-5l-.8.8M11.5 8.5a3.5 3.5 0 0 0-5 0l-2 2a3.5 3.5 0 0 0 5 5l.8-.8', badge: 'M10 2.5l6.5 3.7v7.6L10 17.5l-6.5-3.7V6.2zM7 11.5V8l3 2 3-2v3.5z', clock: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM10 6v4l2.5 2', news: 'M3 4h11v12H4a1 1 0 0 1-1-1zM14 8h3v7a1 1 0 0 1-3 0M6 7.5h5M6 10.5h5M6 13h3', building: 'M4 17V3h8v14M12 8h4v9M2.5 17h15M7 6.5h2M7 9.5h2M7 12.5h2', text: 'M4 5V4h12v1M10 4v12M7.5 16h5', info: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM10 9.5V13M10 7h.01', code: 'M7 6l-4 4 4 4M13 6l4 4-4 4', edit: 'M4 16h3l9-9-3-3-9 9zM11 6l3 3', trash: 'M4 6h12M8 6V4h4v2M6 6l1 10h6l1-10', back: 'M12 4l-6 6 6 6', drag: 'M8 5h.01M12 5h.01M8 10h.01M12 10h.01M8 15h.01M12 15h.01', refresh: 'M16 10a6 6 0 1 1-2-4.5M16 3v3.5h-3.5', open: 'M8 5H5v10h10v-3M11 4h5v5M16 4l-7 7',
};
export function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path');
  s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true'); s.classList.add('ico'); if (name === 'drag') s.classList.add('ico-dots');
  p.setAttribute('d', PATHS[name]); s.append(p); return s;
}
export const iconBtn = (name, label, onclick, props = {}) => h('button', { type: 'button', class: 'btn icon', 'aria-label': label, title: label, onclick, ...props }, icon(name));

export function toast(text, action, run) {
  const el = h('div', { class: 'toast' }, h('span', {}, text), action && h('button', { type: 'button', onclick: () => { run(); el.remove(); } }, action));
  const box = document.getElementById('toasts'); box.replaceChildren(el); setTimeout(() => el.remove(), 7000);
}
export function download(name, value) {
  const u = URL.createObjectURL(new Blob([typeof value === 'string' ? value : JSON.stringify(value, null, 2)], { type: 'application/json' }));
  h('a', { href: u, download: name }).click(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}
export const src = (v) => (!v ? '' : /^(https?|data|blob):/.test(v) ? media(v) : ROOT + v);

/** 실제 사이트 미리보기 창. targets: [{label, page, query?, anchor?}] */
export function preview(getTargets, { editable = false } = {}) {
  const WIDTH = { pc: 1440, mobile: 390 };
  let device = innerWidth < 1100 ? 'mobile' : 'pc', pick = 0, frame = null, turn = 0, timer = 0, dead = false, keepY = null, marked = '';
  const stage = h('div', { class: 'pv-stage' }), busy = h('span', { class: 'pv-busy', role: 'status' });
  const tabs = h('div', { class: 'seg' });
  const dev = h('div', { class: 'seg', role: 'group', 'aria-label': '화면 크기' }, ...[['pc', 'PC'], ['mobile', '휴대폰']].map(([k, t]) => h('button', { type: 'button', 'data-k': k, onclick: () => { device = k; keepY = null; paint(); refresh(0); } }, t)));
  const el = h('section', { class: 'pv', 'aria-label': '미리보기' }, h('div', { class: 'pv-bar' }, tabs, busy, dev, iconBtn('refresh', '미리보기 새로고침', () => { keepY = null; refresh(0); }), iconBtn('open', '새 창에서 크게 보기', openTab)), stage);
  function paint() {
    const list = getTargets(); pick = Math.min(pick, list.length - 1);
    tabs.replaceChildren(...list.map((t, i) => h('button', { type: 'button', 'aria-pressed': String(i === pick), onclick: () => { pick = i; keepY = null; paint(); refresh(0); } }, t.label)));
    dev.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === device)));
  }
  function size(f = frame) {
    if (!f) return;
    const w = WIDTH[device], k = Math.min(1, stage.clientWidth / w);
    Object.assign(f.style, { width: `${w}px`, height: `${stage.clientHeight / k}px`, transform: `scale(${k})`, left: `${(stage.clientWidth - w * k) / 2}px` });
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  async function refresh(delay = 700) {
    clearTimeout(timer); if (delay) { await new Promise((r) => { timer = setTimeout(r, delay); }); }
    if (dead) return;
    const my = ++turn, t = getTargets()[pick]; busy.textContent = '새로 그리는 중';
    try {
      const out = await buildPreview(data, t, { editable });
      const next = h('iframe', { title: `${t.label} 미리보기`, src: 'preview.html', class: 'is-next' });
      stage.append(next); size(next);
      await new Promise((r) => next.addEventListener('load', r, { once: true }));
      if (my !== turn || dead) return next.remove();
      next.contentWindow.render(out.url, out.html);
      for (let i = 0; i < 80 && my === turn && !dead && !(next.contentWindow?.location.href === out.url && next.contentDocument.readyState === 'complete'); i++) await wait(75);
      if (my !== turn || dead) return next.remove();
      const win = next.contentWindow; let free = false;
      ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach((e) => win.addEventListener(e, () => { free = true; }, { passive: true, capture: true }));
      const go = () => { if (free || !win.document) return; const a = t.anchor && win.document.querySelector(t.anchor); win.scrollTo({ top: keepY ?? (a ? a.getBoundingClientRect().top + win.scrollY - (t.gap ?? (device === 'pc' ? 60 : 20)) + (t.offset || 0) * win.innerHeight : 0), behavior: 'instant' }); };
      go(); await wait(350); go();
      if (my !== turn || dead) return next.remove();
      next.classList.remove('is-next'); stage.querySelectorAll('iframe').forEach((f) => { if (f !== next) f.remove(); }); frame = next; busy.textContent = ''; if (marked) mark(marked);
      win.addEventListener('scroll', () => { if (free) keepY = win.scrollY; }, { passive: true });
      setTimeout(go, 900); setTimeout(go, 2200);   // 늦게 뜨는 사진·iframe으로 높이가 바뀐 뒤 한 번 더
    } catch (e) { console.error(e); busy.textContent = '미리보기를 그리지 못했어요'; }
  }
  async function openTab() {
    const w = open('preview.html', '_blank'); if (!w) return toast('브라우저가 새 창을 막았어요. 팝업을 허용해 주세요');
    const t = getTargets()[pick]; const [out] = await Promise.all([buildPreview(data, t), new Promise((r) => { w.addEventListener('load', r, { once: true }); setTimeout(r, 1500); })]);
    w.render(out.url + (t.anchor?.[1] !== '.' && t.anchor?.[0] === '#' ? t.anchor : ''), out.html);
  }
  function mark(key) {
    marked = key; const d = frame?.contentDocument, win = frame?.contentWindow; if (!d) return;
    d.querySelectorAll('.adm-on').forEach((n) => n.classList.remove('adm-on'));
    const n = d.querySelector(`[data-adm="${key}"]`); if (!n) return; n.classList.add('adm-on');
    const r = n.getBoundingClientRect(); if (r.top < 80 || r.bottom > win.innerHeight - 40) { keepY = win.scrollY + r.top - win.innerHeight * .35; win.scrollTo({ top: keepY, behavior: 'instant' }); }
  }
  const ro = new ResizeObserver(() => size()); ro.observe(stage);
  paint(); requestAnimationFrame(() => refresh(0));
  return {
    el, refresh, paint,
    show(match) { const i = getTargets().findIndex(match); if (i >= 0 && i !== pick) { pick = i; keepY = null; paint(); refresh(0); } },
    /** 글 자리 표시 + 그 자리로 이동 */
    mark,
    destroy() { dead = true; clearTimeout(timer); ro.disconnect(); stage.replaceChildren(); },
  };
}
