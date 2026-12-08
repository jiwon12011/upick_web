// 시안 C — 원판 회전 구간(.c-breath, 사용자 확정. 레퍼런스: 원을 따라 기울어진 문구가 아래에서 돌아 올라와 꼭대기에서 수평이 됐다 지나간다)
//
// 구조
// - 원판 레이어는 없다. 카드·색점마다 left 50% · top = 정점, transform-origin = (50%, 50% + R) → 개별 rotate(φ)만. φ = a − θ.
//   문구 원 R_t = 90vw, 정점 (50vw, 34svh). 색점 원은 같은 중심(동심원), 정점 = 모이는 지점 gatherY.
// - 진행: scroll.onSection(scene, fn, { mode: 'pin' }) 하나(새 scroll 리스너 없음). p = 실제 scrollY(actualY) 기준. θ(p)는 단조 3차(PCHIP) → 구간 경계가 부드럽다.
// - 쓰기: 요소당 rotate·opacity(값이 바뀔 때만, toFixed(2)). 색점 비행만 안쪽 <i>에 WAAPI(translate·scale·opacity, 합성).
//   레이아웃 읽기는 scroll.onMeasure에서만(카드는 순수 CSS 단위, 색점 원 반지름·정점·비행 거리는 px로 캐시).
// - 젤리 U(jelly-hero)는 가운데 하단에서 앞면을 유지하며 문구 회전 속도만큼 고개만 돌리고(jelly.breathSway, ±15°),
//   흡수가 끝난 뒤(p .84–1) 축하 한 바퀴. 여기서는 물들임(jelly.tint.*)과 고개 값만 넘긴다. U 좌표는 jelly.breathU() 공유값.
// - 발견성: 색점은 정점에 가까울수록 커지고(<i> scale), 다음 차례 점만 펄스, 데스크톱도 힌트(색점이 화면에 있는 동안만).
//   칸은 원근감(scale .92 + .08·visible, 카드 중심 기준 보정). 마지막 흡수 순간 칸3의 U가 젤리 U와 같이 출렁인다.
// - pin 끝(p .9–1): 아치 바깥 테마 배경(::before)을 --bo로 크림에 페이드 → unpin 때 .c-flow 크림과 끊김 없음.
// - 흡수(데스크톱): 색점이 정점(φ=0)에 닿으면 U 중심(바닥에서 0.55·Uh 위)으로 0.18s ease-in → U가 출렁이며 그 색으로 물든다.
//   되감기: 정점에서 다시 튀어나오고(0.2s) U는 새로 물들지 않는다(바탕색만 직전 흡수색으로).
//   흡수 여부 = θ ≥ 색점 각(스크롤의 순수 함수, 히스테리시스 없음) → 같은 위치면 정·역방향 같은 상태·같은 물들임.
//   한 번에 크게 건너뛰면(빠른 스크롤·앵커 점프·화면 밖) 애니메이션 없이 상태만 맞춘다.
// - 모바일(≤767): 칸1·칸2만, 색점 대신 칩 한 줄(p .8부터) → 탭 미리보기만.
// - reduced-motion: pin·회전 없음. 정적 배치는 css/hero.css, 색점은 장식(inert).
import { EASE } from './ease.js';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

