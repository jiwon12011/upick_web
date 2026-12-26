// 그랜드픽 — 메달형(확정 12/25, _audit/GP-REDESIGN.md '확정' 절). "아티스트별 지금 가진 뱃지 개수".
//   행 = 원형 사진(없으면 색 원 + 이니셜) · 이름+그룹 · 가진 뱃지만 실물 크기로 나란히 · 큰 숫자+'개'.
//   개수 많은 순(같으면 서버 순서). 목표·분모·진행률·순위 번호·1위 강조 없음(데이터의 goal은 쓰지 않는다).
//   자리: ≥1280 왼쪽 머리 · 오른쪽 2열×3행 / 768–1279 머리 한 줄 + 전폭 2열 / ≤767 머리 위 · 1열.
// 모션: 머리가 공용 등장(js/reveal.js)으로 .is-in 되는 순간 + 120ms에 목록 1회 등장(행 fade·사진·이름 상승 → 뱃지 꽂힘 → 숫자 0→n 롤).
//   WAAPI fill:'backwards' = from만 — 안 돌면(동작 줄이기·IO 없음) 처음부터 끝 상태.
// 스타일 css/grand-pick.css
import { EASE } from '../ease.js';
import { node, mark } from './marks.js';
import { rollText } from '../micro.js';
import { revealStagger } from '../reveal.js';

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const LIST_LAG = 120;   // 머리 등장 → 목록 시작(ms)
const MAX_DRAWN = 24;   // 그리는 뱃지 상한 — 그 이상은 칸 안 압축 + 숫자가 진실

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
 * @param {{artist:{name:string, group?:string, color?:string, image?:string}, badges:number}[]} artists  (빈 배열은 page.js가 처리)
 */
export function mountGrandPick(box, artists) {
  const sorted = artists.map((a) => ({ ...a, badges: Math.max(0, a.badges | 0) })).sort((a, b) => b.badges - a.badges);   // 안정 정렬
  const list = build(sorted);
  box.replaceChildren(list);
  if (motion.matches || !head) return;
  if (headIn) reveal(list);   // 머리가 이미 떴다(데이터가 늦게 옴) → 바로
  else { pending = list; list.classList.add('is-await'); }   // 머리 등장 전엔 목록·갱신일을 숨겨 둔다(보였다 사라지는 깜빡임 방지)
}

// ── 마크업 ──
function build(sorted) {
  const ul = node('ul', 'gp-list');
  ul.style.setProperty('--rows', String(Math.ceil(sorted.length / 2)));
  if (sorted.length < 2) ul.dataset.solo = '';
  for (const { artist, badges } of sorted) {
    const li = node('li', 'gp-row');
    li.dataset.zero = String(!badges);
    li.append(
      node('span', 'sr-only', `${artist.name}${artist.group ? ', ' + artist.group : ''}, 뱃지 ${badges}개`),
      face(artist), who(artist), rack(badges), count(badges),
    );
    ul.append(li);
  }
  return ul;
}

/** 원형 사진. artist.image가 있으면 지연 로딩 사진, 없거나 실패하면 artist.color 원 + 이니셜(글자 대비 ≥4.5:1).
 *  이니셜 원이 먼저 깔리고 사진은 로드 성공 시에만 위에 얹는다 → 깨진 이미지 아이콘이 나올 틈이 없다. */
