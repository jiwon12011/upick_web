// 리본: 일정한 굵기의 넓고 평평한 그라데이션 띠(단색 면, 그림자·광택 레이어 없음).
// 진행은 stroke-dashoffset 하나로 그린다(마스크·가변 폭 없음, blur 없음).
// paint 최적화: 세로 타일로 나누고, 선단이 걸친 타일만 dash를 다시 쓴다(위쪽 타일은 완성 고정, 아래쪽은 hidden).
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
const DESKTOP_POINTS = [
  [-0.05, 0.02], [0.12, 0.07], [0.38, 0.14], [0.64, 0.20],
  [0.82, 0.27], [0.86, 0.35], [0.70, 0.45], [0.36, 0.55], [0.17, 0.67],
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
  pts.push([W * 0.19, reward.y - stroke * 0.3]);
  pts.push([reward.x + reward.w * .5, reward.y + reward.h * .55]);   // 끝: 보이지 않는 안쪽(entry 이후 길이는 이미지 펼침·테두리 스크롤 구간)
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

// 리본 중심선이 블롭(#reward-shape) 안으로 처음 들어가는 지점(entry). 씬(변형 없음) 박스 기준으로 viewBox 좌표에 대응시킨다.
// 반환: len(entry 길이) · edge(그 점에 가장 가까운 윤곽 둘레 비율 0~1) · E(그 윤곽점, 컨테이너 px) · color(entry의 리본 색) · ox/oy(씬 0~1)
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
    for (let l = 0; l <= len; l += 2) {
      const p = line.getPointAtLength(l);
      const px = (p.x - sx) / sw * 1709, py = (p.y - sy) / sh * 967;
      if (!blob.isPointInFill(new DOMPoint(px, py))) continue;
      let edge = 0, E = [p.x, p.y];
      try {
        const bl = blob.getTotalLength();
        let best = Infinity;
        for (let k = 0; k <= bl; k += bl / 360) {
          const q = blob.getPointAtLength(k), dd = (q.x - px) ** 2 + (q.y - py) ** 2;
          if (dd < best) { best = dd; edge = k / bl; E = [sx + q.x / 1709 * sw, sy + q.y / 967 * sh]; }
        }
      } catch { /* 둘레 계산 실패 -> 0 */ }
      // 리본 그라데이션(시작->끝 투영)에서 entry 지점의 색
      const vx = geo.end[0] - geo.start[0], vy = geo.end[1] - geo.start[1];
      const u = clamp(((p.x - geo.start[0]) * vx + (p.y - geo.start[1]) * vy) / (vx * vx + vy * vy || 1), 0, 1);
      found = { len: l, sw, edge, E, color: colorAt(u), ox: clamp((p.x - sx) / sw, 0, 1), oy: clamp((p.y - sy) / sh, 0, 1) };
      break;
    }
  } catch { /* isPointInFill 미지원 -> 연출 없이 완성 상태 */ }
  svg.remove();
  return found;
}

const HEX = ['#FF9B63', '#FF6F8E', '#E96AB4', '#B99BF2'];   // GRAD_STOPS 기본색(--b1~b4 무시: 이음색 보간용)
function colorAt(u) {
  const offs = [0, 0.30, 0.65, 1], rgb = HEX.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  let k = 0; while (k < 2 && u > offs[k + 1]) k++;
  const f = clamp((u - offs[k]) / (offs[k + 1] - offs[k]), 0, 1);
  return '#' + rgb[k].map((c, i) => Math.round(c + (rgb[k + 1][i] - c) * f).toString(16).padStart(2, '0')).join('');
}

