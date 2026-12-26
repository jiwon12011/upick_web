// 다운로드 우측 3차 후보 ?getart=stipple — 「U 점묘 지구」(canvas 2D). 스타일 css/get-art-stipple.css. get-motion.js가 쿼리일 때만 import.
// 새 인트로(지구 → U)와 수미상관: 브랜드 그라데이션 점으로 된 지구가 돌다가, 누르면 점들이 U로 모이고 → 앱 아이콘이 팝 → 스토어 버튼 하이라이트.
//   진입: 섹션이 보이면 흩어진 점이 날아와 지구로 모인다(1회)
//   상시: 천천히 자전 · 앞면 진하게/뒷면 흐리게 · 몇몇 점이 '한 표'처럼 반짝
//   커서: 가까운 점이 밀려났다 스프링으로 복귀(마우스·데스크톱만)
//   클릭/탭/Enter/Space: 지구 ↔ U(→ 아이콘). 아이콘 뒤 몇 초면 스스로 지구로 돌아간다
//   자동 1회: 진입 후 지구를 1초 보여 주고 위 시퀀스를 한 번 스스로 실행(힌트 UI 대신). 먼저 누르면 취소, reduced면 없음
// 성능: 점 좌표는 모두 단위 공간(지구 반지름 = 1)의 Float32Array로 미리 계산 → 리사이즈는 배율만 바뀐다. 프레임 중 할당 0.
//   그리기는 색 버킷 32칸 스프라이트 아틀라스 + drawImage(점마다 fillStyle 문자열 파싱 없음). 화면 밖·탭 숨김이면 rAF 정지.
// reduced-motion: 정지 지구 한 프레임. 누르면 즉시 U(+아이콘) ↔ 지구(트윈 없음).

const ICON = '../../images/upick-app-icon.webp';
const STOPS = ['#FF9B63', '#FF6F8E', '#E96AB4', '#B99BF2'];   // 브랜드 그라데이션
const BUCKETS = 32;          // 그라데이션 색 단계(아틀라스 칸 수)
const SPRITE = 32;           // 아틀라스 한 칸(px) — 점은 이걸 축소해 그린다
const TILT = 0.4;            // 북극을 보는 쪽으로 기울임(rad, +면 위에서 내려다본다 → 북반구 대륙이 정면)
const SPIN = 0.16;           // 자전 속도(rad/s)
const U_H = 1.78;            // U 높이(단위 공간, 지구 지름 2 기준)
const HOLD_U = 650;          // U 완성 후 아이콘 팝까지(ms)
const AUTO_BACK = 3600;      // 아이콘 팝 후 자동 복귀(ms)

