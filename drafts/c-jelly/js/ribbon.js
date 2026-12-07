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
// 실제 시작점은 이 앞에 withEntry가 덧붙이는 화면 밖 진입점이다(시작 캡이 화면에 보이지 않게).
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
// 완성(total)·시작 직후는 s -> 0(HANDOFF '둥근 선단 유지'는 완성 상태 기준).
// (둥근 캡 위에 테이퍼를 덧대면 턴 바깥쪽에서 캡 원이 비어져 나오고, 작은 끝 반원은 구슬처럼 보여 반타원으로 정리)
const TIP_LEN = 1.6;        // s=1일 때 캡 길이(반폭 배수). 1 = 둥근 캡
const TIP_P = 2.5;          // 캡 프로필 초타원 지수(2 = 타원). 클수록 끝까지 폭을 유지해 턴 안쪽이 덜 꺾인다

// ---------- 젤리 재질(광택·가장자리) — filter 없이 얇은 오버레이 stroke ----------
// 가장자리: 양쪽 윤곽 안쪽 EDGE_IN·반폭에 얇은 흰 선(inner edge highlight). 중심선 샘플의 평행 곡선(resize 때 한 번 계산).
// 광택: 중심선에서 GLOSS_SIDE·반폭 옆 평행 곡선 위의 흰 줄무늬(넓은 저투명 + 가는 밝은 심, round cap = 말랑한 끝).
//   줄무늬 위상 = drawn × GLOSS_RATE → 스크롤(진행)의 순수 함수. 스크롤이 멈추면 정지(idle 흐름 없음 — 매 프레임 비용 0).
//   완성 타일은 CSS 변수 --rfx-gl(컨테이너 1곳 쓰기)로 dashoffset만 움직이고, 선단 타일만 dash 목록을 다시 쓴다.
// 2026-12-08 사용자 피드백: 리본 위 흰 선(가장자리·광택)과 정거장 링 제거. 다시 켜려면 true.
const SHOW_SHEEN = false;   // 가장자리 선 + 광택 줄무늬
const SHOW_RINGS = false;   // 정거장 링
const EDGE_IN = 0.07;       // 가장자리 선 안쪽 들여쓰기(반폭 배수)
const EDGE_A = 0.5;         // 가장자리 선 불투명도
const GLOSS_SIDE = 0.36;    // 광택 줄 위치(반폭 배수, 진행 방향 오른손 쪽)
const GLOSS_LEN = 0.85;     // 줄무늬 길이(띠 굵기 배수)
const GLOSS_PERIOD = 2.6;   // 줄무늬 간격(띠 굵기 배수)
const GLOSS_RATE = 0.42;    // 선단 진행 1px당 광택 이동(px) — 선단보다 느리게 뒤따라 흐른다
const GLOSS_WIDE = [0.2, 0.15];    // [굵기(반폭 배수), 불투명도] 넓은 번짐
const GLOSS_CORE = [0.065, 0.42];  // 가는 심