export function mountRibbon(container) {
  if (!container) return null;
  const root = container.closest('.c-flow') || container.parentElement;
  const mobileQuery = matchMedia('(max-width: 767px)');
  let tiles = [], total = 1, drawn = 0, written = -1, key = '';
  let ys = [], lens = [], rys = [], boxTop = 0, visible = true, reach = 0;
  let onVisible = null;
  let contact = null;   // 리본이 전광판 블롭 가장자리에 닿는 지점 { len, ox, oy(씬 기준 0~1) }
  let bodyEnd = Infinity, taper = null;   // 본체는 entry-테이퍼길이에서 끝나고, 그 뒤는 테이퍼 조각(굵기 -> 윤곽선 굵기)이 잇는다
  const api = {
    get contact() { return contact; },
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
      const body = el('path', { d: geo.d, fill: 'none', stroke: `url(#${gid})`, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      body.style.visibility = 'hidden';   // 첫 setDrawn 전에 완성 상태로 번쩍이지 않게
      svg.append(defs, body);
      return { svg, paths: [body], t0: top, t1: top + span, state: '' };
    });
    container.replaceChildren(...tiles.map((t) => t.svg));
  }

  // 리본 -> 선 수렴: entry 직전 T 구간을 짧은 일정굵기 조각들로 쪼개 굵기를 윤곽선 굵기로 부드럽게(smootherstep) 줄인다.
  // 리본 본체(일정 굵기)는 그대로 두고 끝에서만 수렴. 마지막 점은 entry가 아니라 가장 가까운 윤곽점(E)이라 선과 이음매 없이 만난다.
  function buildTaper(geo, c, W) {
    taper?.svg.remove(); taper = null; bodyEnd = Infinity;
    if (!c) return;
    const T = Math.min(geo.stroke * 1.5, 480), N = 56;
    const lw = (mobileQuery.matches ? 20 : 8) * c.sw / 1709;
    const probe = el('path', { d: geo.d });
    tiles[0].svg.append(probe);
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N, at = c.len - T * (1 - s);
      const q = probe.getPointAtLength(Math.max(0, at));
      pts.push({ x: q.x, y: q.y, at });
    }
    probe.remove();
    pts[N].x = c.E[0]; pts[N].y = c.E[1];   // 끝은 윤곽 위로 정확히
    const smoother = (x) => x * x * x * (x * (x * 6 - 15) + 10);
    const wAt = (s) => lw + (geo.stroke - lw) * Math.pow(1 - s, 1.8);   // 깔때기: 처음엔 완만히, 끝에서 선 굵기로 수렴
    const pad = geo.pad, ys = pts.map((p) => p.y);
    const top = Math.floor(Math.min(...ys) - geo.stroke), bot = Math.ceil(Math.max(...ys) + geo.stroke), h = bot - top;
    const svg = el('svg', { viewBox: `${-pad} ${top} ${W + pad * 2} ${h}`, focusable: 'false', 'aria-hidden': 'true' });
    Object.assign(svg.style, { position: 'absolute', left: `${-pad}px`, top: `${top}px`, width: `${W + pad * 2}px`, height: `${h}px`, display: 'block' });
    const gid = `c-rg-taper-${++uid}`;
    const grad = el('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: round(geo.start[0]), y1: round(geo.start[1]), x2: round(geo.end[0]), y2: round(geo.end[1]) });
    for (const [offset, color] of GRAD_STOPS) grad.append(el('stop', { offset, style: `stop-color:${color}` }));
    const defs = el('defs'); defs.append(grad); svg.append(defs);
    const segs = [];
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[i + 1];
      const node = el('path', { d: `M${round(a.x)} ${round(a.y)}L${round(b.x)} ${round(b.y)}`, fill: 'none', stroke: `url(#${gid})`, 'stroke-width': round(wAt((i + 0.5) / N)), 'stroke-linecap': 'round' });
      node.style.visibility = 'hidden';
      svg.append(node);
      segs.push({ node, at: b.at });
    }
    container.append(svg);
    taper = { svg, segs, shown: 0 };
    bodyEnd = Math.max(0, c.len - T - geo.stroke * 0.5);   // 본체 둥근 캡(반지름 굵기/2)이 테이퍼 시작과 겹치게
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

  // 선단이 걸친 타일만 dash를 같이 쓴다. 위=완성 고정(1회), 아래=hidden(1회).
  function flush() {
    const len = clamp(Math.min(drawn, bodyEnd), 0, total);
    if (taper) { const n = taper.segs.filter((s) => drawn >= s.at).length; if (n !== taper.shown) { taper.segs.forEach((s, i) => { s.node.style.visibility = i < n ? '' : 'hidden'; }); taper.shown = n; } }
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
    contact = findContact(geo, root, rect);
    buildTaper(geo, contact, W);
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