// 대륙 근사 폴리곤 [lon, lat] — 외부 이미지 없이 360×180 등장방형 마스크로 굽는다(초기 1회)
const LAND = [
  // 북미
  [[-168,66],[-162,70],[-156,71],[-140,70],[-128,70],[-115,68],[-95,72],[-85,70],[-80,64],[-90,58],[-94,58],[-82,52],[-78,56],[-75,62],[-65,60],[-60,55],[-56,52],[-60,47],[-66,44],[-70,42],[-74,40],[-76,35],[-81,31],[-80,26],[-82,25],[-83,29],[-90,30],[-97,27],[-97,22],[-94,18],[-88,21],[-87,16],[-83,10],[-79,8],[-78,7],[-83,8],[-86,12],[-92,14],[-96,16],[-105,20],[-112,26],[-117,32],[-121,35],[-124,40],[-124,47],[-130,54],[-137,58],[-148,60],[-153,58],[-160,56],[-165,54],[-158,58],[-165,62],[-166,64]],
  // 그린란드 · 아이슬란드 · 쿠바
  [[-55,60],[-44,60],[-40,65],[-22,70],[-20,76],[-18,81],[-35,83],[-60,82],[-70,78],[-66,76],[-58,75],[-54,70],[-52,65]],
  [[-24,64],[-14,64],[-14,66],[-22,66.5]],
  [[-85,22],[-74,20],[-77,20],[-82,23]],
  // 남미
  [[-80,9],[-75,11],[-72,12],[-62,11],[-55,6],[-50,2],[-44,-2],[-35,-6],[-35,-9],[-39,-14],[-40,-22],[-48,-26],[-53,-34],[-58,-38],[-62,-40],[-65,-45],[-68,-50],[-70,-55],[-74,-52],[-74,-44],[-73,-37],[-71,-30],[-70,-18],[-76,-14],[-81,-6],[-80,-2],[-78,2],[-77,7]],
  // 유라시아(+아라비아·인도·동남아)
  [[-9,43],[-9,37],[-6,36],[-2,37],[0,39],[3,42],[7,43],[10,44],[12,42],[16,38],[18,40],[13,45],[19,42],[21,38],[23,36],[26,40],[29,41],[36,36],[35,33],[35,30],[39,22],[43,13],[45,13],[52,16],[57,19],[59,22],[56,26],[50,26],[48,30],[52,28],[57,26],[62,25],[67,25],[70,21],[73,17],[77,8],[80,10],[80,15],[85,20],[89,22],[92,22],[94,17],[98,16],[98,8],[100,4],[104,1],[103,4],[101,7],[100,13],[103,11],[106,9],[109,12],[108,16],[106,20],[110,21],[116,23],[120,27],[122,31],[120,35],[122,37],[118,38],[121,40],[125,40],[127,35],[129,35],[129,40],[133,43],[140,48],[141,53],[136,54],[142,59],[150,59],[156,61],[160,61],[163,60],[156,51],[160,54],[163,57],[170,60],[178,63],[180,65],[180,69],[170,70],[160,70],[150,72],[140,72],[130,71],[120,73],[112,74],[105,77],[100,79],[95,76],[85,75],[80,73],[70,73],[68,69],[60,69],[55,68],[44,68],[40,66],[42,67],[35,69],[30,70],[25,71],[18,70],[14,67],[12,64],[5,62],[5,59],[8,58],[11,59],[12,56],[10,56],[8,55],[8,54],[5,53],[2,51],[-2,49],[-5,48],[-1,46],[-2,43]],
  // 영국 · 아일랜드 · 일본 · 홋카이도
  [[-5,50],[1,51],[2,53],[-2,56],[-3,58.6],[-6,58],[-5,55],[-3,54],[-5,52]],
  [[-10,52],[-6,52],[-6,55],[-8,55],[-10,54]],
  [[130,31],[132,34],[135,34],[140,35],[141,38],[142,41],[140,41],[139,38],[136,37],[133,36],[130,34]],
  [[140,42],[145,43],[143,45],[141,45]],
  // 아프리카 · 마다가스카르
  [[-17,21],[-16,28],[-10,30],[-6,36],[0,36],[10,37],[11,33],[20,31],[25,32],[32,31],[34,28],[38,20],[43,12],[51,12],[48,5],[40,-3],[40,-10],[35,-20],[33,-26],[28,-33],[20,-35],[18,-32],[15,-26],[12,-17],[14,-10],[12,-5],[9,0],[9,4],[3,6],[-4,5],[-8,4],[-13,8],[-17,13],[-17,15]],
  [[44,-25],[47,-25],[50,-15],[49,-12],[44,-16]],
  // 인도네시아 · 보르네오 · 뉴기니 · 필리핀
  [[95,5],[98,4],[104,-2],[106,-6],[102,-4],[96,2]],
  [[105,-6],[114,-7],[114,-8],[106,-7]],
  [[109,1],[110,-3],[116,-4],[118,1],[117,7],[113,3]],
  [[131,-1],[138,-2],[145,-4],[150,-10],[143,-9],[138,-8],[132,-4]],
  [[120,18],[122,18],[126,7],[124,6],[120,12]],
  // 호주 · 뉴질랜드 · 남극
  [[114,-22],[114,-26],[115,-34],[118,-35],[124,-33],[131,-31],[135,-35],[138,-35],[140,-38],[146,-39],[150,-37],[153,-32],[153,-25],[149,-21],[146,-19],[145,-15],[142,-11],[141,-17],[136,-15],[136,-12],[132,-11],[129,-15],[126,-14],[122,-17],[118,-20]],
  [[172,-34],[175,-37],[178,-38],[175,-42],[171,-46],[167,-46],[172,-41]],
  [[-180,-72],[180,-72],[180,-90],[-180,-90]],
];