// ---------- 정거장 링 ----------
// 정거장 설명(01 VOTE·02 CHECK·03 YOUR PICK)에 가장 가까우면서 폰·스트립·설명과 겹치지 않는 리본 중심선 위 점(길이 단조 증가).
// 선단(drawn)이 그 길이에 닿는 순간 .is-on → CSS 팝(탄성 scale + 바깥 파동 1회). 되감으면 해제. 첫 판정은 애니메이션 없이(.is-still).
const RING_COLORS = ['#FF7F6E', '#EE4F93', '#B07BE8'];
const el =(tag, attrs = {}) => {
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

// 진입부: 첫 현(점0 -> 점1) 방향을 거꾸로 늘여 화면 왼쪽 밖(x = -(반폭 + 0.08W))에 시작점을 하나 덧붙인다.
// 같은 직선 위라 이후 경로·방향은 그대로이고, 둥근 시작 캡은 언제나 화면 밖 → 리본은 처음부터 화면 밖에서 흘러 들어온다.
function withEntry(points, W, stroke) {
  const [a, b] = points, dx = b[0] - a[0], x = -(stroke * 0.5 + W * 0.08);
  if (a[0] <= x || dx <= 0) return points;
  return [[x, a[1] - (b[1] - a[1]) * (a[0] - x) / dx], ...points];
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
  const pts = withEntry(DESKTOP_POINTS.map(([x, y]) => [x * W, y * FLOW_RATIO0 * W]), W, stroke);   // y는 이전 박스 비율(3.2222) 기준 절대 위치 — 박스를 줄여도 앞 구간 경로 유지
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
  const entered = withEntry(points, W, stroke);
  return finish(entered, smoothSegments(entered), { stroke, mobile: true, tailStart: Infinity, pad: Math.ceil(stroke * 0.6) });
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
 *  - 박스 좌표(px, .c-ribbon 왼쪽 위 = 0,0): pointAtLength(len)
 *  - 길이(px, 0..total): 중심선 시작(화면 밖 진입점)부터의 경로 길이. drawn/setDrawn/contact.len 모두 이 단위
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
  let pxs = [], pys = [], strokeW = 0;   // 중심선 샘플(좌표·접선 룩업)
  let contact = null;   // 리본이 전광판 블롭 가장자리에 닿는 지점 { len, ox, oy(씬 기준 0~1) }
  let boxLeft = 0;      // 박스(컨테이너) 왼쪽의 문서 x
  let fairRatio = Infinity, buildMs = 0;
  let tipSvg = null, tipLayer = null, tipPath = null, tipRim = null, tipOn = false, writtenS = -1, butt = false;
  let capSvg = null, capDot = null;   // butt일 때 시작점의 둥근 캡을 대신 그리는 원
  let flowK = FLOW_K, flowY0 = 0, flowStep = 1, flow = null;   // progressAt 테이블(박스 y 등간격 -> 길이)
  let fx = null;        // 재질 오버레이: { edges: [{d, cum}] x2, gloss: {d, cum, s, P} } (buildLookup)
  let rings = [], glossKey = '';
  // 앞 레이어 컨테이너: .c-flow__box 바로 다음 형제(같은 inset 0 박스 좌표). 앞 리본 타일 + 정거장 링
  const front = { node: document.createElement('div'), svgHost: document.createElement('div'), rings: document.createElement('div'), tile: null, use: null, on: false };
  front.node.className = 'c-ribbon-front';
  front.node.setAttribute('aria-hidden', 'true');
  front.svgHost.className = 'c-ribbon-front__svg';
  front.rings.className = 'c-ribbon-front__rings';
  front.node.append(front.svgHost, front.rings);
  (root.querySelector('.c-flow__box') || container).after(front.node);
  const api = {
    get contact() { return contact; },
    get stroke() { return strokeW; },
    pointAtLength,
    progressAt, tipPoint, tangentAt, setFlowLimit,
    get flowLimit() { return flowK; },
    get fairRatio() { return fairRatio; },   // 진단: 중심선 최소 곡률반경 / 반폭
    get buildMs() { return buildMs; },     // 진단: 중심선 페어링 소요(ms, 캐시 미스 때 값)
    get total() { return total; },
    get boxTop() { return boxTop; },
    get drawn() { return drawn; },
    resize, setDrawn, lengthAtY, destroy, setFront,
    get rings() { return rings.map(({ len, x, y, on }) => ({ len, x, y, on })); },   // 진단
    set onVisible(fn) { onVisible = fn; },
  };

  let uid = 0;
  // 타일 하나: 본체(그라데이션 stroke) + 가장자리 두 줄 + 광택 두 줄. 상태(empty/full/dash)는 flush가 layer 단위로 바꾼다.
  // x0·width: 타일 SVG의 박스 기준 왼쪽·폭. clip: 앞 레이어처럼 영역을 자를 때 clipPath id
  function makeTile(geo, { x0, top, width, span, gid, clip }) {
    const w = geo.stroke;
    // viewBox를 쓰지 않는다: 비정수 DPR에서 박스가 기기 픽셀로 스냅되면 viewBox 배율(meet)이 타일마다 미세하게 달라져
    // 띠 가장자리가 이음새에서 어긋난다. 1:1 사용자 좌표 + translate로 모든 타일이 같은 좌표를 그린다.
    const svg = el('svg', { width, height: span, focusable: 'false', 'aria-hidden': 'true' });
    const layer = el('g', { transform: `translate(${round(-x0)} ${round(-top)})` });
    Object.assign(svg.style, { position: 'absolute', left: `${x0}px`, top: `${top}px`, width: `${width}px`, height: `${span}px`, display: 'block' });
    // 본색: 위에서 아래로 브랜드 그라데이션 -> 라벤더. 타일 고유 id.
    const grad = el('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: round(geo.start[0]), y1: round(geo.start[1]), x2: round(geo.end[0]), y2: round(geo.end[1]) });
    for (const [offset, color] of GRAD_STOPS) grad.append(el('stop', { offset, style: `stop-color:${color}` }));
    const defs = el('defs');
    defs.append(grad);
    const body = el('path', { d: geo.d, fill: 'none', stroke: `url(#${gid})`, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const ew = round(clamp(w * 0.006, 1.25, 2.5));
    const edges = fx.edges.map((o) => el('path', { d: o.d, fill: 'none', stroke: '#fff', 'stroke-opacity': EDGE_A, 'stroke-width': ew, 'stroke-linejoin': 'round' }));
    const g = fx.gloss, dash = `${round(g.s)} ${round(g.P - g.s)}`;
    const gloss = [GLOSS_WIDE, GLOSS_CORE].map(([k, a]) => el('path', { d: g.d, fill: 'none', stroke: '#fff', 'stroke-opacity': a, 'stroke-width': round(w * 0.5 * k), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': dash, style: 'stroke-dashoffset:var(--rfx-gl,0px)' }));
    // 자르기는 translate 안쪽 그룹에 건다(clipPath 좌표 = 박스 좌표)
    const inner = clip ? el('g', { 'clip-path': `url(#${clip.id})` }) : layer;
    if (clip) { defs.append(clip); layer.append(inner); }
    if (SHOW_SHEEN) inner.append(body, ...edges, ...gloss);
    else { inner.append(body); edges.length = 0; gloss.length = 0; }
    layer.style.visibility = 'hidden';   // 첫 setDrawn 전에 완성 상태로 번쩍이지 않게
    svg.append(defs, layer);
    return { svg, layer, inner, body, edges, gloss, t0: top, t1: top + span, state: '' };
  }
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
      return makeTile(geo, { x0: -pad, top, width: W + pad * 2, span, gid: `c-rg-${group}-${i}` });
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
    // 선단 면 + 가장자리 선(타일의 가장자리 하이라이트가 둥근 선단을 감아 돈다). 앞 레이어는 이 그룹을 <use>로 참조
    tipPath = el('path', { fill: t.fill });
    tipRim = el('path', { fill: 'none', stroke: '#fff', 'stroke-opacity': EDGE_A, 'stroke-width': round(clamp(w * 0.006, 1.25, 2.5)), 'stroke-linejoin': 'round' });
    const tipGroup = el('g', { id: `c-rtip-${group}` });
    tipGroup.append(tipPath);
    if (SHOW_SHEEN) tipGroup.append(tipRim);
    tipLayer.append(tipGroup);
    const c = small(Math.ceil(w + 4), `c-rg-${group}-cap`);
    capSvg = c.svg;
    capDot = el('circle', { r: round(w / 2), fill: c.fill });
    c.layer.append(capDot);
    tipOn = false; writtenS = -1; butt = false;
    container.replaceChildren(...tiles.map((t) => t.svg), capSvg, tipSvg);
    buildFront(geo, W, group);
  }

  // ---------- 앞 레이어(깊이): 리본이 VOTE 폰 '뒤'(기본 레이어)로 지나가고, CHECK 스트립에서는 패널 '위'·카드 '아래'로 나온다 ----------
  // 같은 경로를 박스 밖 형제 요소(.c-ribbon-front, .c-flow__box 다음 = 콘텐츠 위)에 한 타일로 복제하고
  // clipPath(패널 + 그림자 영역 − 카드 li 영역, evenodd)로 자른다. 카드(이미지·글자)는 늘 리본 위 → 가독성 유지.
  // 뒤 레이어와 같은 그라데이션·dash라 경계에서 이음새가 없다. 선단 캡은 <use>로 같은 path를 참조(매 프레임 추가 쓰기 0).
  // 카드가 들어오는 중(슬라이드·페이드)에는 꺼 두고, 다 들어오면 켠다(setFront — scroll.js renderCards).
  function buildFront(geo, W, group) {
    front.tile = null; front.use = null;
    const strip = root.querySelector('[data-cards]');
    const panel = strip && boxOf(strip, container, true);
    if (!panel || !panel.w) { front.svgHost.replaceChildren(); return; }
    const pad = geo.pad, shadow = Math.ceil(geo.stroke * 0.12) + 24;   // 패널 그림자(아래로 번짐)까지 앞으로
    const x0 = Math.floor(Math.max(-pad, panel.x - 4)), x1 = Math.ceil(Math.min(W + pad, panel.x + panel.w + 4));
    const y0 = Math.floor(panel.y - 4), y1 = Math.ceil(panel.y + panel.h + shadow);
    if (x1 <= x0) { front.svgHost.replaceChildren(); return; }
    let d = `M${x0} ${y0}H${x1}V${y1}H${x0}Z`;
    // 구멍(= 리본 위로 남는 것): 카드 본문(둥근 모서리 그대로) + 라벨(알약·캡션)을 감싼 작은 둥근 판.
    // 레이아웃 박스(등장 슬라이드 transform 무시 = 최종 자리)
    const hole = (b, r) => {
      r = Math.min(r, b.w / 2, b.h / 2);
      const x = round(b.x), y = round(b.y), w = round(b.w), h = round(b.h), q = round(r);
      return `M${x + q} ${y}H${round(x + w - q)}A${q} ${q} 0 0 1 ${x + w} ${y + q}V${round(y + h - q)}A${q} ${q} 0 0 1 ${round(x + w - q)} ${y + h}H${x + q}A${q} ${q} 0 0 1 ${x} ${round(y + h - q)}V${y + q}A${q} ${q} 0 0 1 ${x + q} ${y}Z`;
    };
    const lpad = Math.max(5, geo.stroke * 0.02);
    strip.querySelectorAll('[data-card]').forEach((card) => {
      const post = card.querySelector('.c-card__post');
      const pb = boxOf(post || card, container, true);
      if (pb) d += hole(pb, post ? parseFloat(getComputedStyle(post).borderTopLeftRadius) || 0 : 0);
      const parts = [...card.querySelectorAll('.c-card__meta > *')].map((n) => boxOf(n, container, true)).filter((b) => b && b.w);
      if (!parts.length) return;
      const lx = Math.min(...parts.map((b) => b.x)) - lpad * 2, ly = Math.min(...parts.map((b) => b.y)) - lpad;
      const rx = Math.max(...parts.map((b) => b.x + b.w)) + lpad * 2, ry = Math.max(...parts.map((b) => b.y + b.h)) + lpad;
      d += hole({ x: lx, y: ly, w: rx - lx, h: ry - ly }, lpad * 2.4);
    });
    const clip = el('clipPath', { id: `c-rclip-${group}`, clipPathUnits: 'userSpaceOnUse' });
    clip.append(el('path', { d, 'clip-rule': 'evenodd' }));
    const tile = makeTile(geo, { x0, top: y0, width: x1 - x0, span: y1 - y0, gid: `c-rg-${group}-front`, clip });
    const use = el('use', { href: `#c-rtip-${group}` });
    use.style.visibility = 'hidden';
    tile.inner.append(use);
    front.tile = tile; front.use = use;
    front.svgHost.replaceChildren(tile.svg);
  }
  function setFront(on) {
    on = !!on;
    if (on === front.on) return;
    front.on = on;
    front.node.classList.toggle('is-front', on);
    if (on && front.tile) { front.tile.state = ''; front.node.style.setProperty('--rfx-gl', glossKey || '0px'); written = -1; flush(); }
  }

  // ---------- 정거장 링 ----------
  // 물체(폰·스트립·설명) 레이아웃 박스를 피해, 각 정거장 중심에 가장 가까운 중심선 위 점을 고른다(길이 단조 증가).
  function placeRings(geo, W) {
    if (!SHOW_RINGS) { rings = []; front.rings.replaceChildren(); return; }
    const R = clamp(geo.stroke * 0.075, 11, 26);
    const box = (n, layout) => n && boxOf(n, container, layout);
    const phones = [...root.querySelectorAll('.c-phone')];
    const vote = box(root.querySelector('.c-phone--vote') || phones[0], true);
    const win = box(root.querySelector('.c-phone--win') || phones[1], true);
    const strip = box(root.querySelector('[data-cards]'), true);
    const obstacles = [vote, win, strip, ...[...root.querySelectorAll('.c-step')].map((n) => box(n))].filter(Boolean);
    const margin = R + Math.max(14, geo.stroke * 0.06);
    const blocked = (p) => p.x < R + 10 || p.x > W - R - 10 || obstacles.some((b) => p.x > b.x - margin && p.x < b.x + b.w + margin && p.y > b.y - margin && p.y < b.y + b.h + margin);
    const end = contact ? contact.len - geo.stroke : total;
    const step = 6;
    let from = 0;
    const out = [];
    // 기준점 = 각 정거장 설명(01·02·03) 중심, 없으면 목업. 링은 설명 가까이 리본이 '비어 있는' 자리에 앉는다
    [vote, strip, win].forEach((obj, i) => {
      const st = box(root.querySelector(`[data-step="${i + 1}"]`)) || obj;
      if (!st) return;
      const cx = st.x + st.w / 2, cy = st.y + st.h / 2;
      let best = -1, bestD = Infinity;
      for (let l = from; l <= end; l += step) {
        const p = pointAtLength(l);
        if (blocked(p)) continue;
        const dd = Math.hypot(p.x - cx, p.y - cy);
        if (dd < bestD) { bestD = dd; best = l; }
      }
      if (best < 0) return;
      const p = pointAtLength(best);
      out.push({ len: best, x: p.x, y: p.y, color: RING_COLORS[i] });
      from = best + geo.stroke;
    });
    rings = out.map((r) => {
      const node = document.createElement('span');
      node.className = 'c-rring';
      node.style.cssText = `--r:${round(R)}px;--c:${r.color};transform:translate(${round(r.x - R)}px,${round(r.y - R)}px)`;
      node.innerHTML = '<i class="c-rring__wave"></i><i class="c-rring__dot"></i>';
      return { ...r, node, on: null };
    });
    front.rings.replaceChildren(...rings.map((r) => r.node));
  }
  function renderRings(len) {
    for (const r of rings) {
      const on = len >= r.len;
      if (on === r.on) continue;
      const first = r.on === null;
      r.on = on;
      r.node.classList.toggle('is-on', on);
      r.node.classList.toggle('is-still', first);   // 첫 판정(로드·리사이즈)은 팝 없이 그 상태로
    }
  }

  // 테이퍼 세기(0..1). 시작 직후(보이는 길이가 짧을 때)·끝 근처는 0으로 풀어 둥근 캡과 이어진다.
  function tipStrength(len) {
    const hw = strokeW / 2, L = TIP_LEN * hw;
    if (!hw || len <= 0) return 0;
    const ss = (v) => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };
    return ss((len - hw * 0.5) / L) * ss((total - len) / L);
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
  function drawTip(len, s) {
    if (!tipSvg) return;
    if (s <= 0) { if (tipOn) { tipSvg.style.visibility = 'hidden'; capSvg.style.visibility = 'hidden'; if (front.use) front.use.style.visibility = 'hidden'; tipOn = false; } return; }
    const hw = strokeW / 2, { from, spine } = tipSpan(len, s), n = 48;
    const left = [], right = [], inL = [], inR = [];
    const e = hw * EDGE_IN, pw = 2 + (TIP_P - 2) * s;   // pw: s=0에서 정확히 원(2)
    const side = (l, h, L, R) => {
      const c = pointExt(l), g = tangentAt(Math.min(l, total));
      L.push([c.x - g.y * h, c.y + g.x * h]);
      R.push([c.x + g.y * h, c.y - g.x * h]);
    };
    for (let i = 0; i <= n; i++) {
      const t = Math.sin(i / n * Math.PI / 2);   // 끝(원 프로필이 급한 곳)에 샘플을 몰아준다
      const prof = Math.pow(Math.max(0, 1 - Math.pow(t, pw)), 1 / pw);
      side(Math.max(0, i === 0 ? from - 1 : from + spine * t), hw * prof, left, right);          // 1px 겹쳐 본체와 이음새 없음
      side(Math.max(0, i === 0 ? from - 1 : from + (spine - e) * t), (hw - e) * prof, inL, inR);  // 안쪽 가장자리 선(같은 프로필을 e만큼 줄임)
    }
    const f = (p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`;
    let d = `M${f(left[0])}`, r = `M${f(inL[0])}`;
    for (let i = 1; i <= n; i++) { d += `L${f(left[i])}`; r += `L${f(inL[i])}`; }
    for (let i = n - 1; i >= 0; i--) { d += `L${f(right[i])}`; r += `L${f(inR[i])}`; }
    tipPath.setAttribute('d', d + 'Z');
    tipRim.setAttribute('d', r);
    const size = +tipSvg.dataset.size, c = pointExt(from + spine * 0.5);
    const ox = Math.round(c.x - size / 2), oy = Math.round(c.y - size / 2);
    tipLayer.setAttribute('transform', `translate(${-ox} ${-oy})`);
    tipSvg.style.transform = `translate(${ox}px, ${oy}px)`;
    // 시작점 캡: 본체가 butt라 시작이 잘리지 않게 같은 반폭 원을 둔다(둥근 캡과 같은 모양, 진입점이라 화면 밖)
    const cs = +capSvg.dataset.size, p0 = pointAtLength(0), cx = Math.round(p0.x - cs / 2), cy = Math.round(p0.y - cs / 2);
    capDot.setAttribute('cx', round(p0.x)); capDot.setAttribute('cy', round(p0.y));
    capSvg.firstChild.nextSibling.setAttribute('transform', `translate(${-cx} ${-cy})`);
    capSvg.style.transform = `translate(${cx}px, ${cy}px)`;
    if (!tipOn) { tipSvg.style.visibility = ''; capSvg.style.visibility = ''; if (front.use) front.use.style.visibility = ''; tipOn = true; }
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
    pxs = []; pys = []; strokeW = geo.stroke;
    for (let i = 0; i <= count; i++) {
      const len = total * i / count;
      const q = at(len);
      sy.push(q.y);
      pxs.push(q.x); pys.push(q.y);
      sl.push(len);
    }
    buildFx(geo);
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

  // 재질 오버레이 평행 곡선: 중심선 샘플(~10px)을 법선 방향으로 off만큼 민 폴리라인 + 누적 길이(중심 길이 -> 곡선 길이 변환용).
  // 최소 곡률반경 >= 반폭 x 1.75(fairCenterline)라 반폭 안쪽 평행 곡선은 접히지 않는다.
  function offsetCurve(off) {
    const n = pxs.length, cum = new Float64Array(n);
    let d = '', px = 0, py = 0;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      const tx = pxs[b] - pxs[a], ty = pys[b] - pys[a], m = Math.hypot(tx, ty) || 1;
      const x = pxs[i] - ty / m * off, y = pys[i] + tx / m * off;   // 진행 방향 오른손 쪽(+off)
      if (i) cum[i] = cum[i - 1] + Math.hypot(x - px, y - py);
      d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
      px = x; py = y;
    }
    return { d, cum };
  }
  function buildFx(geo) {
    const hw = geo.stroke / 2, e = hw * (1 - EDGE_IN);
    const gloss = offsetCurve(hw * GLOSS_SIDE);
    fx = { edges: [offsetCurve(e), offsetCurve(-e)], gloss: Object.assign(gloss, { s: geo.stroke * GLOSS_LEN, P: geo.stroke * GLOSS_PERIOD }) };
    glossKey = '';
  }
  // 중심 길이 -> 평행 곡선 길이
  function along(curve, len) {
    const last = curve.cum.length - 1, t = clamp(len / total, 0, 1) * last, i = Math.min(last - 1, Math.floor(t));
    return curve.cum[i] + (curve.cum[i + 1] - curve.cum[i]) * (t - i);
  }
  // 광택 위상(곡선 길이 px, 0..P): 선단 진행의 순수 함수
  const glossPhase = () => ((drawn * GLOSS_RATE) % fx.gloss.P + fx.gloss.P) % fx.gloss.P;
  // 선단 타일의 광택 dash: [0, end] 안의 줄무늬만 명시 목록으로(완성 타일 패턴과 같은 위상). 0 길이 dash(round cap 점) 없이 첫 간격은 offset으로
  function glossDash(end) {
    const { s, P } = fx.gloss, ph = glossPhase(), out = [];
    let first = -1, pos = 0;
    for (let a = ph - P; a < end; a += P) {
      const s0 = Math.max(a, 0), e0 = Math.min(a + s, end);
      if (e0 <= s0) continue;
      if (first < 0) first = s0; else out.push((s0 - pos).toFixed(1));
      out.push((e0 - s0).toFixed(1));
      pos = e0;
    }
    if (first < 0) return null;
    out.push((total * 3).toFixed(0));
    return { dash: out.join(' '), offset: `${(-first).toFixed(1)}px` };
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
    if (!fx) return;   // 아직 빌드 전(박스 크기 0 등)
    const len = clamp(drawn, 0, total);
    const sTip = tipStrength(len);
    if (Math.abs(len - written) < 0.1 && Math.abs(sTip - writtenS) < 0.002 && len !== 0 && len !== total) return;
    written = len; writtenS = sTip;
    const cut = sTip > 0;                                              // 진행 중 선단 면 사용(본체는 butt)
    const body = cut ? clamp(tipSpan(len, sTip).from, 0, len) : len;   // 본체 dash 끝
    drawTip(len, cut ? sTip : 0);
    const tip = yAtLength(body);
    // 광택 위상: 완성 타일은 컨테이너 CSS 변수 하나로 흐른다(앞 레이어는 켜져 있을 때만 같은 값)
    const gl = `${(-glossPhase()).toFixed(1)}px`;
    if (gl !== glossKey) {
      glossKey = gl;
      container.style.setProperty('--rfx-gl', gl);
      if (front.on && front.tile) front.node.style.setProperty('--rfx-gl', gl);
    }
    let dashes = null;   // 선단 타일용 dash 문자열(타일 여러 장이 같은 값을 쓴다 — 한 번만 만든다)
    const apply = (tile) => {
      const state = tip === -Infinity || tip <= tile.t0 - reach ? 'empty' : tip >= tile.t1 + reach ? 'full' : 'dash';
      if (state === 'empty') {
        if (tile.state !== 'empty') tile.layer.style.visibility = 'hidden';
      } else if (state === 'full') {
        if (tile.state === 'full') return;
        tile.layer.style.visibility = '';
        for (const p of [tile.body, ...tile.edges]) { p.style.strokeDasharray = ''; p.style.strokeLinecap = ''; }
        for (const p of tile.gloss) { p.style.visibility = ''; p.style.strokeDasharray = ''; p.style.strokeDashoffset = ''; }
      } else {
        // 보이는 구간 [0, body]: dash 길이 body. 가장자리·광택은 평행 곡선 길이로 환산
        if (!dashes) {
          const big = (total * 3).toFixed(0);
          // 광택은 round cap이 선단 면 밑으로 파고들지 않게 캡 반지름만큼 먼저 끝낸다
          dashes = { body: `${body.toFixed(2)} ${big}`, edges: fx.edges.map((c) => `${along(c, body).toFixed(2)} ${big}`), gloss: glossDash(along(fx.gloss, body) - strokeW * GLOSS_WIDE[0] * 0.25) };
        }
        tile.layer.style.visibility = '';
        tile.body.style.strokeDasharray = dashes.body;
        tile.body.style.strokeLinecap = cut ? 'butt' : '';
        tile.edges.forEach((p, i) => { p.style.strokeDasharray = dashes.edges[i]; });
        for (const p of tile.gloss) {
          if (!dashes.gloss) { p.style.visibility = 'hidden'; continue; }
          p.style.visibility = ''; p.style.strokeDasharray = dashes.gloss.dash; p.style.strokeDashoffset = dashes.gloss.offset;
        }
      }
      tile.state = state;
    };
    tiles.forEach(apply);
    if (front.tile && front.on) apply(front.tile);
    renderRings(len);
  }

  /**
   * 길이 -> 중심선 좌표. **박스(컨테이너 .c-ribbon) 기준 px**. 문서 좌표가 필요하면 tipPoint.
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
    buildLookup(geo, H);   // 재질 평행 곡선(fx)을 타일이 쓰므로 먼저
    build(geo, W, H);
    buildProgress();
    contact = findContact(geo, root, container, pointAtLength, total);
    placeRings(geo, W);
    written = -1;
    flush();
  }

  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) { written = -1; tiles.forEach((t) => { t.state = ''; }); if (front.tile) front.tile.state = ''; flush(); onVisible?.(); }
    }, { rootMargin: '300px 0px' })
    : null;
  io?.observe(container);
  // 리사이즈는 scroll.js의 측정 패스 한 곳에서만 수행(중복 ResizeObserver 제거).
  function destroy() { io?.disconnect(); front.node.remove(); }
  resize();
  return api;
}
