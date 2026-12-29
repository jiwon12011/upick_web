// 메뉴 정보와 '자주 쓰는 메뉴'(별표), '최근 고친 항목'. 사람마다 다른 값이라 이 브라우저에만 둔다.
import { RESOURCES, SETTINGS, TEXT_PAGES, textItems, settingFields } from './schema.js';
import { data, live } from './store.js';

const ICONS = { awards: 'trophy', ads: 'play', thanks: 'heart', collabs: 'link', grandPick: 'badge', history: 'clock', press: 'news', partners: 'building' };
export const MENU = [
  ...Object.entries(RESOURCES).map(([id, r]) => ({ id, href: `#/${id}`, label: r.label, icon: ICONS[id], group: r.group, res: id })),
  { id: 'texts', href: '#/texts/main', label: '사이트 글', icon: 'text', group: '사이트', hint: '화면을 눌러서 바로 수정' },
  { id: 'settings', href: '#/settings', label: SETTINGS.label, icon: 'info', group: '사이트', hint: '지표, 다운로드 주소, 채널, 회사 정보' },
];
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const PIN = 'upick-admin:pins', RECENT = 'upick-admin:recent';

let pins = read(PIN, ['ads', 'awards', 'texts']); if (!Array.isArray(pins)) pins = ['ads', 'awards', 'texts'];
export const pinned = () => pins.map((id) => MENU.find((m) => m.id === id)).filter(Boolean);
export const isPinned = (id) => pins.includes(id);
export function togglePin(id) { pins = isPinned(id) ? pins.filter((x) => x !== id) : [...pins, id]; write(PIN, pins); }

/** 목록 보기 방식: grid(사진) | rows(목록). 메뉴마다 기억한다 */
const VIEW = 'upick-admin:view';
export const viewOf = (id) => read(VIEW, {})?.[id] || 'grid';
export const setView = (id, v) => write(VIEW, { ...read(VIEW, {}), [id]: v });

/** 고친 곳 기록. 이름은 볼 때 다시 읽으므로 주소와 묶음만 남긴다 */
const recents = () => { const v = read(RECENT, []); return Array.isArray(v) ? v.filter((r) => typeof r?.href === 'string') : []; };
export function remember(href) { const list = recents().filter((r) => r.href !== href); write(RECENT, [{ href, at: Date.now() }, ...list].slice(0, 12)); }
export function recent() {
  return recents().map(({ href, at }) => {
    const [a, b] = href.slice(2).split('/').map(decodeURIComponent);
    if (a === 'texts') { const p = TEXT_PAGES.find((x) => x.id === b); return p && { href, at, area: '사이트 글', label: p.label }; }
    if (a === 'settings') return { href, at, area: '사이트', label: SETTINGS.label };
    const r = RESOURCES[a], row = r && data[a].find((x) => x.id === b || x.uid === b);
    return row && { href, at, area: r.label, label: r.title(row) || `새 ${r.one}` };
  }).filter(Boolean).slice(0, 5);
}
export function ago(t) { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : m < 1440 ? `${Math.floor(m / 60)}시간 전` : `${Math.floor(m / 1440)}일 전`; }

/** 메뉴·항목·글·기본 정보를 한 번에 찾는다 */
export function searchAll(q) {
  q = q.trim().toLowerCase(); if (!q) return [];
  const hit = (...s) => s.some((x) => String(x || '').toLowerCase().includes(q)), out = [];
  for (const m of MENU) if (hit(m.label)) out.push({ href: m.href, area: '메뉴', label: m.label });
  for (const [k, r] of Object.entries(RESOURCES)) {
    let n = 0;
    for (const x of data[k]) if (hit(r.title(x), r.sub(x), x.title, x.nameKo, ...(x.winners || []).map((w) => `${w.group || ''} ${w.name || ''}`))) { out.push({ href: `#/${k}/${encodeURIComponent(x.uid || x.id)}`, area: r.label, label: r.title(x) || `새 ${r.one}`, sub: r.sub(x) }); if (++n === 5) break; }
  }
  for (const p of TEXT_PAGES) for (const t of textItems(p)) if (live.texts[t.key] !== undefined && hit(data.texts[t.key], t.label)) out.push({ href: `#/texts/${p.id}/${t.key}`, area: `${p.label} 글`, label: data.texts[t.key].replace(/\n/g, ' '), sub: `${t.section.title} · ${t.label}` });
  for (const f of settingFields()) if (hit(f.label, data.settings[f.key])) out.push({ href: '#/settings', area: SETTINGS.label, label: f.label, sub: String(data.settings[f.key] ?? '') });
  return out.slice(0, 20);
}
