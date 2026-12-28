// 사이트 ↔ 관리자 다리. 지금 사이트에 있는 내용을 읽고(readSite), 고친 내용을 실제 페이지에 입혀 미리보기를 만든다(buildPreview).
// 사이트 파일은 고치지 않는다: HTML은 받아서 바꿔 쓰고, 데이터 모듈은 import map으로 고친 값에 연결한다.
import { TEXT_PAGES, textItems } from './schema.js';
import { externalAwards } from '../../js/showcase/award-data.js';
import { collaborations } from '../../js/showcase/data.js';
import { thanksVideos } from '../../js/showcase/thanks-videos.js';
import { youtubeAds } from '../../js/showcase/youtube-ads.js';
import { grandPick } from '../../js/vote/sample.js';
import { APP_VOTE_URL } from '../../js/vote/data.js';

export const ROOT = new URL('../../', import.meta.url).href;   // …/c-jelly-1/
const pages = new Map();
const html = (page) => {
  if (!pages.has(page)) pages.set(page, fetch(ROOT + page).then((r) => { if (!r.ok) throw new Error(`${page} ${r.status}`); return r.text(); }));
  return pages.get(page);
};
const parse = (s) => new DOMParser().parseFromString(s, 'text/html');

/* ── 글 읽기·쓰기 ──
   꾸밈용 껍데기(span 하나)를 따라 들어가 실제 글이 있는 요소를 찾는다. 줄바꿈(<br>)만 섞였으면 통째로, 다른 요소가 섞였으면 첫 글 조각만 다룬다. */
const own = (el) => [...el.childNodes].filter((n) => n.nodeType === 3 && n.data.trim());
function target(el) {
  while (el && !own(el).length && el.children.length === 1) el = el.firstElementChild;
  return el;
}
const onlyBr = (el) => [...el.children].every((c) => c.tagName === 'BR');
const clean = (s) => s.replace(/[\u2060]/g, '').replace(/\s+/g, ' ').trim();
export function readText(root, sel) {
  const el = target(root.querySelector(sel));
  if (!el) return null;
  if (!onlyBr(el)) return own(el)[0] ? clean(own(el)[0].data) : null;
  return [...el.childNodes].map((n) => (n.nodeName === 'BR' ? '\n' : n.nodeType === 3 ? n.data.replace(/\s+/g, ' ') : '')).join('').split('\n').map(clean).join('\n');
}
export function writeText(root, sel, value) {
  const el = target(root.querySelector(sel));
  if (!el) return false;
  const v = value.replace(/\/ (?=\S)/g, '/\u00a0');   // "PICK / 1PICK"의 빗금이 줄 끝에 홀로 남지 않게
  if (onlyBr(el)) el.replaceChildren(...v.split('\n').flatMap((line, i) => (i ? [el.ownerDocument.createElement('br'), line] : [line])));
  else {
    const n = own(el)[0];
    if (!n) return false;
    n.data = n.data.match(/^\s*/)[0] + v.replace(/\n/g, ' ') + n.data.match(/\s*$/)[0];
  }
  if (el.dataset.text !== undefined) el.dataset.text = v;
  return true;
}

/* ── 지금 사이트 내용 ── */
const SNS = { x: 'x.com', instagram: 'instagram.com', youtube: 'youtube.com', tiktok: 'tiktok.com', naverBlog: 'blog.naver.com', weibo: 'weibo.com', xiaohongshu: 'rednote.com' };
const snsLink = (doc, host) => [...doc.querySelectorAll('.upf2-sns a')].find((a) => new URL(a.href).hostname.replace(/^www\./, '') === host);
const biz = (doc, name) => [...doc.querySelectorAll('.upf2-biz dt')].find((dt) => dt.textContent.trim() === name)?.nextElementSibling;
const href = (el) => el?.getAttribute('href') || '';
const rows = (list, make) => [...list].map(make);

