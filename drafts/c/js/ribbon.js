// 리본: 일정한 굵기의 넓고 평평한 그라데이션 띠(단색 면, 그림자·광택 레이어 없음).
// 일정 굵기 stroke 타일을 유지한다. 선단이 블롭에 닿으면 이미지/무지개 윤곽선으로 이어진다.
// 선단이 걸친 타일만 dash를 다시 쓰고, 진행원은 scroll.js 하나다.
const SVG_NS = 'http://www.w3.org/2000/svg';
const TILE_DESKTOP = 560;   // 타일 높이(px): 모바일은 DPR3라 300으로 더 작게
const TILE_MOBILE = 300;
const SAMPLE = 10;          // lengthAtY 샘플 간격(px)

// 색: 브랜드 그라데이션 -> 라벤더(designer v3). path 시작 -> 끝 방향(userSpaceOnUse). --b1~b4 변수로 바꿀 수 있다.
const GRAD_STOPS = [
  [0, 'var(--b1, #FF9B63)'], [0.30, 'var(--b2, #FF6F8E)'], [0.65, 'var(--b3, #E96AB4)'], [1, 'var(--b4, #B99BF2)'],
];

// 데스크톱 중심선(상단 플로 박스 비율). 왼쪽 위에서 들어와 카드 뒤 대각선 -> 오른쪽 큰 턴
// -> 왼쪽으로 크게 쓸어내려 리워드 프레임에 안착. 진입 이후 중심선은 항상 화면 안, y는 단조 증가.
// 곡률 제약: 중심선 최소 곡률반경 >= 띠 반폭(0.12W) x 1.15. 더 좁히면 턴 안쪽 가장자리가 자기교차해 V자 홈이 생긴다.
// (현재 최소 약 0.147W — 왼쪽 위 꺾임 [0.26,0.21] 부근. 점을 옮기면 다시 확인)
const DESKTOP_POINTS = [
  [-0.07, 0.015], [0.12, 0.07], [0.18, 0.13], [0.26, 0.21],
  [0.64, 0.26], [0.80, 0.295], [0.87, 0.36], [0.70, 0.45], [0.36, 0.55], [0.17, 0.67],
];

const FLOW_RATIO0 = 3.2222;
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

function desktopGeometry(root, origin, W, H) {
  const stroke = clamp(W * 0.24, 240, 560);   // style.css --ribbon-w 와 동일
  const flow = boxOf(root.querySelector('.c-flow__box'), origin);
  const reward = boxOf(root.querySelector('[data-reward]') || root.querySelector('[data-reward-frame]'), origin);   // 씬 기준(프레임은 진입 변형이 걸려 측정 부적합)
  if (!flow || !reward) return null;
  const pts = DESKTOP_POINTS.map(([x, y]) => [x * W, y * FLOW_RATIO0 * W]);   // y는 이전 박스 비율(3.2222) 기준 절대 위치 — 박스를 줄여도 앞 구간 경로 유지
  // 태블릿은 최소 굵기 240px 때문에 03 본문까지 띠가 걸친다. 목업/설명은 고정하고 왼쪽 레인만 좁힌다.
  const compact = innerWidth >= 768 && innerWidth < 1280;
  if (compact) { pts[pts.length - 2][0] = W * .12; pts[pts.length - 1][0] = W * .02; }
  pts.push([W * (compact ? .05 : .19), reward.y - stroke * 0.3]);
  pts.push([reward.x + reward.w * .5, reward.y + reward.h * .55]);
  return finish(pts, smoothCommands(pts), { stroke, tailStart: Infinity, pad: Math.ceil(stroke * 0.6) });
}

