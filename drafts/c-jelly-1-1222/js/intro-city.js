// 인트로 변형 A ?intro=city "픽이 도시를 켜는 순간" v5 — 6컷 하드컷 셀 애니(인라인 SVG + CSS 그라데이션, 이미지 0)
// v5 = v3의 그림·컷·구도·디테일 그대로 + 색만 메인 히어로 팔레트(--hero-bg 하늘·라벤더 오브·구름 줄 톤·파스텔 4톤 빌딩·크림 전광판·브랜드 젤리).
//  예외 3가지: ① 비행 꼬리(슬랫 스미어·트레일) 삭제 ② u = B와 같은 젤리 u + 얼굴(신남 / >< / ^^) ③ 끝 = B와 같은 UPICK 장면 + 구름 가장자리 와이프 + shell.handoff.
// 계약: js/intro-variant.js 머리말(run(shell) / PACE / DURATION). 시계·일시정지·?introt 고정·cancel은 shell.animate가 맡는다.
//
// 그림체 v2(designer-polish): "크림 종이 + 잉크 선화 + 젤리 u". u를 뺀 입체에는 잉크 외곽선(최전경 2.1px / 중경 1.4px / 원경 없음, 폭 <768은 1.4 / 1 / 0 — lines() 참고),
// u만 선 없는 반짝이 젤리(공용 u v2 = B와 같은 구조). 보라는 그늘·화면에만, 빌딩 면은 크림·블러시·하늘·민트(라벤더는 4동 중 1동).
// 겹침은 불투명 단색 단계로(opacity 섞기 금지 — glow-spill·창빛만 예외).
//
// 컷(장면 초, PACE 1 = 4.4s · ?intropace=.82 ≈ 3.6s)
//   01 0.00–0.65 도시 위: 적운(3톤+따뜻한 바닥 반사)·원경·중경(동마다 창 유형 1개)·남산 + N서울타워·옥상의 꺼진 스틸 전광판(주인공), 하늘에 작은 젤리 u. 배경 패럴랙스 steps(on twos)
//   02 0.65–1.20 추적: 도시·난간 패럴랙스. 큰 u가 늘어나며 날고 점은 늦게, 뒤에 가로 슬랫 스미어 2장. 끝에 카메라 쪽으로 커진다(390: 대각선)
//   03 1.20–1.55 닿음: 스틸 잉크 프레임 코너 클로즈업 + u 머리. 잉크/크림 2톤 임팩트 프레임 0.08s(2장) + 히트스톱 찌그러짐 + 불투명 ✦ 하나
//   04 1.55–2.45 점등: 거리 앙각(블러시 상가·민트 아파트·베이지 간판 빌딩, 가로등·새). 접점에서 셀 원판 확산 + LED 그리드 + 크림 픽셀 u + 빛 번짐
//   05 2.45–3.15 줌스루: 젤리 LED 셀 근접 → 크림 셀 하나로 지수 줌 → 그 셀이 화면을 채우는 크림 종이
//   06 3.15–4.40 서명(= B 최종 장면): 크림 점 그리드 + 잉크 p·i·c·k 팝 → u가 떨어져 슬롯에 착지(^^) → 도미노·✦ → 구름 가장자리 와이프로 히어로 하늘
// 규칙: transform/opacity(+정적 clip-path)만. filter·blur 없음. 큰 움직임(u·집중선·원판)은 HTML 박스(합성), 배경 레이어는 SVG <g> steps.
// 레이어 슬롯: 01컷 <g data-slot="sky|cloud-back|far|namsan|mid|bb|near|cloud-front"> — 나중에 래스터 플레이트로 통째 교체 가능.
// 좌표: 컷마다 viewBox(데스크톱 1440×900 기준, 모바일은 컷별 viewBox/전용 배치). 무대 .ci-st = viewBox 크기 div를 scale(k)로 slice 맞춤.
// 선 굵기는 화면 px 기준 → viewBox 단위로 나눠(÷k) 준다(non-scaling-stroke 대신: 부모 CSS scale까지 정확).
import { EASE } from './ease.js';

export const PACE = 1;
export const DURATION = 3.85;

const T = { c2: 0.65, c3: 1.2, hit: 1.24, c4: 1.55, c5: 2.6, pop0: 2.8, pop1: 3.35, res: 3.34, swap: 3.68 };
const CUTS = [0, T.c2, T.c3, T.c4, T.c5];

// ---------- 팔레트 v2 ----------
const INK = '#1B1030', CREAM = '#FFFBE3';
// 선화(v6): 잉크 대신 라벤더-플럼(파스텔 위에서 탁하지 않게). 간판 글자 막대·충격선 같은 작은 핵심 선만 한 단계 진하게. 잉크는 u 얼굴에만
const LINE = '#9A8FC4', LINE2 = '#7A6FA8';
// v5: 메인 히어로 팔레트로 재매핑(구름 = .c-hero__row 앞줄 #FFFBF4 / 뒷줄 #F6F3FE, 그늘 라벤더 · 산 = 라벤더 언덕 · 전광판 = 크림 프레임 + #DCD8EE 화면)
const C = {
  cloudHi: '#FFFBF4', cloudMid: '#F6F3FE', cloudLo: '#C4BEE6', cloudWarm: '#FFF1E0',
  far: '#D2D8F0', ground: '#CBC7E6',
  front: '#B5B0D6', frontSh: '#AEBBDD', frontRim: '#D5D2E9',
  san: '#DCDDF7', sanSh: '#C9C9F0',
  tw: '#F6F3FE', twSh: '#C0BCD9', twRed: '#FF6F8E', twBand: '#FF6F8E', twBandSh: '#E96AB4',
  steel: '#FFFBE3', steelHi: '#FFFFFF', lip: '#EADFC0', off: '#D0CCEA', offSh: '#C0BBE0', glare: '#E6E3F5', scrTop: '#B4AED8',
  winW: '#FFFFFF', winB: '#C9D0F4', lit: '#F4CDD7',
  tank: '#B8BCF4', tankSh: '#A3A8EE', door: '#DCC5D3',
};
// 빌딩 면/그늘면: 크림 · 블러시 · 하늘 · 라벤더(4동 중 1동만) · 민트(근경 아파트) · 베이지(근경 상가)
// v5: 파스텔 4톤(라벤더 · 페리윙클 · 블러시 · 크림). 민트 → 라벤더, 베이지 → 크림
const BC = { cream: ['#FFF1E0', '#F1DCC8'], blush: ['#EEDDE4', '#DCC5D3'], sky: ['#C6CEE6', '#AEBBDD'], lav: ['#DDD8F2', '#C6C0E6'], mint: ['#E1DCF3', '#C9C3E6'], beige: ['#FFF1E0', '#F1DCC8'] };
// off 커튼월 스트라이프 / 사선 반사 단색(벽색별, opacity 섞기 대체)
const OFF_TINT = { sky: ['#DCE2F4', '#D3DAF1'], lav: ['#E8E5F6', '#E1DEF2'], mint: ['#E9E5F6', '#E3DFF3'], cream: ['#FFFBF4', '#FFF7EC'], blush: ['#F6ECF1', '#F2E5EB'], beige: ['#FFFBF4', '#FFF7EC'] };
const SIGNS = ['#F7B48F', '#B4BFE9', '#CDBDF2', '#F5A3BC'];

// ---------- 젤리 u (로고 lg-u와 같은 도형) ----------
const U_BODY = 'M116.02,111.39c-13.61,0-24.63,10.24-24.63,22.88v25.73c0,7.88-6.9,14.3-15.39,14.3-8.49,0-15.4-6.41-15.4-14.29v-48.6c0-12.63-11.04-22.87-24.65-22.87-13.61,0-24.63,10.24-24.63,22.88v48.6c.01,33.1,29.03,60.03,64.68,60.03,35.66,0,64.66-26.94,64.66-60.05v-25.73c0-12.63-11.04-22.87-24.64-22.87Z';
const U_VB = [8, 50, 138, 188];   // = B 젤리 u 무대(얼굴 포함)
const UA = U_VB[2] / U_VB[3];     // 가로/세로
const UB = { ox: 76, oy: 220.05 };   // 글리프 바닥 가운데(B와 같은 기준점)
const SPARK = 'M0-15c1.2 8.2 6.8 13.8 15 15-8.2 1.2-13.8 6.8-15 15-1.2-8.2-6.8-13.8-15-15C-6.8-1.2-1.2-6.8 0-15Z';   // ✦ 팔 15

// E_POP = js/intro.js와 같은 식(elastic.out(1, .5))
function elasticOut(a, p) {
  const s = p / (2 * Math.PI) * Math.asin(1 / a);
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : a * 2 ** (-10 * t) * Math.sin((t - s) * 2 * Math.PI / p) + 1);
}
const linearOK = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
const E_POP = linearOK ? `linear(${Array.from({ length: 41 }, (_, i) => +elasticOut(1, 0.5)(i / 40).toFixed(3)).join(', ')})` : 'cubic-bezier(.34,1.56,.64,1)';
const FLOW = EASE.flow, JELLY = EASE.jelly;

