// 저장소. 화면은 여기 함수만 부르고, 실제로 어디에 저장하는지는 api.js가 안다.
import { api } from './api.js';
import { readSite } from './site.js';
import { RESOURCES, SETTINGS, TEXT_PAGES, settingFields, textItems, validate } from './schema.js';

const clone = (v) => structuredClone(v);
// 비교할 때는 빈 값과 자동으로 만들어지는 값을 빼고 본다(썼다가 지운 칸이 "수정"으로 남지 않게)
const core = (v, skip) => (Array.isArray(v) ? v.map((x) => core(x, skip)) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().filter((k) => !skip.has(k)).map((k) => [k, core(v[k], skip)]).filter(([, x]) => !(x === undefined || x === null || x === '' || x === false || (Array.isArray(x) && !x.length)))) : v);
export const same = (a, b, name) => { const skip = new Set(name && RESOURCES[name] ? ['uid', 'posterLarge', 'posterMid', ...RESOURCES[name].fields.filter((f) => f.auto).map((f) => f.key)] : []); return JSON.stringify(core(a, skip)) === JSON.stringify(core(b, skip)); };

export const live = {};    // 지금 사이트에 나가 있는 내용
export const data = {};    // 고치는 중인 내용
const listeners = new Set();
export const onChange = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export let saveState = 'saved';   // saved | saving | error
const emit = () => listeners.forEach((fn) => fn());

export async function load() {
  Object.assign(live, await readSite());
  // 임시 저장을 못 읽어도(저장소 막힘·깨진 값) 관리자는 열린다. 모양이 틀린 묶음은 버리고 사이트 내용에서 시작한다
  let draft = {};
  try { draft = await api.getDraft(); } catch (e) { console.error(e); saveState = 'error'; }
  const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  Object.assign(data, clone(live));
  const rowsOk = (v) => Array.isArray(v) && v.every((r) => r && typeof r === 'object' && typeof r.id === 'string');
  for (const n of Object.keys(RESOURCES)) if (rowsOk(draft[n])) data[n] = draft[n].filter((r) => !isBlank(n, r)); else if (draft[n] !== undefined) console.warn('[admin] 임시 저장이 깨져 사이트 내용으로 시작함', n);
  data.settings = { ...live.settings, ...obj(draft.settings) }; data.texts = { ...live.texts, ...obj(draft.texts) };
}

// 고친 묶음만 모아 0.4초 뒤 저장(글자마다 저장하지 않게)
const dirty = new Set(); let timer = 0, chain = Promise.resolve();
export function touch(name) {
  dirty.add(name); saveState = 'saving'; emit();
  clearTimeout(timer); timer = setTimeout(flush, 400);
}
export function flush() {
  clearTimeout(timer);
  const names = [...dirty]; dirty.clear();
  if (!names.length) return chain;
  chain = chain.then(async () => {
    try {
      for (const n of names) await api.saveDraft(n, same(data[n], live[n], n) ? undefined : clone(data[n]));
      saveState = dirty.size ? 'saving' : 'saved';
    } catch (e) { console.error(e); names.forEach((n) => dirty.add(n)); saveState = 'error'; }
    emit();
  });
  return chain;
}
addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
addEventListener('beforeunload', (e) => { if (dirty.size || saveState === 'saving') { flush(); e.preventDefault(); } });

