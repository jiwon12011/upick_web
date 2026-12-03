import { dev } from './dev.js';
// 히어로 소형 물리: 칩 3개가 로고·서로와 부딪히면 살짝 튕기고, 로고 글자는 호버/탭에 "통-팅" 한다.
//
// 소유권(GSAP와 겹치지 않게): 이 모듈은 GSAP가 쓰는 transform을 건드리지 않고, 안쪽 요소에
// CSS 개별 속성(translate / rotate / scale)만 쓴다.
//   칩   : .c-chip__box   (칩 자체=인트로·float, .c-chip__fx=스크롤 scrub 이 쓴다)
//   글자 : .c-logo__ch > svg (글자 span=인트로·hop, .c-logo__zoom=스크롤 확대 가 쓴다)
// rAF 루프는 하나. 움직임이 가라앉으면 스스로 잠들고(레이아웃 읽기 없음), 화면 밖·탭 숨김·스크롤 전환 중엔 깨어나지 않는다.
// reduced-motion이면 마운트하지 않는다(정지).

// ---------- 튜닝 상수 ----------
const T = {
  CHIP_W: 4.2,          // 칩이 제자리로 돌아오는 스프링 각진동수(rad/s) — 작을수록 느긋
  CHIP_Z: 0.28,         // 감쇠비 — 작을수록 더 통통 튄다
  REST: 0.6,            // 반발계수 e (충돌 후 되튀는 비율)
  SQUASH_MAX: 0.12,     // 충돌 찌그러짐 최대(12%)
  SQUASH_W: 22, SQUASH_Z: 0.25,
  TILT_MAX: 6,          // 충돌 시 칩 기울기 최대(deg)
  TILT_K: 0.001,        // 접촉 레버 × 충격 -> 각속도
  PTR_R: 72,            // 포인터 반발 반경(px, 칩 표면 기준)
  PTR_F: 2600,          // 포인터 반발 가속(px/s²)
  POKE: 420,            // 탭/클릭 시 칩이 밀리는 속도(px/s)
  AMB_MIN: 2800, AMB_MAX: 5200,  // 자동 부딪힘 간격(ms)
  AMB_REACH: 120,       // 이 거리(px) 안의 이웃에게만 자동으로 다가간다
  INTRO_GATE: 3200,     // 인트로(낙하) 끝나기 전엔 시작하지 않는다(ms)
  L_W: 16, L_Z: 0.22,   // 글자 스프링(통-팅)
  L_COOL: 280,          // 글자별 재발동 쿨다운(ms)
  L_SQUASH: -0.08,      // 호버 순간 눌림(scaleY 증감)
  L_POP: 2.6,           // 눌림 뒤 튀어오르는 속도
  L_HOP: 70,            // 위로 뜨는 초기 속도(px/s)
  L_TILT: 55,           // 기울기 초기 각속도(deg/s)
  L_NUDGE: 0.13,        // 칩 충돌 -> 글자 밀림(충돌속도 × 계수)
  SCROLL_OFF: 24,       // 이 스크롤(px) 넘으면 전환 중 — 상호작용 정지
};
// 고정 스텝: 정밀 포인터는 120Hz, 터치(coarse) 기기는 60Hz — 스프링 ωdt ≤ 0.4라 둘 다 안정, 체감 동일
const DT = matchMedia('(pointer: coarse)').matches ? 1 / 60 : 1 / 120;
const MAX_STEPS = 2;  // 프레임당 서브스텝 상한(느린 프레임에서 스텝이 몰려 더 느려지는 악순환 방지)

