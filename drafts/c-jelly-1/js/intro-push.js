// 인트로 변형 B ?intro=push(별칭 huyml) "u가 이름을 밀어서 완성한다" (~3.4s) — 장면 계약은 js/intro-variant.js 머리말
// 히어로 하늘색 젤리 판(벽)을 얼굴 있는 젤리 u가 3박자로 민다(힘줌 >< · 먼지 퍼프 · 판 보잉 · 쉴 때 젤리 땀) → 판 가장자리가 지나는 자리마다
// 잉크 p·i·c·k가 튀어나오고 카운터 0% → 30% → 60% → 100%(통통 + 하트) → 판이 빠지면 놀람 → 뒤돌아 빈 첫 칸으로 점프 → 착지(행복 ^^ · 글자 도미노 · ✦)
// → 구름 가장자리 와이프로 히어로 하늘(#CCD4F6) 공개.
//
// 구조: 진행도 하나(--push, 0 → .3 → .6 → 1.2)가 벽 x·u x·카운터 값을 정한다. 전부 장면 시각 t의 순수 함수라 ?introt=N이면 그 프레임 그대로 멈춘다.
//  - 연속 상태(벽·u 포즈·점 스프링·카운터) = shell.onFrame 하나에서 transform만 쓴다(점 스프링은 0초부터 고정 스텝 적분 → 결정적)
//  - 일회성 팝(글자·땀·✦)과 와이프(오버레이 clip-path inset, 잉크 띠, 워드마크 상승) = shell.animate(WAAPI, 장면 시계에 묶임)
//  - filter·blur·그림자 없음. 셀 그림자 = 하드 엣지 단색 도형
// 위치 메모(스펙과 다른 점): 글자 팝이 u에 가려지지 않게 1440은 u 바닥 92%·워드마크 37%, 390은 80%·40%.
// 판 이동량(G)은 "100%"가 화면 안에 들어오는 만큼으로 자동 상한. 390 카운터는 44px(88px "100%"는 남은 판 폭에 들어가지 않는다).

export const PACE = 1;
export const DURATION = 3.4;

const INK = '#1B1030', SHADE = '#C24E94', RIM = '#FFD9CC', HI = '#FFF7F2';

// ---------- 이징 ----------
function elasticOut(a, p) {   // GSAP elastic.out과 같은 식(js/intro.js E_POP과 같은 값)
  const s = p / (2 * Math.PI) * Math.asin(1 / a);
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : a * 2 ** (-10 * t) * Math.sin((t - s) * 2 * Math.PI / p) + 1);
}
const linearOK = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
const toEasing = (fn, fb) => (linearOK ? `linear(${Array.from({ length: 41 }, (_, i) => +fn(i / 40).toFixed(3)).join(', ')})` : fb);
const E_POP = toEasing(elasticOut(1, 0.5), 'cubic-bezier(.34,1.56,.64,1)');
const E_WIPE = 'cubic-bezier(.7,0,.2,1)';
const E_JELLY = toEasing(elasticOut(1, 0.45), 'cubic-bezier(.34,1.56,.64,1)');

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, s) => a + (b - a) * s;
const ez = {
  lin: (s) => s,
  out: (s) => 1 - (1 - s) ** 3,
  in: (s) => s * s * s,
  io: (s) => (s < 0.5 ? 4 * s * s * s : 1 - (-2 * s + 2) ** 3 / 2),
  sine: (s) => (1 - Math.cos(Math.PI * s)) / 2,
  effort: (s) => (s < 0.5 ? 2 * s * s : 1 - 2 * (1 - s) ** 2),   // 무겁게 출발 → 버티며 감속
  burst: (s) => s ** 1.8,                                          // 뚫기: 가속
};
// 키프레임 트랙: [[t, v, 이 키로 들어오는 이징], ...] → f(t)
const track = (keys) => (t) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1, e] = keys[i];
    if (t <= t1) { const [t0, v0] = keys[i - 1]; return v0 + (v1 - v0) * (e || ez.io)((t - t0) / (t1 - t0 || 1)); }
  }
  return keys[keys.length - 1][1];
};

