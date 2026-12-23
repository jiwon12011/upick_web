// 시안 F-3D 진입점 — DOM(콘텐츠·기능)을 먼저 살리고, 3D(js/stage.js)는 load + 유휴 뒤에 붙인다.
// 진행원은 하나: passive scroll 리스너 1개 + rAF 루프 1개. 3D와 DOM 패널이 같은 J(js/scroll.js)를 읽는다.
//
// ─── stage.js 인터페이스 계약(3D 담당이 구현) ───────────────────────────────────────────
//   export function createStage({ THREE, canvas, stations, quality }) → stage
//     THREE     : 이미 불러온 three 0.158 모듈(stage.js에서 따로 import하지 않는다 — URL 단일 출처)
//     canvas    : <canvas data-f3-canvas>(alpha 배경, CSS 그라데이션 위)
//     stations  : [{ id, name, side: 'l'|'r'|'c' }] 10개(패널이 놓인 쪽, 3D 주인공은 반대편)
//     quality   : 't1' reduced · 't2' low · 't3' mid · 't4' high
//   stage.ready?        : Promise — 첫 프레임 준비(텍스처 등). 최대 1.5s만 기다린다
//   stage.resize(w, h, dpr)       창 크기 변경 때 1회. renderer.setDrawingBufferSize(w, h, dpr) 하나로(setPixelRatio + setSize 조합 금지)
//   stage.update(J, dt, state)    매 프레임. J = 0~9 연속(정수 = 정거장에 서 있음, 소수 = 이동 중), dt = 초
//     state = { i, travel, read, hold, dwell, end, vh, y, mobile, reduced, focus: { x, y } }
//     focus = 3D 주인공을 둘 화면 지점(0~1, 패널 반대편 · 모바일은 위 40% 안). 카메라 회전만 스무딩하고 J는 그대로 쓴다
//   stage.setQuality?(q) · stage.setTint?(hex) · stage.setDisc?('creamlp'|'jelly') · stage.stats?() → { calls, tris }
//   stage.poke?(x, y)   히어로 젤리 U 누르기(x, y = 화면 0~1). 투명 버튼(.f3-poke) 클릭·Enter·Space
//   stage.dispose()
// 켜기: index.html <html data-gl="on">(또는 ?gl=1). stage.js가 없거나 8s 안에 못 뜨면 no-gl: 크림 그라데이션 + DOM 패널만으로 전부 읽힌다.
// ─────────────────────────────────────────────────────────────────────────────────────────
import { createTour } from './scroll.js';
import { mountNav } from './nav.js';
import { mountMobileCta } from './mcta.js';
import { mountUplayDemo } from './uplay-demo.js';
import { mountPhones } from './phone.js';
import './phone-screen.js';            // 투표 데모·1위 화면(자체 IntersectionObserver)
import { mountSections } from './sections.js';
import { mountGetMotion } from './get-motion.js';
import { mountCursor } from './cursor.js';
import { setBentoNear } from './bento-frame.js';
import './footer.js';                  // 푸터 UPICK 더미 물리(F 그대로)

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.min.js';
const LOAD_WAIT_MS = 8000;
const root = document.documentElement;
const qs = new URLSearchParams(location.search);
const mqReduced = matchMedia('(prefers-reduced-motion: reduce)');
const mqMobile = matchMedia('(max-width: 767px)');
const coarse = matchMedia('(pointer: coarse)').matches;
let Q = root.dataset.q || 't3';
const reduced = () => mqReduced.matches || Q === 't1';

/* ---------- 정거장 ---------- */
const spacers = [...document.querySelectorAll('.f3-st')];
const STATION_NAMES = { hero: 'UPICK', breath: 'Global', vote: 'Vote', check: 'Check', win: 'Your pick', reward: 'Billboard', reel: 'Fans', bento: 'Inside', get: 'Download', footer: 'Hello' };
const stations = spacers.map((s) => {
  const p = s.querySelector('[data-panel]');
  const side = p?.classList.contains('f3-panel--l') ? 'l' : p?.classList.contains('f3-panel--r') ? 'r' : 'c';
  return { id: s.dataset.st, name: STATION_NAMES[s.dataset.st] || s.dataset.st, side };
});
const tour = createTour({ spacers });

