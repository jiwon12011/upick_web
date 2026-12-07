// 히어로 테마 장면(커튼 / 아이스블루 / 기본) — 선택한 테마의 SVG만 받아 .c-hero__stage 슬롯에 인라인 삽입한다.
// - 테마 결정: index.html head 인라인 스크립트가 html[data-hero-theme]을 첫 페인트 전에 정한다(?hero= > localStorage > curtain). 여기선 그 값을 읽기만.
// - 레이어 구조(motion 쪽 API):
//     .ht[data-ht=테마]                         장면 루트. 인트로 = .is-intro, 정지 = [data-paused]
//       .ht-layer[data-layer][data-depth]      바깥: 스크롤(--hx) 전용 transform. style="--depth:0~1"(0 먼 배경 ~ 1 가까운 커튼/랙)
//         .ht-idle                             안쪽: idle 키프레임은 transform, 인트로 키프레임은 개별 속성(translate/scale)만 → 서로 덮지 않는다
//           svg.ht-art                         정적 배치(좌우 반전 등)만
//     스파크: .ht-spark(바깥, --dx/--dy/--rot 개별 흩어짐 값) > .ht-spark__idle > svg
//     포디움 전구: .ht-bulb[data-bulb](--i = 왼쪽부터 순번)
// - id 충돌 방지: 삽입할 때 SVG 안 id·url(#)·href(#)에 레이어별 접두사를 붙인다(같은 파일을 두 번 넣어도 안전).
// - 비선택 테마는 DOM에 없다. 전환 시 새 장면을 다 받은 뒤 한 번에 교체(빈 화면 깜빡임 없음).
// - 정지: 화면 밖(.c-hero.is-offscreen, inview.js)·document.hidden([data-paused])·reduced-motion은 CSS가 처리. scroll 리스너 없음.

const THEMES = ['curtain', 'ice', 'classic'];
const STORE_KEY = 'upick:hero-theme';
const BASE = new URL('../assets/hero/', import.meta.url);

// 공통 반짝이: x,y = 화면 %, s = 크기 배율, c = 색, dx/dy/rot = 스크롤 흩어짐 방향(motion이 --hx와 곱해 쓴다), dur/delay = idle 주기
const CURTAIN_SPARKS = [
  { x: 27.8, y: 42.9, s: 1.05, c: '#f7e6a0', dx: -38, dy: -22, rot: -160 },
  { x: 72.6, y: 46.1, s: 1.25, c: '#f7e6a0', dx: 34, dy: -16, rot: 190 },
  { x: 35.5, y: 27.5, s: .7, c: '#ffd1ad', dx: -24, dy: -34, rot: 120 },
  { x: 63.8, y: 30.5, s: .8, c: '#f7e6a0', dx: 22, dy: -30, rot: -140 },
  { x: 21.5, y: 60.5, s: .6, c: '#ffe2b9', dx: -30, dy: 12, rot: 220 },
  { x: 79.5, y: 63.5, s: .75, c: '#ffd1ad', dx: 32, dy: 10, rot: -200 },
  { x: 26, y: 49.2, dot: 1, s: .55, c: '#b3b5db', dx: -18, dy: 8, rot: 0 },
  { x: 75.2, y: 38.2, dot: 1, s: .6, c: '#ffd1ad', dx: 20, dy: -6, rot: 0 },
  { x: 41.5, y: 18.5, dot: 1, s: .45, c: '#b3b5db', dx: -10, dy: -26, rot: 0 },
  { x: 58.8, y: 21.5, dot: 1, s: .5, c: '#ffe2b9', dx: 12, dy: -24, rot: 0 },
];
// 아이스 스파크: idle에서 거품처럼 떠오른다(개체마다 주기 다름)
const ICE_SPARKS = [
  { x: 14.2, y: 63.1, s: 1, c: '#f7e6a0', dx: -26, dy: -18, rot: -150 },
  { x: 81.3, y: 41.6, s: 1, c: '#f7e6a0', dx: 26, dy: -20, rot: 160 },
  { x: 22.5, y: 34, s: .65, c: '#e8f6ff', dx: -20, dy: -28, rot: 110 },
  { x: 74.5, y: 70, s: .7, c: '#e8f6ff', dx: 22, dy: 14, rot: -120 },
  { x: 30.5, y: 74, dot: 1, s: .5, c: '#ffffff', dx: -14, dy: 18, rot: 0 },
  { x: 68, y: 24, dot: 1, s: .45, c: '#ffffff', dx: 14, dy: -24, rot: 0 },
  { x: 8.5, y: 46, dot: 1, s: .55, c: '#e8f6ff', dx: -22, dy: -6, rot: 0 },
  { x: 91, y: 58, dot: 1, s: .5, c: '#e8f6ff', dx: 22, dy: 4, rot: 0 },
];
// 포디움 전구 7개: podium.svg viewBox(450 640 700 160) 기준 % 좌표. 왼쪽부터 --i
const BULBS = [[14.57, 65], [23.86, 73.12], [36.14, 77.5], [50, 79.38], [63.86, 77.5], [76.14, 73.12], [85.43, 65]];