// 모바일: 같은 S를 투표폰 -> 카드 -> 두 번째 정지점 -> 리워드 앵커 위에 얹는다. 턴은 x 0.12W / 0.88W.
function mobileGeometry(root, origin, W, H) {
  const stroke = W * 0.26;   // style.css 모바일 --ribbon-w(26vw)와 동일
  const right = W * 0.88, left = W * 0.12;
  const phones = root.querySelectorAll('[data-phone]');
  const stops = root.querySelectorAll('[data-stop]');
  const vote = boxOf(phones[0], origin);
  const cards = boxOf(root.querySelector('[data-cards]'), origin);
  const stop2 = boxOf(stops[1], origin) || boxOf(phones[1], origin);
  const reward = boxOf(root.querySelector('[data-reward]') || root.querySelector('[data-reward-frame]'), origin);
  if (![vote, cards, reward].every(Boolean)) return null;
  const cy = (b) => b.y + b.h * 0.5, cx = (b) => b.x + b.w * 0.5;
  const raw = [
    [-W * 0.1, cy(vote) * 0.12],                  // 왼쪽 위에서만 진입
    [Math.max(cx(vote), W * 0.36), cy(vote) * 1.05],
    [right, cy(cards)],
    stop2 ? [left, stop2.y + stop2.h * 0.5] : [left, cy(cards) + stroke * 3],
  ];
  // y가 거꾸로 가면 선이 접힌다. 최소 간격을 강제해 단조 증가로 보정한다.
  const points = [];
  for (const p of raw) {
    const prev = points[points.length - 1];
    points.push(prev && p[1] < prev[1] + stroke * 1.8 ? [p[0], prev[1] + stroke * 1.8] : p);
  }
  points.push([reward.x + reward.w * .5, reward.y + reward.h * .6]);
  return finish(points, smoothCommands(points), { stroke, mobile: true, tailStart: Infinity, pad: Math.ceil(stroke * 0.6) });
}

// 리본 중심선이 블롭(#reward-shape) 안으로 처음 들어가는 길이. 씬(변형 없음) 박스 기준으로 viewBox 좌표에 대응시킨다.
// 둥근 선단의 반폭이 외곽에 닿을 때부터 이미지/무지개색을 펼친다.
function findContact(geo, root, origin) {
  const scene = root.querySelector('[data-reward]');
  const shape = document.querySelector('#reward-shape path');
  if (!scene || !shape) return null;
  const sr = scene.getBoundingClientRect();
  const sx = sr.left - origin.left, sy = sr.top - origin.top, sw = scene.offsetWidth, sh = scene.offsetHeight;
  if (!sw || !sh) return null;
  const svg = el('svg', { viewBox: '0 0 1709 967', width: 1, height: 1, 'aria-hidden': 'true' });
  svg.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
  const blob = el('path', { d: shape.getAttribute('d') });
  const line = el('path', { d: geo.d });
  svg.append(blob, line);
  document.body.append(svg);
  let found = null;
  try {
    const len = line.getTotalLength();
    for (let l = 0; l <= len; l += 4) {
      const p = line.getPointAtLength(l);
      if (blob.isPointInFill(new DOMPoint((p.x - sx) / sw * 1709, (p.y - sy) / sh * 967))) {
        // edge: 접점에서 블롭 둘레 위 가장 가까운 점의 길이 비율(0~1) — 테두리 드로잉 시작점
        let edge = 0, ring = null;
        try {
          const bl = blob.getTotalLength(), px = (p.x - sx) / sw * 1709, py = (p.y - sy) / sh * 967;
          let best = Infinity, distance = 0;
          const points = [], distances = [];
          for (let i = 0; i <= 240; i++) {
            const q = blob.getPointAtLength(bl * i / 240);
            if (i) distance += Math.hypot((q.x - points[i - 1].x) * sw / 1709, (q.y - points[i - 1].y) * sh / 967);
            points.push({ x: q.x, y: q.y }); distances.push(distance);
            const dd = ((q.x - px) * sw / 1709) ** 2 + ((q.y - py) * sh / 967) ** 2;
            if (dd < best) { best = dd; edge = i; }
          }
          let entry = distances[edge], ex = points[edge].x, ey = points[edge].y;
          best = Infinity;
          for (let i = 1; i < points.length; i++) {
            const a = points[i - 1], b = points[i], dx = (b.x - a.x) * sw / 1709, dy = (b.y - a.y) * sh / 967;
            const t = clamp((((px - a.x) * sw / 1709) * dx + ((py - a.y) * sh / 967) * dy) / (dx * dx + dy * dy || 1), 0, 1);
            const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
            const dd = ((x - px) * sw / 1709) ** 2 + ((y - py) * sh / 967) ** 2;
            if (dd < best) { best = dd; ex = x; ey = y; entry = distances[i - 1] + (distances[i] - distances[i - 1]) * t; }
          }
          ring = { points, distances, total: distance, entry, scaleX: sw / 1709, scaleY: sh / 967 };
          edge = entry / distance;
          p.x = sx + ex / 1709 * sw; p.y = sy + ey / 967 * sh;
        } catch { /* 둘레 계산 실패 -> 0 */ }
        const radiusPx = ring ? Math.max(...ring.points.map(q => Math.hypot(sx + q.x / 1709 * sw - p.x, sy + q.y / 967 * sh - p.y))) + 2 : Math.hypot(sw, sh);
        found = { len: Math.max(0, l - geo.stroke * .5), edge, ring,
          radiusPx, radius: radiusPx / (Math.hypot(sw, sh) / Math.SQRT2) * 100,
          ox: clamp((p.x - sx) / sw, 0, 1), oy: clamp((p.y - sy) / sh, 0, 1) };
        break;
      }
    }
  } catch { /* isPointInFill 미지원 -> 연출 없이 완성 상태 */ }
  svg.remove();
  return found;
}