/* ---------- F 기능 마운트(콘텐츠 우선: 3D와 무관하게 즉시) ---------- */
if (qs.get('cursor') !== '0') mountCursor();
const nav = mountNav();
mountMobileCta();
mountUplayDemo();
mountPhones(document.querySelectorAll('[data-phone]'));
mountSections();
mountGetMotion();
mountBreathControls();

/* ---------- 3D 무대(늦은 로드) ---------- */
const canvas = document.querySelector('[data-f3-canvas]');
let stage = null;
const view = { w: 0, h: 0, dpr: 1 };

function dprFor(w, h) {
  // 면적 상한: 데스크톱 3.0MP · 모바일 t3 0.8MP · t2 0.5MP. 상한 안에서 기기 DPR까지
  const cap = Q === 't2' ? 0.5e6 : (mqMobile.matches || coarse) ? 0.8e6 : 3.0e6;
  return Math.max(0.5, Math.min(devicePixelRatio || 1, Math.sqrt(cap / Math.max(1, w * h))));
}
function resizeStage() {
  // 버퍼 높이 = 캔버스 CSS 높이(100lvh). innerHeight를 쓰면 주소창이 들락거릴 때 화면 비율이 어긋나고 매번 재할당됐다
  const w = innerWidth, h = canvas?.clientHeight || innerHeight, dpr = dprFor(w, h);
  if (w === view.w && h === view.h && dpr === view.dpr) return;
  Object.assign(view, { w, h, dpr });
  stage?.resize(w, h, dpr);
}

