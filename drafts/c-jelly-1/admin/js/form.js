// 설계도(schema.js)의 fields로 입력 화면을 만든다.
import { h, icon, iconBtn, src, toast } from './ui.js';
import { api } from './api.js';
import { validate } from './schema.js';
import { pasteBox } from './paste.js';
import { data } from './store.js';
import { splitTitle, countryOf } from './ads-sync.js';

let uid = 0;
const KB = 1024;

/** 사진을 웹용 크기·webp로 줄여 올린다 */
async function shrink(file, f) {
  if (!file.type.startsWith('image/')) throw new Error('이미지 파일만 올릴 수 있어요');
  if (file.type === 'image/svg+xml') {
    if (!f.svg) throw new Error('이 칸에는 JPG, PNG, WebP를 올려 주세요');
    if (file.size > 300 * KB) throw new Error('SVG가 너무 커요. 300KB 이하로 줄여 주세요');
    const { url } = await api.uploadImage(file); const im = new Image(); im.src = url; await im.decode().catch(() => {});
    return { url, width: im.naturalWidth || 300, height: im.naturalHeight || 100 };
  }
  if (file.size > 30 * KB * KB) throw new Error('파일이 너무 커요. 30MB 이하로 올려 주세요');
  const bmp = await createImageBitmap(file).catch(() => { throw new Error('이 이미지는 열 수 없어요. JPG나 PNG로 바꿔 주세요'); });
  const k = Math.min(1, f.max[0] / bmp.width, f.max[1] / bmp.height), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((r) => c.toBlob(r, 'image/webp', .86));
  return { ...(await api.uploadImage(blob, file.name)), width: c.width, height: c.height, from: file.size, to: blob.size };
}
export const youtubeId = (v) => (v.trim().match(/(?:v=|youtu\.be\/|shorts\/|embed\/|live\/)([\w-]{11})/) || v.trim().match(/^([\w-]{11})$/) || [])[1];

/**
 * @param fields 설계도 필드 · row 고칠 항목(직접 바뀜) · onEdit(key) 바뀔 때마다 · siblings 중복 검사용
 * @returns {{el, sync(), showErrors()}}
 */