// ---------- 타임라인(장면 초) ----------
// 0–.15 잉크에서 u가 벽을 밀고 들어옴 · 박자1 .15 예비 → .27–.60 밀기 · .12 쉼 · 박자2 .72 예비 → .82–1.17 · .12 쉼
// 박자3 1.29–1.49 최대로 버팀(카운터 60→100, 떨림) → 1.49–2.05 벽 가속 퇴장(u x 고정, 4vw 비틀) → 2.00 뒤돌기 → 2.08–2.46 점프 → 착지
// 2.72–3.34 위 가장자리 와이프 → 3.4 end()
const T = { freeze: 1.49, hop0: 2.08, hop1: 2.46, wipe0: 2.72, wipe1: 3.34 };
const P = track([[0, 0], [0.27, 0], [0.60, 0.3, ez.effort], [0.82, 0.3], [1.17, 0.6, ez.effort], [1.29, 0.6], [1.49, 0.63, ez.sine], [2.05, 1.2, ez.burst]]);
const ENTER = track([[0, 0], [0.15, 1, ez.out]]);
const ROT = track([
  [0, 4], [0.15, 8, ez.out],
  [0.23, -4], [0.30, 12, ez.out], [0.60, 13, ez.lin], [0.66, 6], [0.72, 8],              // 박자1: 움츠림 → 밀기 → 숨
  [0.78, -3], [0.86, 16, ez.out], [1.17, 17, ez.lin], [1.23, 5], [1.29, 8],              // 박자2: 더 깊게 → "후"
  [1.34, 20, ez.out], [1.58, 21, ez.lin], [1.70, 28, ez.out], [1.88, -2], [1.98, 0],     // 박자3: 버팀 → 고꾸라짐 → 복원
  [2.10, -10, ez.out], [2.40, -3, ez.lin], [2.46, 0],                                     // 점프: 진행 방향(왼쪽)으로 숙임
]);
const SQ = track([   // scaleX(부피 보존: scaleY = 1/SQ)
  [0, 1], [0.15, 1], [0.23, 1.06], [0.30, 0.92, ez.out], [0.60, 0.93, ez.lin], [0.66, 1.03], [0.72, 1],
  [0.78, 1.05], [0.86, 0.86, ez.out], [1.17, 0.87, ez.lin], [1.23, 1.04], [1.29, 1],
  [1.34, 0.80, ez.out], [1.58, 0.80, ez.lin], [1.70, 1.14, ez.out], [1.86, 0.97], [1.96, 1],
  [2.04, 1.08], [2.10, 0.88, ez.out], [2.26, 1.0], [T.hop1, 0.96],
]);
const GAP = track([[0, 0], [0.15, 0], [0.23, 0.05], [0.29, 0, ez.in], [0.72, 0], [0.78, 0.045], [0.84, 0, ez.in]]);   // 예비 동작 때 벽에서 떨어짐(u 높이 비)
const STUMBLE = track([[1.58, 0], [1.70, 0.022, ez.in], [1.84, 0.04, ez.out]]);   // 벽이 빠진 뒤 앞으로 비틀(vw 비)
// 뒤돌기: 0을 지나가는 얇은 막대 대신 .5까지 눌렀다가 부호를 바꿔 펴진다(+ 바닥에서 톡 뛰기) → 공중에서 다시 앞
function turn(t, a, b, from) { const s = clamp((t - a) / (b - a)); return s < 0.5 ? from * lerp(1, 0.5, ez.out(s * 2)) : -from * lerp(0.5, 1, ez.out((s - 0.5) * 2)); }
const FLIP = (t) => (t < 2.0 ? 1 : t <= 2.08 ? turn(t, 2.0, 2.08, 1) : t < 2.22 ? -1 : t <= 2.32 ? turn(t, 2.22, 2.32, -1) : 1);
// 표정: 밀기 −.05s부터 힘줌(><) · 판이 빠지는 순간 놀람 · 착지부터 행복(^^) · 나머지 기본(ω)
const STRAIN = [[0.22, 0.60], [0.77, 1.17], [1.24, 2.05]];
const exprAt = (t) => (t >= 2.45 ? 'happy' : t >= 2.05 && t < 2.2 ? 'wow' : STRAIN.some(([a, b]) => t >= a && t < b) ? 'strain' : 'base');
const BLINKS = [0.1, 0.66, 1.18, 2.28];
const blinkAt = (t) => { for (const b of BLINKS) { const d = (t - b) / 0.09; if (d >= 0 && d <= 1) return 1 - 0.88 * (1 - Math.abs(2 * d - 1)); } return 1; };
const DOT_SY = track([[1.29, 1], [1.34, 0.75, ez.out], [1.49, 0.78, ez.lin], [1.60, 1.12, ez.out], [1.74, 1]]);
const DOT_KICK = track([[1.49, 0], [1.62, -0.1, ez.out], [1.82, 0, ez.io]]);       // 뚫는 순간 점이 위로 튕김(u 높이 비)
const JITTER = [0, 1.5, -1, 1.5, -1.5, 1, -1, 0];

