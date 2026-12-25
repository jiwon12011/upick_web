// 그랜드픽 — 컴팩트 3안을 같은 데이터(getGrandPick)로 그리고, 개발용 토글로 비교한다(_audit/GRANDPICK-COMPACT.md).
//   a = 한 줄 스트립: 흰 판 한 장을 사람 수만큼 칸으로. 칸 = 사진 · 이름/그룹 → 아래 줄 뱃지 goal개 + n/goal (태블릿 3열 · 모바일 가로 스크롤)
//   b = 컴팩트 표: 데스크톱 3열 · 태블릿 2열 · 모바일 1열. 행 = 사진 · 이름+그룹 · 뱃지 · n/goal
//   c = 좌우 분할(기본·디자이너 추천): 왼쪽 머리(왼쪽 정렬) · 오른쪽 한 줄 목록. ≤1023은 머리 위 · 목록 아래
// 선택: ?gp=a | b | c(기본 c). 토글은 새로고침 없이 다시 그리고 주소만 replaceState로 바꾼다.
// 문구·수치는 데이터 그대로(순위 번호·'달성' 칩 없음). 완성(done)은 CSS가 금빛으로 구분하고 낭독 문장에만 '목표 달성'.
// 모션은 처음 보일 때 1회(토글로 바꾸면 그 자리에서 1회). WAAPI fill:'backwards' = from만 — 안 돌면 처음부터 끝 상태.
// 스타일 css/grand-pick.css
import { EASE } from '../ease.js';
import { node, mark } from './marks.js';
import { rollText } from '../micro.js';

const CHOICES = [['a', 'A 한 줄'], ['b', 'B 표'], ['c', 'C 좌우']];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const readVariant = () => {
  const v = new URLSearchParams(location.search).get('gp');
  return CHOICES.some(([k]) => k === v) ? v : 'c';
};

// 데이터 전 빈 자리(CLS 예약 높이)와 섹션 배치가 안별로 다르다 → 불러오자마자 data-gp 표시(css/grand-pick.css).
// c(기본) 배치는 CSS가 "a·b가 아니면 c"로 걸어 JS 전 첫 화면부터 맞다 — 개발용 ?gp=a|b만 모듈 실행 시점에 바뀐다
const applyLayout = (box, v) => { box.dataset.gp = v; };
const initialBox = document.getElementById('grand-list');
if (initialBox) applyLayout(initialBox, readVariant());

/**
 * @param {HTMLElement} box  #grand-list
 * @param {{goal:number, artists:{artist:object, badges:number}[]}} data
 * @param {(cls:string, url?:string, color?:string, label?:string) => HTMLElement} media  page.js의 사진 상자
 */
export function mountGrandPick(box, { goal, artists }, media) {
  let variant = readVariant();
  const draw = (now) => {
    applyLayout(box, variant);
    const list = build(variant, goal, artists, media);
    box.replaceChildren(list);
    if (motion.matches) return;
    if (now) reveal(list); else seen.observe(list);
  };
  draw(false);
  mountToggle(box, () => variant, (next) => {
    variant = next;
    const url = new URL(location.href);
    url.searchParams.set('gp', next);
    history.replaceState(history.state, '', url);
    draw(true);
  });
}

// ── 마크업: 세 안 모두 같은 조각(사진 · 이름 · 뱃지 · 숫자). a만 뱃지+숫자를 한 줄(.grand-bot)로 묶는다 ──
function build(v, goal, artists, media) {
  const list = node('ul', `grand-list grand-list--${v}`);
  for (const { artist, badges } of artists) {
    const row = node('li', 'grand-row');
    row.dataset.state = badges >= goal ? 'done' : badges > 0 ? 'going' : 'none';
    const face = media('vote-face', artist.image, artist.color, artist.name.slice(-1));
    if (v === 'a') {
      const bot = node('span', 'grand-bot');
      bot.append(pipsOf(goal, badges), countOf(goal, badges));
      row.append(face, nameOf(artist), bot);
    } else {
      row.append(face, nameOf(artist), pipsOf(goal, badges), countOf(goal, badges));
    }
    list.append(row);
  }
  return list;
}
function nameOf(artist) {
  const name = node('span', 'grand-name');
  const strong = node('strong');
  strong.append(node('span', 'grand-name__t', artist.name));   // 마스크 상승용 안쪽 줄(말줄임도 여기서)
  name.append(strong, node('span', 'grand-group', artist.group || ''));   // 그룹 없어도 자리 유지(a 칸 높이 통일)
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

// ── 등장 모션(1회) — 이전 A(선 긋기·이름 마스크 상승·숫자 롤)·B(판 상승·뱃지 꽂힘) 모션 조각만 재사용 ──
const seen = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    seen.unobserve(target);
    if (!motion.matches && target.isConnected) reveal(target);
  }
}, { threshold: .2 });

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
  if (list.classList.contains('grand-list--a')) revealStrip(list); else revealRows(list);
}

