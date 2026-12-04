// 시안 C 히어로 — 젤리 U. 히어로에서는 숨쉬기·커서 틸트·등장만 하고(점프 없음), 스크롤하면 U가 따라 내려와
// 숨 고르기 섹션을 지나 리본 시작점(ribbon.launch)에 내려앉아 1~2번 '뽕' 튀고 → 그 자리부터 리본이 번져 나오며 → 선에 녹아 사라진다.
// 그 뒤는 기존 ribbon.js dash가 이어받는다.
//
// 소유권: 이 모듈은 fixed U 레이어(.c-jelly)와 히어로 카피 페이드, 그리고 리본의 '보이기 시작하는 길이/불투명도'(ribbon.setStart/setReveal)만 건드린다.
// 위치·눌림·녹음·리본 시작은 전부 실제 scrollY의 순수 함수(pose)라 되감아도 같은 장면이 나온다(리본·페이지는 네이티브 스크롤이라 lerp 값이 아닌 scrollY를 쓴다).
// 시간 기반인 것은 장식뿐: 등장 스프링·숨쉬기·호버 밥·출렁임·커서 틸트(스프링이 가라앉으면 scrollY만 남는다).
//
// 구조: 작은 fixed 캔버스(U 높이 ×1.38)가 transform으로 U를 따라간다(전체 화면 캔버스 없음). three는 load/idle 뒤 동적 import,
//       실패하면 폴백 SVG U + 같은 pose가 그대로 동작. 탭 숨김/녹아 사라진 뒤엔 렌더 정지, 정지 상태 30fps, DPR 자동 조절.
//
// 스크롤 y(px) 타임라인 — H = 화면 높이(100svh)
//   0 ~ 0.12H          히어로 홈(가운데 큰 U) · 카피가 먼저 사라진다
//   0.12H ~ 0.80H      가운데 → 숨 고르기 섹션 오른쪽(카피를 피해) 으로 천천히
//   0.80H ~ 1.12H      오른쪽에서 머문다(카피가 위로 지나간다)
//   1.12H ~ y1         오른쪽 → 리본 시작점 위로 내려온다(y1 = 착지점이 화면 하단 근처에 오는 시점)
//   y1 이후(착지)      페이지에 붙어 올라가며: 착지 눌림 → 뽕1 → 착지 → 뽕2(작게) → 착지 → 선에 녹아 사라짐
import { U_SIZE, readBrandColors } from './jelly-u.js';
import { dev } from './dev.js';

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.min.js';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const r1 = (v) => Math.round(v * 10) / 10;

// 착지 이후 타임라인(단위: 스크롤 px / H, y1 기준)
const AFTER = { land: [0, 0.18, 0.33], takeoff: [0.06, 0.24], meltStart: 0.36, meltEnd: 0.50 };
const RIDE = 0.5;   // 착지 뒤 U가 리본을 따라 내려가는 속도(스크롤 대비)