export async function readSite() {
  const docs = Object.fromEntries(await Promise.all(TEXT_PAGES.map(async (p) => [p.page, parse(await html(p.page))])));
  const about = docs['about.html'], main = docs['index.html'];
  const texts = {};
  for (const p of TEXT_PAGES) for (const t of textItems(p)) {
    const v = readText(docs[p.page], t.sel);
    if (v === null) console.warn('[admin] 글 자리를 찾지 못함', p.page, t.key, t.sel);
    else texts[t.key] = v;
  }
  const news = (li, i, featured) => {
    const a = li.querySelector('a'), time = li.querySelector('time');
    return { id: `press-${featured ? 'f' : 'l'}${i + 1}`, title: clean(a.textContent), outlet: clean(li.querySelector(featured ? '.ab-news__meta span' : '.ab-press__outlet').textContent), date: time.dateTime, url: href(a) === '#' ? '' : href(a), featured, thumb: li.querySelector('.ab-news__thumb img')?.getAttribute('src') || '' };
  };
  const c = (v) => structuredClone(v);
  return {
    awards: c(externalAwards),
    ads: youtubeAds.map(({ id, title, artist, country, location }) => ({ id, title, artist, country, location })),
    thanks: thanksVideos.map(({ id, title, artist }) => ({ id, title, artist })),
    collabs: c(collaborations),
    grandPick: grandPick.artists.map(({ artist: a, badges }) => ({ id: a.id, name: a.name, group: a.group || '', badges, image: a.image || '', color: a.color })),
    history: rows(about.querySelectorAll('.ab-tl__item'), (li, i) => ({ id: `history-${i + 1}`, date: li.querySelector('time').getAttribute('datetime'), text: clean(li.querySelector('.ab-tl__text').textContent) })),
    press: [...rows(about.querySelectorAll('.ab-news > li'), (li, i) => news(li, i, true)), ...rows(about.querySelectorAll('.ab-press__list > li'), (li, i) => news(li, i, false))],
    partners: rows(about.querySelector('.ab-mq__set').children, (li) => { const im = li.querySelector('img'); return { id: im.getAttribute('src').split('/').pop().replace(/\.\w+$/, ''), name: im.alt, logo: im.getAttribute('src'), width: +im.getAttribute('width'), height: +im.getAttribute('height'), boxed: li.dataset.shape === 'boxed' }; }),
    settings: {
      members: +main.querySelector('.c-stat__sub .c-stat__val').dataset.countTo,
      countries: +statCard(main, '유저 국가').querySelector('.c-stat__val').dataset.countTo,
      grandPickYear: grandPick.year, appVoteUrl: APP_VOTE_URL,
      playUrl: href(main.querySelector('.c-get__stores a[href*="play.google"]')), appStoreUrl: href(main.querySelector('.c-get__stores a[href*="apps.apple"]')),
      ...Object.fromEntries(Object.entries(SNS).map(([k, h]) => [k, href(snsLink(about, h))])),
      address: clean(biz(about, '주소').textContent), bizNo: clean(biz(about, '사업자등록번호').textContent), mailOrderNo: clean(biz(about, '통신판매업신고').textContent), email: clean(about.querySelector('.upf2-mail').textContent),
    },
    texts,
  };
}
const statCard = (doc, label) => [...doc.querySelectorAll('.c-stat__label')].find((l) => l.textContent.trim() === label)?.parentElement;