// a: 판이 올라옴 → 칸마다 60ms 간격으로 뱃지 왼→오 팝 → 완성 칸 위 금 띠 scaleX 한 번 + 숫자 롤
function revealStrip(list) {
  play(list, [{ opacity: 0, transform: `translateY(${24}px)` }, { opacity: 1, transform: 'none' }], { duration: 420 });
  [...list.children].forEach((row, i) => {
    const d = 260 + i * 60;
    const last = popBadges(row, d, 70);
    if (row.dataset.state === 'done') play(row, DRAW, { pseudoElement: '::before', duration: 420, delay: last - 120 });
    rollFrom0(row, d);
  });
}

// b·c: 위 잉크 선 draw → 행 아래 선이 왼→오(행당 60ms) · 이름 마스크 상승 · 사진 → 뱃지 70ms 간격 채움 → 숫자 롤
function revealRows(list) {
  const rows = [...list.children];
  list.classList.add('is-revealing');   // 이름 마스크(overflow clip)는 연출 동안만
  play(list, DRAW, { pseudoElement: '::before', duration: 560 });
  let end = 0;
  rows.forEach((row, i) => {
    const d = 120 + i * 60;
    play(row, DRAW, { pseudoElement: '::after', duration: 560, delay: d });
    play(row.querySelector('.grand-name__t'), [{ transform: 'translateY(115%)' }, { transform: 'none' }], { duration: 640, delay: d + 40, easing: EASE.flow });
    play(row.querySelector('.grand-group'), [{ opacity: 0 }, { opacity: 1 }], { duration: 400, delay: d + 240 });
    play(row.querySelector('.vote-face'), [{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 420, delay: d + 40 });
    if (row.dataset.state === 'done') play(row, [{ opacity: 0 }, { opacity: 1 }], { pseudoElement: '::before', duration: 420, delay: d + 200 });
    const last = popBadges(row, d + 280, 70);
    rollFrom0(row, d + 280);
    end = Math.max(end, last, d + 680);
  });
  setTimeout(() => list.classList.remove('is-revealing'), end + 60);
}

// ── 개발용 시안 비교 토글 — 다운로드 섹션(js/get-art-compare.js)과 같은 모양(.gac)·방식. 위치는 섹션 위 여백(css/grand-pick.css) ──
function mountToggle(box, current, onPick) {
  const wrap = box.parentElement;
  if (!wrap || wrap.querySelector('.gac')) return;
  const group = node('div', 'gac gp-compare');
  group.setAttribute('role', 'group');
  group.setAttribute('aria-labelledby', 'gp-compare-label');
  const label = node('span', 'gac__label', '시안 비교');
  label.id = 'gp-compare-label';
  group.append(label);
  for (const [v, name] of CHOICES) {
    const btn = node('button', 'gac__btn', name);
    btn.type = 'button';
    btn.dataset.gp = v;
    btn.setAttribute('aria-pressed', String(v === current()));
    group.append(btn);
  }
  wrap.prepend(group);
  group.addEventListener('click', (e) => {
    const v = e.target.closest('.gac__btn')?.dataset.gp;
    if (!v || v === current()) return;
    group.querySelectorAll('.gac__btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.gp === v)));
    onPick(v);
  });
}