export function mountJellyHero({ stage, ribbon }) {
  const root = document.querySelector('[data-jelly]');
  const body = root?.querySelector('[data-jelly-body]');
  const canvas = root?.querySelector('[data-jelly-canvas]');
  const shadow = root?.querySelector('[data-jelly-shadow]');
  const copy = stage.querySelector('[data-hero-copy]');
  if (!root || !body || !shadow) return null;

  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMq = matchMedia('(max-width: 767px)');
  const coarse = matchMedia('(pointer: coarse)').matches;

  // ---- 레이아웃(화면 크기 비율에서만 계산. 고정 px 없음) ----
  let W = 0, H = 0, UhH = 0, UhF = 0, jw = 0, hopH = 0;
  let landX = 0, landDoc = 0, y1 = 0, wps = [], launchLen = 0;
  let minX = 0;

  let y = window.scrollY, lastY = -1, lastSetT = 0, velY = 0, moveT = 0;
  let sway = 0, swayV = 0, wob = 0;               // 스프링 상태(장식)
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, lx: 0, lt: 0 };
  let bobY = 0, uAlpha = 1, lastKey = '', copyOp = -1;
  const introT0 = performance.now() + 150;
  let introDone = y > 40;                          // 스크롤된 채로 열리면(복원) 등장 생략

  function layout() {
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H) return;
    const mobile = mobileMq.matches;
    UhH = mobile ? Math.min(W * 0.62, H * 0.34) : Math.min(W * 0.30, H * 0.46);   // 히어로 U 높이
    UhF = mobile ? W * 0.46 : W * 0.22;                                            // 흐름 구간 U 높이(≈ 리본 폭)
    jw = UhH * 1.38;
    hopH = H * (mobile ? 0.07 : 0.10);
    body.style.setProperty('--jw', `${jw}px`);
    shadow.style.setProperty('--sw', `${UhH * (U_SIZE.w / U_SIZE.h) * 0.9}px`);

    const L = ribbon?.launch;
    const boxTop = ribbon?.boxTop || H * 1.9;
    launchLen = L ? L.len : 0;
    landX = Math.max(L ? L.x : W * 0.14, UhF * (U_SIZE.w / U_SIZE.h) * 0.5 + W * 0.03);   // U가 화면 밖으로 잘리지 않게(리본 레인 폭 안에서 약간 안쪽)
    minX = UhF * (U_SIZE.w / U_SIZE.h) * 0.5 + W * 0.03;
    landDoc = boxTop + (L ? L.y : W * 0.28);
    if (mobile) {   // 모바일: 단계 카드가 리본 시작 위를 덮으므로, U는 카드 윗변 위에 내려앉는다(글자를 가리지 않게)
      const card = document.querySelector(".c-step--vote");
      if (card) landDoc = Math.min(landDoc, card.getBoundingClientRect().top + window.scrollY - H * 0.02);
    }
    const landScreen = H * (mobile ? 0.58 : 0.66);   // 착지점이 화면 가운데 아래쯤(리본 선단 0.7H 바로 위) — 뽕·번짐이 화면 안에서 보이고 점프해도 위가 잘리지 않게
    const mx = mobile ? 0.72 : 0.76;
    const YB = H * (mobile ? 0.75 : 0.80), YC = H * (mobile ? 0.85 : 1.12);   // 모바일은 숨 고르기 카피가 화면 폭을 많이 써서 U를 아래쪽에 두고 일찍 내려보낸다
    y1 = Math.max(landDoc - landScreen, YC + H * 0.2);
    wps = [
      { y: H * 0.12, x: W * 0.5, g: H * 0.62, h: UhH },
      { y: YB, x: W * mx, g: H * (mobile ? 0.80 : 0.58), h: UhF },
      { y: YC, x: W * mx, g: H * (mobile ? 0.82 : 0.64), h: UhF },
      { y: y1, x: landX, g: landDoc - y1, h: UhF },
    ];
    // 리본은 착지점부터 보인다(모션 켜짐일 때). 꺼짐(reduced)이면 처음부터 완성
    ribbon?.setStart?.(reducedMq.matches ? 0 : launchLen);
    sizeRenderer();
  }

  // ---------- pose: scrollY의 순수 함수 ----------
  // 착지 직후 출렁임: a(0)=1, 감쇠 진동. 착지 직전(τ<0)에는 같은 값으로 부드럽게 올라온다
  const recoil = (tau) => tau < -0.012 ? 0 : tau < 0 ? smooth((tau + 0.012) / 0.012) : Math.exp(-tau * 45) * Math.cos(tau * 150);

  function pose(yy) {
    const P = { gx: W / 2, gy: 0, h: UhH, sx: 1, sy: 1, lean: 0, alpha: 1, shadow: 0, lift: 0, reveal: 0 };
    if (reducedMq.matches) { P.gy = wps[0].g - yy; P.shadow = 0.9; return P; }   // 정지: 히어로에 그대로(페이지와 함께 스크롤)
    if (yy < y1) {
      // ---- 히어로 → 숨 고르기 → 착지점 위: 웨이포인트 사이를 smoothstep (각 지점에서 잠시 머무는 느낌)
      if (yy <= wps[0].y) { P.gx = wps[0].x; P.gy = wps[0].g; P.h = wps[0].h; P.shadow = 0.9; }
      else {
        let i = 0;
        while (i < wps.length - 2 && yy > wps[i + 1].y) i++;
        const a = wps[i], b = wps[i + 1], t = smooth((yy - a.y) / (b.y - a.y || 1));
        P.gx = lerp(a.x, b.x, t); P.gy = lerp(a.g, b.g, t); P.h = lerp(a.h, b.h, t);
        // 그림자: 히어로 홈에서만, 그리고 착지 직전부터(바닥이 가까워지면) 나타난다
        P.shadow = 0.9 * (1 - smooth((yy - H * 0.12) / (H * 0.2))) + 0.9 * smooth((yy - (y1 - H * 0.14)) / (H * 0.14));
      }
      // 착지 직전 램프(눌림 시작)
      const a = recoil((yy - y1) / H);
      if (a > 0) { P.sy = 1 - 0.27 * a; P.sx = 1 + 0.17 * a; }
      return P;
    }
    // ---- 착지 이후: 페이지에 붙어 올라간다
    const u = (yy - y1) / H;
    P.h = UhF;
    // 착지 뒤: 데스크톱은 U가 리본 중심선을 따라 페이지보다 느리게 내려가(화면에서 거의 제자리) 뽕·번짐이 화면 가운데서 보인다.
    // 모바일은 카드 글자를 피해 착지점 위에서 화면 기준으로 천천히 올라간다(네비 뒤로 숨지 않게 페이지 속도의 절반)
    const pt = !mobileMq.matches ? ribbon?.pointAtLength?.(launchLen + (yy - y1) * RIDE) : null;
    let ground;
    if (pt) { P.gx = Math.max(pt.x, minX); ground = (ribbon.boxTop || 0) + pt.y - yy; }
    else { P.gx = landX; ground = (landDoc - y1) - (yy - y1) * 0.5; }
    let k = 0;
    for (let i = 0; i < 3; i++) if (u >= AFTER.land[i]) k = i;
    const take = k < 2 ? AFTER.takeoff[k] : Infinity;
    if (k < 2 && u >= take) {
      const t = (u - take) / (AFTER.land[k + 1] - take), sn = Math.sin(Math.PI * t);
      P.lift = hopH * (k === 0 ? 1 : 0.55) * 4 * t * (1 - t);
      P.sy = 1 + 0.14 * sn; P.sx = 1 - 0.08 * sn; P.lean = (k === 0 ? -5 : 4) * sn;
      const a = recoil(u - AFTER.land[k + 1]);
      if (a > 0) { P.sy = lerp(P.sy, 0.73, a); P.sx = lerp(P.sx, 1.18, a); }
    } else {
      const a = recoil(u - AFTER.land[k]);
      P.sy = 1 - 0.27 * a; P.sx = 1 + 0.17 * a;
      if (k < 2) { const c = smooth((u - (take - 0.03)) / 0.03); P.sy -= 0.14 * c; P.sx += 0.08 * c; }
    }
    if (u >= AFTER.meltStart) {
      // 마지막 착지 이후: 납작해지며 선에 녹는다
      const m = clamp((u - AFTER.meltStart) / (AFTER.meltEnd - AFTER.meltStart));
      const flat = smooth(clamp(m / 0.65));
      const shrink = 1 - smooth((m - 0.5) / 0.5);
      P.sy = lerp(P.sy, 0.12, flat) * shrink;
      P.sx = lerp(P.sx, 1.35, flat) * shrink;
      P.alpha = 1 - smooth((m - 0.55) / 0.45);
    }
    P.gy = ground - P.lift;
    P.groundY = ground;
    P.shadow = 0.9 * (1 - 0.8 * clamp(P.lift / hopH)) * P.alpha;
    P.reveal = smooth(u / 0.08);               // 착지와 동시에 리본이 번져 나온다
    const frontU = launchLen + (yy - y1) * RIDE + (ribbon?.stroke || 0) * 0.35;   // 물든 선단: U 뒤를 따라간다
    P.cap = lerp(frontU, (ribbon?.total || 0) * 2, smooth((u - 0.38) / 0.22));     // 녹은 뒤에는 자연 선단으로 풀어준다
    return P;
  }

  // ---------- 적용 ----------
  function introOf(now) {
    if (introDone || reducedMq.matches) return { k: 1, a: 1 };
    const u = clamp((now - introT0) / 1100);
    if (u >= 1) { introDone = true; return { k: 1, a: 1 }; }
    return { k: lerp(0.55, 1, 1 - Math.exp(-u * 7) * Math.cos(u * 14)), a: clamp(u * 4) };   // 스프링으로 '톡' 등장
  }
  function apply(now = performance.now()) {
    if (!W) return;
    const P = pose(y);
    const I = introOf(now);
    const idleK = reducedMq.matches ? 0 : 1 - smooth(y / (H * 0.12));
    const gy = P.gy + bobY * idleK;
    const k = (P.h / UhH) * I.k;
    const alpha = P.alpha * I.a;
    const key = `${r1(P.gx)}|${r1(gy)}|${k.toFixed(3)}|${P.sx.toFixed(3)}|${P.sy.toFixed(3)}|${P.lean.toFixed(1)}|${alpha.toFixed(3)}|${P.shadow.toFixed(2)}|${P.reveal.toFixed(2)}`;
    if (key !== lastKey) {
      lastKey = key;
      body.style.transform = `translate3d(${r1(P.gx - jw * 0.5)}px, ${r1(gy - jw * 0.862)}px, 0) rotate(${P.lean.toFixed(2)}deg) scale(${(P.sx * k).toFixed(3)}, ${(P.sy * k).toFixed(3)})`;
      body.style.opacity = alpha.toFixed(3);
      root.style.visibility = alpha < 0.004 ? 'hidden' : '';
      uAlpha = alpha;
      const gnd = P.groundY !== undefined ? P.groundY : P.gy;
      shadow.style.transform = `translate3d(${r1(P.gx)}px, ${r1(gnd + UhH * k * 0.01)}px, 0) scale(${(k * (1.05 - 0.35 * clamp(P.lift / (hopH || 1)))).toFixed(3)}, ${k.toFixed(3)})`;
      shadow.style.opacity = (P.shadow * I.a).toFixed(3);
      ribbon?.setReveal?.(reducedMq.matches ? 1 : P.reveal);
    }
    if (ribbon?.setCap) {
      const c = reducedMq.matches || P.cap === undefined ? null : P.cap;
      ribbon.setCap(y < y1 && !reducedMq.matches ? launchLen : (c !== null && c < (ribbon.total || 0) * 1.99 ? c : null));
    }
    // 히어로 카피: 스크롤하면 U가 지나가기 전에 먼저 사라진다
    if (copy) {
      const op = reducedMq.matches ? 1 : +(1 - smooth(y / (H * 0.32))).toFixed(3);
      if (op !== copyOp) { copyOp = op; copy.style.opacity = op; }
    }
  }

  // ---------- 스크롤 입력(scroll.js) ----------
  function setScroll(ny) {
    if (ny === lastY) return;
    const now = performance.now();
    const dt = Math.max(0.008, (now - lastSetT) / 1000);
    if (lastY >= 0) {
      velY = (ny - lastY) / dt;
      // 착지·녹음 경계를 넘으면 출렁임 킥(앞뒤 방향 모두)
      for (const e of [y1, ...AFTER.land.slice(1).map((l) => y1 + l * H), y1 + AFTER.meltStart * H]) {
        if ((lastY < e) !== (ny < e)) { wob = 1; swayV += (ny > lastY ? 1 : -1) * 2.4; }
      }
      wob = Math.max(wob, clamp(Math.abs(velY) / 4000, 0, 0.6));
    }
    lastSetT = now; moveT = now; lastY = ny; y = ny;
    if (introDone === false && ny > 40) introDone = true;
    apply(now);
    wake();
  }
  function relayout() { lastKey = ''; layout(); apply(); }

  // ---------- three / 렌더 ----------
  let THREE = null, renderer = null, scene = null, camera = null, ju = null, glReady = false;
  let dprBase = 1, dpr = 1, ema = 16;

  function sizeRenderer() {
    if (!renderer || !jw) return;
    renderer.setPixelRatio(dpr);
    renderer.setSize(Math.round(jw), Math.round(jw), false);
    if (glReady) renderOnce(performance.now());   // setSize가 캔버스를 비우므로 같은 프레임에 다시 그린다(빈 프레임 방지)
  }

  async function bootGL() {
    try {
      THREE = await import(THREE_URL);
      const { createJellyU } = await import('./jelly-u.js');
      const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' })
        || canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
      if (!gl) throw new Error('no webgl');
      renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true });
      renderer.setClearColor(0x000000, 0);
      dprBase = Math.min(devicePixelRatio || 1, coarse ? 1.5 : 2);
      dpr = dprBase;
      scene = new THREE.Scene();
      const half = (U_SIZE.h * 1.38) / 2;
      camera = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 20);
      camera.position.set(0, 0, 8);
      ju = createJellyU(THREE, { coarse, colors: readBrandColors() });
      scene.add(ju.holder);
      if (reducedMq.matches) { ju.uniforms.uBreath.value = 0; ju.spinner.rotation.y = -0.28; }
      sizeRenderer();
      glReady = true;
      renderOnce(performance.now());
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
    if (!reducedMq.matches) {
      ju.spinner.rotation.y = Math.sin(t * 0.55) * 0.30 + pointer.x * 0.35;
      ju.tilt.rotation.x = 0.04 + pointer.y * 0.12;
    }
    renderer.render(scene, camera);
  }

  // ---------- 루프 ----------
  let raf = 0, lastT = 0, lastRender = 0, prevTick = 0;
  const running = () => !document.hidden && uAlpha > 0.004 && !reducedMq.matches;
  function wake() { if (!raf && running()) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }

  function tick(now) {
    raf = 0;
    if (!running()) return;
    const introOn = !introDone;
    const moving = introOn || now - moveT < 220 || Math.abs(sway) > 0.004 || Math.abs(swayV) > 0.03 || wob > 0.012 || now - pointer.lt < 400;
    if (!moving && now - lastRender < 32) { raf = requestAnimationFrame(tick); return; }   // 정지: 30fps
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    // 스프링: 스크롤 속도에 끌려 쏠렸다가 출렁이며 돌아온다
    const target = clamp(-velY * 0.00022, -0.6, 0.6) * (now - moveT < 220 ? 1 : 0);
    swayV += (-120 * (sway - target) - 7 * swayV) * dt;
    sway += swayV * dt;
    wob *= Math.exp(-dt * 3.2);
    if (now - moveT > 220) velY *= Math.exp(-dt * 8);
    pointer.x = lerp(pointer.x, pointer.tx, 1 - Math.exp(-dt * 6));
    pointer.y = lerp(pointer.y, pointer.ty, 1 - Math.exp(-dt * 6));
    bobY = Math.sin(now / 1000 * 1.3) * H * 0.006;   // 호버 밥(히어로 홈에서만 보이도록 apply에서 idleK를 곱한다)
    apply(now);
    renderOnce(now);
    lastRender = now;
    if (moving && glReady) {   // adaptDpr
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
  const start = () => (window.requestIdleCallback ? requestIdleCallback(bootGL, { timeout: 2500 }) : setTimeout(bootGL, 400));
  if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });

  const api = {
    setScroll, relayout,
    stats() {
      return { calls: renderer?.info.render.calls ?? 0, triangles: renderer?.info.render.triangles ?? 0, dpr, ema: +ema.toFixed(1), canvas: Math.round(jw), gl: glReady };
    },
    info() { return { y1, landDoc, landX, H, W, launchLen, wps: wps.map((w) => w.y) }; },
    destroy() { ro?.disconnect(); removeEventListener('pointermove', onPointer); cancelAnimationFrame(raf); ju?.dispose(); renderer?.dispose(); },
  };
  if (dev.get('jelly') === '1') window.__jelly = api;   // 디버그: 렌더 통계·좌표
  return api;
}
