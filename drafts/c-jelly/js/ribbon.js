// 리본: 일정한 굵기의 넓고 평평한 그라데이션 띠(단색 면, 그림자·광택 레이어 없음).
// 일정 굵기 stroke 타일을 유지한다. 선단이 블롭에 닿으면 이미지/무지개 윤곽선으로 이어진다.
// 선단이 걸친 타일만 dash를 다시 쓰고, 진행원은 scroll.js 하나다.
const SVG_NS = 'http://www.w3.org/2000/svg';
const TILE_DESKTOP = 560;   // 타일 높이(px): 모바일은 DPR3라 300으로 더 작게
const TILE_MOBILE = 300;
const SAMPLE = 10;          // lengthAtY 샘플 간격(px)
// progressAt: 스크롤 1px당 선단 진행(경로 px) 상한. 가로로 긴 구간에서 선단이 튀지 않게 누르고, 밀린 만큼 세로 구간에서 따라잡는다.
// 하한은 자연히 ~1(경로 길이 >= y 변화). 조정: ribbon.setFlowLimit(k)
const FLOW_K = 1.7;
const FLOW_DY = 4;          // progress 테이블 y 간격(px)
const FLOW_SMOOTH = 72;     // 속도(기울기) 평활 창 반폭(px, 2회 박스 필터 = 삼각 창). 상한/하한 사이 전환을 둥글게

// 색: 브랜드 그라데이션 -> 라벤더(designer v3). path 시작 -> 끝 방향(userSpaceOnUse). --b1~b4 변수로 바꿀 수 있다.
const GRAD_STOPS = [
  [0, 'var(--b1, #FF9B63)'], [0.30, 'var(--b2, #FF6F8E)'], [0.65, 'var(--b3, #E96AB4)'], [1, 'var(--b4, #B99BF2)'],
];

// 데스크톱 중심선(상단 플로 박스 비율). 왼쪽 위에서 들어와 카드 뒤 대각선 -> 오른쪽 큰 턴
// -> 왼쪽으로 크게 쓸어내려 리워드 프레임에 안착. 진입 이후 중심선은 항상 화면 안, y는 단조 증가.
// 곡률: 이 점들은 '설계 곡선'이다. 실제 중심선은 fairCenterline이 다듬어 최소 곡률반경 >= 반폭 x FAIR_RATIO(1.75)를 보장한다
// (1290~1920 실측 약 1.67~1.75. 다듬기 전 Catmull-Rom은 1.35 + 점마다 곡률 계단 -> 안쪽 윤곽 꺾임).
// 점을 크게 옮기면 ribbon.fairRatio 로 다시 확인.
const DESKTOP_POINTS = [
  [-0.07, 0.015], [0.12, 0.07], [0.18, 0.13], [0.26, 0.21],
  [0.64, 0.26], [0.80, 0.295], [0.87, 0.36],
  // 꼬리(카드 스트립 아래 → 1위 폰 왼쪽): CHECK → YOUR PICK 단축으로 0.40W 당긴 1위 폰에 맞춰 압축(이전 [.70,.45] [.36,.55] [.17,.67]).
  // 방향(오른쪽 턴 → 왼쪽 아래로 쓸고 → 1위 폰·03 설명 왼쪽을 세로로)은 그대로, 띠 오른쪽 가장자리가 폰 왼쪽 위 모서리에 닿지 않게 x를 조금 왼쪽으로
  [0.62, 0.3972], [0.28, 0.4562], [0.17, 0.5493],
];

