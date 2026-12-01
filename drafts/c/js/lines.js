// 라인: 1200×4800 좌표계 하나를 SVG 타일 3장(viewBox만 다름)으로 나눠 그린다.
// 한 장짜리 4800px SVG는 래스터 레이어가 너무 커서 타일로 쪼갠다.
// d는 여기 한 곳에만 둔다 → 타일 3장이 같은 소스를 쓰므로 이음매에서 어긋날 수 없다.

const SVG_NS = 'http://www.w3.org/2000/svg';

export const VIEW = { w: 1200, h: 4800, tile: 1600 };
export const STROKE = 220;

// A: 루프(B가 A 첫 구간 위로 교차), B: 루프 탈출 → VOTE(960,1700), C: WIN(240,2500) → REWARD(300,4000) → 끝
export const PATHS = {
  A: 'M200 -120 C320 150 460 520 700 690 C880 820 1080 760 1080 530 C1080 310 880 220 700 300',
  B: 'M700 300 C560 370 470 480 420 640 C360 830 300 900 400 1040 C560 1260 960 1300 960 1700',
  C: 'M960 1700 C960 2100 240 2000 240 2500 C240 2900 960 2800 960 3300 C960 3700 300 3600 300 4000 C300 4300 600 4380 600 4680',
};

// 그림자: B와 같은 d를 살짝 어긋나게. 시작부 SHADOW_SKIP만큼은 비운다
// (A→B 접합부에서 그림자 캡이 A 위에 초승달로 튀어나오는 것 방지)
const SHADOW_OFFSET = [10, 16];
const SHADOW_SKIP = 230;

// 모바일 전용 초안 (M5에서 사용). viewBox 600×3600, stroke 110. A 끝 250 230 / B 끝 480 820
export const MOBILE = {
  view: { w: 600, h: 3600 },
  stroke: 110,
  d: 'M110 60 C200 180 300 330 420 380 C530 430 560 260 450 190 C380 150 300 170 250 230 C190 310 130 400 200 500 C280 620 480 640 480 820 C480 1020 120 960 120 1200 C120 1400 480 1350 480 1600 C480 1850 150 1750 150 2000 C150 2250 450 2300 450 2650 C450 2950 250 3000 300 3400',
  joints: { aEnd: [250, 230], bEnd: [480, 820] },
};

// 정지점: y 4000 이후 옐로. 색은 CSS 변수(--line-*)에서 온다
const STOPS = [
  [0, 'c-stop-1'],
  [0.45, 'c-stop-2'],
  [0.8, 'c-stop-3'],
  [1, 'c-stop-end'],
];

const el = (tag, attrs = {}) => {
  const n = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
};

function buildTile(i) {
  const svg = el('svg', {
    viewBox: `0 ${i * VIEW.tile} ${VIEW.w} ${VIEW.tile}`,
    preserveAspectRatio: 'xMidYMin meet',
    focusable: 'false',
  });

  // 타일마다 defs 복제(id만 다름). userSpaceOnUse라 좌표가 같으면 이음매에서 색이 연속된다
  const gid = `c-line-grad-${i}`;
  const grad = el('linearGradient', {
    id: gid, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 0, y2: VIEW.h,
  });
  for (const [offset, cls] of STOPS) grad.append(el('stop', { offset, class: cls }));
  // 그림자 전용 클립: 타일의 +1px 겹침 구간에서 반투명 그림자가 두 번 칠해져 줄이 생기는 것 방지
  // (불투명한 선은 겹쳐도 티가 안 나므로 클립하지 않는다 — 그래야 서브픽셀 틈이 메워진다)
  const cid = `c-line-clip-${i}`;
  const clip = el('clipPath', { id: cid, clipPathUnits: 'userSpaceOnUse' });
  clip.append(el('rect', { x: -VIEW.w, y: i * VIEW.tile, width: VIEW.w * 3, height: VIEW.tile }));
  const defs = el('defs');
  defs.append(grad, clip);
  svg.append(defs);

  const g = el('g', {
    fill: 'none',
    'stroke-width': STROKE,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
  const stroke = `url(#${gid})`;
  // 그리는 순서 = 겹침 순서: A → shadow → B → C
  const nodes = {
    A: el('path', { d: PATHS.A, stroke, class: 'c-line c-line--a' }),
    shadow: el('path', {
      d: PATHS.B,
      transform: `translate(${SHADOW_OFFSET[0]} ${SHADOW_OFFSET[1]})`,
      class: 'c-line c-line--shadow',
    }),
    B: el('path', { d: PATHS.B, stroke, class: 'c-line c-line--b' }),
    C: el('path', { d: PATHS.C, stroke, class: 'c-line c-line--c' }),
  };
  // transform이 있는 path에 직접 걸면 클립 좌표도 같이 밀리므로 g로 감싼다
  const shadowWrap = el('g', { 'clip-path': `url(#${cid})` });
  shadowWrap.append(nodes.shadow);
  g.append(nodes.A, shadowWrap, nodes.B, nodes.C);
  svg.append(g);
  return { svg, nodes };
}

// 진행률 p(0~1)를 A→B→C 순서로 이어 그린다. 각 path는 자기 길이 안에서만 dash를 쓴다.
function show(path, visible, len) {
  if (visible <= 0) {
    // 길이 0 dash도 round cap 때문에 점이 찍히므로 아예 숨긴다
    path.style.visibility = 'hidden';
    return;
  }
  path.style.visibility = '';
  if (visible >= len) {
    path.style.strokeDasharray = '';
    path.style.strokeDashoffset = '';
  } else {
    path.style.strokeDasharray = `${visible} ${len + STROKE}`;
  }
}

export function mountLines(container) {
  if (!container) return null;
  const tiles = [0, 1, 2].map(buildTile);
  container.replaceChildren(...tiles.map((t) => t.svg));

  const kinds = ['A', 'shadow', 'B', 'C'];
  const els = Object.fromEntries(kinds.map((k) => [k, tiles.map((t) => t.nodes[k])]));

  // 길이 캐시: 타일 3장의 d가 같으므로 첫 타일에서 한 번만 잰다 (transform은 길이에 영향 없음)
  const len = { A: els.A[0].getTotalLength(), B: els.B[0].getTotalLength(), C: els.C[0].getTotalLength() };
  const start = { A: 0, B: len.A, C: len.A + len.B };
  const total = len.A + len.B + len.C;

  let last = -1;
  function setProgress(p) {
    p = Math.min(1, Math.max(0, p));
    if (p === last) return;
    last = p;
    const drawn = p * total;
    const vis = {};
    for (const k of ['A', 'B', 'C']) {
      vis[k] = Math.min(len[k], Math.max(0, drawn - start[k]));
      for (const n of els[k]) show(n, vis[k], len[k]);
    }
    // 그림자는 B를 따라가되 앞부분 SHADOW_SKIP을 건너뛴다
    const sv = vis.B - SHADOW_SKIP;
    for (const n of els.shadow) {
      if (sv <= 0) { n.style.visibility = 'hidden'; continue; }
      n.style.visibility = '';
      n.style.strokeDasharray = `${sv} ${len.B * 2}`;
      n.style.strokeDashoffset = `${-SHADOW_SKIP}`;
    }
  }

  setProgress(1); // M1: 정적 전체 표시. M3에서 ScrollTrigger가 호출
  return { setProgress, lengths: { ...len, total }, els };
}