// 결정적 난수(새로고침마다 같은 모양 → 비교·검수 안정)
function rng(seed) { return () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296); }

const easeOutCubic = (t) => 1 - (1 - t) ** 3;
const easeOutBack = (t) => { const c = 1.9; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; };   // U 도착 '탁'(살짝 넘었다 박힘)
const easeInOut = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const clamp01 = (t) => (t < 0 ? 0 : t > 1 ? 1 : t);

// 등장방형 육지 마스크(360×180, 1px = 1°)
function landMask() {
  const c = document.createElement('canvas');
  c.width = 360; c.height = 180;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000';
  for (const poly of LAND) {
    g.beginPath();
    poly.forEach(([lon, lat], i) => g[i ? 'lineTo' : 'moveTo'](lon + 180, 90 - lat));
    g.closePath(); g.fill();
  }
  const a = g.getImageData(0, 0, 360, 180).data;
  return (lon, lat) => a[(Math.min(179, Math.max(0, (90 - lat) | 0)) * 360 + Math.min(359, Math.max(0, (lon + 180) | 0))) * 4 + 3] > 100;
}

// 구 위 점: 피보나치 구 후보를 육지/바다로 나눠 육지 72% · 바다 28%로 고르게 뽑는다 → 대륙이 진하게 드러난다
function spherePoints(n) {
  const isLand = landMask();
  const M = n * 7, land = [], sea = [];
  const ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < M; i++) {
    const y = 1 - (2 * (i + .5)) / M, r = Math.sqrt(1 - y * y), th = ga * i;
    const x = Math.cos(th) * r, z = Math.sin(th) * r;
    const lat = Math.asin(y) * 180 / Math.PI, lon = Math.atan2(x, z) * 180 / Math.PI;
    (isLand(lon, lat) ? land : sea).push(x, y, z);
  }
  const nLand = Math.min(Math.round(n * .68), land.length / 3), nSea = n - nLand;
  const pos = new Float32Array(n * 3), kind = new Uint8Array(n);   // kind 1 = 육지
  const pick = (src, count, off, k) => {
    const total = src.length / 3;
    for (let j = 0; j < count; j++) {
      const s = Math.floor((j * total) / count) * 3, d = (off + j) * 3;
      pos[d] = src[s]; pos[d + 1] = src[s + 1]; pos[d + 2] = src[s + 2]; kind[off + j] = k;
    }
  };
  pick(land, nLand, 0, 1);
  pick(sea, nSea, nLand, 0);
  return { pos, kind };
}