// θ(p) 매듭(도). 데스크톱: A 칸1 등장·머묾 / B 교체 / C 칸2 머묾 / D 칸3·색점 등장 / E 색점 7개 흡수 / F U 수렴·칸3 퇴장
// 수평 정지(|φ| ≤ 2°): 칸1 p .10–.20 · 칸2 .32–.44 · 칸3 .70–.84(1440×900 pin 1980px 기준 ≈ 198/238/277px).
// 색점 88…112°: 마지막 흡수(θ 112)와 칸3 수평이 같은 순간. 매듭 .70을 111로(110이면 마지막 점이 정점 아래 ~270px 머묾). 끝 θ 150 → 칸3이 opacity ~.4로 걸쳐 빈 화면이 없다
const DESK = {
  knots: [[0, -22], [0.10, -2], [0.20, 2], [0.32, 54], [0.44, 58], [0.56, 86], [0.70, 111], [0.84, 114], [1, 150]],
  cards: [0, 56, 112], vis: [28, 44], dot0: 88, dotStep: 4, release: [0.88, 0.96], sway: 400,
};
// 모바일(원판 없음): 문구 3장이 위쪽 한 자리에서 차례로 올라와 바뀐다(세로 자막 넘김).
// cards[i] = [들어옴 p, 나감 p](나감 > 1 = 끝까지). 칸1은 p .06부터: 히어로 U가 시트 가운데로 내려오는 동안(settle .13) 문구를 가리지 않게.
// 칩 판 p .32–.64(마지막 칩 흡수 직후 같이 빠진다), 칩 7개 흡수 p .40–.58 — 가운데부터 바깥으로(남은 칩이 한쪽으로 쏠리지 않게)
const MOB = { cards: [[0.06, 0.28], [0.32, 0.62], [0.66, 2]], fade: 0.06, chips: [0.32, 0.64], absorb: [0.40, 0.58], order: [3, 2, 4, 1, 5, 0, 6], focus: 0.36 };
const BG = [0.9, 1];     // 아치 바깥 테마 배경 → 크림 페이드(pin p)
const JUMP = 6;          // 한 번에 이만큼(도) 넘게 움직이면 비행 애니메이션 없이 상태만
const FLY_MS = 180, POP_MS = 200;