// ---------- 글자 충돌 도형(로고 viewBox 648.26×318.54 좌표, 캡슐 = 선분+반지름) ----------
// [x1,y1,x2,y2,r]  — 원은 선분 길이 0
const VBW = 648.26, VBH = 318.54;
const LETTERS = [
  { id: 'u', cx: 76.9, bottom: 220.1, prims: [[118, 78.8, 118, 78.8, 24.4], [36, 115, 36, 170, 24.6], [36, 170, 60, 195, 24.6], [60, 195, 94, 195, 24.6], [94, 195, 118, 170, 24.6], [118, 170, 118, 115, 24.6]] },
  { id: 'p', cx: 225.5, bottom: 313, prims: [[181.5, 154, 181.5, 291, 22], [225.5, 154.4, 225.5, 154.4, 65.9]] },
  { id: 'i', cx: 332.8, bottom: 220.3, prims: [[332.8, 55, 332.8, 55, 22], [332.8, 110.5, 332.8, 198.3, 22]] },
  { id: 'c', cx: 430.9, bottom: 220.3, prims: [[431, 154.4, 431, 154.4, 63]] },
  { id: 'k', cx: 571.5, bottom: 220.3, prims: [[528, 27.5, 528, 198.3, 22], [565, 150, 615, 105, 15.5], [560, 170, 615, 200, 15.5]] },
];

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// 점 (px,py)에서 선분 (ax,ay)-(bx,by)에 가장 가까운 점
function closest(px, py, ax, ay, bx, by, out) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1) : 0;
  out.x = ax + dx * t; out.y = ay + dy * t;
}

