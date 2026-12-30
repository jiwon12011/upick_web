// 리본: 일정한 굵기의 넓고 평평한 그라데이션 띠(단색 면, 그림자·광택 레이어 없음).
// 일정 굵기 stroke 타일을 유지한다. 선단이 블롭에 닿으면 이미지/무지개 윤곽선으로 이어진다.
// 선단이 걸친 타일만 dash를 다시 쓰고, 진행원은 scroll.js 하나다.
import { BRAND_STOPS, brandVar } from './brand.js';
const SVG_NS = 'http://www.w3.org/2000/svg';
const TILE_DESKTOP = 560;   // 타일 높이(px): 모바일은 DPR3라 300으로 더 작게
const TILE_MOBILE = 300;
const LAYER_MIN_W = 3000;   // 이 폭부터 화면 근처 타일을 합성 레이어로
const SAMPLE = 10;          // lengthAtY 샘플 간격(px)
// progressAt: 스크롤 1px당 선단 진행(경로 px) 상한. 가로로 긴 구간에서 선단이 튀지 않게 누르고, 밀린 만큼 세로 구간에서 따라잡는다.
// 하한은 자연히 ~1(경로 길이 >= y 변화). 조정: ribbon.setFlowLimit(k)
const FLOW_K = 2.5;   // 높을수록 가로 구간 슬로우 모션이 약하다
const FLOW_DY = 4;          // progress 테이블 y 간격(px)
const FLOW_SMOOTH = 96;     // 속도(기울기) 평활 창 반폭(px, 2회 박스 필터 = 삼각 창). 상한/하한 사이 전환을 둥글게

// 색: 브랜드 그라데이션 -> 라벤더(designer v3). path 시작 -> 끝 방향(userSpaceOnUse). 색·정지점 출처는 js/brand.js(--b1~b4 변수 우선)
const GRAD_STOPS = BRAND_STOPS.map((offset, i) => [offset, brandVar(i)]);

// 데스크톱 중심선(상단 플로 박스 비율). 왼쪽 위에서 들어와 카드 뒤 대각선 -> 오른쪽 큰 턴
// -> 왼쪽으로 크게 쓸어내려 리워드 프레임에 안착. 진입 이후 중심선은 항상 화면 안, y는 단조 증가.
// 실제 시작점은 이 앞에 withEntry가 덧붙이는 화면 밖 진입점이다(시작 캡이 화면에 보이지 않게).
// 곡률: 이 점들은 '설계 곡선'이다. 실제 중심선은 fairCenterline이 다듬어 최소 곡률반경 >= 반폭 x FAIR_RATIO를 보장한다.
// 점을 크게 옮기면 ribbon.fairRatio 로 다시 확인.
const DESKTOP_POINTS = [
  // 턴은 길게 펴서 직선 뒤 급꺾임을 피한다(VOTE 폰 무릎, 카드 U턴)
  [-0.07, 0.015], [0.095, 0.07], [0.17, 0.13], [0.305, 0.198],
  [0.64, 0.26], [0.75, 0.30], [0.77, 0.37],
  // 02 → 03: 오른쪽 큰 굽이의 어깨부터 왼쪽으로 이어지는 긴 곡선으로 돌아서 WIN 폰 뒤를 따라 내려간다.
  // 마지막 점은 실제 WIN 폰 중심을 읽어 정렬해 태블릿·데스크톱 모두 목업 뒤로 지난다.
  // 폰·텍스트는 리본보다 위 레이어라 선은 폰 뒤로 가려지고 주변에서 다시 드러난다.
  [0.72, 0.40], [0.64, 0.42], [0.54, 0.44], [0.43, 0.46], [0.33, 0.48], [0.25, 0.51], [0.20, 0.56], [0.20, 0.64],
];