const f1 = (v) => Math.round(v * 10) / 10;
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- 도형 도구 ----------
// 원 여러 개의 윗면 합집합 + 평평한 바닥(적운·숲 능선). 원은 왼→오 순서, 이웃끼리 겹쳐야 한다
function upper(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
  const l = (a.r * a.r - b.r * b.r + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a.r * a.r - l * l));
  const mx = a.x + dx * l / d, my = a.y + dy * l / d;
  const p = [mx + h * dy / d, my - h * dx / d], q = [mx - h * dy / d, my + h * dx / d];
  return p[1] < q[1] ? p : q;
}
function puff(cs, yb) {
  const bx = (c, s) => { const dy = yb - c.y, d2 = c.r * c.r - dy * dy; return d2 > 0 ? c.x + s * Math.sqrt(d2) : null; };
  const a = cs[0];
  let x0 = bx(a, -1), px, py, d;
  if (x0 === null) { px = a.x - a.r; py = a.y; d = `M${f1(px)},${yb}L${f1(px)},${f1(py)}`; } else { px = x0; py = yb; d = `M${f1(px)},${yb}`; }
  cs.forEach((c, i) => {
    let n;
    if (i < cs.length - 1) n = upper(c, cs[i + 1]);
    else { const xe = bx(c, 1); n = xe === null ? [c.x + c.r, c.y] : [xe, yb]; }
    let da = Math.atan2(n[1] - c.y, n[0] - c.x) - Math.atan2(py - c.y, px - c.x);
    while (da < 0) da += 2 * Math.PI;
    d += `A${f1(c.r)},${f1(c.r)} 0 ${da > Math.PI ? 1 : 0} 1 ${f1(n[0])},${f1(n[1])}`;
    [px, py] = n;
  });
  if (py !== yb) d += `L${f1(px)},${yb}`;
  return d + 'Z';
}
// 셀 적운 3톤(+바닥 따뜻한 반사띠 5): 바닥 그늘(lo) 위에 왼쪽 위(10시)로 민 사본 2장(mid → hi). 경계는 하드 엣지
function cloud(id, cs, yb, k = 1) {
  const base = puff(cs, yb);
  const mid = puff(cs.map((c) => ({ x: c.x - 7 * k, y: c.y - 9 * k, r: c.r * 0.95 })), yb - 15 * k);
  const hi = puff(cs.map((c) => ({ x: c.x - 15 * k, y: c.y - 19 * k, r: c.r * 0.87 })), yb - 38 * k);
  return `<clipPath id="${id}"><path d="${base}"/></clipPath><path d="${base}" fill="${C.cloudLo}"/><g clip-path="url(#${id})"><path d="${mid}" fill="${C.cloudMid}"/><path d="${hi}" fill="${C.cloudHi}"/><rect x="-2000" y="${yb - 5}" width="6000" height="5" fill="${C.cloudWarm}"/></g>`;
}
const circ = (list) => list.map(([x, y, r]) => ({ x, y, r }));
// u 글리프를 픽셀(LED 셀)로: rows = 세로 셀 수. 반환 = 채워진 셀 [q, r] 목록
// 미리 계산한 상수(lg-u 경로를 셀 중심에서 isPointInPath 샘플링한 결과, 행마다 비트열 36진수. 비트 q = 열 q) — 마운트 비용 0
const PIX = { 20: '16:npc.ohs.1ds0.1ds0.oi6.b3z.1r.nr3.ojj.1dtr.1dtr.1dtr.1dtr.1e7z.pa7.pa6.cn2.cn0.6bc.1k0', 21: '17:m4g.1czk.2scg.2scg.1czw.m66.1r.m67.1d1b.1dtr.1dtr.1dtr.1dtr.1dtr.1dvj.1ekf.1eke.pa6.cn0.6bc.1k0', 25: '20:59mo.b280.mark.mdxc.mark.b28s.59q6.3j.3j.5g1r.b5hb.b5hb.me0v.me0v.me0v.me0v.b5kv.b75r.b8jj.b8ji.5m9q.2t4s.1ek8.p9s.680' };
function pixelU(rows) {
  const [cols, enc] = PIX[rows].split(':'), cells = [], rs = enc.split('.');
  rs.forEach((v, r) => { const n = parseInt(v, 36); for (let q = 0; q < +cols; q++) if ((n >> q) & 1) cells.push([q, r]); });
  return { cells, cols: +cols, rows: rs.length };
}
// 셀 목록 → 가로 런 합친 path(셀 크기 s, 원점 ox,oy)
function cellPath(cells, s, ox, oy) {
  const rows = new Map();
  cells.forEach(([q, r]) => { if (!rows.has(r)) rows.set(r, []); rows.get(r).push(q); });
  let d = '';
  rows.forEach((qs, r) => {
    qs.sort((a, b) => a - b);
    for (let i = 0; i < qs.length;) {
      let j = i; while (j + 1 < qs.length && qs[j + 1] === qs[j] + 1) j++;
      d += `M${f1(ox + qs[i] * s)},${f1(oy + r * s)}h${f1((j - i + 1) * s)}v${f1(s)}h${f1(-(j - i + 1) * s)}Z`;
      i = j + 1;
    }
  });
  return d;
}

// ---------- 무대 ----------
function el(tag, cls, css) { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; return e; }
// 세로 화면(PORT)이 컷 viewBox보다 넓으면(세로 태블릿 768×1024 등) 높이를 지키고 좌우로 viewBox를 넓힌다 → 주인공이 잘리지 않는다
let PORT = false, THIN = false;   // PORT = 세로(W/H<1) 구도, THIN = 폭 <768(선 굵기 2/1.5)
function makeCut(root, n, vb0, W, H) {
  let [vx, vy, vw, vh] = vb0;
  if (PORT && W / H > vw / vh) { const nw = Math.round(vh * W / H); vx -= Math.round((nw - vw) / 2); vw = nw; }
  const vb = [vx, vy, vw, vh];
  const k = Math.max(W / vw, H / vh);
  const cut = el('div', `ci-cut ci-cut--${n}`);
  const st = el('div', 'ci-st', `width:${vw}px;height:${vh}px;left:${f1((W - vw * k) / 2)}px;top:${f1((H - vh * k) / 2)}px;transform:scale(${k.toFixed(5)})`);
  cut.append(st);
  root.append(cut);
  return {
    cut, st, vb, k,
    // viewBox 좌표 그대로 그리는 SVG 레이어(무대 전체 크기)
    svg(inner, cls = '', parent = st) {
      parent.insertAdjacentHTML('beforeend', `<svg class="ci-l ${cls}" viewBox="${vb.join(' ')}" width="${vw}" height="${vh}" focusable="false">${inner}</svg>`);
      return parent.lastElementChild;
    },
    // viewBox 좌표의 HTML 박스(합성 애니메이션용). x,y = 좌상단
    box(cls, x, y, w, h, html = '', parent = st) {
      const b = el('div', `ci-box ${cls}`, `left:${f1(x - vx)}px;top:${f1(y - vy)}px;width:${f1(w)}px;height:${f1(h)}px`);
      b.innerHTML = html;
      parent.append(b);
      return b;
    },
    // 무대 로컬 좌표(박스 transform용)
    lx: (x) => x - vx, ly: (y) => y - vy,
  };
}

// 잉크 외곽선: 같은 도형을 잉크로 굵게 먼저 깔고(바깥 반만 남음) 그 위에 면을 칠한다 → 안쪽 선 없이 실루엣만 선화
const ol = (d, w) => `<path d="${d}" fill="${LINE}" stroke="${LINE}" stroke-width="${f1(w * 2 * 10) / 10}" stroke-linejoin="round"/>`;
const olUse = (id, w) => `<use href="#${id}" fill="${LINE}" stroke="${LINE}" stroke-width="${f1(w * 2 * 10) / 10}" stroke-linejoin="round"/>`;
// ✦: 불투명 단색 + 잉크 외곽(sw = viewBox 단위 선 굵기, 0이면 선 없음)
function spark(x, y, arm, fill, sw = 0, extra = '') {
  const s = arm / 15;
  const st = sw ? ` stroke="${LINE}" stroke-width="${f1(sw * 2 / s * 10) / 10}" stroke-linejoin="round" paint-order="stroke"` : '';
  return `<path d="${SPARK}" fill="${fill}"${st} transform="translate(${f1(x)},${f1(y)}) scale(${f1(s * 100) / 100})" ${extra}/>`;
}
// 화면 px 선 굵기 → 이 컷의 viewBox 단위
const lines = (m, k) => ({ F: (m ? 1.4 : 2.1) / k, M: (m ? 1 : 1.4) / k });   // v6: v3 대비 −30%

// u 한 장(svg). part: 'all' | 'body' | 'dot'
// face: 'ex' 신남 | 'st' >< | 'hp' ^^ (defs #ci-fex/#ci-fst/#ci-fhp, B와 같은 얼굴 + A 전용 신남)
function uSvg(part = 'all', face = '') {
  const f = face && part !== 'sil' ? `<use href="#ci-f${face}"/>` : '';
  const inner = part === 'sil' ? `<use href="#ci-ubp" fill="${face}"/><circle cx="118" cy="78.78" r="24.38" fill="${face}"/>` : part === 'body' ? `<use href="#ci-ubody"/>${f}` : part === 'dot' ? '<use href="#ci-udot"/>' : `<use href="#ci-ubody"/><use href="#ci-udot"/>${f}`;
  return `<svg viewBox="${U_VB.join(' ')}" width="100%" height="100%" focusable="false" style="display:block;overflow:visible">${inner}</svg>`;
}

// ---------- 공용 defs: 젤리 u v2(designer P0, B와 같은 구조) ----------
// 그늘 #C24E94(오른쪽·아래 크레센트 5~7u) → 림 라이트 #FFD9CC(왼쪽·위 2~3u) → 면(브랜드 4스톱). 하이라이트 #FFF7F2. 점은 같은 3층을 circle로
function defsMarkup() {
  const DOT = 'cx="118" cy="78.78" r="24.38"';
  const ck = (op, rx) => `<ellipse cx="51" cy="196" rx="${rx}" ry="4.5" fill="#FF4F86" opacity="${op}"/><ellipse cx="101" cy="196" rx="${rx}" ry="4.5" fill="#FF4F86" opacity="${op}"/>`;
  const FG = (id, inner) => `<g id="${id}" transform="translate(0 5)" fill="${INK}" stroke="${INK}" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`;
  return `<svg class="ci-defs" width="0" height="0" focusable="false" aria-hidden="true"><defs>
  <linearGradient id="ci-sky" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="760"><stop offset="0" stop-color="#CCD4F6"/><stop offset=".24" stop-color="#DDE0F7"/><stop offset=".52" stop-color="#F2EEF8"/><stop offset=".8" stop-color="#FFF3E8"/><stop offset="1" stop-color="#FFF4E8"/></linearGradient>
  <radialGradient id="ci-orb" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#B8BCF4" stop-opacity=".85"/><stop offset=".5" stop-color="#B8BCF4" stop-opacity=".32"/><stop offset="1" stop-color="#B8BCF4" stop-opacity="0"/></radialGradient>
  <linearGradient id="ci-uf" gradientUnits="userSpaceOnUse" x1="24.4" y1="54.4" x2="129.3" y2="220.1"><stop offset="0" stop-color="#FF9B63"/><stop offset=".38" stop-color="#FF6F8E"/><stop offset=".72" stop-color="#E96AB4"/><stop offset="1" stop-color="#B99BF2"/></linearGradient>
  <path id="ci-ubp" d="${U_BODY}"/>
  <clipPath id="ci-ubc"><use href="#ci-ubp"/></clipPath>
  <clipPath id="ci-ubc2"><use href="#ci-ubp" transform="translate(-2,-3)"/></clipPath>
  <clipPath id="ci-udc"><circle ${DOT}/></clipPath>
  <clipPath id="ci-udc2"><circle ${DOT} transform="translate(-2,-3)"/></clipPath>
  ${FG('ci-fex', `${ck(0.7, 8)}<circle cx="60" cy="184" r="6.5" stroke="none"/><circle cx="92" cy="184" r="6.5" stroke="none"/><circle cx="62" cy="181.8" r="2.2" fill="#fff" stroke="none"/><circle cx="94" cy="181.8" r="2.2" fill="#fff" stroke="none"/><circle cx="58.3" cy="186.4" r="1" fill="#fff" stroke="none"/><circle cx="90.3" cy="186.4" r="1" fill="#fff" stroke="none"/><path d="M67 192Q76 205 85 192Z" stroke-width="1"/><ellipse cx="76" cy="197.6" rx="4" ry="2.2" fill="#FF6F8E" stroke="none"/>`)}
  ${FG('ci-fst', `${ck(0.85, 9)}<path d="M54 179L63 184L54 189M98 179L89 184L98 189" fill="none" stroke-width="3.2"/><ellipse cx="76" cy="197" rx="5" ry="3" stroke="none"/>`)}
  ${FG('ci-fhp', `${ck(0.7, 8)}<path d="M54 186Q60 178 66 186M86 186Q92 178 98 186" fill="none" stroke-width="3.2"/><path d="M67 193Q76 204 85 193Z" stroke-width="1"/><ellipse cx="76" cy="199" rx="4" ry="2.5" fill="#FF6F8E" stroke="none"/>`)}
  <g id="ci-ubody"><g clip-path="url(#ci-ubc)"><rect x="8" y="80" width="140" height="150" fill="#C24E94"/><g clip-path="url(#ci-ubc2)"><rect x="0" y="70" width="150" height="160" fill="#FFD9CC"/><use href="#ci-ubp" fill="url(#ci-uf)" transform="translate(1,1.5)"/></g></g>
    <rect x="24" y="120" width="9" height="30" rx="4.5" fill="#FFF7F2" style="opacity:var(--ci-shine, 1)" transform="rotate(-8 28.5 135)"/><ellipse cx="117" cy="121" rx="7.5" ry="4.5" fill="#FFF7F2" style="opacity:var(--ci-shine, 1)"/></g>
  <g id="ci-udot"><g clip-path="url(#ci-udc)"><rect x="90" y="50" width="60" height="60" fill="#C24E94"/><g clip-path="url(#ci-udc2)"><rect x="80" y="40" width="70" height="70" fill="#FFD9CC"/><circle ${DOT} fill="url(#ci-uf)" transform="translate(1,1.5)"/></g></g>
    <ellipse cx="110" cy="69" rx="7" ry="4.2" fill="#FFF7F2" style="opacity:var(--ci-shine, 1)"/><circle cx="121" cy="67" r="2" fill="#FFF7F2" style="opacity:var(--ci-shine, 1)"/></g>
</defs></svg>`;
}

