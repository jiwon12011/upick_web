// 시안 C 히어로 — 젤리 U. 히어로에서는 숨쉬기·커서 틸트·등장만 하고, 스크롤하면 U가 한 줄의 연속 곡선으로 내려와
// 리본 선단(펜촉) 위에 내려앉는다. 착지 뒤 U = 리본 선단: 같은 진행값(ribbon.drawn)으로 함께 움직이다 녹아 사라진다.
//
// 소유권: fixed U 레이어(.c-jelly), 히어로 → 숨 고르기 커튼 전환(stage·오브·카피·.c-breath의 CSS 변수),
//         리본 공개 길이/불투명도(ribbon.setStart/setReveal). 리본 진행(drawn)은 scroll.js가 소유한다.
// 위치·크기·녹음·커튼은 실제 scrollY(착지 뒤 위치는 ribbon.drawn)의 함수라 되감아도 같은 장면이 나온다.
// 시간 기반은 장식뿐: 등장 스프링·숨쉬기·출렁임·커서 틸트·모바일 착지 눌림 1회(빠른 스크롤에도 건너뛰지 않게 시간 임펄스).
//
// 하강(착지 전): 키프레임 사이를 Hermite로 잇고 각 키프레임에 '속도'를 준다. 키프레임 하나 = 경로 하나(settle 같은 덧씌움 없음).
//   K0 히어로 홈(0) → KA 원판 가운데 하단(.c-breath pin p = BREATH.settle, A 구간 안) → KH pin 끝까지 그 자리(회전만, turn = 원판 p·2π)
//   → 퇴장: 데스크톱 K45 → K5(착지점 왼쪽 위로 돌아 내려와 선단 진행 방향으로 착지, C자 스윕)
//            모바일 카드 윗변 기준 상대좌표로 접근(카드와 겹치는 프레임 0)
// y1(데스크톱) = 선단 진행값이 착지 길이(ribbon.launch.len)에 닿는 스크롤 → 착지 직전·직후 화면 속도가 같다.
// 원판 구간(js/breath.js)과의 계약: breathU() = 가운데 하단 U의 화면 좌표(색점 흡수 목표), tint.* = 셰이더 물들임 상태(보간은 여기 tick).
import { U_SIZE, readBrandColors } from './jelly-u.js';
import { TIP } from './scroll.js';
import { dev } from './dev.js';

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.min.js';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const r1 = (v) => Math.round(v * 10) / 10;
const easeOutCubic = (t) => 1 - (1 - clamp(t)) ** 3;

// 착지 이후(단위: H, y1 기준)
const AFTER = { blend: 0.06, meltStart: 0.18, meltEnd: 0.32 };
const REVEAL = { pre: 0.02, len: 0.08, lenD: 0.08 };   // 리본 공개: 착지 0.02H 전부터 0.08H(데스크톱도 — U가 녹는 시간의 앞 2/3 동안 리본 선단이 짙어진다)
// 데스크톱 착지 → 녹음 → 리본 인계를 한 동작으로(사용자: U가 자연스럽게 SVG가 되는 느낌).
//   이전: 눌림 풀림·녹음·알파 0이 모두 0.035H(≈31px 스크롤) 안 → 리본 둥근 선단이 '툭' 대신 들어섰다.
//   지금: 눌림 풀림은 짧게(LANDPRESS), 녹음은 0.12H. U는 선단(둥근 캡)에 붙은 채 줄기가 가라앉아 그릇(=캡 원)만 남고 리본 쪽으로 늘어나며 옅어진다.
//   U 외곽 폭 = 리본 굵기 × 0.92(UhF)라 남은 그릇이 캡과 같은 크기로 겹친다
const LANDPRESS = 0.035;                          // 착지 눌림이 풀리는 길이(H)
const LANDMELT = 0.12;                            // 녹음·인계 길이(H)
const GSHIFT = { len: 0.10, to: -0.55 };          // U 그라데이션: 착지 0.10H 전부터 바닥색 → 리본 시작색(#FF8178 근처)
const MOBILE_AFTER = { shrink: 0.10, fade0: 0.06, fade1: 0.20, card: 12, drop0: 0.04 };
const TIP_INSET = 0.15;                           // 리본 선단 중심 = U 바닥에서 stroke × 0.15 안쪽
// 원판 구간(.c-breath pin)의 U: 가운데 하단(0.5W, 바닥 0.99H, 높이 UhF×0.82). pin p 0.13(A 구간) 안에 자리를 잡는다
const BREATH = { settle: 0.13, g: 0.99, h: 0.82 };
const EXIT_SPEED = 2;                             // 퇴장(KH → K45) 피크 화면 속도 상한(px/px)
// 커튼(히어로 → .c-breath): 데스크톱 / 모바일(≤767)
const CURTAIN = {
  d: { end: 1.00, s: 0.06, r: 32, y: 0.30, dark: 0.06, orbY: 0.10, orbS: 0.06, copyY: 0.12, waveY: 1.08 },
  m: { end: 0.95, s: 0.04, r: 20, y: 0.22, dark: 0.05, orbY: 0.06, orbS: 0.04, copyY: 0.08, waveY: 0.96 },
};
// 모바일 착지 눌림 1회(시간 임펄스). 데스크톱은 짧은 녹음과 같은 스크롤 진행으로 압축한다.
const PRESS_MS = 380;
const pressAt = (ms) => {
  if (!(ms >= 0) || ms > PRESS_MS) return 0;
  const t = ms / 1000;
  return smooth(ms / 40) * Math.exp(-t / 0.09) * Math.cos(t * Math.PI * 2 / 0.30);
};

// Hermite(값 p0→p1, 기울기 m0/m1은 '구간 길이 1' 기준)
const h3 = (p0, p1, m0, m1, t) => {
  const t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * p0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * p1 + (t3 - t2) * m1;
};
const d3 = (p0, p1, m0, m1, t) => {
  const t2 = t * t;
  return (6 * t2 - 6 * t) * p0 + (3 * t2 - 4 * t + 1) * m0 + (-6 * t2 + 6 * t) * p1 + (3 * t2 - 2 * t) * m1;
};
const unit = (x, y) => { const m = Math.hypot(x, y) || 1; return [x / m, y / m]; };

