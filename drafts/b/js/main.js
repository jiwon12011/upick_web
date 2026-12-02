// main.js — 진입점: 입력(휠/드래그/키)→자유 회전(yaw/pitch), 시뮬레이션(파면/펄스/점등), rAF 루프, 적응형 품질.
// 지구 중심·크기는 고정. 회전은 yaw(경도, 무제한)/pitch(위도, ±pitchMax)만. 서울이 어디 있든 빛은 서울에서 출발한다.

import { CONFIG, ORIGIN, DOMESTIC, DOMESTIC_SITES, SITES, CITIES, MARQUEE, STATS } from './data.js';
import { LAND_HI, LAND_LO } from './land.js';
import { clamp, lerp, smooth, easeInOutQuad, D2R, TAU, wrapPi, makeCam, camFromYawPitch, decodeLandDots } from './geo.js';
import { createRenderer } from './renderer.js';
import { initUI } from './ui.js';
import { initSiteNav } from './site-nav.js';
import { initCountryNav } from './country-nav.js';

const root = document.documentElement;
const canvas = document.getElementById('c');
const reel = document.getElementById('reel');
const dragEl = document.getElementById('drag');
const IN = CONFIG.input, AC = CONFIG.arc, WC = CONFIG.wave, PC = CONFIG.perf;
const NC = CITIES.length, PITCH_MAX = IN.pitchMaxDeg * D2R;

