import { RESOURCES, SETTINGS, TEXT_PAGES, textItems, validate, settingFields } from './schema.js';
import * as store from './store.js';
import { api, isLocal, youtubeKey } from './api.js';
import { syncAds } from './ads-sync.js';
import { h, icon, iconBtn, src, toast, download, preview } from './ui.js';
import { form } from './form.js';
import { devView } from './dev.js';
import { pasteBox } from './paste.js';
import { MENU, pinned, isPinned, togglePin, remember, recent, ago, searchAll, viewOf, setView } from './menu.js';

const $ = (id) => document.getElementById(id);
const view = $('view'), { data, live } = store;
let pv = null, current = '', cleanup = [];
const page = (title, desc, ...kids) => view.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'head' }, h('div', {}, title && h('h1', {}, title), desc && h('p', { class: 'desc' }, desc))), ...kids));
/** 자주 쓰는 메뉴에 넣고 빼는 별 버튼 */
const star = (id) => { const b = h('button', { type: 'button', class: 'star', onclick: () => { togglePin(id); paint(); drawNav(); toast(isPinned(id) ? '자주 쓰는 메뉴에 넣었어요' : '자주 쓰는 메뉴에서 뺐어요'); } }, icon('star'), h('span')); const paint = () => { b.setAttribute('aria-pressed', String(isPinned(id))); b.lastChild.textContent = isPinned(id) ? '자주 쓰는 메뉴' : '자주 쓰는 메뉴에 넣기'; }; paint(); return b; };

/* ── 틀 ── */
function drawNav() {
  const n = new Map(); for (const c of store.changes()) { const k = c.name; n.set(k, (n.get(k) || 0) + 1); }
  const item = (m) => h('li', {}, h('a', { href: m.href, 'data-id': m.id }, icon(m.icon), h('span', {}, m.label), n.get(m.id) && h('span', { class: 'num', title: '바꾼 내용' }, String(n.get(m.id)))));
  const group = (title, items, cls = '') => items.length ? h('div', { class: `nav-group ${cls}` }, title && h('p', {}, title), h('ul', {}, ...items.map(item))) : '';
  const rest = MENU.filter((m) => !isPinned(m.id));
  $('nav').replaceChildren(group('', [{ id: 'home', href: '#/', label: '홈', icon: 'home' }]), group('자주 쓰는 메뉴', pinned(), 'pins'), ...['콘텐츠', '회사 소개', '사이트'].map((g) => group(g, rest.filter((m) => m.group === g))), group('개발', [{ id: 'dev', href: '#/dev', label: '개발팀 전달', icon: 'code' }]));
  const id = current.slice(2).split('/')[0] || 'home'; $('nav').querySelector(`[data-id="${id}"]`)?.setAttribute('aria-current', 'page');
}
/* 전체 검색 */
{
  const box = $('find'), input = box.querySelector('input'), out = box.querySelector('ul'); let on = -1;
  const close = () => { out.hidden = true; on = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const pick = (i) => { const li = [...out.querySelectorAll('[role=option]')]; if (!li.length) return; on = (i + li.length) % li.length; li.forEach((x, k) => x.setAttribute('aria-selected', String(k === on))); li[on].scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', li[on].id); };
  const draw = () => { const r = searchAll(input.value); if (!input.value.trim()) return close(); out.hidden = false; on = -1; input.setAttribute('aria-expanded', 'true'); out.replaceChildren(...(r.length ? r.map((x, i) => h('li', { role: 'option', id: `find-${i}`, 'aria-selected': 'false' }, h('a', { href: x.href, tabindex: '-1', onclick: () => { input.value = ''; close(); } }, h('span', { class: 'chip' }, x.area), h('span', { class: 'find-text' }, h('b', {}, x.label), x.sub && h('small', {}, x.sub))))) : [h('li', { class: 'none' }, '찾는 내용이 없어요')])); };
  input.oninput = draw; input.onfocus = draw;
  input.onkeydown = (e) => { if (e.isComposing) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); pick(on + (e.key === 'ArrowDown' ? 1 : on < 0 ? 0 : -1)); } else if (e.key === 'Enter') { out.querySelectorAll('[role=option] a')[Math.max(on, 0)]?.click(); } else if (e.key === 'Escape') { input.value = ''; close(); } };
  addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) close(); }); box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget)) close(); });
  addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.focus(); } });
}
$('menu').append(icon('menu'));
const drawer = (on) => { document.body.classList.toggle('nav-open', on); $('scrim').hidden = !on; document.querySelector('.body').inert = on;   // 열린 동안 뒤 화면으로 Tab이 새지 않게
  $('menu').setAttribute('aria-expanded', String(on)); if (on) $('nav').querySelector('a').focus(); };