const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout ${ms}ms`)), ms));
const idle = () => new Promise((res) => (window.requestIdleCallback ? requestIdleCallback(res, { timeout: 1200 }) : setTimeout(res, 200)));
const loaded = () => new Promise((res) => (document.readyState === 'complete' ? res() : addEventListener('load', res, { once: true })));
const hasWebGL = () => {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
};

async function bootStage() {
  // 3D는 index.html <html data-gl="on">일 때만 시도(stage.js가 없을 때 404 콘솔 에러를 만들지 않게). ?gl=1 강제 · ?gl=0 끔
  const want = qs.get('gl') === '1' || (root.dataset.gl === 'on' && qs.get('gl') !== '0');
  if (!canvas || !want || Q === 't0' || !hasWebGL()) throw new Error('no-gl (조건)');
  await loaded();
  await idle();
  const [THREE, mod] = await Promise.race([Promise.all([import(THREE_URL), import('./stage.js')]), timeout(LOAD_WAIT_MS)]);
  stage = mod.createStage({ THREE, canvas, stations, quality: Q });
  view.w = 0; resizeStage();
  await Promise.race([stage.ready, new Promise((r) => setTimeout(r, 1500))]);
  root.dataset.stage = 'on';
  kick(true);
}

/* ---------- 프레임 ---------- */
const panels = tour.panels;
const written = panels.map(() => ({ e: -1, x: -1, far: null, live: null }));
const rail = { n: document.querySelector('[data-f3-rail-n]'), name: document.querySelector('[data-f3-rail-name]'), last: -1 };
let lastT = 0, raf = 0, dirty = true, ema = 16, slowFor = 0, wasMoving = null, wasCtaOff = null;
const ctaFrom = Math.max(0, spacers.findIndex((s) => s.dataset.st === 'bento'));
const focus = { x: 0.5, y: 0.5 };
const FAR = 2;   // |정거장 거리| ≥ 2면 visibility:hidden(인접 정거장은 Tab 순서 때문에 남긴다)

function writePanel(k, e, x, far, live = false) {
  const w = written[k], p = panels[k];
  if (!p) return;
  if (w.live !== live) { w.live = live; p.classList.toggle('is-live', live); }   // 블러 허용(현재·다음 = 최대 2장)
  if (w.far !== far) { w.far = far; p.classList.toggle('is-far', far); }
  if (far) return;
  // 소수 3자리로 반올림해 같은 값이면 쓰지 않는다(스타일 무효화 최소화)
  e = Math.round(e * 1000) / 1000; x = Math.round(x * 1000) / 1000;
  if (w.e !== e) { w.e = e; p.style.setProperty('--e', e); }
  if (w.x !== x) { w.x = x; p.style.setProperty('--x', x); }
}

function frame(now) {
  raf = 0;
  const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 1 / 60;
  lastT = now;
  const st = tour.progress(scrollY);

  if (dirty) {
    dirty = false;
    // 패널 상태: 현재 i는 들어와 있음(e 1) · 이동 중엔 나감(x = travel). 다음 패널은 travel만큼 들어옴
    for (let k = 0; k < panels.length; k++) {
      const d = k - st.i;
      if (d === 0) writePanel(k, 1, st.travel, false, st.travel < 0.01);   // 블러는 멈춰 있을 때만
      else if (d === 1) writePanel(k, st.travel, 0, false, false);
      else writePanel(k, d < 0 ? 1 : 0, d < 0 ? 1 : 0, Math.abs(d) >= FAR);
    }
    const moving = st.travel > 0.01;
    if (moving !== wasMoving) { wasMoving = moving; root.classList.toggle('f3-moving', moving); }
    // 모바일 하단 CTA: 벤토(자체 다운로드 카드)·다운로드·푸터 정거장에선 숨긴다(벤토로 들어가는 이동 후반부터)
    const ctaOff = st.J >= ctaFrom - 0.5;
    if (ctaOff !== wasCtaOff) { wasCtaOff = ctaOff; root.classList.toggle('f3-cta-off', ctaOff); }
    if (st.i !== rail.last) onStation(st.i, rail.last);
    nav?.onScroll(scrollY);
    onDwell(st);
  }
  hud?.(st);   // 3D가 없어도(no-gl) J·정거장은 보인다

  if (stage) {
    const side = stations[st.travel > 0.5 ? Math.min(st.i + 1, stations.length - 1) : st.i].side;
    // 3D 주인공 자리: 패널 반대편(데스크톱) · 위 40% 가운데(모바일)
    if (mqMobile.matches) { focus.x = 0.5; focus.y = 0.2; } else { focus.x = side === 'l' ? 0.72 : side === 'r' ? 0.28 : 0.5; focus.y = 0.5; }
    st.mobile = mqMobile.matches; st.reduced = reduced(); st.focus = focus;
    stage.update(st.J, dt, st);
    adapt(dt);
    raf = requestAnimationFrame(frame);   // 3D가 있으면 계속(카메라 회전 스무딩·젤리 숨쉬기). 탭이 숨으면 브라우저가 멈춘다
  }
}
function kick(force) { if (force) dirty = true; if (!raf) raf = requestAnimationFrame(frame); }

addEventListener('scroll', () => { dirty = true; kick(); }, { passive: true });
// 창 크기: rAF로 1회로 모은다. 터치 기기에서 폭이 같고 높이만 150px 이하로 바뀌면(주소창) 무시 —
// 스크롤 기준은 100svh, 캔버스는 100lvh라 둘 다 주소창과 무관하다
let rzQueued = 0, rzW = innerWidth, rzH = innerHeight;
addEventListener('resize', () => {
  if (rzQueued) return;
  rzQueued = requestAnimationFrame(() => {
    rzQueued = 0;
    const w = innerWidth, h = innerHeight;
    if (coarse && w === rzW && Math.abs(h - rzH) <= 150) return;
    rzW = w; rzH = h;
    tour.measure(); resizeStage(); kick(true);
  });
});
tour.onMeasure(() => kick(true));

/* ---------- 적응형 품질: 모바일에서 프레임이 20ms를 넘기면 한 단계 내린다(최대 t2) ---------- */
function adapt(dt) {
  ema += (dt * 1000 - ema) * 0.08;
  if (!(mqMobile.matches || coarse) || Q === 't2' || Q === 't1') return;
  // 느림 누적: 20ms 넘으면 2초, 24ms 넘으면 1초(빠른 하향)
  slowFor = ema > 24 ? slowFor + dt * 2 : ema > 20 ? slowFor + dt : 0;
  if (slowFor < 2) return;
  slowFor = 0;
  Q = Q === 't4' ? 't3' : 't2';
  root.dataset.q = Q;
  stage?.setQuality?.(Q);
  view.w = 0; resizeStage();
}

/* ---------- ?perf=1 HUD ---------- */
let hud = null;
if (qs.get('perf') === '1') {
  const el = Object.assign(document.createElement('pre'), { className: 'f3-hud' });
  el.setAttribute('aria-hidden', 'true');
  document.body.append(el);
  let at = 0;
  hud = (st) => {
    const now = performance.now();
    if (now - at < 500) return;
    at = now;
    const s = stage?.stats?.() || {};
    el.textContent = `calls ${s.calls ?? '-'}  tris ${s.tris != null ? (s.tris / 1000).toFixed(1) + 'k' : '-'}\nframe ${ema.toFixed(1)}ms  dpr ${view.dpr.toFixed(2)}  ${Q}\nJ ${st.J.toFixed(2)}  i ${st.i}  hold ${st.hold.toFixed(2)}`;
  };
}

/* ---------- 정거장 전환 훅 ---------- */
function onStation(i, prev) {
  rail.last = i;
  root.dataset.station = stations[i].id;
  if (rail.n) rail.n.textContent = String(i + 1).padStart(2, '0');
  if (rail.name) rail.name.textContent = stations[i].name;
  // 벤토 iframe: 2정거장 안이면 붙이고 4정거장 밖이면 뗀다(히스테리시스)
  const bento = stations.findIndex((s) => s.id === 'bento');
  const d = Math.abs(i - bento);
  if (d <= 2) setBentoNear(true); else if (d >= 4) setBentoNear(false);
  // 영상: 릴 정거장에서 멀어지면 재생 중인 영상을 멈춘다(동시 재생 최소화)
  const reel = stations.findIndex((s) => s.id === 'reel');
  if (Math.abs(i - reel) > 1) document.querySelectorAll('[data-reel] video').forEach((v) => v.pause());
  if (stations[i].id === 'breath' && prev !== i) countStats();
}

function onDwell() { /* 정거장 안 진행(st.hold·st.read)으로 쓰는 DOM 연출 자리 — 지금은 CSS 변수(--e/--x)로 충분 */ }

/* ---------- 해시 링크·초기 해시: 정거장 도착 위치로 ---------- */
function targetY(el) {
  const k = tour.indexOf(el);
  if (k < 0) return null;
  // 패널 안 오프셋(offsetTop 사슬, 패널까지)으로 긴 패널 속 대상도 화면 위쪽 1/4에 오게
  let off = 0, n = el;
  const panel = panels[k];
  while (n && n !== panel && panel.contains(n)) { off += n.offsetTop; n = n.offsetParent; }
  const read = Math.max(0, panel.offsetHeight - innerHeight);
  return tour.stationY(k) + Math.min(read, Math.max(0, off - innerHeight * 0.25));
}
function goTo(el, smooth) {
  const y = targetY(el);
  if (y == null) return false;
  scrollTo({ top: y, behavior: smooth && !reduced() ? 'smooth' : 'instant' });
  return true;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href^="#"]');
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey) return;
  const id = decodeURIComponent(a.getAttribute('href').slice(1));
  if (!id || id === 'main') return;   // 건너뛰기 링크는 브라우저 기본(포커스 이동)
  const el = id === 'top' ? spacers[0] : document.getElementById(id);
  if (!el) return;
  e.preventDefault();
  if (id === 'top') scrollTo({ top: 0, behavior: reduced() ? 'instant' : 'smooth' });
  else goTo(el, true);
  history.pushState(null, '', `#${id}`);
});
addEventListener('load', () => {
  tour.measure();
  const el = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  if (el) goTo(el, false);
  kick(true);
}, { once: true });

