// 인트로 변형 A ?intro=city "하늘마을 전광판" v4 — 메인 히어로와 같은 세계(designer-a-main.md). 장면 계약은 js/intro-variant.js 머리말
// 4컷(약 4.4s): 01 하늘마을(히어로 하늘·구름 줄·라벤더 오브 + 라벤더 남산 타워·파스텔 빌딩, 젤리 u 비행)
//  → 02 톡(전광판 미디엄 숏, u가 모서리를 톡) → 03 반짝(같은 숏: 걸터앉음 · 화면 점등 · 헤일로 · 화면 속으로 푸시인 → 크림)
//  → 04 UPICK(B 최종 장면과 같은 크림 + 잉크 p·i·c·k + 젤리 u 착지) → B와 같은 구름 가장자리 와이프로 히어로 하늘(#CCD4F6) 공개.
// 그림체: 선 없음, 둥근 파스텔 2톤 셀(면 + 오른쪽 그늘), 광택은 u·✦에만. 잉크 #1B1030은 u 얼굴·워드마크 글자에만.
// u = B와 같은 젤리 u v2 + 얼굴(js/intro-push.js에서 그림만 복사, 공용 모듈로 뺄 예정) + A 전용 "신남" 표정.
// 구조: 컷 = .ci-cut(하드컷: root[data-cut]). 01·02 무대 = viewBox 크기 div(.ci-st)를 scale k로 맞춤(가로 = cover, 세로 화면 = 높이 맞춤 + 좌우 여백 그림).
//  모든 움직임은 shell.animate(WAAPI transform/opacity, 점등·와이프만 clip-path). onFrame은 컷 번호만. filter·blur 없음.
//  02·04는 늦게 만든다(shell.at) → mount는 01만(노드 약 55).

export const PACE = 1;
export const DURATION = 4.4;

const T = { c2: 1.10, hit: 1.36, sit: 1.85, lit: 1.62, zoom: 2.15, c3: 2.60, drop: 2.76, land: 3.04, wipe0: 3.72, wipe1: 4.34 };
const CUTS = [0, T.c2, T.c3];

// ---------- 이징(B와 같은 값) ----------
function elasticOut(a, p) {
  const s = (p / (2 * Math.PI)) * Math.asin(1 / a);
  return (t) => (t === 0 || t === 1 ? t : a * 2 ** (-10 * t) * Math.sin(((t - s) * (2 * Math.PI)) / p) + 1);
}
const linearOK = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
const toEasing = (fn, fb) => (linearOK ? `linear(${Array.from({ length: 41 }, (_, i) => +fn(i / 40).toFixed(3)).join(', ')})` : fb);
const E_POP = toEasing(elasticOut(1, 0.5), 'cubic-bezier(.34,1.56,.64,1)');
const E_JELLY = toEasing(elasticOut(1, 0.45), 'cubic-bezier(.34,1.56,.64,1)');
const E_FLOW = 'cubic-bezier(.16,1,.3,1)';
const E_WIPE = 'cubic-bezier(.7,0,.2,1)';
function bez(x1, y1, x2, y2) {   // cubic-bezier(t) — 경로 샘플링용
  const f = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3;
  return (x) => { let lo = 0, hi = 1; for (let i = 0; i < 22; i++) { const mid = (lo + hi) / 2; (f(x1, x2, mid) < x ? (lo = mid) : (hi = mid)); } return f(y1, y2, (lo + hi) / 2); };
}
const flow = bez(0.16, 1, 0.3, 1);
const lerp = (a, b, s) => a + (b - a) * s;

// ---------- 팔레트(designer-a-main.md 공용 팔레트 표 밖 색 금지) ----------
const INK = '#1B1030', SHADE = '#C24E94', RIM = '#FFD9CC', HI = '#FFF7F2', CREAM = '#FFFBE3';
const BTONE = [['#DCD6F5', '#C9C2EE'], ['#CFD5F6', '#B9C1EF'], ['#F7E0E8', '#EBC9D7'], ['#FFF1E0', '#F1DCC8']];
const SPARK = ['#FF9B63', '#B99BF2', '#FF6F8E', '#FFB85C'];
const STOPS = '<stop offset="0" stop-color="#FF9B63"/><stop offset=".38" stop-color="#FF6F8E"/><stop offset=".72" stop-color="#E96AB4"/><stop offset="1" stop-color="#B99BF2"/>';
const STAR = (a, c = a * 0.18) => `M0,${-a}Q${c},${-c} ${a},0Q${c},${c} 0,${a}Q${-c},${c} ${-a},0Q${-c},${-c} 0,${-a}Z`;