export function mountRibbon(container) {
  if (!container) return null;
  const root = container.closest('.c-flow') || container.parentElement;
  const mobileQuery = matchMedia('(max-width: 767px)');
  let tiles = [], total = 1, drawn = 0, written = -1, key = '';
  let ys = [], lens = [], rys = [], boxTop = 0, visible = true, reach = 0;
  let onVisible = null;
  let launch = null;     // U 착지점 { len, x, y(박스 기준 px) }
  let startLen = 0;      // 리본이 보이기 시작하는 길이(0 = 처음부터). 앞쪽 꼬리는 dashoffset으로 가린다
  let capLen = Infinity;   // 보이는 선단 상한(U가 선 뒤에서 물들이는 동안 자연 선단을 눌러 둔다)
  let pxs = [], pys = [], strokeW = 0;   // 중심선 샘플(착지 이후 U가 선을 따라 내려가는 데 쓴다)
  let contact = null;   // 리본이 전광판 블롭 가장자리에 닿는 지점 { len, ox, oy(씬 기준 0~1) }
  const api = {
    get contact() { return contact; },
    get launch() { return launch; },
    get stroke() { return strokeW; },
    pointAtLength, setCap,
    setStart, setReveal,
    get total() { return total; },
    get boxTop() { return boxTop; },
    get drawn() { return drawn; },
    resize, setDrawn, lengthAtY, destroy,
    set onVisible(fn) { onVisible = fn; },
  };

  let uid = 0;
  function build(geo, W, H) {
    const w = geo.stroke;
    reach = w * 0.5 + 2;                                      // 타일 상태 판정 여유(띠 반폭 + 둥근 캡)
    const pad = geo.pad;
    // 박스 문서 위치(boxTop)가 소수라 타일 경계도 소수 픽셀에 걸린다. 경계를 문서 정수 px에 맞추면
    // 맞닿은 두 타일의 경계가 같은 기기 픽셀로 스냅돼 겹침 없이 이어진다(겹침 구간 가장자리 AA 이중 합성 제거).
    const snap = Math.round(boxTop) - boxTop;
    const top0 = Math.floor(Math.min(0, geo.minY - w)) + snap;
    const bottom = Math.ceil(Math.max(H, geo.maxY + w * 1.2)) + snap;
    const TILE = geo.mobile ? TILE_MOBILE : TILE_DESKTOP;
    const count = Math.max(1, Math.ceil((bottom - top0) / TILE));
    const group = ++uid;
    tiles = Array.from({ length: count }, (_, i) => {
      const top = top0 + i * TILE;
      const span = Math.min(TILE, Math.round(bottom - top));   // 정수 높이(snap 덧셈의 부동소수 오차 정리)
      // viewBox를 쓰지 않는다: 비정수 DPR에서 박스가 기기 픽셀로 스냅되면 viewBox 배율(meet)이 타일마다 미세하게 달라져
      // 띠 가장자리가 이음새에서 어긋난다. 1:1 사용자 좌표 + translate로 모든 타일이 같은 좌표를 그린다.
      const svg = el('svg', { width: W + pad * 2, height: span, focusable: 'false', 'aria-hidden': 'true' });
      const layer = el('g', { transform: `translate(${pad} ${-top})` });
      Object.assign(svg.style, { position: 'absolute', left: `${-pad}px`, top: `${top}px`, width: `${W + pad * 2}px`, height: `${span}px`, display: 'block' });
      // 본색: 위에서 아래로 브랜드 그라데이션 -> 라벤더. 타일 고유 id.
      const gid = `c-rg-${group}-${i}`;
      const grad = el('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: round(geo.start[0]), y1: round(geo.start[1]), x2: round(geo.end[0]), y2: round(geo.end[1]) });
      for (const [offset, color] of GRAD_STOPS) grad.append(el('stop', { offset, style: `stop-color:${color}` }));
      const defs = el('defs');
      defs.append(grad);
      const body = el('path', { d: geo.d, fill: 'none', stroke: `url(#${gid})`, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      body.style.visibility = 'hidden';   // 첫 setDrawn 전에 완성 상태로 번쩍이지 않게
      layer.append(body);
      svg.append(defs, layer);
      return { svg, paths: [body], t0: top, t1: top + span, state: '' };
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
    // 착지점(launch): 중심선이 처음으로 x >= xMin 에 드는 길이. 히어로의 젤리 U가 여기 내려앉고, 리본은 이 길이부터 보인다(setStart).
    const xMin = container.clientWidth * (mobileQuery.matches ? -1e9 : 0.12);
    launch = null;
    pxs = []; pys = []; strokeW = geo.stroke;
    for (let i = 0; i <= count; i++) {
      const len = total * i / count;
      const q = path.getPointAtLength(len);
      sy.push(q.y);
      pxs.push(q.x); pys.push(q.y);
      sl.push(len);
      if (!launch && q.x >= xMin) launch = { len, x: q.x, y: q.y };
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

  // 선단이 걸친 타일만 dash를 쓴다. 위=완성 고정, 아래=hidden.
  function flush() {
    const len = clamp(Math.min(drawn, capLen), 0, total);
    if (Math.abs(len - written) < 0.1 && len !== 0 && len !== total) return;
    written = len;
    const a = clamp(startLen, 0, total);
    const tip = a > 0 && len <= a + 0.5 ? -Infinity : yAtLength(len);
    for (const tile of tiles) {
      const state = tip === -Infinity || tip <= tile.t0 - reach ? 'empty'
        : tip >= tile.t1 + reach ? (a > 0 ? 'fulla' : 'full') : 'dash';
      if (state === 'empty') {
        if (tile.state === 'empty') continue;
        for (const p of tile.paths) p.style.visibility = 'hidden';
      } else if (state === 'full') {
        if (tile.state === 'full') continue;
        for (const p of tile.paths) { p.style.visibility = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }
      } else {
        // 보이는 구간 [a, b]: dash 길이 b-a, 오프셋 -a (a 앞쪽은 gap에 걸려 가려진다). a=0이면 기존 동작과 같다
        const b = state === 'fulla' ? total : len;
        const dash = `${(b - a).toFixed(2)} ${(total * 2).toFixed(2)}`, off = `${(-a).toFixed(2)}`;
        for (const p of tile.paths) { p.style.visibility = ''; p.style.strokeDasharray = dash; p.style.strokeDashoffset = off; }
      }
      tile.state = state;
    }
  }

  // 리본이 보이기 시작하는 길이(= U 착지점). 0이면 처음부터
  function setStart(len) {
    const next = Math.max(0, len || 0);
    if (Math.abs(next - startLen) < 0.5) return;
    startLen = next; written = -1;
    tiles.forEach((t) => { t.state = ''; });
    if (visible) flush();
  }
  // 길이 -> 중심선 좌표(박스 기준 px)
  function pointAtLength(len) {
    if (!pxs.length) return null;
    const t = clamp(len / total, 0, 1) * (pxs.length - 1), i = Math.min(pxs.length - 2, Math.floor(t)), f = t - i;
    return { x: pxs[i] + (pxs[i + 1] - pxs[i]) * f, y: pys[i] + (pys[i + 1] - pys[i]) * f };
  }
  // 보이는 선단 상한(Infinity = 제한 없음)
  function setCap(len) {
    const next = len == null ? Infinity : len;
    if (Math.abs(next - capLen) < 0.5 || (next === Infinity && capLen === Infinity)) return;
    capLen = next; written = -1;
    if (visible) flush();
  }
  // 컨테이너 불투명도(착지 직후 번져 나오는 느낌). 1이면 속성 제거
  let revealKey = -1;
  function setReveal(v) {
    const q = Math.round(clamp(v, 0, 1) * 100) / 100;
    if (q === revealKey) return;
    revealKey = q;
    container.style.opacity = q >= 1 ? '' : String(q);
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
    const next = `${W}|${H}|${geo.stroke}|${geo.d}|${(Math.round(boxTop) - boxTop).toFixed(2)}`;   // 스냅 오프셋이 바뀌면 재빌드
    if (next === key) return;
    key = next;
    build(geo, W, H);
    buildLookup(geo, H);
    contact = findContact(geo, root, rect);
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
  // 리사이즈는 scroll.js의 측정 패스 한 곳에서만 수행(중복 ResizeObserver 제거).
  function destroy() { io?.disconnect(); }
  resize();
  return api;
}