// ---------- 빌딩: 동마다 창 유형 1개(apt 발코니 띠 / off 커튼월 / shop 간판 띠) ----------
function building({ x, w, top, type, col, crown, no }, bottom, lw, R) {
  const [fc, sc] = BC[col];
  const warm = col === 'cream' || col === 'blush';   // 따뜻한 벽엔 흰 창이 묻힌다 → 하늘색 창 + 진한 발코니 띠
  const sw = Math.max(10, Math.round(w * 0.22)), fw = w - sw, xr = x + fw;
  let sil = `M${x},${bottom}V${top}H${x + w}V${bottom}Z`, cf = '', cs = '';
  if (crown) {
    const [dx, cw, ch] = crown, csw = Math.round(cw * 0.3);
    sil += `M${x + dx},${top + 2}V${top - ch}H${x + dx + cw}V${top + 2}Z`;
    cf = `M${x + dx},${top}V${top - ch}H${x + dx + cw - csw}V${top}Z`;
    cs = `M${x + dx + cw - csw},${top}V${top - ch}H${x + dx + cw}V${top}Z`;
  }
  let o = ol(sil, lw) + `<path d="M${x},${bottom}V${top}H${xr}V${bottom}Z${cf}" fill="${fc}"/><path d="M${xr},${bottom}V${top}H${x + w}V${bottom}Z${cs}" fill="${sc}"/>`;
  // 지붕 캡 4px(크라운 있으면 크라운 위에도)
  o += `<path d="M${x},${top}H${x + w}V${top + 4}H${x}Z${crown ? `M${x + crown[0]},${top - crown[2]}H${x + crown[0] + crown[1]}V${top - crown[2] + 4}H${x + crown[0]}Z` : ''}" fill="#FFFBF4"/>`;
  const end = Math.min(bottom, top + 340);
  if (type === 'apt') {
    let wb = '', bb = '', lt = '';
    for (let y = top + 10; y < end; y += 22) {
      wb += `M${x + 6},${y}h${fw - 12}v8h${-(fw - 12)}Z`;
      bb += `M${x + 6},${y + 10}h${fw - 12}v4h${-(fw - 12)}Z`;
      if (R() < 0.12) lt += `M${f1(x + 8 + R() * (fw - 34))},${y}h18v8h-18Z`;
    }
    o += `<path d="${wb}" fill="${warm ? C.winB : C.winW}"/><path d="${bb}" fill="${warm ? '#AEBBDD' : C.winB}"/>${lt ? `<path d="${lt}" fill="${C.lit}"/>` : ''}`;
    if (no) o += `<text x="${f1(xr + sw / 2)}" y="${top + 40}" text-anchor="middle" font-family="Pretendard Variable, Pretendard, system-ui, sans-serif" font-weight="800" font-size="${sw > 50 ? 28 : 16}" fill="#B4AED4">${no}</text>`;
  } else if (type === 'off') {
    let st = '';
    // 스트라이프(피치 16·폭 6)를 면 가운데 정렬
    const n = Math.floor((fw - 14) / 16) + 1, sx0 = x + (fw - ((n - 1) * 16 + 6)) / 2;
    for (let i = 0; i < n; i++) st += `M${f1(sx0 + i * 16)},${top + 8}h6V${end}h-6Z`;
    // opacity 섞기 대신 벽색별 불투명 단색(스트라이프 / 사선 반사)
    const [stc, rfc] = OFF_TINT[col];
    o += `<path d="${st}" fill="${stc}"/><path d="M${x + 4},${top + 70}L${xr - 4},${top + 22}V${top + 56}L${x + 4},${top + 104}Z" fill="${rfc}"/>`;
  } else {
    let sg = '', bars = '', wn = '';
    const sgs = SIGNS.map(() => '');
    for (let y = top + 12, i = 0; y < end; y += 40, i++) {
      const d = `M${x + 5},${y}h${fw - 10}v14h${-(fw - 10)}Z`;
      sgs[i % 4] += d; sg += d;
      bars += `M${x + 12},${y + 5.5}h${Math.round((fw - 30) * 0.4)}v3h${-Math.round((fw - 30) * 0.4)}Z M${x + 18 + Math.round((fw - 30) * 0.45)},${y + 5.5}h${Math.round((fw - 30) * 0.3)}v3h${-Math.round((fw - 30) * 0.3)}Z`;
      wn += `M${x + 9},${y + 20}h12v12h-12ZM${xr - 21},${y + 20}h12v12h-12Z`;
    }
    o += `<path d="${sg}" fill="none" stroke="${LINE}" stroke-width="${f1(lw * 0.8 * 10) / 10}"/>` + sgs.map((d, i) => (d ? `<path d="${d}" fill="${SIGNS[i]}"/>` : '')).join('') + `<path d="${bars}" fill="${LINE2}"/><path d="${wn}" fill="${warm ? C.winB : C.winW}"/>`;
  }
  return o;
}