function face(artist) {
  const box = node('span', 'gp-face');
  const bg = artist.color || '#e7dff6';
  const [fill, ink] = readable(bg);
  box.style.setProperty('--face-bg', fill);
  box.style.setProperty('--face-ink', ink);
  const ini = node('span', 'gp-face__ini', initial(artist.name));
  ini.setAttribute('aria-hidden', 'true');
  box.append(ini);
  if (artist.image) {
    const img = node('img');
    img.alt = '';   // 이름은 행의 sr 문장이 이미 읽음(QA7 P2-1)
    img.loading = 'lazy';
    img.decoding = 'async';
    img.width = img.height = 112;
    img.onload = () => { img.classList.add('is-loaded'); ini.remove(); };   // 로드 전·실패 = 이니셜 그대로(img는 CSS로 opacity 0)
    img.onerror = () => img.remove();
    img.src = artist.image;
    box.append(img);
  }
  return box;
}
/** 이니셜 = 이름 첫 글자('카리나' → 카, 'winter' → W). 끝 낱말이 짧은 표식이면 그것('아티스트 A' → A) */
function initial(name = '') {
  const words = String(name).trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  const w = words.length > 1 && /^[A-Za-z0-9]{1,2}$/.test(words.at(-1)) ? words.at(-1) : words[0];   // '아티스트 A'처럼 끝이 짧은 표식이면 그것
  return [...w][0].toUpperCase();
}
/** 배경색 위 글자색: 진한 잉크/흰색 중 대비 높은 쪽. 둘 다 4.5 미만(중간 톤)이면 배경을 흰색 쪽으로 섞어 4.5 확보 */
const INK = '#1b1030';
function readable(hex) {
  const rgb = parse(hex);
  if (!rgb) return ['#e7dff6', INK];
  for (let t = 0; t <= 1; t += .1) {
    const mixed = rgb.map((c) => Math.round(c + (255 - c) * t));
    if (contrast(mixed, parse(INK)) >= 4.5) return [toHex(mixed), INK];
    if (!t && contrast(mixed, [255, 255, 255]) >= 4.5) return [toHex(mixed), '#fff'];
  }
  return ['#ffffff', INK];
}
function parse(hex) {
  const m = /^#?([\da-f]{3}|[\da-f]{6})$/i.exec(String(hex).trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
const toHex = (rgb) => '#' + rgb.map((c) => c.toString(16).padStart(2, '0')).join('');
function lum(rgb) {
  const [r, g, b] = rgb.map((c) => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
  return .2126 * r + .7152 * g + .0722 * b;
}
function contrast(a, b) { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); }

function who(artist) {
  const el = node('span', 'gp-who');
  el.setAttribute('aria-hidden', 'true');
  const name = node('strong', 'gp-name');
  name.append(node('span', 'gp-name__t', artist.name));   // 마스크 상승용 안쪽 줄(말줄임도 여기서)
  el.append(name, node('span', 'gp-group', artist.group || ''));
  return el;
}
/** 가진 개수만큼 실물 뱃지(#vm-badge). 0이면 점선 육각 하나(없음 표시). 칸보다 길면 CSS가 칸 안에 겹쳐 압축 */
function rack(n) {
  const box = node('span', 'gp-rack');
  box.setAttribute('aria-hidden', 'true');
  box.style.setProperty('--n', String(Math.max(1, Math.min(n, MAX_DRAWN))));
  if (!n) { box.append(mark('badge-off', 'gp-off')); return box; }
  for (let i = 0; i < Math.min(n, MAX_DRAWN); i++) box.append(mark('badge', 'gp-b'));
  return box;
}
function count(n) {
  const el = node('span', 'gp-num');
  el.setAttribute('aria-hidden', 'true');
  el.append(node('b', null, String(n)), node('span', 'gp-unit', '개'));
  return el;
}

// ── 등장(1회) — from만(fill:backwards), 끝 상태는 CSS 그대로 ──
const play = (el, frames, opts) => el?.animate(frames, { fill: 'backwards', easing: EASE.out, ...opts });
const SNAP = 'cubic-bezier(.3, 1.4, .5, 1)';
const FADE = [{ opacity: 0 }, { opacity: 1 }];
/** 숫자 0 → n 롤(js/micro.js rollText). 화면 밖·?micro=0이면 rollText가 n으로 바로 바꾼다 */
function roll(b, at) {
  const n = b?.textContent;
  if (!b || !n || n === '0') return;
  b.textContent = '0';
  setTimeout(() => rollText(b, n, { from: '0' }), at);
}
function reveal(list) {
  list.classList.remove('is-await');
  list.classList.add('is-revealing');   // 이름 마스크(overflow clip)는 연출 동안만
  let last = 0;
  [...list.children].forEach((li, i) => {
    const d = 60 + i * 70;
    play(li, FADE, { duration: 360, delay: d });
    play(li.querySelector('.gp-face'), [{ opacity: 0, transform: 'scale(.82)' }, { opacity: 1, transform: 'none' }], { duration: 440, delay: d, easing: SNAP });
    play(li.querySelector('.gp-name__t'), [{ transform: 'translateY(115%)' }, { transform: 'none' }], { duration: 620, delay: d + 40, easing: EASE.flow });
    play(li.querySelector('.gp-group'), FADE, { duration: 400, delay: d + 200 });
    const bs = [...li.querySelectorAll('.gp-b')];
    bs.forEach((b, k) => play(b, [{ opacity: 0, transform: 'scale(0)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: d + 160 + k * 60, easing: SNAP }));
    play(li.querySelector('.gp-off'), FADE, { duration: 360, delay: d + 160 });
    roll(li.querySelector('.gp-num b'), d + 160);
    last = Math.max(last, d + 160 + Math.max(0, bs.length - 1) * 60 + 240, d + 660);
  });
  play(list.closest('.ab-wrap')?.querySelector(':scope > .vote-asof'), FADE, { duration: 320, delay: 60 + (list.children.length - 1) * 70 + 160 });
  setTimeout(() => list.classList.remove('is-revealing'), last + 60);
}