/* ── 미리보기 ── */
const setVal = (el, n) => { if (!el) return; el.dataset.countTo = n; el.dataset.final = n.toLocaleString('en-US'); el.querySelector('[data-count-val]').textContent = el.dataset.final; };
function applySettings(doc, s) {
  const sub = doc.querySelector('.c-stat__sub .c-stat__val');
  if (sub) {
    const card = sub.closest('.c-stat__sub').parentElement;
    setVal(sub, s.members); setVal(card.querySelector('.c-stat__row .c-stat__val'), Math.floor(s.members / 1e6));
    card.querySelector('.c-stat__sr').textContent = `누적 가입자 ${s.members.toLocaleString('en-US')}명`;
    const c = statCard(doc, '유저 국가');
    setVal(c.querySelector('.c-stat__val'), s.countries); c.querySelector('.c-stat__sr').textContent = `유저 국가 ${s.countries}개국`;
  }
  doc.querySelectorAll('a[href*="play.google.com/store"]').forEach((a) => a.setAttribute('href', s.playUrl));
  doc.querySelectorAll('a[href*="apps.apple.com"]').forEach((a) => a.setAttribute('href', s.appStoreUrl));
  if (doc.querySelector('.upf2-sns')) for (const [k, host] of Object.entries(SNS)) { const a = snsLink(doc, host); if (s[k]) a?.setAttribute('href', s[k]); else a?.closest('li').remove(); }
  const put = (name, v) => { const d = biz(doc, name); if (d) d.textContent = v; };
  put('주소', s.address); put('사업자등록번호', s.bizNo); put('통신판매업신고', s.mailOrderNo);
  const mail = doc.querySelector('.upf2-mail');
  if (mail) { mail.textContent = s.email; mail.setAttribute('href', `mailto:${s.email}`); }
}
const fill = (list, items, make) => { const tpl = list.firstElementChild.cloneNode(true); list.replaceChildren(...items.map((it) => make(tpl.cloneNode(true), it))); };
const safe = (u) => (/^https?:\/\//.test(u || '') ? u : '#');
function applyAbout(doc, d) {
  // 연혁: 연도별로 묶어 오래된 해 → 최근 해
  const years = doc.querySelector('.ab-tl__years'), old = years.firstElementChild, now = years.querySelector('.ab-tl__now');
  const items = d.history.filter((h) => h.date && h.text).sort((a, b) => a.date.localeCompare(b.date));
  const keys = [...new Set(items.map((h) => h.date.slice(0, 4)))];
  const blocks = keys.map((y, i) => {
    const li = old.cloneNode(true); li.id = `ab-y${y}`;
    li.querySelector('.ab-tl__yh span').textContent = y;
    if (i === keys.length - 1) { li.classList.add('ab-tl__year--now'); li.querySelector('.ab-tl__yh').append(' ', now.cloneNode(true)); }
    fill(li.querySelector('.ab-tl__list'), items.filter((h) => h.date.startsWith(y)), (row, h) => {
      const t = row.querySelector('time'); t.setAttribute('datetime', h.date); t.textContent = `${+h.date.slice(5)}월`; row.querySelector('.ab-tl__text').textContent = h.text; return row;
    });
    return li;
  });
  years.replaceChildren(...blocks);
  // 언론보도
  const press = [...d.press].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const news = (li, n, outlet) => {
    const a = li.querySelector('a'), t = li.querySelector('time');
    a.textContent = n.title || ''; a.setAttribute('href', safe(n.url)); t.setAttribute('datetime', n.date || ''); t.textContent = (n.date || '').replaceAll('-', '.'); li.querySelector(outlet).textContent = n.outlet || '';
    return li;
  };
  fill(doc.querySelector('.ab-news'), press.filter((n) => n.featured), (li, n) => {
    if (n.thumb) { const im = doc.createElement('img'); im.src = media(n.thumb); im.alt = ''; im.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block'; li.querySelector('.ab-news__thumb').replaceChildren(im); }
    return news(li, n, '.ab-news__meta span');
  });
  fill(doc.querySelector('.ab-press__list'), press.filter((n) => !n.featured), (li, n) => news(li, n, '.ab-press__outlet'));
  // 파트너: 3줄 × 같은 한 벌 2번(줄마다 시작 순서만 다르다)
  const list = d.partners.filter((p) => p.logo);
  doc.querySelectorAll('.ab-mq__row').forEach((row, r) => row.querySelectorAll('.ab-mq__set').forEach((set) => {
    const k = list.length ? (r * 7) % list.length : 0, quiet = set.getAttribute('aria-hidden') === 'true';
    set.replaceChildren(...[...list.slice(k), ...list.slice(0, k)].map((p) => {
      const li = doc.createElement('li'), im = doc.createElement('img'); li.className = 'ab-logo'; if (p.boxed) li.dataset.shape = 'boxed';
      im.src = media(p.logo); im.alt = quiet ? '' : p.name || ''; im.width = p.width || 300; im.height = p.height || 100; im.style.setProperty('--a', +((p.width || 300) / (p.height || 100)).toFixed(2)); li.append(im); return li;
    }));
  }));
}

// 올린 사진(data:)은 srcset에서 깨지므로 미리보기에선 blob 주소로 바꾼다
const blobs = new Map();
export function media(src) {
  if (!src?.startsWith('data:')) return src || '';
  if (!blobs.has(src)) {
    const [head, body] = [src.slice(5, src.indexOf(',')), src.slice(src.indexOf(',') + 1)];
    const bytes = Uint8Array.from(atob(body), (ch) => ch.charCodeAt(0));
    blobs.set(src, URL.createObjectURL(new Blob([bytes], { type: head.split(';')[0] })));
  }
  return blobs.get(src);
}
const withMedia = (v) => (Array.isArray(v) ? v.map(withMedia) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withMedia(x)])) : typeof v === 'string' ? media(v) : v);