// stage 기준 좌표를 레이아웃 transform 없이 읽는다
function rel(node, stage) {
  let x = 0, y = 0, n = node;
  while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

export function mountHeroPhysics() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const stage = document.querySelector('[data-hero-stage]');
  const logo = document.querySelector('[data-logo]');
  if (!stage || !logo || reduced.matches) return null;

  const letterEls = LETTERS.map((l) => logo.querySelector(`[data-ch="${l.id}"] svg`));
  const boxes = Array.from(stage.querySelectorAll('[data-chip]')).map((c) => ({ chip: c, el: c.querySelector('.c-chip__box') }));
  if (letterEls.some((e) => !e) || boxes.some((b) => !b.el)) return null;

  // ---- 상태 ----
  const chips = boxes.map(({ chip, el }) => ({
    chip, el, m: 1, rot: 0, circles: [], home: { x: 0, y: 0 },
    qx: 0, qy: 0, vx: 0, vy: 0,             // 홈 기준 위치 오프셋·속도
    sq: 0, sqv: 0, nlx: 0, nly: 1,           // 찌그러짐(스프링)·충돌 법선(칩 로컬)
    tilt: 0, tiltv: 0,                       // 기울기(deg)
    amb: null, lastKey: '',
  }));
  const letters = LETTERS.map((l, i) => ({
    ...l, el: letterEls[i], y: 0, vy: 0, x: 0, vx: 0, s: 0, vs: 0, a: 0, va: 0, last: -1e9, lastKey: '',
    prims: [], // px 좌표는 layout()이 채운다
  }));
  letters.forEach((l) => { l.el.style.transformOrigin = `${(l.cx / VBW * 100).toFixed(2)}% ${(l.bottom / VBH * 100).toFixed(2)}%`; });

  let L = { x: 0, y: 0, s: 1 };
  let safeTop = 0;   // 네비 하단 + 28px (stage 좌표, layout()이 읽음)
  let stageRect = null, rectDirty = true;
  let ptr = { x: -1e4, y: -1e4, on: false, type: 'mouse' };
  let hoverIdx = -1;
  let running = false, raf = 0, last = 0, acc = 0, ambTimer = 0;
  let visible = true, ready = false;
  const mountedAt = performance.now();
  const tmp = { x: 0, y: 0 };

  // ---- 레이아웃(리사이즈 때만 읽는다) ----
  function layout() {
    const lr = rel(logo, stage);
    const nav = document.querySelector('.c-nav');
    safeTop = nav ? Math.max(0, nav.getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 28) : 0;
    L = { x: lr.x, y: lr.y, s: lr.w / VBW };
    letters.forEach((l) => { l.prims = l.prims0.map(([x1, y1, x2, y2, r]) => [L.x + x1 * L.s, L.y + y1 * L.s, L.x + x2 * L.s, L.y + y2 * L.s, r * L.s]); });
    chips.forEach((c) => {
      const r = rel(c.chip, stage);
      // 칩은 음수 margin으로 중심 정렬(transform은 회전만) -> 중심 = 박스 왼쪽 위 + 반폭/반높이
      c.home = { x: r.x + r.w / 2, y: r.y + r.h / 2 };
      c.rot = (parseFloat(getComputedStyle(c.chip).getPropertyValue('--r')) || 0) * Math.PI / 180;
      const rad = Math.min(r.w, r.h) / 2, half = (Math.max(r.w, r.h) - 2 * rad) / 2;
      const n = half < 1 ? 1 : Math.ceil(half * 2 / (rad * 1.0)) + 1;
      c.circles = [];
      for (let k = 0; k < n; k++) {
        const lx = n === 1 ? 0 : -half + (2 * half * k) / (n - 1);
        c.circles.push({ x: lx * Math.cos(c.rot), y: lx * Math.sin(c.rot), r: rad });
      }
      c.m = 0.7 + (r.w * r.h) / (rad * rad * 8);   // 큰 칩일수록 조금 무겁다
      // 홈 겹침 허용(slack): CSS가 칩을 글자에 일부러 살짝 걸쳐 둔다(로고 뒤층에 '기댄' 자세).
      // 홈에서 이미 겹친 깊이만큼은 충돌로 치지 않아야 홈=정지 상태가 된다(아니면 스프링과 밀어내기가 영원히 싸운다).
      for (const k of c.circles) {
        const px = c.home.x + k.x, py = c.home.y + k.y;
        k.slack = letters.map((l) => l.prims.map((p) => {
          closest(px, py, p[0], p[1], p[2], p[3], tmp);
          return Math.max(0, k.r + p[4] - Math.hypot(px - tmp.x, py - tmp.y) + 0.5);
        }));
      }
    });
    // 자동 부딪힘 후보: 홈 자세에서 가장 가까운 상대(글자 또는 다른 칩)와 방향·거리
    chips.forEach((c, i) => {
      let best = { gap: 1e9, dx: 0, dy: 1 };
      for (const k of c.circles) {
        const px = c.home.x + k.x, py = c.home.y + k.y;
        for (let li = 0; li < letters.length; li++) for (let pi = 0; pi < letters[li].prims.length; pi++) {
          const p = letters[li].prims[pi];
          closest(px, py, p[0], p[1], p[2], p[3], tmp);
          const d = Math.hypot(px - tmp.x, py - tmp.y) || 1e-3, gap = d - k.r - p[4] + k.slack[li][pi];   // 기댄 글자는 gap≈0 → 자동 부딪힘이 '톡' 수준
          if (gap < best.gap) best = { gap, dx: (tmp.x - px) / d, dy: (tmp.y - py) / d };
        }
        chips.forEach((o, j) => { if (j === i) return; for (const k2 of o.circles) {
          const qx = o.home.x + k2.x, qy = o.home.y + k2.y, d = Math.hypot(qx - px, qy - py), gap = d - k.r - k2.r;
          if (gap < best.gap) best = { gap, dx: (qx - px) / d, dy: (qy - py) / d };
        } });
      }
      c.amb = best.gap <= T.AMB_REACH ? best : null;
    });
    rectDirty = true;
  }
  letters.forEach((l, i) => { l.prims0 = LETTERS[i].prims; });

  // ---- 시뮬레이션 ----
  const wC = T.CHIP_W, kC = wC * wC, cC = 2 * T.CHIP_Z * wC;
  const wL = T.L_W, kL = wL * wL, cL = 2 * T.L_Z * wL;

  function kickLetter(l, now, dir) {
    if (now - l.last < T.L_COOL) return;
    l.last = now;
    l.s = T.L_SQUASH; l.vs = T.L_POP;
    l.vy = -T.L_HOP; l.va = T.L_TILT * dir;
    wake();
  }

  function impactLetter(l, nx, ny, speed) {   // (nx,ny): 글자 -> 칩 방향
    const k = Math.min(speed, 700) * T.L_NUDGE;
    l.vx -= nx * k; l.vy -= ny * k;
    l.vs += Math.min(speed, 700) * 0.002;
    l.va += (nx > 0 ? 1 : -1) * Math.min(speed, 700) * 0.03;
  }

  function impactChip(c, nx, ny, speed, lx, ly) {   // (nx,ny): 칩 쪽으로 향하는 법선, (lx,ly): 중심 기준 접촉 레버
    c.sq = Math.max(c.sq, Math.min(T.SQUASH_MAX, 0.04 + speed / 3600));
    // 법선을 칩 로컬로 (칩 회전 -rot)
    const co = Math.cos(-c.rot), si = Math.sin(-c.rot);
    c.nlx = nx * co - ny * si; c.nly = nx * si + ny * co;
    c.tiltv += (lx * ny - ly * nx) * speed * T.TILT_K * (180 / Math.PI) * 0.6;
  }

  function stepSim(dt, now, active) {
    // 포인터 반발 + 스프링
    for (const c of chips) {
      let ax = -kC * c.qx - cC * c.vx, ay = -kC * c.qy - cC * c.vy;
      if (active && ptr.on && ptr.type !== 'touch') {
        let bd = 1e9, bx = 0, by = 0;
        for (const k of c.circles) {
          const cx = c.home.x + c.qx + k.x, cy = c.home.y + c.qy + k.y;
          const d = Math.hypot(cx - ptr.x, cy - ptr.y) - k.r;
          if (d < bd) { bd = d; bx = cx - ptr.x; by = cy - ptr.y; }
        }
        if (bd < T.PTR_R) {
          const f = (1 - Math.max(bd, 0) / T.PTR_R) ** 2 * T.PTR_F / c.m, n = Math.hypot(bx, by) || 1;
          ax += bx / n * f; ay += by / n * f;
        }
      }
      c.vx += ax * dt; c.vy += ay * dt; c.qx += c.vx * dt; c.qy += c.vy * dt;
      // 찌그러짐·기울기 스프링
      c.sqv += (-T.SQUASH_W * T.SQUASH_W * c.sq - 2 * T.SQUASH_Z * T.SQUASH_W * c.sqv) * dt; c.sq += c.sqv * dt;
      c.tiltv += (-100 * c.tilt - 2 * 0.3 * 10 * c.tiltv) * dt; c.tilt = clamp(c.tilt + c.tiltv * dt, -T.TILT_MAX, T.TILT_MAX);
    }
    // 칩 × 글자
    for (const c of chips) {
      for (const k of c.circles) {
        for (let li = 0; li < letters.length; li++) {
          const prims = letters[li].prims;
          for (let pi = 0; pi < prims.length; pi++) {
            const p = prims[pi];
            const cx = c.home.x + c.qx + k.x, cy = c.home.y + c.qy + k.y;
            closest(cx, cy, p[0], p[1], p[2], p[3], tmp);
            const dx = cx - tmp.x, dy = cy - tmp.y, d = Math.hypot(dx, dy) || 1e-3, pen = k.r + p[4] - d - k.slack[li][pi];
            if (pen <= 0) continue;
            const nx = dx / d, ny = dy / d;
            c.qx += nx * pen; c.qy += ny * pen;
            const vn = c.vx * nx + c.vy * ny;
            if (vn < 0) {
              c.vx -= (1 + T.REST) * vn * nx; c.vy -= (1 + T.REST) * vn * ny;
              if (-vn > 30) { impactChip(c, nx, ny, -vn, k.x, k.y); impactLetter(letters[li], nx, ny, -vn); }
            }
          }
        }
      }
    }
    // 칩 × 칩
    for (let i = 0; i < chips.length; i++) for (let j = i + 1; j < chips.length; j++) {
      const a = chips[i], b = chips[j];
      for (const ka of a.circles) for (const kb of b.circles) {
        const ax = a.home.x + a.qx + ka.x, ay = a.home.y + a.qy + ka.y, bx = b.home.x + b.qx + kb.x, by = b.home.y + b.qy + kb.y;
        const dx = ax - bx, dy = ay - by, d = Math.hypot(dx, dy) || 1e-3, pen = ka.r + kb.r - d;
        if (pen <= 0) continue;
        const nx = dx / d, ny = dy / d, ia = 1 / a.m, ib = 1 / b.m, s = ia + ib;
        a.qx += nx * pen * ia / s; a.qy += ny * pen * ia / s; b.qx -= nx * pen * ib / s; b.qy -= ny * pen * ib / s;
        const vn = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (vn < 0) {
          const J = -(1 + T.REST) * vn / s;
          a.vx += J * ia * nx; a.vy += J * ia * ny; b.vx -= J * ib * nx; b.vy -= J * ib * ny;
          if (-vn > 30) { impactChip(a, nx, ny, -vn, ka.x, ka.y); impactChip(b, -nx, -ny, -vn, kb.x, kb.y); }
        }
      }
    }
    // 상단 안전 구역: 칩은 고정 네비 아래(+28px)로 들어가지 않는다(홈 위치는 CSS가 보장, 여기선 튕김·포인터 범위)
    for (const c of chips) {
      let top = 1e9;
      for (const k of c.circles) top = Math.min(top, c.home.y + k.y - k.r);
      if (top + c.qy < safeTop) { c.qy = safeTop - top; if (c.vy < 0) c.vy = 0; }
    }
    // 글자 스프링
    for (const l of letters) {
      l.vy += (-kL * l.y - cL * l.vy) * dt; l.y += l.vy * dt;
      l.vx += (-kL * l.x - cL * l.vx) * dt; l.x += l.vx * dt;
      l.vs += (-kL * l.s - cL * l.vs) * dt; l.s += l.vs * dt;
      l.va += (-kL * l.a - cL * l.va) * dt; l.a += l.va * dt;
    }
  }

  // 정지 판정: 칩 0.3px·2px/s 이하면 잠든다(서브픽셀 감쇠 꼬리를 몇 초씩 rAF로 돌지 않게)
  function atRest() {
    for (const c of chips) if (c.qx * c.qx + c.qy * c.qy > 0.09 || c.vx * c.vx + c.vy * c.vy > 4 || Math.abs(c.sq) > 0.002 || Math.abs(c.tilt) > 0.05 || Math.abs(c.sqv) > 0.02) return false;
    for (const l of letters) if (Math.abs(l.y) > 0.02 || Math.abs(l.vy) > 0.5 || Math.abs(l.x) > 0.02 || Math.abs(l.s) > 0.001 || Math.abs(l.vs) > 0.02 || Math.abs(l.a) > 0.05 || Math.abs(l.va) > 0.5) return false;
    return true;
  }

  // 값이 바뀐 요소만 스타일을 쓴다(개별 transform 속성 = GSAP transform과 합성)
  function render() {
    for (const c of chips) {
      // 월드 오프셋 -> 칩 로컬(칩이 --r 회전해 있음)
      const co = Math.cos(-c.rot), si = Math.sin(-c.rot);
      const lx = c.qx * co - c.qy * si, ly = c.qx * si + c.qy * co;
      const sx = 1 - c.sq * c.nlx * c.nlx + c.sq * 0.6 * c.nly * c.nly, sy = 1 - c.sq * c.nly * c.nly + c.sq * 0.6 * c.nlx * c.nlx;
      const key = `${lx.toFixed(2)}|${ly.toFixed(2)}|${c.tilt.toFixed(2)}|${sx.toFixed(3)}|${sy.toFixed(3)}`;
      if (key === c.lastKey) continue;
      c.lastKey = key;
      c.el.style.translate = `${lx.toFixed(2)}px ${ly.toFixed(2)}px`;
      c.el.style.rotate = `${c.tilt.toFixed(2)}deg`;
      c.el.style.scale = `${sx.toFixed(3)} ${sy.toFixed(3)}`;
    }
    for (const l of letters) {
      const sy = 1 + l.s, sx = 1 - l.s * 0.5;
      const key = `${l.x.toFixed(2)}|${l.y.toFixed(2)}|${l.a.toFixed(2)}|${sx.toFixed(3)}|${sy.toFixed(3)}`;
      if (key === l.lastKey) continue;
      l.lastKey = key;
      l.el.style.translate = `${l.x.toFixed(2)}px ${l.y.toFixed(2)}px`;
      l.el.style.rotate = `${l.a.toFixed(2)}deg`;
      l.el.style.scale = `${sx.toFixed(3)} ${sy.toFixed(3)}`;
    }
  }

  function layers(on) {   // 움직이는 동안만 합성 레이어로 승격
    const v = on ? 'transform' : '';
    chips.forEach((c) => { c.el.style.willChange = v; });
    letters.forEach((l) => { l.el.style.willChange = v; });
  }

  function interactive() { return ready && visible && !document.hidden && window.scrollY <= T.SCROLL_OFF; }

  function tick(t) {
    raf = 0;
    if (!running) return;
    const dt = Math.min(0.033, (t - last) / 1000 || DT); last = t;
    acc += dt;
    const active = interactive();
    const steps = Math.floor(acc / DT);
    if (steps > MAX_STEPS) {
      // 밀린 시간은 버리지 않고 2스텝에 나눠 담는다(dt ≤ 33ms 상한이라 스텝 ≤ ~20ms, 슬로모션 없이 그대로 진행)
      const h = acc / MAX_STEPS;
      for (let i = 0; i < MAX_STEPS; i++) stepSim(h, t, active);
      acc = 0;
    } else {
      for (let i = 0; i < steps; i++) stepSim(DT, t, active);
      acc -= steps * DT;
    }
    render();
    if (!active && atRest()) return sleep();
    if (active && atRest() && !(ptr.on && ptr.type !== 'touch')) return sleep();
    raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (running || !interactive()) return;
    running = true; last = performance.now(); acc = 0; layers(true);
    raf = requestAnimationFrame(tick);
  }
  function sleep() {
    running = false; cancelAnimationFrame(raf); raf = 0;
    layers(false);
  }

  // ---- 포인터 ----
  function toStage(e) {
    if (rectDirty || !stageRect) { stageRect = stage.getBoundingClientRect(); rectDirty = false; }
    ptr.x = e.clientX - stageRect.left; ptr.y = e.clientY - stageRect.top; ptr.type = e.pointerType || 'mouse';
  }
  function letterAt(x, y) {
    for (let i = 0; i < letters.length; i++) for (const p of letters[i].prims) {
      closest(x, y, p[0], p[1], p[2], p[3], tmp);
      if (Math.hypot(x - tmp.x, y - tmp.y) <= p[4] + 3 * L.s) return i;
    }
    return -1;
  }
  function nearChip(x, y, reach) {
    for (const c of chips) for (const k of c.circles) if (Math.hypot(c.home.x + c.qx + k.x - x, c.home.y + c.qy + k.y - y) - k.r < reach) return true;
    return false;
  }
  function onMove(e) {
    if (!interactive() || e.pointerType === 'touch') return;
    toStage(e);
    ptr.on = ptr.x > -50 && ptr.y > -50 && ptr.x < stage.offsetWidth + 50 && ptr.y < stage.offsetHeight + 50;
    const idx = ptr.on ? letterAt(ptr.x, ptr.y) : -1;
    if (idx !== hoverIdx) {
      hoverIdx = idx;
      if (idx >= 0) kickLetter(letters[idx], performance.now(), Math.random() < 0.5 ? -1 : 1);
    }
    if (ptr.on && nearChip(ptr.x, ptr.y, T.PTR_R)) wake();
  }
  function onDown(e) {
    if (!interactive()) return;
    toStage(e);
    if (e.pointerType === 'touch') {   // 터치: 탭이 곧 호버
      const idx = letterAt(ptr.x, ptr.y);
      if (idx >= 0) kickLetter(letters[idx], performance.now(), Math.random() < 0.5 ? -1 : 1);
    }
    // 탭/클릭 근처의 칩은 살짝 튕겨 나간다
    let hit = false;
    for (const c of chips) {
      let bd = 1e9, bx = 0, by = 0;
      for (const k of c.circles) {
        const cx = c.home.x + c.qx + k.x, cy = c.home.y + c.qy + k.y, d = Math.hypot(cx - ptr.x, cy - ptr.y) - k.r;
        if (d < bd) { bd = d; bx = cx - ptr.x; by = cy - ptr.y; }
      }
      if (bd < T.PTR_R * 1.3) { const n = Math.hypot(bx, by) || 1; c.vx += bx / n * T.POKE / c.m; c.vy += by / n * T.POKE / c.m; hit = true; }
    }
    if (hit) wake();
  }
  function onLeave() { ptr.on = false; hoverIdx = -1; }

  // ---- 자동 부딪힘: 가끔 한 칩이 이웃(글자·다른 칩)에게 다가가 톡 닿고 돌아온다 ----
  // 필요한 초속 v0: 감쇠 스프링의 첫 정점 ≈ 0.69·v0/ω  ->  v0 ≈ (간격+여유)·ω/0.69
  let ambIdx = 0;
  function ambient() {
    ambTimer = setTimeout(ambient, rand(T.AMB_MIN, T.AMB_MAX));
    if (!interactive() || performance.now() - mountedAt < T.INTRO_GATE && dev.get('intro') !== '0') return;
    for (let n = 0; n < chips.length; n++) {
      const c = chips[(ambIdx++) % chips.length];
      if (!c.amb || c.qx * c.qx + c.qy * c.qy > 16) continue;
      const v0 = (c.amb.gap + 7) * wC / 0.69 * (c.m > 1 ? 1.1 : 1);
      c.vx += c.amb.dx * v0; c.vy += c.amb.dy * v0;
      wake();
      break;
    }
  }

  // ---- 연결 ----
  const ro = new ResizeObserver(() => layout());
  ro.observe(stage);
  const io = new IntersectionObserver(([en]) => { visible = en.isIntersecting; if (!visible) sleep(); }, { threshold: 0 });
  io.observe(stage);
  const onScroll = () => { rectDirty = true; if (window.scrollY > T.SCROLL_OFF) { ptr.on = false; hoverIdx = -1; if (running) wake(); } };
  const onVis = () => { if (document.hidden) sleep(); else if (!atRest()) wake(); };
  addEventListener('pointermove', onMove, { passive: true });
  addEventListener('pointerdown', onDown, { passive: true });
  document.addEventListener('pointerleave', onLeave);
  addEventListener('scroll', onScroll, { passive: true });
  document.addEventListener('visibilitychange', onVis);

  layout();
  ready = true;
  ambTimer = setTimeout(ambient, Math.max(600, T.INTRO_GATE - (performance.now() - mountedAt)) + rand(0, 800));

  // reduced-motion이 켜지면 정지 자세로 되돌리고 해제
  function destroy() {
    sleep(); clearTimeout(ambTimer); ro.disconnect(); io.disconnect();
    removeEventListener('pointermove', onMove); removeEventListener('pointerdown', onDown);
    document.removeEventListener('pointerleave', onLeave); removeEventListener('scroll', onScroll);
    document.removeEventListener('visibilitychange', onVis);
    chips.forEach((c) => { c.el.style.translate = c.el.style.rotate = c.el.style.scale = ''; });
    letters.forEach((l) => { l.el.style.translate = l.el.style.rotate = l.el.style.scale = ''; });
  }
  reduced.addEventListener('change', () => { if (reduced.matches) destroy(); });

  const api = {
    destroy, T, chips, letters,
    kick: (i) => kickLetter(letters[i], performance.now(), 1),
    launch: (i, dx, dy, v) => { chips[i].vx += dx * v; chips[i].vy += dy * v; wake(); },
    get running() { return running; },
  };
  if (dev.get('physdbg')) window.__heroPhysics = api;
  return api;
}