// =====================================================================
// 01 도시 위
// =====================================================================
function art01(m, L) {
  const R = rng(7);
  // 원경 스카이라인(선 없음 = 공기원근) + 롯데타워 바늘
  let far = 'M-240,760V600';
  for (let x = -240; x < 1700;) { const w = 36 + Math.round(R() * 60), top = 610 - 26 - Math.round(R() * 62); far += `V${top}H${x + w}`; x += w; }
  far += 'V760Z M1318,612C1322,540 1330,488 1339,430L1341,420L1343,430C1352,488 1360,540 1364,612Z';
  // 남산: 능선을 나무 둥치(원)로, 꼭대기 x352. 외곽선 2px(중경)
  const hill = [];
  for (let i = 0, x = 60; x <= 650; i++, x += 25) { const r = [27, 21, 31, 23, 29, 25][i % 6]; const top = 486 + 170 * ((x - 352) / 292) ** 2; hill.push({ x, y: top + r, r }); }
  const hillBase = puff(hill, 720);
  const hillLit = puff(hill.map((c) => ({ x: c.x - 6, y: c.y - 6, r: c.r * 0.9 })), 714);
  // N서울타워(가운데 x352). 그늘 = 오른쪽 40%만 잘라 덮기(광원 10시). 전망대 띠 = 브랜드 핑크
  const tower = `<g id="ci-tw"><path d="M343,488L346.6,350H357.4L361,488Z"/><path d="M338,490L344,472H360L366,490Z"/><rect x="337" y="343" width="30" height="9" rx="3"/>
    <rect x="326" y="314" width="52" height="31" rx="9"/><rect x="331" y="305" width="42" height="12" rx="5"/><rect x="342" y="284" width="20" height="23" rx="3"/>
    <rect x="347.6" y="240" width="8.8" height="46" rx="1.5"/><rect x="350.4" y="198" width="3.2" height="44"/></g>`;
  const towerG = `<defs>${tower}</defs>${olUse('ci-tw', L.M)}<use href="#ci-tw" fill="${C.tw}"/><clipPath id="ci-twc"><rect x="356" y="180" width="40" height="330"/></clipPath>
    <use href="#ci-tw" fill="${C.twSh}" clip-path="url(#ci-twc)"/>
    <rect x="326" y="323" width="52" height="7" fill="${C.twBand}"/><rect x="356" y="323" width="22" height="7" fill="${C.twBandSh}"/>
    <rect x="347.6" y="247" width="8.8" height="6" fill="${C.twRed}"/><rect x="347.6" y="260" width="8.8" height="6" fill="${C.twRed}"/><rect x="347.6" y="273" width="8.8" height="6" fill="${C.twRed}"/><rect x="350.4" y="198" width="3.2" height="16" fill="${C.twRed}"/><circle cx="352" cy="198" r="2.6" fill="${C.twRed}"/>`;
  const namsan = `${towerG}${ol(hillBase, L.M)}<path d="${hillBase}" fill="${C.sanSh}"/><clipPath id="ci-hc"><path d="${hillBase}"/></clipPath>
    <g clip-path="url(#ci-hc)"><path d="${hillLit}" fill="${C.san}"/><path d="M402,470C426,548 472,628 540,730H760V380Z" fill="${C.sanSh}"/></g>`;
  // 중경 9동: 낮-높-낮-중간 리듬, 폭 60–180, 색 4종 순환(라벤더는 1동)
  const mids = [
    { x: -40, w: 120, top: 640, type: 'shop', col: 'cream' }, { x: 92, w: 66, top: 596, type: 'off', col: 'sky', crown: [14, 30, 18] },
    { x: 170, w: 150, top: 656, type: 'apt', col: 'blush' }, { x: 330, w: 96, top: 632, type: 'shop', col: 'cream' },
    { x: 440, w: 176, top: 604, type: 'apt', col: 'sky' }, { x: 628, w: 82, top: 520, type: 'off', col: 'lav', crown: [16, 40, 26] },
    { x: 722, w: 160, top: 576, type: 'apt', col: 'cream' }, { x: 1252, w: 100, top: 530, type: 'off', col: 'sky', crown: [22, 44, 20] },
    { x: 1362, w: 160, top: 592, type: 'apt', col: 'blush' },
  ];
  const midG = `<path d="M-240,1100V660H1700V1100Z" fill="${C.ground}"/>${mids.map((b) => building(b, 1100, L.M, R)).join('')}
    <path d="M664,494V470M760,576V538M1296,510V486" stroke="${LINE}" stroke-width="${f1(L.M * 10) / 10}"/>`;
  // 근경 아파트 + 옥상 스틸 전광판(주인공): 모서리 rx4·베젤 8·H빔 다리 2개 + X브레이스, 하단 크림 명판
  const bbB = building({ x: 920, w: 320, top: 560, type: 'apt', col: 'mint', no: '101' }, 1100, L.F, R);
  const bb = `${bbB}
    <g stroke="${LINE}" stroke-width="${f1(L.M * 10) / 10}" fill="none"><path d="M998,500L1162,552M998,552L1162,500M998,526H1162"/></g>
    ${ol('M984,560V492H998V560ZM1162,560V492H1176V560Z', L.M)}<path d="M984,560V492H998V560ZM1162,560V492H1176V560Z" fill="${C.steel}"/><path d="M979,496H1003V500H979ZM979,552H1003V556H979ZM1157,496H1181V500H1157ZM1157,552H1181V556H1157Z" fill="${C.steelHi}"/>
    <rect x="906" y="276" width="360" height="220" rx="4" fill="${C.lip}"/>${ol('M904,270H1256Q1260,270 1260,274V486Q1260,490 1256,490H904Q900,490 900,486V274Q900,270 904,270Z', L.F)}
    <rect x="900" y="270" width="360" height="220" rx="4" fill="${C.steel}"/><rect x="904" y="272.5" width="352" height="2" fill="${C.steelHi}"/>
    <rect x="908" y="278" width="344" height="204" rx="2" fill="${C.off}"/>
    <clipPath id="ci-scr1"><rect x="908" y="278" width="344" height="204" rx="2"/></clipPath>
    <g clip-path="url(#ci-scr1)"><path d="M908,278H1252V282H912V482H908Z" fill="${C.scrTop}"/><path d="M1004,278H1062L968,482H910Z" fill="${C.glare}"/><path d="M1082,278H1100L1006,482H988Z" fill="${C.glare}"/><path d="M1252,384V482H1096L1146,384Z" fill="${C.offSh}"/></g>
    <rect x="1060" y="484" width="40" height="10" rx="1.5" fill="${CREAM}" stroke="${LINE}" stroke-width="${f1(L.M * 0.75 * 10) / 10}"/><circle cx="1248" cy="486" r="2.4" fill="${C.twRed}"/>`;
  // 최전경 옥상(y 800–840, 면적 ≤ 11%): 파란 물탱크·옥탑방(초록 문)·빨강/흰 안테나·위성접시
  const F = L.F;
  const tank = (x, y, w, h) => `${ol(`M${x},${y + h}V${y + 6}Q${x},${y} ${x + 6},${y}H${x + w - 6}Q${x + w},${y} ${x + w},${y + 6}V${y + h}Z`, F)}<path d="M${x},${y + h}V${y + 6}Q${x},${y} ${x + 6},${y}H${x + w - 6}Q${x + w},${y} ${x + w},${y + 6}V${y + h}Z" fill="${C.tank}"/><path d="M${x + w * 0.66},${y + h}V${y}H${x + w - 6}Q${x + w},${y} ${x + w},${y + 6}V${y + h}Z" fill="${C.tankSh}"/><path d="M${x + 4},${y + h * 0.35}H${x + w - 4}M${x + 4},${y + h * 0.7}H${x + w - 4}" stroke="${LINE}" stroke-width="${f1(F * 0.5 * 10) / 10}"/>`;
  const nearL = `${ol('M-240,1100V820H120V804H300V826H430V1100Z', F)}<path d="M-240,1100V820H120V804H300V826H430V1100Z" fill="${C.front}"/><path d="M-240,820H120V826H-240ZM120,804H300V810H120ZM300,826H430V832H300Z" fill="${C.frontRim}"/>
    ${ol('M16,766H118V774H112V820H22V774H16Z', F)}<path d="M22,774H112V820H22Z" fill="${CREAM}"/><path d="M88,774H112V820H88Z" fill="${C.lip}"/><path d="M16,766H118V774H16Z" fill="${C.lip}"/><path d="M34,786H52V820H34Z" fill="${C.door}" stroke="${LINE}" stroke-width="${f1(F * 0.6 * 10) / 10}"/><path d="M62,784H82V798H62Z" fill="${C.winB}" stroke="${LINE}" stroke-width="${f1(F * 0.6 * 10) / 10}"/>
    <path d="M163,804V794M199,804V794" stroke="${LINE}" stroke-width="${f1(F * 10) / 10}"/>${tank(150, 744, 62, 50)}
    ${ol('M368,826V700H373V826Z', F * 0.7)}<path d="M368,826V700H373V826Z" fill="#FFFFFF"/><path d="M368,700H373V716H368ZM368,736H373V752H368ZM368,772H373V788H368Z" fill="${C.twRed}"/><path d="M356,720H385M360,748H381" stroke="${LINE}" stroke-width="${f1(F * 0.8 * 10) / 10}"/>`;
  const nearR = `${ol('M1252,1100V836H1320V816H1700V1100Z', F)}<path d="M1252,1100V836H1320V816H1700V1100Z" fill="${C.front}"/><path d="M1252,836H1320V842H1252ZM1320,816H1700V822H1320Z" fill="${C.frontRim}"/>
    <path d="M1300,836V802" stroke="${LINE}" stroke-width="${f1(F * 10) / 10}"/>${ol('M1278,812A26,18 -25 0 1 1326,790Z', F * 0.8)}<path d="M1278,812A26,18 -25 0 1 1326,790Z" fill="${C.cloudMid}"/>${tank(1392, 772, 50, 44)}`;
  const big = circ([[604, 292, 62], [700, 236, 86], [820, 214, 96], [938, 270, 66]]);
  const small = circ([[1210, 168, 60], [1290, 136, 70], [1372, 168, 60]]);
  const front = circ([[87, 122, 39], [133, 105, 50], [191, 125, 37]]);
  const mob = circ([[712, -48, 39], [760, -65, 43], [817, -50, 36]]);
  const mt = m ? { namsan: 'translate(470,0)', near: 'translate(760,40)' } : {};
  const orb = m ? [1000, 120, 460] : [430, 250, 420];   // 라벤더 오브(히어로 .c-hero__orb 톤, 정적)
  return `<g data-slot="sky"><rect x="-400" y="-500" width="2400" height="1800" fill="url(#ci-sky)"/><circle cx="${orb[0]}" cy="${orb[1]}" r="${orb[2]}" fill="url(#ci-orb)"/></g>
  <g data-slot="cloud-back">${m ? cloud('ci-c1', mob, -25, 0.82) + cloud('ci-c5', circ([[1130, -60, 44], [1190, -84, 52], [1250, -62, 44]]), -36, 0.6) : cloud('ci-c1', big, 330)}${cloud('ci-c2', small, 200, 0.8)}</g>
  <g data-slot="far"><path d="${far}" fill="${C.far}"/></g>
  <g data-slot="namsan"><g transform="${mt.namsan || ''}">${namsan}</g></g>
  <g data-slot="mid">${midG}</g>
  <g data-slot="bb">${bb}</g>
  <g data-slot="near"><g transform="${mt.near || ''}">${nearL}${m ? '' : nearR}</g></g>
  <g data-slot="cloud-front">${m ? '' : cloud('ci-c3', front, 147, 0.72)}</g>`;
}

function cut01(shell, S) {
  const m = PORT;
  const L = lines(THIN, S.k);
  const cam = el('div', 'ci-cam');
  S.st.append(cam);
  const svg = S.svg(art01(m, L), '', cam);
  const dur = T.c2, steps = 'steps(8, end)';   // 0.65s ≈ 12fps(on twos)
  const drift = { sky: 0, 'cloud-back': -6, far: -10, namsan: -12, mid: -18, bb: -26, near: -40, 'cloud-front': -24 };
  svg.querySelectorAll('[data-slot]').forEach((g) => {
    const dy = drift[g.dataset.slot] || 0;
    if (dy) shell.animate(g, [{ transform: 'translate(0px, 0px)' }, { transform: `translate(0px, ${dy}px)` }], { at: 0, dur, easing: steps });
  });
  cam.style.transformOrigin = `${f1(S.lx(m ? 1020 : 900))}px ${f1(S.ly(m ? 420 : 400))}px`;
  shell.animate(cam, [{ transform: 'scale(1.045)' }, { transform: 'scale(1)' }], { at: 0, dur, easing: steps });
  // 하늘의 젤리 u(58px로 시작) — 매끈한 풀프레임. 전광판 쪽으로 기울며 다가간다
  const h = 76, w = h * UA;
  const p0 = m ? [842, 110] : [672, 142], p1 = m ? [918, 196] : [800, 214];
  const rig = S.box('ci-urig', S.vb[0], S.vb[1], 0, 0);
  // 꼬리(v6): 짧고 연한 리본 하나(브랜드 그라데이션, 진행 방향 반대로 가늘어짐, 선·줄무늬 없음). 빨리 옅어진다
  const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) * 180 / Math.PI;
  const rb = el('div', 'ci-rib', `left:0;top:0;transform:rotate(${f1(ang)}deg)`);
  rb.innerHTML = `<svg viewBox="-120 -16 124 32" width="124" height="32" style="position:absolute;left:-120px;top:-16px;display:block;overflow:visible"><defs><linearGradient id="ci-rbg" x1="0" x2="1"><stop offset="0" stop-color="#B99BF2" stop-opacity="0"/><stop offset=".55" stop-color="#FF9EB5" stop-opacity=".5"/><stop offset="1" stop-color="#F4CDD7" stop-opacity=".9"/></linearGradient></defs><path d="M-118,0C-80,-3 -40,-13 -6,-14Q4,-14 4,0Q4,14 -6,14C-40,13 -80,3 -118,0Z" fill="url(#ci-rbg)"/></svg>`;
  rig.append(rb);
  const u = el('div', 'ci-u', `width:${f1(w)}px;height:${h}px;left:${f1(-w / 2)}px;top:${-h / 2}px`);
  u.innerHTML = uSvg('all', 'ex');
  rig.append(u);
  const tw = el('div', 'ci-tw', 'left:-4px;top:-74px'); tw.innerHTML = `<svg viewBox="-18 -18 36 36" width="28" height="28" style="display:block;overflow:visible">${spark(0, 0, 15, '#fff', 1.6)}</svg>`;
  rig.append(tw);
  shell.animate(rig, [
    { transform: `translate(${S.lx(p0[0])}px, ${S.ly(p0[1])}px)` },
    { transform: `translate(${S.lx(p1[0])}px, ${S.ly(p1[1])}px)` },
  ], { at: 0, dur, easing: 'cubic-bezier(.45,0,.9,.6)' });
  shell.animate(u, [{ transform: 'rotate(-14deg) scale(.76)' }, { transform: 'rotate(10deg) scale(1)' }], { at: 0, dur, easing: 'cubic-bezier(.45,0,.9,.6)' });
  rb.firstElementChild.style.transformOrigin = '120px 16px';
  shell.animate(rb, [{ opacity: 0 }, { opacity: 0.35, offset: 0.25 }, { opacity: 0.3, offset: 0.7 }, { opacity: 0 }], { at: 0, dur, easing: 'ease-out' });
  shell.animate(rb.firstElementChild, [{ transform: 'scaleX(.4)' }, { transform: 'scaleX(1)', offset: 0.4 }, { transform: 'scaleX(.7)' }], { at: 0, dur, easing: 'ease-out' });
  shell.animate(tw, [{ transform: 'scale(0) rotate(0deg)' }, { transform: 'scale(1) rotate(45deg)', offset: 0.35 }, { transform: 'scale(0) rotate(90deg)' }], { at: 0.05, dur: 0.45, easing: 'ease-out' });
}