let urls = [];
function modules(d) {
  urls.forEach((u) => setTimeout(() => URL.revokeObjectURL(u), 30000)); urls = [];
  const mod = (code) => { const u = URL.createObjectURL(new Blob([code], { type: 'text/javascript' })); urls.push(u); return u; };
  const js = (v) => JSON.stringify(withMedia(v));
  const keep = (file) => `export * from ${JSON.stringify(`${ROOT}${file}?orig`)};\n`;   // 나머지 export는 원본 그대로(같은 이름은 아래 선언이 이긴다)
  const ready = (list, ...need) => list.filter((r) => need.every((k) => r[k]));   // 아직 덜 채운 새 항목이 화면을 깨지 않게
  const yt = (v) => ({ ...v, poster: `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg`, watch: `https://www.youtube.com/watch?v=${v.id}` });
  return Object.fromEntries(Object.entries({
    'js/showcase/award-data.js': `export const externalAwards = ${js(ready(d.awards, 'id').map((a) => ({ ...a, winners: ready(a.winners || [], 'name', 'category'), news: ready(a.news || [], 'title', 'url'), name: a.name || '새 시상식', year: a.year || '', period: a.period || '', sortDate: a.sortDate || '9999' })))};`,
    'js/showcase/youtube-ads.js': `export const youtubeAds = ${js(ready(d.ads, 'id', 'artist', 'country').map(yt))};`,
    'js/showcase/thanks-videos.js': `export const thanksVideos = ${js(ready(d.thanks, 'id', 'artist').map(yt))};`,
    'js/showcase/data.js': `${keep('js/showcase/data.js')}export const collaborations = ${js(ready(d.collabs, 'title'))};`,
    'js/vote/sample.js': `${keep('js/vote/sample.js')}export const grandPick = ${js({ year: d.settings.grandPickYear, updatedAt: new Date().toISOString(), artists: ready(d.grandPick, 'name').map(({ badges, ...a }) => ({ badges: badges || 0, artist: { ...a, group: a.group || null, image: a.image || null } })) })};`,
    'js/vote/data.js': `${keep('js/vote/data.js')}export const APP_VOTE_URL = ${JSON.stringify(d.settings.appVoteUrl || '#')};`,
  }).map(([file, code]) => [ROOT + file, mod(code)]));
}

// 미리보기 안에서: 링크는 눌러도 나가지 않고, 글을 누르면 관리자 입력칸으로 간다
const INSIDE = `addEventListener('click',function(e){var a=e.target.closest('a[href]');if(a&&a.getAttribute('href')[0]!=='#'){e.preventDefault();e.stopImmediatePropagation()}var t=e.target.closest('[data-adm]');if(t&&parent!==window){e.preventDefault();e.stopImmediatePropagation();parent.postMessage({admText:t.dataset.adm},location.origin)}},true);`;

/** 고친 내용(data)을 입힌 페이지 HTML. @returns {{url:string, html:string}} */
export async function buildPreview(data, { page, query = '' }, { editable = false } = {}) {
  const doc = parse(await html(page));
  const def = TEXT_PAGES.find((p) => p.page === page);
  if (def) for (const t of textItems(def)) {
    if (data.texts[t.key] !== undefined && data.texts[t.key] !== readText(doc, t.sel)) writeText(doc, t.sel, data.texts[t.key]);
    if (editable) target(doc.querySelector(t.sel))?.setAttribute('data-adm', t.key);
  }
  applySettings(doc, data.settings);
  if (page === 'about.html') applyAbout(doc, data);
  const map = doc.createElement('script'); map.type = 'importmap'; map.textContent = JSON.stringify({ imports: modules(data) }).replaceAll('<', '\\u003c');
  const inside = doc.createElement('script'); inside.textContent = INSIDE;
  const style = doc.createElement('style'); style.textContent = '[data-adm]{cursor:text}[data-adm]:hover,[data-adm].adm-on{outline:2px dashed #C2185B;outline-offset:4px;border-radius:4px}';
  doc.head.prepend(map, inside); if (editable) doc.head.append(style);
  const q = page === 'index.html' ? '?intro=0' : query;
  return { url: ROOT + page + q, html: '<!doctype html>' + doc.documentElement.outerHTML };
}