const FLOW_RATIO0 = 3.2222;
// 진행 중 선단: 둥근 캡(반폭 반원)이 그대로 드러나면 띠 끝이 '공'처럼 부풀어 보인다. 그려지는 동안만
// 본체 dash를 butt로 끊고, 그 앞을 중심선을 따라 굽는 '접선 방향으로 길쭉한 반타원' 캡으로 잇는다.
//   캡 길이 Lt = 반폭·(1 + s·(TIP_LEN-1)), 반폭 프로필 h(u) = 반폭·(1-(u/Lt)^p)^(1/p), p = 2 + s·(TIP_P-2)  (u = 0..Lt)
// s = 0이면 Lt = 반폭 -> 정확히 둥근 캡(반원) -> 세기 0에서 기존 round linecap으로 돌아가도 이음매가 없다.
// 캡 맨 앞은 언제나 len + 반폭(둥근 캡과 같은 위치)이라 contact(접점) 판정과 어긋나지 않는다.
// 완성(total)·시작 직후·U가 선단을 덮는 동안(capLen < drawn)은 s -> 0(HANDOFF '둥근 선단 유지'는 완성 상태 기준).
// (둥근 캡 위에 테이퍼를 덧대면 턴 바깥쪽에서 캡 원이 비어져 나오고, 작은 끝 반원은 구슬처럼 보여 반타원으로 정리)
const TIP_LEN = 1.6;        // s=1일 때 캡 길이(반폭 배수). 1 = 둥근 캡
const TIP_P = 2.5;          // 캡 프로필 초타원 지수(2 = 타원). 클수록 끝까지 폭을 유지해 턴 안쪽이 덜 꺾인다
const el = (tag, attrs = {}) => {
  const node = document.createElementNS(SVG_NS, tag);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  return node;
};
const round = (v) => Math.round(v * 10) / 10;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// 점들을 지나는 Catmull-Rom 곡선 -> 3차 베지어 명령 배열(점 i -> i+1 한 구간 = 명령 하나)
// lean: { 점 인덱스: 접선 x 배율 } — 0이면 세로 접선. 꼬리에서 x가 꺾이는 점의 접선이 옆으로 누우면 점을 지나쳐 S자로 출렁인다.
// 리워드로 들어가는 마지막 구간(덧붙인 점 -> 리워드 중심)은 Catmull-Rom 대신 Hermite로 따로 잡는다:
//  - 손잡이 = 현(chord) x .45 / .30: 이웃 차분/6 손잡이는 현이 긴 이 구간에서 너무 짧아 시작부에 턴이 몰렸다(곡률 급등).
//    들어오는 쪽을 길게 둬 턴을 늦고 넓게 편다(1024 compact 최대 곡률 5.35 -> 3.86 /W, 실측)
//  - 자연 끝: c2를 c1 -> 끝점 직선 위에 둔다(끝에서 2차 도함수 ∥ 접선 -> 곡률 0). 한쪽 차분 접선은 안착 직전 갈고리를 만들었다
function smoothSegments(points, tension = 0.5, lean = {}) {
  const last = points.length - 1;
  const tan = (k) => {
    const a = points[k - 1] || points[k], b = points[k + 1] || points[k];
    return [(b[0] - a[0]) * (lean[k] ?? 1), b[1] - a[1]];
  };
  const unit = (x, y) => { const m = Math.hypot(x, y) || 1; return [x / m, y / m]; };
  const segs = [];
  for (let i = 0; i < last; i++) {
    const p1 = points[i], p2 = points[i + 1], t1 = tan(i);
    let c1, c2;
    if (i + 1 === last) {
      const chord = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), h1 = chord * .45, h2 = chord * .3, u1 = unit(t1[0], t1[1]);
      c1 = [p1[0] + u1[0] * h1, p1[1] + u1[1] * h1];
      const u2 = unit(p2[0] - c1[0], p2[1] - c1[1]);
      c2 = [p2[0] - u2[0] * h2, p2[1] - u2[1] * h2];
    } else {
      const t2 = tan(i + 1);
      c1 = [p1[0] + t1[0] * tension / 3, p1[1] + t1[1] * tension / 3];
      c2 = [p2[0] - t2[0] * tension / 3, p2[1] - t2[1] * tension / 3];
    }
    segs.push([p1, c1, c2, p2]);
  }
  return segs;
}

// ---------- 중심선 페어링(fairing) ----------
// Catmull-Rom은 점마다 곡률이 '계단'으로 바뀐다(C1). 띠가 굵으면 안쪽 윤곽의 곡률은 k / (1 - k·반폭)로 증폭돼
// 그 계단이 안쪽 가장자리의 눌림/꺾임으로 보이고, 반경이 반폭에 가까운 턴은 안쪽이 찌그러진다.
// 그래서 설계 곡선을 등간격으로 샘플링한 뒤
//  ① 전역 라플라시안 평활(≈ 가우시안 σ = FAIR_SIGMA·반폭): 곡률을 연속으로 — 계단 제거
//  ② 국소 평활: 반경 < FAIR_RATIO·반폭 인 곳만 반복 평활해 턴을 넓힌다(점 배치·방향은 그대로, 빡빡한 곳만 푼다)
// 결과를 촘촘한 등간격 Catmull-Rom(FAIR_KNOT px)으로 다시 쓴다. resize/geometry 변경 때만 돈다(1440 기준 수 ms).
const FAIR_STEP = 6;        // 샘플 간격(px)
const FAIR_SIGMA = 0.35;    // ① 평활 폭(반폭 배수)
const FAIR_RATIO = 1.75;    // ② 목표 최소 곡률반경(반폭 배수). 요구 1.3 + 여유
const FAIR_KNOT = 4;        // 출력 베지어 매듭 = 샘플 4개(24px)마다