// U 목표점: 사이트 로고의 #lg-u(원 + 패스)를 오프스크린 캔버스에 그려 칠해진 픽셀을 지터 격자로 샘플링 → 단위 공간 2D
function uPoints(n, rand) {
  const src = document.getElementById('lg-u');
  const W = 220, c = document.createElement('canvas');
  c.width = W; c.height = W;
  const g = c.getContext('2d', { willReadFrequently: true });
  // 로고 좌표계 U 대략 경계(x 11~143, y 54~235) → 캔버스에 맞춘다
  const bx = 11, by = 54, bw = 132, bh = 181, s = (W * .92) / bh;
  g.setTransform(s, 0, 0, s, (W - bw * s) / 2 - bx * s, (W - bh * s) / 2 - by * s);
  g.fillStyle = '#000';
  if (src) {
    for (const el of src.querySelectorAll('circle, path')) {
      if (el.tagName === 'circle') { g.beginPath(); g.arc(+el.getAttribute('cx'), +el.getAttribute('cy'), +el.getAttribute('r'), 0, Math.PI * 2); g.fill(); }
      else g.fill(new Path2D(el.getAttribute('d')));
    }
  } else {   // 심볼이 없을 때의 안전망: 굵은 U 호
    g.lineWidth = 48; g.lineCap = 'round'; g.beginPath(); g.moveTo(36, 110); g.lineTo(36, 160); g.arc(77, 160, 41, Math.PI, 0, true); g.lineTo(118, 110); g.stroke();
  }
  const a = g.getImageData(0, 0, W, W).data;
  const filled = (x, y) => a[((y | 0) * W + (x | 0)) * 4 + 3] > 128;
  let area = 0;
  for (let i = 3; i < a.length; i += 4) if (a[i] > 128) area++;
  const step = Math.sqrt(area / n) * .97, pts = [];
  for (let y = step / 2; y < W; y += step) for (let x = step / 2; x < W; x += step) {
    const jx = x + (rand() - .5) * step * .5, jy = y + (rand() - .5) * step * .5;
    if (jx >= 0 && jy >= 0 && jx < W && jy < W && filled(jx, jy)) pts.push(jx, jy);
  }
  while (pts.length / 2 > n) pts.splice(Math.floor(rand() * (pts.length / 2)) * 2, 2);   // 남으면 무작위로 덜어낸다
  const base = pts.length / 2;
  for (let k = 0; pts.length / 2 < n; k++) { const s2 = (k % base) * 2; pts.push(pts[s2] + (rand() - .5) * 2, pts[s2 + 1] + (rand() - .5) * 2); }
  // 픽셀 → 단위 공간(높이 U_H, 가운데 정렬)
  const k = U_H / (W * .92), out = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) { out[i * 2] = (pts[i * 2] - W / 2) * k; out[i * 2 + 1] = (pts[i * 2 + 1] - W / 2) * k; }
  return out;
}

// 그라데이션 32칸 원형 스프라이트(가장자리만 살짝 부드럽게) + 반짝이용 빛무리 1칸
function makeAtlas() {
  const c = document.createElement('canvas');
  c.width = SPRITE * (BUCKETS + 1); c.height = SPRITE;
  const g = c.getContext('2d');
  const lg = g.createLinearGradient(0, 0, BUCKETS, 0);
  STOPS.forEach((col, i) => lg.addColorStop(i / (STOPS.length - 1), col));
  // 버킷 색을 그라데이션에서 읽는다(1px 줄 하나 그려 픽셀 샘플)
  g.fillStyle = lg; g.fillRect(0, 0, BUCKETS, 1);
  const px = g.getImageData(0, 0, BUCKETS, 1).data;
  g.clearRect(0, 0, c.width, c.height);
  const h = SPRITE / 2;
  for (let b = 0; b < BUCKETS; b++) {
    const rg = g.createRadialGradient(b * SPRITE + h, h, 0, b * SPRITE + h, h, h);
    const col = `${px[b * 4]},${px[b * 4 + 1]},${px[b * 4 + 2]}`;
    rg.addColorStop(0, `rgb(${col})`); rg.addColorStop(.72, `rgb(${col})`); rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg; g.fillRect(b * SPRITE, 0, SPRITE, SPRITE);
  }
  const gx = BUCKETS * SPRITE + h, glow = g.createRadialGradient(gx, h, 0, gx, h, h);
  // 반짝이: 흰 심 + 얇은 분홍 테(번지는 얼룩이 아니라 '빛나는 점'으로)
  glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(.28, 'rgba(255,255,255,.95)'); glow.addColorStop(.42, 'rgba(255,111,142,.75)'); glow.addColorStop(.7, 'rgba(255,111,142,.18)'); glow.addColorStop(1, 'rgba(255,111,142,0)');
  g.fillStyle = glow; g.fillRect(BUCKETS * SPRITE, 0, SPRITE, SPRITE);
  return c;
}

