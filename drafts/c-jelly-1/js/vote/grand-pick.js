// 그랜드픽 — 뱃지 탑. "아티스트별 지금 가진 뱃지 개수".
//   한 칸 = 눕힌 왕관 뱃지를 가진 개수만큼 쌓은 탑 + 꼭대기에 아티스트 사진 / 바닥선 아래 큰 숫자·이름·그룹.
//   개수 제한 없음: 한 장 높이를 가장 높은 탑에 맞춰 정하므로(css --step) 몇 개든 칸 높이는 같고, 탑끼리 높이 비교가 그대로 된다.
//   MAX_DRAWN을 넘으면 같은 비율로 줄여 그린다. 정확한 수는 언제나 아래 숫자.
//   개수 많은 순(같으면 서버 순서). 목표·분모·순위 번호 없음. 자리: 한 줄 6칸(≤767은 작은 탑).
// 모션: 머리 등장(js/reveal.js) + 120ms에 1회 — 뱃지가 한 장씩 떨어져 쌓임 → 사진이 꼭대기에 올라앉음 → 숫자 롤.
//   마우스를 올리거나 누르면 탑이 아래에서 위로 출렁인다(장식). 동작 줄이기면 전부 정지.
//   WAAPI fill:'backwards' = from만 — 안 돌아도 처음부터 끝 상태.
// 스타일 css/grand-pick.css
import { node, mark } from './marks.js';
// 꾸밈 모듈(이징·숫자 롤·머리 등장)은 못 받아도 탑은 그대로 그린다
const optional = (path) => import(path).catch(() => ({}));
const [{ EASE = {} }, { rollText = (el, text) => { el.textContent = text; } }, { revealStagger }] = await Promise.all(['../ease.js', '../micro.js', '../reveal.js'].map(optional));

const motion = matchMedia('(prefers-reduced-motion: reduce)');
const LIST_LAG = 120;   // 머리 등장 → 목록 시작(ms)
const MAX_DRAWN = 40;   // 탑 하나에 그리는 최대 장수
const COLS = 6;         // 데스크톱 한 줄 칸 수(적으면 그 수만큼)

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
  if (revealStagger) revealStagger([head]); else head.__rvOnIn();   // 등장 모듈이 없으면 머리는 처음부터 보이는 상태 → 목록도 바로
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
  const top = sorted[0]?.badges || 0;
  const scale = top > MAX_DRAWN ? MAX_DRAWN / top : 1;
  const ul = node('ul', 'gp-list');
  ul.style.setProperty('--cols', String(Math.min(sorted.length, COLS)));
  ul.style.setProperty('--max', String(Math.max(1, Math.round(top * scale) - 1)));   // 가장 높은 탑의 '한 장 높이' 개수
  for (const { artist, badges } of sorted) {
    const li = node('li', 'gp-col');
    li.dataset.zero = String(!badges);
    const stage = node('span', 'gp-stage');
    stage.setAttribute('aria-hidden', 'true');
    stage.append(face(artist), tower(badges && Math.max(1, Math.round(badges * scale))));
    li.append(
      node('span', 'sr-only', `${artist.name}${artist.group ? ', ' + artist.group : ''}, 뱃지 ${badges}개`),
      stage, who(artist, badges),
    );
    const go = () => wave(li);
    li.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') go(); });
    li.addEventListener('click', go);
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
    img.alt = '';   // 이름은 행의 sr 문장이 이미 읽음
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

/** 눕힌 뱃지(#vm-plate) n장. 0이면 바닥에 점선 자리 하나 */
function tower(n) {
  const box = node('span', 'gp-tower');
  box.style.setProperty('--n', String(Math.max(1, n)));
  if (!n) { box.append(mark('plate-off', 'gp-p gp-off')); return box; }
  for (let i = 0; i < n; i++) {
    const p = mark('plate', 'gp-p');
    p.style.setProperty('--i', String(i));
    box.append(p);
  }
  return box;
}
function who(artist, n) {
  const el = node('span', 'gp-who');
  el.setAttribute('aria-hidden', 'true');
  const num = node('span', 'gp-num');
  num.append(node('b', null, String(n)), node('span', 'gp-unit', '개'));
  el.append(num, node('strong', 'gp-name', artist.name), node('span', 'gp-group', artist.group || ''));
  return el;
}

// ── 모션 ──
const play = (el, frames, opts) => el?.animate(frames, { fill: 'backwards', easing: EASE.out, ...opts });
const FALL = 'cubic-bezier(.5, 0, .85, .6)';
const FADE = [{ opacity: 0 }, { opacity: 1 }];
/** 숫자 0 → n 롤(js/micro.js rollText). 화면 밖·?micro=0이면 rollText가 n으로 바로 바꾼다 */
function roll(b, at) {
  const n = b?.textContent;
  if (!b || !n || n === '0') return;
  b.textContent = '0';
  setTimeout(() => rollText(b, n, { from: '0' }), at);
}
/** 등장 1회: 떨어져 쌓이는 시간은 장수와 상관없이 최대 0.9초 안 */
function reveal(list) {
  list.classList.remove('is-await');
  [...list.children].forEach((li, i) => {
    const d = 60 + (i % COLS) * 80;
    const plates = [...li.querySelectorAll('.gp-p')];
    const gap = Math.min(75, 900 / plates.length);
    plates.forEach((p, k) => play(p, [
      { opacity: 0, transform: 'translateY(-260%)', easing: FALL },
      { opacity: 1, transform: 'none', offset: .62, easing: 'ease-out' },
      { transform: 'translateY(-9%)', offset: .8, easing: 'ease-in' },
      { transform: 'none' },
    ], { duration: 440, delay: d + k * gap }));
    const land = d + (plates.length - 1) * gap + 260;   // 마지막 장이 닿는 순간
    play(li.querySelector('.gp-face'), [
      { opacity: 0, transform: 'translateY(-90%) scale(.8)', easing: FALL },
      { opacity: 1, transform: 'scale(1.1, .88)', offset: .5, easing: 'ease-out' },
      { transform: 'translateY(-10%) scale(.97, 1.04)', offset: .74, easing: 'ease-in-out' },
      { opacity: 1, transform: 'none' },
    ], { duration: 620, delay: land });
    play(li.querySelector('.gp-who'), FADE, { duration: 400, delay: d });
    roll(li.querySelector('.gp-num b'), d + 120);
  });
  play(list.closest('.ab-wrap')?.querySelector(':scope > .vote-asof'), FADE, { duration: 320, delay: 500 });
}
/** 탑 출렁임: 아래 장부터 살짝 떠올랐다 내려앉고 사진이 끝에 톡 튄다. 도는 중이면 다시 시작하지 않는다 */
function wave(li) {
  const face = li.querySelector('.gp-face');
  if (motion.matches || li.dataset.zero === 'true' || face.getAnimations().length) return;
  const plates = [...li.querySelectorAll('.gp-p')];
  const gap = Math.min(45, 360 / plates.length);
  plates.forEach((p, k) => play(p, [{ transform: 'none' }, { transform: 'translateY(-16%)' }, { transform: 'none' }], { duration: 380, delay: k * gap, easing: 'ease-in-out' }));
  play(face, [
    { transform: 'none' },
    { transform: 'translateY(-20%) rotate(-5deg)', offset: .4 },
    { transform: 'scale(1.05, .94)', offset: .75 },
    { transform: 'none' },
  ], { duration: 560, delay: Math.max(0, plates.length - 2) * gap, easing: 'ease-in-out' });
}
