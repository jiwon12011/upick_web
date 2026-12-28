// 시안 C — 원판 회전 구간(.c-breath, 사용자 확정. 레퍼런스: 원을 따라 기울어진 문구가 아래에서 돌아 올라와 꼭대기에서 수평이 됐다 지나간다)
//
// 구조
// - 원판 레이어는 없다. 카드·색점마다 left 50% · top = 정점, transform-origin = (50%, 50% + R) → 개별 rotate(φ)만. φ = a − θ.
//   문구 원 R_t = 90vw, 정점 (50vw, 34svh). 색점 원은 같은 중심(동심원), 정점 = 모이는 지점 gatherY.
// - 진행: scroll.onSection(scene, fn, { mode: 'pin' }) 하나(새 scroll 리스너 없음). p = 실제 scrollY(actualY) 기준. θ(p)는 단조 3차(PCHIP) → 구간 경계가 부드럽다.
// - 쓰기: 요소당 rotate·opacity(값이 바뀔 때만, toFixed(2)). 색점 비행만 안쪽 <i>에 WAAPI(translate·scale·opacity, 합성).
//   레이아웃 읽기는 scroll.onMeasure에서만(카드는 순수 CSS 단위, 색점 원 반지름·정점·비행 거리는 px로 캐시).
// - 젤리 U(jelly-hero)는 가운데 하단에서 앞면을 유지하며 문구 회전 속도만큼 고개만 돌리고(jelly.breathSway, ±15°),
//   원판 1안 '응원이 모여 브랜드색이 된다': 흡수한 색이 U 아래부터 한 겹씩 쌓이고(jelly.bands, 7겹 p≈.70) → p .76–.84 브랜드 그라데이션으로 녹으며 축하 한 바퀴.
//   여기서는 띠(jelly.bands.*)·섬광/미리보기(jelly.tint.*)·고개 값만 넘긴다. U 좌표는 jelly.breathU() 공유값.
// - 발견성: 색점은 정점에 가까울수록 커지고(<i> scale), 다음 차례 점만 펄스, 데스크톱도 힌트(색점이 화면에 있는 동안만).
//   칸은 원근감(scale .92 + .08·visible, 카드 중심 기준 보정). 마지막 흡수 순간 칸3의 U가 젤리 U와 같이 출렁인다.
// - pin 끝(p .9–1): 아치 바깥 테마 배경(::before)을 --bo로 크림에 섞는다(CSS color-mix, 불투명도 페이드는 라벤더→크림 사이 회색을 지났다)
//   → unpin 때 .c-flow 크림과 끊김 없음. 비교 토글은 --bo < .6이면 숨긴다(흐린 토글이 비활성 버튼처럼 보였다).
// - 흡수(데스크톱): 색점이 정점(φ=0)에 닿으면 U 중심(바닥에서 0.55·Uh 위)으로 0.18s ease-in → U가 출렁이며 그 색 띠가 한 겹 차오른다(+ 윗부분 섬광·후광).
//   되감기: 정점에서 다시 튀어나오고(0.2s) U는 새로 물들지 않는다(바탕색만 직전 흡수색으로).
//   흡수 여부 = θ ≥ 색점 각(스크롤의 순수 함수, 히스테리시스 없음) → 같은 위치면 정·역방향 같은 상태·같은 물들임.
//   한 번에 크게 건너뛰면(빠른 스크롤·앵커 점프·화면 밖) 애니메이션 없이 상태만 맞춘다.
// - 모바일(≤767, 12-10 사용자): 'static' — pin·회전·카드 덱·응원색 칩·물들임 없이 소개 한 장(css/hero.css 일반 흐름). 여기서는 아무것도 쓰지 않는다.
//   U는 jelly-hero.js가 섹션의 U 자리(.c-breath__u-slot)에 내려앉힌다.
// - reduced-motion: pin·회전 없음. 정적 배치는 css/hero.css, 색점은 장식(inert).
import { EASE } from './ease.js';
import { dev } from './dev.js';
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

