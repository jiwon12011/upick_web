// 라인: 동일 좌표의 SVG를 타일로 나눠 큰 래스터 레이어를 피한다.
// 리사이즈 때만 레이아웃·길이를 측정하고, 스크롤 중에는 캐시와 dash만 갱신한다.
const SVG_NS = 'http://www.w3.org/2000/svg';
export const VIEW = { w: 1200, h: 4600, tile: 1600 };
export const STROKE = 220;
export const PATHS = {
  A: 'M200 -160 C320 150 460 520 700 690 C880 820 1080 760 1080 530 C1080 310 880 220 700 300',
  // A의 마지막 접선(-180,+80)을 그대로 이어 접합부의 꺾임을 없앤다.
  B: 'M700 300 C520 380 470 480 420 640 C360 830 300 900 400 1040 C560 1260 960 1300 960 1700',
  C: 'M960 1700 C960 2100 240 2000 240 2500 C240 2850 960 2780 960 3150 C960 3500 300 3400 300 3800 C300 4100 600 4180 600 4480',
};
// 모바일은 정해진 높이의 데스크톱 축소본이 아니라 실제 스택 높이로 경로를 만든다.
export const MOBILE = { view: { w: 600 }, stroke: 110 };
const SHADOW_OFFSET = [10, 16];
const SHADOW_SKIP = 230;
const STOPS = [[0, 'c-stop-1'], [.45, 'c-stop-2'], [.8, 'c-stop-3'], [1, 'c-stop-end']];
let instance = 0;

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

// transform이 적용된 getBoundingClientRect 대신 CSS 배치 상자를 읽는다.
function layoutBox(node, root) {
  if (!node) return null;
  let x = 0, y = 0, current = node;
  while (current && current !== root) {
    x += current.offsetLeft;
    y += current.offsetTop;
    current = current.offsetParent;
  }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

function mobileGeometry(flow, width, height) {
  const scale = MOBILE.view.w / width;
  const strokePx = Math.min(72, width * .18);
  const right = width + strokePx * .55, left = -strokePx * .55;
  const voteText = layoutBox(flow.querySelector('.c-step--vote .c-step__text'), flow);
  const vote = layoutBox(flow.querySelector('.c-step--vote .c-phone'), flow);
  const winText = layoutBox(flow.querySelector('.c-step--win .c-step__text'), flow);
  const win = layoutBox(flow.querySelector('.c-step--win .c-phone'), flow);
  const rewardText = layoutBox(flow.querySelector('.c-step--reward .c-step__text'), flow);
  const reward = layoutBox(flow.querySelector('.c-blob'), flow);
  if (![voteText, vote, winText, win, rewardText, reward].every(Boolean)) return null;
  // 글자 구간은 화면 밖으로 돌리고, 각 폰/이미지의 중앙에서만 리본을 안쪽으로 들인다.
  const points = [
    [right, -strokePx],
    [right, voteText.y + voteText.h + strokePx * .55],
    [vote.x + vote.w * .5, vote.y + vote.h * .5],
    [right, winText.y - strokePx * .6],
    [right, winText.y + winText.h + strokePx * .55],
    [win.x + win.w * .5, win.y + win.h * .5],
    [left, rewardText.y - strokePx * .6],
    [left, rewardText.y + rewardText.h + strokePx * .55],
    [reward.x + reward.w * .5, reward.y + reward.h * .55],
    [right, height + strokePx],
  ].map(([x, y]) => [x * scale, y * scale]);
  // 각 앵커의 수직 접선을 양쪽에서 공유한다. 반전·급격한 S자 접합 없이 부드럽게 잇는다.
  const handles = points.map((p, i) => {
    const before = i ? p[1] - points[i - 1][1] : Infinity;
    const after = i < points.length - 1 ? points[i + 1][1] - p[1] : Infinity;
    return Math.max(0, Math.min(before, after) * .42);
  });
  let d = `M${points[0].join(' ')}`;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    d += ` C${a[0]} ${a[1] + handles[i - 1]} ${b[0]} ${b[1] - handles[i]} ${b[0]} ${b[1]}`;
  }
  return {
    w: MOBILE.view.w, h: height * scale, tile: 1200 * scale, stroke: strokePx * scale,
    tailStart: (reward.y + reward.h * .55) * scale, paths: { C: d }, mobile: true,
  };
}