export const list = (name) => { const r = RESOURCES[name]; return r.order ? [...data[name]].sort(r.order) : data[name]; };
export const find = (name, id) => data[name].find((r) => r.uid === id || r.id === id);
export function create(name) {
  const r = RESOURCES[name], row = { id: r.idFrom ? '' : `${name}-${Date.now().toString(36)}` };
  if (r.idFrom) row.uid = `new-${Date.now().toString(36)}`;   // 유튜브 주소가 들어오면 그 값이 id. 그 전까지 쓰는 임시 이름
  for (const f of r.fields) if (f.type === 'list') row[f.key] = []; else if (f.type === 'bool') row[f.key] = false; else if (f.type === 'number' && !f.auto) row[f.key] = 0;
  if (name === 'grandPick') row.color = ['#ffb5c9', '#bbb4f6', '#ffd594', '#97dace', '#b0d4fb', '#f7b8a5'][data[name].length % 6];
  if (r.addTop) data[name].unshift(row); else data[name].push(row);
  touch(name); return row;
}
/** 있는 항목을 바탕으로 새로 만든다 */
export function duplicate(name, row) {
  const copy = clone(RESOURCES[name].copy(row)); copy.id = `${name}-${Date.now().toString(36)}`; delete copy.uid;
  data[name].splice(data[name].indexOf(row) + 1, 0, copy); touch(name); return copy;
}
/** 여러 개 한꺼번에 넣기. 되돌리는 함수를 돌려준다 */
export function addMany(name, rows, dropExamples) {
  const before = data[name], r = RESOURCES[name];
  data[name] = [...(dropExamples ? before.filter((x) => !r.example(x)) : before), ...rows.map((x, i) => ({ id: `${name}-${Date.now().toString(36)}-${i}`, ...x }))]; touch(name);
  return () => { data[name] = before; touch(name); };
}
/** 다른 사람이 보낸 변경 파일을 불러온다. 아는 묶음과 칸만 받는다 */
export function importDraft(file) {
  const text = (o, keys) => Object.fromEntries(keys.filter((k) => typeof o?.[k] === typeof live.settings[k] || typeof o?.[k] === 'string').map((k) => [k, o[k]]));
  if (!file || typeof file !== 'object' || Array.isArray(file)) throw new Error('관리자에서 받은 파일이 아니에요');
  const next = {};
  for (const [n, r] of Object.entries(RESOURCES)) if (Array.isArray(file[n])) {
    const keys = new Set(['id', 'posterLarge', 'posterMid', ...r.fields.map((f) => f.key)]);
    next[n] = file[n].filter((x) => x && typeof x === 'object' && typeof x.id === 'string').map((x) => Object.fromEntries(Object.entries(x).filter(([k]) => keys.has(k))));
  }
  if (file.settings) next.settings = { ...live.settings, ...text(file.settings, Object.keys(live.settings)) };
  if (file.texts) next.texts = { ...live.texts, ...Object.fromEntries(Object.entries(file.texts).filter(([k, v]) => k in live.texts && typeof v === 'string')) };
  const names = Object.keys(next); if (!names.length) throw new Error('관리자에서 받은 파일이 아니에요');
  const before = Object.fromEntries(names.map((n) => [n, data[n]]));
  Object.assign(data, next); names.forEach(touch);
  return () => { Object.assign(data, before); names.forEach(touch); };
}
export function remove(name, row) { data[name].splice(data[name].indexOf(row), 1); touch(name); }
export function restoreAt(name, row, i) { data[name].splice(i, 0, row); touch(name); }
/** 지웠던 항목을 원래 이웃 옆으로: 앞에 있던 항목 바로 뒤, 없으면 뒤에 있던 항목 바로 앞 */
function restoreLive(name, i) {
  const at = (id) => data[name].findIndex((r) => r.id === id), ids = live[name].map((r) => r.id);
  for (let k = i - 1; k >= 0; k--) if (at(ids[k]) >= 0) return restoreAt(name, clone(live[name][i]), at(ids[k]) + 1);
  for (let k = i + 1; k < ids.length; k++) if (at(ids[k]) >= 0) return restoreAt(name, clone(live[name][i]), at(ids[k]));
  restoreAt(name, clone(live[name][i]), data[name].length);
}
/** 추가만 누르고 아무것도 적지 않은 항목인지 */
export const isBlank = (name, row) => RESOURCES[name].fields.every((f) => f.auto || !row[f.key] || (Array.isArray(row[f.key]) && !row[f.key].length));
export function move(name, row, to) {
  const a = data[name], from = a.indexOf(row); to = Math.max(0, Math.min(a.length - 1, to));
  if (from === to) return; a.splice(to, 0, a.splice(from, 1)[0]); touch(name);
}
export const errorsOf = (name, row) => validate(RESOURCES[name].fields, row, data[name]);

/** 바뀐 것 목록: { name, kind:'추가'|'수정'|'삭제'|'순서', label, undo(), href, errors } */
export function changes() {
  const out = [];
  for (const [name, r] of Object.entries(RESOURCES)) {
    if (same(data[name], live[name], name)) continue;
    const before = new Map(live[name].map((x) => [x.id, x])), after = new Set();
    for (const row of data[name]) {
      const was = row.id && !after.has(row.id) && before.get(row.id); after.add(row.id);
      if (was && same(was, row, name)) continue;
      out.push({ name, area: r.label, kind: was ? '수정' : '추가', label: r.title(row) || `새 ${r.one}`, href: `#/${name}/${encodeURIComponent(row.uid || row.id)}`, fields: was && r.fields.filter((f) => !f.auto && !same(was[f.key], row[f.key])).map((f) => f.label), errors: Object.keys(errorsOf(name, row)).length,
        undo: () => { const i = data[name].indexOf(row); if (was) data[name][i] = clone(was); else data[name].splice(i, 1); touch(name); } });
    }
    live[name].forEach((was, i) => { if (!after.has(was.id)) out.push({ name, area: r.label, kind: '삭제', label: r.title(was), errors: 0, undo: () => restoreLive(name, i) }); });
    const ids = (a, set) => a.map((x) => x.id).filter((id) => set.has(id)).join();
    if (r.sort === 'manual' && ids(data[name], before) !== ids(live[name], after)) out.push({ name, area: r.label, kind: '순서', label: '순서를 바꿨어요', href: `#/${name}`, errors: 0,
      undo: () => { const at = new Map(live[name].map((x, i) => [x.id, i])); const fresh = data[name].filter((x) => !at.has(x.id)), rest = data[name].filter((x) => at.has(x.id)).sort((a, b) => at.get(a.id) - at.get(b.id)); data[name] = r.addTop ? [...fresh, ...rest] : [...rest, ...fresh]; touch(name); } });
  }
  const bad = validate(settingFields(), data.settings);
  for (const f of settingFields()) if (!same(data.settings[f.key], live.settings[f.key])) out.push({ name: 'settings', area: SETTINGS.label, kind: '수정', label: f.label, was: live.settings[f.key], now: data.settings[f.key], href: '#/settings', errors: bad[f.key] ? 1 : 0, undo: () => { data.settings[f.key] = live.settings[f.key]; touch('settings'); } });
  for (const p of TEXT_PAGES) for (const t of textItems(p)) if (data.texts[t.key] !== live.texts[t.key]) out.push({ name: 'texts', area: `${p.label} 글`, kind: '수정', label: `${t.section.title} · ${t.label}`, was: live.texts[t.key], now: data.texts[t.key], href: `#/texts/${p.id}`, errors: 0, undo: () => { data.texts[t.key] = live.texts[t.key]; touch('texts'); } });
  return out;
}

/** 채워야 할 것: [{ name, row, message }] */
export function todos() {
  return Object.entries(RESOURCES).flatMap(([name, r]) => data[name].flatMap((row) => r.checks(row).filter(Boolean).map((message) => ({ name, row, message }))));
}