matchMedia('(min-width:768px)').addEventListener('change', (e) => { if (e.matches) drawer(false); });   // 서랍이 열린 채 화면이 넓어지면 닫는다(admin.css 767px)
$('menu').onclick = () => drawer(!document.body.classList.contains('nav-open')); $('scrim').onclick = () => drawer(false);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('nav-open')) { drawer(false); $('menu').focus(); } });

function status() {
  const n = store.changes().length, s = store.saveState;
  $('save').textContent = s === 'saving' ? '저장하고 있어요' : s === 'error' ? '저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요' : n ? '임시 저장됨' : '';
  $('save').classList.toggle('bad', s === 'error');
  $('review').replaceChildren('변경 내용', n ? h('span', { class: 'num' }, String(n)) : ''); $('review').classList.toggle('primary', n > 0); drawNav();
}
let statusTimer = 0; store.onChange(() => { clearTimeout(statusTimer); statusTimer = setTimeout(status, 120); });

/* ── 홈 ── */
function home() {
  const t = store.todos(), groups = new Map();
  for (const x of t) { const k = `${x.name}|${x.message.replace(/\s?\d+명$/, '')}`; (groups.get(k) || groups.set(k, []).get(k)).push(x); }
  const need = new Map(); for (const x of t) need.set(x.name, (need.get(x.name) || 0) + 1);
  const card = (m) => { const r = m.res && RESOURCES[m.res];
    const pics = r ? store.list(m.res).slice(0, 4).map((x) => src(r.thumb?.(x))).filter(Boolean) : [];
    return h('li', {}, h('a', { href: m.href }, pics.length > 2 && h('span', { class: 'strip', 'aria-hidden': 'true' }, ...pics.map((s) => h('img', { src: s, alt: '', loading: 'lazy' }))), icon(m.icon), h('b', {}, m.label), h('span', {}, r ? `${data[m.res].length}개 등록` : m.hint), need.get(m.id) && h('span', { class: 'chip warn' }, `채울 것 ${need.get(m.id)}`)), r && h('button', { type: 'button', class: 'btn small', onclick: () => { if (m.id === 'ads') { location.hash = '#/ads'; setTimeout(() => view.querySelector('.tools .primary')?.click()); } else add(m.res); } }, icon(m.id === 'ads' ? 'refresh' : 'plus'), m.id === 'ads' ? '새 영상 가져오기' : `${r.one} 추가`)); };
  const last = recent(), n = store.changes().length;
  page('무엇을 바꿀까요?', null,
    h('section', { class: `now${n ? ' on' : ''}`, 'aria-label': '지금 상태' }, h('span', { class: 'now-ico' }, icon(n ? 'edit' : 'check')), h('div', {}, h('h2', {}, n ? `아직 사이트에 나가지 않은 변경이 ${n}건 있어요` : '지금 사이트와 똑같아요'), h('p', {}, !isLocal ? '고친 내용은 임시 저장되고, 반영하기를 눌러야 사이트에 나가요.' : n ? '이 브라우저에만 저장돼 있어요. 파일로 받아 개발팀에 전달해야 사이트에 나가요.' : '마음 편히 고쳐 보세요. 고친 내용은 이 브라우저에만 저장되고 사이트는 바로 바뀌지 않아요.')), n ? h('a', { class: 'btn', href: '#/review' }, '변경 내용 보기') : ''),
    h('section', { 'aria-label': '자주 쓰는 메뉴' }, h('h2', { class: 'home-h' }, icon('star'), '자주 쓰는 메뉴'), pinned().length ? h('ul', { class: 'quick' }, ...pinned().map(card)) : '', h('p', { class: 'hint pin-hint' }, '각 메뉴 위쪽의 별을 누르면 여기에 넣거나 뺄 수 있어요.')),
    h('div', { class: 'home-cols' }, h('section', { class: 'card' }, h('h2', {}, '채워야 할 내용'), groups.size ? h('ul', { class: 'todo' }, ...[...groups.values()].map((g) => {
      const { name, row, message } = g[0], one = g.length === 1;
      return h('li', {}, h('a', { href: one ? `#/${name}/${encodeURIComponent(row.uid || row.id)}` : `#/${name}`, onclick: () => { if (!one) (memory[name] ??= { q: '', f: '', p: 0 }).need = true; } }, h('span', { class: 'chip' }, RESOURCES[name].label), h('b', {}, one ? RESOURCES[name].title(row) : `${g.length}건`), h('span', {}, message), icon('right')));
    })) : h('p', { class: 'empty' }, '모두 채워져 있어요.')),
    h('section', { class: 'card' }, h('h2', {}, '최근 고친 항목'), last.length ? h('ul', { class: 'todo' }, ...last.map((x) => h('li', {}, h('a', { href: x.href }, h('span', { class: 'chip' }, x.area), h('b', {}, x.label), h('span', {}, ago(x.at)))))) : h('p', { class: 'empty' }, '고친 항목이 여기에 쌓여요.'))));
}
const add = (name) => { const row = store.create(name); location.hash = `#/${name}/${encodeURIComponent(row.uid || row.id)}`; };