// =====================================================================
// 02 추적: 도시·난간 패럴랙스 + 큰 u(늘어남·늦게 오는 점·슬랫 스미어)
// =====================================================================
function cut02(shell, S) {
  const m = PORT;
  const [vx, vy, vw, vh] = S.vb;
  const cx = vx + vw / 2, cy = vy + vh / 2;
  const ang = m ? -38 : 0;                  // 진행 방향(도). 390은 왼쪽 아래 → 오른쪽 위 대각선
  // 집중선 대신 멀리 있는 층과 앞 난간이 서로 다른 속도로 지나간다.
  S.cut.style.background = 'linear-gradient(180deg, #CCD4F6, #DDE0F7 56%, #F2EEF8)';
  const [x0, y0] = [vx - vw*.20, vy + vh], mS = m ? .75 : 1;
  const tile = m ? 520 : 1440;
  const R = rng(21);
  let skyTown = '';
  for (let bx = x0 - tile; bx < x0 + 3 * tile;) {
    const bw = (44 + Math.floor(R()*75)) * mS;
    const y = y0 - vh * (.14 + R()*.09);
    const color = R() > .36 ? '#D2D8F0' : '#DDE1F5';
    skyTown += `<path d="M${f1(bx)},${f1(y0+22)}V${f1(y)}h${f1(bw)}V${f1(y0+22)}Z" fill="${color}"/>`;
    for (let i=1; i<=3; i++) for (let j=1;j<=2;j++) {
      skyTown += `<rect x="${f1(bx+bw*j/3-4*mS)}" y="${f1(y+i*12*mS)}" width="${8*mS}" height="${4*mS}" fill="#E8E7F8"/>`;
    }
    bx += bw + (7 + R()*16) * mS;
  }
  const farSvg = S.svg(skyTown, 'ci-rooftop-distance');
  shell.animate(farSvg, [{ transform: 'translateX(0)' }, { transform: `translateX(${-tile*.32}px)` }],
    { at: T.c2, dur: T.c3 - T.c2, easing: 'cubic-bezier(.35,.2,.75,.8)' });
  const yRail = y0 - vh * .108;
  let rail = `<path d="M${x0-tile},${y0+30}H${x0+3*tile}V${yRail+18}H${x0-tile}Z" fill="#B5B0D6"/>`;
  rail += `<path d="M${x0-tile},${yRail}H${x0+3*tile}v${8*mS}H${x0-tile}Z" fill="#D5D2E9"/>`;
  for(let bx=x0-tile;bx<x0+3*tile;bx+=m?49:96) {
    rail+=`<path d="M${f1(bx)},${yRail+8*mS}h${7*mS}v${14*mS}h-${7*mS}Z" fill="#9E98C8"/>`;
  }
  const nearSvg = S.svg(rail, 'ci-rooftop-near');
  shell.animate(nearSvg, [{ transform: 'translateX(0)' }, { transform: `translateX(${-tile*.84}px)` }],
    { at: T.c2, dur: T.c3 - T.c2, easing: 'cubic-bezier(.35,.2,.75,.8)' });

  // u 경로(무대 좌표): 0 → .78(순항) → 1(카메라 쪽으로 커짐)
  const h = m ? 300 : 430, w = h * UA;
  const P = m ? [[40, 800], [170, 590], [262, 430], [312, 300]] : [[200, 480], [470, 440], [720, 446], [880, 396]];   // 컷 내내 전진(정지 컷처럼 읽히지 않게)
  const Sc = [1, 1, 1.02, 1.42];
  const lean = m ? 26 : 12, dir = ang;
  const stretch = (sx, sy) => `rotate(${dir}deg) scale(${sx}, ${sy}) rotate(${-dir}deg)`;
  const rad = dir * Math.PI / 180, ux = Math.cos(rad), uy = Math.sin(rad);
  const kf = (lag = 0, back = 0) => P.map(([x, y], i) => ({
    transform: `translate(${f1(S.lx(x) - ux * (lag[i] ?? lag) - ux * back)}px, ${f1(S.ly(y) - uy * (lag[i] ?? lag) - uy * back + (lag[i] ? Math.abs(lag[i]) * 0.18 : 0))}px) scale(${Sc[i]}) ${stretch(i === 0 ? 1.06 : i === 3 ? 1.2 : 1.14, i === 0 ? 0.95 : i === 3 ? 0.86 : 0.9)} rotate(${lean}deg)`,
    offset: [0, 0.42, 0.78, 1][i],
    easing: ['cubic-bezier(.3,.6,.5,1)', 'ease-in-out', 'cubic-bezier(.6,0,.9,.5)', 'linear'][i],
  }));
  const mk = (cls, inner) => { const b = el('div', `ci-u ${cls}`, `width:${f1(w)}px;height:${h}px;left:${f1(-w / 2)}px;top:${-h / 2}px`); b.innerHTML = inner; S.st.append(b); return b; };
  const opt = { at: T.c2, dur: T.c3 - T.c2 };
  // 꼬리(v6): 연한 젤리 잔상 3장(단색 실루엣, 선·줄무늬 없음). 진행 반대쪽으로 짧게 늦고, 앞쪽일수록 진하다. 컷 끝에서 먼저 옅어진다
  [[m ? 66 : 96, '#F4CDD7', 0.15], [m ? 44 : 64, '#FFC4D6', 0.22], [m ? 22 : 32, '#FF9EB5', 0.32]].forEach(([bk, fill, op]) => {
    const gh = mk('ci-ghost', uSvg('sil', fill));
    shell.animate(gh, kf(0, bk), opt);
    shell.animate(gh.firstElementChild, [{ opacity: 0 }, { opacity: op, offset: 0.15 }, { opacity: op, offset: 0.7 }, { opacity: 0 }], opt);
  });
  const body = mk('', uSvg('body', 'ex'));
  const dot = mk('', uSvg('dot'));
  shell.animate(body, kf(0), opt);
  shell.animate(dot, kf([34, 22, 30, 64]), opt);   // 점은 진행 반대쪽으로 늦게(조금 아래로) 따라온다
}

// =====================================================================
// 03 닿음: 스틸 잉크 프레임 코너 클로즈업 + 임팩트 프레임 2장(잉크/크림 반전)
// =====================================================================
function cut03(shell, S) {
  const L = lines(THIN, S.k);
  const Cx = 1004, Cy = 452;                         // 접점(화면 안쪽 코너 근처) — 04 점등 원판의 시작점과 매치
  const frame = 'M860,1300V330Q860,300 890,300H1800V420H980V1300Z';
  const pose = `translate(${Cx - 112},${Cy - 112}) rotate(30) scale(7.2) translate(-118,-78.78)`;   // u 머리(점)가 C에 닿는 자세
  const sq = (a, b) => `translate(${Cx}px, ${Cy}px) rotate(45deg) scale(${a}, ${b}) rotate(-45deg) translate(${-Cx}px, ${-Cy}px)`;
  const rays = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + 0.2, r0 = 150 + (i % 3) * 40, r1 = 1400, wdt = 0.035 + (i % 2) * 0.025;
    const p = (r, da) => `${f1(Cx + Math.cos(a + da) * r)},${f1(Cy + Math.sin(a + da) * r)}`;
    return `M${p(r0, 0)}L${p(r1, -wdt)}L${p(r1, wdt)}Z`;
  }).join('');
  // 충격선: 잉크 4 + 흰 2 교차
  const seg = (i) => { const a = -2.5 + i * 0.5, r0 = 120, r1 = 196 + (i % 2) * 52; return `M${f1(Cx + Math.cos(a) * r0)},${f1(Cy + Math.sin(a) * r0)}L${f1(Cx + Math.cos(a) * r1)},${f1(Cy + Math.sin(a) * r1)}`; };
  const inkL = [0, 2, 3, 5].map(seg).join(''), whiteL = [1, 4].map(seg).join('');
  // 임팩트 프레임 u 실루엣: 두 장 모두 크림(전광판은 잉크) → 무엇이 무엇에 부딪혔는지 읽힌다. 외곽 st 색으로 배경과 분리
  const uSil = (a, b, st, w = 2) => `<g style="transform:${sq(a, b)}"><g transform="${pose}" fill="${CREAM}" stroke="${st}" stroke-width="${f1(L.F * w / 7.2 * 10) / 10}" paint-order="stroke"><use href="#ci-ubp"/><circle cx="118" cy="78.78" r="24.38"/></g></g>`;
  const art = `<rect x="-600" y="-600" width="3000" height="2600" fill="#CCD4F6"/>
    <g class="ci-f3">
      <rect x="980" y="420" width="900" height="900" fill="${C.off}"/>
      <clipPath id="ci-scr3"><rect x="980" y="420" width="900" height="900"/></clipPath>
      <g clip-path="url(#ci-scr3)"><path d="M980,420H1900V430H990V1300H980Z" fill="${C.scrTop}"/><path d="M1180,420H1300L1040,1100H920Z" fill="${C.glare}"/><path d="M1340,420H1380L1120,1100H1080Z" fill="${C.glare}"/></g>
      ${ol(frame, L.F)}<path d="${frame}" fill="${C.steel}"/>
      <path d="M980,420H1800V452H1012V1300H980Z" fill="${C.lip}"/>
      <path d="M866,1300V330Q866,306 890,306H1800" stroke="${C.steelHi}" stroke-width="6" fill="none"/>
      <g fill="${C.lip}"><circle cx="920" cy="520" r="6"/><circle cx="920" cy="680" r="6"/><circle cx="920" cy="840" r="6"/><circle cx="1080" cy="360" r="6"/><circle cx="1240" cy="360" r="6"/><circle cx="1400" cy="360" r="6"/></g>
      <path d="M860,600H980M1160,300V420" stroke="${LINE}" stroke-width="${f1(L.M * 10) / 10}"/>
    </g>
    <g class="ci-u3a"><g class="ci-u3"><g transform="${pose}"><use href="#ci-ubody"/><use href="#ci-udot"/><use href="#ci-fst"/></g></g></g>
    <g class="ci-hitl" stroke-linecap="round" fill="none"><path d="${inkL}" stroke="${LINE2}" stroke-width="${f1(L.F * 10) / 10}"/><path d="${whiteL}" stroke="#fff" stroke-width="${f1(L.F * 1.4 * 10) / 10}"/></g>
    <g class="ci-sp3">${spark(0, 0, 78, '#fff', L.M)}<circle r="11" fill="#F4CDD7"/></g>
    <g class="ci-sp3b">${spark(-70, -58, 26, '#fff', L.M)}${spark(58, -84, 16, '#fff', L.M)}</g>
    <g class="ci-imp ci-imp--a"><rect x="-600" y="-600" width="3000" height="2600" fill="#FF6F8E"/><path d="${rays}" fill="#E96AB4"/><path d="${frame}" fill="#7A6FA8" stroke="${CREAM}" stroke-width="${f1(L.F * 2 * 10) / 10}"/>${uSil(0.8, 1.16, '#E96AB4')}<g transform="translate(${Cx},${Cy})">${spark(0, 0, 120, CREAM)}</g></g>
    <g class="ci-imp ci-imp--b"><rect x="-600" y="-600" width="3000" height="2600" fill="${CREAM}"/><path d="${rays}" fill="#EEDDE4"/><path d="${frame}" fill="#B8BCF4"/>${uSil(0.84, 1.12, '#FF6F8E', 4)}<g transform="translate(${Cx},${Cy})">${spark(0, 0, 100, '#FF6F8E')}</g></g>`;
  const svg = S.svg(art);
  const $ = (s) => svg.querySelector(s);
  const u3 = $('.ci-u3'), ua = $('.ci-u3a');
  // 접근(2프레임) → 접촉 찌그러짐 유지(히트스톱 동안 임팩트 프레임이 덮는다) → 젤리 복원
  shell.animate(ua, [{ transform: 'translate(-90px, -70px)' }, { transform: 'translate(0px, 0px)' }], { at: T.c3, dur: T.hit - T.c3, easing: 'linear' });
  shell.animate(u3, [{ transform: sq(1, 1) }, { transform: sq(0.8, 1.16) }], { at: T.c3, dur: T.hit - T.c3, easing: 'linear' });
  shell.animate(u3, [{ transform: sq(0.8, 1.16) }, { transform: sq(1, 1) }], { at: T.hit + 0.08, dur: 0.4, easing: JELLY, fill: 'forwards' });
  // 임팩트 프레임: 0.04s씩 2장(잉크 바탕 → 크림 바탕)
  shell.animate($('.ci-imp--a'), [{ opacity: 1 }, { opacity: 1 }], { at: T.hit, dur: 0.04, fill: 'none' });
  shell.animate($('.ci-imp--b'), [{ opacity: 1 }, { opacity: 1 }], { at: T.hit + 0.04, dur: 0.04, fill: 'none' });
  // 프레임 흔들림(2프레임)
  shell.animate($('.ci-f3'), [{ transform: 'translate(4px, -3px)' }, { transform: 'translate(-3px, 2px)' }, { transform: 'translate(1px, -1px)' }, { transform: 'translate(0px, 0px)' }], { at: T.hit + 0.08, dur: 0.12, easing: 'steps(3, end)' });
  // ✦ 하나(불투명, 반투명 페이드 없이 크기로 사라짐) + 충격선(그 구간에만)
  const sp = $('.ci-sp3'), spb = $('.ci-sp3b'), hl = $('.ci-hitl');
  const at = (s, r = 0) => `translate(${Cx}px, ${Cy}px) scale(${s}) rotate(${r}deg)`;
  shell.animate(sp, [{ transform: at(0) }, { transform: at(1.15), offset: 0.3 }, { transform: at(1), offset: 0.6 }, { transform: at(0, 30) }], { at: T.hit + 0.08, dur: 0.27, easing: 'cubic-bezier(.2,.9,.3,1)' });
  shell.animate(spb, [{ transform: at(0) }, { transform: at(1), offset: 0.45 }, { transform: at(0) }], { at: T.hit + 0.1, dur: 0.24, easing: 'ease-out' });
  shell.animate(hl, [{ transform: `translate(${Cx}px, ${Cy}px) scale(.7) translate(${-Cx}px, ${-Cy}px)` }, { transform: `translate(${Cx}px, ${Cy}px) scale(1.3) translate(${-Cx}px, ${-Cy}px)` }], { at: T.hit + 0.08, dur: 0.18, easing: 'steps(3, end)', fill: 'none' });
}