export function mountJellyHero({ stage, ribbon }) {
  const root = document.querySelector('[data-jelly]');
  const body = root?.querySelector('[data-jelly-body]');
  const canvas = root?.querySelector('[data-jelly-canvas]');
  const shadow = root?.querySelector('[data-jelly-shadow]');
  const copy = stage.querySelector('[data-hero-copy]');
  const orb = stage.querySelector('.c-hero__orb');
  const waves = stage.querySelector('[data-hero-waves]');
  const shade = stage.querySelector('[data-hero-shade]');
  const breath = document.querySelector('.c-breath');
  const fbStop = document.querySelector('#jellyFb stop:last-child');
  if (!root || !body || !shadow) return null;

  // 투명한 버튼은 U 위에만 놓고, 포즈·스크롤 연출은 기존 렌더 루프가 계속 소유한다.
  root.removeAttribute('aria-hidden');
  const playButton = document.createElement('button');
  playButton.type = 'button';
  playButton.className = 'c-jelly__play';
  playButton.setAttribute('aria-label', '젤리 U 흔들기');
  playButton.disabled = true;
  playButton.setAttribute('aria-description', '누르면 통통 튀며 별가루가 퍼집니다.');
  ['✦', '✧', '✦', '✧'].forEach((glyph, i) => {
    const spark = document.createElement('span');
    spark.className = `c-jelly__spark c-jelly__spark--${i + 1}`;
    spark.textContent = glyph;
    spark.setAttribute('aria-hidden', 'true');
    playButton.append(spark);
  });
  body.append(playButton);

  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMq = matchMedia('(max-width: 767px)');
  const coarse = matchMedia('(pointer: coarse)').matches;
  let interactionReady = false, pendingPointerTap = null;

  // ---- 레이아웃(화면 크기 비율에서만 계산) ----
  let W = 0, H = 0, UhH = 0, UhF = 0, Ubase = 0, jw = 0, stroke = 0, mobile = false;
  let y1 = 0, launchLen = 0, landX = 0, landG = 0, landDoc = 0, vTip = [0, 0], meltLen = 0, kf = [];
  let minX = 0, leanMax = 12, breathTop = 0, breathSpan = 1, breathU = null;
  let phoneBox = null, exposeX = 0, exposeDoc = 0;   // 투표폰 문서 bbox(녹음 클램프), 모바일 리본 첫 노출점

  let y = window.scrollY, lastY = -1, lastSetT = 0, velY = 0, moveT = 0;
  let sway = 0, swayV = 0, wob = 0, pressT0 = -1e9, tapT0 = -1e9, lastTap = -1e9, gShift = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, lx: 0, lt: 0 };
  let bobY = 0, uAlpha = 1, lastKey = '', copyOp = -1, curtainKey = '', fbKey = '';
  let scrollTurn = 0, isBehind = false;
  // 원판 구간 물들임(js/breath.js가 상태만 넘긴다: absorb·base·preview·release). 보간은 tick에서 시간 기준 → uTint/uTintK uniform만 바뀐다
  //   base = 흡수된 마지막 색 25%(색은 시간상수 0.22s로 교차), flash = 흡수 순간 0→75%(0.3s)→25%(0.5s), preview = 탭 0.15s→80%·0.55s 유지·0.3s→0
  //   release = 스크롤 함수(F 구간 1→0). 최종 k = (base·flash 중 큰 값 → preview 섞기) × release
  const tint = { col: [1, 1, 1], k: 0, tCol: null, tK: 0, flash: null, prev: null, rel: 1, out: [1, 1, 1], outK: 0 };
  let copyBoxes = [], stageTop = 0, cur = { s: 1, ty: 0, hy: 0 };   // 히어로 카피 글자 상자(stage 좌표, 변형 전)와 현재 커튼 값
  const introT0 = performance.now() + 150;
  // 인트로(B안, js/intro.js): html.intro-on이면 U 포즈를 인트로가 소유한다.
  //   hold: 숨김(running false) → play(poseAt): 2D 로고 U 자리에서 교체·회전 착지 → end(): 일반 pose(y)로(마지막 포즈 = 홈이라 이음매 없음)
  //   기존 등장 스프링(introOf)은 쓰지 않는다. GL 부팅은 단계별로 프레임을 나누고 인트로가 멈출 수 있다(pauseGL)
  const introOn = document.documentElement.classList.contains('intro-on') && !reducedMq.matches;
  let intro = introOn ? { hold: true } : null;
  let introRot = 0, introTiltZ = -0.12, idleW = 1;   // 인트로 y회전(2π→0)·기울기 z(0→-0.12)·idle 가중치(0→1)
  let dprHoldUntil = introOn ? Infinity : 0;          // 적응형 DPR 정지(인트로 종료 +500ms까지)
  let glPause = null, glNotBefore = 0;
  let introDone = y > 40 || introOn;

  // 리본 선단 진행값(scroll.js ribbonTarget과 같은 식, 꼬리 보정 제외) — 착지 계산용
  const targetLen = (yy) => ribbon.progressAt(yy + innerHeight * TIP);
  // 길이 → 선단 중심의 화면 좌표(스크롤 yy 기준)
  const tipScreen = (len, yy) => { const p = ribbon.tipPoint(len); return p ? [p.x, p.y - yy] : [landX, landG]; };


  // 히어로 카피 글자 상자를 stage 좌표(변형 전)로: 범위 상자 - 카피 상자를 현재 stage 배율로 나눠 되돌리고 offset 위치를 더한다
  // 제목은 글자 span으로 분해돼 있다(인트로 팝) → .sr-only 원문은 빼고, 같은 줄의 글자 상자는 하나로 합친다(copyGap 비용 유지)
  function measureCopy() {
    copyBoxes = [];
    if (!copy) return;
    stageTop = (stage.parentElement?.offsetTop || 0) + stage.offsetTop;
    const cr = copy.getBoundingClientRect(), sc = cr.width / (copy.offsetWidth || cr.width || 1) || 1;
    const lines = [];
    const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.parentElement?.closest('.sr-only')) continue;
      const range = document.createRange(); range.selectNodeContents(n);
      for (const q of range.getClientRects()) {
        if (q.width <= 1) continue;
        const line = lines.find((L) => Math.abs(L.t - q.top) < 2 && Math.abs(L.b - q.bottom) < 2);
        if (line) { line.l = Math.min(line.l, q.left); line.r = Math.max(line.r, q.right); }
        else lines.push({ l: q.left, r: q.right, t: q.top, b: q.bottom });
      }
    }
    for (const q of lines) {
      copyBoxes.push({ l: copy.offsetLeft + (q.l - cr.left) / sc, r: copy.offsetLeft + (q.r - cr.left) / sc, t: copy.offsetTop + (q.t - cr.top) / sc, b: copy.offsetTop + (q.b - cr.top) / sc });
    }
  }
  // U 상자와 히어로 카피 글자 사이 최소 간격(px, 화면). 커튼 변형(배율·이동)과 카피 이동을 반영
  function copyGap(x, bottom, uh, uw) {
    let g = Infinity;
    const cx = W / 2, by = stageTop + H;   // 배율 기준 = stage 아래 가운데
    for (const q of copyBoxes) {
      const map = (sx, sy) => [cx + (sx - cx) * cur.s, by + (stageTop + sy + cur.hy - by) * cur.s + cur.ty - y];
      const [l, t] = map(q.l, q.t), [r, b] = map(q.r, q.b);
      const gx = Math.max(l - (x + uw / 2), (x - uw / 2) - r, 0), gy = Math.max(t - bottom, (bottom - uh) - b, 0);
      g = Math.min(g, Math.hypot(gx, gy));
    }
    return g;
  }

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H) return;
    if (breath) {
      breathTop = breath.getBoundingClientRect().top + window.scrollY;
      breathSpan = Math.max(H * 0.72, breath.offsetHeight - H);   // = pin 길이(sticky stage 100svh)
    }
    mobile = mobileMq.matches;
    leanMax = mobile ? 8 : 12;
    const aspect = U_SIZE.w / U_SIZE.h;
    stroke = ribbon?.stroke || (mobile ? W * 0.26 : clamp(W * 0.24, 240, 560));
    UhH = mobile ? Math.min(W * 0.70, H * 0.40) : Math.min(W * 0.34, H * 0.54);   // 히어로의 젤리 U를 키우되 카피·네비와의 안전 간격으로 최종 제한
    UhF = stroke * 0.92 / aspect;                                                // 착지 U: 외곽 폭 = 리본 굵기 × 0.92
    minX = UhF * aspect * 0.5 + W * 0.03;
    measureCopy();
    // 홈 U는 제목과 고정 내비 사이에 놓는다. 낮은 가로 화면에서도 실루엣 상단을 확보한다.
    const copyTop = copyBoxes.length ? Math.min(...copyBoxes.map((q) => q.t)) : H;
    const home = { x: W * 0.5, g: Math.min(H * (mobile ? 0.71 : 0.73), copyTop - 18) };
    const navBottom = document.querySelector('.c-nav')?.getBoundingClientRect().bottom || 0;
    UhH = Math.max(1, Math.min(UhH, home.g - navBottom - 20));
    Ubase = Math.max(UhH, UhF);
    jw = Ubase * 1.38;
    body.style.setProperty('--jw', `${jw}px`);
    shadow.style.setProperty('--sw', `${Ubase * aspect * 0.9}px`);
    // 착지점
    launchLen = ribbon?.launch ? ribbon.launch.len : 0;
    if (!mobile && ribbon?.progressAt && ribbon.total > 1) {
      // progressAt(d) = launchLen 인 문서 y를 이분 탐색 → y1 = d - TIP·vh
      let lo = 0, hi = document.documentElement.scrollHeight + innerHeight;
      for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (ribbon.progressAt(mid) < launchLen) lo = mid; else hi = mid; }
      y1 = hi - innerHeight * TIP;
      const [tx, ty] = tipScreen(launchLen, y1);
      landX = tx; landG = ty;                       // 선단 중심(화면). U 바닥 = landG + TIP_INSET·stroke
      // 착지 직후 선단 화면 속도(스크롤 px당) — 착지 직전 U 속도를 여기에 맞춘다
      const e = 6, a = tipScreen(targetLen(y1 - e), y1 - e), b = tipScreen(targetLen(y1 + e), y1 + e);
      vTip = [(b[0] - a[0]) / (2 * e), (b[1] - a[1]) / (2 * e)];
      meltLen = targetLen(y1 + AFTER.meltStart * H);
    } else {
      // 모바일: 리본 시작은 단계 카드 아래에 깔린다 → U는 카드 윗변 12px 위에 내려앉아 페이지와 함께 올라가며 작아지고 사라진다
      const card = document.querySelector('.c-step--vote');
      const boxTop = ribbon?.boxTop || H * 1.9;
      landDoc = card ? card.getBoundingClientRect().top + window.scrollY - MOBILE_AFTER.card : boxTop + H * 0.1;
      landX = minX;
      y1 = Math.max(landDoc - H * 0.58, H * 1.05);
      vTip = [0, -1];
    }
    const groundAt = (gTip) => gTip + TIP_INSET * stroke;
    // 투표폰 bbox(문서 좌표, .c-phone 외곽 — 화면 내부 마크업과 무관). U가 닿기 전에 alpha ≤ 0.3이 되게 클램프한다
    const phoneEl = document.querySelector('.c-flow .c-phone');
    // 실루엣은 .c-phone 상자(offset 크기)를 --rz만큼 돌린 사각형으로 본다(3D rx/ry는 작아서 무시)
    if (phoneEl) {
      const r = phoneEl.getBoundingClientRect(), rz = parseFloat(getComputedStyle(phoneEl).getPropertyValue('--rz')) || 0;
      phoneBox = { cx: r.left + r.width / 2, cy: r.top + window.scrollY + r.height / 2, hw: phoneEl.offsetWidth / 2, hh: phoneEl.offsetHeight / 2, a: rz * Math.PI / 180 };
    } else phoneBox = null;
    if (mobile && ribbon?.tipPoint) {
      // 모바일 리본 첫 노출점: 시작점(카드 아래, 화면 왼쪽 밖)을 화면 왼쪽 가장자리로 클램프 — 녹는 U가 이리로 떨어진다
      const p0 = ribbon.tipPoint(launchLen);
      exposeX = clamp(p0.x, 0, W); exposeDoc = p0.y;
    }

    // ---- U 경로 키프레임(화면 좌표 x, g=U 바닥) ----
    const K0 = { y: 0, x: home.x, g: home.g, h: UhH, v: [0, 0] };
    // 원판 구간: 가운데 하단. 홈에서 곧장 내려와(커튼과 같은 박자) A 구간 안에 정지 → pin 끝까지 그 자리에서 회전만
    const KB = { x: W * 0.5, g: H * BREATH.g, h: UhF * BREATH.h, v: [0, 0] };
    breathU = { x: KB.x, bottom: KB.g, h: KB.h };
    const yE = breathTop + breathSpan;
    if (!mobile) {
      const K5 = { y: y1, x: landX, g: groundAt(landG), h: UhF, v: vTip.slice() };
      const K45 = { y: y1 - 0.06 * H, x: Math.max(minX - W * 0.015, landX - W * 0.02), g: K5.g - H * 0.045, h: UhF };
      K45.v = [-0.5, clamp(1.5 * (K5.g - K45.g) / (K5.y - K45.y), 0.5, 1.4)];
      // 퇴장 시작 = pin 끝. 다만 KH → K45 거리에 비해 스크롤이 짧으면 앞당긴다(Hermite 정지 출발 피크 ≈ 평균 1.5배 ≤ EXIT_SPEED)
      const L = Math.hypot(K45.x - KB.x, K45.g - KB.g);
      const yH = Math.min(yE, K45.y - Math.max(0.3 * H, 1.5 * L / EXIT_SPEED));
      const yA = Math.min(breathTop + BREATH.settle * breathSpan, yH - 1);
      kf = [K0, { ...KB, y: yA }, { ...KB, y: yH }, K45, K5];
    } else {
      // 모바일: pin 끝(또는 착지 0.3H 전)까지 가운데 하단 → 카드 윗변(landDoc) 기준 상대좌표로 접근
      const yH = Math.min(yE, y1 - 0.3 * H);
      const yA = Math.min(breathTop + BREATH.settle * breathSpan, yH - 1);
      kf = [K0, { ...KB, y: yA }, { ...KB, y: yH }, { y: y1, x: landX, g: landDoc - y1, h: UhF, v: [0, -1], rel: true }];
    }
    // 리본은 착지점부터 보인다(모션 켜짐). reduced면 처음부터 완성
    ribbon?.setStart?.(reducedMq.matches ? 0 : launchLen);
    ribbon?.setCap?.(null);
    sizeRenderer();
  }

  // ---------- pose ----------
  // 착지 전: 키프레임 Hermite. 반환 {x,g,h,vx,vy}
  function descend(yy) {
    if (yy <= 0) return { x: kf[0].x, g: kf[0].g, h: kf[0].h, vx: 0, vy: 0 };
    let i = 0;
    while (i < kf.length - 2 && yy > kf[i + 1].y) i++;
    const a = kf[i], b = kf[i + 1], D = Math.max(1, b.y - a.y), t = clamp((yy - a.y) / D);
    const hs = lerp(a.h, b.h, smooth(t));
    if (b.rel) {
      // 모바일 마지막 구간: 카드 윗변(=페이지에 붙은 착지점) 기준 상대좌표 R → 0, R' → 0 (단조 접근 = 카드와 겹치지 않음)
      const L = (q) => ({ x: landX, g: landDoc - q });
      const La = L(a.y), Lt = L(yy);
      const R0 = [a.x - La.x, a.g - La.g], M0 = [(a.v[0] - 0) * D, (a.v[1] + 1) * D];
      return {
        x: Lt.x + h3(R0[0], 0, M0[0], 0, t), g: Lt.g + h3(R0[1], 0, M0[1], 0, t), h: hs,
        vx: d3(R0[0], 0, M0[0], 0, t) / D, vy: d3(R0[1], 0, M0[1], 0, t) / D - 1,
      };
    }
    return {
      x: h3(a.x, b.x, a.v[0] * D, b.v[0] * D, t), g: h3(a.g, b.g, a.v[1] * D, b.v[1] * D, t), h: hs,
      vx: d3(a.x, b.x, a.v[0] * D, b.v[0] * D, t) / D, vy: d3(a.g, b.g, a.v[1] * D, b.v[1] * D, t) / D,
    };
  }
  const preLean = (vx) => 6 * clamp(vx / 2, -1, 1);   // 하강 중: 수평 이동 방향으로 최대 6°

  function pose(yy) {
    const P = { gx: W / 2, gy: 0, h: UhH, sx: 1, sy: 1, lean: 0, alpha: 1, shadow: 0, reveal: 0, gshift: 0, turn: 0 };
    if (reducedMq.matches) { P.gy = kf[0].g - yy; P.shadow = 0.9; P.reveal = 1; return P; }   // 정지: 히어로에 그대로
    P.reveal = smooth((yy - (y1 - REVEAL.pre * H)) / ((mobile ? REVEAL.len : REVEAL.lenD) * H));
    P.gshift = GSHIFT.to * smooth((yy - (y1 - GSHIFT.len * H)) / (GSHIFT.len * H));
    // 원판 구간(.c-breath pin) 동안 원판과 같이 한 바퀴(끝 = 2π → 착지 자세가 그대로 이어진다). 위치는 키프레임(KA~KH)이 가운데 하단에 둔다
    P.turn = clamp((yy - breathTop) / breathSpan) * Math.PI * 2;
    if (yy < y1) {
      const D = descend(yy);
      P.gx = D.x; P.gy = D.g; P.h = D.h; P.lean = preLean(D.vx);
      P.shadow = 0.9 * (1 - smooth((yy - H * 0.12) / (H * 0.2))) + 0.9 * smooth((yy - (y1 - H * 0.14)) / (H * 0.14));
      return P;
    }
    const u = (yy - y1) / H;
    P.h = UhF;
    if (mobile) {
      // 카드 윗변에 붙어 페이지와 함께 올라가며 작아지고(바닥 기준) 사라진다
      // 녹는 동안 리본 첫 노출점(화면 왼쪽 가장자리)으로 끌려 내려가 리본 속으로 떨어진다(바톤 터치)
      const dm = smooth((u - MOBILE_AFTER.drop0) / (MOBILE_AFTER.fade1 - MOBILE_AFTER.drop0));
      P.gx = lerp(landX, exposeX, dm); P.gy = lerp(landDoc, exposeDoc + TIP_INSET * stroke, dm) - yy;
      const k = lerp(1, 0.6, smooth(u / MOBILE_AFTER.shrink));
      P.h = UhF * k;
      P.alpha = 1 - smooth((u - MOBILE_AFTER.fade0) / (MOBILE_AFTER.fade1 - MOBILE_AFTER.fade0));
      P.shadow = 0.9 * P.alpha;
      P.lean = -8 * Math.sin(Math.PI * dm);   // 떨어지는 쪽(왼쪽)으로 살짝 기울었다 선다
      P.groundY = P.gy;
      phoneClamp(P, yy);
      return P;
    }
    // 데스크톱: U = 리본 선단(펜촉). 착지 직후 0.06H 동안 '착지 속도로 외삽한 점' → 실제 선단(drawn)으로 블렌드(C1 연속)
    const w = smooth(u / AFTER.blend);
    const drawn = ribbon.drawn;
    // 녹음: 선단은 계속 가고 U는 녹기 시작한 자리 근처에서 느려지며 alpha로 사라진다(선단이 U를 벗어난다)
    const m = clamp((u - AFTER.meltStart) / (AFTER.meltEnd - AFTER.meltStart));
    const lenU = m > 0 && drawn > meltLen ? meltLen + (drawn - meltLen) * (1 - smooth(m)) : drawn;
    const tp = tipScreen(lenU, yy);
    const ex = landX + vTip[0] * (yy - y1), eg = landG + vTip[1] * (yy - y1);
    const ax = lerp(ex, tp[0], w), ag = lerp(eg, tp[1], w);
    const tan = ribbon.tangentAt?.(lenU);
    // 착지 녹음(사용자 확정: 착지 → 눌림 → 짧게 녹아 사라지고 리본이 이어받음).
    // 반투명 U가 리본 시작 블롭 위에 오래 겹치지 않게: alpha는 가파르게, 그동안 U는 선단 진행 방향으로 끌리며 바닥 기준으로 납작해진다
    const lm = smooth(u / LANDMELT);
    const drag = lm * 0.22 * stroke;   // 선단 진행 방향으로 살짝 끌려 리본 몸통 쪽으로 늘어난다
    P.gx = ax + (tan ? tan.x : 1) * drag; P.gy = ag + TIP_INSET * stroke + (tan ? tan.y : 0) * drag; P.groundY = P.gy;
    const leanT = tan ? clamp(0.35 * (90 - tan.angle * 180 / Math.PI), -leanMax, leanMax) : 0;
    P.lean = lerp(preLean(vTip[0]), leanT, w);
    const flat = Math.max(lm, smooth(m));
    // 줄기가 가라앉아(세로 0.5) 바닥 그릇만 남고, 폭은 리본 굵기 그대로(+4%) → 둥근 캡과 같은 실루엣으로 겹친다
    P.sy = 1 - 0.5 * flat; P.sx = 1 + 0.04 * flat;
    // 알파: 녹음 앞 30%는 거의 그대로(형태 변화가 먼저 보이게) → 뒤에서 리본 캡이 이어받는다
    P.alpha = Math.min(1 - smooth(m), 1 - smooth((u - LANDMELT * 0.3) / (LANDMELT * 0.7)));
    // 폰 클램프 없음: 착지 직전부터 U 레이어를 리본(z 0)과 폰(z 2) 사이로 내린다(apply의 behind) → 리본처럼 폰 뒤로 녹아 든다
    P.shadow = 0.9 * P.alpha * (1 - 0.6 * w);
    return P;
  }
  // 투표폰 클램프: U 상자와 (돌린) 폰 실루엣의 간격 d(px)가 0이 되기 전에 alpha ≤ 0.3, 겹치면 0으로.
  // 착지 장면(눌림)은 보여야 하므로 착지 이후부터 0.05H에 걸쳐 클램프를 켠다(착지점이 폰 왼쪽 위 모서리에 붙어 있다 — 보고 참고)
  function phoneClamp(P, yy) {
    if (!phoneBox) return;
    const on = smooth((yy - y1) / (0.05 * H));
    if (on <= 0) return;
    const hh = P.h * P.sy / 2, hw = P.h * (U_SIZE.w / U_SIZE.h) * P.sx / 2;
    const ux = P.gx - phoneBox.cx, uy = (P.gy - hh) - (phoneBox.cy - yy);
    const c = Math.cos(phoneBox.a), s = Math.sin(phoneBox.a);
    const lx = ux * c + uy * s, ly = -ux * s + uy * c;               // 폰 로컬 좌표의 U 중심
    const ex = hw * Math.abs(c) + hh * Math.abs(s), ey = hw * Math.abs(s) + hh * Math.abs(c);   // U 상자의 로컬 반폭
    const dx = Math.abs(lx) - (phoneBox.hw + ex), dy = Math.abs(ly) - (phoneBox.hh + ey);
    const d = dx > 0 && dy > 0 ? Math.hypot(dx, dy) : Math.max(dx, dy);   // 음수 = 겹침 깊이
    const cap = d >= 0 ? 0.3 + 0.7 * smooth(d / (0.12 * H)) : 0.3 * (1 - smooth(-d / (0.05 * H)));
    P.alpha = Math.min(P.alpha, lerp(P.alpha, cap, on));
  }

  // ---------- 커튼(히어로 → 숨 고르기). CSS 변수만 쓰고, 값이 바뀔 때만 쓴다 ----------
  const setVar = (el, name, v) => el && el.style.setProperty(name, v);
  function curtain(yy) {
    const C = mobile ? CURTAIN.m : CURTAIN.d;
    const p = reducedMq.matches ? 0 : clamp((yy - 0.05 * H) / ((C.end - 0.05) * H));
    const s = 1 - C.s * easeOutCubic(p);
    const r = Math.round(C.r * clamp(p / 0.35));
    const ty = Math.round(C.y * H * p * 10) / 10;
    // .c-breath: 아치 바깥 배경도 히어로 shade와 같은 --c-d로 어두워진다(흰 틈 제거, 새 리스너 없이 여기서 함께 쓴다)
    cur = { s, ty, hy: -C.copyY * H * p };
    const key = `${p.toFixed(4)}|${mobile}`;
    if (key === curtainKey) return;
    curtainKey = key;
    setVar(stage, '--c-s', s.toFixed(4));
    setVar(stage, '--c-y', `${ty}px`);
    setVar(stage, '--c-r', `${r}px`);
    setVar(stage, '--seam-a', (0.92 * smooth(p)).toFixed(4));
    const d = (C.dark * p).toFixed(4);
    setVar(shade, '--c-d', d);
    setVar(breath, '--bd', d);   // 미등록 변수라 ::before가 상속
    setVar(orb, '--o-y', `${(C.orbY * H * p).toFixed(1)}px`);
    setVar(orb, '--o-s', (1 + C.orbS * p).toFixed(4));
    setVar(waves, '--wave-y', `${(-C.waveY * H * easeOutCubic(p)).toFixed(1)}px`);
    setVar(waves, '--wave-a', (1 - 0.22 * smooth(p)).toFixed(4));
    setVar(copy, '--h-y', `${(-C.copyY * H * p).toFixed(1)}px`);
  }

  // ---------- 적용 ----------
  function introOf(now) {
    if (introDone || reducedMq.matches) return { k: 1, a: 1 };
    const u = clamp((now - introT0) / 1100);
    if (u >= 1) { introDone = true; return { k: 1, a: 1 }; }
    return { k: lerp(0.55, 1, 1 - Math.exp(-u * 7) * Math.cos(u * 14)), a: clamp(u * 4) };
  }
  function apply(now = performance.now()) {
    if (!W) return;
    curtain(y);
    let P = pose(y);
    const I = introOf(now);
    idleW = 1; introRot = 0; introTiltZ = -0.12;
    if (intro) {
      const Q = intro.poseAt ? intro.poseAt(now) : null;
      if (!Q) P = { ...P, alpha: 0, shadow: 0 };   // hold: 오버레이 아래에서 숨김
      else {
        P = { ...P, gx: Q.gx, gy: Q.gy, h: Q.k * Ubase, sx: Q.sx, sy: Q.sy, lean: 0, alpha: 1, shadow: 0.9 * Q.idleW, groundY: undefined };
        idleW = Q.idleW; introRot = Q.rot; introTiltZ = Q.tiltZ;
      }
    }
    const idleK = reducedMq.matches ? 0 : 1 - smooth(y / (H * 0.12));
    // 커서 쏠림(히어로 홈에서만): 틸트와 같은 pointer 값으로 x ±2.5%W · y ±2%W
    const lookK = idleK * idleW;
    const gx = P.gx + pointer.x * W * 0.025 * lookK;
    const gy = P.gy + bobY * idleK * idleW + pointer.y * W * 0.02 * lookK;
    const k = (P.h / Ubase) * I.k;
    // 데스크톱은 착지 진입에서 압축을 준비하고 접점에서 한 번 최대가 된다.
    // 녹음 거리/알파는 그대로: 빠른 스크롤에도 시간 임펄스가 소멸 뒤로 밀리지 않는다.
    const landingPress = y < y1
      ? smooth((y - (y1 - H * 0.08)) / (H * 0.08))
      : 1 - smooth((y - y1) / (H * LANDPRESS));
    const pr = reducedMq.matches ? 0 : Math.max(mobile ? pressAt(now - pressT0) : landingPress, pressAt(now - tapT0));
    // 인트로 회전: GL이면 셰이더 메시가 y로 돈다(renderOnce). 폴백 SVG면 scaleX = cos(회전)으로 도는 것처럼
    const tapMs = now - tapT0;
    const tapLean = !reducedMq.matches && tapMs >= 0 && tapMs < 640
      ? -12 * Math.sin(tapMs / 1000 * Math.PI * 6) * Math.exp(-tapMs / 320) : 0;
    const sx = P.sx * (1 + 0.17 * pr) * (!glReady ? Math.cos(introRot + P.turn) : 1), sy = P.sy * (1 - 0.20 * pr);
    const alpha = P.alpha * I.a;
    // 데스크톱 착지 0.06H 전부터: U 레이어를 리본과 같은 층(폰 뒤)으로. 그 전엔 폰과 겹치지 않는다(경로상 실측)
    const behind = !mobile && !reducedMq.matches && !intro && y >= y1 - 0.06 * H;
    if (behind !== isBehind) { isBehind = behind; root.classList.toggle('is-behind', behind); }
    const canPlay = !reducedMq.matches && !intro && y <= H * 0.035 && alpha > 0.95;
    interactionReady = canPlay;
    if (playButton.disabled !== !canPlay) playButton.disabled = !canPlay;
    scrollTurn = P.turn || 0;
    gShift = P.gshift;
    const lean = P.lean + tapLean;
    const key = `${r1(gx)}|${r1(gy)}|${k.toFixed(3)}|${sx.toFixed(3)}|${sy.toFixed(3)}|${lean.toFixed(1)}|${P.turn.toFixed(3)}|${alpha.toFixed(3)}|${P.shadow.toFixed(2)}|${P.reveal.toFixed(2)}`;
    if (key !== lastKey) {
      lastKey = key;
      body.style.transform = `translate3d(${r1(gx - jw * 0.5)}px, ${r1(gy - jw * 0.862)}px, 0) rotate(${lean.toFixed(2)}deg) scale(${(sx * k).toFixed(3)}, ${(sy * k).toFixed(3)})`;
      body.style.opacity = alpha.toFixed(3);
      root.style.visibility = alpha < 0.004 ? 'hidden' : '';
      uAlpha = alpha;
      const gnd = P.groundY !== undefined ? P.groundY : P.gy;
      shadow.style.transform = `translate3d(${r1(gx)}px, ${r1(gnd + Ubase * k * 0.01)}px, 0) scale(${k.toFixed(3)}, ${k.toFixed(3)})`;
      shadow.style.opacity = (P.shadow * I.a).toFixed(3);
      ribbon?.setReveal?.(reducedMq.matches ? 1 : P.reveal);
    }
    // 폴백 SVG U: 하단 stop만 리본 시작색 쪽으로(three가 없을 때만)
    if (fbStop && !glReady) {
      const fk = (gShift / GSHIFT.to).toFixed(2);
      if (fk !== fbKey) { fbKey = fk; fbStop.setAttribute('stop-color', mixHex('#B99BF2', '#FF8178', +fk)); }
    }
    // 히어로 카피: U가 지나가기 전에 먼저 사라진다
    // 홈의 idle 이동은 제목 명도에 영향을 주지 않는다. 스크롤 경로가 글자에 접근하면 0까지 페이드한다.
    if (copy) {
      let op = reducedMq.matches ? 1 : 1 - smooth(y / (H * 0.32));
      if (!reducedMq.matches && y > 0 && op > 0 && copyBoxes.length) {
        const uh = P.h * sy, uw = uh * (U_SIZE.w / U_SIZE.h) * (sx / sy);
        const g = copyGap(P.gx, P.gy, uh, uw);
        op = Math.min(op, smooth((g - 20) / 10));
      }
      op = +op.toFixed(3);
      if (op !== copyOp) { copyOp = op; copy.style.opacity = op; }
    }
  }
  const mixHex = (a, b, t) => '#' + [1, 3, 5].map((i) => Math.round(lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), clamp(t))).toString(16).padStart(2, '0')).join('');

  // ---------- 스크롤 입력(scroll.js) ----------
  // 스크롤이 멈춰도 drawn이 수렴하는 동안 scroll.js가 계속 부른다 → 같은 y여도 apply(키 비교로 쓰기는 변할 때만)
  function setScroll(ny) {
    const now = performance.now();
    if (ny !== lastY) {
      const dt = Math.max(0.008, (now - lastSetT) / 1000);
      if (lastY >= 0) {
        velY = (ny - lastY) / dt;
        // 경계 통과는 '넘었는지'로 판정 → 빠른 스크롤로 한 프레임에 건너뛰어도 놓치지 않는다
        const down = ny > lastY;
        if ((lastY < y1) !== (ny < y1)) {
          wob = 1; swayV += (down ? 1 : -1) * 2.4;
          if (down && mobile) pressT0 = now;   // 착지 눌림 1회(시간 임펄스)
        }
        const em = y1 + AFTER.meltStart * H;
        if ((lastY < em) !== (ny < em)) { wob = Math.max(wob, 0.6); }
        wob = Math.max(wob, clamp(Math.abs(velY) / 4000, 0, 0.6));
      }
      lastSetT = now; moveT = now; lastY = ny; y = ny;
      if (introDone === false && ny > 40) introDone = true;
    }
    apply(now);
    wake();
  }
  function relayout() { lastKey = ''; curtainKey = ''; fbKey = ''; layout(); apply(); }

  // ---------- three / 렌더 ----------
  let THREE = null, renderer = null, scene = null, camera = null, ju = null, glReady = false;
  let dprBase = 1, dpr = 1, ema = 16;

  function sizeRenderer() {
    if (!renderer || !jw) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(Math.round(jw), Math.round(jw), false);
    if (glReady) renderOnce(performance.now());   // setSize가 캔버스를 비우므로 같은 프레임에 다시 그린다(빈 프레임 방지)
  }

  const idle = () => new Promise((res) => (window.requestIdleCallback ? requestIdleCallback(() => res(), { timeout: 1000 }) : setTimeout(res, 50)));
  const nextFrame = () => new Promise((res) => requestAnimationFrame(() => setTimeout(res, 0)));   // 이번 프레임 렌더 직후
  const mark = (name) => { try { performance.mark(name); } catch {} };
  // staged(인트로): idle을 기다리지 않고 바로 시작하되 단계마다 프레임을 나눈다.
  //   import는 즉시(네트워크), 무거운 단계(context·메시·setSize·compile·워밍 render)는 glNotBefore(로고 색 순환 구간) 이후,
  //   인트로가 pauseGL(true)하면(블롭 구간) 다음 단계에서 멈췄다가 풀리면 이어간다.
  async function bootGL(staged = false) {
    const gate = async (heavy) => {
      if (!staged) return;
      await nextFrame();
      for (;;) {
        if (glPause) { await glPause.p; continue; }
        const w = heavy ? glNotBefore - performance.now() : 0;
        if (w > 1) { await new Promise((res) => setTimeout(res, w)); continue; }
        return;
      }
    };
    try {
      // three 평가(모바일 수백 ms 한 덩어리)도 색 순환 구간으로: 받기는 head modulepreload가 이미 시작했다
      await gate(true);
      THREE = await import(THREE_URL);
      mark('three:imported');
      await gate(false);
      const { createJellyU } = await import('./jelly-u.js');
      await gate(true);
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' })
        || canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
      if (!gl) throw new Error('no webgl');
      renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true });
      renderer.setClearColor(0x000000, 0);
      dprBase = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
      dpr = dprBase;
      await gate(true);
      scene = new THREE.Scene();
      const half = (U_SIZE.h * 1.38) / 2;
      camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 20);
      camera.position.set(0, 0, 8);
      ju = createJellyU(THREE, { coarse, colors: readBrandColors() });
      scene.add(ju.holder);
      if (reducedMq.matches) { ju.uniforms.uBreath.value = 0; ju.spinner.rotation.y = -0.28; }
      await gate(true);
      sizeRenderer();
      // 셰이더 선컴파일: 첫 렌더의 콜드 컴파일(수백 ms long task)이 스크롤 중에 걸리지 않게 유휴 시간에 미리 한다.
      // compileAsync(KHR_parallel_shader_compile)가 있으면 메인 스레드를 막지 않는다. 그동안 폴백 SVG U가 보인다
      if (staged) await gate(true); else await idle();
      if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera);
      mark('gl:compiled');
      if (staged) await gate(true); else await idle();
      glReady = true;
      renderOnce(performance.now());   // 워밍 render(인트로 중이면 숨긴 상태에서 1회)
      mark('gl:warm');
      root.classList.add('is-gl');
      setTimeout(() => root.classList.add('is-gl-done'), 450);
      wake();
    } catch (err) {
      glReady = false;   // 폴백 SVG U가 그대로 남는다(pose는 계속 동작)
      console.info('[jelly] WebGL 폴백:', err && err.message);
    }
  }

  function renderOnce(now) {
    if (!glReady) return;
    const t = now / 1000, U = ju.uniforms;
    U.uTime.value = t; U.uWob.value = wob; U.uSway.value = sway;
    if (U.uGShift) U.uGShift.value = reducedMq.matches ? 0 : gShift;
    if (U.uTint) { U.uTint.value.set(tint.out[0], tint.out[1], tint.out[2]); U.uTintK.value = tint.outK; }
    if (!reducedMq.matches) {
      // idle(숨쉬는 좌우 흔들림·커서 틸트)은 인트로 착지 동안 0→1로 서서히, 인트로 회전(2π→0)은 그 위에 더한다
      ju.spinner.rotation.y = (Math.sin(t * 0.55) * 0.30 + pointer.x * 0.35) * idleW + introRot + scrollTurn;
      ju.tilt.rotation.x = 0.04 + pointer.y * 0.12 * idleW;
      ju.tilt.rotation.z = introTiltZ;
    }
    renderer.render(scene, camera);
  }

  // ---------- 물들임(시간 기준). 진행 중이면 true(tick의 moving 조건) ----------
  const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  function tintStep(now, dt) {
    const T = tint;
    const a = 1 - Math.exp(-dt / 0.22);
    let busy = false;
    let fk = 0;
    if (T.flash) {
      const t = now - T.flash.t0;
      if (t >= 0) {
        if (!T.flash.hit) {   // 색점이 U에 닿는 순간: 출렁임 0.3s + 바탕색을 이 색 25%로(교차)
          T.flash.hit = true;
          if (T.k < 0.01) T.col = T.flash.col.slice();
          T.tCol = T.flash.col; T.tK = 0.25;
          wob = Math.max(wob, 0.7); swayV += 1.1;
        }
        fk = t < 300 ? 0.75 * easeOutCubic(t / 300) : lerp(0.75, 0.25, smooth((t - 300) / 500));
        if (t > 800) T.flash = null;
      }
      busy = true;
    }
    if (T.tCol) for (let i = 0; i < 3; i++) T.col[i] = lerp(T.col[i], T.tCol[i], a);
    T.k = lerp(T.k, T.tK, a);
    if (Math.abs(T.k - T.tK) < 0.002) T.k = T.tK; else busy = true;
    if (T.tCol && Math.abs(T.col[0] - T.tCol[0]) + Math.abs(T.col[1] - T.tCol[1]) + Math.abs(T.col[2] - T.tCol[2]) > 0.004) busy = true;
    let col = T.col, k = Math.max(T.k, fk);
    if (T.prev) {
      const t = now - T.prev.t0;
      const e = t < 150 ? easeOutCubic(t / 150) : t < 700 ? 1 : 1 - smooth((t - 700) / 300);
      if (t > 1000) T.prev = null;
      else {
        col = (k > 0.004 ? col : T.prev.col).map((c, i) => lerp(c, T.prev.col[i], e));
        k = lerp(k, 0.8, e);
        busy = true;
      }
    }
    T.out = col; T.outK = k * T.rel;
    return busy;
  }

  // ---------- 루프 ----------
  let raf = 0, lastT = 0, lastRender = 0, prevTick = 0;
  const running = () => !document.hidden && (uAlpha > 0.004 || !introDone) && !reducedMq.matches;   // 등장 중(alpha 0에서 시작)에도 돈다
  function wake() { if (!raf && running()) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }

  function tick(now) {
    raf = 0;
    if (!running()) return;
    const introLive = !introDone || !!intro;
    const tinting = tintStep(now, Math.min(0.05, (now - lastT) / 1000));
    const moving = introLive || tinting || now - pressT0 < PRESS_MS || now - tapT0 < PRESS_MS || now - moveT < 220 || Math.abs(sway) > 0.004 || Math.abs(swayV) > 0.03 || wob > 0.012 || now - pointer.lt < 400;
    if (!moving && now - lastRender < 32) { raf = requestAnimationFrame(tick); return; }   // 정지: 30fps
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    // 스프링: 스크롤 속도에 끌려 쏠렸다가 출렁이며 돌아온다
    const target = clamp(-velY * 0.00022, -0.6, 0.6) * (now - moveT < 220 ? 1 : 0);
    swayV += (-120 * (sway - target) - 7 * swayV) * dt;
    sway += swayV * dt;
    wob *= Math.exp(-dt * 3.2);
    if (now - moveT > 220) velY *= Math.exp(-dt * 8);
    // 커서 추종: quickTo(0.6s)류 — 시간상수 0.2s(0.6s에 95%)
    pointer.x = lerp(pointer.x, pointer.tx, 1 - Math.exp(-dt * 5));
    pointer.y = lerp(pointer.y, pointer.ty, 1 - Math.exp(-dt * 5));
    bobY = Math.sin(now / 1000 * 1.3) * H * 0.006;   // 호버 밥(히어로 홈에서만 보이도록 apply에서 idleK를 곱한다)
    apply(now);
    renderOnce(now);
    lastRender = now;
    if (moving && glReady && now >= dprHoldUntil) {   // adaptDpr(인트로 중·종료 +500ms까지 정지: setSize가 캔버스를 비우고 재할당한다)
      ema = ema * 0.92 + (now - (prevTick || now)) * 0.08;
      if (ema > 24 && dpr > 0.8) { dpr = Math.max(0.8, dpr * 0.85); sizeRenderer(); ema = 16; }
      else if (ema < 14 && dpr < dprBase) { dpr = Math.min(dprBase, dpr * 1.08); sizeRenderer(); }
    }
    prevTick = now;
    raf = requestAnimationFrame(tick);
  }

  // 포인터: 마우스만(터치는 스크롤과 충돌). 위치 → 틸트, 속도 → 스웨이 킥
  function onPointer(e) {
    if (e.pointerType !== 'mouse' || reducedMq.matches) return;
    const nx = e.clientX / innerWidth * 2 - 1, ny = e.clientY / innerHeight * 2 - 1;
    const now = performance.now();
    if (pointer.lt) {
      const vx = (nx - pointer.lx) / Math.max(0.008, (now - pointer.lt) / 1000);
      swayV += clamp(vx * 0.35, -2, 2);
      wob = Math.max(wob, clamp(Math.abs(vx) * 0.25, 0, 0.5));
    }
    pointer.lx = nx; pointer.lt = now; pointer.tx = nx; pointer.ty = ny;
    wake();
  }
  addEventListener('pointermove', onPointer, { passive: true });
  function playJelly(clientX = null, clientY = null) {
    const now = performance.now();
    if (!interactionReady || now - lastTap < 620) return;
    lastTap = now;
    tapT0 = now;
    const hit = playButton.getBoundingClientRect();
    const ox = clientX == null ? 0.5 : clamp((clientX - hit.left) / Math.max(1, hit.width));
    const oy = clientY == null ? 0.5 : clamp((clientY - hit.top) / Math.max(1, hit.height));
    playButton.style.setProperty('--spark-x', `${(ox * 100).toFixed(1)}%`);
    playButton.style.setProperty('--spark-y', `${(oy * 100).toFixed(1)}%`);
    wob = Math.max(wob, 1.25);
    swayV += 1.7;
    playButton.classList.remove('is-playing');
    void playButton.offsetWidth;
    playButton.classList.add('is-playing');
    wake();
  }
  // 버튼 hit-test가 다른 레이어의 stacking context에 막혀도 U 위치에서 탭을 안정적으로 인식한다.
  // 포인터를 눌렀다가 스크롤한 경우는 10px 이동 기준으로 걸러 세로 스크롤을 보존한다.
  const onPlayPointerDown = (e) => {
    if (!interactionReady || (e.target instanceof Element && e.target.closest('a,button,input,textarea,select,[role="button"]') && !playButton.contains(e.target))) return;
    const r = playButton.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
    pendingPointerTap = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPlayPointerUp = (e) => {
    const p = pendingPointerTap;
    if (!p || p.id !== e.pointerId) return;
    pendingPointerTap = null;
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) <= 10) playJelly(e.clientX, e.clientY);
  };
  const onPlayPointerCancel = () => { pendingPointerTap = null; };
  addEventListener('pointerdown', onPlayPointerDown, { capture: true, passive: true });
  addEventListener('pointerup', onPlayPointerUp, { capture: true, passive: true });
  addEventListener('pointercancel', onPlayPointerCancel, { capture: true, passive: true });
  playButton.addEventListener('click', (e) => { if (e.detail === 0) playJelly(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

  // 리사이즈(stage 크기 변화): rAF로 묶어 다시 레이아웃
  let rz = 0;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { cancelAnimationFrame(rz); rz = requestAnimationFrame(relayout); }) : null;
  ro?.observe(stage);
  mobileMq.addEventListener?.('change', relayout);
  reducedMq.addEventListener?.('change', () => { relayout(); wake(); });

  layout();
  apply();
  wake();

  // three는 load → idle 뒤에 받는다(LCP·초기 스크립트 경합 회피). 폴백 U가 먼저 보인다.
  // 인트로 재생 중이면 지금 바로 단계별로(무거운 단계는 로고 색 순환 구간 = 시작 +0.7s(모바일 +0.4s)부터, head가 three를 미리 받아 둔다)
  if (introOn) {
    glNotBefore = performance.now() + (mobileMq.matches ? 400 : 700);
    bootGL(true);
  } else {
    const start = () => (window.requestIdleCallback ? requestIdleCallback(() => bootGL(false), { timeout: 2500 }) : setTimeout(() => bootGL(false), 400));
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  }

  // 인트로(js/intro.js) 제어면. 인트로가 없으면 쓰이지 않는다
  const introApi = {
    get glReady() { return glReady; },
    metrics: () => ({ W, H, Ubase }),
    home: () => ({ gx: kf[0] ? kf[0].x : W / 2, gy: kf[0] ? kf[0].g : H * 0.62, k: (kf[0] ? kf[0].h : UhH) / (Ubase || 1) }),
    // 교체: poseAt(now) -> { gx, gy(U 바닥), k(Ubase 배율), sx, sy, rot, tiltZ, idleW }. 같은 프레임에 그려 빈 캔버스 프레임이 없게
    play(poseAt) {
      intro = { poseAt };
      lastKey = '';
      const now = performance.now();
      apply(now);
      renderOnce(now);
      wake();
    },
    kick(v = 1) { wob = Math.max(wob, v); swayV += 0.8; wake(); },   // 착지 출렁임(기존 uWob 임펄스)
    end() {
      if (!intro) return;
      intro = null;
      lastKey = '';
      dprHoldUntil = performance.now() + 500;
      apply();
      wake();
    },
    // 블롭 구간: GL 부팅 단계 진행 정지(진행 중인 단계 다음에서 멈춤) / 재개
    pauseGL(on) {
      if (on && !glPause) { let res; const p = new Promise((r) => { res = r; }); glPause = { p, res }; }
      else if (!on && glPause) { const g = glPause; glPause = null; g.res(); }
    },
  };

  // 원판 구간(js/breath.js) 제어면: 상태 대입 + wake만(탭 INP). 보간·uniform 쓰기는 tick
  const tintApi = {
    absorb(hex, delay = 0) { tint.flash = { col: hexRgb(hex), t0: performance.now() + delay, hit: false }; wake(); },
    base(hex) {   // 흡수 상태가 바뀜(되감기·건너뛰기): 깜빡임 없이 바탕색만
      tint.flash = null;
      if (hex) { tint.tCol = hexRgb(hex); if (tint.k < 0.01) tint.col = tint.tCol.slice(); tint.tK = 0.25; } else tint.tK = 0;
      wake();
    },
    preview(hex) { tint.prev = { col: hexRgb(hex), t0: performance.now() }; wob = Math.max(wob, 0.4); swayV += 0.6; wake(); },
    release(k) { if (k !== tint.rel) { tint.rel = k; wake(); } },
  };

  const api = {
    setScroll, relayout, intro: introApi, tint: tintApi,
    breathU: () => breathU,
    stats() {
      return { calls: renderer?.info.render.calls ?? 0, triangles: renderer?.info.render.triangles ?? 0, dpr, ema: +ema.toFixed(1), canvas: Math.round(jw), gl: glReady };
    },
    info() { return { phoneBox, exposeX, exposeDoc, y1, landDoc, landX, landG, H, W, launchLen, stroke, UhF, UhH, vTip, kf: kf.map((k) => ({ y: k.y, x: k.x, g: k.g, v: k.v })) }; },
    pose: (yy) => pose(yy),
    destroy() { ro?.disconnect(); removeEventListener('pointermove', onPointer); removeEventListener('pointerdown', onPlayPointerDown, true); removeEventListener('pointerup', onPlayPointerUp, true); removeEventListener('pointercancel', onPlayPointerCancel, true); cancelAnimationFrame(raf); ju?.dispose(); renderer?.dispose(); },
  };
  if (dev.get('jelly') === '1') window.__jelly = api;   // 디버그: 렌더 통계·좌표
  return api;
}