/* ── 목록 ── */
const memory = {};   // 목록으로 돌아왔을 때 검색·쪽 유지
let came = null;     // 방금 고친 항목. 목록으로 돌아오면 그 자리를 보여 준다
/** "[ 투표 이름 ] 아티스트" 제목은 아티스트를 앞세우고 투표 이름은 아래 작은 글로 내린다 */
const named = (t) => { const x = (t || '').match(/^\[\s*(.+?)\s*\]\s*(.+)$/); return x ? [x[2], x[1]] : [t, '']; };
function listView(name) {
  const r = RESOURCES[name], m = (memory[name] ??= { q: '', f: '', p: 0 }), PER = 40, body = h('div'), manual = r.sort === 'manual';
  const text = r.search || ((x) => `${r.title(x)} ${r.sub(x)}`);
  const needs = (x) => r.checks(x).some(Boolean) || Object.keys(store.errorsOf(name, x)).length > 0;
  function draw() {
    const all = store.list(name), left = all.filter(needs), grid = r.grid && viewOf(name) === 'grid'; if (!left.length) m.need = false;
    needBtn.hidden = !left.length; needBtn.setAttribute('aria-pressed', String(!!m.need)); needBtn.lastChild.textContent = left.length;
    modes.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === (grid ? 'grid' : 'rows'))));
    const q = m.q.trim().toLowerCase(), rows = (m.need ? left : all).filter((x) => (!q || text(x).toLowerCase().includes(q)) && (!m.f || x[r.filter.key] === m.f));
    const pages = Math.max(1, Math.ceil(rows.length / PER)); m.p = Math.min(m.p, pages - 1);
    const sortable = manual && !q && !m.f && !m.need, liveIds = new Map(live[name].map((x) => [x.id, x]));
    let drag = null;
    const items = rows.slice(m.p * PER, (m.p + 1) * PER).map((x) => {
      const i = all.indexOf(x), err = Object.keys(store.errorsOf(name, x)).length, warn = r.checks(x).filter(Boolean), was = liveIds.get(x.id), pic = src(r.thumb?.(x)), b = r.badge?.(x), [name1, tag] = named(r.title(x));
      const li = h('li', { class: 'item' }, sortable && h('span', { class: 'grip', title: '끌어서 순서 바꾸기' }, icon('drag')),
        h('a', { href: `#/${name}/${encodeURIComponent(x.uid || x.id)}` }, r.thumb && h('span', { class: `thumb${r.contain ? ' contain' : ''}`, style: r.color ? `background:${r.color(x)}` : undefined }, pic && h('img', { src: pic, alt: '', loading: 'lazy' })), h('span', { class: 'item-text' }, h('b', {}, name1 || `새 ${r.one}`), h('small', {}, (r.sub(x) || '').replace(/월 (?=\d)/g, '월\u00a0')), tag && h('small', { class: 'tag' }, tag)),
          h('span', { class: 'chips' }, b && h('span', { class: 'chip' }, b), warn[0] ? h('span', { class: 'chip warn', title: warn[0] }, warn[0].startsWith('예시') ? '예시' : warn[0]) : err > 0 && h('span', { class: 'chip warn' }, '빈칸 있음'), !was ? h('span', { class: 'chip new' }, '새로 추가') : !store.same(was, x, name) && h('span', { class: 'chip new' }, '수정함'))),
        h('span', { class: 'tail' }, sortable && h('span', { class: 'moves' }, iconBtn('top', '맨 앞으로', () => mv(x, 0), { disabled: !i }), iconBtn(grid ? 'left' : 'up', '앞으로', () => mv(x, i - 1), { disabled: !i }), iconBtn(grid ? 'right' : 'down', '뒤로', () => mv(x, i + 1), { disabled: i === all.length - 1 })),
        iconBtn('trash', `${r.title(x) || r.one} 삭제`, () => { const at = data[name].indexOf(x); store.remove(name, x); draw(); focusAt(Math.min(items.indexOf(li), body.querySelectorAll('.item').length - 1), '삭제'); toast(`${r.title(x) || r.one} 삭제했어요`, '되돌리기', () => { store.restoreAt(name, x, at); if (current === `#/${name}`) draw(); }); })));
      if (sortable) {
        li.querySelector('.grip').addEventListener('pointerdown', () => { li.draggable = true; }); li.addEventListener('dragstart', (e) => { drag = x; e.dataTransfer.effectAllowed = 'move'; li.classList.add('dragging'); });
        li.addEventListener('dragend', () => { li.draggable = false; li.classList.remove('dragging'); }); li.addEventListener('dragover', (e) => { if (drag) { e.preventDefault(); li.classList.add('over'); } }); li.addEventListener('dragleave', () => li.classList.remove('over')); li.addEventListener('drop', (e) => { e.preventDefault(); if (drag) mv(drag, i); });
      }
      return li;
    });
    body.replaceChildren(rows.length ? h('ul', { class: `items${grid ? ` grid ${r.grid}` : ''}` }, ...items) : h('p', { class: 'empty card' }, m.q || m.f ? '찾는 내용이 없어요.' : `아직 등록된 ${r.label} 항목이 없어요.`),
      pages > 1 ? h('nav', { class: 'pager', 'aria-label': '쪽' }, h('button', { type: 'button', class: 'btn', disabled: !m.p, onclick: () => { m.p--; draw(); scrollTo(0, 0); } }, '이전'), h('span', {}, `${m.p + 1} / ${pages}`), h('button', { type: 'button', class: 'btn', disabled: m.p >= pages - 1, onclick: () => { m.p++; draw(); scrollTo(0, 0); } }, '다음')) : '');
    count.textContent = `${rows.length}개`;
  }
  // 다시 그려도 키보드 자리를 잃지 않게 같은 버튼으로 돌아간다
  const focusAt = (i, label) => { const btn = [...(body.querySelectorAll('.item')[i]?.querySelectorAll('.tail .btn') || [])]; (btn.find((b) => !b.disabled && b.getAttribute('aria-label').endsWith(label)) || btn.find((b) => !b.disabled))?.focus({ preventScroll: true }); };
  const mv = (x, to) => { const label = document.activeElement?.closest('.tail') && document.activeElement.getAttribute('aria-label'); store.move(name, x, to); if (label) m.p = Math.floor(data[name].indexOf(x) / PER); draw(); if (label) { const i = data[name].indexOf(x) - m.p * PER; focusAt(i, label); body.querySelectorAll('.item')[i]?.scrollIntoView({ block: 'nearest' }); } };
  const count = h('span', { class: 'count', role: 'status' });
  const needBtn = h('button', { type: 'button', class: 'btn need', onclick: () => { m.need = !m.need; m.p = 0; draw(); } }, '채울 것만 보기', h('span', { class: 'num' }));
  const modes = h('div', { class: 'seg modes', role: 'group', 'aria-label': '보기 방식' }, ...[['grid', '사진으로 보기'], ['rows', '목록으로 보기']].map(([v, t]) => h('button', { type: 'button', 'data-v': v, 'aria-label': t, title: t, onclick: () => { setView(name, v); draw(); } }, icon(v))));
  const sync = name === 'ads' && syncPanel(draw);
  const bulk = r.paste && pasteBox({ cols: r.paste, fields: r.fields, one: r.one, examples: data[name].filter(r.example).length, onAdd: (rows, drop) => { const undo = store.addMany(name, rows, drop); route(true); toast(`${rows.length}개를 넣었어요`, '되돌리기', () => { undo(); if (current === `#/${name}`) route(true); }); } });
  page(r.label, r.help,
    h('div', { class: 'tools' }, data[name].length > 8 && h('input', { type: 'search', placeholder: '검색', 'aria-label': `${r.label} 검색`, value: m.q, oninput: (e) => { m.q = e.target.value; m.p = 0; draw(); } }),
      r.filter && h('select', { 'aria-label': r.filter.label, onchange: (e) => { m.f = e.target.value; m.p = 0; draw(); } }, h('option', { value: '' }, `${r.filter.label} 전체`), ...[...new Set(data[name].map((x) => x[r.filter.key]))].filter(Boolean).map((o) => h('option', { value: o, selected: o === m.f }, o))),
      count, needBtn, r.grid && modes, name === 'ads' && sync.button, bulk?.button, h('button', { type: 'button', class: `btn${name === 'ads' ? '' : ' primary'}`, onclick: () => add(name) }, icon('plus'), name === 'ads' ? '직접 추가' : `${r.one} 추가`)), name === 'ads' && sync.panel, bulk?.el, body,
    h('p', { class: 'foot' }, `나오는 곳: ${r.where}`), r.note && h('p', { class: 'foot' }, r.note));
  view.querySelector('.head').append(star(name));
  const seen = came && !m.q && !m.f && !m.need ? store.list(name).indexOf(came) : -1; came = null; if (seen >= 0) m.p = Math.floor(seen / PER);
  draw();
  if (seen >= 0) requestAnimationFrame(() => { const li = body.querySelectorAll('.item')[seen - m.p * PER]; if (!li) return; li.classList.add('just'); li.scrollIntoView({ block: 'nearest' }); li.querySelector('a').focus({ preventScroll: true }); });
}