/* ---------- 키보드 포커스 → 그 정거장으로 ---------- */
// 브라우저 기본 포커스 스크롤은 sticky 패널 좌표를 기준으로 해서 이동 중(흐려진) 패널에 멈출 수 있다 → 2프레임 뒤 판정 후 보정
// 직전 Tab 키로 생긴 포커스만 따른다: 데모(uplay-demo.js)의 코드 focus()도 :focus-visible을 받을 수 있어,
// 그것까지 따르면 자동 데모가 사용자의 스크롤을 데모 정거장으로 끌어당겼다
let tabAt = -1e9;
document.addEventListener('keydown', (e) => { if (e.key === 'Tab') tabAt = performance.now(); }, true);
document.addEventListener('focusin', (e) => {
  const el = e.target;
  if (performance.now() - tabAt > 600) return;
  if (!(el instanceof Element) || !el.matches(':focus-visible') || el.closest('.c-nav, .m-cta, .c-store')) return;
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (document.activeElement !== el) return;
    const k = tour.indexOf(el);
    if (k < 0) return;
    const st = tour.progress(scrollY);
    const settled = st.i === k && st.travel < 0.15;
    if (!settled) goTo(el, false);
  }));
});

/* ---------- 정거장 2: 응원색 점·원판 스킨(3D가 있으면 무대로, 없으면 패널 강조색으로) ---------- */
function mountBreathControls() {
  const sec = document.querySelector('[data-breath-scene]');
  if (!sec) return;
  const dots = [...sec.querySelectorAll('[data-breath-dot]')];
  dots.forEach((b) => b.setAttribute('aria-pressed', 'false'));
  sec.addEventListener('click', (e) => {
    const dot = e.target.closest('[data-breath-dot]');
    if (dot) {
      dots.forEach((b) => b.setAttribute('aria-pressed', String(b === dot)));
      root.style.setProperty('--f3-tint', dot.dataset.color);
      stage?.setTint?.(dot.dataset.color);
      return;
    }
    const sw = e.target.closest('[data-disc]');
    if (sw) {
      sec.querySelectorAll('[data-disc]').forEach((b) => b.setAttribute('aria-pressed', String(b === sw)));
      sec.classList.toggle('is-creamlp', sw.dataset.disc === 'creamlp');
      sec.classList.toggle('is-jelly', sw.dataset.disc === 'jelly');
      stage?.setDisc?.(sw.dataset.disc);
    }
  });
}