function sampleSegments(segs) {
  const out = [segs[0][0].slice()];
  for (const [a, b, c, d] of segs) {
    const approx = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(d[0] - c[0], d[1] - c[1]);
    const n = Math.max(8, Math.ceil(approx / 2));
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t;
      const w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
      out.push([w0 * a[0] + w1 * b[0] + w2 * c[0] + w3 * d[0], w0 * a[1] + w1 * b[1] + w2 * c[1] + w3 * d[1]]);
    }
  }
  return out;
}
// 폴리라인 -> 호 길이 등간격(마지막 점은 원래 끝점)
function resample(poly, step) {
  const out = [poly[0].slice()];
  let need = step, i = 1, prev = poly[0];
  while (i < poly.length) {
    const cur = poly[i], seg = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
    if (seg >= need) {
      const t = need / seg;
      prev = [prev[0] + (cur[0] - prev[0]) * t, prev[1] + (cur[1] - prev[1]) * t];
      out.push(prev); need = step;
    } else { need -= seg; prev = cur; i++; }
  }
  const end = poly[poly.length - 1], tail = out[out.length - 1];
  if (Math.hypot(end[0] - tail[0], end[1] - tail[1]) < step * 0.5) out[out.length - 1] = end.slice(); else out.push(end.slice());
  return out;
}
// 세 점 외접원 곡률(부호 없음)
function curvature(a, b, c) {
  const cr = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(c[0] - a[0], c[1] - a[1]);
  return l ? Math.abs(2 * cr / l) : 0;
}
// 가중 라플라시안 한 번(양 끝 고정, 제자리). w[i]가 0이면 그 점은 그대로. 배열 할당 없이 직전 값만 들고 간다
function relax(P, w, lam = 0.5) {
  let px = P[0][0], py = P[0][1];
  for (let i = 1; i < P.length - 1; i++) {
    const cur = P[i], nx = P[i + 1], k = lam * (w ? w[i] : 1) * 0.5;
    const cx = cur[0], cy = cur[1];
    if (k) { cur[0] = cx + k * (px + nx[0] - 2 * cx); cur[1] = cy + k * (py + nx[1] - 2 * cy); }
    px = cx; py = cy;
  }
  return P;
}
function fairCenterline(segs, hw) {
  let P = resample(sampleSegments(segs), FAIR_STEP);
  // ① 전역: n회 라플라시안(λ=.5)의 분산 = n·λ·h² -> σ에 맞춘 횟수
  const n1 = Math.ceil((FAIR_SIGMA * hw / FAIR_STEP) ** 2 / 0.5);
  for (let it = 1; it <= n1; it++) { P = relax(P); if (it % 40 === 0) P = resample(P, FAIR_STEP); }
  P = resample(P, FAIR_STEP);
  // ② 국소: 반경 부족 구간(±반폭)만 평활. 곡률은 ±m 샘플 외접원으로 잰다(샘플 잡음 억제)
  const m = 3, kMax = 1 / (FAIR_RATIO * hw), spread = Math.ceil(hw / FAIR_STEP);
  let worst = 0;
  for (let it = 0; it < 1500; it++) {
    const w = new Float32Array(P.length);
    worst = 0;
    for (let i = m; i < P.length - m; i++) {
      const k = curvature(P[i - m], P[i], P[i + m]);
      worst = Math.max(worst, k);
      if (k > kMax) for (let j = Math.max(1, i - spread); j <= Math.min(P.length - 2, i + spread); j++) w[j] = 1;
    }
    if (worst <= kMax) break;
    for (let r = 0; r < 4; r++) P = relax(P, w);
    if (it % 5 === 4) P = resample(P, FAIR_STEP);
  }
  // 등간격 Catmull-Rom으로 다시 쓴다(매듭 FAIR_KNOT 샘플마다, 끝점 포함).
  // cubics: d와 같은(반올림된) 제어점 — 길이·좌표 룩업을 SVG getPointAtLength 없이 JS로 만든다
  const K = [];
  for (let i = 0; i < P.length - 1; i += FAIR_KNOT) K.push(P[i]);
  K.push(P[P.length - 1]);
  const cubics = new Float64Array((K.length - 1) * 8);
  let d = `M${round(K[0][0])} ${round(K[0][1])}`;
  for (let i = 0; i < K.length - 1; i++) {
    const p0 = K[i - 1] || K[i], p1 = K[i], p2 = K[i + 1], p3 = K[i + 2] || K[i + 1];
    const c = [round(p1[0]), round(p1[1]), round(p1[0] + (p2[0] - p0[0]) / 6), round(p1[1] + (p2[1] - p0[1]) / 6),
      round(p2[0] - (p3[0] - p1[0]) / 6), round(p2[1] - (p3[1] - p1[1]) / 6), round(p2[0]), round(p2[1])];
    if (i) { c[0] = cubics[i * 8 - 2]; c[1] = cubics[i * 8 - 1]; }
    cubics.set(c, i * 8);
    d += ` C${c[2]} ${c[3]} ${c[4]} ${c[5]} ${c[6]} ${c[7]}`;
  }
  return { d, cubics, samples: P, minRatio: worst ? 1 / worst / hw : Infinity };
}

// 3차 베지어 목록 -> 촘촘한 폴리라인 + 누적 길이. (세그먼트 24px당 16분할 ≈ 1.5px: 길이 오차 1e-4 수준)
function flattenCubics(cubics, sub = 16) {
  const n = cubics.length / 8, N = n * sub;
  const xs = new Float64Array(N + 1), ys = new Float64Array(N + 1), cum = new Float64Array(N + 1);
  xs[0] = cubics[0]; ys[0] = cubics[1];
  let k = 0;
  for (let s = 0; s < n; s++) {
    const o = s * 8, ax = cubics[o], ay = cubics[o + 1], bx = cubics[o + 2], by = cubics[o + 3], cx = cubics[o + 4], cy = cubics[o + 5], dx = cubics[o + 6], dy = cubics[o + 7];
    for (let j = 1; j <= sub; j++) {
      const t = j / sub, u = 1 - t, w0 = u * u * u, w1 = 3 * u * u * t, w2 = 3 * u * t * t, w3 = t * t * t;
      k++;
      xs[k] = w0 * ax + w1 * bx + w2 * cx + w3 * dx; ys[k] = w0 * ay + w1 * by + w2 * cy + w3 * dy;
      cum[k] = cum[k - 1] + Math.hypot(xs[k] - xs[k - 1], ys[k] - ys[k - 1]);
    }
  }
  return { xs, ys, cum, total: cum[N] };
}

