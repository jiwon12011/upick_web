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
// - 모바일(≤767): 원판 없음. 문구 3장이 흰 카드로 아래에서 올라와 덱처럼 쌓이고(앞 카드는 위로 밀리며 작아져 윗변만 보인다), 응원색 칩 한 줄은 다 쌓인 뒤 활성 → 탭 미리보기(흡수 없음).
// - reduced-motion: pin·회전 없음. 정적 배치는 css/hero.css, 색점은 장식(inert).
import { EASE } from './ease.js';
import { dev } from './dev.js';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

// θ(p) 매듭(도). 데스크톱: A 칸1 등장·머묾 / B 교체 / C 칸2 머묾 / D 칸3·색점 등장 / E 색점 7개 흡수 / F U 수렴·칸3 퇴장
// 수평 정지(|φ| ≤ 2°): 칸1 p .10–.20 · 칸2 .32–.44 · 칸3 .70–.84(1440×900 pin 1980px 기준 ≈ 198/238/277px).
// 색점 88…112°: 마지막 흡수(θ 112)와 칸3 수평이 같은 순간. 매듭 .70을 111로(110이면 마지막 점이 정점 아래 ~270px 머묾). 끝 θ 150 → 칸3이 opacity ~.4로 걸쳐 빈 화면이 없다
const DESK = {
  knots: [[0, -22], [0.10, -2], [0.20, 2], [0.32, 54], [0.44, 58], [0.56, 86], [0.70, 111], [0.84, 114], [1, 150]],
  cards: [0, 56, 112], vis: [28, 44], dot0: 88, dotStep: 4, release: [0.88, 0.96], sway: 400,
};
// 모바일(원판 없음): 문구 3장이 흰 카드로 아래에서 올라와 내비 아래 같은 자리(css --dk)에 덱처럼 쌓인다.
// cards[i] = [올라오기 시작 p, 자리 잡는 p]. 덱 쌓기: 새 카드가 오면 앞 카드는 위로(--pk씩) 밀리며 작아져 윗변만 살짝 보인다(back = 뒤 카드들의 진행 합).
// 끝(out)에서 카드·칩을 투명하게 빼서 와이프 그라데이션 위에 반투명 잔상이 남지 않게 한다
// 칸1은 p .06부터: 히어로 U가 가운데로 내려오는 동안(settle .13) 가리지 않게. 칩(응원색)은 카드1이 자리 잡을 즈음 p .20–.30에 떠올라 활성.
// pin 250svh(진행 구간 1.5화면)라 빈 화면 없이 바로 다음 섹션으로
const MOB = { cards: [[0.06, 0.24], [0.30, 0.48], [0.54, 0.72]], rise: 40, tilt: 4, backScale: 0.08, out: [0.92, 0.98], chips: [0.20, 0.30], focus: 0.5 };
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
  // 원판 스킨: 크림 바탕 LP(기본, .is-creamlp) / 젤리 반투명 판(.is-jelly). 둘 다 톤암 있음.
  // ?disc= 쿼리 > localStorage > 크림 LP. 비교 시안용 — 토글 버튼은 HTML에 없는 스킨만 여기서 채운다(index.html 그대로)
  const DISC_KEY = 'upick-c-disc-v4';   // v4: 숫자(stats) 실험이 기본이 돼 예전 저장값(크림 LP 등) 무시
  // 토글: 크림 LP · 젤리 판(최종 후보) + 숫자(stats, 실험: 원판 대신 "글로벌 팬덤 플랫폼 UPICK" + 카운트업 지표). 알 수 없는 값은 숫자로 떨어진다
  const SKINS = { creamlp: '크림 LP', jelly: '젤리 판', stats: '숫자' };
  const DEF_DISC = 'stats';
  const discSwitch = scene.querySelector('[data-breath-switch]');
  if (discSwitch) {
    let prevBtn = null;
    for (const [k, label] of Object.entries(SKINS)) {
      let b = discSwitch.querySelector(`[data-disc="${k}"]`);
      if (!b) {
        b = document.createElement('button');
        b.type = 'button'; b.dataset.disc = k; b.textContent = label; b.setAttribute('aria-pressed', 'false');
      }
      if (prevBtn) prevBtn.after(b); else discSwitch.prepend(b);   // 순서: 크림 LP → 젤리 판
      prevBtn = b;
    }
  }
  let disc = DEF_DISC, armV = '', siV = '';
  const setDisc = (v) => {
    const prevDisc = disc;
    disc = v in SKINS ? v : DEF_DISC;
    scene.classList.toggle('is-jelly', disc === 'jelly');
    scene.classList.toggle('is-creamlp', disc === 'creamlp');
    scene.classList.toggle('is-stats', disc === 'stats');
    scene.setAttribute('aria-labelledby', disc === 'stats' ? 'stats-title' : 'breath-title');
    if (disc === 'stats' && reducedMq.matches) statsFinal(); else statsReset();
    // 숫자 스킨은 섹션 높이(pin 길이)가 달라 스킨이 바뀌면 다시 잰다(jelly-hero·scroll이 pin 길이를 이 높이에서 읽는다)
    if (prevDisc !== disc && mode) requestAnimationFrame(() => { measure(); scroll.refresh?.(); jelly?.relayout?.(); });   // relayout: U 착지점(숫자 스킨 = 타이틀 U 자리 ↔ 원판 가운데 하단) 원복·재측정
    discSwitch?.querySelectorAll('[data-disc]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.disc === disc)));
    armV = ''; siV = ''; stage.style.removeProperty('--si');
    if (mode && mode !== 'reduced') update(lastP, false);
  };
  let discInit = new URLSearchParams(location.search).get('disc');
  if (!discInit) { try { discInit = localStorage.getItem(DISC_KEY); } catch { /* 무시 */ } }
  // 사용자가 고를 때만 저장(첫 로드는 쓰지 않는다). 쿼리가 우선이라 주소에 ?disc=가 있으면 같이 바꾼다(hero-theme.js choose()와 같은 방식)
  const chooseDisc = (v) => {
    const val = v in SKINS ? v : DEF_DISC;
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
  let pinLen = 0;   // 모바일 pin 길이(CSS 기준): 주소창 접힘·펼침으로 innerHeight가 바뀌어도 p가 흔들리지 않게(scroll.js의 height - vh 대신)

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
    if (reduced && disc === 'stats') statsFinal();
    pinLen = next === 'mobile' ? Math.max(0, scene.offsetHeight - stage.offsetHeight) : 0;
    // 정적(reduced) 색점은 장식: 버튼 기능·접근성 트리에서 뺀다
    if (group) { group.inert = reduced; if (reduced) group.setAttribute('aria-hidden', 'true'); else group.removeAttribute('aria-hidden'); }
    if (mobile) { if (!reduced) update(lastP, false); return; }   // 모바일은 순수 CSS 단위라 잴 레이아웃이 없다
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
    }
    const Rd = reduced ? 90 * vw - 0.18 * H : cy - gy;   // 동심원(reduced는 정점 72svh 기준 같은 반지름 식)
    scene.style.setProperty('--gy', `${gy.toFixed(1)}px`);
    scene.style.setProperty('--rd', `${Rd.toFixed(1)}px`);
    if (!reduced) update(lastP, false);
  }

  // ---------- 흡수 / 해제 ----------
  // 비행 벡터(데스크톱): 정점에서 곧장 아래(U 중심)
  const flyVec = () => [0, fly];
  function absorb(d, animate) {
    d.absorbed = true;
    d.anim?.cancel();
    const [fx, fy] = flyVec(), dur = FLY_MS;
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
    const [fx, fy] = flyVec();
    d.anim = animate ? d.dot.animate([
      { translate: `${(fx * 0.25).toFixed(1)}px ${(fy * 0.25).toFixed(1)}px`, scale: 0.3, opacity: 0 },
      { translate: '0 0', scale: 1.3, opacity: 1 },   // 정점 바로 아래 = 근접 scale(~1.3)과 이어지게
    ], { duration: POP_MS, easing: EASE.jelly }) : null;
    jelly?.tint?.base(lastAbsorbed());   // 되감기: U는 새로 물들지 않는다(바탕만 직전 흡수색)
  }

  // 바깥 테마 배경 → 크림(pin 끝)
  function setBg(p) {
    const b = (1 - smooth((p - BG[0]) / (BG[1] - BG[0]))).toFixed(2);
    if (b !== bo) { bo = b; if (b === '1.00') scene.style.removeProperty('--bo'); else scene.style.setProperty('--bo', b); }
  }

  // ---------- 모바일 장면: 유리 카드 3장이 올라와 쌓인다(원판·회전·흡수 없음) ----------
  function updateMobile(p) {
    // 카드(덱): 아래에서 올라와 같은 자리에 앞면으로 붙는다. 뒤 카드가 올라온 만큼(back) 앞 카드는 위로 밀리며 작아진다(앞 카드 글자는 가리지 않는다)
    const es = MOB.cards.map(([a, b]) => smooth((p - a) / (b - a)));
    const out = smooth((p - MOB.out[0]) / (MOB.out[1] - MOB.out[0]));
    cards.forEach((c, i) => {
      let back = 0;
      for (let j = i + 1; j < es.length; j++) back += es[j];
      const e = es[i], tilt = (1 - e) * MOB.tilt * (i % 2 ? 1 : -1), k = 1 - MOB.backScale * back;
      write(c, c.el, 'r', 'rotate', '');
      write(c, c.el, 'o', 'opacity', (e * (1 - out)).toFixed(2));
      write(c, c.el, 't', 'transform', `translateY(calc(var(--pk) * ${(-back).toFixed(3)} + ${((1 - e) * MOB.rise).toFixed(2)}svh)) rotate(${tilt.toFixed(2)}deg) scale(${k.toFixed(3)})`);
    });
    if (swayV !== 0) { swayV = 0; jelly?.breathSway?.(0); }
    setBg(p);
    // 응원색 칩 줄: 카드1이 자리 잡을 즈음 떠올라 활성(탭 미리보기). 흡수 없음. 끝에서는 카드와 같이 빠진다
    const o = smooth((p - MOB.chips[0]) / (MOB.chips[1] - MOB.chips[0])) * (1 - out);
    if (group && groupO !== (groupO = o.toFixed(2))) group.style.opacity = groupO;
    const off = o < 0.5;
    if (group && groupOff !== off) { groupOff = off; group.classList.toggle('is-off', off); }
    for (const d of dots) setOff(d, off);
    // 끝(p .90–.98): 물들임을 브랜드색으로 수렴(데스크톱 F 구간과 같은 역할)
    jelly?.tint?.release(+(1 - smooth((p - 0.90) / 0.08)).toFixed(3));
  }

  // ---------- 장면(p → θ → 각 요소 φ) ----------
  function update(p, animateOk = true) {
    if (mode === 'reduced' || !mode) return;
    if (mode === 'mobile') { updateMobile(p); statsSync(p); return; }
    const C = DESK;
    const prev = th;
    const f = thetaD;
    th = f(p);
    const animate = animateOk && live && Number.isFinite(prev) && Math.abs(th - prev) < JUMP;
    // 원근: scale .92 + .08·visible. scale은 먼 transform-origin(원 중심) 기준이라 transform으로 카드 중심 기준이 되게 보정
    const R = 90;
    cards.forEach((c, i) => {
      const phi = C.cards[i] - th, v = visible(phi, C.vis), k = 0.92 + 0.08 * v;
      write(c, c.el, 'r', 'rotate', `${phi.toFixed(2)}deg`);
      write(c, c.el, 'o', 'opacity', v.toFixed(2));
      write(c, c.el, 't', 'transform', k > 0.9995 ? '' : `scale(${k.toFixed(3)}) translateY(${(-R * (1 - k) / k).toFixed(3)}vw)`);
    });
    // U 고개: 문구 회전 속도(-1..1). 정지 구간 0 → 앞면
    const sw = +Math.tanh(thetaSlope(f, p) / C.sway).toFixed(3);
    if (sw !== swayV) { swayV = sw; jelly?.breathSway?.(sw); }
    setBg(p);
    // 판 층·톤암을 pin 첫 10%에 걸쳐 들인다(--si, stage에만 써서 장면 전체 재계산 없이). 두 스킨 공통
    const si = smooth(p / 0.1).toFixed(2);
    if (si !== siV) { siV = si; if (si === '1.00') stage.style.removeProperty('--si'); else stage.style.setProperty('--si', si); }
    // 톤암(피벗 회전, 도): pin 시작에 판 밖(-20)에서 판 위로 내려앉고(p 0–.06) → 재생하듯 안쪽으로 천천히(0 → +5)
    // + 문구 회전 속도만큼 살짝 흔들림(±1.5) → 끝(p .86–.94)에 다시 판 밖으로. 끝 크림 전환(--bo)보다 먼저 빠진다
    const on = smooth(p / 0.06) * (1 - smooth((p - 0.86) / 0.08));
    const a = -20 * (1 - on) + on * (5 * smooth((p - 0.06) / 0.8) + 1.5 * sw);
    const av = `${a.toFixed(2)}deg`;
    if (av !== armV) { armV = av; (arm || scene).style.setProperty('--arm', av); }   // 톤암에만 씀(장면 전체 스타일 재계산 방지)
    // 색점: 정점 도착 = 흡수, 정점 아래로 되감기 = 해제(θ의 순수 함수). 정점에 가까울수록 커진다(<i> scale, 흡수 비행 중엔 WAAPI가 덮음)
    let next = null, anyOn = false;
    const isStats = disc === 'stats';   // 숫자 스킨: 응원색 점은 숨겨져 있으니 흡수·물들임 없음(U는 브랜드색 그대로)
    for (const d of dots) {
      if (isStats) { if (d.absorbed) release(d, false); }
      else if (!d.absorbed && th >= d.a) absorb(d, animate);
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
    statsSync(p);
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

  // ---------- 숫자 스킨(stats): 섹션에 들어오면 지표 3개가 0 → 목표값으로 "띠리리릭" 카운트업 ----------
  // 쓰기는 숫자 텍스트(rAF 1개로 3개를 같이)뿐이고 폭은 최종값 유령(CSS ::after, tabular-nums)이 미리 잡아 레이아웃이 안 흔들린다.
  // 진입 p ≥ STAT_ON에서 1회 → 위로 완전히 되감아(p < STAT_OFF) 처음으로 오면 다시. 값은 index.html data-count-to(임시값).
  // 시작 = 젤리 U가 로고 u 자리에 착지하는 p(jelly-hero BREATH.settle 0.13) → PICK·카드·카운트가 그 뒤로 이어진다. 되감아 U가 떠나는 p < OFF에서 접는다
  const STAT_FAST = !!dev.get("statsfinal");   // [미리보기] ?statsfinal=1 → 카운트를 즉시 끝낸다(검수용)
  const STAT_ON = 0.13, STAT_OFF = 0.09, STAT_MS = STAT_FAST ? 1 : 1900, STAT_GAP = STAT_FAST ? 0 : 160;
  const statsEl = scene.querySelector('[data-stats]');
  const stats = [...scene.querySelectorAll('[data-stat]')].map((el) => {
    const num = el.querySelector('[data-count-to]');
    const to = Number(num?.dataset.countTo) || 0;
    // 숫자+단위를 .c-stats__live로 묶고, 최종값을 담은 복제(.c-stats__ghost, visibility:hidden)를 같은 칸에 겹친다 → 폭은 최종값으로 고정, 보이는 묶음은 카운트 중에도 가운데
    const row = el.querySelector('.c-stats__row');
    let val = null;
    if (row && num) {
      const live = document.createElement('span');
      live.className = 'c-stats__live';
      live.append(...row.childNodes);
      const ghost = live.cloneNode(true);
      ghost.classList.add('c-stats__ghost');
      ghost.setAttribute('aria-hidden', 'true');
      const gv = ghost.querySelector('[data-count-val]');
      if (gv) { gv.textContent = to.toLocaleString('en-US'); gv.removeAttribute('data-count-val'); }
      row.append(live, ghost);
      val = live.querySelector('[data-count-val]');
    }
    return { el, num, val, to, row, txt: '' };
  });
  let statsRun = false, statsRaf = 0, statsT0 = 0;
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const statsText = (s, n) => { const t = fmt(n); if (t !== s.txt) { s.txt = t; if (s.val) s.val.textContent = t; } };
  function statsReset() {
    cancelAnimationFrame(statsRaf); statsRaf = 0; statsRun = false;
    statsEl?.classList.remove('is-in');
    stats.forEach((s) => { s.row?.getAnimations().forEach((a) => a.cancel()); s.txt = ''; statsText(s, 0); });
  }
  function statsFinal() {   // reduced-motion: 바로 최종값, 모션 없음
    cancelAnimationFrame(statsRaf); statsRaf = 0; statsRun = true;
    statsEl?.classList.add('is-in');
    stats.forEach((s) => statsText(s, s.to));
  }
  function statsStart() {
    if (statsRun) return;
    statsRun = true; statsT0 = performance.now() + 340;   // 카드가 떠오르기 시작(CSS 첫 카드 delay .34s)한 뒤부터 굴러간다
    statsEl?.classList.add('is-in');
    const tick = (now) => {
      let busy = false;
      stats.forEach((s, i) => {
        const t = clamp((now - statsT0 - i * STAT_GAP) / STAT_MS);
        // easeOutQuart: 처음엔 자릿수가 빠르게 굴러가다 끝에서 또각 멈춘다
        const e = 1 - Math.pow(1 - t, 4);
        statsText(s, s.to * e);
        if (t < 1) busy = true;
        else if (!s.done) {
          s.done = true;   // 끝 팝(scale 1.05 → 1, 합성만)
          s.row?.animate([{ scale: 1.05 }, { scale: 1 }], { duration: 420, easing: EASE.jelly });
        }
      });
      statsRaf = busy ? requestAnimationFrame(tick) : 0;
    };
    stats.forEach((s) => { s.done = false; });
    statsRaf = requestAnimationFrame(tick);
  }
  // ---- 퇴장(스크롤 p의 순수 함수 = 되감으면 역재생: pick이 u에서 다시 뻗어 나온다). 구간은 jelly-hero STATS.leave(.72, u가 가운데로 떠오르기 시작)와 겹치게 ----
  //   카드 p .60–.66(오른쪽 카드부터 짧은 스태거, 아래로 가라앉으며 페이드) · 라벨 .62–.66 · pick .64–.74(k→c→i→p, 글자가 u 쪽으로 이동·축소·블러·페이드 + 흰 광택 띠가 오른쪽→왼쪽으로 한 번 훑음)
  const eyebrowEl = statsEl?.querySelector('.c-stats__eyebrow');
  const chs = statsEl ? [...statsEl.querySelectorAll('.c-stats__ch')].map((el) => ({ el, j: Number(el.dataset.j), cx: Number(el.dataset.cx), k: '' })) : [];
  const sweepEl = statsEl?.querySelector('#statsSweep');
  const U_X = 150;   // 글자가 빨려 들어가는 목표 x(로고 viewBox 좌표, u 오른쪽 끝 근처)
  const XO = { card: [0.60, 0.035, 0.012], eyebrow: [0.62, 0.04], pick: [0.64, 0.045, 0.018], sweep: [0.63, 0.12] };   // [시작 p, 길이, 스태거]
  let swV = '';
  const win = (p, a, len) => smooth((p - a) / len);
  function statsExit(p) {
    stats.forEach((s, i) => {
      const e = win(p, XO.card[0] + (2 - i) * XO.card[2], XO.card[1]), v = e.toFixed(3);
      if (v !== s.xs) { s.xs = v; s.el.style.setProperty('--xs', v === '0.000' ? '' : v); }
    });
    if (eyebrowEl) { const v = win(p, XO.eyebrow[0], XO.eyebrow[1]).toFixed(3); if (v !== eyebrowEl._xe) { eyebrowEl._xe = v; eyebrowEl.style.setProperty('--xe', v === '0.000' ? '' : v); } }
    for (const c of chs) {
      const e = win(p, XO.pick[0] + c.j * XO.pick[2], XO.pick[1]);
      const key = e.toFixed(3);
      if (key === c.k) continue;
      c.k = key;
      if (e === 0) { c.el.style.transform = ''; c.el.style.filter = ''; c.el.style.opacity = ''; continue; }
      const dx = (U_X - c.cx) * e, sc = 1 - 0.6 * e, bl = 2.5 * e, op = 1 - smooth((e - 0.25) / 0.75);
      c.el.style.transform = `translate(${dx.toFixed(1)}px, 0) scale(${sc.toFixed(3)})`;
      c.el.style.filter = bl > 0.05 ? `blur(${bl.toFixed(2)}px)` : '';
      c.el.style.opacity = op.toFixed(3);
    }
    if (sweepEl) {   // 광택 띠: 오른쪽 밖(720) → 왼쪽(90)
      const t = win(p, XO.sweep[0], XO.sweep[1]), v = (720 - 630 * t).toFixed(0);
      if (v !== swV) { swV = v; sweepEl.setAttribute('gradientTransform', `translate(${v} 0)`); }
    }
  }
  function statsSync(p) {
    if (disc !== 'stats' || !statsEl) return;
    if (p >= STAT_ON) statsStart(); else if (p < STAT_OFF && statsRun) statsReset();
    statsExit(p);
  }

  setDisc(discInit in SKINS ? discInit : DEF_DISC);
  const sec = { top: 0, span: 0 };
  const offMeasure = scroll.onMeasure?.(measure) || (measure(), () => {});
  const offSection = scroll.onSection(scene, (_, { visible: vis, actualY, top, height, vh }) => {
    if (vis !== live) { live = vis; scene.classList.toggle('is-live', vis); }   // will-change는 보일 때만
    sec.top = top; sec.span = pinLen > 1 ? pinLen : Math.max(1, height - vh);
    lastP = clamp((actualY - top) / sec.span);
    update(lastP);
  }, { mode: 'pin' });
  reducedMq.addEventListener?.('change', () => { measure(); scroll.refresh?.(); });

  // ---------- 숫자 스킨 "한 번 멈춤": 빠르게 내려도 카드가 다 나온 지점(HOLD.p)에서 한 번 부드럽게 선다 ----------
  // 스크롤 스택은 네이티브 스크롤(+scroll.js 렌더 추종)이라 Lenis/snap 없이 직접 처리한다. 하이재킹 느낌이 없게 '빠른 하강이 그 지점을 넘으려 할 때'만, 한 번만:
  //  · 휠·트랙패드: 이번 입력이 지점을 넘길 것 같으면(현재 y + deltaY + 속도 예측) 그 입력을 막고 지점까지 rAF 이징(easeOutCubic)으로 보낸다. 천천히 내리는 사람(속도 < FAST, 한 번 입력 < BIG)은 건드리지 않는다.
  //  · PageDown/Space/End: 지점을 넘기면 지점으로. 화살표·Tab·스크린리더(포커스 이동)는 건드리지 않는다.
  //  · 터치: 관성이 이미 굴러가므로 scroll 이벤트에서 빠르게 지점을 넘은 걸 감지해 되돌려 세운다(약하게 동작).
  //  · 멈춘 뒤: LOCK ms 동안 입력 무시 + 트랙패드 관성 꼬리(감소하는 deltaY)는 새 제스처가 시작될 때까지 흡수 → 그다음 입력은 즉시 반응.
  //  · 같은 방향 한 번: 발동하면 해제(hArmed=false). 지점에서 REARM 이상 벗어나야 다시 장전. 위로(되감기)는 멈추지 않는다. reduced·원판 스킨·정적 모드에선 꺼짐.
  const HOLD = { p: 0.38, ms: 620, lock: 260, fast: 0.9, big: 200, rearm: [0.14, 0.16] };   // p: 멈춤 지점(카드 3장 등장 후 카운트가 거의 끝나는 즈음, 퇴장 시작 .60 전)
  let hArmed = true, hBusy = false, hRaf = 0, hUntil = 0, hLatch = false, hTouch = false, hTouchT = 0;
  let hW = { t: 0, a: 0 }, hv = 0, hy = scrollY, ht = performance.now();
  const hActive = () => disc === 'stats' && mode && mode !== 'reduced' && sec.span > 1 && !reducedMq.matches;
  const hY = () => Math.round(sec.top + HOLD.p * sec.span);
  const hVel = (now) => (now - ht > 120 ? 0 : hv);
  function hGo(to) {
    cancelAnimationFrame(hRaf);
    hBusy = true; hArmed = false;
    const from = scrollY, t0 = performance.now(), dur = HOLD.ms * clamp(Math.abs(to - from) / (innerHeight * 0.6), 0.55, 1);
    const step = (now) => {
      const k = clamp((now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      window.scrollTo({ top: from + (to - from) * e, behavior: 'instant' });   // CSS scroll-behavior:smooth 무시
      if (k < 1) hRaf = requestAnimationFrame(step);
      else { hBusy = false; hUntil = now + HOLD.lock; hLatch = true; hy = scrollY; ht = now; hv = 0; }
    };
    hRaf = requestAnimationFrame(step);
  }
  const hOnScroll = () => {
    if (hBusy) return;
    const now = performance.now(), y = scrollY, dt = now - ht;
    if (dt > 0) hv = hv * 0.4 + ((y - hy) / dt) * 0.6;
    const prev = hy; hy = y; ht = now;
    if (!hActive()) return;
    const p = (y - sec.top) / sec.span;
    if (p < HOLD.p - HOLD.rearm[0] || p > HOLD.p + HOLD.rearm[1]) hArmed = true;
    const yh = hY();
    if (hArmed && hTouch && prev < yh && y >= yh && hv >= HOLD.fast) hGo(yh);   // 터치 관성 폴백
  };
  const hOnWheel = (e) => {
    if (!hActive() || e.ctrlKey) return;
    const now = performance.now();
    const a = Math.abs(e.deltaY) * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (hBusy || now < hUntil) { e.preventDefault(); hW = { t: now, a }; return; }
    if (hLatch) {   // 관성 꼬리: 간격이 길어졌거나 크기가 다시 커져야 새 제스처
      const fresh = now - hW.t > 140 || a > hW.a * 1.2 + 4;
      hW = { t: now, a };
      if (!fresh) { e.preventDefault(); return; }
      hLatch = false;
    }
    hW = { t: now, a };
    if (!hArmed || e.deltaY <= 0) return;
    const y = scrollY, yh = hY(), v = hVel(now);
    if (y >= yh || (v < HOLD.fast && a < HOLD.big)) return;   // 천천히 내리는 사람은 그대로
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1);
    if (y + dy + v * 90 >= yh - 2) { e.preventDefault(); hGo(yh); }
  };
  const hOnKey = (e) => {
    if (!hActive() || !hArmed || hBusy || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(t.tagName))) return;
    const dy = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey) ? innerHeight * 0.875 : e.key === 'End' ? 1e9 : 0;
    if (dy && scrollY < hY() && scrollY + dy >= hY()) { e.preventDefault(); hGo(hY()); }
  };
  const hTouchOn = () => { hTouch = true; clearTimeout(hTouchT); };
  const hTouchOff = () => { clearTimeout(hTouchT); hTouchT = setTimeout(() => { hTouch = false; }, 1600); };
  addEventListener('scroll', hOnScroll, { passive: true });
  addEventListener('wheel', hOnWheel, { passive: false });
  addEventListener('keydown', hOnKey);
  addEventListener('touchstart', hTouchOn, { passive: true });
  addEventListener('touchend', hTouchOff, { passive: true });
  addEventListener('touchcancel', hTouchOff, { passive: true });
  const offHold = () => {
    cancelAnimationFrame(hRaf);
    removeEventListener('scroll', hOnScroll); removeEventListener('wheel', hOnWheel); removeEventListener('keydown', hOnKey);
    removeEventListener('touchstart', hTouchOn); removeEventListener('touchend', hTouchOff); removeEventListener('touchcancel', hTouchOff);
  };

  return { destroy() { offMeasure(); offSection(); offHold(); } };
}