// ---------------------------------------------------------------- 빛 색: CSS --light 하나에서 읽는다
function parseColor(s) {
  s = s.trim();
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(s);
  if (m) { let h = m[1]; if (h.length === 3) h = [...h].map((c) => c + c).join(''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; }
  m = /rgba?\(\s*(\d+)[ ,]+(\d+)[ ,]+(\d+)/i.exec(s);
  return m ? [+m[1], +m[2], +m[3]] : null;
}
function readLight() {
  const c = parseColor(getComputedStyle(root).getPropertyValue(CONFIG.light.cssVar)) || parseColor(CONFIG.light.fallback);
  const core = c.map((v) => Math.round(lerp(v, 255, CONFIG.light.coreMix)));
  const hex = (a) => '#' + a.map((v) => v.toString(16).padStart(2, '0')).join('');
  return { css: hex(c), rgb: c.join(','), coreCss: hex(core), coreRgb: core.join(',') };
}

// ---------------------------------------------------------------- 환경
const params = new URLSearchParams(location.search);
const reduceMQ = matchMedia('(prefers-reduced-motion: reduce)');
const coarseMQ = matchMedia('(pointer: coarse)');
let reduced = reduceMQ.matches;
const isMobile = () => coarseMQ.matches || Math.min(innerWidth, innerHeight) < PC.mobileMaxShort;

const land = { hi: decodeLandDots(LAND_HI), lo: decodeLandDots(LAND_LO) };
const renderer = createRenderer(canvas, { CONFIG, ORIGIN, CITIES, land, light: readLight() });

// ---------------------------------------------------------------- 상태
const cam = makeCam();
const MAXP = 3, NF = 3; // 펄스 슬롯 / 점등 슬롯(마지막 하나는 마퀴 포커스 펄스 전용)
const st = {
  clock: 0, R: 0, zoom: 1, cx: 0, cy: 0, cam, reduced, intensity: 0.8, seoulBoost: 0,
  intro: { globe: 0.22, seoul: 0, arcs: 0 },
  waves: { n: 0, r: new Float32Array(WC.slots), a: new Float32Array(WC.slots), w: new Float32Array(WC.slots) },
  pulseArc: new Int16Array(MAXP).fill(-1), pulseU: new Float32Array(MAXP).fill(-1),
  flashCity: new Int16Array(NF).fill(-1), flashAge: new Float32Array(NF).fill(-1),
  mkFlag: new Uint8Array(NC),
};
const pulseT0 = new Float64Array(MAXP), pulseDur = new Float32Array(MAXP);
const waveAge = new Float32Array(WC.slots).fill(-1), waveR = new Float32Array(WC.slots);
let nextWave = 0, lastSpawn = -99, waveSlot = 0, burstLeft = 0, nextBurst = 0, nextLaunch = 2.4, rrArc = -1;

const HOME_YAW = ORIGIN.lng * D2R, HOME_PITCH = ORIGIN.lat * D2R;
let yaw = HOME_YAW + (parseFloat(params.get('yaw')) || 0) * D2R;       // ?yaw= ?pitch= ?t= 는 검수용 훅
let pitch = clamp(HOME_PITCH + (parseFloat(params.get('pitch')) || 0) * D2R, -PITCH_MAX, PITCH_MAX);
let yawV = 0, pitchV = 0, goal = null, dragging = false;
st.clock = parseFloat(params.get('t')) || 0;
if (params.has('debug')) window.__st = st;
if (params.has('debug')) window.__cam = () => ({ yaw, pitch, yawV, pitchV });
if (params.has('still')) root.classList.add('still'); // 검수용: CSS 애니메이션 끄고 최종 상태로 캡처

// ---------------------------------------------------------------- 레이아웃
let W = 0, visH = 0, freeH = 0, baseR = 100;
let lastCanvasW = 0, lastCanvasH = 0, dprBase = 1, qLevel = 0, dprLevel = 0, dirty = true, allocPending = true, pendingQ = false;
const markDirty = () => { dirty = true; if (reduced && !raf) start(); }; // reduced-motion 은 입력이 없으면 rAF 를 멈추므로 깨울 때 재시작
function layout() {
  W = innerWidth; visH = innerHeight;
  const rs = getComputedStyle(reel);
  const reelTop = visH - reel.offsetHeight - parseFloat(rs.bottom || 0); // 릴 상단(변환 영향 안 받게 계산)
  freeH = Math.max(160, reelTop);
  st.cx = W / 2; st.cy = freeH / 2;
  baseR = (isMobile() ? CONFIG.camera.baseRadius.mobile : CONFIG.camera.baseRadius.desktop) * Math.min(W, freeH);
  st.R = baseR * st.zoom;
  // 캔버스 비트맵은 폭/높이가 실제로 바뀔 때만 재할당(모바일 주소창 resize 무시: 캔버스 높이는 lvh 고정)
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (cw !== lastCanvasW || ch !== lastCanvasH) { lastCanvasW = cw; lastCanvasH = ch; allocPending = true; } // 실제 재할당은 frame() 에서 draw 직전에
  ui && ui.relayout();
  markDirty();
}
function allocCanvas() {
  dprBase = Math.min(devicePixelRatio || 1, isMobile() ? PC.dprMax.mobile : PC.dprMax.desktop);
  dprLevel = qLevel >= 1 ? 1 : 0;
  renderer.resize(lastCanvasW, lastCanvasH, dprLevel ? Math.max(1, dprBase * 0.75) : dprBase);
}
let resizeQueued = false;
addEventListener('resize', () => { if (resizeQueued) return; resizeQueued = true; requestAnimationFrame(() => { resizeQueued = false; layout(); }); });

// ---------------------------------------------------------------- 품질(적응형)
function applyQuality() {
  const mobile = isMobile();
  renderer.setQuality({
    set: (!mobile || st.zoom > ZC.hiAbove) && qLevel < 2 ? 'hi' : 'lo',
    back: !mobile && qLevel < 2,
    glow: qLevel < 3,
    embers: qLevel < 3,
    emberN: mobile ? CONFIG.embers.mobile : CONFIG.embers.desktop,
    sizeMax: mobile ? CONFIG.dots.sizeMaxMobile : CONFIG.dots.sizeMax,
    arcMinVf: qLevel >= 2 ? 0.5 : 0, // 저사양: 거의 안 보이는 아크 생략
  });
  if ((qLevel >= 1 ? 1 : 0) !== dprLevel) allocPending = true;
}

// ---------------------------------------------------------------- UI
let videoPlaying = false, playerOpen = false; // 카드/플레이어에서 영상 재생 중이면 지구본 30fps
let lastInput = 0, idleNow = false;
const wake = () => { lastInput = performance.now(); markDirty(); };
const siteNav = initSiteNav(); // 상단 네비 · 패널 · 서울 시계 (시안 A와 동일)
const countryNavRoot = document.querySelector('[data-country-nav]');
const ui = initUI({ CONFIG, ORIGIN, DOMESTIC, DOMESTIC_SITES, CITIES, MARQUEE, STATS, siteNav, isMobile, onVideo: (on) => { videoPlaying = on; }, onFocus: focusItem, onCitySelect: (country) => countryNav.setSelected(country), onSheetOpen, onPlayer: (o) => { playerOpen = o; if (countryNavRoot) countryNavRoot.inert = o; wake(); } });
const countryNav = initCountryNav({ root: countryNavRoot, origin: ORIGIN, sites: SITES, cities: CITIES, onSelect: focusCountry });

function focusCountry(country) {
  if (playerOpen) return;
  ui.closeCard();
  ui.hideHint();
  // 나라 탐색은 실제 시간 기준으로 이동한다. 저프레임 환경에서도 이동이 길게 늘어지지 않는다.
  const distance = Math.hypot(wrapPi(country.lng * D2R - yaw), country.lat * D2R - pitch);
  const travelMs = clamp(600 + distance * 220, 700, 1200);
  setGoal(country.lng * D2R, country.lat * D2R, () => {
    if (!reduced) {
      if (country.cityIdx >= 0) { st.flashCity[NF - 1] = country.cityIdx; st.flashAge[NF - 1] = 0; }
      else lastSpawn = st.clock; // 서울은 기존 비컨의 한 번 밝아지는 효과를 재사용한다.
    }
    countryNav.announce(`${country.name} — ${country.city} is centered.`);
  }, travelMs);
}

// ---------------------------------------------------------------- 입력: 휠 / 드래그(포인터) / 키보드
function cancelGoal() { if (goal?.travelMs) countryNav.clearSelection(); goal = null; }
function setGoal(y, p, done, travelMs = 0) {
  const tp = clamp(p, -PITCH_MAX, PITCH_MAX);
  if (reduced) { yaw = y; pitch = tp; yawV = pitchV = 0; goal = null; wake(); if (done) done(); return; }
  goal = { yaw: yaw + wrapPi(y - yaw), pitch: tp, done,
    ...(travelMs ? { fromYaw: yaw, fromPitch: pitch, startedAt: performance.now(), travelMs } : {}),
  }; yawV = pitchV = 0; wake();
}
/** 모바일 바텀시트가 열리면 그 도시가 "시트 위 영역"의 가운데에 오도록 부드럽게 회전(사용자 동작에 대한 반응). */
function onSheetOpen(lat, lng, h) {
  const top = ui.topSafe(), sheetTop = freeH - 10 - h, targetY = (top + sheetTop) / 2, up = st.cy - targetY;
  const th = Math.asin(clamp(up / st.R, 0, 0.9));   // 도시를 구 중심보다 위로 올리려면 시선을 그만큼 아래(남쪽)로
  setGoal(lng * D2R, lat * D2R - th, null);
}
function focusItem(it) { // 마퀴 항목 클릭(플레이어가 열림): 지구본은 배경에서 그 도시로 회전만(줌 유지), 마커 펄스 한 번
  ui.hideHint();
  const c = it.cityIdx >= 0 ? CITIES[it.cityIdx] : ORIGIN;
  countryNav.setSelected(c.country);
  setGoal(c.lng * D2R, c.lat * D2R, () => { if (it.cityIdx >= 0 && !reduced) { st.flashCity[NF - 1] = it.cityIdx; st.flashAge[NF - 1] = 0; } });
}

// ---- 줌: 휠(로그 스케일) / 트랙패드 핀치(ctrl+휠, 지구본 위에서만) / 모바일 두 손가락 핀치 / +- 키. 스무딩은 stepZoom 한 곳 ----
const ZC = CONFIG.zoom, LN_MIN = Math.log(ZC.min), LN_MAX = Math.log(ZC.max);
let zoomLn = 0, zoomLnT = 0, zoomMoving = false;
function zoomBy(dLn) { zoomLnT = clamp(zoomLnT + dLn, LN_MIN, LN_MAX); if (reduced) zoomLn = zoomLnT; wake(); ui.hideHint(); }
addEventListener('wheel', (e) => {
  if (e.target.closest?.('[data-ui]')) return; // 네비·패널 위 휠 = 패널 자체 스크롤(지구본 줌 아님, 시안 A의 onUI와 같은 규칙)
  let d = e.deltaY; if (e.deltaMode === 1) d *= 16; else if (e.deltaMode === 2) d *= innerHeight;
  d = clamp(d, -160, 160);
  if (e.ctrlKey) { // Ctrl+휠: 지구본 위에서만 지구본 줌, 그 밖에서는 브라우저 기본 동작
    if (!e.target.closest('#drag, .markers')) return;
    e.preventDefault(); zoomBy(-d * ZC.pinchK); return;
  }
  e.preventDefault(); zoomBy(-d * ZC.wheelK); // 위로 굴리면 확대
}, { passive: false });

// ---- 드래그 = 회전(+플링), 두 손가락 = 핀치 줌(핀치 중에는 회전 없음) ----
const ptrs = new Map();
let pid = -1, lx = 0, ly = 0, lt = 0, sx0 = 0, sy0 = 0, moved = false, vyaw = 0, vpitch = 0, pinching = false, pinchLock = false, pinchD0 = 1, pinchZ0 = 0;
const pitchBlock = () => Math.max(0.35, Math.cos(pitch));
const pdist = () => { let a = null, b = null; for (const p of ptrs.values()) { if (!a) a = p; else if (!b) b = p; } return b ? Math.hypot(a.x - b.x, a.y - b.y) : 1; };
function stopDrag() { if (moved) { dragging = false; root.classList.remove('dragging'); ui.setDragging(false); } moved = false; pid = -1; }
dragEl.addEventListener('pointerdown', (e) => {
  if (e.button > 0) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); dragEl.setPointerCapture(e.pointerId);
  if (ptrs.size === 2) { stopDrag(); yawV = pitchV = 0; pinching = pinchLock = true; pinchD0 = Math.max(1, pdist()); pinchZ0 = zoomLnT; ui.hideHint(); return; }
  if (ptrs.size > 2 || pinchLock || pid >= 0) return;
  pid = e.pointerId; lx = sx0 = e.clientX; ly = sy0 = e.clientY; lt = e.timeStamp; moved = false; vyaw = vpitch = 0;
});
dragEl.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  p.x = e.clientX; p.y = e.clientY;
  if (pinching) { zoomLnT = zoomLn = clamp(pinchZ0 + Math.log(pdist() / pinchD0), LN_MIN, LN_MAX); wake(); return; } // 손에 붙게 즉시 반영
  if (e.pointerId !== pid) return;
  if (!moved) {
    if (Math.hypot(e.clientX - sx0, e.clientY - sy0) < IN.dragDeadPx) return; // 6px 미만은 클릭
    moved = true; dragging = true; yawV = pitchV = 0; cancelGoal(); countryNav.clearSelection(); root.classList.add('dragging'); ui.setDragging(true); ui.hideHint();
  }
  const dx = e.clientX - lx, dy = e.clientY - ly, dt = Math.max(0.001, (e.timeStamp - lt) / 1000);
  lx = e.clientX; ly = e.clientY; lt = e.timeStamp;
  const R = st.R, dyaw = -dx / (R * pitchBlock()), dpit = dy / R; // R 은 줌 반영 반경 → 회전량 ∝ 1/zoom
  yaw += dyaw; pitch = clamp(pitch + dpit, -PITCH_MAX, PITCH_MAX);
  vyaw = vyaw * 0.6 + (dyaw / dt) * 0.4; vpitch = vpitch * 0.6 + (dpit / dt) * 0.4; // 속도 EMA → 놓을 때 플링
  wake();
});
function endDrag(e) {
  ptrs.delete(e.pointerId);
  if (pinching && ptrs.size < 2) pinching = false;
  if (ptrs.size === 0) pinchLock = false;
  if (e.pointerId !== pid) return;
  const wasMoved = moved, stale = e.timeStamp - lt > 90; // 멈춘 채 놓으면 플링 없음
  if (wasMoved && !reduced && !stale) { yawV = clamp(vyaw, -IN.flingMaxV, IN.flingMaxV); pitchV = clamp(vpitch, -IN.flingMaxV, IN.flingMaxV); }
  stopDrag(); wake();
}
dragEl.addEventListener('pointerup', endDrag);
dragEl.addEventListener('pointercancel', endDrag);

addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (playerOpen) return;
  if (e.defaultPrevented || e.target.closest?.('[data-country-nav]')) return;
  const k = e.key;
  if (k === '+' || k === '=' || k === '-' || k === '_') { e.preventDefault(); cancelGoal(); zoomBy((k === '+' || k === '=' ? 1 : -1) * Math.log(ZC.keyStep)); return; }
  if (k !== 'ArrowLeft' && k !== 'ArrowRight' && k !== 'ArrowUp' && k !== 'ArrowDown' && k !== 'Home') return;
  e.preventDefault(); cancelGoal(); wake(); ui.hideHint();
  if (k === 'Home') { zoomLnT = 0; if (reduced) zoomLn = 0; countryNav.setSelected(ORIGIN.country); setGoal(HOME_YAW, HOME_PITCH); return; } // 서울 정면 + 줌 1.0
  countryNav.clearSelection();
  const sy = k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, sp = k === 'ArrowUp' ? 1 : k === 'ArrowDown' ? -1 : 0;
  if (reduced) { yaw += sy * IN.keyYaw; pitch = clamp(pitch + sp * IN.keyPitch, -PITCH_MAX, PITCH_MAX); }
  else { yawV = clamp(yawV + sy * IN.keyYaw * IN.damp, -IN.maxYawV, IN.maxYawV); pitchV = clamp(pitchV + sp * IN.keyPitch * IN.damp, -IN.maxYawV, IN.maxYawV); }
});

