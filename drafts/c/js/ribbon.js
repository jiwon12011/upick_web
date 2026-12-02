// 리본: 일정 굵기의 3D 튜브. 새로 그린 중심선 1개를 같은 path 3겹(그림자 / 본색 그라데이션 / 하이라이트)으로 그린다.
// 진행은 3겹 모두 stroke-dashoffset으로 동기화한다(마스크·가변 폭 없음, blur 없음).
// paint 최적화: 세로 타일로 나누고, 선단이 걸친 타일만 dash를 다시 쓴다(위쪽 타일은 완성 고정, 아래쪽은 hidden).
const SVG_NS = 'http://www.w3.org/2000/svg';
const TILE_DESKTOP = 560;   // 타일 높이(px): 모바일은 DPR3라 300으로 더 작게
const TILE_MOBILE = 300;
const SAMPLE = 10;          // lengthAtY 샘플 간격(px)

// 튜브 3겹: 굵기 비율(굵기 w 대비)과 y 오프셋 비율. 그림자는 아래, 하이라이트는 위로 어긋난다.
// designer v3: 그림자 rgba(150,40,100,.40) +7(데스크톱 84) / +4(모바일 44), 하이라이트 흰 .5 폭 .28W, y −15 / −8.
const SHADOW = { width: 1, dy: 0.083, color: '#962864', opacity: 0.40 };
const HILITE = { width: 0.28, dy: -0.18, color: '#ffffff', opacity: 0.50 };
// 하이라이트 위의 더 가늘고 밝은 광택 한 줄(약간의 3D 느낌 보강). 선단 타일만 늘어나므로 paint 비용은 미미하다.
const GLINT = { width: 0.10, dy: -0.21, color: '#ffffff', opacity: 0.70 };

// 색: 브랜드 그라데이션 -> 라벤더(designer v3). path 시작 -> 끝 방향(userSpaceOnUse). --b1~b4 변수로 바꿀 수 있다.
const GRAD_STOPS = [
  [0, 'var(--b1, #FF9B63)'], [0.30, 'var(--b2, #FF6F8E)'], [0.65, 'var(--b3, #E96AB4)'], [1, 'var(--b4, #B99BF2)'],
];

// 데스크톱 중심선(박스 비율). 왼쪽 화면 밖(세로 중간쯤)에서 들어와 오른쪽 헤어핀(카드 뒤) -> 왼쪽 S자 ->
// 오른쪽 아래(리워드 쪽)로 빠진다. y 단조 증가.
const DESKTOP_POINTS = [
  [-0.14, 0.085], [0.07, 0.105], [0.29, 0.185], [0.67, 0.225], [0.91, 0.29],
  [0.94, 0.37], [0.83, 0.47], [0.63, 0.52], [0.29, 0.54], [0.07, 0.60],
  [0.02, 0.69], [0.15, 0.76], [0.48, 0.80], [0.83, 0.85], [1.1, 0.935],
];

const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};
const round = (v) => Math.round(v * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// 점들을 지나는 Catmull-Rom 곡선 -> 3차 베지어 명령 배열(점 i -> i+1 한 구간 = 명령 하나)
// vertical: 접선을 수직으로 고정할 점 인덱스들(리워드 꼬리의 세로 구간).
function smoothCommands(points, tension = 0.5, vertical = []) {
  const tan = (k) => {
    const a = points[k - 1] || points[k], b = points[k + 1] || points[k];
    return vertical.includes(k) ? [0, b[1] - a[1]] : [b[0] - a[0], b[1] - a[1]];
  };
  const cmds = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i], p2 = points[i + 1], t1 = tan(i), t2 = tan(i + 1);
    const c1 = [p1[0] + t1[0] * tension / 3, p1[1] + t1[1] * tension / 3];
    const c2 = [p2[0] - t2[0] * tension / 3, p2[1] - t2[1] * tension / 3];
    cmds.push(` C${round(c1[0])} ${round(c1[1])} ${round(c2[0])} ${round(c2[1])} ${round(p2[0])} ${round(p2[1])}`);
  }
  return cmds;
}

// 박스 기준 좌표(px)로 요소 위치를 읽는다.
function boxOf(node, origin) {
  if (!node) return null;
  const r = node.getBoundingClientRect();
  return { x: r.left - origin.left, y: r.top - origin.top, w: r.width, h: r.height };
}

function finish(points, cmds, extra) {
  const head = `M${round(points[0][0])} ${round(points[0][1])}`;
  const ys = points.map((p) => p[1]);
  return { head, cmds, d: head + cmds.join(''), start: points[0], end: points[points.length - 1], minY: Math.min(...ys), maxY: Math.max(...ys), ...extra };
}