// =====================================================================
// 04 점등: 거리 레벨 앙각(블러시 상가 · 민트 아파트 · 베이지 간판 빌딩)
// =====================================================================
const L04 = {
  d: {
    vb: [0, 0, 1440, 900],
    scr: [[380, 110], [1060, 110], [1080, 500], [360, 500]], fr: 20, under: 20,
    contact: [418, 160], radius: 980, uC: [720, 300], uRows: 25, cell: 8,
    // 왼쪽 블러시 상가: 정면(오른 모서리가 위로 모임) + 화면 쪽 옆면
    lFace: 'M-60,900H176L300,140H-60Z', lSide: 'M176,900H236L338,160L300,140Z', lX: [-60, (y) => 176 + 124 * (900 - y) / 760], lTop: 140,
    rFace: 'M1500,900H1262L1144,70H1500Z', rSide: 'M1262,900H1206L1108,92L1144,70Z', rX: [(y) => 1262 - 118 * (900 - y) / 830, 1500], rTop: 70,
    cBody: 'M300,900L338,560H1102L1140,900Z', cRoof: 'M332,548H1108L1102,562H338Z', cX: (y) => [338 - 38 * (y - 560) / 340, 1102 + 38 * (y - 560) / 340],
    birds: 'M1128,612q7,-7 14,0q7,-7 14,0M1166,590q5,-5 10,0q5,-5 10,0',
    lamp: [236, 900, 610, 318, 590], no: '102', noXY: [1360, 190],
    clouds: [[[680, 52, 26], [730, 28, 38], [790, 34, 32], [836, 54, 22]], 74],
  },
  m: {
    vb: [0, 0, 390, 844],
    scr: [[34, 150], [356, 150], [366, 420], [24, 420]], fr: 11, under: 12,
    contact: [51, 182], radius: 560, uC: [195, 284], uRows: 21, cell: 6,
    lFace: 'M-260,844H58L68,96H-260Z', lSide: 'M58,844H70L78,104L68,96Z', lX: [-260, (y) => 58 + 10 * (844 - y) / 748], lTop: 96,
    rFace: 'M650,844H332L322,60H650Z', rSide: 'M332,844H320L312,70L322,60Z', rX: [(y) => 332 - 10 * (844 - y) / 784, 650], rTop: 60,
    cBody: 'M-10,844L20,470H370L400,844Z', cRoof: 'M14,458H376L370,472H20Z', cX: (y) => [20 - 30 * (y - 470) / 374, 370 + 30 * (y - 470) / 374],
    birds: 'M300,560q5,-5 10,0q5,-5 10,0M330,546q4,-4 8,0q4,-4 8,0',
    lamp: [60, 844, 600, 110, 584], no: '',
    clouds: [[[204, 44, 18], [236, 26, 26], [274, 32, 22], [302, 46, 14]], 60],
  },
};
function cut04(shell, S) {
  const m = PORT, P = m ? L04.m : L04.d;
  const L = lines(THIN, S.k), sc = m ? 0.5 : 1;
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P.scr;
  const fr = P.fr;
  const frameD = `M${x0 - fr},${y0 - fr}H${x1 + fr}L${x2 + fr},${y2 + fr}H${x3 - fr}Z`;
  const underD = `M${x3 - fr},${y2 + fr}H${x2 + fr}L${x2 + fr - 8 * sc},${y2 + fr + P.under}H${x3 - fr + 8 * sc}Z`;
  const fx = (v, y) => (typeof v === 'function' ? v(y) : v);
  // 앙각 층 행: 위로 갈수록 낮고 촘촘. fn(y, h, xa, xb, i) → path 조각
  const rows = ([xa, xb], yBot, yTop, n, fn) => {
    let d = '';
    for (let i = 0; i < n; i++) {
      const p = i / n, y = yBot - (yBot - yTop) * (1 - (1 - p) ** 1.5), hgt = (m ? 17 : 40) * (1 - p * 0.55);
      d += fn(y, hgt, fx(xa, y), fx(xb, y), i);
    }
    return d;
  };
  const rect = (x, y, w, h) => `M${f1(x)},${f1(y)}h${f1(w)}v${f1(h)}h${f1(-w)}Z`;
  // 간판 반사는 정면 패널 안의 작은 면으로만 표현한다. 외벽을 건너는 장식선은 두지 않는다.
  const bevel = (x, y, w, h) => {
    const inset = Math.max(1, h * .12), end = Math.max(inset + 2, w * .74), dy = Math.max(1, h * .15);
    return `M${f1(x + inset)},${f1(y + inset)}h${f1(end - inset)}l${f1(-h * .45)},${f1(dy)}H${f1(x + inset)}Z`;
  };
  // 왼쪽 블러시 상가: 파사드에 붙은 채색 간판과 위층 창.
  const lSigns = SIGNS.map(() => ''), signShine = [], lWin = [];
  rows(P.lX, m ? 844 : 900, P.lTop + 10, m ? 12 : 10, (y, h, a, b, i) => {
    const pad = m ? 4 : 10;
    if (i >= 1 && i <= 4) {
      const sx = Math.max(a, b - (m ? 70 : 320)) + pad, sy = y - h * .78, sw = b - sx - pad, sh = h * .62;
      lSigns[i % 4] += rect(sx, sy, sw, sh);
      signShine.push(bevel(sx, sy, sw, sh));
    }
    else for (let x = a + pad, k = 0; x + h * 0.6 < b - pad && k < 12; x += h * 1.25, k++) lWin.push(rect(x, y - h * 0.8, h * 0.62, h * 0.55));
    return '';
  });
  // 오른쪽 아파트: 하얀 가로선 대신 외벽 안쪽의 창/유리 발코니.
  // 창과 턱을 같은 단위로 묶어 어디에 달린 면인지 읽히고, 점등 반사도 그 면에만 들어온다.
  let rBal = '', rRef = '', rSill = '';
  rows(P.rX, m ? 844 : 900, P.rTop + 10, m ? 16 : 14, (y, h, a, b, i) => {
    const pad = m ? 6 : 13, cell = m ? 22 : 58, gap = m ? 4 : 8, top = y - h * .74;
    for (let bx = a + pad; bx < b - pad; bx += cell + gap) {
      const w = Math.min(cell, b - pad - bx);
      if (w < pad || (!m && i >= 11 && bx > 1290)) continue; // 동 번호 뒤는 비워둔다
      rBal += rect(bx, top, w, h * .55);
      rRef += bevel(bx, top, w, h * .47);
      rSill += rect(bx - .5, y - h * .23, w + 1, Math.max(1, h * .09));
    }
    return '';
  });
  // 전광판 몸통: 베이지 간판 빌딩(층마다 간판 띠 + 창 2열)
  const cSigns = SIGNS.map(() => ''), cWin = [];
  [[m ? 500 : 600, 0], [m ? 600 : 700, 1], [m ? 700 : 800, 2]].forEach(([y, i]) => {
    const [a, b] = P.cX(y), pad = m ? 18 : 40, sh = m ? 18 : 30;
    cSigns[[0, 1, 2][i]] += rect(a + pad, y, b - a - pad * 2, sh);
    signShine.push(bevel(a + pad, y, b - a - pad * 2, sh));
    const wy = y + sh + (m ? 14 : 22), ww = m ? 30 : 64, wh = m ? 26 : 40;
    cWin.push(rect(a + pad + 10, wy, ww, wh), rect(a + pad + 20 + ww, wy, ww, wh), rect(b - pad - 20 - ww * 2, wy, ww, wh), rect(b - pad - 10 - ww, wy, ww, wh));
  });
  const sgStroke = (d) => `<path d="${d}" fill="none" stroke="${LINE}" stroke-width="${f1(L.M * 10) / 10}" stroke-linejoin="round"/>`;
  const [ccs, cyb] = P.clouds;
  const [lx, ly0, ly1, lax, lay] = P.lamp;
  const art = `<linearGradient id="ci-sky4" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${P.vb[3]}"><stop offset="0" stop-color="#CCD4F6"/><stop offset=".45" stop-color="#DDE0F7"/><stop offset=".8" stop-color="#F2EEF8"/><stop offset="1" stop-color="#FFF3E8"/></linearGradient>
    <radialGradient id="ci-orb4" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#B8BCF4" stop-opacity=".85"/><stop offset=".5" stop-color="#B8BCF4" stop-opacity=".3"/><stop offset="1" stop-color="#B8BCF4" stop-opacity="0"/></radialGradient>
    <rect x="-400" y="-400" width="2400" height="1800" fill="url(#ci-sky4)"/>
    <circle cx="${P.vb[2] * 0.5}" cy="${P.vb[3] * 0.3}" r="${P.vb[2] * 0.42}" fill="url(#ci-orb4)"/>
    ${cloud('ci-c4', circ(ccs), cyb, m ? 0.4 : 0.6)}
    ${ol(P.lFace + P.lSide, L.M)}<path d="${P.lFace}" fill="${BC.blush[0]}"/><path d="${P.lSide}" fill="${BC.blush[1]}"/>
    ${lSigns.map((d, i) => (d ? `<path d="${d}" fill="${SIGNS[i]}"/>` : '')).join('')}${sgStroke(lSigns.join(''))}<path d="${lWin.join('')}" fill="${C.winW}"/>
    ${ol(P.rFace + P.rSide, L.M)}<path d="${P.rFace}" fill="${BC.mint[0]}"/><path d="${P.rSide}" fill="#F6F3FE"/><path d="${rBal}" fill="${C.winB}"/><path d="${rRef}" fill="#E6E9FA"/><path d="${rSill}" fill="${C.cloudHi}"/>
    ${P.no ? `<text x="${P.noXY[0]}" y="${P.noXY[1]}" text-anchor="middle" font-family="Pretendard Variable, Pretendard, system-ui, sans-serif" font-weight="800" font-size="40" fill="#C8C3E1">${P.no}</text>` : ''}
    ${ol(P.cBody, L.M)}<path d="${P.cBody}" fill="${BC.beige[0]}"/><path d="${P.cRoof}" fill="${BC.beige[1]}"/>
    ${cSigns.map((d, i) => (d ? `<path d="${d}" fill="${SIGNS[i]}"/>` : '')).join('')}${sgStroke(cSigns.join(''))}<path d="${signShine.join('')}" fill="${CREAM}" opacity=".48" data-ci-facade-reflect=""/><path d="${cWin.join('')}" fill="${C.winB}" stroke="${LINE}" stroke-width="${f1(L.M * 0.75 * 10) / 10}"/>
`;
  const artFront = `<path d="${underD}" fill="${C.lip}"/>${ol(frameD, L.F)}<path d="${frameD}" fill="${C.steel}"/>
    <path d="M${x3 - fr + 3 * sc},${y2 + fr - 4 * sc}L${x0 - fr + 3 * sc},${y0 - fr + 3 * sc}H${x1 + fr - 3 * sc}" stroke="${C.steelHi}" stroke-width="${f1(L.M * 10) / 10}" fill="none"/>
    <rect x="${f1((x0 + x1) / 2 - 22 * sc)}" y="${f1(y2 + 2 * sc)}" width="${f1(44 * sc)}" height="${f1(12 * sc)}" rx="1.5" fill="${CREAM}" stroke="${LINE}" stroke-width="${f1(L.M * 0.75 * 10) / 10}"/>`;
  const glow = `<path d="${P.lSide}" fill="#F4CDD7" opacity=".6"/><path d="${P.rSide}" fill="#F4CDD7" opacity=".6"/><path d="${P.cRoof}" fill="#F4CDD7" opacity=".6"/>
    <path d="${lWin.join('')}${cWin.join('')}" fill="${C.lit}" opacity=".7"/><path d="${rBal}" fill="${C.lit}" opacity=".45"/>`;
  const fg = `<path class="ci-birds" d="${P.birds}" stroke="${LINE}" stroke-width="${f1(L.M * 1.2 * 10) / 10}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
    <path d="M${lx},${ly0}V${ly1}Q${lx},${lay} ${lax - 12 * sc},${lay}" stroke="${LINE}" stroke-width="${f1(L.F * 10) / 10}" fill="none"/>
    <path d="M${lax - 24 * sc},${lay - 6 * sc}Q${lax},${lay - 20 * sc} ${lax + 24 * sc},${lay - 6 * sc}L${lax + 14 * sc},${lay + 6 * sc}H${lax - 14 * sc}Z" fill="${CREAM}" stroke="${LINE}" stroke-width="${f1(L.M * 10) / 10}" stroke-linejoin="round"/>`;
  const cam = el('div', 'ci-cam');
  S.st.append(cam);
  S.svg(art, '', cam);
  const gl = S.svg(glow, 'ci-glow', cam);
  S.svg(artFront, '', cam);
  // 화면(HTML, 사다리꼴 clip): 어두운 바탕 → 셀 원판 확산 → LED 그리드 → 크림 픽셀 u → 반사
  const bx = Math.min(x0, x3), by = y0, bw = Math.max(x1, x2) - bx, bh = y2 - y0;
  const pct = (x, y) => `${f1((x - bx) / bw * 100)}% ${f1((y - by) / bh * 100)}%`;
  const scr = S.box('ci-scr', bx, by, bw, bh, '', cam);
  scr.style.clipPath = `polygon(${pct(x0, y0)}, ${pct(x1, y1)}, ${pct(x2, y2)}, ${pct(x3, y3)})`;
  const [cxp, cyp] = P.contact, R0 = P.radius;
  const disc = el('i', 'ci-disc', `left:${f1(cxp - bx - R0)}px;top:${f1(cyp - by - R0)}px;width:${R0 * 2}px;height:${R0 * 2}px`);
  const ring = el('i', 'ci-ring', `left:${f1(cxp - bx - R0)}px;top:${f1(cyp - by - R0)}px;width:${R0 * 2}px;height:${R0 * 2}px;border-width:${m ? 6 : 10}px`);
  const s = P.cell;
  const pu = pixelU(P.uRows), uw = pu.cols * s, uh = pu.rows * s;
  const ux = Math.round((P.uC[0] - uw / 2 - bx) / s) * s, uy = Math.round((P.uC[1] - uh / 2 - by) / s) * s;
  const uEl = el('div', 'ci-scru', `left:${ux}px;top:${uy}px;width:${uw}px;height:${uh}px`);
  uEl.innerHTML = `<svg viewBox="0 0 ${uw} ${uh}" width="${uw}" height="${uh}" style="display:block"><path d="${cellPath(pu.cells, s, 0, 0)}" fill="${CREAM}"/></svg>`;
  const grid = el('i', 'ci-grid', `background-size:${s}px ${s}px`);
  const glare = el('i', 'ci-glare');
  const spk = el('i', 'ci-spk4', `left:${f1(cxp - bx - 14)}px;top:${f1(cyp - by - 14)}px`);
  spk.innerHTML = `<svg viewBox="-18 -18 36 36" width="28" height="28" style="display:block;overflow:visible">${spark(0, 0, 15, '#fff', 1.6)}</svg>`;
  scr.append(disc, ring, uEl, grid, glare, spk);
  const fgSvg = S.svg(fg, '', cam);
  // 타이밍
  const t0 = T.c4;
  shell.animate(spk, [{ transform: 'scale(1)' }, { transform: 'scale(0) rotate(40deg)' }], { at: t0, dur: 0.14, easing: 'ease-in' });
  shell.animate(disc, [{ transform: 'scale(.015)' }, { transform: 'scale(1)' }], { at: t0 + 0.05, dur: 0.6, easing: FLOW });
  shell.animate(ring, [{ transform: 'scale(.05)', opacity: 1 }, { transform: 'scale(1.05)', opacity: 0 }], { at: t0 + 0.03, dur: 0.5, easing: FLOW });
  shell.animate(gl, [{ opacity: 0 }, { opacity: 1 }], { at: t0 + 0.12, dur: 0.42, easing: 'steps(4, end)' });
  shell.animate(uEl, [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(.2)', opacity: 1, offset: 0.02 }, { transform: 'scale(1)', opacity: 1 }], { at: t0 + 0.24, dur: 0.6, easing: E_POP });
  // 점등 뒤 정지를 깨는 작은 박자: 화면 위 반사광이 한 번 쓸고, 픽셀 u가 한 번 통통, 오른쪽 새가 두 번 깡충(steps)
  shell.animate(glare, [{ transform: 'translateX(-110%)' }, { transform: 'translateX(110%)' }], { at: t0 + 0.5, dur: 0.42, easing: 'cubic-bezier(.4,0,.3,1)' });
  shell.animate(uEl, [{ transform: 'scale(1)' }, { transform: 'scale(1.08, .94)', offset: 0.35 }, { transform: 'scale(1)' }], { at: t0 + 0.62, dur: 0.26, easing: 'ease-out', fill: 'none' });
  shell.animate(fgSvg.querySelector('.ci-birds'), [{ transform: 'translate(0px, 0px)' }, { transform: `translate(0px, ${-8 * sc}px)` }, { transform: 'translate(0px, 0px)' }, { transform: `translate(0px, ${-5 * sc}px)` }, { transform: 'translate(0px, 0px)' }], { at: t0 + 0.55, dur: 0.32, easing: 'steps(4, end)' });
  cam.style.transformOrigin = `${f1(S.lx(P.uC[0]))}px ${f1(S.ly(P.uC[1]))}px`;
  // 마지막 박자에 전광판 쪽으로 들어간다. 같은 색과 LED 셀이 다음 컷을 이어준다.
  const dest = heroHome(shell, innerWidth, innerHeight);
  const stageLeft = (innerWidth - S.vb[2] * S.k) / 2, stageTop = (innerHeight - S.vb[3] * S.k) / 2;
  const dx = (dest.fx - stageLeft) / S.k - S.lx(P.uC[0]);
  const dy = (dest.fy - 82.8 * dest.sc - stageTop) / S.k - S.ly(P.uC[1]);
  shell.animate(cam, [{ transform: 'scale(1)' }, { transform: 'scale(1.035)', offset: .75, easing: 'cubic-bezier(.55,0,.72,.4)' },
    { transform: `translate(${f1(dx)}px, ${f1(dy)}px) scale(2.12)` }],
    { at: t0, dur: T.c5 - t0, easing: 'linear' });
}

// =====================================================================
// 05 화면이 하늘이 된다(엔딩): 전광판 LED 클로즈업(하드컷) — 크림 픽셀 u가 히어로 3D U 홈 자리·크기에 있다.
//  LED 셀이 u에서 바깥으로 링마다 톡톡 빠지며(살짝 부풀었다 사라짐) 뒤의 히어로 하늘이 드러난다(제목·오브·내비 = handoff).
//  → 픽셀 u가 젤리 u로 맺히고 → 같은 정지 포즈의 3D U로 교체(uAt). 가운데 정렬 = 히어로 U 홈이 기준
// =====================================================================
const U_FIT = { k: 0.93, x: -0.009, cx: 76.85, h: 165.65 };   // js/intro.js·intro-push.js와 같은 실측 보정(3D U = 2D 글리프 높이 × .93, x −.9%)
function heroHome(shell, W, H) {
  const m = shell.mobile, J = shell.heroU?.(), h = J?.home?.(), mt = J?.metrics?.();
  const ok = h && mt?.Ubase && mt.W;
  const gx = ok ? h.gx : W / 2, gy = ok ? h.gy : H * (m ? 0.65 : 0.73), hU = ok ? h.k * mt.Ubase : H * (m ? 0.32 : 0.54);
  const uh = hU / U_FIT.k, sc = uh / U_FIT.h;   // 2D 글리프 높이(px) · px/글리프 단위
  return { fx: gx - U_FIT.x * uh - (U_FIT.cx - UB.ox) * sc, fy: gy, sc };
}
function cut05(shell, root, W, H) {
  const cut = el('div', 'ci-cut ci-cut--5');
  root.append(cut);
  const skyBridge = el('div', 'ci-hero-bridge');
  cut.append(skyBridge);
  // 실제 히어로 그라데이션을 복제해 LED와 실 화면 사이의 밝기 차를 없앤다.
  shell.animate(skyBridge, [{ opacity: 1 }, { opacity: 0 }],
    { at: 3.15, dur: .40, easing: 'cubic-bezier(.3,.1,.4,1)' });
  const hh = heroHome(shell, W, H), { fx, fy, sc } = hh;
  const rows = 21, pu = pixelU(rows), s = (165.7 * sc) / (rows + 1);    // 셀 = 픽셀 u 셀(샘플링 가장자리 셀만큼 작게 → 젤리 u 실루엣과 겹침)
  // 픽셀 u(채워진 셀의 bbox)를 글리프 bbox(11.3 54.4 131.1 165.7) 가운데에 맞춘다
  let qa = 1e9, qb = -1e9, ra = 1e9, rb2 = -1e9;
  pu.cells.forEach(([q, r]) => { qa = Math.min(qa, q); qb = Math.max(qb, q); ra = Math.min(ra, r); rb2 = Math.max(rb2, r); });
  const bx = fx + (11.3 + 131.1 / 2 - UB.ox) * sc - ((qa + qb + 1) / 2) * s, by = fy + (54.4 + 165.7 / 2 - UB.oy) * sc - ((ra + rb2 + 1) / 2) * s;
  const ucx = bx + (pu.cols * s) / 2, ucy = by + (pu.rows * s) / 2;
  const q0 = -Math.ceil(bx / s) - 1, q1 = Math.ceil((W - bx) / s) + 1, r0 = -Math.ceil(by / s) - 1, r1 = Math.ceil((H - by) / s) + 1;
  const inU = new Set(pu.cells.map(([q, r]) => `${q},${r}`));
  const NB = 14, R = rng(5), maxD = Math.hypot(Math.max(ucx, W - ucx), Math.max(ucy, H - ucy));
  const back = Array(NB).fill(''), face = Array(NB).fill('');
  const g = s * 0.14, rr = s * 0.16;   // 틈 · 셀 모서리(둥근 = 같은 색 stroke + round join)
  for (let q = q0; q <= q1; q++) for (let r = r0; r <= r1; r++) {
    if (inU.has(`${q},${r}`)) continue;
    const x = bx + q * s, y = by + r * s;
    const d = Math.hypot(x + s / 2 - ucx, y + s / 2 - ucy) / maxD;
    const b = Math.min(NB - 1, Math.max(0, Math.floor(d * NB + (R() - 0.5) * 1.6)));
    back[b] += `M${f1(x)},${f1(y)}h${f1(s)}v${f1(s)}h${f1(-s)}Z`;
    const ix = x + g + rr, iy = y + g + rr, iw = s - 2 * (g + rr);
    face[b] += `M${f1(ix)},${f1(iy)}h${f1(iw)}v${f1(iw)}h${f1(-iw)}Z`;
  }
  const bands = back.map((d, i) => `<g class="ci-band5" style="transform-origin:${f1(ucx)}px ${f1(ucy)}px"><path d="${d}" fill="#C7C7E0"/><path d="${face[i]}" fill="url(#ci-led5)" stroke="url(#ci-led5)" stroke-width="${f1(rr * 2)}" stroke-linejoin="round"/></g>`).join('');
  const uD = cellPath(pu.cells, s, bx, by);
  cut.insertAdjacentHTML('beforeend', `<svg class="ci-l" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" focusable="false"><defs>
    <radialGradient id="ci-led5" gradientUnits="userSpaceOnUse" cx="${f1(ucx)}" cy="${f1(ucy)}" r="${f1(maxD)}"><stop offset="0" stop-color="#F2D8DB"/><stop offset=".27" stop-color="#E8B6C7"/><stop offset=".52" stop-color="#D8BED3"/><stop offset=".78" stop-color="#C9C5E1"/><stop offset="1" stop-color="#B9C4E1"/></radialGradient></defs>
    ${bands}<g class="ci-pu5" style="transform-origin:${f1(ucx)}px ${f1(ucy + pu.rows * s * 0.1)}px"><path d="${uD}" fill="${CREAM}" stroke="${CREAM}" stroke-width="${f1(rr)}" stroke-linejoin="round"/></g></svg>`);
  const svg = cut.lastElementChild, bandEls = [...svg.querySelectorAll('.ci-band5')], pix = svg.querySelector('.ci-pu5');
  // 1) 점등된 픽셀 u가 한 번 통(밝아짐 = 크림 확대 펄스)
  shell.animate(pix, [{ transform: 'scale(.94)' }, { transform: 'scale(1.04)', offset: 0.4 }, { transform: 'none' }], { at: T.c5, dur: 0.22, easing: 'ease-out' });
  // 2) LED가 u에서 바깥으로 링마다 톡톡 빠진다 → 히어로 하늘
  bandEls.forEach((b, i) => shell.animate(b, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.008)', opacity: .72, offset: .44 }, { transform: 'scale(1.018)', opacity: 0 }],
    { at: T.pop0 + i * ((T.pop1 - T.pop0) / NB), dur: 0.13, easing: 'cubic-bezier(.3,0,.8,.4)' }));
  // 3) 픽셀 u → 젤리 u(같은 자리·크기, 얼굴 없음 = 히어로 3D U와 같은 모양)
  const uw = U_VB[2] * sc, uh = U_VB[3] * sc, ox = (UB.ox - U_VB[0]) * sc, oy = (UB.oy - U_VB[1]) * sc;
  const ju = el('div', 'ci-u ci-u5', `left:${f1(fx - ox)}px;top:${f1(fy - oy)}px;width:${f1(uw)}px;height:${f1(uh)}px;transform-origin:${f1(ox)}px ${f1(oy)}px`);
  const dotPose = 'translate(112.3 85.08) scale(.85) translate(-118 -78.78)';
  ju.innerHTML = uSvg('all').replace('<use href="#ci-udot"/>', `<use href="#ci-udot" transform="${dotPose}"/>`);
  cut.append(ju);
  shell.animate(ju, [{ transform: 'scale(1.035,.96)' }, { transform: 'none' }], { at: T.res, dur: .27, easing: FLOW });
  const renderU = (t) => {
    const entry = Math.max(0, Math.min(1, (t - T.res) / .15));
    ju.style.setProperty('--ci-shine', Math.max(.10, Math.min(1, (T.swap - t) / .21)).toFixed(3));
    ju.style.opacity = (entry * (1 - shell.uBlend(t))).toFixed(3);
    pix.style.opacity = (1 - entry).toFixed(3);
  };
  return { cut, h: hh, renderU };
}

// =====================================================================
export function run(shell) {
  const root = shell.root;
  const W = innerWidth, H = innerHeight;   // 오버레이 = fixed inset 0. clientWidth를 읽으면 페이지 전체 레이아웃이 강제 플러시된다
  PORT = W / H < 1; THIN = W < 768;        // 구도는 폭이 아니라 종횡비로 고른다(768×1024 세로 태블릿 = 세로 구도)
  const m = PORT;
  root.insertAdjacentHTML('beforeend', defsMarkup());
  root.dataset.cut = '1';
  const VB = m
    ? { 1: [720, -170, 560, 1212], 2: [0, 0, 420, 910], 3: [560, -230, 640, 1386], 4: L04.m.vb }
    : { 1: [0, 0, 1440, 900], 2: [0, 0, 1440, 900], 3: [0, 0, 1440, 900], 4: L04.d.vb };
  // 마운트에는 01컷만. 나머지는 각 컷 시작 전에 한 프레임에 하나씩 만든다(at 시각이 프레임 하나 이상 떨어져 있음).
  // ?introt로 뒤쪽에 고정하면 지난 at()이 첫 프레임에 몰려 실행되고, 늦게 만든 애니메이션은 셸이 현재 시계에 맞춘다
  cut01(shell, makeCut(root, 1, VB[1], W, H));
  const later = [[0.3, () => cut02(shell, makeCut(root, 2, VB[2], W, H))], [0.42, () => cut03(shell, makeCut(root, 3, VB[3], W, H))],
    [0.95, () => cut04(shell, makeCut(root, 4, VB[4], W, H))], [2.3, () => { c5 = cut05(shell, root, W, H); }]];   // 05는 히어로 U 홈을 읽어야 해서 늦게(젤리 attach 뒤)
  // 그때 히어로 U가 아직 없었거나(근사값) 홈이 바뀌었으면 컷 시작 직전에 한 번 다시 만든다
  let c5 = null;
  shell.at(T.c5 - 0.05, () => {
    const h = heroHome(shell, W, H);
    if (c5 && (Math.abs(h.fx - c5.h.fx) > 2 || Math.abs(h.fy - c5.h.fy) > 2 || Math.abs(h.sc / c5.h.sc - 1) > 0.01)) { c5.cut.remove(); c5 = cut05(shell, root, W, H); }
  });
  later.forEach(([t, fn]) => shell.at(t, fn));
  // 하드컷: 지금 컷만 display(나머지는 페인트 0)
  let cur = 1;
  const off = shell.onFrame((t) => {
    let n = 1;
    for (let i = 1; i < CUTS.length; i++) if (t >= CUTS[i]) n = i + 1;
    if (n !== cur) { cur = n; root.dataset.cut = String(n); if (n === 5) shell.overlay.style.background = 'transparent'; }
    if (n === 5) c5?.renderU(t);   // 05: LED가 빠진 자리로 히어로가 보이게
  });
  if (typeof shell.handoff === 'function') {
    // 제목·오브·내비 = LED가 빠지기 시작할 때. 3D U = swap에 2D 젤리 u와 같은 정지 포즈(홈)로 → idle·틸트·그림자만 0.75s에 켜진다
    let t0 = 0;
    const poseAt = (now, J) => {
      const h = J.home();
      if (!t0) t0 = now;
      const u = Math.max(0, Math.min(1, (now - t0 - 145) / 605)), e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
      return { gx: h.gx, gy: h.gy, k: h.k, sx: 1, sy: 1, rot: 0, tiltZ: -0.12 * e, idleW: e, shadow: 0.9 * e };
    };
    shell.handoff(3.13, { uAt: T.swap, poseAt, uDur: 0.75, quiet: true });
  }
  shell.at(DURATION, shell.end);
  return () => off();
}