function buildTile(index, config, prefix) {
  const top = index * config.tile;
  const span = Math.min(config.tile, config.h - top);
  const svg = el('svg', {
    viewBox: `0 ${top} ${config.w} ${span}`,
    preserveAspectRatio: 'xMidYMin meet', focusable: 'false',
  });
  svg.style.top = `${top / config.h * 100}%`;
  svg.style.height = `calc(${span / config.h * 100}% + 1px)`;
  const gid = `${prefix}-grad-${index}`;
  const gradient = el('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: 0, y1: 0, x2: 0, y2: config.h });
  for (const [offset, cls] of STOPS) gradient.append(el('stop', { offset, class: cls }));
  const defs = el('defs');
  defs.append(gradient);
  svg.append(defs);
  const group = el('g', { fill: 'none', 'stroke-width': config.stroke, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
  const nodes = {};
  for (const [kind, d] of Object.entries(config.paths)) {
    nodes[kind] = el('path', { d, stroke: `url(#${gid})`, class: `c-line c-line--${kind.toLowerCase()}` });
  }
  if (!config.mobile) {
    // 교차하는 A의 면 안에서만 B 그림자를 보인다. B 전체에 붙던 잘라낸 테두리를 제거한다.
    const mid = `${prefix}-crossing-${index}`;
    const mask = el('mask', { id: mid, maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: config.w, height: 1200 });
    mask.append(el('path', { d: config.paths.A, fill: 'none', stroke: '#fff', 'stroke-width': config.stroke, 'stroke-linecap': 'round' }));
    defs.append(mask);
    nodes.shadow = el('path', { d: config.paths.B, transform: `translate(${SHADOW_OFFSET.join(' ')})`, class: 'c-line c-line--shadow' });
    const shadowWrap = el('g', { mask: `url(#${mid})` });
    shadowWrap.append(nodes.shadow);
    group.append(nodes.A, shadowWrap, nodes.B, nodes.C);
  } else group.append(nodes.C);
  svg.append(group);
  return { svg, nodes };
}

function show(path, visible, length, stroke) {
  if (visible <= 0) { path.style.visibility = 'hidden'; return; }
  path.style.visibility = '';
  path.style.strokeDasharray = visible >= length ? '' : `${visible} ${length + stroke}`;
  path.style.strokeDashoffset = '';
}

export function mountLines(container) {
  if (!container) return null;
  const flow = container.closest('.c-flow') || container.parentElement;
  const prefix = `c-line-${++instance}`;
  let config, tiles = [], lengths = {}, starts = {}, total = 1, keys = [];
  let lookup = [], flowTop = 0, unitScale = 1, last = 1, geometryKey = '';
  const api = { setProgress, resize, getProgressForY, getProgress: () => last, lengths: {}, els: {} };

  function setProgress(progress) {
    const p = clamp(Number.isFinite(progress) ? progress : 0);
    if (p === last && tiles.length && geometryKey) return;
    last = p;
    const drawn = p * total;
    for (const kind of keys) {
      const visible = clamp(drawn - starts[kind], 0, lengths[kind]);
      for (const tile of tiles) show(tile.nodes[kind], visible, lengths[kind], config.stroke);
    }
    if (!config.mobile) {
      const visible = clamp(drawn - starts.B - SHADOW_SKIP, 0, lengths.B - SHADOW_SKIP);
      for (const tile of tiles) {
        const path = tile.nodes.shadow;
        path.style.visibility = visible > 0 ? '' : 'hidden';
        path.style.strokeDasharray = `${visible} ${lengths.B * 2}`;
        path.style.strokeDashoffset = `${-SHADOW_SKIP}`;
      }
    }
  }

  function buildLookup() {
    const samples = [];
    for (const kind of keys) {
      const path = tiles[0].nodes[kind];
      const count = Math.max(2, Math.ceil(lengths[kind] / 16));
      for (let i = kind === keys[0] ? 0 : 1; i <= count; i++) {
        const distance = lengths[kind] * i / count;
        samples.push({ y: path.getPointAtLength(distance).y, distance: starts[kind] + distance });
      }
    }
    if (config.mobile) {
      // 경로는 화면 밖까지 연장하되 마지막 길이는 문서 끝에서 완성되도록 하단만 압축한다.
      const endY = samples[samples.length - 1].y;
      const tailStart = Math.min(config.tailStart, config.h - config.stroke);
      for (const sample of samples) {
        if (sample.y > tailStart) {
          sample.y = tailStart + (sample.y - tailStart) / (endY - tailStart) * (config.h - tailStart);
        }
      }
    } else {
      // 고리는 y가 되돌아간다. running-max plateau 대신 고리 전체를 명시적 마일스톤에 분산한다.
      const loopEnd = samples.find((s) => s.distance >= starts.B && s.y >= 1040) || samples[0];
      const firstY = samples[0].y;
      for (const sample of samples) {
        if (sample.distance > loopEnd.distance) break;
        sample.y = firstY + (loopEnd.y - firstY) * sample.distance / loopEnd.distance;
      }
    }
    lookup = [];
    let previousY = -Infinity;
    for (const sample of samples) {
      // 수치 오차만 정리한다. 모바일 곡선·고리 이후 구간은 y가 이미 단조 증가한다.
      const y = Math.max(previousY + .001, sample.y);
      lookup.push([y, sample.distance / total]);
      previousY = y;
    }
  }

  function getProgressForY(documentY) {
    if (!lookup.length) return 0;
    const y = (documentY - flowTop) / unitScale;
    if (y <= lookup[0][0]) return 0;
    if (y >= lookup[lookup.length - 1][0]) return 1;
    let low = 0, high = lookup.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (lookup[middle][0] < y) low = middle;
      else high = middle;
    }
    const a = lookup[low], b = lookup[high];
    return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
  }

  function resize() {
    const width = flow.clientWidth, height = flow.offsetHeight;
    if (!width || !height) return;
    flowTop = flow.getBoundingClientRect().top + window.scrollY;
    const mobile = window.matchMedia('(max-width: 767px)').matches;
    const next = mobile ? mobileGeometry(flow, width, height) : { ...VIEW, stroke: STROKE, paths: PATHS, mobile: false };
    if (!next) return;
    unitScale = width / next.w;
    const signature = `${next.w}|${next.h}|${next.stroke}|${JSON.stringify(next.paths)}`;
    if (signature === geometryKey) return;
    config = next;
    geometryKey = signature;
    tiles = Array.from({ length: Math.ceil(config.h / config.tile) }, (_, i) => buildTile(i, config, prefix));
    container.replaceChildren(...tiles.map((tile) => tile.svg));
    keys = Object.keys(config.paths);
    lengths = {}; starts = {}; total = 0;
    for (const kind of keys) {
      starts[kind] = total;
      lengths[kind] = tiles[0].nodes[kind].getTotalLength();
      total += lengths[kind];
    }
    buildLookup();
    api.lengths = { ...lengths, total };
    api.els = Object.fromEntries([...keys, ...(!config.mobile ? ['shadow'] : [])].map((kind) => [kind, tiles.map((tile) => tile.nodes[kind])]));
    const saved = last;
    last = -1;
    setProgress(saved);
  }

  resize();
  return api;
}
