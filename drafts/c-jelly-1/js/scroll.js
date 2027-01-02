import { dev } from './dev.js';
// 네이티브 스크롤 위치를 유일한 진행원으로 사용한다. 정지·수렴 후에는 rAF도 멈춘다.
// 이 엔진 하나가 리본·리워드 리빌·폰 자세를 모두 소유한다.
const clamp = (value, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));
const smoothstep = value => { const p = clamp(value); return p * p * (3 - 2 * p); };

export const TIP = 0.70;     // 리본 선두가 따라가는 화면 높이 비율
// 전광판 리빌 상태(renderDock → js/dock.js 제목 덩어리). 같은 tick에서 renderDock이 먼저 돈다
export const revealState = { on: false, rv: 0, oy: .5 };
const LEAD = 0.35;           // 선두-목표 최대 차이 (vh × 흐름 상한 k = 길이 단위)
const POSE = { rx: 2.5, ry: 10, rz: 3 };   // 폰 스크롤 자세 진폭(deg). 모바일은 x0.7
const TAU = { fine: 0.14, coarse: 0.09 };   // drawn 추종 시간상수(s). 터치는 손가락 스크롤에 자세가 늦게 따라오지 않게 더 짧게
// 디버그(헤드리스 캡처용): ?vscroll=0.5&vh=900 → 실제 스크롤 없이 문서 50% 지점·900px 뷰포트 상태를 만든다.

const dbg = Number.isFinite(parseFloat(dev.get('vscroll'))) || Number.isFinite(parseFloat(dev.get('hp')))
  ? { frac: clamp(parseFloat(dev.get('vscroll')) || 0), hp: parseFloat(dev.get('hp')), h: +dev.get('vh') || 0 } : null;