/** 광고 영상 "새 영상 가져오기" 버튼과 결과 자리 */
function syncPanel(redraw) {
  const panel = h('section', { class: 'card sync', role: 'status', hidden: true }), show = (...kids) => { panel.hidden = false; panel.replaceChildren(...kids); };
  const button = h('button', { type: 'button', class: 'btn primary', onclick: run }, icon('refresh'), '새 영상 가져오기');
  const askKey = (msg) => {
    const input = h('input', { id: 'yt-key', type: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'AIza로 시작하는 글자' });
    show(h('h2', {}, '유튜브 연결 키가 필요해요'), msg ? h('p', { class: 'err' }, msg) : '', h('p', {}, '처음 한 번만 넣으면 돼요. 이 브라우저에만 저장되고 파일이나 깃허브에는 들어가지 않아요.'),
      h('form', { class: 'key', onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) { youtubeKey.set(input.value.trim()); run(); } } }, h('label', { for: 'yt-key', class: 'sr' }, '유튜브 연결 키'), input, h('button', { class: 'btn primary' }, '저장하고 가져오기')),
      h('details', {}, h('summary', {}, '키 만드는 방법'), h('ol', {}, h('li', {}, 'console.cloud.google.com 에서 프로젝트를 만들어요.'), h('li', {}, 'YouTube Data API v3 를 찾아 사용 설정을 눌러요.'), h('li', {}, '사용자 인증 정보에서 API 키를 만들어요.'), h('li', {}, `키 제한에서 웹사이트에 ${location.origin}/* 를, API에 YouTube Data API v3 만 골라요.`))));
    input.focus();
  };
  async function run() {
    if (isLocal && !youtubeKey.get()) return askKey();
    button.disabled = true; show(h('p', {}, '유픽 유튜브 채널을 확인하고 있어요'));
    try {
      const { added, skipped } = await syncAds(); redraw();
      show(h('h2', {}, added.length ? `새 광고 영상 ${added.length}개를 넣었어요` : '새 광고 영상이 없어요. 최신이에요'),
        added.length ? h('p', {}, '제목에서 읽은 아티스트, 나라, 장소가 맞는지 한 번만 확인해 주세요.') : '',
        added.length ? h('ul', { class: 'synced' }, ...added.map((a) => h('li', {}, h('a', { href: `#/ads/${a.id}` }, a.artist), ` ${a.country} · ${a.location}`))) : '',
        skipped.length ? h('details', {}, h('summary', {}, `광고 형식이 아니라서 넣지 않은 영상 ${skipped.length}개`), h('ul', { class: 'synced' }, ...skipped.map((v) => h('li', {}, h('a', { href: `https://youtu.be/${v.id}`, target: '_blank', rel: 'noopener' }, v.title)))), h('p', { class: 'hint' }, '이 중에 광고가 있으면 "직접 추가"로 넣어 주세요.')) : '');
    } catch (e) {
      console.error(e);
      if (e.code === 'key') { youtubeKey.set(''); askKey('유튜브가 이 키를 받지 않았어요. 키와 웹사이트 제한을 확인해 주세요.'); }
      else show(h('p', { class: 'err' }, e.code === 'quota' ? '오늘 유튜브에서 받아올 수 있는 양을 다 썼어요. 내일 다시 눌러 주세요.' : '유튜브에 연결하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'));
    } finally { button.disabled = false; }
  }
  return { button, panel };
}