/* ---------- 정거장 2: 지표 숫자 카운트(첫 도착 1회). 마크업 = 최종값 → reduced·JS 실패면 그대로 ---------- */
let counted = false;
function countStats() {
  if (counted) return;
  counted = true;
  if (reduced()) return;
  const vals = [...document.querySelectorAll('[data-breath-scene] [data-count-to]')];
  const t0 = performance.now(), DUR = 1400;
  const fmt = new Intl.NumberFormat('en-US');
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / DUR), k = 1 - (1 - p) ** 4;
    vals.forEach((v) => {
      const out = v.querySelector('[data-count-val]');
      if (out) out.textContent = fmt.format(Math.round(Number(v.dataset.countTo) * k));
    });
    if (p < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ---------- 히어로 젤리 U 누르기 → stage.poke(x, y) ---------- */
document.querySelector('[data-f3-poke]')?.addEventListener('click', (e) => {
  const b = e.currentTarget;
  let x = e.clientX, y = e.clientY;
  if (!e.detail) {   // 키보드(Enter·Space)는 좌표가 없다 → 버튼 가운데
    const r = b.getBoundingClientRect();
    x = r.left + r.width / 2; y = r.top + r.height / 2;
  }
  stage?.poke?.(x / innerWidth, y / innerHeight);
});

/* ---------- 시작 ---------- */
tour.measure();
kick(true);
bootStage().catch((err) => {
  stage = null;
  root.dataset.stage = 'off';
  root.classList.add('no-gl');
  if (qs.get('perf') === '1' || qs.get('gl') === '1') console.info('[F-3D] 3D 없이 표시합니다 —', err?.message || err);
});
