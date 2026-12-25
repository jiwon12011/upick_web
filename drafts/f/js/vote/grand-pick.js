// 그랜드픽 — C 좌우 분할(확정, _audit/GRANDPICK-COMPACT.md · 디테일 _audit/DETAIL-GP-C.md).
//   왼쪽 머리(공용 .ab-eyebrow/.ab-h2/.ab-lead) · 오른쪽 한 줄 목록. 행 = 사진 · 이름+그룹 · 뱃지 goal개 · n/goal. ≤767은 머리 위 · 목록 아래
// 문구·수치는 데이터 그대로(순위 번호·'달성' 칩 없음). 완성(done)은 CSS가 금빛으로 구분하고 낭독 문장에만 '목표 달성'.
// 모션: 머리가 공용 등장(js/reveal.js)으로 .is-in 되는 순간 + 120ms에 목록이 1회 등장 — 좌우가 한 트리거로 이어진다.
//   WAAPI fill:'backwards' = from만 — 안 돌면(동작 줄이기·IO 없음) 처음부터 끝 상태.
// 스타일 css/grand-pick.css
import { EASE } from '../ease.js';
import { node, mark } from './marks.js';
import { rollText } from '../micro.js';
import { revealStagger } from '../reveal.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const LIST_LAG = 120;   // 머리 등장 → 목록 시작(ms)

// ── 머리 등장 = 다른 섹션 머리와 같은 공용 마크업·모션(reveal.js upgradeHead와 같은 모양: h2 줄 마스크 + 나머지 .ab-rv) ──
// reveal.js는 #grand-pick 머리를 건너뛰므로 여기서 같은 마크업으로 바꿔 끼우고 revealStagger로 넘긴다(.is-in 순간을 목록이 받는다)
const head = document.querySelector('#grand-pick .ab-head');
let headIn = false;
let pending = null;   // 머리보다 데이터가 먼저 오면 그린 목록을 여기 두고 머리 등장을 기다린다
if (head) {
  const h2 = head.querySelector(':scope > .ab-h2');
  if (h2 && !h2.querySelector('.ab-line')) {
    const line = node('span', 'ab-line');
    const inner = node('span', 'ab-line__in ab-rv');
    inner.append(...h2.childNodes);
    line.append(inner);
    h2.append(line);
  }
  [...head.children].forEach((c) => { if (c !== h2) c.classList.add('ab-rv'); });
  head.setAttribute('data-ab-stagger', '');
  head.classList.add('rv-head');
  head.__rvOnIn = () => {
    headIn = true;
    if (pending && !motion.matches) { const l = pending; pending = null; setTimeout(() => l.isConnected && reveal(l), LIST_LAG); }
  };
  revealStagger([head]);
}

/**
 * @param {HTMLElement} box  #grand-list
 * @param {{goal:number, artists:{artist:object, badges:number}[]}} data
 * @param {(cls:string, url?:string, color?:string, label?:string) => HTMLElement} media  page.js의 사진 상자
 */
export function mountGrandPick(box, { goal, artists }, media) {
  const list = build(goal, artists, media);
  box.replaceChildren(list);
  if (motion.matches || !head) return;
  if (headIn) reveal(list);   // 머리가 이미 떴다(데이터가 늦게 옴) → 바로
  else { pending = list; list.classList.add('is-await'); }   // 머리 등장 전엔 목록·갱신일을 숨겨 둔다(보였다 사라지는 깜빡임 방지)
}