export function form(fields, row, onEdit, { siblings = [], showAll = false } = {}) {
  const parts = [], seen = new Set();
  const errors = () => validate(fields, row, siblings);
  const edit = (key, value) => { row[key] = value; seen.add(key); onEdit(key); sync(); };
  function sync() {
    const err = errors();
    for (const p of parts) { p.wrap.hidden = !!(p.f.when && !p.f.when(row)); p.set?.(); const m = (showAll || seen.has(p.f.key)) && err[p.f.key]; if (p.err) { p.err.textContent = m || ''; p.err.hidden = !m; p.input?.setAttribute('aria-invalid', String(!!m)); } }
  }
  const el = h('div', { class: 'form' });
  for (const f of fields) {
    if (f.auto) continue;
    const id = `f${++uid}`, err = h('p', { class: 'err', id: `${id}-e`, hidden: true }), hint = f.hint && h('p', { class: 'hint', id: `${id}-h` }, f.hint);
    const label = h('label', { for: id }, f.label, f.required && h('span', { class: 'req' }, '필수'));
    const aria = { id, 'aria-describedby': [f.hint && `${id}-h`, `${id}-e`].filter(Boolean).join(' '), 'aria-required': f.required ? 'true' : undefined };
    const p = { f, err }; parts.push(p);
    const blur = () => { seen.add(f.key); sync(); };
    if (f.type === 'list') {
      p.list = listField(f, row, () => onEdit(f.key), showAll); p.wrap = p.list.el; el.append(p.wrap); continue;
    }
    if (f.type === 'bool') {
      p.input = h('input', { ...aria, type: 'checkbox', role: 'switch', onchange: (e) => edit(f.key, e.target.checked) }); p.set = () => { p.input.checked = !!row[f.key]; };
      p.wrap = h('div', { class: 'field check' }, p.input, h('div', {}, label, hint, err)); el.append(p.wrap); continue;
    }
    if (f.type === 'image') { Object.assign(p, imageField(f, row, edit, aria)); p.wrap = h('div', { class: 'field' }, label, p.box, hint, err); }
    else if (f.type === 'focus') {
      const im = h('img', { alt: '' }), val = () => parseFloat(row[f.key]) >= 0 ? parseFloat(row[f.key]) : 50;
      p.input = h('input', { ...aria, type: 'range', min: 0, max: 100, step: 5, oninput: (e) => edit(f.key, +e.target.value === 50 ? '' : `${e.target.value}% 50%`) });
      p.set = () => { p.wrap.hidden = !row.photo || !!row.wide; p.input.value = val(); const s = src(row.photo); if (s && im.src !== s) im.src = s; im.style.objectPosition = `${val()}% 50%`; };
      p.wrap = h('div', { class: 'field' }, label, h('div', { class: 'focus' }, im, p.input), hint, err);
    } else if (f.type === 'youtube') {
      const state = h('p', { class: 'hint', role: 'status' });
      const im = h('img', { alt: '', class: 'yt', hidden: true });
      const take = async (v) => {
        const vid = youtubeId(v); edit(f.key, vid || v.trim()); if (!vid) return;
        state.textContent = '영상 제목을 가져오는 중이에요';
        try {
          const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${vid}`)}`); if (!r.ok) throw 0;
          const { title } = await r.json(); if (row[f.key] !== vid) return;
          row.title = title; const s = splitTitle(title); for (const k of ['artist', 'location']) if (s[k] && fields.some((x) => x.key === k)) row[k] = s[k];
          if (s.location && fields.some((x) => x.key === 'country') && !row.country) row.country = countryOf(s.location);
          state.textContent = s.artist ? '제목에서 아티스트, 나라, 장소를 채웠어요. 맞는지 확인해 주세요' : '영상 제목을 가져왔어요'; onEdit('title'); sync();
        } catch { state.textContent = '제목을 가져오지 못했어요. 영상이 공개인지 확인하고 아래 칸을 직접 채워 주세요'; }
      };
      p.input = h('input', { ...aria, type: 'text', inputmode: 'url', placeholder: 'https://www.youtube.com/watch?v=…', onchange: (e) => take(e.target.value), onpaste: () => setTimeout(() => take(p.input.value)) });
      p.set = () => { const ok = /^[\w-]{11}$/.test(row[f.key] || ''); if (document.activeElement !== p.input) p.input.value = ok ? `https://youtu.be/${row[f.key]}` : row[f.key] || ''; im.hidden = !ok; const s = `https://i.ytimg.com/vi/${row[f.key]}/mqdefault.jpg`; if (ok && im.src !== s) im.src = s; };
      p.wrap = h('div', { class: 'field' }, label, p.input, hint, state, err, im);
    } else {
      const get = (e) => (f.type === 'number' ? (e.target.value === '' ? '' : +e.target.value) : e.target.value);
      const on = { oninput: (e) => { row[f.key] = get(e); if (f.key === 'title' && fields.some((x) => x.type === 'youtube')) { const s = splitTitle(row.title); for (const k of ['artist', 'location']) if (s[k] && !row[k]) row[k] = s[k]; } onEdit(f.key); sync(); }, onblur: blur };
      if (f.type === 'textarea') p.input = h('textarea', { ...aria, rows: 3, placeholder: f.placeholder, ...on });
      else if (f.type === 'select') p.input = h('select', { ...aria, ...on }, h('option', { value: '' }, '골라 주세요'), ...f.options.map((o) => h('option', { value: o }, o)));
      else p.input = h('input', { ...aria, type: { url: 'url', date: 'date', month: 'month', number: 'number' }[f.type] || 'text', min: f.min, placeholder: f.placeholder || (f.type === 'url' ? 'https://' : undefined), ...on });
      p.set = () => { const v = String(row[f.key] ?? ''); if (p.input.value !== v && document.activeElement !== p.input) p.input.value = v; };
      p.wrap = h('div', { class: `field${f.half ? ' half' : ''}` }, label, p.input, hint, err);
    }
    el.append(p.wrap);
  }
  sync();
  return { el, sync, showErrors() { showAll = true; parts.forEach((p) => p.list?.showErrors()); sync(); } };
}

function imageField(f, row, edit, aria) {
  const im = h('img', { alt: '' }), note = h('p', { class: 'hint', role: 'status' });
  const file = h('input', { type: 'file', tabindex: '-1', 'aria-hidden': 'true', accept: `image/jpeg,image/png,image/webp${f.svg ? ',image/svg+xml' : ''}`, class: 'sr', onchange: () => { take(file.files[0]); file.value = ''; } });
  const drop = h('button', { id: aria.id, 'aria-describedby': aria['aria-describedby'], type: 'button', class: `drop${f.contain ? ' contain' : ''}`, onclick: () => file.click() }, im, h('span', { class: 'drop-text' }, '사진을 끌어 놓거나 눌러서 고르기'));
  const del = h('button', { type: 'button', class: 'btn small', onclick: () => { edit(f.key, ''); note.textContent = ''; } }, '사진 빼기');
  const change = h('button', { type: 'button', class: 'btn small', onclick: () => file.click() }, '다른 사진으로 바꾸기');
  async function take(x) {
    if (!x) return; note.textContent = '사진을 준비하고 있어요';
    try {
      const r = await shrink(x, f); if (f.size) { row.width = r.width; row.height = r.height; }
      edit(f.key, r.url);
      const small = r.from && r.width < f.max[0] * .5 && !f.contain;
      note.textContent = `${r.width}×${r.height}${r.to ? ` · ${Math.round(r.to / KB)}KB로 줄여서 넣었어요` : ''}${small ? '. 사진이 작아서 흐려 보일 수 있어요' : ''}`;
    } catch (e) { note.textContent = ''; toast(e.message); }
  }
  drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
  drop.addEventListener('dragleave', () => drop.classList.remove('over'));
  drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); take(e.dataTransfer.files[0]); });
  return { input: drop, box: h('div', { class: 'image' }, drop, h('div', { class: 'image-side' }, change, del, note), file), set() { const s = src(row[f.key]); im.hidden = change.hidden = del.hidden = !s; drop.classList.toggle('has', !!s); if (s && im.src !== s) im.src = s; } };
}