// ---------- u(B와 같은 젤리 u v2 + 얼굴) ----------
const U_D_FB = 'M116.02,111.39c-13.61,0-24.63,10.24-24.63,22.88v25.73c0,7.88-6.9,14.3-15.39,14.3-8.49,0-15.4-6.41-15.4-14.29v-48.6c0-12.63-11.04-22.87-24.65-22.87-13.61,0-24.63,10.24-24.63,22.88v48.6c.01,33.1,29.03,60.03,64.68,60.03,35.66,0,64.66-26.94,64.66-60.05v-25.73c0-12.63-11.04-22.87-24.64-22.87Z';
const UB = { vx: 8, vy: 50, vw: 138, vh: 188, ox: 76, oy: 220.05 };   // u 무대 viewBox + 기준점(글리프 바닥 가운데) — B와 같은 값
const LETTERS = [['p', 225.5], ['i', 332.8], ['c', 436], ['k', 571]];
let uD = U_D_FB, uid = 0;
const cheeks = (op, rx) => `<ellipse cx="46" cy="195" rx="${rx}" ry="4.5" fill="#FF4F86" opacity="${op}"/><ellipse cx="106" cy="195" rx="${rx}" ry="4.5" fill="#FF4F86" opacity="${op}"/>`;
const FACES = {
  // A 전용 신남(비행): 큰 반짝 눈 + 열린 D 입 + 혀
  ex: `${cheeks(0.7, 8)}<circle cx="60" cy="184" r="6"/><circle cx="92" cy="184" r="6"/>` +
    `<circle cx="62" cy="181.8" r="2.2" fill="#fff"/><circle cx="94" cy="181.8" r="2.2" fill="#fff"/><circle cx="58.3" cy="186.4" r="1" fill="#fff"/><circle cx="90.3" cy="186.4" r="1" fill="#fff"/>` +
    `<path d="M67 192Q76 205 85 192Z" stroke-width="1"/><ellipse cx="76" cy="197.6" rx="4" ry="2.2" fill="#FF6F8E" stroke="none"/>`,
  st: `${cheeks(0.85, 9)}<path d="M54 179L63 184L54 189M98 179L89 184L98 189" fill="none" stroke-width="3.2"/><ellipse cx="76" cy="197" rx="5" ry="3" stroke="none"/>`,
  hp: `${cheeks(0.7, 8)}<path d="M54 186Q60 178 66 186M86 186Q92 178 98 186" fill="none" stroke-width="3.2"/>` +
    `<path d="M67 193Q76 204 85 193Z" stroke-width="1"/><ellipse cx="76" cy="199" rx="4" ry="2.5" fill="#FF6F8E" stroke="none"/>`,
};
function uSvg(faces) {
  const i = uid++, dc = 'cx="118" cy="78.78" r="24.38"';
  return `<svg viewBox="${UB.vx} ${UB.vy} ${UB.vw} ${UB.vh}" focusable="false"><defs>` +
    `<linearGradient id="ci-jf${i}" gradientUnits="userSpaceOnUse" x1="21.4" y1="50.4" x2="126.3" y2="216.05">${STOPS}</linearGradient>` +
    `<clipPath id="ci-jc${i}"><path d="${uD}"/></clipPath><clipPath id="ci-jk${i}"><path d="${uD}" transform="translate(-5 -7)"/></clipPath>` +
    `<clipPath id="ci-jd${i}"><circle ${dc}/></clipPath><clipPath id="ci-je${i}"><circle ${dc} transform="translate(-5 -7)"/></clipPath></defs>` +
    `<g clip-path="url(#ci-jc${i})"><rect x="8" y="50" width="138" height="188" fill="${SHADE}"/>` +
    `<g clip-path="url(#ci-jk${i})"><rect x="8" y="50" width="138" height="188" fill="${RIM}"/><path d="${uD}" transform="translate(-3 -4)" fill="url(#ci-jf${i})"/></g></g>` +
    `<rect x="24" y="120" width="9" height="30" rx="4.5" fill="${HI}" transform="rotate(-8 28.5 135)"/><ellipse cx="117" cy="121" rx="7.5" ry="4.5" fill="${HI}"/>` +
    `<g clip-path="url(#ci-jd${i})"><rect x="90" y="50" width="56" height="56" fill="${SHADE}"/>` +
    `<g clip-path="url(#ci-je${i})"><rect x="80" y="40" width="66" height="66" fill="${RIM}"/><circle ${dc} transform="translate(-3 -4)" fill="url(#ci-jf${i})"/></g></g>` +
    `<ellipse cx="110" cy="69" rx="7" ry="4.2" fill="${HI}"/><circle cx="121" cy="67" r="2" fill="${HI}"/>` +
    `<g fill="${INK}" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">` +
    faces.map((f, j) => `<g data-f="${f}" opacity="${j ? 0 : 1}">${FACES[f]}</g>`).join('') + '</g></svg>';
}
// u 요소: 기준점(발)이 부모 좌표 (0,0)에 오도록 놓고 transform으로 옮긴다. 안쪽 svg = squash 전용
function makeU(parent, h, faces) {
  const k = h / UB.vh, w = UB.vw * k, fx = (UB.ox - UB.vx) * k, fy = (UB.oy - UB.vy) * k;
  const e = el('div', 'ci-u', parent);
  Object.assign(e.style, { left: `${-fx}px`, top: `${-fy}px`, width: `${w}px`, height: `${h}px`, transformOrigin: `${fx}px ${fy}px` });
  e.innerHTML = uSvg(faces);
  const s = e.firstChild;
  s.style.transformOrigin = `${fx}px ${fy}px`;
  return { e, s, k, face: (f) => e.querySelectorAll('[data-f]').forEach((g) => g.setAttribute('opacity', g.dataset.f === f ? 1 : 0)) };
}

