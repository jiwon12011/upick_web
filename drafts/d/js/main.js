// 시안 D — 부트 · 루프(단 하나) · 적응형 DPR · 폴백
// 순서: DOM 진행원(scroll) + 오버레이(ui)는 즉시 동작 → load/idle 뒤 three 동적 import → 셰이더 웜업 → 캔버스 크로스페이드.
// three/WebGL 실패 = <html class="no-gl"> — CSS 밤하늘 포스터 + DOM 카피만으로 읽힌다.
// URL: ?q=low|high (품질 강제) · ?perf=1 (HUD: 드로우콜·삼각형·프레임 ms·DPR) · ?tone=D (크롬 톤)

import { createScroll } from './scroll.js';
import { createUi, splitChars } from './ui.js';

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.min.js';

const qs = new URLSearchParams(location.search);
const Q = qs.get('q');   // 'low' | 'high' | null
const CONFIG = {
  // DPR 상한 (팀장: 데스크톱·모바일 1.5) / 하한 (perf: 모바일 .85). 하향은 A adaptDpr 규칙 그대로
  dpr: Q === 'low' ? { desktop: 1, mobile: 1, min: 0.85, minMobile: 0.85 }
    : Q === 'high' ? { desktop: 2, mobile: 2, min: 1, minMobile: 1 }
      : { desktop: 1.5, mobile: 1.5, min: 1, minMobile: 0.85 },
  dprAdapt: { warmup: 2.5, frameMs: 28, checkMs: 1000, strikes: 2, step: 0.15 },   // A CONFIG.u.dprAdapt
  stars: { desktop: 2500, mobile: 1200, lowK: 0.5 },
  idleMs: 1000,          // 스크롤이 멈추고 이만큼 지나면 30fps로 (자전만 남은 상태)
  loadWaitMs: 8000, readyWaitMs: 2000,
};

const root = document.documentElement;
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const mqCoarse = matchMedia('(pointer: coarse)');
const mqMobile = matchMedia('(max-width: 640px)');
let reduced = mqReduce.matches;

/* ---------- DOM 진행원 ---------- */
splitChars();
const sectionEls = [...document.querySelectorAll('[data-sec]')];
const scroll = createScroll(sectionEls, { reduced: () => reduced });
const st = scroll.state;
const syncUi = createUi(st, { mobile: () => mqMobile.matches });

/* ---------- 루프 (단 하나) ---------- */
let stage = null;
let running = false, last = 0, time = 0, dirty = true, readyAt = 0;
const canRun = () => !document.hidden;

function kick() {
  dirty = true;
  if (running || !canRun()) return;
  running = true; last = 0;
  requestAnimationFrame(frame);
}

function frame(ms) {
  if (!canRun()) { running = false; return; }
  // 스크롤이 멈추고 1초 지나면 ≈30fps — 시간 기준(30ms 미만이면 건너뜀)이라 30Hz 저전력/120Hz 화면에서도 반으로 또 줄지 않는다
  const idling = !!(stage && last && st.settled && st.idleMs > CONFIG.idleMs && !dirty);
  if (idling && ms - last < 30) { requestAnimationFrame(frame); return; }
  const raw = last ? (ms - last) / 1000 : 0;
  const dt = Math.min(raw, 0.05);                    // delta clamp 50ms (탭 복귀·끊김에 튀지 않게)
  last = ms;
  time += dt;
  dirty = false;

  scroll.update(dt, ms);
  syncUi();
  if (stage) {
    stage.update(dt, time, st, reduced);
    stage.render();
    if (!idling) adaptDpr(raw, ms);                    // 유휴 30fps 간격은 부하 신호가 아니다
    hud?.(ms, raw);
  }
  // 계속 돌 조건: 자전 중(모션 허용) · 관성 진행 중 · 새 입력
  if (canRun() && ((stage && !reduced) || !st.settled || dirty)) requestAnimationFrame(frame);
  else running = false;
}

scroll.onInput(kick);
document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });
mqReduce.addEventListener('change', () => { reduced = mqReduce.matches; kick(); });

/* ---------- 크기 · DPR ---------- */
const view = { w: 0, h: 0, dpr: 1, dprCap: 0 };
const canvas = document.querySelector('[data-gl]');
const dprMax = () => (mqCoarse.matches ? CONFIG.dpr.mobile : CONFIG.dpr.desktop);