// reduced-motion 변경 감지: 켜지면 관성/자동 연출 정지
function onReduce() { reduced = reduceMQ.matches; st.reduced = reduced; if (reduced) { yawV = pitchV = 0; goal = null; } lastRender = 0; dirty = true; start(); }
reduceMQ.addEventListener ? reduceMQ.addEventListener('change', onReduce) : reduceMQ.addListener(onReduce);

// ---------------------------------------------------------------- 카메라 갱신(관성/목표 접근)
// 줌 스무딩: 로그 공간에서 1-exp(-dt*k). reduced-motion 은 즉시.
function stepZoom(dt) {
  if (reduced) zoomLn = zoomLnT;
  else { zoomLn += (zoomLnT - zoomLn) * (1 - Math.exp(-dt * ZC.smoothK)); if (Math.abs(zoomLnT - zoomLn) < 5e-4) zoomLn = zoomLnT; }
  zoomMoving = zoomLn !== zoomLnT;
  st.zoom = Math.exp(zoomLn); st.R = baseR * st.zoom;
  // 점 세트: 데스크톱은 HI, 모바일은 줌>hiAbove 일 때만 HI(품질 단계 <2). 바뀔 때만 렌더러에 알림.
  const want = (!isMobile() || st.zoom > ZC.hiAbove) && qLevel < 2 ? 'hi' : 'lo';
  if (want !== curSet) { curSet = want; renderer.setQuality({ set: want }); }
}
let curSet = '';
let moving = false;
function stepCamera(dt) {
  if (goal && !dragging) {
    if (goal.travelMs) {
      const t = clamp((performance.now() - goal.startedAt) / goal.travelMs, 0, 1);
      const e = easeInOutQuad(t);
      yaw = goal.fromYaw + (goal.yaw - goal.fromYaw) * e;
      pitch = goal.fromPitch + (goal.pitch - goal.fromPitch) * e;
      yawV = pitchV = 0;
      if (t === 1) { const d = goal.done; goal = null; if (d) d(); }
    } else {
      const ky = 1 - Math.exp(-dt * IN.goalK), mx = IN.goalMaxV * dt;
      const dy = clamp(wrapPi(goal.yaw - yaw) * ky, -mx, mx), dp = clamp((goal.pitch - pitch) * ky, -mx, mx);
      yaw += dy; pitch += dp; yawV = pitchV = 0;
      if (Math.abs(wrapPi(goal.yaw - yaw)) < 0.004 && Math.abs(goal.pitch - pitch) < 0.004) { yaw = goal.yaw; pitch = goal.pitch; const d = goal.done; goal = null; if (d) d(); }
    }
  } else if (!dragging && !reduced) {
    yaw += yawV * dt; pitch += pitchV * dt;
    const f = Math.exp(-dt * IN.damp); yawV *= f; pitchV *= f; // 프레임률과 무관한 감쇠
    if (Math.abs(yawV) < 0.003) yawV = 0; if (Math.abs(pitchV) < 0.003) pitchV = 0;
  }
  if (pitch > PITCH_MAX) { pitch = PITCH_MAX; if (pitchV > 0) pitchV = 0; } else if (pitch < -PITCH_MAX) { pitch = -PITCH_MAX; if (pitchV < 0) pitchV = 0; }
  if (yaw > Math.PI) yaw -= TAU; else if (yaw < -Math.PI) yaw += TAU;
  moving = dragging || yawV !== 0 || pitchV !== 0 || goal !== null || zoomMoving;
  camFromYawPitch(yaw, pitch, cam);
}