/* ── 입력 + 미리보기 ── */
const split = (left, targets, opt) => { pv = preview(targets, opt); view.replaceChildren(h('div', { class: 'split' }, h('div', { class: 'pane' }, left), pv.el)); };
const back = (href, t) => h('a', { class: 'back', href }, icon('back'), t);
function editView(name, id) {
  const r = RESOURCES[name], row = store.find(name, id);
  if (!row) { location.replace(`#/${name}`); return; }
  came = row;
  const isNew = !live[name].some((x) => x.id === row.id), title = h('h1', {}, r.title(row) || `새 ${r.one}`);
  const f = form(r.fields, row, (key) => { r.changed?.(row, key); r.derive?.(row); title.textContent = r.title(row) || `새 ${r.one}`; store.touch(name); remember(`#/${name}/${encodeURIComponent(row.uid || row.id)}`); pv.refresh(); }, { siblings: data[name], showAll: !isNew });
  const all = store.list(name), at = all.indexOf(row), href = (x) => `#/${name}/${encodeURIComponent(x.uid || x.id)}`, to = (i, ic, t) => all[i] && h('a', { class: 'btn icon', href: href(all[i]), 'aria-label': t, title: `${t}: ${r.title(all[i])}` }, icon(ic));
  split(h('div', {}, h('div', { class: 'crumb' }, back(`#/${name}`, r.label), !isNew && h('span', { class: 'step' }, to(at - 1, 'left', '이전'), h('span', {}, `${at + 1} / ${all.length}`), to(at + 1, 'right', '다음'))), h('div', { class: 'head' }, title, r.copy && !isNew && h('button', { type: 'button', class: 'btn', onclick: () => { const c = store.duplicate(name, row); location.hash = href(c); toast('복사해서 새로 만들었어요. 이름과 날짜를 바꿔 주세요'); } }, icon('copy'), '복사'), h('button', { type: 'button', class: 'btn danger', onclick: () => { const i = data[name].indexOf(row); store.remove(name, row); location.hash = `#/${name}`; toast(`${r.title(row) || r.one} 삭제했어요`, '되돌리기', () => { store.restoreAt(name, row, i); route(true); }); } }, icon('trash'), '삭제')), f.el,
    h('div', { class: 'done' }, h('button', { type: 'button', class: 'btn primary', onclick: () => { if (Object.keys(store.errorsOf(name, row)).length) { f.showErrors(); view.querySelector('[aria-invalid=true]')?.focus(); toast('빈칸이 남아 있어요. 임시 저장은 되어 있어요'); } else location.hash = `#/${name}`; } }, '완료'), isNew && h('button', { type: 'button', class: 'btn', onclick: () => { if (Object.keys(store.errorsOf(name, row)).length) { f.showErrors(); view.querySelector('[aria-invalid=true]')?.focus(); toast('빈칸을 먼저 채워 주세요'); } else add(name); } }, '저장하고 하나 더'), h('span', { class: 'hint' }, '바로 임시 저장돼요'))), () => r.previews(row));
  if (isNew) { view.querySelector('.form input')?.focus(); cleanup.push(() => { if (data[name].includes(row) && store.isBlank(name, row)) store.remove(name, row); }); }
}
function settingsView() {
  const secs = SETTINGS.sections, forms = [];
  split(h('div', {}, h('h1', {}, SETTINGS.label), h('p', { class: 'desc' }, `나오는 곳: ${SETTINGS.where}`), star('settings'), ...secs.map((s) => {
    const f = form(s.fields, data.settings, () => { store.touch('settings'); remember('#/settings'); if (!Object.keys(validate(settingFields(), data.settings)).length) pv.refresh(); }, { showAll: true }); forms.push(f);
    return h('section', { class: 'group', onfocusin: () => pv.show((t) => t.label === s.title) }, h('h2', {}, s.title), s.note && h('p', { class: 'hint' }, s.note), f.el);
  })), () => secs.map((s) => ({ label: s.title, ...s.anchor })));
}
function textsView(id, key) {
  const p = TEXT_PAGES.find((x) => x.id === id) || TEXT_PAGES[0], inputs = new Map();
  const grow = (el) => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px`; };
  split(h('div', {}, h('h1', {}, '사이트 글'), h('p', { class: 'desc' }, '미리보기에서 고칠 글을 누르면 입력칸으로 이동해요.'), star('texts'), h('nav', { class: 'seg pages', 'aria-label': '페이지' }, ...TEXT_PAGES.map((x) => h('a', { href: `#/texts/${x.id}`, 'aria-current': x === p ? 'page' : undefined }, x.label))), ...p.sections.map((s) => h('section', { class: 'group' }, h('h2', {}, s.title), h('div', { class: 'form' }, ...s.items.filter(([k]) => live.texts[k] !== undefined).map(([k, label]) => {
    const was = live.texts[k], multi = was.includes('\n');
    const undo = h('button', { type: 'button', class: 'link', onclick: () => { ta.value = was; ta.dispatchEvent(new Event('input')); ta.focus(); } }, '원래대로');
    const ta = h('textarea', { id: k, rows: 1, 'aria-describedby': multi ? `${k}-h` : undefined, onfocus: () => pv.mark(k), onkeydown: (e) => { if (e.key === 'Enter' && !multi && !e.isComposing) e.preventDefault(); },
      oninput: () => { const v = multi ? ta.value : ta.value.replace(/\n/g, ' '); if (v !== ta.value) ta.value = v; data.texts[k] = v; undo.hidden = v === was; grow(ta); store.touch('texts'); remember(`#/texts/${p.id}`); pv.mark(k); pv.refresh(500); } });
    ta.value = data.texts[k]; undo.hidden = data.texts[k] === was; inputs.set(k, ta);
    return h('div', { class: 'field' }, h('div', { class: 'label-row' }, h('label', { for: k }, label), undo), ta, multi && h('p', { class: 'hint', id: `${k}-h` }, 'Enter로 줄을 나눌 수 있어요'));
  })))), p.locked && h('p', { class: 'foot' }, p.locked)), () => [{ label: p.label, page: p.page, anchor: undefined }], { editable: true });
  inputs.forEach(grow);
  if (inputs.has(key)) { inputs.get(key).focus(); inputs.get(key).scrollIntoView({ block: 'center' }); pv.mark(key); }
  const on = (e) => { if (e.origin === location.origin && e.data?.admText) inputs.get(e.data.admText)?.focus(); };
  addEventListener('message', on); cleanup.push(() => removeEventListener('message', on));
}