// ── 마크업 ──
function build(goal, artists, media) {
  const list = node('ul', 'grand-list');
  for (const { artist, badges } of artists) {
    const row = node('li', 'grand-row');
    row.dataset.state = badges >= goal ? 'done' : badges > 0 ? 'going' : 'none';
    const face = media('vote-face', artist.image, artist.color, artist.name.slice(-1));
    row.append(face, nameOf(artist), pipsOf(goal, badges), countOf(goal, badges));
    list.append(row);
  }
  return list;
}
function nameOf(artist) {
  const name = node('span', 'grand-name');
  const strong = node('strong');
  strong.append(node('span', 'grand-name__t', artist.name));   // 마스크 상승용 안쪽 줄(말줄임도 여기서)
  name.append(strong, node('span', 'grand-group', artist.group || ''));
  return name;
}
/** 육각 왕관 미니 뱃지 goal개 — 기존 스프라이트 #vm-badge / #vm-badge-off */
function pipsOf(goal, badges) {
  const pips = node('span', 'grand-pips');
  pips.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < goal; i++) pips.append(mark(i < badges ? 'badge' : 'badge-off', i < badges ? 'is-on' : ''));
  return pips;
}
function countOf(goal, badges) {
  const count = node('span', 'grand-count');
  count.append(node('span', 'sr-only', `뱃지 ${goal}개 중 ${badges}개${badges >= goal ? ', 목표 달성' : ''}`));
  const figure = node('span', 'grand-figure');
  figure.setAttribute('aria-hidden', 'true');
  figure.append(node('b', null, badges), node('span', 'grand-goal', '/' + goal));
  count.append(figure);
  return count;
}

// ── 등장 모션(1회): 위 잉크 선 draw → 행 아래 선이 왼→오(행당 60ms) · 이름 마스크 상승 · 사진 → 뱃지 70ms 간격 채움 → 숫자 롤
//    → 마지막 행 숫자 롤과 함께 갱신일 fade(왼쪽 아래에서 끝나 시선이 다음 섹션으로) ──
const play = (el, frames, opts) => el?.animate(frames, { fill: 'backwards', easing: EASE.out, ...opts });
const SNAP = 'cubic-bezier(.3, 1.4, .5, 1)';
const DRAW = [{ transform: 'scaleX(0)' }, { transform: 'none' }];

/** 숫자 0 → n 롤(js/micro.js rollText). 시작 전까지 0을 보여 둔다 — 롤을 못 돌리는 경우(화면 밖·?micro=0)엔 rollText가 n으로 바로 바꾼다 */
function rollFrom0(row, at) {
  const b = row.querySelector('.grand-figure b');
  const n = b?.textContent;
  if (!b || !n || n === '0') return;
  b.textContent = '0';
  setTimeout(() => rollText(b, n, { from: '0' }), at);
}
/** 켜진 뱃지가 왼→오로 하나씩 꽂힘(살짝 오버슈트). 끝나는 시각을 돌려준다 */
function popBadges(row, at, step) {
  const on = [...row.querySelectorAll('.grand-pips .is-on')];
  on.forEach((badge, k) => play(badge, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: at + k * step, easing: SNAP }));
  return at + Math.max(0, on.length - 1) * step + 240;
}

function reveal(list) {
  const rows = [...list.children];
  list.classList.remove('is-await');
  list.classList.add('is-revealing');   // 이름 마스크(overflow clip)는 연출 동안만
  play(list, DRAW, { pseudoElement: '::before', duration: 560 });
  let end = 0;
  let lastRoll = 0;
  rows.forEach((row, i) => {
    const d = 120 + i * 60;
    play(row, DRAW, { pseudoElement: '::after', duration: 560, delay: d });
    play(row.querySelector('.grand-name__t'), [{ transform: 'translateY(115%)' }, { transform: 'none' }], { duration: 640, delay: d + 40, easing: EASE.flow });
    play(row.querySelector('.grand-group'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: d + 240 });
    play(row.querySelector('.vote-face'), [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: d + 40 });
    if (row.dataset.state === 'done') play(row, [{ opacity: 0 }, { opacity: 1 }], { pseudoElement: '::before', duration: 420, delay: d + 200 });
    const last = popBadges(row, d + 280, 70);
    rollFrom0(row, d + 280);
    lastRoll = d + 280;
    end = Math.max(end, last, d + 680);
  });
  const asof = list.parentElement?.nextElementSibling;
  if (asof?.classList.contains('vote-asof')) play(asof, [{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: lastRoll });
  setTimeout(() => list.classList.remove('is-revealing'), end + 60);
}