// ---------------------------------------------------------------- 시뮬레이션(파면/펄스/점등) — 빛은 항상 서울에서
function simulate(dt) {
  const clock = st.clock, it = st.intro, w = st.waves;
  if (reduced) {
    it.globe = it.seoul = it.arcs = 1; st.intensity = 0.8; st.seoulBoost = 0.3;
    w.n = 3; w.r[0] = 0.5; w.a[0] = 0.8; w.w[0] = 0.14; w.r[1] = 1.25; w.a[1] = 0.5; w.w[1] = 0.2; w.r[2] = 1.9; w.a[2] = 0.3; w.w[2] = 0.3;
    st.pulseArc.fill(-1); st.pulseU.fill(-1); st.flashCity.fill(-1);
    return;
  }
  // 처음부터 희미하게 점이 보이게(0.22 바닥)
  it.globe = 0.22 + 0.78 * smooth((clock - 0.1) / 1.5); it.seoul = smooth((clock - 0.5) / 1.0); it.arcs = smooth((clock - 1.6) / 1.6);
  const i = st.intensity = 0.8;
  // 파면: 한 번에 burst.count 겹을 gap 간격으로 연달아 방출
  if (clock >= nextWave && it.seoul > 0.6) { burstLeft = WC.burst.count; nextBurst = clock; nextWave = clock + lerp(WC.periodMax, WC.periodMin, i); }
  if (burstLeft > 0 && clock >= nextBurst) { waveSlot = (waveSlot + 1) % WC.slots; waveAge[waveSlot] = 0; waveR[waveSlot] = 0; lastSpawn = clock; burstLeft--; nextBurst = clock + WC.burst.gap; }
  const sp = lerp(WC.speedMin, WC.speedMax, i); let n = 0;
  for (let k = 0; k < WC.slots; k++) {
    if (waveAge[k] < 0) continue;
    waveAge[k] += dt; waveR[k] += sp * dt;
    if (waveR[k] > WC.endRadius) { waveAge[k] = -1; continue; }
    const t = waveR[k] / WC.endRadius;
    w.r[n] = waveR[k];
    w.a[n] = Math.pow(1 - t, 1.3) * (0.6 + 0.4 * i) * Math.min(1, waveAge[k] / 0.25);
    w.w[n] = lerp(WC.widthMin, WC.widthMax, i) + WC.widthGrow * waveR[k];
    n++;
  }
  w.n = n; st.seoulBoost = Math.exp(-3 * (clock - lastSpawn));

  // 펄스: 라운드로빈으로 순차 출발(동시 활성 데스크톱 3/모바일 2), 보이는 아크 우선
  const mob = isMobile(), maxP = mob ? AC.maxPulses.mobile : AC.maxPulses.desktop;
  if (it.arcs >= 1 && clock >= nextLaunch) {
    nextLaunch = clock + (mob ? AC.launchEvery.mobile : AC.launchEvery.desktop);
    let active = 0; for (let s = 0; s < MAXP; s++) if (st.pulseArc[s] >= 0) active++;
    if (active < maxP) {
      for (let t = 0; t < NC; t++) {
        const k = (rrArc + 1 + t) % NC; let busy = false;
        for (let s = 0; s < MAXP; s++) if (st.pulseArc[s] === k) busy = true;
        if (busy || renderer.arcVis[k] < 0.1) continue;           // 뒷면 아크는 건너뜀
        for (let s = 0; s < MAXP; s++) if (st.pulseArc[s] < 0) {
          st.pulseArc[s] = k; pulseT0[s] = clock; pulseDur[s] = AC.durBase + (AC.durPerPi * Math.acos(clamp(dotSeoul(k), -1, 1))) / Math.PI; rrArc = k; break;
        }
        break;
      }
    }
  }
  for (let s = 0; s < MAXP; s++) {
    const k = st.pulseArc[s]; if (k < 0) { st.pulseU[s] = -1; continue; }
    const t = (clock - pulseT0[s]) / pulseDur[s];
    if (t < 1) { st.pulseU[s] = easeInOutQuad(t); continue; }
    st.pulseArc[s] = -1; st.pulseU[s] = -1;                        // 도착 → 목적지 점등(동시 2곳까지)
    for (let f = 0; f < AC.maxFlashes; f++) if (st.flashCity[f] < 0) { st.flashCity[f] = k; st.flashAge[f] = 0; break; }
  }
  for (let f = 0; f < NF; f++) if (st.flashCity[f] >= 0) { st.flashAge[f] += dt; if (st.flashAge[f] >= AC.flashLife) st.flashCity[f] = -1; }
}
const sv = renderer.S;
function dotSeoul(k) { const c = CITIES[k], la = c.lat * D2R, lo = c.lng * D2R, cl = Math.cos(la); return cl * Math.sin(lo) * sv[0] + Math.sin(la) * sv[1] + cl * Math.cos(lo) * sv[2]; }