// θ(p) 매듭(도). 데스크톱 칸 4개(칸1 문구 · 칸2 누적 가입자 · 칸3 평균 MAU · 칸4 유저 국가+색점): 각 칸 정면 θ = 0 · 56 · 112 · 168. pin 310svh(css 410svh).
// 수평 정지(|φ| ≤ 2°): 칸1 p .06–.14 · 칸2 .24–.32 · 칸3 .42–.50 · 칸4 .58–.84(1440×900 pin 2790px 기준 각 ≈ 223px, 칸4 ≈ 725px). 칸4 이후(색점 흡수 .60–.71 · 녹음 .76 · 톤암 .84 · 크림 .9)는 pin이 길어져 px만 늘고 p 비율은 그대로.
// 색점 88…112°: 마지막 흡수(θ 112)와 칸3 수평이 같은 순간. 매듭 .70을 111로(110이면 마지막 점이 정점 아래 ~270px 머묾). 끝 θ 150 + 칸3 퇴장 페이드(exit p .9–1) → p 1에 칸3 0(왼쪽에 잘린 글자 잔상 없음)
const DESK = {
  knots: [[0, -22], [0.06, -2], [0.14, 2], [0.24, 54], [0.32, 58], [0.42, 110], [0.50, 114], [0.58, 168], [0.84, 168.6], [1, 206]],
  // vis: 카드는 [28,38](끝에 칸3이 왼쪽 가장자리에 잘린 채 남지 않게 44 → 38), 색점은 [28,44] 그대로(오른쪽 아래에서 일찍 보여야 발견된다)
  // 색점 87 + 3.9·i(마지막 110.4 ≈ p .69): 7겹이 p≈.70에 다 차고 칸3과 함께 선다(머묾 .70–.76) → 녹음·축하 한 바퀴 .76–.84
  cards: [0, 56, 112, 168], vis: [28, 38], dotP: [0.60, 0.018], release: [0.88, 0.96], sway: 400,
  melt: [0.76, 0.08],      // 응원 띠 7겹 → 브랜드 그라데이션(pin p). jelly-hero SPIN(.76–.84)과 같은 구간
  exit: [0.9, 1],          // 칸3 퇴장 페이드(pin p): 각도 페이드와 곱해 끝(p 1)에 0
  arm: { on: [0.08, 0.08], off: [0.84, 0.06], wob: 0.8 },   // 톤암: 내려앉음 p .08–.16(진입 정리) · 들림 p .84–.90(녹음·축하 한 바퀴 payoff .76–.84가 끝난 뒤, 크림 전환 .9 전) · 흔들림 ±0.8°
};
const CT = 0.43;         // 문구 정점(svh). css/hero.css .c-breath --ct(43svh)와 같은 값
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
  const DISC_KEY = 'upick-c-disc-v3';   // v3: 기본이 크림 LP로 바뀌어 예전 저장값(LP 비교 때 저장분) 무시
  // 토글은 크림 LP · 젤리 판 2개만(최종 후보). 예전 차콜 LP판(lp)·크림 판(cream)은 CSS까지 제거 → 예전 저장값은 크림 LP로 떨어진다
  const SKINS = { creamlp: '크림 LP', jelly: '젤리 판' };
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
  let disc = 'creamlp', armV = '', siV = '';
  const setDisc = (v) => {
    disc = v in SKINS ? v : 'creamlp';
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
    const val = v in SKINS ? v : 'creamlp';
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
    el, i, dot: el.querySelector('i'), hex: el.dataset.color, pa: DESK.dotP[0] + i * DESK.dotP[1],
    absorbed: false, anim: null, r: '', o: '', s: '', off: null, next: false,
  }));
  const hint = scene.querySelector('.c-breath__hint');
  const arm = scene.querySelector('.c-breath__arm');
  const bigU = scene.querySelector('.c-breath__card--4 .c-stat__row');   // 마지막 흡수 순간 U와 같이 출렁이는 칸4 숫자
  // ---------- 지표 카운트업: 각 칸이 원을 따라 올라와 수평에 가까워지면(|φ| ≤ 14°) 0 → 목표값(easeOutQuart). 쓰는 건 숫자 텍스트뿐(rAF 하나로 같이).
  // 폭은 CSS(.c-stat__val::after 최종값 유령)가 고정. 칸이 멀리 지나가면(|φ| > 50°) 0으로 접어 되돌아올 때 다시 센다.
  // reduced·모바일 static은 처음부터 최종값(statFinalAll). 스크린리더는 .c-stat__sr의 최종값만 읽고 보이는 숫자는 aria-hidden. [미리보기] ?statsfinal=1 → 즉시 완료(검수용)
  const STAT_MS = dev.get('statsfinal') ? 1 : 1600;
  const statEls = [...scene.querySelectorAll('[data-stat]')].map((el) => ({
    el,
    vals: [...el.querySelectorAll('[data-count-to]')].map((n) => ({ to: Number(n.dataset.countTo) || 0, out: n.querySelector('[data-count-val]'), txt: '' })),
    run: false, done: false, t0: 0,
  }));
  let statRaf = 0;
  const statWrite = (s, e) => s.vals.forEach((v) => { const t = Math.round(v.to * e).toLocaleString('en-US'); if (v.out && t !== v.txt) { v.txt = t; v.out.textContent = t; } });
  function statTick(now) {
    let busy = false;
    statEls.forEach((s) => {
      if (!s.run || s.done) return;
      const t = clamp((now - s.t0) / STAT_MS);
      statWrite(s, 1 - Math.pow(1 - t, 4));
      if (t < 1) busy = true; else s.done = true;
    });
    statRaf = busy ? requestAnimationFrame(statTick) : 0;
  }
  const statStart = (s) => { if (s.run) return; s.run = true; s.done = false; if (STAT_MS < 2) { statWrite(s, 1); s.done = true; return; } s.t0 = performance.now() + 120; if (!statRaf) statRaf = requestAnimationFrame(statTick); };
  const statZero = (s) => { s.run = false; s.done = false; statWrite(s, 0); };
  cards.forEach((c) => { c.stat = statEls.find((s) => s.el === c.el) || null; });   // 칸 ↔ 지표(칸1 문구 칸은 지표 없음)
  const statFinalAll = () => { cancelAnimationFrame(statRaf); statRaf = 0; statEls.forEach((s) => { s.run = s.done = true; statWrite(s, 1); }); };
  // 모바일 static(12-15 사용자: "숫자 모션 없는 거 아쉬움"): 원판이 없으니 각 칸이 화면에 절반쯤 들어오면 한 번 센다(되감기 없음, 이미 센 칸은 그대로).
  // 렌더 전 첫 칠에서 숫자가 최종값으로 번쩍이지 않게 관찰 시작 때 0으로 접는다. reduced는 여전히 최종값.
  const statIO = 'IntersectionObserver' in window ? new IntersectionObserver((ents) => {
    ents.forEach((en) => { if (!en.isIntersecting) return; const s = statEls.find((x) => x.el === en.target); if (s) statStart(s); statIO.unobserve(en.target); });
  }, { threshold: 0.5 }) : null;
  const statMobile = () => {
    if (!statIO) { statFinalAll(); return; }
    cancelAnimationFrame(statRaf); statRaf = 0;
    statEls.forEach((s) => { statZero(s); statIO.observe(s.el); });
  };
  // 흡수 후광(데스크톱): U 뒤(캔버스 z30 아래)에서 흡수한 색으로 한 번 번졌다 사라진다. 물들임만으로는 정착 25%가 거의 안 보였다(캡처 확인).
  // 장식이라 aria-hidden. 위치·크기는 measure에서 px로(U 중심), 애니메이션은 opacity·scale(WAAPI)만
  const glow = group ? document.createElement('i') : null;
  if (glow) { glow.className = 'c-breath__glow'; glow.setAttribute('aria-hidden', 'true'); stage.append(glow); }   // 색점 줄이 칸3 안으로 들어가 후광은 stage 직속(U 좌표 = stage 좌표)

  const reducedMq = matchMedia('(prefers-reduced-motion: reduce)');
  const mobileMq = matchMedia('(max-width: 767px)');
  let pPrev = 0;
  let mode = '', fly = 0, th = NaN, lastP = 0, live = false, bo = '', hintOn = null, swayV = NaN, bandN = 0, meltV = 0;
  jelly?.bands?.colors(dots.map((d) => d.hex));   // 응원 띠·와이프 팔레트 = 색점 순서(아래 → 위)

  const write = (o, el, key, prop, v) => { if (o[key] !== v) { o[key] = v; el.style[prop] = v; } };
  const setOff = (d, off) => {
    if (d.off === off) return;
    d.off = off;
    d.el.classList.toggle('is-off', off);   // 포인터만 뺀다. 탭 순서는 항상 유지(포커스 시 그 색점이 보이는 위치로 스크롤, 아래 focusin)
  };
  const lastAbsorbed = () => { for (let i = dots.length - 1; i >= 0; i--) if (dots[i].absorbed) return dots[i].hex; return null; };

  // 모드 전환(데스크톱 ↔ 모바일 static ↔ reduced): 인라인 상태를 비우고 처음부터 다시 맞춘다
  function reset() {
    th = NaN; bo = ''; hintOn = null; swayV = NaN;
    scene.style.removeProperty('--bo');
    discSwitch?.classList.remove('is-gone');
    siV = ''; stage.style.removeProperty('--si');
    hint?.classList.remove('is-on');
    cards.forEach((c) => { c.r = c.o = c.t = ''; c.el.style.rotate = ''; c.el.style.opacity = ''; c.el.style.transform = ''; });
    dots.forEach((d) => {
      d.anim?.cancel(); d.anim = null; d.absorbed = false; d.r = d.o = d.s = ''; d.off = null; d.next = false;
      d.el.style.rotate = ''; d.el.style.opacity = ''; d.dot.style.scale = ''; d.el.classList.remove('is-off', 'is-next');
    });
    glow?.getAnimations?.().forEach((x) => x.cancel());
    jelly?.breathSway?.(0);
    bandN = 0; meltV = 0; jelly?.bands?.set(0, -1); jelly?.bands?.melt(0);
    jelly?.tint?.base(null);
    jelly?.tint?.release(1);
  }

  // ---------- 측정(scroll.onMeasure: 등록 즉시 + measure마다). 레이아웃은 여기서만 읽는다 ----------
  function measure() {
    const reduced = reducedMq.matches, mobile = mobileMq.matches;
    const next = reduced ? 'reduced' : mobile ? 'static' : 'desk';
    if (next !== mode) {
      mode = next; reset(); statIO?.disconnect();
      if (mode === 'desk') statEls.forEach(statZero); else if (mode === 'static') statMobile(); else statFinalAll();
    }
    // 정적(reduced) 색점은 장식: 버튼 기능·접근성 트리에서 뺀다. 모바일은 CSS display:none이라 같은 상태로 맞춰 둔다
    const off = reduced || mobile;
    if (group) { group.inert = off; if (off) group.setAttribute('aria-hidden', 'true'); else group.removeAttribute('aria-hidden'); }
    if (mobile) return;   // 모바일 소개 한 장: 잴 것도 쓸 것도 없다
    // H = 100svh(px). pin일 때 stage = 100svh, reduced(데스크톱)는 stage = 130svh
    const W = stage.clientWidth, H = stage.clientHeight / (reduced ? 1.3 : 1), vw = innerWidth / 100;
    if (!W || !H) return;
    const dd = clamp(2.6 * vw, 26, 4.2 * H / 100);   // 색점 지름(CSS clamp(26px,2.6vw,4.2svh)과 같은 식)
    const Rt = 90 * vw, cy = (innerHeight <= 520 && !reduced ? 0.30 : CT) * H + Rt;   // 문구 원 중심(카드는 CSS 90vw·--ct 37svh, 낮은 가로 화면 30svh)
    let gy;
    if (reduced) gy = 0.72 * H;
    else {
      // 모이는 지점: 52svh, 단 U 윗면(실측 = 바닥 − Uh, 점 꼭대기)에서 색점 1.2개 + 2svh 위
      const U = jelly?.breathU?.();
      const top = U ? U.bottom - U.h : H;
      gy = Math.min(0.52 * H, top - 1.2 * dd - 0.02 * H);
      fly = U ? (U.bottom - 0.55 * U.h) - gy : 0.3 * H;   // 흡수 비행 거리(정점 → U 중심)
      if (glow && U) { const g = glow.style; g.left = `${U.x.toFixed(1)}px`; g.top = `${(U.bottom - 0.55 * U.h).toFixed(1)}px`; g.width = `${(2 * U.h).toFixed(1)}px`; }
    }
    const Rd = reduced ? 90 * vw - 0.18 * H : cy - gy;   // 동심원(reduced는 정점 72svh 기준 같은 반지름 식)
    scene.style.setProperty('--gy', `${gy.toFixed(1)}px`);
    scene.style.setProperty('--rd', `${Rd.toFixed(1)}px`);
    if (!reduced) update(lastP, false);
  }

  // ---------- 흡수 / 해제 ----------
  // 비행 벡터(데스크톱): 그 색점의 실제 위치 → U 중심. 칸3 회전(φ)만큼 돌려 색점 자기 좌표계로 바꾼다(WAAPI translate는 회전한 칸 안에서 해석되므로)
  function flyVec(d) {
    const U = jelly?.breathU?.();
    if (!U) return [0, fly];
    const sr = stage.getBoundingClientRect(), r = d.el.getBoundingClientRect();   // d.el(버튼)은 WAAPI 대상이 아니라 진짜 위치
    const dx = sr.left + U.x - (r.left + r.width / 2), dy = sr.top + (U.bottom - 0.55 * U.h) - (r.top + r.height / 2);
    const f = (parseFloat(cards[3]?.r) || 0) * Math.PI / 180, c = Math.cos(f), s = Math.sin(f);
    return d.fv = [dx * c + dy * s, -dx * s + dy * c];
  }
  function absorb(d, animate) {
    d.absorbed = true;
    d.anim?.cancel();
    const [fx, fy] = flyVec(d), dur = FLY_MS;
    d.anim = d.dot.animate([
      { translate: '0 0', scale: 1, opacity: 1 },
      { translate: `${(fx * 0.7).toFixed(1)}px ${(fy * 0.7).toFixed(1)}px`, scale: 0.51, opacity: 1, offset: 0.7 },
      { translate: `${fx.toFixed(1)}px ${fy.toFixed(1)}px`, scale: 0.3, opacity: 0 },
    ], { duration: animate ? dur : 0, easing: 'cubic-bezier(.55,0,1,.45)', fill: 'forwards' });
    if (animate) {
      jelly?.tint?.absorb(d.hex, dur);   // 닿는 순간 출렁임 + 물들임
      if (glow?.animate) {
        glow.style.setProperty('--ac', d.hex);
        glow.getAnimations().forEach((a) => a.cancel());
        glow.animate([
          { opacity: 0, scale: 0.55 },
          { opacity: 1, scale: 1, offset: 0.25 },
          { opacity: 0, scale: 1.2 },
        ], { duration: 900, delay: dur, easing: 'cubic-bezier(.2,.7,.3,1)' });
      }
    } else jelly?.tint?.base(lastAbsorbed());
    // 마지막 색점: 칸3의 U가 젤리 U 출렁임과 같은 순간 1 → 1.18 → 1
    if (animate && d.i === dots.length - 1 && bigU?.animate) {
      bigU.animate([{ scale: 1 }, { scale: 1.18, offset: 0.4 }, { scale: 1 }], { duration: 420, delay: FLY_MS, easing: EASE.jelly });
    }
  }
  function release(d, animate) {
    d.absorbed = false;
    d.anim?.cancel();
    const [fx, fy] = d.fv || flyVec(d);
    d.anim = animate ? d.dot.animate([
      { translate: `${(fx * 0.25).toFixed(1)}px ${(fy * 0.25).toFixed(1)}px`, scale: 0.3, opacity: 0 },
      { translate: '0 0', scale: 1.3, opacity: 1 },   // 정점 바로 아래 = 근접 scale(~1.3)과 이어지게
    ], { duration: POP_MS, easing: EASE.jelly }) : null;
    jelly?.tint?.base(lastAbsorbed());   // 되감기: U는 새로 물들지 않는다(바탕만 직전 흡수색)
  }

  // 바깥 테마 배경 → 크림(pin 끝)
  function setBg(p) {
    const b = (1 - smooth((p - BG[0]) / (BG[1] - BG[0]))).toFixed(2);
    if (b === bo) return;
    bo = b;
    if (b === '1.00') scene.style.removeProperty('--bo'); else scene.style.setProperty('--bo', b);
    discSwitch?.classList.toggle('is-gone', +b < 0.6);   // 토글 자신에만(장면 전체 재계산 없음)
  }

  // ---------- 장면(p → θ → 각 요소 φ) ----------
  function update(p, animateOk = true) {
    if (mode !== 'desk') return;   // reduced·모바일 static: 정적 배치(css/hero.css)
    const C = DESK;
    const prev = th;
    const f = thetaD;
    th = f(p);
    const animate = animateOk && live && Number.isFinite(prev) && Math.abs(th - prev) < JUMP;
    // 원근: scale .92 + .08·visible. scale은 먼 transform-origin(원 중심) 기준이라 transform으로 카드 중심 기준이 되게 보정
    const R = 90;
    cards.forEach((c, i) => {
      const phi = C.cards[i] - th, v = visible(phi, C.vis), k = 0.92 + 0.08 * v;
      const st = c.stat; if (st) { const ap = Math.abs(phi); if (ap <= 14) statStart(st); else if (ap > 50 && st.run) statZero(st); }
      // 칸3: pin 끝(p .9–1)에 따로 빠진다(끝 θ 150에서도 각도 페이드만으로는 ~.4가 남아 잘린 글자가 보였다). 원근 scale은 각도 기준 그대로
      const o = i === 3 ? v * (1 - smooth((p - C.exit[0]) / (C.exit[1] - C.exit[0]))) : v;
      write(c, c.el, 'r', 'rotate', `${phi.toFixed(2)}deg`);
      write(c, c.el, 'o', 'opacity', o.toFixed(2));
      write(c, c.el, 't', 'transform', k > 0.9995 ? '' : `scale(${k.toFixed(3)}) translateY(${(-R * (1 - k) / k).toFixed(3)}vw)`);
    });
    // U 고개: 문구 회전 속도(-1..1). 정지 구간 0 → 앞면
    const sw = +Math.tanh(thetaSlope(f, p) / C.sway).toFixed(3);
    if (sw !== swayV) { swayV = sw; jelly?.breathSway?.(sw); }
    setBg(p);
    // 판 층·톤암을 pin 첫 10%에 걸쳐 들인다(--si, stage에만 써서 장면 전체 재계산 없이). 두 스킨 공통
    const si = smooth(p / 0.1).toFixed(2);
    if (si !== siV) { siV = si; if (si === '1.00') stage.style.removeProperty('--si'); else stage.style.setProperty('--si', si); }
    // 톤암(피벗 회전, 도): 판이 들어온 뒤(p .08–.16) 판 밖(-20)에서 내려앉고 → 재생하듯 안쪽으로 천천히(0 → +5, 들기 전까지)
    // + 문구 회전 속도만큼 살짝 흔들림(±0.8) → payoff(띠 녹음·축하 한 바퀴 .76–.84) 뒤 p .84–.90에 판 밖으로(크림 전환 .9 전)
    const A = C.arm, on = smooth((p - A.on[0]) / A.on[1]) * (1 - smooth((p - A.off[0]) / A.off[1]));
    const a = -20 * (1 - on) + on * (5 * smooth((p - A.on[0] - A.on[1]) / (A.off[0] - A.on[0] - A.on[1])) + A.wob * sw);
    const av = `${a.toFixed(2)}deg`;
    if (av !== armV) { armV = av; (arm || scene).style.setProperty('--arm', av); }   // 톤암에만 씀(장면 전체 스타일 재계산 방지)
    // 색점(칸3 안 가로 줄): 흡수 = 스크롤 p ≥ 그 점의 pa(칸3이 정면에 머무는 구간에서 왼쪽부터 하나씩), 아래로 되감으면 해제 — p의 순수 함수(히스테리시스 없음).
    // 칸3이 정면이 아닐 땐(o < .5) 누를 수 없다. 점은 칸의 자식이라 칸1·2 단계엔 안 보이고, 칸3과 같이 들어오고 나간다(opacity·회전은 칸이 소유)
    const dAnimate = animate && Math.abs(p - pPrev) < 0.04;   // 한 번에 크게 건너뛰면 비행 없이 상태만
    const c3 = parseFloat(cards[3]?.o);
    let next = null, nLeft = 0;
    for (const d of dots) {
      if (!d.absorbed && p >= d.pa) absorb(d, dAnimate);
      else if (d.absorbed && p < d.pa) release(d, dAnimate);
      setOff(d, d.absorbed || !(c3 >= 0.5));
      if (!d.absorbed) { nLeft++; if (!next) next = d; }
    }
    const anyOn = nLeft > 0 && c3 >= 0.5;   // 힌트: 남은 점이 있고 칸3이 보이는 동안
    pPrev = p;
    for (const d of dots) { const n = d === next && c3 >= 0.5; if (n !== d.next) { d.next = n; d.el.classList.toggle('is-next', n); } }
    // 응원 띠: 찬 겹 수 = 흡수한 색점 수(θ의 순수 함수). 애니메이션이면 비행이 U에 닿는 순간(FLY_MS)부터 한 겹 차오른다
    let nAbs = 0; for (const d of dots) if (d.absorbed) nAbs++;
    if (nAbs !== bandN) { bandN = nAbs; jelly?.bands?.set(nAbs, animate ? FLY_MS : -1); group?.style.setProperty('--n', nAbs); }   // --n: 남은 점 줄을 가운데로 다시 맞춘다(css translate)
    const mv = +smooth((p - C.melt[0]) / C.melt[1]).toFixed(3);
    if (mv !== meltV) { meltV = mv; jelly?.bands?.melt(mv); }
    if (hint && anyOn !== hintOn) { hintOn = anyOn; hint.classList.toggle('is-on', anyOn); }
    // F 구간: 남은 물들임을 스크롤에 맞춰 0으로(U가 브랜드색으로 수렴)
    jelly?.tint?.release(+(1 - smooth((p - DESK.release[0]) / (DESK.release[1] - DESK.release[0]))).toFixed(3));
  }

  // 탭 = 1초 미리보기(상태 대입 + wake만). 흡수된 점·숨은 점은 is-off(포인터만 빠진다. 탭 순서는 유지 — 아래 focusin이 그 점이 보이는 위치로 스크롤)
  group?.addEventListener('click', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-breath-dot]') : null;
    if (!b || b.classList.contains('is-off') || mode !== 'desk') return;
    jelly?.tint?.preview(b.dataset.color);
  });

  // 키보드: 색점은 항상 탭 순서에 있다. 키보드 포커스(:focus-visible)가 들어오면 그 색점이 정점 바로 아래(흡수 전)에 보이는
  // 스크롤 위치로 즉시 옮긴다. 마우스 클릭 포커스는 이동하지 않는다(모바일 static·reduced는 색점이 없거나 장식).
  const thetaInv = (f, target) => { let lo = 0, hi = 1; for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; if (f(m) < target) lo = m; else hi = m; } return lo; };
  group?.addEventListener('focusin', (e) => {
    const b = e.target instanceof Element ? e.target.closest('[data-breath-dot]') : null;
    if (!b || mode !== 'desk' || !sec.span || !b.matches(':focus-visible')) return;
    const d = dots.find((x) => x.el === b);
    if (!d) return;
    const p = d.pa - 0.012;   // 칸3이 정면이고 그 점이 아직 줄에 있는 스크롤 위치
    const y = Math.round(sec.top + p * sec.span);
    if (Math.abs(scrollY - y) < 2) return;
    window.scrollTo({ top: y, behavior: 'instant' });
    lastP = p; update(p, false);   // 회전·불투명도를 바로 맞춰 브라우저의 포커스 스크롤이 엉뚱한 곳으로 가지 않게
    requestAnimationFrame(() => { if (Math.abs(scrollY - y) > 2) window.scrollTo({ top: y, behavior: 'instant' }); });
  });

  setDisc(discInit in SKINS ? discInit : 'creamlp');
  const sec = { top: 0, span: 0 };
  const offMeasure = scroll.onMeasure?.(measure) || (measure(), () => {});
  const offSection = scroll.onSection(scene, (_, { visible: vis, actualY, top, height, vh }) => {
    if (vis !== live) { live = vis; scene.classList.toggle('is-live', vis); }   // will-change는 보일 때만
    sec.top = top; sec.span = Math.max(1, height - vh);
    lastP = clamp((actualY - top) / sec.span);
    update(lastP);
  }, { mode: 'pin' });
  reducedMq.addEventListener?.('change', () => { measure(); scroll.refresh?.(); });

  // ---------- 칸 정면 소프트 스냅: 스크롤이 멈추면 가까운 칸이 정면으로 '착' 붙는다(살짝) ----------
  // 네이티브 스크롤 위에서 '멈춘 뒤'에만: 마지막 스크롤 이벤트로부터 SNAP.delay ms가 지나면(관성 끝) 현재 p가 어떤 칸 정면 p의 허용 범위 안일 때만 그 p로 easeOutCubic 이동.
  // 칸 사이 한가운데(범위 밖)에서 멈추면 붙이지 않는다. 스냅 중 새 입력(휠·터치·포인터·키)이 오면 즉시 취소 → 사용자가 이긴다.
  // 마우스휠·트랙패드·터치·스크롤바 드래그만 스냅 대상: 키보드·포커스 스크롤·앵커 이동은 건드리지 않는다(사용자 입력 표식 sUser, 판정 때 소비).
  // 칸4는 점 흡수(p ≥ .60)를 끌어당겨 망치지 않게 진입 정면점(.58)만: 그 앞쪽 SNAP.radius ~ 뒤쪽 SNAP.lastAfter까지만 붙는다. 모바일 static·reduced·원판 밖(범위 밖)은 꺼짐.
  const SNAP = {
    stops: [0.10, 0.28, 0.46, 0.58],   // 칸1~4 정면 p(DESK.knots의 정지 구간 가운데, 칸4 = 진입 정면)
    radius: 0.05,                      // 허용 반경(p). 칸 사이 회전 구간(≈.10)의 절반 미만
    lastAfter: 0.012,                  // 칸4만: 정면점 뒤쪽 허용(점 흡수 시작 .60 전)
    delay: 150,                        // 마지막 스크롤 이벤트 뒤 이만큼(ms) 조용하면 '멈춤'
    ms: 520,                           // 붙는 시간(ms), easeOutCubic
  };
  let sTimer = 0, sRaf = 0, sBusy = false, sUser = false, sTouching = false;
  const sCancel = () => { cancelAnimationFrame(sRaf); sRaf = 0; sBusy = false; };
  const sPick = (p) => {
    for (let i = 0; i < SNAP.stops.length; i++) {
      const s = SNAP.stops[i], hi = i === SNAP.stops.length - 1 ? SNAP.lastAfter : SNAP.radius;
      if (p >= s - SNAP.radius && p <= s + hi) return s;
    }
    return null;
  };
  function sSettle() {
    const user = sUser; sUser = false;
    if (!user || sTouching || mode !== 'desk' || reducedMq.matches || !sec.span) return;
    const to = sPick((scrollY - sec.top) / sec.span);
    if (to == null) return;
    const y1 = Math.round(sec.top + to * sec.span), y0 = scrollY;
    if (Math.abs(y1 - y0) < 2) return;
    const t0 = performance.now();
    sBusy = true;
    const step = (now) => {
      const k = clamp((now - t0) / SNAP.ms), e = 1 - Math.pow(1 - k, 3);
      window.scrollTo({ top: y0 + (y1 - y0) * e, behavior: 'instant' });   // CSS scroll-behavior:smooth 무시
      if (k < 1) sRaf = requestAnimationFrame(step); else sBusy = false;
    };
    sRaf = requestAnimationFrame(step);
  }
  const sOnScroll = () => { if (sBusy) return; clearTimeout(sTimer); sTimer = setTimeout(sSettle, SNAP.delay); };
  const sInput = () => { sCancel(); sUser = true; };   // 사용자 입력: 진행 중 스냅 취소 + 다음 멈춤에 스냅 대상
  const sKey = () => { sCancel(); sUser = false; };    // 키보드: 취소만, 스냅 대상 아님
  const sTouchOn = () => { sTouching = true; sInput(); };
  const sTouchOff = (e) => { if (!e.touches || e.touches.length === 0) { sTouching = false; sOnScroll(); } };
  addEventListener('scroll', sOnScroll, { passive: true });
  addEventListener('wheel', sInput, { passive: true });
  addEventListener('pointerdown', sInput, { passive: true });   // 스크롤바 드래그 포함
  addEventListener('touchstart', sTouchOn, { passive: true });
  addEventListener('touchend', sTouchOff, { passive: true });
  addEventListener('touchcancel', sTouchOff, { passive: true });
  addEventListener('keydown', sKey);
  const offSnap = () => {
    clearTimeout(sTimer); sCancel();
    removeEventListener('scroll', sOnScroll); removeEventListener('wheel', sInput); removeEventListener('pointerdown', sInput);
    removeEventListener('touchstart', sTouchOn); removeEventListener('touchend', sTouchOff); removeEventListener('touchcancel', sTouchOff); removeEventListener('keydown', sKey);
  };

  return { destroy() { offMeasure(); offSection(); offSnap(); } };
}