// 리워드 꼬리: 프레임 왼쪽 옆을 따라 내려오다 ¼원으로 휘어, 프레임 왼쪽 가장자리 세로 중앙으로 수평에 가깝게 들어가 뒤(프레임 z 위)로 숨는다.
// 프레임 위쪽에는 줄기가 남지 않는다(세로 구간은 프레임 옆에만 있다). 공간이 모자라면 null.
// 반환: { pts, vertical } — pts는 [세로 시작, 세로 끝, 호 중간, 가장자리(수평), 프레임 안쪽]
function tailPoints(frame, stroke, prevY) {
  const edge = frame.x, cy = frame.y + frame.h / 2;
  const xc = Math.max(stroke * 0.7, edge - stroke * 1.1);   // 프레임 옆 세로 구간 중심 x
  const R = Math.max(stroke * 1.1, edge - xc);               // 휘는 반경: 가장자리에서 수평이 되게
  const y2 = cy - R;
  const y1 = Math.max(prevY + stroke * 1.5, y2 - 220);
  if (y2 < y1 + stroke) return null;
  return {
    pts: [[xc, y1], [xc, y2], [xc + R * 0.707, cy - R * 0.293], [xc + R, cy], [xc + R + 90, cy]],
    vertical: [0, 1],
  };
}

function desktopGeometry(root, origin, W, H) {
  const stroke = 84;   // 고정 굵기(designer v3)
  let pts = DESKTOP_POINTS.map(([x, y]) => [x * W, y * H]);
  let vertical = [];
  // 리워드 프레임([data-ribbon-tail])이 있으면 왼쪽 S자 뒤로 꼬리가 프레임 옆에서 휘어 들어간다.
  // 없거나 공간이 모자라면 기본 출구(오른쪽 아래)를 유지한다.
  const frame = boxOf(root.querySelector('[data-ribbon-tail]'), origin);
  const lastKeep = 11;   // DESKTOP_POINTS[11] = [.15, .76]
  const tail = frame && tailPoints(frame, stroke, pts[lastKeep][1]);
  if (tail) {
    pts = pts.slice(0, lastKeep + 1).concat(tail.pts);
    vertical = tail.vertical.map((i) => i + lastKeep + 1);
  }
  return finish(pts, smoothCommands(pts, 0.5, vertical), { stroke, tailStart: Infinity, pad: Math.ceil(W * 0.16) });
}

// 모바일: 실제 앵커(투표폰·카드·점2·1위폰·리워드 프레임)에서 경로를 만든다. 앵커의 수직 접선을 공유하고, 꼬리는 ¼원으로 휘어 들어간다.
function mobileGeometry(root, origin, W, H) {
  const stroke = 44;   // 고정 굵기(designer v3)
  const right = W + stroke * 0.55, left = -stroke * 0.55;
  const phones = root.querySelectorAll('[data-phone]');
  const stops = root.querySelectorAll('[data-stop]');
  const vote = boxOf(phones[0], origin);
  const win = boxOf(phones[1], origin);
  const cards = boxOf(root.querySelector('[data-cards]'), origin);
  const stop2 = boxOf(stops[1], origin);
  const frame = boxOf(root.querySelector('[data-ribbon-tail]'), origin);
  if (![vote, win, cards].every(Boolean)) return null;
  const cy = (b) => b.y + b.h * 0.5, cx = (b) => b.x + b.w * 0.5;
  const raw = [
    [-stroke * 1.2, cy(vote) * 0.5],              // 왼쪽 화면 밖에서 진입
    [cx(vote), cy(vote)],
    [right, cy(cards)],
    stop2 ? [left, stop2.y + stop2.h * 0.5] : null,
    [cx(win), cy(win)],
  ].filter(Boolean);
  // y가 거꾸로 가면 선이 접힌다. 최소 간격을 강제해 단조 증가로 보정한다.
  const points = [];
  for (const p of raw) {
    const prev = points[points.length - 1];
    points.push(prev && p[1] < prev[1] + stroke ? [p[0], prev[1] + stroke] : p);
  }
  const nA = points.length;
  let tail = frame && tailPoints(frame, stroke, points[nA - 1][1]);
  // 꼬리: 프레임이 없거나 공간이 모자라면 오른쪽 아래로 빠진다
  if (!tail) {
    const exit = [right, Math.max(H, points[nA - 1][1] + stroke * 4) + stroke * 2];
    points.push(exit);
  } else points.push(...tail.pts);
  // 접선: 앵커·세로 구간은 수직(이웃 간격의 .42), 호 구간은 Catmull
  const vertIdx = new Set(Array.from({ length: nA + (tail ? 2 : 1) }, (_, i) => i));
  const tangent = points.map((p, i) => {
    if (vertIdx.has(i)) {
      const before = i ? p[1] - points[i - 1][1] : Infinity;
      const after = i < points.length - 1 ? points[i + 1][1] - p[1] : Infinity;
      return [0, 3 * Math.max(0, Math.min(before, after) * 0.42)];
    }
    const a = points[i - 1] || p, b = points[i + 1] || p;
    return [(b[0] - a[0]) * 0.5, (b[1] - a[1]) * 0.5];
  });
  const cmds = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], ta = tangent[i - 1], tb = tangent[i];
    cmds.push(` C${round(a[0] + ta[0] / 3)} ${round(a[1] + ta[1] / 3)} ${round(b[0] - tb[0] / 3)} ${round(b[1] - tb[1] / 3)} ${round(b[0])} ${round(b[1])}`);
  }
  return finish(points, cmds, { stroke, mobile: true, tailStart: tail ? Infinity : points[nA - 1][1] + stroke * 2, pad: Math.ceil(stroke * 1.6) });
}