const FLOW_RATIO0 = 3.2222;
// 리본 시작부는 화면 왼쪽 가장자리에서 투명 → 불투명으로 녹아 들어온다(앞 섹션 → 플로 전환의 흐린 번짐과 어울리게).
// 진입 방향(첫 구간) 축의 선형 알파 마스크(SVG mask, userSpaceOnUse). 시작 = 중심선이 x = −반폭×LEAD_X0인 지점, 길이 = 굵기 × LEAD_LEN.
// 걸치는 타일(보통 1~2장)에만 붙는다 → 나머지 타일 비용 0. 굵기·모양은 그대로, 투명도만
const LEAD_X0 = 0.6;
const LEAD_LEN = 1.5;
const LEAD_STOPS = [[0, 0], [0.22, 0.1], [0.5, 0.45], [0.78, 0.85], [1, 1]];   // smoothstep 근사(시작·끝 완만)
// 진행 중 선두 = 본체 stroke의 round linecap(굵기와 정확히 같은 반원). 별도 헤드 도형·테이퍼 없음 → 이음새가 구조적으로 없다.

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
//    들어오는 쪽을 길게 둬 턴을 늦고 넓게 편다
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
//     가중 창은 0/1 계단이 아니라 코사인 테이퍼(가운데 1 → 가장자리 0) — 계단 창은 경계마다 곡률 턱을 남긴다
//  ③ 마무리 전역 평활(σ = FAIR_POST·반폭): ②가 남긴 미세 요철을 걷어 낸다(턴 반경은 사실상 그대로)
// 결과를 호 길이 등간격 매듭(≈ FAIR_KNOT px)의 C2 자연 3차 스플라인으로 다시 쓴다.
//  - C2 = 매듭에서 2차 도함수까지 연속 → 곡률 계단 없음
//  - 매듭을 전체 길이에 고르게 나눠 마지막 구간이 1~3px 조각이 되지 않는다(끝 갈고리 방지)
//  - 자연 끝(끝에서 2차 도함수 0) → 시작·끝 곡률 0, 블롭으로 곧게 들어간다
//  - 좌표는 소수 둘째 자리(0.1px 반올림 자체가 곡률 잡음을 만든다)
// resize/geometry 변경 때만 돈다(1440 기준 수 ms).
const FAIR_STEP = 6;        // 샘플 간격(px, 1920 기준 × pxScale — 큰 화면에서 띠가 굵어진 만큼 간격도 같이)
const FAIR_SIGMA = 0.64;    // ① 평활 폭(반폭 배수)
const FAIR_RATIO = 1.75;    // ② 목표 최소 곡률반경(반폭 배수). 요구 1.3 + 여유
const FAIR_TAPER = 1.5;     // ② 가중 창 반폭(반폭 배수) — 코사인으로 0까지
const FAIR_POST = 0.52;      // ③ 마무리 평활 폭(반폭 배수)
const FAIR_KNOT = 40;       // 출력 매듭 간격 목표(px, 1920 기준 × pxScale). 실제 간격 = 전체 길이 / round(길이 / 목표 간격)
const r2 = (v) => Math.round(v * 100) / 100;
// css --px = max(1px, 100vw / 1920): 1920 이하는 1, 넓으면 폭에 비례. 창 크기가 바뀌므로 상수로 두지 않고 계산할 때 읽는다
const pxScale = () => Math.max(1, innerWidth / 1920);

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
// n회 라플라시안(λ=.5)의 분산 = n·λ·h² -> σ(px)에 맞춘 횟수
const relaxCount = (sigma, step) => Math.ceil((sigma / step) ** 2 / 0.5);
// 폴리라인 P(호 길이 등간격 h)를 n등분한 매듭 위치를 4점 Catmull-Rom(균일)으로 보간 — 선형 보간의 현 처짐(곡률 잡음) 없이
function knotsAlong(P, n) {
  const last = P.length - 1, cum = new Float64Array(P.length);
  for (let i = 1; i <= last; i++) cum[i] = cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const K = [P[0].slice()];
  let j = 0;
  for (let q = 1; q < n; q++) {
    const s = cum[last] * q / n;
    while (j < last - 1 && cum[j + 1] < s) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = P[Math.max(0, j - 1)], b = P[j], c = P[j + 1], d = P[Math.min(last, j + 2)];
    const t2 = t * t, t3 = t2 * t;
    K.push([0, 1].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3)));
  }
  K.push(P[last].slice());
  return K;
}
// 매듭 K를 지나는 C2 자연 3차 스플라인(균일 매개변수) -> 베지어. 매듭 도함수 D: D[i-1] + 4D[i] + D[i+1] = 3(K[i+1] - K[i-1]), 끝: 2D0 + D1 = 3(K1 - K0)
function naturalSpline(K) {
  const n = K.length - 1, D = K.map(() => [0, 0]);
  if (n < 1) return D;
  const c = new Float64Array(n + 1);   // 토머스 알고리즘(삼중대각)
  for (const e of [0, 1]) {
    const r = new Float64Array(n + 1);
    for (let i = 0; i <= n; i++) r[i] = 3 * (K[Math.min(n, i + 1)][e] - K[Math.max(0, i - 1)][e]);
    let b = 2;
    c[0] = 1 / b; r[0] /= b;
    for (let i = 1; i <= n; i++) {
      b = (i === n ? 2 : 4) - c[i - 1];
      c[i] = 1 / b;
      r[i] = (r[i] - r[i - 1]) / b;
    }
    for (let i = n - 1; i >= 0; i--) r[i] -= c[i] * r[i + 1];
    for (let i = 0; i <= n; i++) D[i][e] = r[i];
  }
  return D;
}
function fairCenterline(segs, hw, px) {
  const step = FAIR_STEP * px, knot = FAIR_KNOT * px;
  let P = resample(sampleSegments(segs), step);
  // ① 전역
  const n1 = relaxCount(FAIR_SIGMA * hw, step);
  for (let it = 1; it <= n1; it++) { P = relax(P); if (it % 40 === 0) P = resample(P, step); }
  P = resample(P, step);
  // ② 국소: 반경 부족 점 둘레(±FAIR_TAPER·반폭)를 코사인 가중으로 평활. 곡률은 ±m 샘플 외접원으로 잰다(샘플 잡음 억제)
  const m = 3, kMax = 1 / (FAIR_RATIO * hw), S = Math.ceil(FAIR_TAPER * hw / step);
  const taper = Float32Array.from({ length: S + 1 }, (_, d) => 0.5 + 0.5 * Math.cos(Math.PI * d / (S + 1)));
  let worst = 0;
  for (let it = 0; it < 1500; it++) {
    const w = new Float32Array(P.length);
    worst = 0;
    for (let i = m; i < P.length - m; i++) {
      const k = curvature(P[i - m], P[i], P[i + m]);
      worst = Math.max(worst, k);
      if (k > kMax) for (let j = Math.max(1, i - S); j <= Math.min(P.length - 2, i + S); j++) { const t = taper[Math.abs(j - i)]; if (t > w[j]) w[j] = t; }
    }
    if (worst <= kMax) break;
    for (let r = 0; r < 4; r++) P = relax(P, w);
    if (it % 5 === 4) P = resample(P, step);
  }
  // ③ 마무리 전역 평활 + 최종 반경 재측정
  const n3 = relaxCount(FAIR_POST * hw, step);
  for (let it = 0; it < n3; it++) P = relax(P);
  P = resample(P, step);
  worst = 0;
  for (let i = m; i < P.length - m; i++) worst = Math.max(worst, curvature(P[i - m], P[i], P[i + m]));
  // 호 길이 등간격 매듭 -> C2 자연 스플라인 베지어.
  // cubics: d와 같은(반올림된) 제어점 — 길이·좌표 룩업을 SVG getPointAtLength 없이 JS로 만든다
  let len = 0;
  for (let i = 1; i < P.length; i++) len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]);
  const K = knotsAlong(P, Math.max(1, Math.round(len / knot))), D = naturalSpline(K);
  const cubics = new Float64Array((K.length - 1) * 8);
  let d = `M${r2(K[0][0])} ${r2(K[0][1])}`;
  for (let i = 0; i < K.length - 1; i++) {
    const a = K[i], b = K[i + 1];
    const c = [r2(a[0]), r2(a[1]), r2(a[0] + D[i][0] / 3), r2(a[1] + D[i][1] / 3), r2(b[0] - D[i + 1][0] / 3), r2(b[1] - D[i + 1][1] / 3), r2(b[0]), r2(b[1])];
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

// 3차 베지어 목록 -> 촘촘한 폴리라인 + 누적 길이. (세그먼트 ~40px당 24분할 ≈ 1.7px: 길이 오차 1e-4 수준)
function flattenCubics(cubics, sub = 24) {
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
//   getBoundingClientRect는 그걸 반영해 스크롤 위치마다 경로 d가 달라진다(측정 패스마다 전체 재빌드).
//   offset 체인은 transform을 보지 않는다(대신 정수 px). offsetParent가 없는 요소(SVG·fixed·display:none)는 rect로 폴백.
// layout = false: rect(소수 px). transform이 없는 요소(플로 박스·리워드 씬)용.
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
  const px = pxScale();
  const key = `${extra.stroke}|${px}|${segs.flat(2).map(round).join(',')}`;
  if (fairMemo.key !== key) { const t0 = performance.now(); fairMemo = { key, val: fairCenterline(segs, extra.stroke / 2, px) }; fairMemo.val.ms = performance.now() - t0; }
  const fair = fairMemo.val;
  const ys = fair.samples.map((p) => p[1]);
  return { d: fair.d, cubics: fair.cubics, fairRatio: fair.minRatio, fairMs: fair.ms, start: points[0], end: points[points.length - 1], minY: Math.min(...ys), maxY: Math.max(...ys), ...extra };
}

function desktopGeometry(root, origin, W, H) {
  const px = pxScale();
  const stroke = clamp(W * 0.21, 210 * px, 490 * px);   // style.css --ribbon-w 와 동일
  const flow = boxOf(root.querySelector('.c-flow__box'), origin);
  const reward = boxOf(root.querySelector('[data-reward]') || root.querySelector('[data-reward-frame]'), origin);   // 씬 기준(프레임은 진입 변형이 걸려 측정 부적합)
  const win = boxOf(root.querySelector('.c-phone--win'), origin, true);
  if (!flow || !reward) return null;
  const winCenter = win ? (win.x + win.w * .5) / W : .43;
  // WIN 폰이 설계 자리(박스 70%)보다 위에 있으므로(style.css --a-win-y) 02→03 구간 y를 그만큼 눌러 담는다.
  // 설계 좌표(DESKTOP_POINTS)는 그대로 두고, CHECK 아래(Y_HOLD)부터 설계 WIN 중심까지를 실제 WIN 중심으로 압축(SQ_POW 곡선), 그 아래는 같은 만큼 평행 이동.
  // 박스 아래 여백(margin-bottom)도 같은 양만큼 당겨졌으므로 리워드까지의 꼬리 모양은 이전과 같다. y 단조 증가 유지
  const SQ_POW = 1.4;    // 압축 곡선 지수(>1): 왼쪽으로 쓸어 가는 가로 구간을 더 위로 당겨 03 설명(폰 중심 위쪽)과 겹치지 않게, 폰 뒤 세로 하강은 덜 눌린다
  const Y_HOLD = 1.14;   // 압축 시작(W 배수, 압축 후 좌표) = [.77,.37] 점 — CHECK 폰 옆 큰 굽이는 그대로
  const winPlan = (flow.y + flow.h * .70) / W;
  const winReal = win ? (win.y + win.h * .5) / W : winPlan;
  const squeeze = (y) => (winReal >= winPlan - .001 || y <= Y_HOLD) ? y
    : y >= winPlan ? y - (winPlan - winReal) : Y_HOLD + (winReal - Y_HOLD) * ((y - Y_HOLD) / (winPlan - Y_HOLD)) ** SQ_POW;
  // CSS의 카드 이후 앵커 압축과 동일한 좌표 변환.
  const pts = withEntry(DESKTOP_POINTS.map(([x, y]) => {
    const originalY = y * FLOW_RATIO0;
    const compressedY = originalY <= .95 ? originalY : .95 + (originalY - .95) * .8;
    // 02 끝의 바깥 굽이는 03 상단에서만 오른쪽 레인을 유지한다.
    // 그 뒤는 설계한 왼쪽 곡선을 그대로 따라가고, 폰 뒤 구간만 WIN 폰 중심에 부드럽게 맞춘다.
    const clear03 = Math.min(1, Math.max(0, (originalY - 1.12) / .12));
    const laneX = originalY <= 1.24
      ? x + (Math.max(x, .70) - x) * clear03
      : originalY <= 1.66 ? x : x + (winCenter - x) * Math.min(1, (originalY - 1.66) / .4);
    return [laneX * W, squeeze(compressedY) * W];
  }), W, stroke);   // y는 박스 비율 3.2222 기준 절대 위치 — 박스 높이가 바뀌어도 앞 구간 경로 유지
  // 태블릿은 최소 굵기 240px 때문에 03 본문까지 띠가 걸친다. 목업/설명은 고정하고 왼쪽 레인만 좁힌다.
  const compact = innerWidth >= 768 && innerWidth < 1280;
  // compact 꼬리: 레인 위·아래 점을 살짝 안쪽/바깥으로 엇갈려(.15 -> .02 -> .08) 레인 전체가 같은 방향으로 완만히 휘는 한 호로 만든다.
  // (가운데 점이 바깥이면 S자로 출렁이고, 같은 x + 세로 접선이면 'ㄷ'자가 된다)

  // WIN 폰 뒤에서 리워드 프레임으로 바로 이어지는 한 번의 완만한 하강 호로 끝낸다.
  pts.push([reward.x + reward.w * .46, reward.y + reward.h * .52]);
  return finish(pts, smoothSegments(pts), { stroke, tailStart: Infinity, pad: Math.ceil(stroke * 0.6) });
}

// 모바일: 같은 S를 투표폰 -> 02 U play 폰 -> 두 번째 정지점 -> 리워드 앵커 위에 얹는다. 턴은 x 0.12W / 0.88W.
function mobileGeometry(root, origin, W, H) {
  const stroke = Math.min(W * 0.30, 210);   // style.css 모바일 --ribbon-w 와 동일. 상한 210 = 데스크톱 최소 굵기 → 767/768 경계에서 이어진다
  const right = W * 0.88, left = W * 0.115;
  const phones = root.querySelectorAll('[data-phone]');
  const vote = boxOf(phones[0], origin, true);
  const check = boxOf(root.querySelector('.c-phone--check'), origin, true);   // 02 U play 폰
  const stop2 = boxOf(root.querySelector('.c-phone--win') || phones[1], origin, true);   // 두 번째 정지점 = 두 번째 폰
  const reward = boxOf(root.querySelector('[data-reward]') || root.querySelector('[data-reward-frame]'), origin, true);
  if (![vote, check, reward].every(Boolean)) return null;
  const cy = (b) => b.y + b.h * 0.5, cx = (b) => b.x + b.w * 0.5;
  const raw = [
    [-W * 0.1, cy(vote) * 0.12],                  // 왼쪽 위에서만 진입
    [Math.max(cx(vote), W * 0.36), cy(vote) * 1.05],
    [right, cy(check)],
    stop2 ? [left, stop2.y + stop2.h * 0.38] : [left, cy(check) + stroke * 3],
  ];
  // y가 거꾸로 가면 선이 접힌다. 최소 간격을 강제해 단조 증가로 보정한다.
  const points = [];
  for (const p of raw) {
    const prev = points[points.length - 1];
    points.push(prev && p[1] < prev[1] + stroke * 1.8 ? [p[0], prev[1] + stroke * 1.8] : p);
  }
  // 카드(둥근 사각) 상단 중앙으로 수직 진입 — 리본이 윗변을 곧게 뚫고 들어간다
  points.push([cx(reward), reward.y - stroke * 0.48]);
  points.push([cx(reward), reward.y + reward.h * .45]);
  const entered = withEntry(points, W, stroke);
  return finish(entered, smoothSegments(entered), { stroke, mobile: true, tailStart: Infinity, pad: Math.ceil(stroke * 0.6) });
}

// 리본 중심선이 블롭(#reward-shape) 안으로 처음 들어가는 길이. 씬(변형 없음) 박스 기준으로 viewBox 좌표에 대응시킨다.
// 둥근 선단의 반폭이 외곽에 닿을 때부터 이미지/무지개색을 펼친다.
// 블롭 둘레 241점(viewBox 좌표)은 모양(d)에만 의존 -> d별로 한 번만 SVG에서 샘플링
// perf: getPointAtLength는 호출마다 윤곽을 처음부터 다시 잰다(241회면 로드 시간의 큰 몫).
//   값은 그대로 SVG에서 얻되 유휴 시간에 조금씩(blobPoints budget) 채우고,
//   다 차기 전에 필요하면(budget 없이 호출) 남은 점만 그 자리에서 채운다 -> 결과는 한 번에 잰 것과 같다.
let blobMemo = { d: '', points: null };
let blobWork = null;   // 진행 중 샘플링 { d, path(분리된 path), L, pts }
const BLOB_N = 240;
// perf(모바일): 직선·원호만으로 된 윤곽(모바일 둥근 사각 M/H/V/L/A/Z, 절대 좌표)은 SVG 없이 JS로 잰다 —
//   getPointAtLength 241회·isPointInFill(문서에 붙인 SVG → 강제 스타일·레이아웃)이 리워드 직전 동기 경로에서 빠진다.
//   곡선(C 등)이 섞인 데스크톱 블롭은 null → 기존 SVG 경로 그대로(결과 불변).
//   반환: 평탄화한 꼭짓점 배열(원호는 1/4바퀴당 64조각, 오차 < 0.01 단위) + 누적 길이
const flatMemo = new Map();
function flatPath(d) {
  if (flatMemo.has(d)) return flatMemo.get(d);
  let out = null;
  const tk = d.match(/[a-zA-Z]|-?(?:\d*\.\d+|\d+)(?:e-?\d+)?/g) || [];
  if (tk.every((t) => !/[a-zA-Z]/.test(t) || /[MLHVAZ]/.test(t))) {
    const P = []; let x = 0, y = 0, sx = 0, sy = 0, i = 0, cmd = '';
    const num = () => +tk[i++];
    const push = (px, py) => { P.push({ x: px, y: py }); x = px; y = py; };
    try {
      while (i < tk.length) {
        if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++];
        if (cmd === 'M') { push(num(), num()); sx = x; sy = y; cmd = 'L'; }
        else if (cmd === 'L') push(num(), num());
        else if (cmd === 'H') push(num(), y);
        else if (cmd === 'V') push(x, num());
        else if (cmd === 'Z') { push(sx, sy); if (i < tk.length && !/[a-zA-Z]/.test(tk[i])) throw 0; }
        else if (cmd === 'A') {
          const rx = Math.abs(num()), ry = Math.abs(num()), rot = num(), la = num(), sw = num(), x2 = num(), y2 = num();
          if (rx !== ry || !rx || rot % 360) throw 0;   // 원호만(타원·회전은 SVG 경로로)
          // 끝점 → 중심 변환(SVG 명세 F.6.5, 원 r)
          let r = rx;
          const mx = (x - x2) / 2, my = (y - y2) / 2, q = Math.hypot(mx, my);
          if (q > r) r = q;
          const k = (la === sw ? -1 : 1) * Math.sqrt(Math.max(0, (r * r - q * q) / (q * q || 1)));
          const cx = (x + x2) / 2 + k * my, cy = (y + y2) / 2 - k * mx;
          let a0 = Math.atan2(y - cy, x - cx), a1 = Math.atan2(y2 - cy, x2 - cx), da = a1 - a0;
          if (sw && da < 0) da += 2 * Math.PI; else if (!sw && da > 0) da -= 2 * Math.PI;
          const n = Math.max(2, Math.ceil(Math.abs(da) / (Math.PI / 2) * 64));
          for (let j = 1; j < n; j++) push(cx + r * Math.cos(a0 + da * j / n), cy + r * Math.sin(a0 + da * j / n));
          push(x2, y2);
        } else throw 0;
      }
      const L = [0];
      for (let j = 1; j < P.length; j++) L.push(L[j - 1] + Math.hypot(P[j].x - P[j - 1].x, P[j].y - P[j - 1].y));
      if (P.length > 2 && L[L.length - 1] > 0) out = { P, L };
    } catch { out = null; }
  }
  flatMemo.set(d, out);
  return out;
}
// 평탄화 윤곽 위 길이 len의 점(= getPointAtLength)
function flatPointAt(f, len) {
  const { P, L } = f;
  let lo = 0, hi = L.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] <= len) lo = m; else hi = m; }
  const u = (len - L[lo]) / ((L[hi] - L[lo]) || 1);
  return { x: P[lo].x + (P[hi].x - P[lo].x) * u, y: P[lo].y + (P[hi].y - P[lo].y) * u };
}
// 점이 평탄화 윤곽 안인가(짝수-홀수 규칙 = 단순 닫힌 윤곽에서 isPointInFill nonzero와 같다)
function flatInside(f, px, py) {
  const P = f.P; let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const a = P[i], b = P[j];
    if ((a.y > py) !== (b.y > py) && px < (b.x - a.x) * (py - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}

// budget: 유휴 deadline(시간이 떨어지면 null 반환) | 숫자(이번에 채울 최대 점 수) | 없음(끝까지 동기)
function blobPoints(d, budget) {
  if (blobMemo.d === d) return blobMemo.points;
  const f = flatPath(d);
  if (f) {
    const total = f.L[f.L.length - 1], pts = [];
    for (let j = 0; j <= BLOB_N; j++) pts.push(flatPointAt(f, total * j / BLOB_N));
    blobMemo = { d, points: pts };
    blobWork = null;
    return pts;
  }
  if (!blobWork || blobWork.d !== d) {
    const path = el('path', { d });
    blobWork = { d, path, L: path.getTotalLength(), pts: [] };
  }
  const w = blobWork;
  let n = typeof budget === 'number' ? budget : Infinity;
  while (w.pts.length <= BLOB_N) {
    if (n-- <= 0 || (budget && typeof budget === 'object' && budget.timeRemaining() < 2)) return null;
    const q = w.path.getPointAtLength(w.L * w.pts.length / BLOB_N);
    w.pts.push({ x: q.x, y: q.y });
  }
  blobMemo = { d, points: w.pts };
  blobWork = null;
  return blobMemo.points;
}
const idle = typeof requestIdleCallback === 'function'
  ? (fn) => requestIdleCallback(fn, { timeout: 1200 })
  : (fn) => setTimeout(() => fn(null), 60);
const cancelIdle = typeof cancelIdleCallback === 'function' ? cancelIdleCallback : clearTimeout;
// pointAt(len) -> {x,y}(박스 좌표), total: 중심선 JS 룩업(buildLookup). SVG getPointAtLength를 쓰지 않는다.
// 씬 박스(박스 좌표 x·y + 레이아웃 w·h). resize의 읽기 구간(쓰기 전, 레이아웃 깨끗)에서 재서 접점 계산에 넘긴다.
// 계산을 유휴 시간/필요 시점으로 미뤄도 '그 resize 때의 씬'을 쓴다 — 나중에 재면 GSAP 등장·도킹 transform이 rect에 섞여 접점이 어긋난다.
function sceneBox(root, origin) {
  const scene = root.querySelector('[data-reward]');
  if (!scene) return null;
  const sr = scene.getBoundingClientRect(), or = origin.getBoundingClientRect();
  return { sx: sr.left - or.left, sy: sr.top - or.top, sw: scene.offsetWidth, sh: scene.offsetHeight };
}
function findContact(geo, root, origin, pointAt, total, box = sceneBox(root, origin)) {
  const scene = root.querySelector('[data-reward]');
  const shape = document.querySelector('#reward-shape path');
  if (!scene || !shape) return null;
  if (!box) return null;
  const { sx, sy, sw, sh } = box;
  if (!sw || !sh) return null;
  // 활성 viewBox(데스크톱 1709×967 / 모바일 세로 900×1200 — index.html이 브레이크포인트에서 viewBox·d를 함께 바꾼다)
  const vb = shape.ownerSVGElement?.viewBox?.baseVal;
  const VW = vb && vb.width || 1709, VH = vb && vb.height || 967;
  const blobD = shape.getAttribute('d');
  // 직선·원호 윤곽(모바일)은 JS 판정 — 문서에 SVG를 붙이지 않는다(강제 스타일·레이아웃 없음). 곡선 블롭(데스크톱)은 기존 isPointInFill
  const flat = flatPath(blobD);
  let svg = null, blob = null;
  if (!flat) {
    svg = el('svg', { viewBox: `0 0 ${VW} ${VH}`, width: 1, height: 1, 'aria-hidden': 'true' });
    svg.style.cssText = 'position:fixed;left:0;top:0;opacity:0;pointer-events:none';
    blob = el('path', { d: blobD });
    svg.append(blob);
    document.body.append(svg);
  }
  let found = null;
  try {
    const inside = (l) => {
      const p = pointAt(l), vx = (p.x - sx) / sw * VW, vy = (p.y - sy) / sh * VH;
      return flat ? flatInside(flat, vx, vy) : blob.isPointInFill(new DOMPoint(vx, vy));
    };
    // 16px로 성기게 찾고, 직전 칸을 4px로 다시 훑는다(블롭은 16px보다 훨씬 크므로 4px 전수 탐색과 같은 결과)
    let hit = -1;
    for (let l = 0; l <= total; l += 16) if (inside(l)) { hit = l; break; }
    if (hit >= 0) for (let l = Math.max(0, hit - 12); l <= hit; l += 4) if (inside(l)) { hit = l; break; }
    if (hit >= 0) {
      const l = hit, p = { ...pointAt(l) };
      {
        // edge: 접점에서 블롭 둘레 위 가장 가까운 점의 길이 비율(0~1) — 테두리 드로잉 시작점
        let edge = 0, ring = null;
        try {
          const px = (p.x - sx) / sw * VW, py = (p.y - sy) / sh * VH;
          let best = Infinity, distance = 0;
          const points = blobPoints(blobD).map((q) => ({ ...q })), distances = [];
          for (let i = 0; i < points.length; i++) {
            const q = points[i];
            if (i) distance += Math.hypot((q.x - points[i - 1].x) * sw / VW, (q.y - points[i - 1].y) * sh / VH);
            distances.push(distance);
            const dd = ((q.x - px) * sw / VW) ** 2 + ((q.y - py) * sh / VH) ** 2;
            if (dd < best) { best = dd; edge = i; }
          }
          let entry = distances[edge], ex = points[edge].x, ey = points[edge].y;
          best = Infinity;
          for (let i = 1; i < points.length; i++) {
            const a = points[i - 1], b = points[i], dx = (b.x - a.x) * sw / VW, dy = (b.y - a.y) * sh / VH;
            const t = clamp((((px - a.x) * sw / VW) * dx + ((py - a.y) * sh / VH) * dy) / (dx * dx + dy * dy || 1), 0, 1);
            const x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t;
            const dd = ((x - px) * sw / VW) ** 2 + ((y - py) * sh / VH) ** 2;
            if (dd < best) { best = dd; ex = x; ey = y; entry = distances[i - 1] + (distances[i] - distances[i - 1]) * t; }
          }
          ring = { points, distances, total: distance, entry, scaleX: sw / VW, scaleY: sh / VH };
          edge = entry / distance;
          p.x = sx + ex / VW * sw; p.y = sy + ey / VH * sh;
        } catch { /* 둘레 계산 실패 -> 0 */ }
        const radiusPx = ring ? Math.max(...ring.points.map(q => Math.hypot(sx + q.x / VW * sw - p.x, sy + q.y / VH * sh - p.y))) + 2 : Math.hypot(sw, sh);
        found = { len: Math.max(0, l - geo.stroke * .5), edge, ring,
          radiusPx, radius: radiusPx / (Math.hypot(sw, sh) / Math.SQRT2) * 100,
          ox: clamp((p.x - sx) / sw, 0, 1), oy: clamp((p.y - sy) / sh, 0, 1) };
      }
    }
  } catch { /* isPointInFill 미지원 -> 연출 없이 완성 상태 */ }
  svg?.remove();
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
  let tiles = [], total = 1, drawn = 0, cap = Infinity, fadeS = 0, written = -1, key = '';
  let ys = [], lens = [], rys = [], boxTop = 0, visible = true, reach = 0;
  let onVisible = null;
  let layerIo = null;   // 초대형 화면: 화면 근처 타일만 합성 레이어로(watchLayers)
  let pxs = [], pys = [], strokeW = 0;   // 중심선 샘플(좌표·접선 룩업)
  let contact = null;   // 리본이 전광판 블롭 가장자리에 닿는 지점 { len, ox, oy(씬 기준 0~1) }
  let boxLeft = 0;      // 박스(컨테이너) 왼쪽의 문서 x
  let fairRatio = Infinity, buildMs = 0;
  let flowK = FLOW_K, flowY0 = 0, flowStep = 1, flow = null;   // progressAt 테이블(박스 y 등간격 -> 길이)
  let built = false;    // 룩업 빌드 완료(flush 가드: 박스 크기 0 등으로 아직 빌드 전이면 건너뜀)
  // 접점(contact)은 리워드 근처에서만 쓰인다(scroll.js renderDock) -> resize는 '다시 계산 필요'만 표시하고 유휴 시간에 계산한다.
  // 그 전에 누가 읽으면(api.contact) 그 자리에서 동기 계산 -> 언제 읽어도 즉시 계산과 같은 값. 다 되면 onContact 알림.
  let contactGeo = null, contactBox = null, contactTask = 0, onContact = null;
  function resolveContact() {
    if (!contactGeo) return contact;
    const geo = contactGeo;
    contactGeo = null;
    if (contactTask) { cancelIdle(contactTask); contactTask = 0; }
    contact = findContact(geo, root, container, pointAtLength, total, contactBox);
    return contact;
  }
  function idleContact(deadline) {
    contactTask = 0;
    if (!contactGeo) return;
    const shape = document.querySelector('#reward-shape path'), d = shape && shape.getAttribute('d');
    // 둘레 점을 유휴 시간만큼 채운다(시간 초과로 불렸으면 한 번에 24점 ≈ 4ms@1x). 다 차면 접점 계산(~1ms)
    if (d && !blobPoints(d, deadline && !deadline.didTimeout ? deadline : 24)) { contactTask = idle(idleContact); return; }
    resolveContact();
    onContact?.();
  }
  const api = {
    get contact() { return resolveContact(); },
    get contactPending() { return !!contactGeo; },   // true = 아직 계산 전(읽으면 동기 계산)
    set onContact(fn) { onContact = fn; },
    get stroke() { return strokeW; },
    pointAtLength,
    progressAt, tipPoint, tangentAt, setFlowLimit,
    get flowLimit() { return flowK; },
    get fairRatio() { return fairRatio; },   // 진단: 중심선 최소 곡률반경 / 반폭
    get buildMs() { return buildMs; },     // 진단: 중심선 페어링 소요(ms, 캐시 미스 때 값)
    get total() { return total; },
    get boxTop() { return boxTop; },
    get drawn() { return drawn; },
    resize, setDrawn, setCap, lengthAtY, destroy,
    set onVisible(fn) { onVisible = fn; },
  };

  let uid = 0;
  // 타일 하나: 본체(그라데이션 stroke). 상태(empty/full/dash)는 flush가 layer 단위로 바꾼다.
  // x0·width: 타일 SVG의 박스 기준 왼쪽·폭
  function makeTile(geo, { x0, top, width, span, gid, bleed = 0, lead = null }) {
    const w = geo.stroke;
    // bleed: 위아래로 겹쳐 그릴 정수 px. 경계가 기기 픽셀 중간에 걸려도(비정수 DPR·소수 스크롤·합성 스냅) 두 타일의
    // AA 부분 커버리지가 합쳐져 배경이 비치는 가는 밝은 가로선이 생기지 않게 한다. t0/t1(상태 판정)은 논리 경계 그대로.
    const ty = top - bleed, th = span + bleed * 2;
    // viewBox를 쓰지 않는다: 비정수 DPR에서 박스가 기기 픽셀로 스냅되면 viewBox 배율(meet)이 타일마다 미세하게 달라져
    // 띠 가장자리가 이음새에서 어긋난다. 1:1 사용자 좌표 + translate로 모든 타일이 같은 좌표를 그린다.
    const svg = el('svg', { width, height: th, focusable: 'false', 'aria-hidden': 'true' });
    const layer = el('g', { transform: `translate(${round(-x0)} ${round(-ty)})` });
    Object.assign(svg.style, { position: 'absolute', left: `${x0}px`, top: `${ty}px`, width: `${width}px`, height: `${th}px`, display: 'block' });
    // 본색: 위에서 아래로 브랜드 그라데이션 -> 라벤더. 타일 고유 id.
    const grad = el('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: round(geo.start[0]), y1: round(geo.start[1]), x2: round(geo.end[0]), y2: round(geo.end[1]) });
    for (const [offset, color] of GRAD_STOPS) grad.append(el('stop', { offset, style: `stop-color:${color}` }));
    const defs = el('defs');
    defs.append(grad);
    const body = el('path', { d: geo.d, fill: 'none', stroke: `url(#${gid})`, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    const inner = layer;
    // 시작부 페이드 마스크: 이 타일이 페이드 구간(lead.y0..y1)에 걸칠 때만
    if (lead && lead.y1 > ty && lead.y0 < ty + th) {
      const mg = el('linearGradient', { id: `${gid}-lg`, gradientUnits: 'userSpaceOnUse', x1: round(lead.a[0]), y1: round(lead.a[1]), x2: round(lead.b[0]), y2: round(lead.b[1]) });
      for (const [o, a] of LEAD_STOPS) mg.append(el('stop', { offset: o, 'stop-color': '#fff', 'stop-opacity': a }));
      // 마스크 영역 = 논리 구간(top..top+span, bleed 제외): 반투명 구간에서 위아래 타일의 2px 겹침이 두 번 합성돼 가로줄로 보이지 않게(경계는 정수 px라 맞닿음)
      const mask = el('mask', { id: `${gid}-lm`, maskUnits: 'userSpaceOnUse', x: round(x0), y: top, width: round(width), height: span });
      mask.append(el('rect', { x: round(x0), y: top, width: round(width), height: span, fill: `url(#${gid}-lg)` }));
      defs.append(mg, mask);
      inner.setAttribute('mask', `url(#${gid}-lm)`);
    }
    inner.append(body);
    layer.style.visibility = 'hidden';   // 첫 setDrawn 전에 완성 상태로 번쩍이지 않게
    svg.append(defs, layer);
    return { svg, layer, inner, body, t0: top, t1: top + span, ty, th, x0, fadeKey: '', state: '' };
  }
  // 시작부 페이드 축: 첫 베지어(화면 밖 진입점 → 첫 설계점)의 현 방향. a = 투명 시작, b = 완전 불투명. y0..y1 = 마스크를 붙일 타일 판정 범위
  function leadFade(geo) {
    const c = geo.cubics, w = geo.stroke;
    if (!c || c.length < 8) return null;
    const dx = c[6] - c[0], dy = c[7] - c[1], m = Math.hypot(dx, dy);
    if (!m || dx <= 0) return null;
    const ux = dx / m, uy = dy / m;
    const t = Math.max(0, (-w * 0.5 * LEAD_X0 - c[0]) / ux);   // 중심선이 화면 왼쪽 가장자리 조금 밖(x = −반폭×LEAD_X0)에 오는 지점
    const a = [c[0] + ux * t, c[1] + uy * t], b = [a[0] + ux * w * LEAD_LEN, a[1] + uy * w * LEAD_LEN];
    return { a, b, y0: Math.min(a[1], b[1]) - w * 1.2, y1: Math.max(a[1], b[1]) + w * 1.2 };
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
    const lead = leadFade(geo);
    tiles = Array.from({ length: count }, (_, i) => {
      const top = top0 + i * TILE;
      const span = Math.min(TILE, Math.round(bottom - top));   // 정수 높이(snap 덧셈의 부동소수 오차 정리)
      return makeTile(geo, { x0: -pad, top, width: W + pad * 2, span, gid: `c-rg-${group}-${i}`, bleed: 2, lead });   // 위아래 2px 겹침(타일 경계 가는 선 제거)
    });
    container.replaceChildren(...tiles.map((t) => t.svg));
    watchLayers();
  }

  // 폭 3000px 이상(4K): 타일이 한 레이어에 같이 그려지면 선단 dash를 쓸 때마다 큰 면적을 다시 래스터해 스크롤이 끊긴다
  // → 화면 근처 타일만 will-change: transform으로 따로 올리고, 벗어나면 바로 푼다(GPU 메모리). 그 아래 폭은 아무것도 하지 않는다.
  // 타일을 새로 만들 때마다 옵저버도 새로(옛 노드를 붙잡지 않게 먼저 끊는다)
  function watchLayers() {
    layerIo?.disconnect();
    layerIo = null;
    if (innerWidth < LAYER_MIN_W || typeof IntersectionObserver !== 'function') return;
    layerIo = new IntersectionObserver((entries) => {
      for (const e of entries) e.target.style.willChange = e.isIntersecting ? 'transform' : '';
    }, { rootMargin: '200px 0px' });
    tiles.forEach((t) => layerIo.observe(t.svg));
  }

  function buildLookup(geo, H) {
    // 중심선(d와 같은 큐빅)을 JS로 평탄화해 길이·좌표 룩업을 만든다(SVG getPointAtLength보다 훨씬 빠르다).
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
    built = true;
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
   * 문서 y -> 중심선이 그 높이에 닿는 길이(px). y만 보는 기하 판정용(contact 비교 등).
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
  /** progressAt의 기울기 상한 k를 바꾸고 테이블을 다시 만든다(기본 FLOW_K). */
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
    if (!built) return;   // 아직 빌드 전(박스 크기 0 등)
    const len = clamp(Math.min(drawn, cap), 0, total);   // cap: 도킹 연출이 리본 끝을 걷어 들이는 상한(기본 무제한)
    if (Math.abs(len - written) < 0.1 && len !== 0 && len !== total) return;
    written = len;
    const body = len;   // 선두 = 본체 stroke의 round linecap(굵기와 같은 반원, 별도 헤드 도형 없음 → 이음새가 구조적으로 없다)
    const tip = yAtLength(body);
    let dashes = null;   // 선단 타일용 dash 문자열(타일 여러 장이 같은 값을 쓴다 — 한 번만 만든다)
    const apply = (tile) => {
      const state = tip === -Infinity || tip <= tile.t0 - reach ? 'empty' : tip >= tile.t1 + reach ? 'full' : 'dash';
      if (state === 'empty') {
        if (tile.state !== 'empty') tile.layer.style.visibility = 'hidden';
      } else if (state === 'full') {
        if (tile.state === 'full') return;
        tile.layer.style.visibility = '';
        tile.body.style.strokeDasharray = ''; tile.body.style.strokeLinecap = '';
      } else {
        // 보이는 구간 [0, body]: dash 길이 body
        if (!dashes) dashes = `${body.toFixed(2)} ${(total * 3).toFixed(0)}`;
        tile.layer.style.visibility = '';
        tile.body.style.strokeDasharray = dashes;
      }
      tile.state = state;
    };
    tiles.forEach(apply);
    applyFade(len);
  }

  // 걷어 들이는 끝(cap)이 '둥근 끝'으로 보이지 않게: 끝점 중심 방사형 알파 마스크(안쪽 투명 -> 바깥 불투명)를 닿는 타일에만 건다.
  // 굵기·모양은 그대로, 투명도만 — 캡 윤곽이 투명 구간에 들어가 형태 없이 녹아 사라진다. 끝점(len)의 순수 함수.
  function applyFade(len) {
    const on = fadeS > 0 && cap < total && cap <= drawn;
    const p = on ? pointAtLength(len) : null;
    const r0 = strokeW * .55 * fadeS, r1 = r0 + strokeW * .9 * fadeS;
    for (const t of tiles) {
      let key = '';
      if (p && p.y + r1 > t.ty && p.y - r1 < t.ty + t.th) {
        key = `radial-gradient(circle at ${round(p.x - t.x0)}px ${round(p.y - t.ty)}px,transparent ${round(r0)}px,#000 ${round(r1)}px)`;
      }
      if (key === t.fadeKey) continue;
      t.fadeKey = key;
      t.svg.style.webkitMaskImage = key;
      t.svg.style.maskImage = key;
      // 녹는 동안은 위아래 겹침(bleed)을 잘라 낸다: 반투명 구간에서 두 타일이 두 번 합성돼 진한 가로줄로 보이지 않게(시작부 페이드 마스크와 같은 이유)
      t.svg.style.clipPath = key ? `inset(${round(t.t0 - t.ty)}px 0)` : '';
    }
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
  /**
   * 그려지는 길이의 상한(순수 상한 — drawn은 그대로 두고 flush에서 min). 도킹 때 빌보드가 떠나며 노출될 리본 끝을 위로 걷어 들이는 데 쓴다.
   * @param {number} len 길이(px). Infinity = 제한 없음
   * @param {number} [fade] 0..1 끝 녹임 세기(끝점 방사형 알파 마스크). 0 = 없음
   */
  function setCap(len, fade = 0) {
    const next = Number.isFinite(len) ? Math.max(0, len) : Infinity;
    const f = clamp(+fade || 0, 0, 1);
    if (next === cap && f === fadeS) return;
    cap = next; fadeS = f;
    if (visible) { flush(); applyFade(clamp(Math.min(drawn, cap), 0, total)); }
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
    const box = sceneBox(root, container);   // 접점용 씬 박스: 쓰기(build) 전에 읽는다(지연 계산도 이 값을 쓴다)
    buildLookup(geo, H);
    build(geo, W, H);
    buildProgress();
    contactGeo = geo; contactBox = box; contact = null;
    if (!contactTask) contactTask = idle(idleContact);   // 접점은 유휴 시간에(필요하면 api.contact가 그 자리에서 동기 계산)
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
  function destroy() { io?.disconnect(); layerIo?.disconnect(); if (contactTask) cancelIdle(contactTask); contactTask = 0; }
  resize();
  return api;
}