// 레이어 정의(배열 순서 = 그리기 순서: 배경 < 커튼/랙 < 포디움). 제목·U 캔버스는 슬롯 밖에서 위에 온다
const SCENES = {
  curtain: [
    { name: 'bg', depth: 0, src: 'curtain/bg.svg' },
    { name: 'curtain-back-left', depth: .7, src: 'curtain/curtain-back.svg', side: 'left' },
    { name: 'curtain-back-right', depth: .7, src: 'curtain/curtain-back.svg', side: 'right' },
    { name: 'curtain-left', depth: 1, src: 'curtain/curtain.svg', side: 'left' },
    { name: 'curtain-right', depth: 1, src: 'curtain/curtain.svg', side: 'right' },
    { name: 'valance', depth: .85, src: 'curtain/valance.svg' },
    { name: 'sparks', depth: .45, sparks: CURTAIN_SPARKS },
    { name: 'podium', depth: .55, src: 'curtain/podium.svg', bulbs: BULBS },
    { name: 'cloud', depth: 1, src: 'curtain/cloud.svg' },
  ],
  ice: [
    { name: 'bg', depth: 0, src: 'ice/bg.svg' },
    { name: 'glow', depth: .15, src: 'ice/glow.svg' },
    { name: 'rack-left-far', depth: .5, src: 'ice/rack-left-far.svg', side: 'left' },
    { name: 'rack-right-far', depth: .5, src: 'ice/rack-right-far.svg', side: 'right' },
    { name: 'sparks', depth: .4, sparks: ICE_SPARKS },
    { name: 'rack-left-near', depth: 1, src: 'ice/rack-left-near.svg', side: 'left' },
    { name: 'rack-right-near', depth: 1, src: 'ice/rack-right-near.svg', side: 'right' },
  ],
};

const root = document.documentElement;
const slot = document.querySelector('[data-hero-theme-slot]');
const switcher = document.querySelector('[data-hero-theme-switch]');
const buttons = switcher ? [...switcher.querySelectorAll('button[data-theme]')] : [];

const cache = new Map();   // url → Promise<string> (테마를 오가도 파일은 한 번만 받는다)
const getText = (file) => {
  if (!cache.has(file)) {
    cache.set(file, fetch(new URL(file, BASE)).then((r) => {
      if (!r.ok) throw new Error(`hero-theme: ${file} ${r.status}`);
      return r.text();
    }));
    cache.get(file).catch(() => cache.delete(file));   // 실패는 다음 전환에서 다시 시도
  }
  return cache.get(file);
};

// SVG 문자열 → 접두사 붙인 <svg> 요소
const parser = new DOMParser();
function toSvg(text, prefix) {
  const scoped = text
    .replace(/\bid="([^"]+)"/g, `id="${prefix}$1"`)
    .replace(/url\(#([^)]+)\)/g, `url(#${prefix}$1)`)
    .replace(/href="#([^"]+)"/g, `href="#${prefix}$1"`);
  const svg = document.importNode(parser.parseFromString(scoped, 'image/svg+xml').documentElement, true);
  svg.setAttribute('class', 'ht-art');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('aria-hidden', 'true');
  return svg;
}

const el = (tag, cls, style) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (style) n.setAttribute('style', style);
  return n;
};

let sparkSvg = null;   // 반짝이 모양 하나를 받아 개체마다 복제
function buildSparks(list) {
  const frag = document.createDocumentFragment();
  list.forEach((p, i) => {
    // 주기·지연은 개체마다 다르게(같은 박자로 깜빡이면 기계적으로 보인다). 결정적 값이라 새로고침해도 같다
    const dur = (5.2 + ((i * 37) % 23) / 10).toFixed(2);
    const delay = (-((i * 53) % 61) / 10).toFixed(2);
    const s = el('span', `ht-spark${p.dot ? ' ht-spark--dot' : ''}`,
      `--x:${p.x}%;--y:${p.y}%;--s:${p.s};--dx:${p.dx}vw;--dy:${p.dy}svh;--rot:${p.rot}deg;--dur:${dur}s;--delay:${delay}s;--i:${i};color:${p.c}`);
    s.dataset.spark = i;
    const idle = el('span', 'ht-spark__idle');
    if (!p.dot && sparkSvg) idle.append(sparkSvg.cloneNode(true));
    s.append(idle);
    frag.append(s);
  });
  return frag;
}

