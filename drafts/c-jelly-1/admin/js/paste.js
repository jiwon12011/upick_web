// 엑셀·구글 시트에서 복사한 여러 줄을 한꺼번에 넣는다. 어떤 칸을 받는지는 schema.js의 paste가 정한다.
import { h, icon } from './ui.js';
import { validate } from './schema.js';

const pad = (n) => String(n).padStart(2, '0');
/** '2022.3' '2022년 3월 5일' '22/3/5' → '2022-03' 또는 '2022-03-05' */
export function readDate(s, type) {
  const m = s.trim().match(/^(\d{2}|\d{4})\s*[-./년]\s*(\d{1,2})(?:\s*[-./월]\s*(\d{1,2}))?\s*[일월.]?\s*$/);
  if (!m || +m[2] < 1 || +m[2] > 12) return s.trim();
  const ym = `${m[1].length === 2 ? `20${m[1]}` : m[1]}-${pad(m[2])}`;
  return type === 'month' ? ym : m[3] ? `${ym}-${pad(m[3])}` : s.trim();
}
/** @returns {{rows: object[], bad: {line:number, text:string, why:string}[]}} */
export function parseRows(text, cols, fields) {
  const rows = [], bad = [], defs = cols.map((k) => fields.find((f) => f.key === k));
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const cells = line.split(line.includes('\t') ? '\t' : /\s*\|\s*/).map((c) => c.trim().replace(/^"(.*)"$/, '$1'));
    if (!rows.length && !bad.length && cells[0] === defs[0].label) return;   // 제목 줄은 건너뛴다
    const row = {}; defs.forEach((f, k) => { const v = cells[k] || ''; row[f.key] = f.type === 'date' || f.type === 'month' ? readDate(v, f.type) : v; if (f.type === 'date' && v && !/^\d{4}-\d{2}-\d{2}$/.test(row[f.key])) row[f.key] = ''; if (f.type === 'month' && !/^\d{4}-\d{2}$/.test(row[f.key])) row[f.key] = ''; });
    const err = validate(defs, row), key = Object.keys(err)[0];
    if (key) bad.push({ line: i + 1, text: line.replace(/\t/g, ' '), why: `${fields.find((f) => f.key === key).label} 칸을 확인해 주세요` }); else rows.push(row);
  });
  return { rows, bad };
}

/** 붙여넣기 상자. onAdd(rows, dropExamples) · examples = 지울 수 있는 예시 개수 */
export function pasteBox({ cols, fields, one, onAdd, examples = 0 }) {
  const defs = cols.map((k) => fields.find((f) => f.key === k)), id = `paste-${cols.join('-')}`;
  const ta = h('textarea', { id, rows: 5, 'aria-describedby': `${id}-h`, spellcheck: 'false', oninput: draw }), out = h('div', { role: 'status' }), drop = h('input', { type: 'checkbox', id: `${id}-x`, checked: true });
  const go = h('button', { type: 'button', class: 'btn primary', disabled: true, onclick: () => { const { rows, bad } = parseRows(ta.value, cols, fields); onAdd(rows, examples > 0 && drop.checked); ta.value = bad.map((b) => b.text).join('\n'); el.hidden = true; } }, '넣기');
  function draw() {
    const { rows, bad } = parseRows(ta.value, cols, fields); go.disabled = !rows.length; go.textContent = rows.length ? `${rows.length}개 넣기` : '넣기';
    out.replaceChildren(rows.length ? h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, ...defs.map((f) => h('th', { scope: 'col' }, f.label)))), h('tbody', {}, ...rows.slice(0, 5).map((r) => h('tr', {}, ...cols.map((k) => h('td', {}, r[k]))))))) : '', rows.length > 5 ? h('p', { class: 'hint' }, `외 ${rows.length - 5}개`) : '', ...bad.slice(0, 5).map((b) => h('p', { class: 'err' }, `${b.line}번째 줄은 넣지 않아요. ${b.why}`)));
  }
  const el = h('section', { class: 'card paste', hidden: true }, h('label', { for: id }, `${one} 한꺼번에 넣기`), h('p', { class: 'hint', id: `${id}-h` }, `엑셀에서 ${defs.map((f) => f.label + (f.required ? '' : '(없어도 됨)')).join(', ')} 순서로 된 칸을 복사해 붙여넣어 주세요.`), ta, out,
    examples > 0 && h('label', { class: 'pick' }, drop, `예시 ${examples}개는 지우고 넣기`), h('div', { class: 'actions' }, go, h('button', { type: 'button', class: 'btn', onclick: () => { el.hidden = true; } }, '닫기')));
  return { el, button: h('button', { type: 'button', class: 'btn', onclick: () => { el.hidden = !el.hidden; if (!el.hidden) ta.focus(); } }, icon('table'), '엑셀에서 붙여넣기') };
}