export function mountScroll({ flow, ribbon, phones = [], hero = null } = {}) {
  if (!flow) return { refresh() {}, destroy() {}, onSection() { return () => {}; }, onReach() { return () => {}; }, onMeasure() { return () => {}; } };
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  const mobileQuery = matchMedia('(max-width: 767px)');
  const forceFull = dev.get('ribbon') === 'full';
  const snap = dev.get('snap') === '1';   // 디버그: lerp 없이 즉시 수렴(캡처용)
  const phoneItems = phones.filter(phone => phone.box).map(phone => ({ ...phone, node: phone.box }));
  const original = new Map();
  phoneItems.forEach(item => original.set(item.box, item.box.getAttribute('style')));
  const readNumber = (style, name, fallback) => {
    const value = parseFloat(style.getPropertyValue(name));
    return Number.isFinite(value) ? value : fallback;
  };
  phoneItems.forEach(item => {
    const style = getComputedStyle(item.box);
    item.base = {
      rx: readNumber(style, '--rx', 0), ry: readNumber(style, '--ry', 0),
      rz: readNumber(style, '--rz', 0), gx: readNumber(style, '--gx', 30),
    };
  });

  let reduced = preference.matches;
  let frame = 0;
  let dead = false;
  let needsMeasure = true;
  let targetY = window.scrollY;
  let currentY = targetY;
  let prevScroll = targetY;
  let lastTime = 0;
  let velocity = 0;
  let viewportHeight = innerHeight;
  let flowTop = 0;
  let flowHeight = 1;
  let documentHeight = viewportHeight;
  let drawn = 0;
  let decorHook = null;          // 꾸밈(decor.js) 훅: render마다 (drawn, currentY, vh). 자체 리스너·rAF 없음
  const measureListeners = [];   // onMeasure 구독: measure()가 끝날 때마다 호출(문서 좌표 캐시 갱신용)

  // 히어로 핀: wrap 높이 = 100svh + pin. stage는 sticky라 pin 동안 고정된다.
  const heroWrap = hero?.wrap || null, heroStage = hero?.stage || null;
  let wrapTop = 0, pinLen = 0;
  const heroOnScroll = hero?.onScroll || null, heroOnMeasure = hero?.onMeasure || null;

  ribbon && (ribbon.onVisible = () => requestTick());
  ribbon && (ribbon.onContact = () => requestTick());   // 접점이 유휴 시간에 계산되면 리워드 리빌을 무장(renderDock)

  // perf: 실제 scrollY는 passive scroll 리스너(그리고 틱 밖의 진입점)에서만 읽어 둔다.
  //   window.scrollY 읽기는 스타일·레이아웃을 강제한다 → 틱(rAF) 안에서 읽으면 앞서 돈 다른 rAF 콜백들의 스타일 쓰기를 그 자리에서 한 번 더 계산했다.
  //   scroll 이벤트는 같은 프레임의 rAF보다 먼저 오므로 틱이 보는 값은 같다.
  let liveY = window.scrollY;
  function readScroll() { liveY = window.scrollY; return scrollNow(); }   // 틱 밖(초기·복귀·딥링크 정착): 지금 값을 새로 읽는다
  function scrollNow() {
    if (!dbg) return liveY;
    // hp: 핀 진행 p를 직접 지정(1 초과분은 핀 해제 후 스크롤 vh 단위), vscroll: 문서 비율
    if (Number.isFinite(dbg.hp)) return wrapTop + Math.min(dbg.hp, 1) * pinLen + Math.max(0, dbg.hp - 1) * viewportHeight;
    return dbg.frac * Math.max(0, documentHeight - viewportHeight);
  }

  function measure() {
    viewportHeight = dbg && dbg.h ? dbg.h : innerHeight;
    const actualY = liveY = window.scrollY;   // 측정 패스는 어차피 레이아웃을 읽는다 → 캐시도 여기서 맞춘다
    const flowRect = flow.getBoundingClientRect();
    flowTop = flowRect.top + actualY;
    flowHeight = flowRect.height;
    documentHeight = Math.max(viewportHeight, document.documentElement?.scrollHeight || 0, document.body?.scrollHeight || 0, flowTop + flowHeight);
    // 측정은 이벤트 후 한 프레임에 모은다.
    phoneItems.forEach(item => {
      const rect = item.node.getBoundingClientRect();
      item.top = rect.top + actualY;
      item.height = rect.height;
    });
    sections.forEach(measureSection);
    reaches.forEach(measureReach);
    if (rewardFrame) { rewardTop = rewardFrame.getBoundingClientRect().top + actualY; rewardH = rewardFrame.offsetHeight; }
    if (heroWrap && heroStage) {
      wrapTop = heroWrap.getBoundingClientRect().top + actualY;
      pinLen = Math.max(0, heroWrap.offsetHeight - heroStage.offsetHeight);
    }
    ribbon?.resize();
    heroOnMeasure?.();   // 리본 착지점이 바뀌었을 수 있다 → U 경로 재계산
    measureListeners.forEach(fn => fn());
    needsMeasure = false;
  }
  // 측정 훅: 등록 즉시 1회 + 이후 measure()마다. 구독자는 여기서만 문서 좌표를 읽어 캐시한다(프레임 루프 안 레이아웃 읽기 금지).
  function onMeasure(fn) {
    if (typeof fn !== 'function') return () => {};
    measureListeners.push(fn);
    fn();
    return () => { const i = measureListeners.indexOf(fn); if (i >= 0) measureListeners.splice(i, 1); };
  }

  // 리본 목표 길이: 화면 70% 높이의 '진행 길이'(ribbon.progressAt). 리본 끝(리워드 중심)이 70% 선에 닿으면 완성.
  // 실제 scrollY(targetY) 기준 — lerp된 currentY를 쓰면 drawn lerp와 이중 지연이 생긴다. 속도 부스트 없음(멈출 때 되감김 방지).
  function ribbonTarget() {
    if (!ribbon) return 0;
    if (reduced || forceFull) return ribbon.total;
    const tipY = targetY + viewportHeight * TIP;
    const at = ribbon.progressAt || ribbon.lengthAtY;
    return clamp(at(tipY), 0, ribbon.total);
  }

  // 전광판 리빌(갈라진 제목): 리본 선단이 접점 PRE 화면 앞에 오면 접점 높이에 2px 잉크 분할선이 그어지고, 그 선에서 사진이 위아래로 열린다.
  // 창(프레임)은 1배 고정, 창 안 사진만 1+amp → 1로 물러난다(카메라가 뒤로 빠지는 느낌).
  // drawn에 직결(스크럽): 리본 속도를 따라 나오고, 되감으면 리본 끝으로 빨려 들어간다.
  // 물러남은 합성만: SVG <image> scale(매 프레임 재래스터) 대신 벡터 요소 전체를 CSS scale(will-change)로 키운다.
  // 창(열림 clip)은 배율이 없는 프레임에 둔다 → 다 열린 뒤 물러나는 동안 다시 그릴 것이 없다.
  // reduced-motion·리본 없음: 무장하지 않아 처음부터 완성 상태(style.css .is-armed)
  const rewardFrame = document.querySelector('[data-reward-frame]');
  const rewardVec = rewardFrame?.querySelector('.c-reward__vector') || rewardFrame;   // 변수는 vector에만 써서 스타일 재계산 범위를 줄인다
  // 벡터에는 사용자 정의 속성을 쓰지 않는다: 상속 변수가 바뀌면 SVG 자식(image)이 매 프레임 다시 그려진다.
  // scale·transform-origin을 인라인으로 직접 → 합성 단계의 배율만 바뀐다
  const VEC_PROPS = ['scale', 'transform-origin', 'opacity'];
  const FRAME_VARS = ['--clip-t', '--clip-b'];   // 프레임: 열림 창(@property inherits:false — 자식 SVG로 내려가지 않는다)
  // 분할선은 씬(프레임의 부모) 안 전용 요소(.c-reward__seam): 프레임 clip 밖이라 잘리지 않고, 값은 그 요소에만 쓴다.
  // 무장 동안 프레임은 진입 모션 배율·이동이 꺼져(style.css .is-armed) 씬과 같은 자리다
  let seamEl = null, seamKey = '';
  const PRE = .12;                                   // 리빌 시작: 접점 0.12화면 앞(쌓여 있던 제목 두 덩어리 사이에서 열린다)
  const PULL = { amp: .35, ampM: .15, o: [.36, .34], oM: [.5, .36] };   // 물러남 폭(데스크톱·모바일) · 기준점(프레임 비율) = 사진 속 U 전광판 패널
  let revealKey = '', armedFor = null, rewardTop = 0, rewardH = 0;
  function renderDock() {
    if (!rewardFrame) return;
    // perf: 접점은 리본이 유휴 시간에 계산한다(블롭 둘레 샘플링을 첫 프레임에서 뺌).
    // 아직 계산 전이고 리워드가 두 화면 넘게 아래면 리빌 상태를 건드리지 않는다(화면 밖) — 계산이 끝나면 onContact가 틱을 걸어 무장한다.
    // 가까우면(앵커 점프 포함) ribbon.contact 읽기가 그 자리에서 동기 계산 -> 보이기 전에 항상 올바른 상태.
    if (!reduced && !forceFull && ribbon?.contactPending && targetY + viewportHeight * 2 < rewardTop) return;
    const c = reduced || forceFull ? null : ribbon?.contact;
    if (!c) {
      revealState.on = false;
      if (revealKey !== 'off') {
        rewardFrame.classList.remove('is-armed', 'is-docked', 'is-pulling');
        VEC_PROPS.forEach((name) => rewardVec.style.removeProperty(name));
        FRAME_VARS.forEach((name) => rewardFrame.style.removeProperty(name));
        seamEl?.remove(); seamEl = null; seamKey = '';
        revealKey = 'off';
      }
      return;
    }
    if (armedFor !== c || !rewardFrame.classList.contains('is-armed')) {
      armedFor = c;
      if (!seamEl) { seamEl = document.createElement('i'); seamEl.className = 'c-reward__seam'; seamEl.setAttribute('aria-hidden', 'true'); rewardFrame.parentElement.appendChild(seamEl); }
      seamEl.style.top = (c.oy * 100).toFixed(2) + '%';
      rewardFrame.classList.add('is-armed');
      revealKey = '';
    }
    const start = Math.max(0, c.len - viewportHeight * PRE), end = ribbon.total;
    const g = clamp((drawn - start) / Math.max(1, end - start));
    const rv = g < .14 ? 0 : g < .74 ? clamp((smoothstep((g - .14) / .6) - .02) / .98) : 1;
    // 열리기 시작한 얇은 사진 띠가 검은 띠처럼 보이지 않게, 창이 30% 열릴 때까지 사진은 0 → 1로 녹아 들고
    //   그동안 잉크 분할선은 사진 아래로 녹아 빠진다
    const fadeIn = smoothstep(rv / .3);
    const seam = g <= 0 ? 0 : g < .14 ? smoothstep(g / .14) : 1 - fadeIn;
    const mob = mobileQuery.matches;
    const back = 1 - Math.pow(1 - g, 2.2);   // 열리는 동안 크게 물러나고 끝에서 천천히 멈춘다
    const s = 1 + (mob ? PULL.ampM : PULL.amp) * (1 - back);
    revealState.on = true; revealState.rv = rv; revealState.oy = c.oy;
    const key = `${rv.toFixed(4)}|${seam.toFixed(4)}|${s.toFixed(4)}|${+mob}|${fadeIn.toFixed(3)}`;
    if (key !== revealKey) {
      revealKey = key;
      // 창(프레임 inset %): 위 = 접점 선에서 위로 열린 만큼, 아래 = 아래로 열린 만큼
      const [ox, oy] = mob ? PULL.oM : PULL.o;
      const pct = (v) => `${(v * 100).toFixed(3)}%`;
      rewardFrame.style.setProperty('--clip-t', pct(c.oy * (1 - rv)));
      rewardFrame.style.setProperty('--clip-b', pct((1 - c.oy) * (1 - rv)));
      rewardVec.style.scale = s.toFixed(4);
      rewardVec.style.transformOrigin = `${pct(ox)} ${pct(oy)}`;
      rewardVec.style.opacity = fadeIn < 1 ? fadeIn.toFixed(3) : '';
    }
    const sk = seam.toFixed(4);
    if (sk !== seamKey) { seamKey = sk; seamEl.style.opacity = sk; seamEl.style.transform = `translateY(-50%) scaleX(${sk})`; }
    rewardFrame.classList.toggle('is-pulling', g > 0 && g < 1);   // 물러나는 동안만 벡터를 GPU 레이어로(will-change) — 끝나면 1배로 다시 선명하게 래스터
    rewardFrame.classList.toggle('is-docked', g >= 1);
  }

  function renderRibbon(dt) {
    if (!ribbon) return true;
    const target = ribbonTarget();
    if (reduced || forceFull || snap) drawn = target;
    else {
      const tau = coarse.matches ? TAU.coarse : TAU.fine;
      drawn += (target - drawn) * (1 - Math.exp(-dt / tau));
      const lead = viewportHeight * LEAD * (ribbon.flowLimit || 1.6);   // 길이 단위
      // 전광판 접점에서 리본 지연을 없애 사진이 열린 다음 카드로 축소되게 한다.
      const lag = mobileQuery.matches || !ribbon.contact ? lead : lead * smoothstep((ribbon.total - target) / viewportHeight);
      drawn = clamp(drawn, target - lag, target + lead);
      if (Math.abs(target - drawn) < 0.1) drawn = target;
    }
    ribbon.setDrawn(drawn);
    if (nearFlow || wasNear) renderDock();
    return target === drawn;
  }

  // ---- onSection(el, fn, opts): 섹션별 진행률 구독. 진행원은 이 엔진 하나뿐(자체 scroll 리스너 금지).
  //   opts.mode 'view'(기본): el이 화면 아래에서 들어와 위로 완전히 나갈 때까지 0 -> 1
  //   opts.mode 'pin': 핀(sticky) 래퍼용. el 상단이 화면 상단에 닿을 때 0, 래퍼 높이 - 뷰포트만큼 스크롤했을 때 1
  //   fn(p, { visible, reduced, y, actualY, top, height, vh, dt })은 p나 visible이 바뀔 때만 호출된다(등록 직후 1회 포함). onSection의 반환값 = 구독 해제 함수.
  //   fn이 'again'을 돌려주면(자체 감쇠가 아직 수렴 전) p가 그대로여도 다음 프레임에 다시 부르고 rAF를 유지한다.
  const sections = [];
  function measureSection(item) {
    const rect = item.el.getBoundingClientRect();
    item.top = rect.top + window.scrollY;
    item.height = rect.height;
  }
  function fireSection(item, dt = 1 / 60) {
    const vh = viewportHeight;
    // pin(sticky)은 브라우저가 실제 scrollY로 고정·해제하므로 p·visible도 실제 scrollY(targetY) 기준.
    // 지연된 currentY로 재면 핀 경계에서 p가 0/1에 붙어 있다가 한 번에 튄다
    const y = item.mode === 'pin' ? targetY : currentY;
    const p = item.mode === 'pin'
      ? clamp((y - item.top) / Math.max(1, item.height - vh))
      : clamp((y + vh - item.top) / (vh + item.height));
    const visible = y + vh > item.top && y < item.top + item.height;
    const v = +p.toFixed(4);
    if (!item.again && v === item.lastP && visible === item.lastVisible) return;
    item.lastP = v; item.lastVisible = visible;
    item.again = item.fn(v, { visible, reduced, y: currentY, actualY: targetY, top: item.top, height: item.height, vh, dt }) === 'again';
  }
  function onSection(el, fn, opts = {}) {
    if (!el || typeof fn !== 'function') return () => {};
    const item = { el, fn, mode: opts.mode === 'pin' ? 'pin' : 'view', top: 0, height: 0, lastP: NaN, lastVisible: null };
    sections.push(item);
    measureSection(item);
    fireSection(item);
    requestTick();
    return () => { const i = sections.indexOf(item); if (i >= 0) sections.splice(i, 1); };
  }

  // ---- onReach(el, fn, opts): 리본 선두가 el 중심 높이에 닿는 정도 0 -> 1 (단계 설명 등 '리본이 닿을 때 반응'하는 요소용)
  //   선두 y(문서 좌표) = ribbon.tipPoint(drawn).y — drawn의 순수 함수라 되감으면 같은 자리에서 정확히 되돌아온다.
  //   opts.lead(기본 0.3): 선두가 el 중심보다 lead x vh 위에 올 때 0, 중심에 닿으면 1. fn(sp)은 sp가 바뀔 때만(등록 직후 1회 포함).
  //   reduced·리본 없음: drawn = total(currentY 기반 폴백)이라 완성 상태(1)로 간다.
  const reaches = [];
  function measureReach(item) {
    const rect = item.el.getBoundingClientRect();
    item.y = rect.top + window.scrollY + rect.height / 2;
  }
  function tipScreenY() {
    const p = ribbon?.tipPoint?.(drawn);
    return p ? p.y : currentY + viewportHeight * TIP;
  }
  function fireReach(item, tipY) {
    const lead = Math.max(1, viewportHeight * item.lead);
    const v = +clamp((tipY - (item.y - lead)) / lead).toFixed(3);
    if (v === item.last) return;
    item.last = v;
    item.fn(v);
  }
  function onReach(el, fn, opts = {}) {
    if (!el || typeof fn !== 'function') return () => {};
    const item = { el, fn, lead: opts.lead ?? 0.3, y: 0, last: NaN };
    reaches.push(item);
    measureReach(item);
    fireReach(item, tipScreenY());
    requestTick();
    return () => { const i = reaches.indexOf(item); if (i >= 0) reaches.splice(i, 1); };
  }

  // 히어로: 젤리 U·커튼(js/jelly-hero.js)은 실제 scrollY의 함수다(페이지가 네이티브 스크롤로 움직이므로 lerp 값을 쓰지 않는다).
  // 원판 끝 와이프도 같은 scrollY로 그린다(jelly-hero 풀 모드).
  // sy = tick 시작에 읽은 실제 scrollY(perf: 리본 쓰기 뒤에 window.scrollY를 다시 읽으면 강제 스타일·레이아웃이 돈다).
  // tick 밖 호출(초기)·디버그 가상 스크롤에서는 sy가 없어 window.scrollY를 읽는다.
  function renderHero(sy) {
    if (heroWrap) heroOnScroll?.(sy ?? window.scrollY);
  }

  // perf: 흐름(리본·단계)~리워드 구간에서 두 화면 넘게 떨어져 있으면 리빌·단계 반응을 건너뛴다.
  //   경계를 넘는 첫 프레임은 한 번 더 그려 최종 상태(완성/대기)에 맞춰 둔다(wasNear). 측정 전(rewardTop 0)엔 늘 그린다
  let nearFlow = true, wasNear = true;
  function render(dt, sy) {
    wasNear = nearFlow;
    const vh2 = viewportHeight * 2, endY = Math.max(flowTop + flowHeight, rewardTop + rewardH);
    nearFlow = !rewardTop || (targetY + vh2 > flowTop && targetY - vh2 < endY);
    const ribbonDone = renderRibbon(dt);
    if (reaches.length && (nearFlow || wasNear)) { const ty = tipScreenY(); reaches.forEach(item => fireReach(item, ty)); }
    renderHero(sy);
    sections.forEach(item => fireSection(item, dt));
    phoneItems.forEach(item => {
      if (reduced) { item.setPose(item.base); return; }
      // 화면 밖(위아래 .15화면 여유)이면 자세 갱신을 건너뛴다 — 들어오는 프레임에 이 루프가 다시 돌아 바로 맞춰진다.
      // perf: 전광판 머묾(바로 위 1위 폰이 막 화면 위로 빠진 구간)에 보이지 않는 폰의 자세·글레어·림을 매 프레임 다시 그리던 비용 제거
      if (item.top > currentY + viewportHeight * 1.15 || item.top + item.height < currentY - viewportHeight * .15) return;
      // 자세 곡선: 들어올 때(p 0 -> .5) 기울어 있다가 화면 중앙에서 base로 안착(ease-out), 떠날 때(.5 -> 1) 반대로 살짝만 기운다. currentY의 순수 함수.
      const lin = clamp((currentY + viewportHeight - item.top) / Math.max(1, viewportHeight + item.height));
      const enter = 1 - Math.pow(1 - clamp(lin / 0.5), 3);   // 0 -> 1 (ease-out cubic, 중앙에서 정착)
      const phase = -(1 - enter) + 0.3 * smoothstep((lin - 0.5) / 0.5);   // -1(진입) -> 0(중앙) -> +0.3(이탈)
      const direction = item.base.ry < 0 ? -1 : 1;
      const amp = mobileQuery.matches ? 0.45 : 1;   // 모바일: 정면에 가까운 폰(phone.css)이라 흔들림도 작게
      item.setPose({
        rx: +(item.base.rx - phase * POSE.rx * amp).toFixed(3),
        ry: +(item.base.ry + direction * phase * POSE.ry * amp).toFixed(3),
        rz: +(item.base.rz - direction * phase * POSE.rz * amp).toFixed(3),
        gx: +(item.base.gx + phase * 16).toFixed(2),
      });
    });
    decorHook?.(drawn, currentY, viewportHeight, sy);   // 폰 자세 다음: 왕관이 이 프레임 자세를 따라간다(js/decor.js follow)
    return ribbonDone && !sections.some(item => item.again);
  }

  function tick(time) {
    frame = 0;
    if (dead || document.hidden) return;
    if (needsMeasure) measure();
    const first = !lastTime;
    const dt = first ? 1 / 60 : Math.min(0.064, (time - lastTime) / 1000);
    lastTime = time;
    targetY = scrollNow();
    // 유휴 후 첫 프레임은 점프(앵커 이동 등)일 수 있어 속도를 0으로 둔다.
    velocity = first ? 0 : (targetY - prevScroll) / dt;
    prevScroll = targetY;
    currentY = reduced || snap ? targetY : currentY + (targetY - currentY) * (1 - Math.exp(-dt / 0.14));
    if (Math.abs(targetY - currentY) < 0.05) currentY = targetY;
    const ribbonDone = render(dt, dbg ? undefined : targetY);
    if (currentY !== targetY || !ribbonDone || Math.abs(velocity) > 1) frame = requestAnimationFrame(tick);
    else lastTime = 0;
  }
  function requestTick() {
    if (!dead && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }
  function onScroll() { liveY = window.scrollY; requestTick(); }
  function refresh() { needsMeasure = true; requestTick(); }
  function onMotionChange() {
    reduced = preference.matches;
    currentY = targetY = readScroll();
    refresh();
  }
  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(frame); frame = 0; lastTime = 0;
    } else {
      currentY = targetY = readScroll();
      refresh();
    }
  }
  function onPageShow() { currentY = targetY = readScroll(); refresh(); }
  function onPageHide(event) { if (!event.persisted) destroy(); else onVisibility(); }
  // 폭이 바뀔 때만 다시 측정한다. flow 높이 변화(폰트 등)는 ResizeObserver가 잡는다.
  // (flow 안 이미지 load 리스너는 두지 않는다: 이미지는 width/height로 자리를 예약하고,
  //  lazy 이미지마다 ribbon 전체 재빌드가 돌면 모바일 long task가 생긴다)
  // 폭이 바뀐 경우(창 리사이즈)는 onResize 디바운스에 맡기고, 높이만 바뀐 경우에만 즉시 재측정한다
  let flowW = -1;
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(([entry]) => {
    const w = Math.round(entry.contentRect.width);
    if (flowW >= 0 && w !== flowW) { flowW = w; onResize(true); return; }
    flowW = w; refresh();
  }) : null;
  observer?.observe(flow);
  // 벤토 iframe은 로드 후 높이가 바뀐다(bento-frame.js). 그 아래 #download의 문서 top 캐시가 낡지 않게 높이 변화마다 재측정.
  // (RO 콜백은 레이아웃 뒤에 불리고 refresh는 다음 tick에 한 번만 측정한다)
  const bentoFrame = document.querySelector('[data-bento-frame]');
  let bentoH = -1;   // 높이가 실제로 바뀐 경우만(첫 관찰 콜백·폭만 변한 경우는 위 flow RO·onResize가 맡는다)
  const bentoObserver = bentoFrame && typeof ResizeObserver === 'function' ? new ResizeObserver(([entry]) => {
    const h = Math.round(entry.contentRect.height);
    if (h === bentoH) return;
    const first = bentoH < 0;
    bentoH = h;
    if (!first && !dead) refresh();
  }) : null;
  bentoObserver?.observe(bentoFrame);
  window.addEventListener('scroll', onScroll, { passive: true });
  let lastWidth = innerWidth, resizeTimer = 0;
  // 폭 변경 재측정은 150ms 디바운스(드래그 리사이즈 중 매 이벤트 전체 재빌드 방지). 높이만 바뀌면 다음 tick만
  function onResize(widthChanged) {
    viewportHeight = dbg && dbg.h ? dbg.h : innerHeight;
    if (widthChanged === true || innerWidth !== lastWidth) {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { if (dead) return; lastWidth = innerWidth; refresh(); }, 150);
    } else requestTick();
  }
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('load', refresh);
  window.addEventListener('hashchange', refresh);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('pagehide', onPageHide);
  document.addEventListener('visibilitychange', onVisibility);
  preference.addEventListener('change', onMotionChange);
  document.fonts?.ready.then(() => { if (!dead) refresh(); });

  function destroy() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    bentoObserver?.disconnect();
    measureListeners.length = 0;
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('load', refresh);
    window.removeEventListener('hashchange', refresh);
    window.removeEventListener('pageshow', onPageShow);
    window.removeEventListener('pagehide', onPageHide);
    clearTimeout(resizeTimer);
    document.removeEventListener('visibilitychange', onVisibility);
    preference.removeEventListener('change', onMotionChange);
    original.forEach((style, node) => style === null ? node.removeAttribute('style') : node.setAttribute('style', style));
    phoneItems.forEach(item => item.clearPose?.());
    ribbon?.setDrawn(ribbon.total);
    ribbon?.destroy();
  }
  // 초기 딥링크와 복원된 스크롤 위치를 첫 화면부터 그대로 사용한다.
  measure();
  currentY = targetY = prevScroll = readScroll();
  drawn = reduced || forceFull ? ribbon?.total ?? 0 : (ribbon ? ribbonTarget() : 0);   // 첫 프레임은 점프, 이후부터 lerp
  render(1 / 60, dbg ? undefined : targetY);   // perf: 방금 읽은 scrollY를 넘긴다(리본 쓰기 뒤 window.scrollY 재읽기 = 강제 스타일 재계산)

  // 초기 딥링크(#download 등, 새 로드): 브라우저 앵커 점프는 측정(pin 높이)보다 먼저 일어나 어긋난다 →
  // 첫 measure 직후(load를 기다리지 않음) + 이후 measure마다(load 뒤 3초까지) 대상으로 다시 스크롤한다.
  // 새 scroll 리스너 없이 onMeasure 훅만 쓴다. 사용자가 직접 움직이면 즉시 손을 뗀다.
  const hashId = (() => { try { return decodeURIComponent(location.hash.slice(1)); } catch { return null; } })();   // 깨진 %시퀀스(URIError)면 딥링크 무시
  const deepTarget = hashId ? document.getElementById(hashId) : null;
  if (deepTarget) {
    let touched = false, until = Infinity, pending = 0, settling = false;
    const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const release = () => { inputs.forEach(t => removeEventListener(t, touch, { capture: true })); };
    function touch() { touched = true; release(); }
    inputs.forEach(t => addEventListener(t, touch, { passive: true, capture: true }));
    const settle = () => {
      pending = 0;
      if (dead || touched || performance.now() > until) return;
      settling = true;   // 아래 measure()가 부르는 onMeasure 구독이 settle을 매 프레임 다시 거는 루프 방지
      measure();
      settling = false;
      deepTarget.scrollIntoView({ behavior: 'instant', block: 'start' });   // scroll-margin 존중, CSS smooth 무시
      currentY = targetY = prevScroll = readScroll();
      requestTick();
    };
    // 등록 즉시 1회(= 위 첫 measure 뒤) 다음 프레임에 정착, 이후 pin 스페이서·GSAP 주입·폰트 등으로 measure가 다시 돌면 다시 맞춘다
    onMeasure(() => { if (!pending && !settling && !touched && performance.now() < until) pending = requestAnimationFrame(settle); });
    const start = () => {
      until = performance.now() + 3000;
      if (!pending && !touched) pending = requestAnimationFrame(() => requestAnimationFrame(settle));
      setTimeout(() => { if (!touched) release(); }, 3100);
    };
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  }

  function setDecor(fn) { decorHook = typeof fn === 'function' ? fn : null; requestTick(); }
  return { refresh, destroy, setDecor, onSection, onReach, onMeasure, get viewportHeight() { return viewportHeight; } };
}