// 단조 3차 Hermite(PCHIP, Fritsch–Carlson): 매듭 사이 오버슈트 없이 C1 연속
function pchip(knots) {
  const n = knots.length, x = knots.map((k) => k[0]), y = knots.map((k) => k[1]);
  const d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; }
    const w1 = 2 * (x[i + 1] - x[i]) + (x[i] - x[i - 1]), w2 = (x[i + 1] - x[i]) + 2 * (x[i] - x[i - 1]);
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return (p) => {
    p = clamp(p, x[0], x[n - 1]);
    let i = 0;
    while (i < n - 2 && p > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (p - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * y[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
const thetaD = pchip(DESK.knots);
const thetaSlope = (f, p) => (f(p + 0.004) - f(p - 0.004)) / 0.008;   // 도/p
const visible = (phi, [a, b]) => { const q = Math.abs(phi); return q <= a ? 1 : q >= b ? 0 : 1 - (q - a) / (b - a); };

export function mountBreath({ scroll, jelly }) {
  const scene = document.querySelector('[data-breath-scene]');
  if (!scene || !scroll?.onSection) return null;
  const stage = scene.querySelector('.c-breath__stage');
  // 원판 스킨: LP판(기본, css/hero.css .c-breath.is-lp) / 젤리 반투명 판(.is-jelly) / 크림 바탕 LP(.is-creamlp) / 크림 판(클래스 없음).
  // ?disc= 쿼리 > localStorage > LP. 비교 시안용 — 토글 버튼은 HTML에 없는 스킨만 여기서 채운다(index.html 그대로)
  const DISC_KEY = 'upick-c-disc-v2';   // v2: 기본이 LP로 바뀌어 예전 저장값(크림 자동 저장분) 무시
  const SKINS = { lp: 'LP판', jelly: '젤리 판', creamlp: '크림 LP', cream: '크림 판' };
  const discSwitch = scene.querySelector('[data-breath-switch]');
  if (discSwitch) {
    let prevBtn = null;
    for (const [k, label] of Object.entries(SKINS)) {
      let b = discSwitch.querySelector(`[data-disc="${k}"]`);
      if (!b) {
        b = document.createElement('button');
        b.type = 'button'; b.dataset.disc = k; b.textContent = label; b.setAttribute('aria-pressed', 'false');
      }
      if (prevBtn) prevBtn.after(b); else discSwitch.prepend(b);   // 순서: LP → 젤리 → 크림 LP → 크림
      prevBtn = b;
    }
  }
  let disc = 'lp', armV = '', siV = '';
  const hasArm = () => disc !== 'cream';
  const setDisc = (v) => {
    disc = v in SKINS ? v : 'lp';
    scene.classList.toggle('is-lp', disc === 'lp');
    scene.classList.toggle('is-jelly', disc === 'jelly');
    scene.classList.toggle('is-creamlp', disc === 'creamlp');
    discSwitch?.querySelectorAll('[data-disc]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.disc === disc)));
    armV = ''; siV = ''; stage.style.removeProperty('--si');
    if (mode && mode !== 'reduced') update(lastP, false);
  };
  let discInit = new URLSearchParams(location.search).get('disc');
  if (!discInit) { try { discInit = localStorage.getItem(DISC_KEY); } catch { /* 무시 */ } }
  // 사용자가 고를 때만 저장(첫 로드는 쓰지 않는다). 쿼리가 우선이라 주소에 ?disc=가 있으면 같이 바꾼다(hero-theme.js choose()와 같은 방식)
  const chooseDisc = (v) => {
    const val = v in SKINS ? v : 'lp';
    try { localStorage.setItem(DISC_KEY, val); } catch { /* 저장 불가 환경 무시 */ }
    const url = new URL(location.href);
    if (url.searchParams.has('disc')) { url.searchParams.set('disc', val); history.replaceState(history.state, '', url); }
    setDisc(val);
  };
  discSwitch?.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-disc]') : null;
    if (b) chooseDisc(b.dataset.disc);
  });
  const cards = [...scene.querySelectorAll('[data-breath-card]')].map((el) => ({ el, r: '', o: '' }));
  const group = scene.querySelector('[data-breath-dots]');
  const dots = [...scene.querySelectorAll('[data-breath-dot]')].map((el, i) => ({
    el, i, dot: el.querySelector('i'), hex: el.dataset.color, a: DESK.dot0 + i * DESK.dotStep,
    absorbed: false, anim: null, r: '', o: '', s: '', off: null, next: false,
  }));
  const hint = scene.querySelector('.c-breath__hint');
  const arm = scene.querySelector('.c-breath__arm');
  const bigU = scene.querySelector('.c-breath__card--3 b');

  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMq = matchMedia('(max-width: 767px)');
  let mode = '', fly = 0, th = NaN, lastP = 0, live = false, groupO = '', groupOff = null, bo = '', hintOn = null, swayV = NaN, mPrev = NaN;

  const write = (o, el, key, prop, v) => { if (o[key] !== v) { o[key] = v; el.style[prop] = v; } };
  const setOff = (d, off) => {
    if (d.off === off) return;
    d.off = off;
    d.el.classList.toggle('is-off', off);   // 포인터만 뺀다. 탭 순서는 항상 유지(포커스 시 그 색점이 보이는 위치로 스크롤, 아래 focusin)
  };
  const lastAbsorbed = () => { for (let i = dots.length - 1; i >= 0; i--) if (dots[i].absorbed) return dots[i].hex; return null; };

  // 모드 전환(데스크톱 ↔ 모바일 ↔ reduced): 인라인 상태를 비우고 처음부터 다시 맞춘다
  function reset() {
    th = NaN; groupO = ''; groupOff = null; bo = ''; hintOn = null; swayV = NaN; mPrev = NaN;
    scene.style.removeProperty('--bo');
    siV = ''; stage.style.removeProperty('--si');
    hint?.classList.remove('is-on');
    cards.forEach((c) => { c.r = c.o = c.t = ''; c.el.style.rotate = ''; c.el.style.opacity = ''; c.el.style.transform = ''; });
    dots.forEach((d) => {
      d.anim?.cancel(); d.anim = null; d.absorbed = false; d.r = d.o = d.s = ''; d.off = null; d.next = false;
      d.el.style.rotate = ''; d.el.style.opacity = ''; d.dot.style.scale = ''; d.el.classList.remove('is-off', 'is-next');
    });
    jelly?.breathSway?.(0);
    if (group) { group.style.opacity = ''; group.classList.remove('is-off'); }
    jelly?.tint?.base(null);
    jelly?.tint?.release(1);
  }

  // ---------- 측정(scroll.onMeasure: 등록 즉시 + measure마다). 레이아웃은 여기서만 읽는다 ----------
  function measure() {
    const reduced = reducedMq.matches, mobile = mobileMq.matches;
    const next = reduced ? 'reduced' : mobile ? 'mobile' : 'desk';
    if (next !== mode) { mode = next; reset(); }
    // 정적(reduced) 색점은 장식: 버튼 기능·접근성 트리에서 뺀다
    if (group) { group.inert = reduced; if (reduced) group.setAttribute('aria-hidden', 'true'); else group.removeAttribute('aria-hidden'); }
    if (mobile) {
      // 칩 → U 중심 비행 벡터(stage 좌표). pin 중 stage 윗변 = 화면 윗변이라 U 화면 좌표를 그대로 쓴다.
      // <i>는 흡수 후 WAAPI translate가 남아 있을 수 있어 버튼(움직이지 않음) 중심으로 잰다
      const sr = stage.getBoundingClientRect(), U = jelly?.breathU?.();
      const ux = U ? U.x : sr.width / 2, uy = U ? U.bottom - 0.55 * U.h : sr.height * 0.8;
      dots.forEach((d) => {
        const r = d.el.getBoundingClientRect();
        d.fx = ux - (r.left + r.width / 2 - sr.left);
        d.fy = uy - (r.top + r.height / 2 - sr.top);
      });
      if (!reduced) update(lastP, false);
      return;
    }
    // H = 100svh(px). pin일 때 stage = 100svh, reduced(데스크톱)는 stage = 130svh
    const W = stage.clientWidth, H = stage.clientHeight / (reduced ? 1.3 : 1), vw = innerWidth / 100;
    if (!W || !H) return;
    const dd = clamp(2.6 * vw, 26, 4.2 * H / 100);   // 색점 지름(CSS clamp(26px,2.6vw,4.2svh)과 같은 식)
    const Rt = 90 * vw, cy = (innerHeight <= 520 && !reduced ? 0.30 : 0.34) * H + Rt;   // 문구 원 중심(카드는 CSS 90vw·34svh, 낮은 가로 화면 30svh)
    let gy;
    if (reduced) gy = 0.72 * H;
    else {
      // 모이는 지점: 52svh, 단 U 윗면(실측 = 바닥 − Uh, 점 꼭대기)에서 색점 1.2개 + 2svh 위
      const U = jelly?.breathU?.();
      const top = U ? U.bottom - U.h : H;
      gy = Math.min(0.52 * H, top - 1.2 * dd - 0.02 * H);
      fly = U ? (U.bottom - 0.55 * U.h) - gy : 0.3 * H;   // 흡수 비행 거리(정점 → U 중심)
      // 젤리·크림 LP 스킨의 라벨 원(U 뒤): 중심 = U 중심, 반지름 ≈ U 높이의 .62(css/hero.css --uy · --lab)
      if (U) { scene.style.setProperty('--uy', `${(U.bottom - 0.55 * U.h).toFixed(1)}px`); scene.style.setProperty('--lab', `${(0.62 * U.h).toFixed(1)}px`); }
    }
    const Rd = reduced ? 90 * vw - 0.18 * H : cy - gy;   // 동심원(reduced는 정점 72svh 기준 같은 반지름 식)
    scene.style.setProperty('--gy', `${gy.toFixed(1)}px`);
    scene.style.setProperty('--rd', `${Rd.toFixed(1)}px`);
    if (!reduced) update(lastP, false);
  }

  // ---------- 흡수 / 해제 ----------
  // 비행 벡터: 데스크톱 = 정점에서 곧장 아래(U 중심), 모바일 = 칩 자리에서 U 중심(measure가 잰 값)
  const flyVec = (d) => (mode === 'mobile' ? [d.fx || 0, d.fy || 0] : [0, fly]);
  function absorb(d, animate) {
    d.absorbed = true;
    d.anim?.cancel();
    const [fx, fy] = flyVec(d), dur = mode === 'mobile' ? FLY_MS * 1.6 : FLY_MS;   // 모바일 칩은 옆에서 비스듬히 날아가 거리가 길다
    d.anim = d.dot.animate([
      { translate: '0 0', scale: 1, opacity: 1 },
      { translate: `${(fx * 0.7).toFixed(1)}px ${(fy * 0.7).toFixed(1)}px`, scale: 0.51, opacity: 1, offset: 0.7 },
      { translate: `${fx.toFixed(1)}px ${fy.toFixed(1)}px`, scale: 0.3, opacity: 0 },
    ], { duration: animate ? dur : 0, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' });
    if (animate) jelly?.tint?.absorb(d.hex, dur);   // 닿는 순간 출렁임 + 물들임
    else jelly?.tint?.base(lastAbsorbed());
    // 마지막 색점: 칸3의 U가 젤리 U 출렁임과 같은 순간 1 → 1.18 → 1
    if (animate && d.i === dots.length - 1 && bigU?.animate) {
      bigU.animate([{ scale: 1 }, { scale: 1.18, offset: 0.4 }, { scale: 1 }], { duration: 420, delay: FLY_MS, easing: EASE.jelly });
    }
  }
  function release(d, animate) {
    d.absorbed = false;
    d.anim?.cancel();
    const [fx, fy] = flyVec(d);
    d.anim = animate ? d.dot.animate([
      { translate: `${(fx * 0.25).toFixed(1)}px ${(fy * 0.25).toFixed(1)}px`, scale: 0.3, opacity: 0 },
      { translate: '0 0', scale: mode === 'mobile' ? 1 : 1.3, opacity: 1 },   // 데스크톱: 정점 바로 아래 = 근접 scale(~1.3)과 이어지게
    ], { duration: POP_MS, easing: EASE.jelly }) : null;
    jelly?.tint?.base(lastAbsorbed());   // 되감기: U는 새로 물들지 않는다(바탕만 직전 흡수색)
  }

  // 바깥 테마 배경 → 크림(pin 끝)
  function setBg(p) {
    const b = (1 - smooth((p - BG[0]) / (BG[1] - BG[0]))).toFixed(2);
    if (b !== bo) { bo = b; if (b === '1.00') scene.style.removeProperty('--bo'); else scene.style.setProperty('--bo', b); }
  }

  // ---------- 모바일 장면: 세로 자막 넘김 + 칩 판 → U 흡수(원판·회전 없음) ----------
  function updateMobile(p, animateOk) {
    const animate = animateOk && live && Number.isFinite(mPrev) && Math.abs(p - mPrev) < 0.03;   // 크게 건너뛰면 상태만
    mPrev = p;
    // 문구: 아래 6svh에서 올라와 자리 잡고, 나갈 때 위로 6svh 밀리며 사라진다
    cards.forEach((c, i) => {
      const [a, b] = MOB.cards[i];
      const e = smooth((p - a) / MOB.fade), x = smooth((p - b) / MOB.fade);
      const ty = (1 - e) * 6 - x * 6;
      write(c, c.el, 'r', 'rotate', '');
      write(c, c.el, 'o', 'opacity', (e * (1 - x)).toFixed(2));
      write(c, c.el, 't', 'transform', Math.abs(ty) < 0.01 ? '' : `translateY(${ty.toFixed(2)}svh)`);
    });
    if (swayV !== 0) { swayV = 0; jelly?.breathSway?.(0); }
    setBg(p);
    // 칩 판
    const [c0, c1] = MOB.chips;
    const o = smooth((p - c0) / 0.05) * (1 - smooth((p - (c1 - 0.05)) / 0.05));
    if (group && groupO !== (groupO = o.toFixed(2))) group.style.opacity = groupO;
    const off = o < 0.5;
    if (group && groupOff !== off) { groupOff = off; group.classList.toggle('is-off', off); }
    // 칩 흡수: 스크롤에 따라 하나씩(p의 순수 함수 → 되감으면 같은 자리로 돌아온다)
    const [s0, s1] = MOB.absorb, step = (s1 - s0) / (dots.length - 1);
    for (const d of dots) {
      const pa = s0 + MOB.order.indexOf(d.i) * step;
      if (!d.absorbed && p >= pa) absorb(d, animate);
      else if (d.absorbed && p < pa) release(d, animate);
      setOff(d, d.absorbed || off);
    }
    // 끝(p .90–.98): 물들임을 브랜드색으로 수렴(데스크톱 F 구간과 같은 역할)
    jelly?.tint?.release(+(1 - smooth((p - 0.90) / 0.08)).toFixed(3));
  }

  // ---------- 장면(p → θ → 각 요소 φ) ----------
  function update(p, animateOk = true) {
    if (mode === 'reduced' || !mode) return;
    if (mode === 'mobile') { updateMobile(p, animateOk); return; }
    const C = DESK;
    const prev = th;
    const f = thetaD;
    th = f(p);
    const animate = animateOk && live && Number.isFinite(prev) && Math.abs(th - prev) < JUMP;
    // 원근: scale .92 + .08·visible. scale은 먼 transform-origin(원 중심) 기준이라 transform으로 카드 중심 기준이 되게 보정
    const R = 90;
    // LP판: pin 끝(p .9~)에 판(비닐·테, --lpo)이 빠질 때 문구도 같이 빠진다. 안 그러면 칸3(끝 θ 150에서 opacity ~.4)이
    // 기운 채 왼쪽 가장자리에 회색 글자 조각으로 남는다. --lpo와 같은 식(css/hero.css: clamp(bo·2-1)) → 매듭·속도는 그대로
    const lpo = scene.classList.contains('is-lp') ? clamp(2 * (1 - smooth((p - BG[0]) / (BG[1] - BG[0]))) - 1) : 1;
    cards.forEach((c, i) => {
      const phi = C.cards[i] - th, v = visible(phi, C.vis), k = 0.92 + 0.08 * v;
      write(c, c.el, 'r', 'rotate', `${phi.toFixed(2)}deg`);
      write(c, c.el, 'o', 'opacity', (v * lpo).toFixed(2));
      write(c, c.el, 't', 'transform', k > 0.9995 ? '' : `scale(${k.toFixed(3)}) translateY(${(-R * (1 - k) / k).toFixed(3)}vw)`);
    });
    // U 고개: 문구 회전 속도(-1..1). 정지 구간 0 → 앞면
    const sw = +Math.tanh(thetaSlope(f, p) / C.sway).toFixed(3);
    if (sw !== swayV) { swayV = sw; jelly?.breathSway?.(sw); }
    setBg(p);
    // LP 톤암(피벗 회전, 도): pin 시작에 판 밖(-20)에서 판 위로 내려앉고(p 0–.06) → 재생하듯 안쪽으로 천천히(0 → +5)
    // + 문구 회전 속도만큼 살짝 흔들림(±1.5) → 끝(p .86–.94)에 다시 판 밖으로. 크림 전환(--lpo)보다 먼저 빠진다
    // 젤리·크림 LP: 판 층·톤암을 pin 첫 10%에 걸쳐 들인다(--si, stage에만 써서 장면 전체 재계산 없이)
    if (disc === 'jelly' || disc === 'creamlp') {
      const si = smooth(p / 0.1).toFixed(2);
      if (si !== siV) { siV = si; if (si === '1.00') stage.style.removeProperty('--si'); else stage.style.setProperty('--si', si); }
    }
    if (hasArm()) {
      const on = smooth(p / 0.06) * (1 - smooth((p - 0.86) / 0.08));
      const a = -20 * (1 - on) + on * (5 * smooth((p - 0.06) / 0.8) + 1.5 * sw);
      const av = `${a.toFixed(2)}deg`;
      if (av !== armV) { armV = av; (arm || scene).style.setProperty('--arm', av); }   // 톤암에만 씀(장면 전체 스타일 재계산 방지)
    }
    // 색점: 정점 도착 = 흡수, 정점 아래로 되감기 = 해제(θ의 순수 함수). 정점에 가까울수록 커진다(<i> scale, 흡수 비행 중엔 WAAPI가 덮음)
    let next = null, anyOn = false;
    for (const d of dots) {
      if (!d.absorbed && th >= d.a) absorb(d, animate);
      else if (d.absorbed && th < d.a) release(d, animate);
      const phi = d.absorbed ? 0 : d.a - th;
      const o = d.absorbed ? 1 : visible(phi, DESK.vis);
      write(d, d.el, 'r', 'rotate', `${phi.toFixed(2)}deg`);
      write(d, d.el, 'o', 'opacity', o.toFixed(2));
      write(d, d.dot, 's', 'scale', d.absorbed ? '' : (1 + 0.35 * Math.max(0, 1 - Math.abs(phi) / 28)).toFixed(3));
      setOff(d, d.absorbed || o < 0.5);
      if (!d.absorbed && o >= 0.5) { if (Math.abs(phi) <= 26) anyOn = true; if (!next) next = d; }   // 힌트: 점이 원 위쪽에 들어와야(칸2 머묾 중엔 끔)
    }
    for (const d of dots) { const n = d === next; if (n !== d.next) { d.next = n; d.el.classList.toggle('is-next', n); } }
    if (hint && anyOn !== hintOn) { hintOn = anyOn; hint.classList.toggle('is-on', anyOn); }
    // F 구간: 남은 물들임을 스크롤에 맞춰 0으로(U가 브랜드색으로 수렴)
    jelly?.tint?.release(+(1 - smooth((p - DESK.release[0]) / (DESK.release[1] - DESK.release[0]))).toFixed(3));
  }

  // 탭 = 1초 미리보기(상태 대입 + wake만). 흡수된 점·숨은 점은 is-off(포인터만 빠진다. 탭 순서는 유지 — 아래 focusin이 그 점이 보이는 위치로 스크롤)
  group?.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-breath-dot]') : null;
    if (!b || b.classList.contains('is-off') || mode === 'reduced') return;
    jelly?.tint?.preview(b.dataset.color);
  });

  // 키보드: 색점은 항상 탭 순서에 있다. 키보드 포커스(:focus-visible)가 들어오면 그 색점이 정점 바로 아래(흡수 전)에 보이는
  // 스크롤 위치로 즉시 옮긴다(모바일은 칩 줄이 다 보이는 p). 마우스 클릭 포커스는 이동하지 않는다.
  const thetaInv = (f, target) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (f(m) < target) lo = m; else hi = m; } return lo; };
  group?.addEventListener('focusin', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-breath-dot]') : null;
    if (!b || mode === 'reduced' || !mode || !sec.span || !b.matches(':focus-visible')) return;
    const d = dots.find((x) => x.el === b);
    if (!d) return;
    const p = mode === 'mobile' ? MOB.focus : thetaInv(thetaD, d.a - 5);
    const y = Math.round(sec.top + p * sec.span);
    if (Math.abs(scrollY - y) < 2) return;
    window.scrollTo({ top: y, behavior: 'instant' });
    lastP = p; update(p, false);   // 회전·불투명도를 바로 맞춰 브라우저의 포커스 스크롤이 엉뚱한 곳으로 가지 않게
    requestAnimationFrame(() => { if (Math.abs(scrollY - y) > 2) window.scrollTo({ top: y, behavior: 'instant' }); });
  });

  setDisc(discInit in SKINS ? discInit : 'lp');
  const sec = { top: 0, span: 0 };
  const offMeasure = scroll.onMeasure?.(measure) || (measure(), () => {});
  const offSection = scroll.onSection(scene, (_, { visible: vis, actualY, top, height, vh }) => {
    if (vis !== live) { live = vis; scene.classList.toggle('is-live', vis); }   // will-change는 보일 때만
    sec.top = top; sec.span = Math.max(1, height - vh);
    lastP = clamp((actualY - top) / Math.max(1, height - vh));
    update(lastP);
  }, { mode: 'pin' });
  reducedMq.addEventListener?.('change', () => { measure(); scroll.refresh?.(); });

  return { destroy() { offMeasure(); offSection(); } };
}