/* ── 변경 내용 ── */
function reviewView() {
  const list = store.changes(), bad = list.filter((c) => c.errors).length;
  const cut = (s) => { s = String(s ?? ''); return s.length > 80 ? `${s.slice(0, 80)}…` : s || '(빈칸)'; };
  const file = h('input', { type: 'file', accept: '.json,application/json', class: 'sr', tabindex: '-1', 'aria-hidden': 'true', onchange: async () => { try { const undo = store.importDraft(JSON.parse(await file.files[0].text())); reviewView(); toast('파일 내용을 불러왔어요', '되돌리기', () => { undo(); if (current === '#/review') reviewView(); }); } catch (e) { toast(e instanceof SyntaxError ? '관리자에서 받은 파일이 아니에요' : e.message); } } });
  page('변경 내용', list.length ? '아직 사이트에는 나가지 않은 내용이에요.' : null,
    list.length ? h('ul', { class: 'changes' }, ...list.map((c) => h('li', {}, h('span', { class: `chip${c.kind === '삭제' ? ' warn' : ' new'}` }, c.kind), h('div', {}, h('small', {}, c.area), c.href ? h('a', { href: c.href }, c.label) : h('b', {}, c.label), c.fields?.length ? h('span', { class: 'sub' }, `바꾼 칸: ${c.fields.join(', ')}`) : '', c.now !== undefined && h('span', { class: 'sub diff' }, h('del', {}, cut(c.was)), ' → ', h('ins', {}, cut(c.now))), c.errors ? h('span', { class: 'err' }, '빈칸이나 잘못된 값이 있어요') : ''),
      h('button', { type: 'button', class: 'btn small', onclick: () => { c.undo(); reviewView(); } }, '되돌리기')))) : h('p', { class: 'empty card' }, '바꾼 내용이 없어요.'),
    list.length ? h('section', { class: 'card publish' }, h('h2', {}, '사이트에 반영하기'),
      isLocal ? h('p', {}, '아직 서버가 연결되지 않아 이 버튼으로 바로 반영할 수는 없어요. 지금은 변경 내용을 파일로 받아 개발팀에 전달해 주세요. 내용은 이 브라우저에만 저장돼 있어요.') : '',
      bad ? h('p', { class: 'err' }, `먼저 ${bad}건을 고쳐 주세요.`) : '',
      h('div', { class: 'actions' }, h('button', { type: 'button', class: 'btn primary', disabled: bad > 0, onclick: async () => { await store.flush(); const d = await api.getDraft(); Object.values(d).forEach((v) => Array.isArray(v) && v.forEach((x) => delete x.uid)); download(`upick-변경내용-${new Date().toLocaleDateString('sv')}.json`, d); } }, '변경 내용 파일로 받기'), h('button', { type: 'button', class: 'btn', disabled: true }, isLocal ? '사이트에 반영 (서버 연결 후)' : '사이트에 반영'))) : '',
    h('section', { class: 'card' }, h('h2', {}, '다른 사람이 고친 내용 불러오기'), h('p', {}, '동료가 보낸 변경 내용 파일을 열어 이어서 고칠 수 있어요. 같은 메뉴에서 고친 내용은 파일 내용으로 바뀌어요.'), h('div', { class: 'actions', style: 'margin-top:12px' }, h('button', { type: 'button', class: 'btn', onclick: () => file.click() }, '파일 고르기'), file)));
}