// u 글리프(index.html #lg-u: 몸통 path + 점 circle) — 페이지 심볼에서 읽고, 없으면 같은 값
const U_D_FB = 'M116.02,111.39c-13.61,0-24.63,10.24-24.63,22.88v25.73c0,7.88-6.9,14.3-15.39,14.3-8.49,0-15.4-6.41-15.4-14.29v-48.6c0-12.63-11.04-22.87-24.65-22.87-13.61,0-24.63,10.24-24.63,22.88v48.6c.01,33.1,29.03,60.03,64.68,60.03,35.66,0,64.66-26.94,64.66-60.05v-25.73c0-12.63-11.04-22.87-24.64-22.87Z';
const UB = { vx: 8, vy: 50, vw: 138, vh: 188, ox: 76, oy: 220.05 };   // u 무대 viewBox + 기준점(글리프 바닥 가운데)
const DOT = { cx: 118, cy: 78.78, r: 24.38 };
const LETTERS = [['p', 225.5], ['i', 332.8], ['c', 436], ['k', 571]];   // 워드마크(viewBox 11 5 626 308) 글자 가운데 x
const C_EM = 2.56;   // 카운터 박스 폭(em) — css/intro-push.css .ip-count width와 같이 바꾼다
const STOPS = '<stop offset="0" stop-color="#FF9B63"/><stop offset=".38" stop-color="#FF6F8E"/><stop offset=".72" stop-color="#E96AB4"/><stop offset="1" stop-color="#B99BF2"/>';
const DROP = 'M8 1C8 1 15 10.5 15 15.5A7 7 0 0 1 1 15.5C1 10.5 8 1 8 1Z';
const HEART = 'M12 21C5 15 1 11 1 6.5A5.5 5.5 0 0 1 12 4A5.5 5.5 0 0 1 23 6.5C23 11 19 15 12 21Z';
const STAR = (a, c = a * 0.18) => `M0,${-a}Q${c},${-c} ${a},0Q${c},${c} 0,${a}Q${-c},${c} ${-a},0Q${-c},${-c} 0,${-a}Z`;

const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };

export function run(shell) {
  const { root, overlay, mobile: m } = shell;
  const uD = document.querySelector('#lg-u path')?.getAttribute('d') || U_D_FB;

  // ---------- DOM(아래 → 위: 종이 · 바닥 · 그림자 · u · 워드마크 · 판 · 카운터 · 땀/퍼프/✦) + 오버레이에 구름 가장자리 ----------
  const stage = el('div', 'ip-stage', root);
  const wm = el('div', 'ip-wm');
  const letters = LETTERS.map(([ch, cx]) => {
    const s = el('span', 'ip-wm__ch', wm);
    s.style.transformOrigin = `${((cx - 11) / 626 * 100).toFixed(2)}% 70%`;
    s.innerHTML = `<svg viewBox="11 5 626 308" focusable="false"><use href="#lg-${ch}" fill="${INK}"/></svg>`;
    return { s, cx };
  });
  const floorLine = el('i', 'ip-floorline', stage);   // 바닥선(왼쪽 → 판 가장자리)
  const floorBand = el('i', 'ip-floorband', stage);   // 판 앞 바닥 그림자띠
  const shadow = el('i', 'ip-shadow', stage);         // u 그림자(2톤 하드 타원, css)
  const puffs = [0.27, 0.82, 1.29, 1.54].map((t) => {   // 밀기마다 먼지 퍼프(3번째 밀기는 2세트)
    const pf = el('div', 'ip-puff', stage);
    pf.innerHTML = '<i></i><i></i><i></i>';
    return { pf, t };
  });
  const u = el('div', 'ip-u', stage);
  // 공용 젤리 u v2(그늘 #C24E94 · 림 #FFD9CC · 면 + 하이라이트 #FFF7F2) + 얼굴(몸통 svg 안 → 린·squash·뒤돌기를 같이 따른다)
  const vb = `${UB.vx} ${UB.vy} ${UB.vw} ${UB.vh}`, dc = `cx="${DOT.cx}" cy="${DOT.cy}" r="${DOT.r}"`;
  const cheeks = (op, rx) => `<ellipse cx="46" cy="195" rx="${rx}" ry="4.5" fill="#FF4F86" opacity="${op}"/><ellipse cx="106" cy="195" rx="${rx}" ry="4.5" fill="#FF4F86" opacity="${op}"/>`;
  u.innerHTML =
    `<svg class="ip-u__body" viewBox="${vb}" focusable="false"><defs>` +
    `<linearGradient id="ip-jf" gradientUnits="userSpaceOnUse" x1="21.4" y1="50.4" x2="126.3" y2="216.05">${STOPS}</linearGradient>` +
    `<linearGradient id="ip-hf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF6F8E"/><stop offset="1" stop-color="#E96AB4"/></linearGradient>` +
    `<clipPath id="ip-jc"><path d="${uD}"/></clipPath><clipPath id="ip-jc2"><path d="${uD}" transform="translate(-5 -7)"/></clipPath>` +
    `<clipPath id="ip-jd"><circle ${dc}/></clipPath><clipPath id="ip-jd2"><circle ${dc} transform="translate(-5 -7)"/></clipPath>` +
    `<clipPath id="ip-dp"><path d="${DROP}"/></clipPath><clipPath id="ip-hp"><path d="${HEART}"/></clipPath></defs>` +
    `<g clip-path="url(#ip-jc)"><rect x="8" y="50" width="138" height="188" fill="${SHADE}"/>` +
    `<g clip-path="url(#ip-jc2)"><rect x="8" y="50" width="138" height="188" fill="${RIM}"/><path d="${uD}" transform="translate(-3 -4)" fill="url(#ip-jf)"/></g></g>` +
    `<rect x="24" y="120" width="9" height="30" rx="4.5" fill="${HI}" transform="rotate(-8 28.5 135)"/>` +
    `<ellipse cx="117" cy="121" rx="7.5" ry="4.5" fill="${HI}"/>` +
    // 얼굴 3세트(+놀람은 기본의 변형). opacity 0/1 즉시 교체
    `<g class="ip-face" fill="${INK}" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">` +
    `<g data-f="base">${cheeks(0.55, 8)}<g class="ip-eyes" stroke="none"><circle cx="60" cy="184" r="5"/><circle cx="92" cy="184" r="5"/>` +
    `<circle cx="61.5" cy="182.5" r="1.6" fill="#fff"/><circle cx="93.5" cy="182.5" r="1.6" fill="#fff"/></g>` +
    `<path class="ip-w" d="M68 196q4 5 8 0q4 5 8 0" fill="none" stroke-width="2.6"/><circle class="ip-o" cx="76" cy="197" r="3.5" stroke="none" opacity="0"/></g>` +
    `<g data-f="strain" opacity="0">${cheeks(0.85, 9)}<path d="M54 179L63 184L54 189M98 179L89 184L98 189" fill="none" stroke-width="3.2"/><ellipse cx="76" cy="197" rx="5" ry="3" stroke="none"/></g>` +
    `<g data-f="happy" opacity="0">${cheeks(0.7, 8)}<path d="M54 186Q60 178 66 186M86 186Q92 178 98 186" fill="none" stroke-width="3.2"/>` +
    `<path d="M67 193Q76 204 85 193Z" stroke-width="1"/><ellipse cx="76" cy="199" rx="4" ry="2.5" fill="#FF6F8E" stroke="none"/></g></g></svg>` +
    `<div class="ip-u__dot"><svg viewBox="${vb}" focusable="false">` +
    `<g clip-path="url(#ip-jd)"><rect x="90" y="50" width="56" height="56" fill="${SHADE}"/>` +
    `<g clip-path="url(#ip-jd2)"><rect x="80" y="40" width="66" height="66" fill="${RIM}"/><circle ${dc} transform="translate(-3 -4)" fill="url(#ip-jf)"/></g></g>` +
    `<ellipse cx="110" cy="69" rx="7" ry="4.2" fill="${HI}"/><circle cx="121" cy="67" r="2" fill="${HI}"/></svg></div>`;
  const dot = u.querySelector('.ip-u__dot');
  const faces = Object.fromEntries([...u.querySelectorAll('[data-f]')].map((g) => [g.dataset.f, g]));
  const eyes = u.querySelector('.ip-eyes'), mouthW = u.querySelector('.ip-w'), mouthO = u.querySelector('.ip-o');
  stage.append(wm);   // 워드마크는 u 위: 점프에서 솟을 때 글자 뒤로 지나간다. 밀기·착지 때는 겹침 0
  const wallW = el('div', 'ip-wallw', stage);          // 판 위치(translateX) — 보잉(scaleX)은 안쪽 요소에
  const wall = el('div', 'ip-wall', wallW);
  const wallEdge = el('i', 'ip-wall__edge', wallW);
  const counter = el('div', 'ip-count', stage);
  counter.innerHTML = '<div class="ip-count__in"><span class="ip-count__n">100</span><span class="ip-count__pc">%</span>' +
    '<i class="ip-gauge"><i class="ip-gauge__fill"></i><i class="ip-gauge__cap"></i></i>' +
    [0, 1, 2].map((i) => `<i class="ip-heart ip-heart--${i}"><svg viewBox="0 0 24 22" focusable="false"><g clip-path="url(#ip-hp)"><rect width="24" height="22" fill="${SHADE}"/>` +
      `<path d="${HEART}" transform="translate(-1.5 -2)" fill="url(#ip-hf)"/></g><ellipse cx="7" cy="7" rx="2.4" ry="1.6" fill="#fff"/></svg></i>`).join('') + '</div>';
  const cIn = counter.firstChild, cNum = cIn.firstChild, gFill = cIn.querySelector('.ip-gauge__fill'), gCap = cIn.querySelector('.ip-gauge__cap');
  const hearts = [...cIn.querySelectorAll('.ip-heart')];
  const fxHead = el('div', 'ip-fx', stage);   // 땀 앵커(머리 뒤)
  const drops = [0.62, 0.67, 1.18, 1.23].map((t, i) => {   // 쉴 때마다 젤리 땀 2방울(외곽선 없음)
    const d = el('i', 'ip-drop', fxHead);
    d.innerHTML = `<svg viewBox="0 0 16 23" focusable="false"><g clip-path="url(#ip-dp)"><rect width="16" height="23" fill="#AFC3F5"/><path d="${DROP}" transform="translate(-2 -3)" fill="#DCE6FF"/></g><circle cx="5.6" cy="13.6" r="2.2" fill="#fff"/></svg>`;
    return { d, t, o: i % 2 ? [-24, 4] : [-14, -8] };
  });
  const stars = [[40, -30, 22, '#FF6F8E'], [66, 4, 12, '#B99BF2']].map(([x, y, a, c]) => {   // 착지 ✦(불투명 + 잉크 2px 외곽)
    const st = el('i', 'ip-star', stage);
    const k = m ? 0.6 : 1;
    st.innerHTML = `<svg viewBox="${-a - 3} ${-a - 3} ${2 * a + 6} ${2 * a + 6}" style="width:${(2 * a + 6) * k}px;height:${(2 * a + 6) * k}px;left:${(-a - 3) * k}px;top:${(-a - 3) * k}px" focusable="false"><path d="${STAR(a)}" fill="${c}"/></svg>`;
    return { st, x, y };
  });
  const cloud = el('i', 'ip-cloud', overlay);   // 와이프 구름 가장자리: 무대(clip) 밖 = 오버레이 직속이라 잘리지 않고 위로 볼록

  // ---------- 레이아웃(px). ResizeObserver가 크기를 줄 때 ----------
  const L = {};
  function rightExt(rot, sx, sy) {   // 기준점에서 몸통 오른쪽 끝까지(px): 오른 기둥 위·점 오른쪽·바닥 오른쪽 중 최대
    const r = (rot * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    let mx = -1e9;
    for (const [x, y] of [[64.7, -120], [66, -141], [64.7, 0]]) mx = Math.max(mx, x * sx * c - y * sy * s);
    return mx * L.k;
  }
  function layout(W, H) {   // 크기는 ResizeObserver가 준다(동기 읽기 = 페이지 전체 강제 리플로가 mount에 붙는 것을 피한다)
    const vw = W / 100, vh = H / 100;
    Object.assign(L, { W, H, vw, vh });
    L.uH = m ? 26 * vh : 34 * vh;
    L.k = L.uH / UB.vh;
    L.uW = UB.vw * L.k;
    L.ox = (UB.ox - UB.vx) * L.k; L.oy = (UB.oy - UB.vy) * L.k;           // 요소 안 기준점(px)
    L.ax = (DOT.cx - UB.vx) * L.k; L.ay = (DOT.cy - UB.vy) * L.k;         // 점 중심
    L.floor = (m ? 0.80 : 0.92) * H;
    L.band = m ? 13 : 19; L.sh = m ? 10 : 14;                              // 판 리딩 엣지(3+12+4 / 2+8+3) · 바닥 그림자띠
    L.lead = L.band + L.sh;
    L.E0 = (m ? 14 : 6 * vw) + 64.7 * L.k + rightExt(8, 1, 1);           // 들어온 직후 가장자리 x
    // 박자1·2에서 남은 폭 중 얼마나 미는지. "100%"(박자3 버팀 끝, g = .57G + .05gEnd)가 화면 안에 들어오는 만큼으로 상한
    L.cPad = m ? 12 : 32;
    L.cRight = m ? 14 : 6 * vw;
    L.cw = (m ? 44 : clamp(14 * vw, 96, 220)) * C_EM;   // 카운터 폭 = css .ip-count width(em)와 같은 식 → 측정 없음
    const gEnd = (W + 60 - L.E0) / (W - L.E0);
    const gMax = (W - L.cRight - L.cw - L.band - L.cPad - L.E0) / (W - L.E0);
    L.G = clamp((gMax - 0.05 * gEnd) / 0.57, 0.3, m ? 0.6 : 0.8);
    L.slope = (gEnd - L.G * 0.6) / 0.6;
    // 워드마크(A-06과 같은 크기)
    L.wmW = m ? 77 * vw : Math.min(47 * vw, 75 * vh);
    L.wk = L.wmW / 626; L.wmH = 308 * L.wk;
    L.wmL = (W - L.wmW) / 2; L.wmT = (m ? 0.40 : 0.37) * H - L.wmH / 2;
    L.fx1 = L.wmL + (UB.ox - 11) * L.wk; L.fy1 = L.wmT + (UB.oy - 5) * L.wk; L.S1 = L.wk / L.k;
    L.fxF = contactX(T.freeze);
    L.fxA = L.fxF + STUMBLE(T.hop0) * W;
    // 점프 정점(발 y): 슬롯 바닥 − max(apex, p 볼 위). 단, u 머리(점 포함)가 화면 위 4% 안에 남게 클램프(1280×600 등 낮은 화면)
    const sPk = lerp(1, L.S1, ez.io(0.4));
    L.peak = Math.max(L.fy1 - Math.max((m ? 14 : 19) * vh, 175 * L.wk), 0.04 * H + 172 * L.k * sPk * 1.1);

    Object.assign(wm.style, { left: `${L.wmL}px`, top: `${L.wmT}px`, width: `${L.wmW}px`, height: `${L.wmH}px` });
    Object.assign(u.style, { width: `${L.uW}px`, height: `${L.uH}px`, transformOrigin: `${L.ox}px ${L.oy}px` });
    dot.style.transformOrigin = `${L.ax}px ${L.ay}px`;
    root.style.setProperty('--ip-band', `${L.band}px`);
    root.style.setProperty('--ip-sh', `${L.sh}px`);
    const sw = L.uW * 1.1;   // rx = u폭 × .55
    Object.assign(shadow.style, { width: `${sw}px`, height: `${m ? 14 : 20}px`, marginLeft: `${-sw / 2}px` });
    stars.forEach(({ st, x, y }) => { st.style.transform = `translate(${L.wmL + (DOT.cx + x - 11) * L.wk}px, ${L.wmT + (DOT.cy + y - 5) * L.wk}px)`; });
    floorLine.style.top = `${L.floor - 1}px`;
    puffs.forEach(({ pf, t }) => { pf.style.left = `${(pose(t).fx - L.uW * 0.42).toFixed(1)}px`; pf.style.top = `${L.floor.toFixed(1)}px`; });
    sim.t = -1;   // 점 스프링 다시 적분
  }

  // ---------- 판 · u 포즈(t의 순수 함수) ----------
  function edge(t) {
    const p = P(t);
    const g = p <= 0.6 ? L.G * p : L.G * 0.6 + (p - 0.6) * L.slope;
    let x = -L.lead + ENTER(t) * (L.E0 + L.lead) + g * (L.W - L.E0);
    if (t >= 1.34 && t < T.freeze) x += JITTER[Math.floor((t - 1.34) * 40) % JITTER.length];   // 버티는 떨림 ±1.5px
    return x;
  }
  function contactX(t) {   // 몸통 오른쪽 끝이 가장자리에 2px 파고들게(판이 위라 가려진다)
    const q = SQ(t);
    return edge(t) + 2 - rightExt(ROT(t), q, 1 / q) - GAP(t) * L.uH;
  }
  function pose(t) {
    let q = SQ(t), S = 1, fx, fy = L.floor;
    if (t > T.hop1) { const d = t - T.hop1; q = 1 + 0.18 * Math.exp(-d * 9) * Math.cos(d * 22); }   // 착지 1.18/.82 → .94/1.06 → 1
    if (t < T.freeze) fx = contactX(t);
    else if (t < T.hop0) {
      fx = L.fxF + STUMBLE(t) * L.W;
      if (t >= 2.0) fy -= Math.sin(Math.PI * clamp((t - 2.0) / 0.08)) * 0.05 * L.uH;   // 뒤돌며 톡
    } else if (t < T.hop1) {
      const s = (t - T.hop0) / (T.hop1 - T.hop0);
      // 먼저 곧게 솟고(.4까지 정점) → 높은 데서 옆으로(x는 .12–.82) → 슬롯 위에서 떨어진다
      const xs = clamp((s - 0.12) / 0.7);
      fx = lerp(L.fxA, L.fx1, xs * xs * (3 - 2 * xs));
      fy = s < 0.4 ? lerp(L.floor, L.peak, ez.out(s / 0.4)) : lerp(L.peak, L.fy1, ((s - 0.4) / 0.6) ** 2);
      S = lerp(1, L.S1, ez.io(s));
    } else { fx = L.fx1; fy = L.fy1; S = L.S1; }
    return { fx, fy, rot: ROT(t), sx: q * FLIP(t) * S, sy: (1 / q) * S, S };
  }
  // 요소 안 점(px) ↔ 화면(px)
  const toWorld = (ps, x, y) => {
    const r = (ps.rot * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    const lx = (x - L.ox) * ps.sx, ly = (y - L.oy) * ps.sy;
    return [ps.fx + lx * c - ly * s, ps.fy + lx * s + ly * c];
  };
  const toLocal = (ps, X, Y) => {
    const r = (ps.rot * Math.PI) / 180, c = Math.cos(r), s = Math.sin(r);
    const dx = X - ps.fx, dy = Y - ps.fy;
    const sx = Math.sign(ps.sx || 1) * Math.max(Math.abs(ps.sx), 0.25), sy = Math.max(ps.sy, 0.25);
    return [(dx * c + dy * s) / sx + L.ox, (-dx * s + dy * c) / sy + L.oy];
  };

  // ---------- 점: 몸통보다 늦게 따라오는 스프링(0초부터 고정 스텝 → ?introt에서도 같은 값) ----------
  const sim = { t: -1, x: 0, y: 0, vx: 0, vy: 0 };
  const DT = 1 / 240, K = 26 ** 2, C = 2 * 0.42 * 26;
  function dotAt(t) {
    if (sim.t < 0 || t < sim.t - 1e-6) {
      const [x, y] = toWorld(pose(0), L.ax, L.ay);
      Object.assign(sim, { t: 0, x, y, vx: 0, vy: 0 });
    }
    while (sim.t + DT <= t) {
      sim.t += DT;
      const [tx, ty] = toWorld(pose(sim.t), L.ax, L.ay);
      sim.vx += (K * (tx - sim.x) - C * sim.vx) * DT;
      sim.vy += (K * (ty - sim.y) - C * sim.vy) * DT;
      sim.x += sim.vx * DT; sim.y += sim.vy * DT;
    }
    return [sim.x, sim.y];
  }

  // ---------- 매 프레임 ----------
  let shown = -1, face = '', faceKey = '';
  const lim = () => L.uH * 0.12;
  function render(t) {
    if (!L.W) return;   // 첫 크기(ResizeObserver) 전
    const p = P(t), E = edge(t);
    root.style.setProperty('--push', p.toFixed(4));
    wallW.style.transform = `translate3d(${E.toFixed(1)}px,0,0)`;
    floorBand.style.transform = `translate3d(${(E - L.sh).toFixed(1)}px,0,0)`;
    floorLine.style.transform = `translate3d(${(E - L.W).toFixed(1)}px,0,0)`;

    // 카운터: 0→30→60(밀 때만), 버티는 동안 60→100. 게이지 = 숫자/100 + 끝 하이라이트 캡슐
    const v = p <= 0.6 ? Math.round(p * 100) : Math.min(100, 60 + Math.round(((p - 0.6) / 0.03) * 40));
    if (v !== shown) {
      cNum.textContent = v; shown = v;
      gFill.style.transform = `scaleX(${v / 100})`;
      gCap.style.transform = `translateX(${Math.max(0, (v / 100) * L.cw - (m ? 10 : 16)).toFixed(1)}px)`;
      gCap.style.opacity = v > 6 ? 0.8 : 0;
    }
    const cx = Math.max(L.W - L.cRight - L.cw, E + L.band + L.cPad);
    counter.style.transform = `translate3d(${cx.toFixed(1)}px,0,0)`;

    // u
    const ps = pose(t);
    u.style.transform = `translate3d(${(ps.fx - L.ox).toFixed(1)}px,${(ps.fy - L.oy).toFixed(1)}px,0) rotate(${ps.rot.toFixed(2)}deg) scale(${ps.sx.toFixed(4)},${ps.sy.toFixed(4)})`;
    const [DX, DY] = dotAt(t);
    const [lx, ly] = toLocal(ps, DX, DY);
    const dx = clamp(lx - L.ax, -lim(), lim()), dy = clamp(ly - L.ay + DOT_KICK(t) * L.uH, -lim() * 1.6, lim());
    const dsy = DOT_SY(t), dsx = 1 + (1 - dsy) * 0.6;
    dot.style.transform = `translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${dsx.toFixed(3)},${dsy.toFixed(3)})`;

    // 얼굴: 상태가 바뀔 때만 DOM을 건드린다
    const ex = exprAt(t), bl = blinkAt(t);
    if (ex !== face) {
      face = ex;
      const f = ex === 'wow' ? 'base' : ex;
      for (const k in faces) faces[k].setAttribute('opacity', k === f ? 1 : 0);
      mouthW.setAttribute('opacity', ex === 'wow' ? 0 : 1);
      mouthO.setAttribute('opacity', ex === 'wow' ? 1 : 0);
    }
    const key = `${ex}${bl.toFixed(2)}`;
    if (key !== faceKey) { faceKey = key; eyes.style.transform = ex === 'wow' ? 'scale(1.35)' : bl < 1 ? `scaleY(${bl.toFixed(2)})` : ''; }

    // 바닥 그림자: 밀 때 옆으로 퍼지고, 점프하면 줄며 사라진다
    const hs = clamp((t - T.hop0) / 0.2);
    const sq = 1 + 0.15 * clamp((ps.rot - 4) / 12) * (1 - hs);
    shadow.style.transform = `translate3d(${ps.fx.toFixed(1)}px,${L.floor.toFixed(1)}px,0) translateY(-50%) scale(${((1 - hs * 0.6) * sq).toFixed(3)},${(1 - hs * 0.6).toFixed(3)})`;
    shadow.style.opacity = (1 - hs).toFixed(3);

    const [hx, hy] = toWorld(ps, (16 - UB.vx) * L.k, (92 - UB.vy) * L.k);
    fxHead.style.transform = `translate3d(${hx.toFixed(1)}px,${hy.toFixed(1)}px,0)`;
  }

  // 크기: 무대(fixed 전체 뷰포트)를 ResizeObserver로 받는다. 콜백은 같은 프레임의 레이아웃 뒤·페인트 전 → 첫 페인트부터 맞는 자리.
  // 첫 콜백에서 일회성 연출도 예약한다(글자 팝 시각이 레이아웃에 달려 있다). 리사이즈도 같은 길
  let scheduled = false;
  const ro = new ResizeObserver(([e]) => {
    if (shell.ended) return;
    layout(e.contentRect.width, e.contentRect.height);
    if (!scheduled) { scheduled = true; schedule(); }
    render(shell.now());
  });
  ro.observe(root);
  shell.signal.addEventListener('abort', () => ro.disconnect());

  // ---------- 일회성 연출(WAAPI, 장면 시계) — 첫 ResizeObserver 콜백에서 예약(가장 이른 팝 .1s) ----------
  const schedule = () => {
    overlay.style.background = 'transparent';   // 무대가 화면 전체를 칠한다. 오버레이 배경(첫 페인트 색)은 와이프 때 구름 사이로 보이면 안 된다
    // 글자: 판 가장자리가 글자 가운데를 지나는 순간. 첫 프레임에 바로 불투명 + 0에 가까운 크기에서 E_POP
    const lift = m ? 10 : 18;
    letters.forEach(({ s, cx }, i) => {
      const X = L.wmL + (cx - 11) * L.wk;
      let tp = 0.1;
      if (edge(2.1) >= X) { let lo = 0, hi = 2.1; for (let j = 0; j < 14; j++) { const mid = (lo + hi) / 2; (edge(mid) >= X ? (hi = mid) : (lo = mid)); } tp = Math.max(0.1, hi); }
      shell.animate(s, [{ transform: `translateY(${lift}px) scale(.08)` }, { transform: 'none' }], { at: tp, dur: 0.6, easing: E_POP });
      shell.animate(s, [{ opacity: 0 }, { opacity: 1 }], { at: tp, dur: 0.001, easing: 'steps(1, start)' });
      // 착지 도미노: 옆 친구가 놀라 들썩
      shell.animate(s.firstChild, [{ transform: 'none' }, { transform: `translateY(${m ? -5 : -9}px)`, offset: 0.3 }, { transform: 'none' }], { at: T.hop1 + 0.02 + i * 0.04, dur: 0.32, easing: 'ease-out' });
    });
    // 판 보잉: 밀기가 닿는 순간 판이 오른쪽 기준으로 살짝 눌렸다 젤리 복귀 + 림 라이트 띠가 3px 먼저
    [0.30, 0.86, 1.34].forEach((at) => {
      shell.animate(wall, [{ transform: 'scaleX(.982)' }, { transform: 'none' }], { at, dur: 0.35, easing: E_JELLY, fill: 'forwards' });
      shell.animate(wallEdge, [{ transform: 'translateX(-3px)' }, { transform: 'none' }], { at, dur: 0.35, easing: E_JELLY, fill: 'forwards' });
    });
    // 먼지 퍼프
    puffs.forEach(({ pf, t }) => shell.animate(pf, [
      { transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1)', opacity: 1, offset: 0.38, easing: 'ease-in' },
      { transform: 'translateX(-26px) scale(.7)', opacity: 0 },
    ], { at: t, dur: 0.42, easing: 'cubic-bezier(.16,1,.3,1)' }));
    // 젤리 땀(쉴 때)
    const dk = L.k;
    drops.forEach(({ d, t, o }) => {
      const x0 = o[0] * dk, y0 = o[1] * dk;
      shell.animate(d, [
        { transform: `translate(${x0}px,${y0}px) scale(.5)`, opacity: 0 }, { transform: `translate(${x0 - 9}px,${y0 - 18}px) scale(1)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${x0 - 22}px,${y0 + 12}px) scale(.6)`, opacity: 0 },
      ], { at: t, dur: 0.45, easing: 'linear' });
    });
    // 카운터 통통(30/60/100 도달) + 100% 하트
    const hop = m ? -6 : -10;
    [0.60, 1.17, T.freeze].forEach((at) => shell.animate(cIn, [{ transform: 'none' }, { transform: `translateY(${hop}px) scale(1.06)`, offset: 0.3 }, { transform: 'none' }], { at, dur: 0.32, easing: 'ease-out' }));
    hearts.forEach((h, i) => shell.animate(h, [
      { transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.2 }, { transform: 'scale(1)', opacity: 1, offset: 0.38 },
      { transform: 'translateY(-36px) scale(1)', opacity: 0 },
    ], { at: T.freeze + (i ? 0.06 : 0), dur: 0.8, easing: 'ease-out' }));
    // 착지 ✦
    stars.forEach(({ st }, i) => shell.animate(st.firstChild, [
      { transform: 'scale(0) rotate(0deg)', opacity: 1 }, { transform: 'scale(1.2) rotate(0deg)', opacity: 1, offset: 0.3 },
      { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 0.7 }, { transform: 'scale(.6) rotate(15deg)', opacity: 0 },
    ], { at: T.hop1 + 0.02 + i * 0.06, dur: 0.6, easing: 'ease-out' }));
    shell.animate(floorLine, [{ opacity: 1 }, { opacity: 0 }], { at: T.hop0, dur: 0.25, easing: 'ease-out' });
    // 와이프: 무대 위 가장자리가 내려가고(clip-path inset) 구름 가장자리가 같은 줄을 타고 내려간다 → 히어로 하늘 공개. 워드마크 −2vh
    const wipeDur = T.wipe1 - T.wipe0, ch = m ? 20 : 28;
    shell.animate(root, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }], { at: T.wipe0, dur: wipeDur, easing: E_WIPE });
    shell.animate(cloud, [{ transform: `translateY(${-ch}px)` }, { transform: `translateY(${L.H - ch}px)` }], { at: T.wipe0, dur: wipeDur, easing: E_WIPE });
    shell.animate(cloud, [{ opacity: 1 }, { opacity: 0 }], { at: T.wipe1 - 0.04, dur: 0.04, easing: 'linear' });   // 끝에 바닥에 남는 구름 줄 정리
    shell.animate(stage, [{ transform: 'none' }, { transform: 'translateY(-2vh)' }], { at: T.wipe0, dur: wipeDur, easing: E_WIPE });
    if (typeof shell.handoff === 'function') shell.handoff(T.wipe0 - 0.35);   // 3D U·헤드라인이 패널이 걷히기 직전부터 등장
  };

  cNum.textContent = '0';
  const off = shell.onFrame(render);
  shell.at(DURATION, shell.end);
  return () => { off(); ro.disconnect(); };
}