export function mount(sec) {
  const art = sec.querySelector('.get-art');
  if (!art || art.querySelector('.gs')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const narrow = matchMedia('(max-width: 767px)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  // 마크업: 그림 전체가 하나의 버튼(인터랙티브) → 부모 figure의 aria-hidden을 푼다(숨긴 기존 폰들은 display:none이라 낭독되지 않는다)
  art.removeAttribute('aria-hidden');
  const host = document.createElement('div');
  host.className = 'gs';
  host.innerHTML = `
    <button class="gs-btn" type="button" aria-label="지구를 U로 바꾸기" aria-pressed="false">
      <canvas class="gs-cv" aria-hidden="true"></canvas>
      <img class="gs-icon" src="${ICON}" width="240" height="240" alt="" decoding="async" loading="lazy">
    </button>`;
  art.append(host);
  const btn = host.querySelector('.gs-btn');
  const cv = host.querySelector('.gs-cv');
  const ctx = cv.getContext('2d');
  const storeBtns = sec.querySelectorAll('.c-get__btn');

  // ---------- 데이터(전부 미리 계산) ----------
  const N = narrow.matches ? 800 : 1500;
  const rand = rng(7);
  const { pos: P3, kind } = spherePoints(N);
  const U = uPoints(N, rand);
  const atlas = makeAtlas();
  const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N);   // 이번 프레임 구 투영(단위 공간, Z>0 앞면)
  const SX = new Float32Array(N), SY = new Float32Array(N);                          // 진입 전 흩어진 자리
  const ED = new Float32Array(N);                                                      // 진입 지연(s)
  const OX = new Float32Array(N), OY = new Float32Array(N), VX = new Float32Array(N), VY = new Float32Array(N);   // 스프링 변위·속도
  const MD = new Float32Array(N), SW = new Float32Array(N);                           // 모프 지연(s) · 휘리릭 소용돌이 세기
  const MAP = new Uint16Array(N), ORD = new Uint16Array(N);                          // 점 i → U 목표 인덱스 · 정렬용
  const UORD = new Uint16Array(N);                                                     // U 목표를 x순으로
  const TW = new Float32Array(N);                                                      // 반짝이 위상(0 = 반짝이 아님)
  for (let i = 0; i < N; i++) {
    const a = rand() * Math.PI * 2, r = 1.9 + rand() * 1.4;
    SX[i] = Math.cos(a) * r; SY[i] = Math.sin(a) * r;
    ED[i] = rand() * .75;
    SW[i] = (rand() - .5) * 1.1;
    MAP[i] = i; ORD[i] = i; UORD[i] = i;
    if (kind[i] && rand() < .035) TW[i] = .5 + rand() * 6;
  }
  UORD.sort((a, b) => U[a * 2] - U[b * 2] || U[a * 2 + 1] - U[b * 2 + 1]);

  // ---------- 상태 ----------
  let S = 0, dpr = 1, R = 0, cx = 0, cy = 0;        // 캔버스 CSS px 한 변 · 지구 반지름(px) · 중심
  let rot = -2.05;                                    // 자전 각(시작: 동경 ~117° = 한국·동아시아가 정면 → 점점 서쪽으로 돈다)
  let enterT = reduced ? 99 : -1;                     // 진입 경과(s), -1 = 아직
  let mode = 'globe';                                 // globe | toU | u | toGlobe
  let mT = 0;                                         // 모프 경과(s)
  let iconAt = 0, backTimer = 0, holdTimer = 0, ctaTimer = 0, demo = false;   // demo = 자동 시연 중(복귀를 조금 빨리)
  let mx = -1e3, my = -1e3, pointerOn = false;       // 커서(단위 공간)
  let visible = false, raf = 0, last = 0, now = 0;
  // 자동 1회 시연(12-23 피드백: 힌트 대신): 진입이 끝나고 지구를 AUTO_WAIT 보여 준 뒤 U → 아이콘 → 지구를 한 번만.
  // rAF 안에서만 판단 → 화면 밖·탭 숨김이면 자연히 미뤄진다. 먼저 누르면 취소, reduced면 안 한다
  let autoPending = !reduced, autoAt = 0;
  const AUTO_WAIT = 1000, AUTO_BACK_DEMO = 2400;
  const MORPH = 1.05, STAG = .38;                      // 점 하나 이동 시간 · 전체 퍼짐(s)

  // 자전 투영: Y축 회전 → X축 기울임
  function project() {
    const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(TILT), st = Math.sin(TILT);
    for (let i = 0, j = 0; i < N; i++, j += 3) {
      const x = P3[j], y = P3[j + 1], z = P3[j + 2];
      const x1 = x * cr + z * sr, z1 = -x * sr + z * cr;
      X[i] = x1; Y[i] = y * ct - z1 * st; Z[i] = y * st + z1 * ct;
    }
  }

  // 모프 시작: 지금 화면의 점들을 x순으로 줄 세워 U 목표(x순)에 짝지음 → 왼쪽 점은 왼쪽으로, 흐름이 생긴다
  function assign() {
    ORD.sort((a, b) => X[a] - X[b]);
    for (let k = 0; k < N; k++) { MAP[ORD[k]] = UORD[k]; MD[ORD[k]] = (k / N) * STAG * .6 + rand() * STAG * .4; }
  }

  // 점 i의 모프 진행도(0 = 지구, 1 = U)
  function morphOf(i) {
    if (mode === 'globe') return 0;
    if (mode === 'u') return 1;
    const t = clamp01((mT - MD[i]) / MORPH);
    return mode === 'toU' ? easeOutBack(t) : 1 - easeInOut(t);
  }

  function draw() {
    ctx.clearRect(0, 0, S, S);
    const base = Math.max(1.4, S * .0058 * Math.sqrt(1500 / N));   // 점 반지름(px) — 점이 적은 모바일은 그만큼 굵게(면적 밀도 유지)
    // 아이콘이 뜨면 U 점은 뒤로 물러나 흐려진다(reduced는 rAF 시계가 없으니 바로 최종값)
    const iconDim = mode === 'u' && iconAt ? (reduced ? 1 : clamp01((now - iconAt) / 380)) : 0;
    // 두 번 돈다: 뒷면 먼저, 앞면 나중(정렬 없이 깊이 순서)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        const front = Z[i] >= 0;
        const m = morphOf(i);
        if ((pass === 0) === front && m < .5) continue;   // 모프 중인 점은 앞/뒤 구분 없이 두 번째 패스로
        if (pass === 0 && m >= .5) continue;
        // 지구 자리(진입 중이면 흩어진 자리에서 날아온다)
        let gx = X[i], gy = -Y[i];
        if (enterT < 99) {
          const e = easeOutCubic(clamp01((enterT - ED[i]) / 1.25));
          if (e < 1) { gx = SX[i] + (gx - SX[i]) * e; gy = SY[i] + (gy - SY[i]) * e; }
        }
        let px = gx, py = gy;
        if (m > 0) {
          const u = MAP[i] * 2, ux = U[u], uy = U[u + 1];
          px = gx + (ux - gx) * m; py = gy + (uy - gy) * m;
          // 휘리릭: 이동 경로를 수직 방향으로 휘게(가운데에서 가장 크게)
          const sw = Math.sin(Math.PI * clamp01(m)) * SW[i], dx = ux - gx, dy = uy - gy;
          px -= dy * sw; py += dx * sw;
        }
        px += OX[i]; py += OY[i];
        // 깊이: 앞면 1 → 뒷면 .1, 바다 점은 더 작고 흐리게. U에 가까울수록 모두 같아진다
        const d01 = (Z[i] + 1) / 2;
        let alpha = (.1 + .9 * d01 * d01) * (kind[i] ? 1 : .62);
        let size = base * (.5 + .55 * d01) * (kind[i] ? 1.08 : .78);
        if (m > 0) { const mm = clamp01(m); alpha += (1 - alpha) * mm; size += (base * 1.05 - size) * mm; }
        if (iconDim) alpha *= 1 - .62 * iconDim;
        if (enterT < 99) alpha *= clamp01((enterT - ED[i]) * 2.2);
        if (alpha < .02) continue;
        // 색: 화면 대각선(왼위 살구 → 오른아래 라벤더) 위치로 버킷
        let b = (((px + py * .8) / 2.7 + .5) * BUCKETS) | 0;
        b = b < 0 ? 0 : b >= BUCKETS ? BUCKETS - 1 : b;
        const sx = cx + px * R, sy = cy + py * R, r = size;
        ctx.globalAlpha = alpha > 1 ? 1 : alpha;
        ctx.drawImage(atlas, b * SPRITE, 0, SPRITE, SPRITE, sx - r, sy - r, r * 2, r * 2);
        // 반짝이는 '한 표'(앞면 육지 몇 개): 가끔 짧게 번쩍
        if (TW[i] && d01 > .6 && m === 0 && !reduced) {
          const f = Math.sin(now * .0011 * (1 + (TW[i] % 1)) + TW[i] * 3.1);
          const k = f > .86 ? (f - .86) / .14 : 0;
          if (k > 0) {
            const gr = r * (2 + 2.6 * k);
            ctx.globalAlpha = k * d01;
            ctx.drawImage(atlas, BUCKETS * SPRITE, 0, SPRITE, SPRITE, sx - gr, sy - gr, gr * 2, gr * 2);
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  // 스프링 + 커서 반발(단위 공간). dt 보정: 60fps 기준 1
  function physics(k) {
    const rad = .38, rad2 = rad * rad, push = .018 * k, spring = 1 - .9 ** k, damp = .84 ** k;
    const useCursor = pointerOn && mode === 'globe' && enterT >= 2;
    for (let i = 0; i < N; i++) {
      if (useCursor && Z[i] > -.2) {
        const dx = X[i] + OX[i] - mx, dy = -Y[i] + OY[i] - my, d2 = dx * dx + dy * dy;
        if (d2 < rad2 && d2 > 1e-6) { const d = Math.sqrt(d2), f = (1 - d / rad) * push / d; VX[i] += dx * f; VY[i] += dy * f; }
      }
      VX[i] = (VX[i] - OX[i] * spring * .9) * damp; VY[i] = (VY[i] - OY[i] * spring * .9) * damp;
      OX[i] += VX[i]; OY[i] += VY[i];
    }
  }

  function frame(t) {
    raf = 0;
    // 모바일(≤767)은 30fps 상한(PLAN A-P5): 직전 그리기에서 29ms가 안 지났으면 이번 프레임은 건너뛴다.
    // 회전·진입·모프·물리는 모두 dt 기준이라 속도는 그대로, 그리는 횟수만 절반
    if (last && narrow.matches && t - last < 29) { loop(); return; }
    const dt = Math.min(.05, last ? (t - last) / 1000 : .016);
    last = t; now = t;
    if (enterT >= 0 && enterT < 99) { enterT += dt; if (enterT > 2.4) enterT = 99; }
    if (autoPending && enterT === 99 && mode === 'globe') {
      if (!autoAt) autoAt = t + AUTO_WAIT;   // 보이기 시작한(또는 다시 보인) 시점부터 잰다
      else if (t >= autoAt) { autoPending = false; demo = true; toU(); }
    }
    // U 상태에선 자전을 늦춘다(되돌아갈 때 지구가 너무 돌아가 있지 않게)
    rot += dt * SPIN * (mode === 'globe' ? 1 : .25);
    if (mode === 'toU' || mode === 'toGlobe') {
      mT += dt;
      if (mT >= MORPH + STAG + .05) {
        if (mode === 'toU') { mode = 'u'; holdTimer = setTimeout(popIcon, HOLD_U); }
        else mode = 'globe';
      }
    }
    project();
    physics(dt * 60);
    draw();
    loop();
  }
  const loop = () => { if (!raf && visible && !document.hidden && !reduced) raf = requestAnimationFrame(frame); };
  const stopLoop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; autoAt = 0; };   // 대기 중 나갔으면 다시 보일 때 처음부터 잰다
  const still = () => { project(); draw(); };   // reduced·리사이즈 때 한 프레임

  // ---------- 아이콘 · 스토어 하이라이트 ----------
  function popIcon() {
    iconAt = performance.now();
    host.classList.add('is-icon');
    // 아이콘이 '탁' 박히는 순간 U 점들을 바깥으로 한 번 튕긴다(스프링이 다시 모은다)
    if (!reduced) for (let i = 0; i < N; i++) {
      const u = MAP[i] * 2, ux = U[u], uy = U[u + 1], d = Math.hypot(ux, uy) || 1, f = .03 + rand() * .04;
      VX[i] += (ux / d) * f; VY[i] += (uy / d) * f;
    }
    storeBtns.forEach((b) => { b.classList.remove('gs-cta-hit'); void b.offsetWidth; b.classList.add('gs-cta-hit'); });   // 재시작
    clearTimeout(ctaTimer);
    ctaTimer = setTimeout(() => storeBtns.forEach((b) => b.classList.remove('gs-cta-hit')), 1700);
    clearTimeout(backTimer);
    backTimer = setTimeout(toGlobe, demo ? AUTO_BACK_DEMO : AUTO_BACK);
    demo = false;
    if (reduced) still();
  }

  function setPressed(on) {
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'U를 다시 지구로 바꾸기' : '지구를 U로 바꾸기');
    host.classList.toggle('is-u', on);
  }

  function toU() {
    if (mode !== 'globe') return;
    if (enterT < 99) enterT = 99;   // 진입 중 눌렀으면 진입을 끝낸 셈 치고 바로 모프
    project(); assign(); setPressed(true);
    if (reduced) { mode = 'u'; popIcon(); return; }
    mode = 'toU'; mT = 0; loop();
  }
  function toGlobe() {
    clearTimeout(holdTimer); clearTimeout(backTimer);
    if (mode !== 'u') return;
    host.classList.remove('is-icon'); iconAt = 0; setPressed(false);
    if (reduced) { mode = 'globe'; still(); return; }
    mode = 'toGlobe'; mT = 0; loop();
  }
  // 클릭(마우스·탭·Enter·Space 모두 button의 click으로 들어온다). 전환 중 클릭은 무시(되감기 없음)
  btn.addEventListener('click', () => { autoPending = false; if (mode === 'globe') toU(); else if (mode === 'u') toGlobe(); });

  // ---------- 커서 반발(마우스 + 넓은 화면만) ----------
  const toUnit = (e) => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left - cx) / R; my = (e.clientY - r.top - cy) / R; };
  btn.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse' || !fine.matches || narrow.matches) return; pointerOn = true; toUnit(e); });
  btn.addEventListener('pointerleave', () => { pointerOn = false; mx = my = -1e3; });

  // ---------- 크기(ResizeObserver) ----------
  function resize() {
    const w = cv.clientWidth;
    if (!w) return;
    const d = Math.min(1.5, devicePixelRatio || 1);
    if (w === S && d === dpr && cv.width === Math.round(S * dpr)) return;   // 크기 그대로(주소창·창 높이만 변경)면 백버퍼를 다시 할당하지 않는다(RESP-PERF P2-5)
    S = w; dpr = d;
    cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    R = S * .4; cx = S / 2; cy = S / 2;
    if (!raf) still();
  }
  const ro = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
  if (ro) ro.observe(cv); else { addEventListener('resize', resize); }
  resize();

  // ---------- 가시성: 처음 보이면 진입 시작, 화면 밖이면 rAF 정지 ----------
  const onVis = () => { if (document.hidden) stopLoop(); else loop(); };
  document.addEventListener('visibilitychange', onVis);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && enterT < 0) enterT = 0;
      if (visible) loop(); else stopLoop();
    }, { rootMargin: '0px 0px -12% 0px' }).observe(host);
  } else { visible = true; enterT = 99; loop(); }
  if (reduced) { enterT = 99; still(); }
}