/** 이름이 같은 수상자의 전에 쓴 사진. 그룹을 적었으면 그룹도 같아야 한다 */
export function pastPhoto(w) {
  const name = (w.name || '').trim().toLowerCase(); if (!name) return null;
  return data.awards.flatMap((a) => a.winners || []).find((x) => x !== w && x.photo && x.name.trim().toLowerCase() === name && (!w.group || !x.group || x.group.trim().toLowerCase() === w.group.trim().toLowerCase())) || null;
}
const usePhoto = (w, p) => { w.photo = p.photo; w.wide = !!p.wide; w.pos = p.pos || ''; if (!w.group && p.group) w.group = p.group; };

function listField(f, row, onEdit, showAll) {
  const items = () => (row[f.key] ??= []), box = h('div', { class: 'rows' }), count = h('span', { class: 'count' });
  let openRow = null;
  function draw() {
    count.textContent = items().length || '';
    box.replaceChildren(...items().map((it, i) => {
      const bad = Object.keys(validate(f.fields, it)).length, on = it === openRow;
      const name = h('b', {}, f.title(it)), sub = h('small', {}, f.sub(it) || ''), warn = h('span', { class: 'chip warn', hidden: !bad || on }, '빈칸 있음');
      const pic = h('span', { class: 'thumb' }), paintPic = () => { const s = src(f.thumb(it)); pic.replaceChildren(...(s ? [h('img', { src: s, alt: '', loading: 'lazy' })] : [])); }; paintPic();
      const head = h('div', { class: 'row-head' }, h('button', { type: 'button', class: 'row-open', 'aria-expanded': String(on), onclick: () => { openRow = on ? null : it; draw(); } }, pic, h('span', { class: 'row-text' }, name, sub), warn, h('span', { class: 'row-more' }, on ? '닫기' : '고치기')),
        iconBtn('up', '위로', () => swap(i, -1), { disabled: i === 0 }), iconBtn('down', '아래로', () => swap(i, 1), { disabled: i === items().length - 1 }),
        iconBtn('trash', `${f.title(it)} 삭제`, () => { items().splice(i, 1); onEdit(); draw(); toast(`${f.title(it)} 삭제했어요`, '되돌리기', () => { items().splice(i, 0, it); onEdit(); draw(); }); }));
      return h('div', { class: `row${on ? ' open' : ''}` }, head, on && (() => {
        const past = h('button', { type: 'button', class: 'reuse', hidden: true }), offer = () => { const p = f.reuse && !it.photo && pastPhoto(it); past.hidden = !p; if (p) { past.replaceChildren(h('img', { src: src(p.photo), alt: '' }), h('span', {}, h('b', {}, '전에 쓴 사진 넣기'), h('small', {}, [p.group, p.name].filter(Boolean).join(' ')))); past.onclick = () => { usePhoto(it, p); onEdit(); draw(); }; } };
        const inner = form(f.fields, it, () => { name.textContent = f.title(it); sub.textContent = f.sub(it) || ''; paintPic(); offer(); onEdit(); }, { showAll }); offer(); if (f.reuse) inner.el.children[2].after(past); return inner.el;
      })());
    }));
  }
  const swap = (i, d) => { const a = items(); a.splice(i + d, 0, a.splice(i, 1)[0]); onEdit(); draw(); };
  const add = h('button', { type: 'button', class: 'btn', onclick: () => { openRow = {}; items().push(openRow); onEdit(); draw(); box.lastElementChild.querySelector('input,select')?.focus(); } }, icon('plus'), `${f.one} 추가`);
  const bulk = f.paste && pasteBox({ cols: f.paste, fields: f.fields, one: f.one, onAdd: (rows) => { let n = 0; for (const r of rows) { const p = f.reuse && pastPhoto(r); if (p) { usePhoto(r, p); n++; } items().push(r); } openRow = null; onEdit(); draw(); toast(`${f.one} ${rows.length}명을 넣었어요${n ? `. ${n}명은 전에 쓴 사진도 넣었어요` : ''}`); } });
  draw();
  return { el: h('section', { class: 'field list' }, h('div', { class: 'list-head' }, h('h3', {}, f.label, ' ', count), bulk?.button, add), bulk?.el, box), showErrors() { showAll = true; openRow = items().find((it) => Object.keys(validate(f.fields, it)).length) || openRow; draw(); } };
}