// 문서 기준 레이아웃 위치(transform 무시): offsetParent 체인 누적(+ 각 offsetParent의 테두리)
function docOffset(node) {
  let x = 0, y = 0;
  for (let n = node; n; n = n.offsetParent) { x += n.offsetLeft + (n.offsetParent?.clientLeft || 0); y += n.offsetTop + (n.offsetParent?.clientTop || 0); }
  return [x, y];
}
// 박스 기준 좌표(px)로 요소 위치를 읽는다. origin: 박스(컨테이너) 요소.
// layout = true: **레이아웃 박스(transform 무시)**. 폰 목업은 스크롤 자세 연출로 회전·이동(transform)하는데
//   getBoundingClientRect는 그걸 반영해 스크롤 위치마다 경로 d가 달라졌다(모바일 측정 패스마다 전체 재빌드 + 같은 화면이 다른 경로).
//   offset 체인은 transform을 보지 않는다(대신 정수 px). offsetParent가 없는 요소(SVG·fixed·display:none)는 rect로 폴백.
// layout = false: rect(소수 px). transform이 없는 요소(플로 박스·리워드 씬)용 — 데스크톱 경로를 기존과 비트 단위로 같게 유지.
function boxOf(node, origin, layout = false) {
  if (!node) return null;
  if (layout && node.offsetParent) {
    const [nx, ny] = docOffset(node), [ox, oy] = docOffset(origin);
    return { x: nx - ox, y: ny - oy, w: node.offsetWidth, h: node.offsetHeight };
  }
  const r = node.getBoundingClientRect(), o = origin.getBoundingClientRect();
  return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
}

// 측정 패스(resize)는 자주 돌지만 입력 점이 같으면 결과도 같다 -> 마지막 결과를 재사용
let fairMemo = { key: '', val: null };
function finish(points, segs, extra) {
  const key = `${extra.stroke}|${segs.flat(2).map(round).join(',')}`;
  if (fairMemo.key !== key) { const t0 = performance.now(); fairMemo = { key, val: fairCenterline(segs, extra.stroke / 2) }; fairMemo.val.ms = performance.now() - t0; }
  const fair = fairMemo.val;
  const ys = fair.samples.map((p) => p[1]);
  return { d: fair.d, cubics: fair.cubics, fairRatio: fair.minRatio, fairMs: fair.ms, start: points[0], end: points[points.length - 1], minY: Math.min(...ys), maxY: Math.max(...ys), ...extra };
}

function desktopGeometry(root, origin, W, H) {
  const stroke = clamp(W * 0.24, 240, 560);   // style.css --ribbon-w 와 동일
  const flow = boxOf(root.querySelector('.c-flow__box'), origin);
  const reward = boxOf(root.querySelector('[data-reward]') || root.querySelector('[data-reward-frame]'), origin);   // 씬 기준(프레임은 진입 변형이 걸려 측정 부적합)
  if (!flow || !reward) return null;
  const pts = DESKTOP_POINTS.map(([x, y]) => [x * W, y * FLOW_RATIO0 * W]);   // y는 이전 박스 비율(3.2222) 기준 절대 위치 — 박스를 줄여도 앞 구간 경로 유지
  // 태블릿은 최소 굵기 240px 때문에 03 본문까지 띠가 걸친다. 목업/설명은 고정하고 왼쪽 레인만 좁힌다.
  const compact = innerWidth >= 768 && innerWidth < 1280;
  // compact 꼬리: 예전 .12 -> .02 -> .05 는 가운데 점이 양옆보다 바깥이라 화면 끝에서 S자로 출렁였다(곡률 부호 2회 반전).
  // 왼쪽 레인 두 점을 같은 x(.03)에 세로 접선으로 세워 '왼쪽으로 한 번 돌고 -> 곧게 내려와 -> 리워드로 한 번 도는' 단일 방향 턴으로 만든다.
  // 1440 꼬리(.36 -> .17 -> .19)는 이미 곡률 부호가 한결같다. 세로 접선을 넣으면 오히려 변곡이 생겨 손대지 않는다(측정 확인).
  if (compact) { pts[pts.length - 2][0] = W * .12; pts[pts.length - 1][0] = W * .03; }
  pts.push([W * (compact ? .03 : .19), reward.y - stroke * 0.3]);
  const lean = compact ? { [pts.length - 2]: 0, [pts.length - 1]: 0 } : {};
  pts.push([reward.x + reward.w * .5, reward.y + reward.h * .55]);
  return finish(pts, smoothSegments(pts, 0.5, lean), { stroke, tailStart: Infinity, pad: Math.ceil(stroke * 0.6) });
}

// 모바일: 같은 S를 투표폰 -> 카드 -> 두 번째 정지점 -> 리워드 앵커 위에 얹는다. 턴은 x 0.12W / 0.88W.
function mobileGeometry(root, origin, W, H) {
  const stroke = W * 0.26;   // style.css 모바일 --ribbon-w(26vw)와 동일
  const right = W * 0.88, left = W * 0.12;
  const phones = root.querySelectorAll('[data-phone]');
  const stops = root.querySelectorAll('[data-stop]');
  const vote = boxOf(phones[0], origin, true);
  const cards = boxOf(root.querySelector('[data-cards]'), origin, true);
  const stop2 = boxOf(stops[1], origin, true) || boxOf(phones[1], origin, true);
  const reward = boxOf(root.querySelector('[data-reward]') || root.querySelector('[data-reward-frame]'), origin, true);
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
  return finish(points, smoothSegments(points), { stroke, mobile: true, tailStart: Infinity, pad: Math.ceil(stroke * 0.6) });
}