function layout() {
  const w = root.clientWidth, h = canvas.clientHeight || innerHeight;   // 캔버스는 100lvh — 주소창 출렁임엔 크기 불변
  const dpr = Math.min(devicePixelRatio || 1, dprMax(), view.dprCap || Infinity);
  if (w === view.w && h === view.h && dpr === view.dpr) return;
  view.w = w; view.h = h; view.dpr = dpr;
  stage?.resize(w, h, dpr);
  kick();
}
let resizeT = 0;
addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(layout, 120); });

// 적응형 DPR (A hero.js adaptDpr 복사 — 워밍업 기준만 'GL 준비 시각'으로 바꿈)
// 워밍업 뒤 프레임 평균이 frameMs를 strikes회 연속 넘으면 step씩 낮추고 <html data-lowfx>(CSS가 패널 블러를 끈다, 되돌리지 않음)
const perf = { ema: 0.016, lastCheck: 0, strikes: 0 };
function adaptDpr(raw, ms) {
  if (raw <= 0 || raw > 0.25) return;
  const A = CONFIG.dprAdapt;
  if (ms - readyAt < A.warmup * 1000) { perf.ema = 0.016; perf.strikes = 0; perf.lastCheck = ms; return; }
  perf.ema += (raw - perf.ema) * 0.05;
  if (ms - perf.lastCheck < A.checkMs) return;
  perf.lastCheck = ms;
  perf.strikes = perf.ema > A.frameMs / 1000 ? perf.strikes + 1 : 0;
  if (perf.strikes < A.strikes) return;
  perf.strikes = 0;
  perf.ema = 0.016;
  root.dataset.lowfx = '';
  const floor = Math.min(mqCoarse.matches ? CONFIG.dpr.minMobile : CONFIG.dpr.min, view.dpr);
  if (view.dpr > floor) {
    view.dpr = Math.max(floor, Math.round((view.dpr - A.step) * 100) / 100);
    view.dprCap = view.dpr;
    stage?.resize(view.w, view.h, view.dpr);
  }
}

/* ---------- ?perf=1 HUD ---------- */
let hud = null;
if (qs.get('perf') === '1') {
  const el = Object.assign(document.createElement('pre'), { className: 'd-hud' });
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  let at = 0, ema = 16;
  hud = (ms, raw) => {
    ema += (raw * 1000 - ema) * 0.1;
    if (ms - at < 500) return;
    at = ms;
    const r = stage.renderer.info.render;
    el.textContent = `calls ${r.calls}  tris ${(r.triangles / 1000).toFixed(1)}k\nframe ${ema.toFixed(1)}ms  dpr ${view.dpr}\nJ ${st.J.toFixed(2)}  seg ${st.seg}`;
  };
}

/* ---------- three 늦은 로드 ---------- */
const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout ${ms}ms`)), ms));
const idle = () => new Promise((res) => (window.requestIdleCallback ? requestIdleCallback(res, { timeout: 1200 }) : setTimeout(res, 200)));
const loaded = () => new Promise((res) => (document.readyState === 'complete' ? res() : addEventListener('load', res, { once: true })));

async function bootGl() {
  await loaded();
  await idle();
  const [THREE, { createStage }] = await Promise.race([Promise.all([import(THREE_URL), import('./stage.js')]), timeout(CONFIG.loadWaitMs)]);
  const coarse = mqCoarse.matches;
  const n = CONFIG.stars[mqMobile.matches || coarse ? 'mobile' : 'desktop'] * (Q === 'low' ? CONFIG.stars.lowK : 1);
  stage = createStage(THREE, { canvas, coarse, antialias: Q === 'low' ? false : (coarse || (devicePixelRatio || 1) < 1.5), starCount: Math.round(n), sections: sectionEls.length });
  if (qs.get('tone')) stage.setTone?.(qs.get('tone'));
  view.w = 0; layout();
  await Promise.race([stage.ready, new Promise((r) => setTimeout(r, CONFIG.readyWaitMs))]);
  stage.update(0, 0, scroll.update(0, performance.now()), reduced);   // 첫 프레임을 그린 뒤 보이기
  stage.render();
  readyAt = performance.now();
  root.classList.add('is-gl');
  kick();
}

layout();
kick();
bootGl().catch((err) => {
  stage = null;
  root.classList.add('no-gl');
  console.warn('[시안 D] three/WebGL 실패 — DOM만으로 표시합니다.', err);
});
