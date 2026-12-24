// 전광판 「조각 점등」(?adout=j): 확대 없이 제자리에서 세로 조각이 리본 색으로 차오르고 → 하나씩 비켜나며 광고 사진이 켜진다.
// - 진행값은 전부 밖에서 받는다(순수 함수): fill = scroll.js renderDock(리본 선단 스크럽), photo = dock.js apply(도킹 t). 자체 scroll 리스너·rAF 없음.
// - 프레임마다 바뀌는 건 조각의 transform뿐. 사진은 원본 벡터 한 장을 그대로 두고 위를 덮은 조각만 움직인다(이미지 복제·mask 없음).
// - 스타일은 css/ad-slats.css. 쿼리가 없으면 DOM을 하나도 만들지 않는다.
// 「한 장 번짐」(?adout=k): 같은 진행값·같은 도킹. 조각 대신 리본이 그대로 넓게 번져 한 장의 색 화면이 되고, 한 번에 내려가며 사진이 드러난다(12-24 '세로 조각이 촐싹맞다' 피드백).
const MODE = new URLSearchParams(location.search).get('adout');
export const AD_K = MODE === 'k';
export const AD_J = MODE === 'j' || AD_K;   // 두 안이 공유하는 배선(scroll.js · dock.js)

const COUNT = 11, COUNT_M = 6;       // 조각 수(데스크톱 · 모바일)
const SPREAD = .5;                   // 접점에서 가장 먼 조각이 늦게 출발하는 비율(0=동시)
const COLORS = [[184, 153, 238], [237, 79, 148], [255, 155, 99]];   // 접점(리본 끝 보라) → 핑크 → 살구: 리본·점등 선과 같은 브랜드 색

const clamp = (v) => Math.min(1, Math.max(0, v));
const easeOut = (x) => 1 - (1 - x) ** 1.3;   // 거의 선형: 스크롤한 만큼 차오른다
const easeInOut = (x) => x * x * (3 - 2 * x);
const colorAt = (d) => {
  const x = clamp(d) * (COLORS.length - 1), i = Math.min(COLORS.length - 2, Math.floor(x)), f = x - i;
  return `rgb(${COLORS[i].map((v, k) => Math.round(v + (COLORS[i + 1][k] - v) * f)).join(' ')})`;
};

const mobileMq = matchMedia('(max-width: 767px)');
let frame = null, layer = null, slats = [], key = '', finished = false;
let fillG = 0, forceG = 0, photoP = 0, contactX = .5, ribbonW = .3, ratio = .57;

/** K: 접점에서 가장 먼 모서리까지의 거리(프레임 폭 = 1) */
const radius = () => Math.hypot(Math.max(contactX, 1 - contactX), ratio) * 1.01;

function build(ox) {
  const n = AD_K ? 1 : mobileMq.matches ? COUNT_M : COUNT, k = `${n}|${ox.toFixed(3)}|${AD_K ? ratio.toFixed(3) : ''}`;
  if (k === key) return;
  key = k;
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'c-slats';
    layer.setAttribute('aria-hidden', 'true');
    frame.appendChild(layer);
  }
  layer.style.setProperty('--n', n);
  if (AD_K) {
    layer.classList.add('is-sheet');
    layer.style.setProperty('--ox', `${(ox * 100).toFixed(1)}%`);
    layer.style.setProperty('--R', `${(radius() * 100).toFixed(2)}cqw`);
    slats = ['is-drop', 'is-veil'].map((c) => { const el = document.createElement('i'); el.className = c; return { el, d: 0, tf: '' }; });
    layer.replaceChildren(...slats.map((s) => s.el));
    return;
  }
  const far = Math.max(ox, 1 - ox);
  slats = Array.from({ length: n }, (_, i) => {
    const d = Math.min(1, Math.abs((i + .5) / n - ox) / far);   // 접점에서의 거리 0..1
    const el = document.createElement('i');
    el.style.setProperty('--i', i);
    el.style.backgroundColor = colorAt(d);
    return { el, d, tf: '' };
  });
  layer.replaceChildren(...slats.map((s) => s.el));
}

function render() {
  if (!layer || finished) return;
  const g = Math.max(fillG, forceG), p = photoP;
  if (AD_K) {
    // 채움: 리본의 둥근 끝(반지름 = 굵기 절반)에서 시작한 원이 프레임을 덮을 때까지 커진다. 걷힘: 윗변이 완만한 호인 같은 색 한 장이 아래로 빠진다
    // clip-path로 오리면 첫 페인트가 200ms 넘게 걸려(실측) 미리 그려 둔 두 도형의 transform만 쓴다. 다 덮인 순간(p = 0)에 둘을 바꿔 끼우는데 색이 같아 안 보인다
    const r0 = ribbonW / 2 / radius();
    const k = p > 0 || g <= 0 ? 0 : r0 + (1 - r0) * g ** 1.15;
    const tfs = [`scale(${k.toFixed(4)})`, `translate3d(0,${(p > 0 ? easeInOut(p) * 100 : -101).toFixed(2)}%,0)`];
    const v = (1 - easeInOut(clamp(g))).toFixed(3);
    if (v !== slats[0].v) { slats[0].el.style.setProperty('--v', v); slats[0].v = v; }
    slats.forEach((s, i) => { if (tfs[i] !== s.tf) { s.el.style.transform = tfs[i]; s.tf = tfs[i]; } });
  } else for (const s of slats) {
    const at = (v) => clamp((v - s.d * SPREAD) / (1 - SPREAD));
    const y = p > 0 ? easeInOut(at(p)) * 100 : (easeOut(at(g)) - 1) * 100;   // -100% 위에 숨음 → 0 덮음 → 100% 아래로 빠짐
    const tf = `translate3d(0,${y.toFixed(2)}%,0)`;
    if (tf !== s.tf) { s.el.style.transform = tf; s.tf = tf; }
  }
  frame.classList.toggle('is-slats-dark', p <= 0);          // 사진은 조각이 다 덮인 뒤에만 밑에 깔린다
  frame.classList.toggle('is-slats-idle', p >= 1 || (!AD_K && p <= 0 && g <= 0));
}

export const slatsFx = {
  /** 색 채우기(리본 선단). ox = 접점의 프레임 안 가로 위치 0..1, w = 리본 굵기 ÷ 프레임 폭, h = 프레임 높이 ÷ 폭(K) */
  fill(el, ox, g, w = .3, h = .57) {
    if (finished) return;
    if (frame !== el) { frame = el; frame.classList.add('is-slats', 'is-slats-live'); }   // 모서리 반경(css)은 연출이 끝난 뒤에도 유지
    contactX = ox; ribbonW = w; ratio = h;
    build(ox);
    if (g === fillG && slats[0].tf) return;
    fillG = g;
    render();
  },
  /** 도킹 진행. force = 빠른 스크롤에서 리본 보간이 늦어도 사진 전에 다 덮이게 하는 하한 */
  photo(p, force) {
    if (finished || (p === photoP && force === forceG)) return;
    photoP = p; forceG = force;
    render();
  },
  /** 연출 끝·생략: 완성된 사진만 남긴다 */
  finish() {
    finished = true;
    layer?.remove();
    layer = null; slats = [];
    frame?.classList.remove('is-slats-live', 'is-slats-dark', 'is-slats-idle');
  },
};