export function mountRibbon(container) {
  if (!container) return null;
  const root = container.closest('.c-flow') || container.parentElement;
  const mobileQuery = matchMedia('(max-width: 767px)');
  let tiles = [], total = 1, drawn = 0, written = -1, key = '';
  let ys = [], lens = [], rys = [], boxTop = 0, visible = true, reach = 0;
  let onVisible = null;
  const api = {
    get total() { return total; },
    get boxTop() { return boxTop; },
    get drawn() { return drawn; },
    resize, setDrawn, lengthAtY, destroy,
    set onVisible(fn) { onVisible = fn; },
  };

  let uid = 0;
  function build(geo, W, H) {
    const w = geo.stroke;
    reach = w * (0.5 + SHADOW.dy) + 2;                        // 타일 상태 판정 여유(그림자 오프셋 포함)
    const pad = geo.pad;
    const top0 = Math.floor(Math.min(0, geo.minY - w));
    const bottom = Math.ceil(Math.max(H, geo.maxY + w * 1.2));
    const TILE = geo.mobile ? TILE_MOBILE : TILE_DESKTOP;
    const count = Math.max(1, Math.ceil((bottom - top0) / TILE));
    const group = ++uid;
    tiles = Array.from({ length: count }, (_, i) => {
      const top = top0 + i * TILE;
      const span = Math.min(TILE, bottom - top) + 1;   // 타일 경계 이음새 1px 겹침
      const svg = el('svg', { viewBox: `${-pad} ${top} ${W + pad * 2} ${span}`, focusable: 'false', 'aria-hidden': 'true' });
      Object.assign(svg.style, { position: 'absolute', left: `${-pad}px`, top: `${top}px`, width: `${W + pad * 2}px`, height: `${span}px`, display: 'block' });
      // 본색: 위에서 아래로 브랜드 그라데이션 -> 라벤더. 타일 고유 id.
      const gid = `c-rg-${group}-${i}`;
      const grad = el('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: round(geo.start[0]), y1: round(geo.start[1]), x2: round(geo.end[0]), y2: round(geo.end[1]) });
      for (const [offset, color] of GRAD_STOPS) grad.append(el('stop', { offset, style: `stop-color:${color}` }));
      const defs = el('defs');
      defs.append(grad);
      const layer = (stroke, width, dy, extra = {}) => {
        const p = el('path', { d: geo.d, fill: 'none', stroke, 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', transform: `translate(0 ${round(dy)})`, ...extra });
        p.style.visibility = 'hidden';   // 첫 setDrawn 전에 완성 상태로 번쩍이지 않게
        return p;
      };
      const shadow = layer(SHADOW.color, w * SHADOW.width, w * SHADOW.dy, { 'stroke-opacity': SHADOW.opacity });
      const body = layer(`url(#${gid})`, w, 0);
      const hilite = layer(HILITE.color, w * HILITE.width, w * HILITE.dy, { 'stroke-opacity': HILITE.opacity });
      const glint = layer(GLINT.color, w * GLINT.width, w * GLINT.dy, { 'stroke-opacity': GLINT.opacity });
      svg.append(defs, shadow, body, hilite, glint);
      return { svg, paths: [shadow, body, hilite, glint], t0: top, t1: top + span, state: '' };
    });
    container.replaceChildren(...tiles.map((t) => t.svg));
  }

  function buildLookup(geo, H) {
    // 샘플링용 path(렌더되지 않는 중심선). 길이·y 룩업만 만든다.
    const path = el('path', { d: geo.d });
    tiles[0].svg.append(path);
    total = path.getTotalLength();
    const count = Math.max(2, Math.ceil(total / SAMPLE));
    const sy = [], sl = [];
    for (let i = 0; i <= count; i++) {
      const len = total * i / count;
      sy.push(path.getPointAtLength(len).y);
      sl.push(len);
    }
    path.remove();
    // 타일 판정용 원본 y(압축 전). 수치 오차 정리: 단조 증가
    rys = []; let prevRaw = -Infinity;
    for (const y of sy) { prevRaw = Math.max(prevRaw + 0.001, y); rys.push(prevRaw); }
    // 모바일: 경로는 화면 밖까지 연장하되 완성 길이는 박스 끝에서 도달하도록 하단만 압축
    if (Number.isFinite(geo.tailStart)) {
      const endY = sy[sy.length - 1], start = Math.min(geo.tailStart, H - geo.stroke);
      if (endY > start) for (let i = 0; i < sy.length; i++) if (sy[i] > start) sy[i] = start + (sy[i] - start) / (endY - start) * (H - start);
    }
    ys = []; lens = [];
    let prev = -Infinity;
    for (let i = 0; i < sy.length; i++) {
      const y = Math.max(prev + 0.001, sy[i]);
      ys.push(y); lens.push(sl[i]); prev = y;
    }
  }

  // 문서 y -> 해당 높이까지 그려져야 할 길이(px)
  function lengthAtY(docY) {
    if (!ys.length) return 0;
    const y = docY - boxTop;
    if (y <= ys[0]) return 0;
    const last = ys.length - 1;
    if (y >= ys[last]) return total;
    let lo = 0, hi = last;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ys[mid] < y) lo = mid; else hi = mid; }
    return lens[lo] + (lens[hi] - lens[lo]) * (y - ys[lo]) / (ys[hi] - ys[lo]);
  }
  // 그려진 길이 -> 선단의 (원본) y
  function yAtLength(len) {
    const last = lens.length - 1;
    if (len <= 0) return -Infinity;
    if (len >= total) return Infinity;
    const i = clamp(Math.floor(len / total * last), 0, last - 1);
    return rys[i] + (rys[i + 1] - rys[i]) * ((len - lens[i]) / (lens[i + 1] - lens[i] || 1));
  }

  // 선단이 걸친 타일만 3겹 dash를 같이 쓴다. 위=완성 고정(1회), 아래=hidden(1회).
  function flush() {
    const len = clamp(drawn, 0, total);
    if (Math.abs(len - written) < 0.1 && len !== 0 && len !== total) return;
    written = len;
    const tip = yAtLength(len);
    for (const tile of tiles) {
      const state = tip === -Infinity || tip <= tile.t0 - reach ? 'empty'
        : tip >= tile.t1 + reach ? 'full' : 'dash';
      if (state === 'empty') {
        if (tile.state === 'empty') continue;
        for (const p of tile.paths) p.style.visibility = 'hidden';
      } else if (state === 'full') {
        if (tile.state === 'full') continue;
        for (const p of tile.paths) { p.style.visibility = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }
      } else {
        const dash = `${total}`, off = `${(total - len).toFixed(2)}`;
        for (const p of tile.paths) { p.style.visibility = ''; p.style.strokeDasharray = dash; p.style.strokeDashoffset = off; }
      }
      tile.state = state;
    }
  }

  function setDrawn(len) {
    drawn = len;
    if (visible) flush();
  }

  function resize() {
    const rect = container.getBoundingClientRect();
    const W = Math.round(container.clientWidth), H = Math.round(container.clientHeight);
    if (!W || !H) return;
    boxTop = rect.top + window.scrollY;
    const geo = mobileQuery.matches ? mobileGeometry(root, rect, W, H) : desktopGeometry(root, rect, W, H);
    if (!geo) return;
    const next = `${W}|${H}|${geo.stroke}|${geo.d}`;
    if (next === key) return;
    key = next;
    build(geo, W, H);
    buildLookup(geo, H);
    written = -1;
    flush();
  }

  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) { written = -1; tiles.forEach((t) => { t.state = ''; }); flush(); onVisible?.(); }
    }, { rootMargin: '300px 0px' })
    : null;
  io?.observe(container);
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => resize()) : null;
  ro?.observe(container);

  function destroy() { io?.disconnect(); ro?.disconnect(); }
  resize();
  return api;
}