// ---------- DOM 도우미 ----------
const el = (tag, cls, parent) => { const e = document.createElement(tag); if (cls) e.className = cls; parent?.append(e); return e; };
let PORT = false;   // 세로 화면(W/H < 1) → 390 레이아웃
function box(parent, cls, x, y, w, h, extra) {
  const e = el('i', cls, parent);
  e.style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px;${extra || ''}`;
  return e;
}
// 무대: viewBox 크기 div. 가로 화면 = cover(slice), 세로 화면 = 높이 맞춤(넓은 세로 태블릿은 좌우 여백까지 그려 둔 구름·하늘이 보인다)
function makeStage(cut, vw, vh, W, H) {
  const k = PORT ? H / vh : Math.max(W / vw, H / vh);
  const ox = (W - vw * k) / 2, oy = (H - vh * k) / 2;
  const cam = el('div', 'ci-cam', cut);
  const st = el('div', 'ci-st', cam);
  st.style.cssText = `width:${vw}px;height:${vh}px;transform:translate(${ox}px,${oy}px) scale(${k})`;
  return { cam, st, k, ox, oy, px: (x, y) => [ox + x * k, oy + y * k] };
}
// 구름 줄(히어로 .c-hero__row와 같은 원 블롭): [cx, cy, 지름]
function cloudRow(st, cls, list) { list.forEach(([x, y, d]) => box(st, `ci-cl ${cls}`, x - d / 2, y - d / 2, d, d)); }
function row(x0, x1, step, ys, ds) { const out = []; for (let x = x0, i = 0; x <= x1; x += step, i++) out.push([x, ys[i % ys.length], ds[i % ds.length]]); return out; }
// 위가 둥근 사각(아래는 구름에 잠김)
const topRound = (x, y, w, bot, r) => `M${x} ${bot}V${y + r}Q${x} ${y} ${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${bot}Z`;
const pill = (x, y, w, h, fill, r = Math.min(w, h) / 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;

// ---------- 01 하늘마을 ----------
const L01 = {
  d: {
    vb: [1440, 900], orb: [430, 250, 420], cam: [900, 340],
    sp: [[180, 120, 12], [330, 300, 8], [620, 90, 10], [1240, 150, 12], [1360, 330, 8], [760, 380, 9]],
    back: row(-60, 1560, 175, [850, 830, 880, 900, 840, 870], [300, 360, 240, 320, 260, 340, 220, 300]),
    front: row(-40, 1520, 165, [890, 870, 910, 880, 920, 870], [260, 200, 300, 220, 280, 180, 240]),
    hill: [380, 760, 230, 120], tower: { x: 380, base: 640, s: 1 },
    blds: [[560, 540, 100, 0], [640, 470, 140, 1, 'w3'], [770, 600, 90, 2], [850, 430, 160, 3], [1000, 520, 120, 0, 'w2'], [1110, 580, 110, 2]],
    bb: [780, 214, 300, 180, 22, 14, 8], legs: 36,
    u: { h: 96, a: [-120, 120], b: [700, 210], arc: 70, dot: 7 },
  },
  m: {
    vb: [390, 844], orb: [120, 220, 260], cam: [265, 364],
    sp: [[40, 90, 10], [300, 70, 9], [210, 250, 7], [350, 330, 8]],
    back: row(-300, 700, 110, [760, 740, 790, 800, 750], [200, 160, 220, 180]),
    front: row(-320, 720, 95, [820, 790, 840, 800, 830], [170, 140, 200, 150, 190]),
    hill: [70, 690, 120, 70], tower: { x: 70, base: 622, s: 0.66 },
    blds: [[-130, 560, 80, 2], [140, 520, 70, 0], [215, 460, 100, 3], [305, 560, 56, 1, 'w2'], [352, 500, 80, 0], [425, 540, 70, 2]],
    bb: [160, 300, 210, 128, 18, 10, 6], legs: 32,
    u: { h: 72, a: [-80, 120], b: [150, 200], arc: 50, dot: 5 },
  },
};
function tower(x, base, s) {
  // 받침 pill → 기둥 → 전망대 두 겹 → 안테나 → 끝 공(핑크, = u 점 오마주). 오른쪽 반 그늘 = 같은 모양 clip
  const P = (dx, dy, w, h, r) => pill(x + dx * s - (w * s) / 2, base - dy * s, w * s, h * s, '', r == null ? (Math.min(w, h) * s) / 2 : r * s).replace(' fill=""', '');
  const parts = P(0, 18, 40, 18) + P(0, 175, 18, 160, 9) + P(0, 190, 92, 26, 13) + P(0, 218, 70, 30, 15) + P(0, 336, 6, 122, 3);
  const bx = x, by = base - 342 * s;
  return `<clipPath id="ci-tw">${parts}</clipPath><g fill="#B8BCF4">${parts}</g>` +
    `<rect x="${x}" y="${by}" width="${60 * s}" height="${360 * s}" fill="#A3A8EE" clip-path="url(#ci-tw)"/>` +
    `<rect x="${x - 7 * s}" y="${base - 170 * s}" width="${3 * s}" height="${140 * s}" rx="${1.5 * s}" fill="#fff" opacity=".7"/>` +
    `<rect x="${x - 30 * s}" y="${base - 188 * s}" width="${50 * s}" height="${2.5 * s}" rx="1" fill="#fff" opacity=".7"/>` +
    `<circle cx="${bx}" cy="${by}" r="${9 * s + 1}" fill="#FF6F8E"/><circle cx="${bx - 3 * s}" cy="${by - 3 * s}" r="${3 * s}" fill="#fff"/>`;
}
function billboard(x, y, w, h, r, th, lip, legH, gid) {
  const sx = x + th, sy = y + th, sw = w - lip - 2 * th, sh = h - lip - 2 * th;
  return pill(x + w * 0.22, y + h - 4, 14 * (w / 300), legH + 4, '#C9C2EE') + pill(x + w * 0.74, y + h - 4, 14 * (w / 300), legH + 4, '#C9C2EE') +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="#EADFC0"/>` +
    `<rect x="${x}" y="${y}" width="${w - lip}" height="${h - lip}" rx="${r}" fill="${CREAM}"/>` +
    `<rect x="${x + r}" y="${y}" width="${w - lip - 2 * r}" height="2" fill="#fff"/>` +
    `<clipPath id="${gid}"><rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="12"/></clipPath>` +
    `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="12" fill="#DCD8EE"/>` +
    `<g clip-path="url(#${gid})" fill="#fff" opacity=".35" transform="skewX(-20)"><rect x="${sx + sw * 0.55 + sy * 0.36}" y="${sy}" width="${sw * 0.16}" height="${sh}"/>` +
    `<rect x="${sx + sw * 0.76 + sy * 0.36}" y="${sy}" width="${sw * 0.05}" height="${sh}"/></g>`;
}
function cut01(shell, cut, W, H) {
  const L = PORT ? L01.m : L01.d, [vw, vh] = L.vb;
  const S = makeStage(cut, vw, vh, W, H);
  const { st } = S;
  const [ox, oy, orr] = L.orb;
  box(st, 'ci-orb', ox - orr, oy - orr, orr * 2, orr * 2);
  const sps = L.sp.map(([x, y, d]) => box(st, 'ci-sp', x - d / 2, y - d / 2, d, d));
  const rowB = el('div', 'ci-row', st);
  cloudRow(rowB, 'ci-cl--b', L.back);
  // 언덕 + 타워 + 빌딩 + 전광판(정적 svg 한 장)
  const [hx, hb, hrx, hry] = L.hill, tw = L.tower;
  const hillD = `M${hx - hrx} ${hb}A${hrx} ${hry} 0 0 1 ${hx + hrx} ${hb}Z`;
  const trees = [[-0.62, 26], [-0.3, 30], [0.12, 24], [0.5, 28]].map(([a, r]) => {
    const px = hx + a * hrx, py = hb - hry * Math.sqrt(1 - a * a);
    return `<circle cx="${px}" cy="${py + r * 0.35}" r="${r * (PORT ? 0.6 : 1)}"/>`;
  }).join('');
  let blds = '';
  L.blds.forEach(([x, y, w, ti, win]) => {
    const [f, s] = BTONE[ti], r = PORT ? 12 : 18, bot = vh + 60;
    blds += `<path d="${topRound(x, y, w, bot, r)}" fill="${f}"/>` +
      `<path d="M${x + w * 0.72} ${bot}V${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${bot}Z" fill="${s}"/>` +
      `<rect x="${x + r}" y="${y}" width="${w - 2 * r}" height="2" fill="#fff" opacity=".7"/>`;
    if (win) {
      const [cols, rows] = win === 'w3' ? [3, 3] : [2, 4];
      const cw = (w * 0.62) / cols, ww = cw * 0.56, wh = ww * 1.25;
      for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) {
        blds += `<rect x="${x + w * 0.09 + c * cw + (cw - ww) / 2}" y="${y + (PORT ? 18 : 30) + q * wh * 1.7}" width="${ww}" height="${wh}" rx="3" fill="#fff" opacity=".75"/>`;
      }
    }
  });
  const [bx, by, bw, bh, br, bth, blip] = L.bb;
  const g = el('div', 'ci-box', st);
  g.innerHTML = `<svg class="ci-l" width="${vw}" height="${vh}" viewBox="0 0 ${vw} ${vh}" focusable="false">` +
    `<clipPath id="ci-hill"><path d="${hillD}"/></clipPath>` +
    tower(tw.x, tw.base, tw.s) +
    `<g fill="#CFD5F6">${trees}</g><path d="${hillD}" fill="#DCDDF7"/><rect x="${hx + hrx * 0.3}" y="${hb - hry}" width="${hrx}" height="${hry}" fill="#C9C9F0" clip-path="url(#ci-hill)"/>` +
    blds + billboard(bx, by, bw, bh, br, bth, blip, L.legs, 'ci-bs1') + '</svg>';
  const rowF = el('div', 'ci-row', st);
  cloudRow(rowF, 'ci-cl--f', L.front);
  box(rowF, 'ci-band', -400, vh - 20, vw + 800, 200);   // 맨 아래 받침(구름 줄 사이로 빌딩 밑동이 비치지 않게)

  // u 비행: 왼쪽 위 화면 밖 → 전광판 쪽. 경로 = flow 이징 + 위로 볼록한 호(키프레임 샘플, 합성 스레드만)
  const U = L.u, rig = el('div', 'ci-rig', st), u = makeU(rig, U.h, ['ex']);
  const N = 14, t0 = 0.05, t1 = 0.95;
  const at = (s) => [lerp(U.a[0], U.b[0], s), lerp(U.a[1], U.b[1], s) - U.arc * Math.sin(Math.PI * s), lerp(-14, -6, s)];
  shell.animate(u.e, Array.from({ length: N + 1 }, (_, i) => { const [x, y, r] = at(flow(i / N)); return { transform: `translate(${x}px,${y}px) rotate(${r}deg)` }; }),
    { at: t0, dur: t1 - t0, easing: 'linear' });
  // 도착: 살짝 눌렸다 젤리 + 둥실
  shell.animate(u.s, [{ transform: 'scale(1.08,.92)' }, { transform: 'none' }], { at: 0.78, dur: 0.5, easing: E_JELLY, fill: 'forwards' });   // 도착 squash(늘어남 뒤)
  // 꼬리 없음(사용자 피드백): 속도는 u 자체의 늘어남·기울기 + 배경 패럴랙스 + 제자리에 남는 작은 퍼프 2개로
  shell.animate(u.s, [{ transform: 'scale(.9,1.12) skewX(-6deg)' }, { transform: 'scale(.94,1.07) skewX(-4deg)', offset: 0.5 }, { transform: 'scale(1.08,.92)' }], { at: t0, dur: 0.73, easing: 'ease-in' });
  [0.16, 0.3].forEach((tj, j) => {
    const [x, y] = at(flow((tj - t0) / (t1 - t0))), d = U.h * (0.34 - j * 0.08);
    const pf = box(st, 'ci-puff', x - U.h * 0.3 - d / 2, y - U.h * 0.35 - d / 2, d, d);
    shell.animate(pf, [{ transform: 'scale(.3)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 0.8, offset: 0.35 }, { transform: 'scale(1.15)', opacity: 0 }], { at: tj, dur: 0.6, easing: 'ease-out' });
  });
  // 배경 패럴랙스: 앞 구름이 더 빨리 지나간다(뒷 구름 < 도시 < 앞 구름)
  shell.animate(rowB, [{ transform: 'none' }, { transform: `translateX(${-vw * 0.012}px)` }], { at: 0, dur: T.c2, easing: 'linear' });
  shell.animate(rowF, [{ transform: 'none' }, { transform: `translateX(${-vw * 0.05}px)` }], { at: 0, dur: T.c2, easing: 'cubic-bezier(.2,.6,.4,1)' });
  // 반짝이 트윙클(히어로 .c-hero__sp와 같은 값 범위)
  sps.forEach((sp, i) => shell.animate(sp, [{ opacity: 0.15, transform: 'scale(.55)' }, { opacity: 0.8, transform: 'scale(1.15)' }, { opacity: 0.2, transform: 'scale(.6)' }], { at: (i * 0.13) % 0.5, dur: 0.9, easing: 'ease-in-out' }));
  // 카메라: 1.0 → 1.04 드리프트(전광판 쪽 기준점). 다이브 없음
  const [cx, cy] = S.px(...L.cam);
  S.cam.style.transformOrigin = `${cx}px ${cy}px`;
  shell.animate(S.cam, [{ transform: 'none' }, { transform: 'scale(1.04)' }], { at: 0, dur: T.c2, easing: 'cubic-bezier(.3,0,.6,1)' });
}

// ---------- 02 톡 + 03 반짝(같은 숏) ----------
const L02 = {
  d: {
    vb: [1440, 900], orb: [1100, 200, 380], fr: [300, 220, 880, 500, 44, 28, 14], legs: [[440, 36], [1010, 36]], legH: 140,
    front: row(-60, 1520, 150, [880, 860, 900, 870, 895], [260, 220, 300, 240, 280]),
    C: [330, 252], uh: 320, from: [-240, -260, 28], hitRot: 10, pop: [250, 120, -8, 0.8], arc: [420, 30, 2, 0.68], sit: [560, 220, 8], sitH: 200,
    ring: 130, starK: 1, litR: 1100, starD: [[-70, -50, 44], [60, -78, 30], [100, 20, 24], [-20, 70, 18]],
  },
  m: {
    vb: [390, 844], orb: [320, 170, 260], fr: [24, 280, 342, 220, 26, 14, 8], legs: [[90, 18], [290, 18]], legH: 140,
    front: row(-320, 720, 95, [700, 680, 720, 690, 710], [170, 140, 190, 150, 180]),
    C: [36, 290], uh: 170, from: [-150, 40, 28], hitRot: 8, pop: [90, 200, -8, 0.8], arc: [110, 130, 2, 0.7], sit: [110, 280, 8], sitH: 110,
    ring: 80, starK: 0.6, litR: 480, starD: [[-40, -60, 44], [55, -70, 30], [80, 15, 24], [-10, 62, 18]],
  },
};
function cut02(shell, cut, W, H) {
  const L = PORT ? L02.m : L02.d, [vw, vh] = L.vb;
  const S = makeStage(cut, vw, vh, W, H), { st } = S;
  const [ox, oy, orr] = L.orb;
  box(st, 'ci-orb', ox - orr, oy - orr, orr * 2, orr * 2);
  const [fx, fy, fw, fh, fr, th, lip] = L.fr;
  // 헤일로 2장(프레임 + 40 / + 90, rx + 20) — 점등 때 하늘이 분홍으로 물든다
  const halos = [[90, '#FFEFF4'], [40, '#FFD9E6']].map(([p, c]) => box(st, 'ci-halo', fx - p, fy - p, fw + 2 * p, fh + 2 * p, `border-radius:${fr + 20 + p * 0.5}px;background:${c}`));
  L.legs.forEach(([x, w]) => box(st, 'ci-leg', x - w / 2, fy + fh - 10, w, L.legH, `border-radius:${w / 2}px`));
  cloudRow(st, 'ci-cl--f', L.front);
  box(st, 'ci-band', -400, vh - 40, vw + 800, 200);
  // 전광판: 립(#EADFC0) · 크림 면 + 위 흰 림 · 화면(꺼짐 #DCD8EE + 광택 2띠 / 켜짐 radial = clip-path 원으로 점등)
  const bb = box(st, 'ci-bb', fx, fy, fw, fh, `border-radius:${fr}px`);
  box(bb, 'ci-face', 0, 0, fw - lip, fh - lip, `border-radius:${fr}px`);
  const sw = fw - lip - 2 * th, sh = fh - lip - 2 * th;
  const scr = box(bb, 'ci-scr', th, th, sw, sh, `border-radius:${PORT ? 10 : 16}px`);
  const [Cx, Cy] = L.C, lx = Cx - fx - th, ly = Cy - fy - th;
  const lit = box(scr, 'ci-lit', 0, 0, sw, sh);
  const led = box(scr, 'ci-led', 0, 0, sw, sh);
  const lring = box(scr, 'ci-lring', lx - L.litR * 0.8, ly - L.litR * 0.8, L.litR * 1.6, L.litR * 1.6);
  const gl = el('i', 'ci-gl', scr);
  const suH = sh * 0.48, suW = suH * (131.1 / 165.7);
  const su = box(scr, 'ci-su', (sw - suW) / 2, (sh - suH) / 2, suW, suH);
  su.innerHTML = '<svg viewBox="11.3 54.4 131.1 165.7" focusable="false"><use href="#lg-u" fill="#FFFBE3"/></svg>';
  const ssp = [[-0.62, -0.42, 22, '#FFFBE3'], [0.66, -0.3, 14, '#FFFBE3']].map(([a, b, r, c]) => {
    const s = box(scr, 'ci-sk', sw / 2 + a * suW, sh / 2 + b * suH, 0, 0);
    s.innerHTML = `<svg viewBox="${-r} ${-r} ${2 * r} ${2 * r}" style="width:${2 * r}px;height:${2 * r}px;left:${-r}px;top:${-r}px" focusable="false"><path d="${STAR(r)}" fill="${c}"/></svg>`;
    return s.firstChild;
  });

  // 톡 이펙트(히어로 인트로 버스트 언어): 블룸 · 흰 링 · ✦ 4개
  const bloom = box(st, 'ci-bloom', Cx - 130 * L.starK, Cy - 130 * L.starK, 260 * L.starK, 260 * L.starK);
  const ring = box(st, 'ci-ring', Cx - L.ring, Cy - L.ring, L.ring * 2, L.ring * 2);
  const stars = L.starD.map(([dx, dy, a], i) => {
    const s = box(st, 'ci-sk', Cx + dx * L.starK * 1.2, Cy + dy * L.starK * 1.2, 0, 0), r = a * L.starK;
    s.innerHTML = `<svg viewBox="${-r} ${-r} ${2 * r} ${2 * r}" style="width:${2 * r}px;height:${2 * r}px;left:${-r}px;top:${-r}px" focusable="false"><path d="${STAR(r)}" fill="${SPARK[i]}"/></svg>`;
    return s.firstChild;
  });

  // u: 왼쪽 위 밖 → 왼발로 프레임 좌상 모서리를 톡(접촉점 = u 왼쪽 아래) → 튕겨 윗변에 걸터앉음
  const u = makeU(st, L.uh, ['ex', 'st', 'hp']);
  const k = u.k, cl = [(22 - UB.ox) * k, (206 - UB.oy) * k], hr = (L.hitRot * Math.PI) / 180;
  const hit = [Cx - (cl[0] * Math.cos(hr) - cl[1] * Math.sin(hr)), Cy - (cl[0] * Math.sin(hr) + cl[1] * Math.cos(hr))];
  const tf = (x, y, r, s = 1) => `translate(${x}px,${y}px) rotate(${r}deg) scale(${s})`;
  const span = T.sit - T.c2, o = (t) => (t - T.c2) / span;
  const sS = L.sitH / L.uh;
  shell.animate(u.e, [
    { offset: 0, transform: tf(...L.from), easing: 'cubic-bezier(.45,0,.9,.6)' },
    { offset: o(T.hit), transform: tf(hit[0], hit[1], L.hitRot) },
    { offset: o(T.hit + 0.08), transform: tf(hit[0], hit[1], L.hitRot), easing: 'cubic-bezier(.2,.7,.4,1)' },
    { offset: o(1.60), transform: tf(...L.pop), easing: 'cubic-bezier(.3,0,.5,1)' },
    { offset: o(1.72), transform: tf(...L.arc), easing: 'cubic-bezier(.5,0,.8,.6)' },
    { offset: 1, transform: tf(L.sit[0], L.sit[1], L.sit[2], sS) },
  ], { at: T.c2, dur: span, easing: 'linear' });
  // 히트스톱 squash → 젤리 / 착지 squash → 젤리 / 앉아서 둥실
  shell.animate(u.s, [{ transform: 'scale(1.14,.86)' }, { transform: 'scale(1.14,.86)', offset: 0.25 }, { transform: 'none' }], { at: T.hit, dur: 0.32, easing: 'ease-out', fill: 'none' });
  shell.animate(u.s, [{ transform: 'scale(1.12,.88)' }, { transform: 'none' }], { at: T.sit, dur: 0.45, easing: E_JELLY, fill: 'none' });
  shell.at(T.hit - 0.08, () => u.face('st'));
  shell.at(T.lit, () => u.face('hp'));
  // 톡
  shell.animate(bb, [{ transform: 'scale(.985)' }, { transform: 'none' }], { at: T.hit, dur: 0.35, easing: E_JELLY, fill: 'none' });
  shell.animate(ring, [{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { at: T.hit, dur: 0.4, easing: E_FLOW, fill: 'none' });
  shell.animate(bloom, [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 0.9, transform: 'scale(1)', offset: 0.3 }, { opacity: 0, transform: 'scale(1.2)' }], { at: T.hit, dur: 0.5, easing: 'ease-out', fill: 'none' });
  stars.forEach((s, i) => shell.animate(s, [
    { transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1.2)', opacity: 1, offset: 0.25 }, { transform: 'scale(1)', opacity: 1, offset: 0.6 }, { transform: 'scale(.8) rotate(20deg)', opacity: 0 },
  ], { at: T.hit + i * 0.02, dur: 0.5, easing: 'ease-out', fill: 'none' }));
  // 03 점등: 접촉점에서 원이 퍼진다 + 선행 흰 링 · LED 결 · 화면 속 크림 u · ✦ · 헤일로
  const cp = (r) => `circle(${r}px at ${lx}px ${ly}px)`;
  shell.animate(lit, [{ clipPath: cp(0) }, { clipPath: cp(L.litR) }], { at: T.lit, dur: 0.55, easing: E_FLOW });
  shell.animate(lring, [{ transform: 'scale(0)', opacity: 1 }, { transform: 'scale(1)', opacity: 0 }], { at: T.lit, dur: 0.5, easing: E_FLOW, fill: 'none' });
  shell.animate(led, [{ opacity: 0 }, { opacity: 0.18 }], { at: T.lit + 0.3, dur: 0.2, easing: 'linear' });
  shell.animate(su, [{ transform: 'scale(0)' }, { transform: 'none' }], { at: 1.92, dur: 0.6, easing: E_POP });
  ssp.forEach((s, i) => shell.animate(s, [{ transform: 'scale(0)' }, { transform: 'scale(1.2)', offset: 0.4 }, { transform: 'none' }], { at: 2.0 + i * 0.06, dur: 0.35, easing: 'ease-out' }));
  halos.forEach((h, i) => shell.animate(h, [{ opacity: 0, transform: 'none' }, { opacity: i ? 0.85 : 0.7, transform: 'scale(1.04)' }], { at: 1.72 + i * 0.05, dur: 0.4, easing: E_FLOW }));
  // 화면 속으로: 무대(카메라)를 화면 rect가 뷰포트를 덮게 + 크림 원이 화면 가운데에서 덮는다 → 04와 같은 크림
  const scx = fx + th + sw / 2, scy = fy + th + sh / 2, [px, py] = S.px(scx, scy);
  const z = Math.max(W / (sw * S.k), H / (sh * S.k)) * 1.12;
  shell.animate(S.cam, [{ transform: 'none' }, { transform: `translate(${W / 2 - z * px}px,${H / 2 - z * py}px) scale(${z})` }], { at: T.zoom, dur: 0.45, easing: E_WIPE });
  const D = Math.hypot(W, H) * 1.05;
  const cover = box(cut, 'ci-cover', W / 2 - D / 2, H / 2 - D / 2, D, D);
  shell.animate(cover, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { at: T.zoom + 0.2, dur: 0.25, easing: 'cubic-bezier(.5,0,.9,.5)' });
}

// ---------- 04 UPICK + 핸드오프(B 최종 장면과 같은 크기·위치 상수: js/intro-push.js layout()) ----------
function cut03(shell, root, cut, W, H) {
  const m = shell.mobile, vw = W / 100, vh = H / 100;
  const wmW = m ? 77 * vw : Math.min(47 * vw, 75 * vh), wk = wmW / 626, wmH = 308 * wk;
  const wmL = (W - wmW) / 2, wmT = (m ? 0.40 : 0.37) * H - wmH / 2;
  const stage = el('div', 'ci-stage3', cut);
  const wm = box(stage, 'ci-wm', wmL, wmT, wmW, wmH);
  const letters = LETTERS.map(([ch, cx]) => {
    const s = el('span', 'ci-ch', wm);
    s.style.transformOrigin = `${(((cx - 11) / 626) * 100).toFixed(2)}% 70%`;
    s.innerHTML = `<svg viewBox="11 5 626 308" focusable="false"><use href="#lg-${ch}" fill="${INK}"/></svg>`;
    return s;
  });
  // u: 슬롯 = 워드마크 좌표의 글리프 자리(B 착지 끝값과 같은 크기 UB.vh × wk)
  const rig = box(stage, 'ci-rig', wmL + (UB.ox - 11) * wk, wmT + (UB.oy - 5) * wk, 0, 0);
  const u = makeU(rig, UB.vh * wk, ['hp']);
  const fallFrom = -(wmT + (UB.oy - 5) * wk) - 10;   // 발이 화면 위 밖
  shell.animate(u.e, [{ transform: `translateY(${fallFrom}px)` }, { transform: 'none' }], { at: T.drop, dur: T.land - T.drop, easing: 'cubic-bezier(.55,0,.9,.55)' });
  // 착지 squash 1.18/.82 → .94/1.06 → 1(B와 같은 감쇠 식)
  shell.animate(u.s, Array.from({ length: 13 }, (_, i) => { const d = (i / 12) * 0.5, q = 1 + 0.18 * Math.exp(-d * 9) * Math.cos(d * 22); return { transform: `scale(${q.toFixed(4)},${(1 / q).toFixed(4)})` }; }),
    { at: T.land, dur: 0.5, easing: 'linear', fill: 'none' });
  const lift = m ? 10 : 18;
  letters.forEach((s, i) => {
    const tp = T.c3 + 0.04 + i * 0.07;
    shell.animate(s, [{ transform: `translateY(${lift}px) scale(.08)` }, { transform: 'none' }], { at: tp, dur: 0.6, easing: E_POP });
    shell.animate(s, [{ opacity: 0 }, { opacity: 1 }], { at: tp, dur: 0.001, easing: 'steps(1, start)' });
    shell.animate(s.firstChild, [{ transform: 'none' }, { transform: `translateY(${m ? -5 : -9}px)`, offset: 0.3 }, { transform: 'none' }], { at: T.land + 0.02 + i * 0.04, dur: 0.32, easing: 'ease-out', fill: 'none' });
  });
  // 착지 ✦(B와 같은 2개: 불투명 + 잉크 2px 외곽)
  const k = m ? 0.6 : 1;
  [[40, -30, 22, '#FF6F8E'], [66, 4, 12, '#B99BF2']].forEach(([x, y, a, c], i) => {
    const st = box(stage, 'ci-star', wmL + (118 + x - 11) * wk, wmT + (78.78 + y - 5) * wk, 0, 0);
    st.innerHTML = `<svg viewBox="${-a - 3} ${-a - 3} ${2 * a + 6} ${2 * a + 6}" style="width:${(2 * a + 6) * k}px;height:${(2 * a + 6) * k}px;left:${(-a - 3) * k}px;top:${(-a - 3) * k}px" focusable="false"><path d="${STAR(a)}" fill="${c}"/></svg>`;
    shell.animate(st.firstChild, [
      { transform: 'scale(0) rotate(0deg)', opacity: 1 }, { transform: 'scale(1.2) rotate(0deg)', opacity: 1, offset: 0.3 },
      { transform: 'scale(1) rotate(0deg)', opacity: 1, offset: 0.7 }, { transform: 'scale(.6) rotate(15deg)', opacity: 0 },
    ], { at: T.land + 0.02 + i * 0.06, dur: 0.6, easing: 'ease-out' });
  });
  // 와이프(B와 같음): 무대 위 가장자리가 내려가고(clip-path inset) 구름 가장자리가 같은 줄을 타고 내려간다 → 히어로 하늘. 워드마크 −2vh
  const cloud = el('i', 'ci-cloud', shell.overlay);
  const dur = T.wipe1 - T.wipe0, ch = m ? 20 : 28;
  shell.animate(root, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(100% 0 0 0)' }], { at: T.wipe0, dur, easing: E_WIPE });
  shell.animate(cloud, [{ transform: `translateY(${-ch}px)` }, { transform: `translateY(${H - ch}px)` }], { at: T.wipe0, dur, easing: E_WIPE });
  shell.animate(cloud, [{ opacity: 1 }, { opacity: 0 }], { at: T.wipe1 - 0.04, dur: 0.04, easing: 'linear' });
  shell.animate(stage, [{ transform: 'none' }, { transform: 'translateY(-2vh)' }], { at: T.wipe0, dur, easing: E_WIPE });
}

export function run(shell) {
  const root = shell.root;
  const W = innerWidth, H = innerHeight;
  PORT = W / H < 1;
  uD = document.querySelector('#lg-u path')?.getAttribute('d') || U_D_FB;
  root.dataset.cut = '1';
  const cuts = [1, 2, 3].map((n) => el('div', `ci-cut ci-cut--${n}`, root));
  cut01(shell, cuts[0], W, H);
  shell.at(0.4, () => cut02(shell, cuts[1], W, H));
  shell.at(1.3, () => cut03(shell, root, cuts[2], W, H));
  let cur = 1;
  const off = shell.onFrame((t) => {
    let n = 1;
    for (let i = 1; i < CUTS.length; i++) if (t >= CUTS[i]) n = i + 1;
    if (n !== cur) {
      cur = n; root.dataset.cut = String(n);
      if (n === 3) shell.overlay.style.background = 'transparent';   // 와이프 때 구름 사이로 첫 페인트 색이 보이지 않게(04는 불투명 크림)
    }
  });
  if (typeof shell.handoff === 'function') shell.handoff(T.wipe0 - 0.35);   // 3D U·헤드라인이 패널이 걷히기 직전부터 등장
  shell.at(DURATION, shell.end);
  return () => off();
}