/* ── 이동 ── */
function route(force) {
  const hash = location.hash || '#/'; if (hash === current && !force) return;
  current = hash; pv?.destroy(); pv = null; cleanup.splice(0).forEach((f) => f());
  const [a = '', b, c] = hash.slice(2).split('/').map(decodeURIComponent);
  if (!a) home(); else if (a === 'settings') settingsView(); else if (a === 'texts') textsView(b, c); else if (a === 'review') reviewView(); else if (a === 'dev') page('개발팀 전달', '이 화면의 내용은 관리자 입력 항목에서 자동으로 만들어져서 늘 최신이에요.', devView()); else if (RESOURCES[a]) b ? editView(a, b) : listView(a); else return location.replace('#/');
  document.title = `${view.querySelector('h1')?.textContent || ''} · UPICK 관리자`; drawer(false); scrollTo(0, 0); status();
}
addEventListener('hashchange', () => { route(); if (!view.contains(document.activeElement)) view.focus({ preventScroll: true }); });

try { await store.load(); route(); } catch (e) { console.error(e); view.replaceChildren(h('div', { class: 'page' }, h('h1', {}, '내용을 불러오지 못했어요'), h('p', {}, '인터넷 연결을 확인하고 새로고침해 주세요. 파일을 직접 연 경우에는 서버 주소로 열어야 해요.'))); }