// ---------------------------------------------------------------- 루프
let raf = 0, lastRender = 0, visible = true, lastNow = 0, tick = 0;
let calib = [], skipN = 1, vsync = 16.7;   // 주사율 측정 결과: skipN>1 은 >110Hz 기기에서만
let sumEl = 0, samples = 0, sum = 0, cool = 0, warm = 20, stable = 0, penalty = 0, justUp = false;
const IDLE = () => !reduced && !moving && ((isMobile() && performance.now() - lastInput > PC.idleAfterMs) || videoPlaying || playerOpen);

// 작업 시간(draw+updateMarkers) 평균 + 보조로 프레임 간격(vsync 50Hz 이상일 때만 신뢰 → iOS 저전력 30fps 오탐 방지)
function adapt(work, el, useEl) {
  if (reduced || warm-- > 0) return;
  sum += work; sumEl += el; samples++;
  if (samples < PC.adaptWindow) return;
  const avg = sum / samples, avgEl = sumEl / samples; samples = 0; sum = 0; sumEl = 0;
  const eff = vsync * skipN; // 실제 렌더 간격(120Hz+ 에서 skipN 프레임 건너뜀) — 강등/복구 모두 이 기준
  const slow = avg > PC.workDownMs || (useEl && vsync < 20 && avgEl > Math.max(PC.slowFrameMs, eff * 1.35));
  if (cool > 0) { cool--; return; }
  if (slow && qLevel < 3) {
    qLevel = Math.min(3, qLevel + (avg > PC.workDownMs * 2.2 || avgEl > PC.slowFrameMs * 1.8 ? 2 : 1)); if (justUp) penalty = Math.min(penalty + 1, 3);
    if (qLevel === 1 && dprBase <= 1) qLevel = 2; // DPR 1 이면 1단계(해상도↓)는 효과 없음
    justUp = false; stable = 0; cool = 1; pendingQ = true;
  } else if (!slow && avg < PC.workUpMs && (!useEl || avgEl < eff * 1.2 + 1) && qLevel > 0) {
    if (++stable >= PC.upWindows * (1 << penalty)) { qLevel--; if (qLevel === 1 && dprBase <= 1) qLevel = 0; stable = 0; justUp = true; cool = 2; pendingQ = true; }
  } else stable = 0;
}