async function buildScene(theme) {
  const defs = SCENES[theme];
  if (defs.some((d) => d.sparks)) sparkSvg ||= toSvg(await getText('spark.svg'), 'ht-spark-');
  const texts = await Promise.all(defs.map((d) => (d.src ? getText(d.src) : null)));
  const scene = el('div', 'ht');
  scene.dataset.ht = theme;
  defs.forEach((d, i) => {
    const layer = el('div', `ht-layer ht-layer--${d.name}`, `--depth:${d.depth}`);
    layer.dataset.layer = d.name;
    layer.dataset.depth = d.depth;
    if (d.side) layer.dataset.side = d.side;
    const idle = el('div', 'ht-idle');
    if (texts[i]) idle.append(toSvg(texts[i], `ht-${theme}-${d.name}-`));
    if (d.sparks) idle.append(buildSparks(d.sparks));
    d.bulbs?.forEach(([x, y], b) => {
      const bulb = el('i', 'ht-bulb', `left:${x}%;top:${y}%;--i:${b}`);
      bulb.dataset.bulb = b;
      idle.append(bulb);
    });
    layer.append(idle);
    scene.append(layer);
  });
  return scene;
}

// 커튼 인트로(닫힘 → 열림): 앞 커튼 안쪽 끝(viewBox 290/340)이 화면 가운데에 닿는 가로 배율. 크기 바뀔 때만 다시 잰다
const FOLD_EDGE = 290 / 340;
function measureClose(scene) {
  const curtain = scene.querySelector('.ht-layer--curtain-left');
  if (!curtain) return;
  const r = curtain.getBoundingClientRect();
  const w = slot.clientWidth;
  if (!r.width || !w) return;
  const k = (w / 2 - r.left) / (r.width * FOLD_EDGE);
  scene.style.setProperty('--ct-close', Math.max(1, k).toFixed(3));
}
const ro = 'ResizeObserver' in window ? new ResizeObserver(() => { const s = slot.firstElementChild; if (s) measureClose(s); }) : null;
ro?.observe(slot);

// 인트로: 페이지 인트로 오버레이(html.intro-on)가 끝난 뒤 시작한다. 토글로 바꿀 때도 다시 재생
const introGate = new Promise((resolve) => {
  if (!root.classList.contains('intro-on')) return resolve();
  document.addEventListener('upick:intro-end', () => resolve(), { once: true });
  // [motion] 덮기(cover) 순간 = 오버레이가 걷혀 히어로가 처음 보이고 3D U가 회전·착지를 시작하는 시각.
  // intro-end(≈1.7s 뒤)까지 기다리면 U가 이미 착지한 뒤에 막이 열린다 → 이 순간에 열어 마지막 전구를 U 착지(출렁임)에 맞춘다
  const ov = document.querySelector('[data-intro]');
  if (ov && 'MutationObserver' in window) {
    const mo = new MutationObserver(() => { if (ov.classList.contains('is-covered')) { mo.disconnect(); resolve(); } });
    mo.observe(ov, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('upick:intro-end', () => mo.disconnect(), { once: true });
  }
});
function playIntro(scene) {
  measureClose(scene);
  scene.classList.add('is-ready');
  introGate.then(() => requestAnimationFrame(() => scene.classList.add('is-intro')));
}

let token = 0;
async function apply(theme) {
  root.dataset.heroTheme = theme;
  buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === theme)));
  const my = ++token;
  if (!slot) return;
  if (theme === 'classic') { slot.replaceChildren(); return; }
  try {
    const scene = await buildScene(theme);
    if (my !== token) return;   // 받는 사이 다른 테마로 바뀌었다
    scene.toggleAttribute('data-paused', document.hidden);
    slot.replaceChildren(scene);
    playIntro(scene);
  } catch (err) {
    // 에셋 실패: 기본 히어로로 물러난다(빈 배경 방지). 저장값은 건드리지 않는다
    if (my !== token) return;
    console.warn(err);
    slot.replaceChildren();
    root.dataset.heroTheme = 'classic';
  }
}

function choose(theme) {
  if (!THEMES.includes(theme) || theme === root.dataset.heroTheme) return;
  try { localStorage.setItem(STORE_KEY, theme); } catch {}
  // 쿼리가 우선이므로, 주소에 ?hero=가 있으면 같이 바꿔 새로고침해도 고른 테마가 유지되게 한다
  const url = new URL(location.href);
  if (url.searchParams.has('hero')) { url.searchParams.set('hero', theme); history.replaceState(history.state, '', url); }
  apply(theme);
}

switcher?.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-theme]');
  if (b) choose(b.dataset.theme);
});
document.addEventListener('visibilitychange', () => {
  slot?.firstElementChild?.toggleAttribute('data-paused', document.hidden);
});

apply(THEMES.includes(root.dataset.heroTheme) ? root.dataset.heroTheme : 'curtain');