// 리본 중심선이 블롭(#reward-shape) 안으로 처음 들어가는 길이. 씬(변형 없음) 박스 기준으로 viewBox 좌표에 대응시킨다.
// 둥근 선단의 반폭이 외곽에 닿을 때부터 이미지/무지개색을 펼친다.
// 블롭 둘레 241점(viewBox 좌표)은 모양(d)에만 의존 -> d별로 한 번만 SVG에서 샘플링
let blobMemo = { d: '', points: null };
// pointAt(len) -> {x,y}(박스 좌표), total: 중심선 JS 룩업(buildLookup). SVG getPointAtLength를 쓰지 않는다.
function findContact(geo, root, origin, pointAt, total) {
  const scene = root.querySelector('[data-reward]');
  const shape = document.querySelector('#reward-shape path');
  if (!scene || !shape) return null;
  const sr = scene.getBoundingClientRect(), or = origin.getBoundingClientRect();
  const sx = sr.left - or.left, sy = sr.top - or.top, sw = scene.offsetWidth, sh = scene.offsetHeight;
  if (!sw || !sh) return null;
  const svg = el('svg', { viewBox: '0 0 1709 967', width: 1, height: 1, 'aria-hidden': 'true' });
  svg.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
  const blobD = shape.getAttribute('d');
  const blob = el('path', { d: blobD });
  svg.append(blob);
  document.body.append(svg);
  let found = null;
  try {
    const inside = (l) => { const p = pointAt(l); return blob.isPointInFill(new DOMPoint((p.x - sx) / sw * 1709, (p.y - sy) / sh * 967)); };
    // 16px로 성기게 찾고, 직전 칸을 4px로 다시 훑는다(기존 4px 전수 탐색과 같은 결과 — 블롭은 16px보다 훨씬 크다)
    let hit = -1;
    for (let l = 0; l <= total; l += 16) if (inside(l)) { hit = l; break; }
    if (hit >= 0) for (let l = Math.max(0, hit - 12); l <= hit; l += 4) if (inside(l)) { hit = l; break; }
    if (hit >= 0) {
      const l = hit, p = { ...pointAt(l) };
      {
        // edge: 접점에서 블롭 둘레 위 가장 가까운 점의 길이 비율(0~1) — 테두리 드로잉 시작점
        let edge = 0, ring = null;
        try {
          const px = (p.x - sx) / sw * 1709, py = (p.y - sy) / sh * 967;
          if (blobMemo.d !== blobD) {
            const bl = blob.getTotalLength(), pts = [];
            for (let i = 0; i <= 240; i++) { const q = blob.getPointAtLength(bl * i / 240); pts.push({ x: q.x, y: q.y }); }
            blobMemo = { d: blobD, points: pts };
          }
          let best = Infinity, distance = 0;
          const points = blobMemo.points.map((q) => ({ ...q })), distances = [];
          for (let i = 0; i <= 240; i++) {
            const q = points[i];
            if (i) distance += Math.hypot((q.x - points[i - 1].x) * sw / 1709, (q.y - points[i - 1].y) * sh / 967);
            distances.push(distance);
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
      }
    }
  } catch { /* isPointInFill 미지원 -> 연출 없이 완성 상태 */ }
  svg.remove();
  return found;
}

/**
 * 리본 마운트.
 * 좌표계 3가지:
 *  - 문서 좌표(px, scroll 포함): lengthAtY(docY), progressAt(docY), tipPoint(len) 반환값. boxTop/boxLeft = 박스 원점의 문서 좌표
 *  - 박스 좌표(px, .c-ribbon 왼쪽 위 = 0,0): pointAtLength(len), launch.{x,y} — 레거시
 *  - 길이(px, 0..total): 중심선 시작부터의 경로 길이. drawn/setDrawn/setStart/setCap/contact.len 모두 이 단위
 * 스크롤 진행: setDrawn(progressAt(scrollY + vh * TIP)) — y가 아니라 경로 길이 기준으로 고르게 흐른다.
 * @param {HTMLElement} container [data-ribbon]
 */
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
  let boxLeft = 0;      // 박스(컨테이너) 왼쪽의 문서 x
  let fairRatio = Infinity, buildMs = 0;
  let tipSvg = null, tipLayer = null, tipPath = null, tipOn = false, writtenS = -1, butt = false;
  let capSvg = null, capDot = null;   // butt일 때 시작점(a)의 둥근 캡을 대신 그리는 원
  let flowK = FLOW_K, flowY0 = 0, flowStep = 1, flow = null;   // progressAt 테이블(박스 y 등간격 -> 길이)
  const api = {
    get contact() { return contact; },
    get launch() { return launch; },
    get stroke() { return strokeW; },
    pointAtLength, setCap,
    setStart, setReveal,
    progressAt, tipPoint, tangentAt, setFlowLimit,
    get flowLimit() { return flowK; },
    get fairRatio() { return fairRatio; },   // 진단: 중심선 최소 곡률반경 / 반폭
    get buildMs() { return buildMs; },     // 진단: 중심선 페어링 소요(ms, 캐시 미스 때 값)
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
    // 진행 중 선단 레이어: 선단 근처 작은 정사각 SVG 하나를 transform으로 옮긴다(큰 SVG 래스터 회피).
    const small = (size, id) => {
      const svg = el('svg', { width: size, height: size, focusable: 'false', 'aria-hidden': 'true' });
      Object.assign(svg.style, { position: 'absolute', left: '0px', top: '0px', width: `${size}px`, height: `${size}px`, display: 'block', visibility: 'hidden' });
      const grad = el('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: round(geo.start[0]), y1: round(geo.start[1]), x2: round(geo.end[0]), y2: round(geo.end[1]) });
      for (const [offset, color] of GRAD_STOPS) grad.append(el('stop', { offset, style: `stop-color:${color}` }));
      const defs = el('defs'), layer = el('g');
      defs.append(grad);
      svg.append(defs, layer);
      svg.dataset.size = size;
      return { svg, layer, fill: `url(#${id})` };
    };
    const t = small(Math.ceil(w * (1 + TIP_LEN) + 8), `c-rg-${group}-tip`);
    tipSvg = t.svg; tipLayer = t.layer;
    tipPath = el('path', { fill: t.fill });
    tipLayer.append(tipPath);
    const c = small(Math.ceil(w + 4), `c-rg-${group}-cap`);
    capSvg = c.svg;
    capDot = el('circle', { r: round(w / 2), fill: c.fill });
    c.layer.append(capDot);
    tipOn = false; writtenS = -1; butt = false;
    container.replaceChildren(...tiles.map((t) => t.svg), capSvg, tipSvg);
  }

  // 테이퍼 세기(0..1). 시작 직후(보이는 길이가 짧을 때)·끝 근처·U가 선단을 덮는 동안은 0으로 풀어 둥근 캡과 이어진다.
  function tipStrength(len, a) {
    const hw = strokeW / 2, L = TIP_LEN * hw;
    if (!hw || len <= a) return 0;
    const ss = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
    const cover = capLen === Infinity ? 1 : 1 - ss((drawn - capLen) / hw);
    return ss((len - a - hw * 0.5) / L) * ss((total - len) / L) * cover;
  }
  // 캡 구간 [from, from + Lt]. 맨 앞 = len + 반폭 고정
  function tipSpan(len, s) {
    const hw = strokeW / 2, spine = hw * (1 + s * (TIP_LEN - 1));
    return { from: len + hw - spine, spine };
  }
  // 경로 밖(len > total)은 끝 접선으로 곧게 연장(선단 면이 끝을 넘을 때)
  function pointExt(l) {
    if (l <= total) return pointAtLength(Math.max(0, l));
    const e = pointAtLength(total), g = tangentAt(total);
    return { x: e.x + g.x * (l - total), y: e.y + g.y * (l - total) };
  }
  // 선단 캡 면: 중심선 양옆 오프셋(반타원 프로필). 박스 좌표
  function drawTip(len, s, a) {
    if (!tipSvg) return;
    if (s <= 0) { if (tipOn) { tipSvg.style.visibility = 'hidden'; capSvg.style.visibility = 'hidden'; tipOn = false; } return; }
    const hw = strokeW / 2, { from, spine } = tipSpan(len, s), n = 48;
    const left = [], right = [];
    for (let i = 0; i <= n; i++) {
      const t = Math.sin(i / n * Math.PI / 2);   // 끝(원 프로필이 급한 곳)에 샘플을 몰아준다
      const l = Math.max(a, i === 0 ? from - 1 : from + spine * t);   // 1px 겹쳐 본체와 이음새 없음
      const pw = 2 + (TIP_P - 2) * s;   // s=0에서 정확히 원(2)
      const h = hw * Math.pow(Math.max(0, 1 - Math.pow(t, pw)), 1 / pw);
      const c = pointExt(l), g = tangentAt(Math.min(l, total));
      left.push([c.x - g.y * h, c.y + g.x * h]);
      right.push([c.x + g.y * h, c.y - g.x * h]);
    }
    const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    let d = `M${f(left[0])}`;
    for (let i = 1; i <= n; i++) d += `L${f(left[i])}`;
    for (let i = n - 1; i >= 0; i--) d += `L${f(right[i])}`;
    tipPath.setAttribute('d', d + 'Z');
    const size = +tipSvg.dataset.size, c = pointExt(from + spine * 0.5);
    const ox = Math.round(c.x - size / 2), oy = Math.round(c.y - size / 2);
    tipLayer.setAttribute('transform', `translate(${-ox} ${-oy})`);
    tipSvg.style.transform = `translate(${ox}px, ${oy}px)`;
    // 시작점 캡: 본체가 butt라 시작(a)이 잘리지 않게 같은 반폭 원을 둔다(둥근 캡과 같은 모양)
    const cs = +capSvg.dataset.size, p0 = pointAtLength(a), cx = Math.round(p0.x - cs / 2), cy = Math.round(p0.y - cs / 2);
    capDot.setAttribute('cx', round(p0.x)); capDot.setAttribute('cy', round(p0.y));
    capSvg.firstChild.nextSibling.setAttribute('transform', `translate(${-cx} ${-cy})`);
    capSvg.style.transform = `translate(${cx}px, ${cy}px)`;
    if (!tipOn) { tipSvg.style.visibility = ''; capSvg.style.visibility = ''; tipOn = true; }
  }

  function buildLookup(geo, H) {
    // 중심선(d와 같은 큐빅)을 JS로 평탄화해 길이·좌표 룩업을 만든다(SVG getPointAtLength 제거: 1440에서 ~50ms -> 수 ms).
    const flat = flattenCubics(geo.cubics);
    total = flat.total;
    let seg = 0;
    const at = (len) => {   // len은 단조 증가로만 호출 -> 포인터 전진
      while (seg < flat.cum.length - 2 && flat.cum[seg + 1] < len) seg++;
      const span = flat.cum[seg + 1] - flat.cum[seg] || 1, t = clamp((len - flat.cum[seg]) / span, 0, 1);
      return { x: flat.xs[seg] + (flat.xs[seg + 1] - flat.xs[seg]) * t, y: flat.ys[seg] + (flat.ys[seg + 1] - flat.ys[seg]) * t };
    };
    const count = Math.max(2, Math.ceil(total / SAMPLE));
    const sy = [], sl = [];
    // 착지점(launch): 중심선이 처음으로 x >= xMin 에 드는 길이. 히어로의 젤리 U가 여기 내려앉고, 리본은 이 길이부터 보인다(setStart).
    const xMin = container.clientWidth * (mobileQuery.matches ? -1e9 : 0.12);
    launch = null;
    pxs = []; pys = []; strokeW = geo.stroke;
    for (let i = 0; i <= count; i++) {
      const len = total * i / count;
      const q = at(len);
      sy.push(q.y);
      pxs.push(q.x); pys.push(q.y);
      sl.push(len);
      if (!launch && q.x >= xMin) launch = { len, x: q.x, y: q.y };
    }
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

  // 박스 y(lookup 좌표) -> 그 높이까지의 길이. lengthAtY/progress 테이블 공용
  function lengthAtBoxY(y) {
    if (y <= ys[0]) return 0;
    const last = ys.length - 1;
    if (y >= ys[last]) return total;
    let lo = 0, hi = last;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (ys[mid] < y) lo = mid; else hi = mid; }
    return lens[lo] + (lens[hi] - lens[lo]) * (y - ys[lo]) / (ys[hi] - ys[lo]);
  }
  /**
   * 문서 y -> 중심선이 그 높이에 닿는 길이(px). y만 보는 기하 판정용(정거장 stop.len, contact 비교 등).
   * 스크롤 진행에 직접 쓰면 가로 구간에서 선단이 튄다 -> 진행은 progressAt.
   * @param {number} docY 문서 y(px, scrollY 포함)
   * @returns {number} 0..total
   */
  function lengthAtY(docY) {
    if (!ys.length) return 0;
    return lengthAtBoxY(docY - boxTop);
  }

  // progress 테이블: lengthAtY를 '기울기 상한 k' 안에서 따라가는 단조 곡선.
  // ① 앞에서: F = min(L, F_prev + k·dy)  — 가로 구간은 k로 눌리고, 밀린 만큼 세로 구간에서 k로 따라잡는다(L 기울기 >= 1이므로 하한 ~1)
  // ② 뒤에서: B = total - k·(y1 - y) 로 바닥을 깔아 y1에서 정확히 total에 닿게 한다(끝 정규화)
  // ③ 기울기를 삼각 창으로 평활 -> 합이 total이 되게 재정규화(균일 배율이라 최대/최소 비는 보존)
  // geometry 변경/resize 때만 만든다. 조회는 등간격 테이블 O(1).
  function buildProgress() {
    flow = null;
    if (ys.length < 2) return;
    const y0 = ys[0], y1 = ys[ys.length - 1], range = y1 - y0;
    if (!(range > 0)) return;
    const n = Math.max(2, Math.ceil(range / FLOW_DY)), dy = range / n;
    const k = Math.max(flowK, total / range * 1.02);   // 경로가 너무 길면 k를 올려야 끝에 닿는다
    const P = new Float64Array(n + 1);
    for (let i = 1; i <= n; i++) P[i] = Math.min(lengthAtBoxY(y0 + i * dy), P[i - 1] + k * dy);
    for (let i = 0; i <= n; i++) P[i] = clamp(Math.max(P[i], total - k * (n - i) * dy), 0, total);
    let s = new Float64Array(n);
    for (let i = 0; i < n; i++) s[i] = P[i + 1] - P[i];
    const R = Math.max(1, Math.round(FLOW_SMOOTH / dy));
    for (let pass = 0; pass < 2; pass++) {
      const out = new Float64Array(n);
      let acc = 0;
      const at = (j) => s[clamp(j, 0, n - 1)];
      for (let j = -R; j <= R; j++) acc += at(j);
      for (let i = 0; i < n; i++) { out[i] = acc / (2 * R + 1); acc += at(i + R + 1) - at(i - R); }
      s = out;
    }
    let sum = 0;
    for (let i = 0; i < n; i++) sum += s[i];
    const scale = sum > 0 ? total / sum : 1;
    const table = new Float64Array(n + 1);
    for (let i = 0; i < n; i++) table[i + 1] = table[i] + s[i] * scale;
    table[n] = total;
    flowY0 = y0; flowStep = dy; flow = table;
  }

  /**
   * 문서 y -> 리본 진행 길이(px). 단조 증가, dLen/dY는 대략 [1, k] 안(평활 후). 스크롤 진행의 정식 입력.
   * 예) ribbon.progressAt(scrollY + innerHeight * 0.7)
   * @param {number} docY 문서 y(px, scrollY 포함). 박스 위 -> 0, 경로 끝 높이 이상 -> total
   * @returns {number} 0..total
   */
  function progressAt(docY) {
    if (!flow) return lengthAtY(docY);
    const t = (docY - boxTop - flowY0) / flowStep, n = flow.length - 1;
    if (t <= 0) return 0;
    if (t >= n) return total;
    const i = Math.floor(t);
    return flow[i] + (flow[i + 1] - flow[i]) * (t - i);
  }
  /** progressAt의 기울기 상한 k를 바꾸고 테이블을 다시 만든다(기본 FLOW_K=1.7). */
  function setFlowLimit(k) {
    const next = Math.max(1.05, +k || FLOW_K);
    if (next === flowK) return;
    flowK = next;
    buildProgress();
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
    const a = clamp(startLen, 0, total);
    const sTip = tipStrength(len, a);
    if (Math.abs(len - written) < 0.1 && Math.abs(sTip - writtenS) < 0.002 && len !== 0 && len !== total) return;
    written = len; writtenS = sTip;
    const cut = sTip > 0 && len > a;                                    // 진행 중 선단 면 사용(본체는 butt)
    const body = cut ? clamp(tipSpan(len, sTip).from, a, len) : len;   // 본체 dash 끝
    drawTip(len, cut ? sTip : 0, a);
    const tip = a > 0 && len <= a + 0.5 ? -Infinity : yAtLength(body);
    for (const tile of tiles) {
      const state = tip === -Infinity || tip <= tile.t0 - reach ? 'empty'
        : tip >= tile.t1 + reach ? (a > 0 ? 'fulla' : 'full') : 'dash';
      if (state === 'empty') {
        if (tile.state === 'empty') continue;
        for (const p of tile.paths) p.style.visibility = 'hidden';
      } else if (state === 'full') {
        if (tile.state === 'full') continue;
        for (const p of tile.paths) { p.style.visibility = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; p.style.strokeLinecap = ''; }
      } else {
        // 보이는 구간 [a, b]: dash 길이 b-a, 오프셋 -a (a 앞쪽은 gap에 걸려 가려진다). a=0이면 기존 동작과 같다
        const b = state === 'fulla' ? total : body;
        const dash = `${(b - a).toFixed(2)} ${(total * 2).toFixed(2)}`, off = `${(-a).toFixed(2)}`;
        const cap = cut && state === 'dash' ? 'butt' : '';   // fulla(시작~끝 완성)는 둥근 캡 그대로
        for (const p of tile.paths) { p.style.visibility = ''; p.style.strokeDasharray = dash; p.style.strokeDashoffset = off; p.style.strokeLinecap = cap; }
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
  /**
   * 길이 -> 중심선 좌표. **박스(컨테이너 .c-ribbon) 기준 px** — 레거시(jelly-hero). 문서 좌표가 필요하면 tipPoint.
   * @returns {{x:number,y:number}|null}
   */
  function pointAtLength(len) {
    if (!pxs.length) return null;
    const t = clamp(len / total, 0, 1) * (pxs.length - 1), i = Math.min(pxs.length - 2, Math.floor(t)), f = t - i;
    return { x: pxs[i] + (pxs[i + 1] - pxs[i]) * f, y: pys[i] + (pys[i + 1] - pys[i]) * f };
  }
  /**
   * 길이 -> 중심선 좌표. **문서 좌표 px**(scrollX/scrollY 포함, 화면 좌표 = 값 - scroll). 캐시된 ~10px 샘플 선형 보간.
   * @param {number} len 0..total(범위 밖은 끝점으로 고정)
   * @returns {{x:number,y:number}|null}
   */
  function tipPoint(len) {
    const p = pointAtLength(len);
    return p && { x: boxLeft + p.x, y: boxTop + p.y };
  }
  /**
   * 길이 -> 진행 방향 단위 접선 {x, y}와 각도 angle(rad, atan2(y, x): 0 = 오른쪽, +π/2 = 아래). 좌표계 무관(방향만).
   * 샘플 한 칸 앞뒤 중앙차분이라 구간 경계에서도 연속이다.
   * @param {number} len
   * @returns {{x:number,y:number,angle:number}|null}
   */
  function tangentAt(len) {
    if (!pxs.length) return null;
    const h = total / (pxs.length - 1);
    const L = clamp(len, h, total - h);
    const a = pointAtLength(L - h), b = pointAtLength(L + h);
    const dx = b.x - a.x, dy = b.y - a.y, m = Math.hypot(dx, dy) || 1;
    return { x: dx / m, y: dy / m, angle: Math.atan2(dy, dx) };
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
    boxLeft = rect.left + window.scrollX;
    const geo = mobileQuery.matches ? mobileGeometry(root, container, W, H) : desktopGeometry(root, container, W, H);   // 레이아웃 박스(transform 무시) 기준
    if (!geo) return;
    buildMs = geo.fairMs; fairRatio = geo.fairRatio;
    const next = `${W}|${H}|${geo.stroke}|${geo.d}|${(Math.round(boxTop) - boxTop).toFixed(2)}`;   // 스냅 오프셋이 바뀌면 재빌드
    if (next === key) return;
    key = next;
    build(geo, W, H);
    buildLookup(geo, H);
    buildProgress();
    contact = findContact(geo, root, container, pointAtLength, total);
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