function frame(now) {
  raf = requestAnimationFrame(frame);
  if (calib) {
    if (lastNow) calib.push(now - lastNow);
    lastNow = now;
    if (calib.length >= PC.hzCalibFrames) {
      calib.sort((a, b) => a - b); const n = calib.length, med = calib[n >> 1], q1 = calib[n >> 2], q3 = calib[(n * 3) >> 2]; calib = null;
      const lowPower = Math.abs(med - 33.3) < 3 && q3 < 37; // 33ms 안정 = OS 저전력 30fps
      vsync = lowPower ? 33.3 : Math.min(q1, 16.7);
      skipN = vsync < PC.hzSkipBelowMs ? Math.max(2, Math.round(1000 / PC.fpsCap / vsync)) : 1;
    }
  } else if (skipN > 1 && ++tick % skipN) return;       // 120Hz 이상만 N프레임 스킵
  idleNow = !calib && !dirty && IDLE();
  if (idleNow && now - lastRender < PC.idleCapMs - 4) return; // 입력/관성 없는 모바일(또는 영상 재생 중): ~30fps
  const el = lastRender ? now - lastRender : 16.7; lastRender = now;
  const dt = Math.min(el / 1000, 0.05);                  // 복귀/탭 전환 때 dt 튐 방지
  if (reduced && !dirty) return;
  if (!reduced) st.clock += dt;

  if (pendingQ) { pendingQ = false; applyQuality(); root.dataset.q = qLevel; }
  if (allocPending) { allocPending = false; allocCanvas(); }

  stepZoom(dt);
  stepCamera(dt);                                        // 관성 감쇠는 여기 한 곳
  if (moving) ui.noteMotion();
  simulate(dt);

  const t0 = performance.now();
  renderer.draw(st);
  ui.updateMarkers(renderer.mk, W, freeH, st.intro.arcs > 0.7, st.mkFlag);
  adapt(performance.now() - t0, el, !idleNow);
  dirty = false;
  if (reduced && !moving && !goal) stop(); // reduced-motion: 입력이 없으면 rAF 정지(wake/markDirty 가 재시작)
}
function start() { if (!raf && visible && !document.hidden) { calib = []; lastNow = 0; tick = 0; lastRender = 0; raf = requestAnimationFrame(frame); } }
function stop() { cancelAnimationFrame(raf); raf = 0; }
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else { warm = 30; samples = 0; sum = 0; sumEl = 0; start(); } });
if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible ? start() : stop(); }).observe(canvas);

// DPR 변경(모니터 이동/브라우저 줌) 감지 → 캔버스 재할당
function watchDpr() {
  const mq = matchMedia(`(resolution: ${devicePixelRatio}dppx)`);
  mq.addEventListener?.('change', () => { allocPending = true; wake(); watchDpr(); }, { once: true });
}
watchDpr();

layout(); applyQuality();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout); // 폰트 로드 후 릴 폭/높이 재계산
addEventListener('load', layout);
start();
