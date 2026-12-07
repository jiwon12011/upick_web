import { dev } from './dev.js';
// 네이티브 스크롤 위치를 유일한 진행원으로 사용한다. 정지·수렴 후에는 rAF도 멈춘다.
// 한 엔진(이 파일)이 리본·X 카드·정거장·빌보드·폰 자세를 모두 소유한다.
const clamp = (value, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));
const smoothstep = value => { const p = clamp(value); return p * p * (3 - 2 * p); };

export const TIP = 0.70;     // 리본 선두가 따라가는 화면 높이 비율
const LEAD = 0.35;           // 선두-목표 최대 차이 (vh × 흐름 상한 k = 길이 단위)
const TAU = { fine: 0.10, coarse: 0.08 };   // drawn 추종 시간상수(s)
// 디버그(헤드리스 캡처용): ?vscroll=0.5&vh=900 -> 실제 스크롤 없이 엔진이 문서 50% 지점의 900px 뷰포트로 동작한 상태를 만든다.

const dbg = Number.isFinite(parseFloat(dev.get('vscroll'))) || Number.isFinite(parseFloat(dev.get('hp')))
  ? { frac: clamp(parseFloat(dev.get('vscroll')) || 0), hp: parseFloat(dev.get('hp')), h: +dev.get('vh') || 0 } : null;

// fx(선택): GSAP 효과 훅 { cards(p), stop(node,hit,animate), glow(node,lit,animate) }.
// fx가 없으면(CDN 실패) 카드는 인라인 transform으로, 점·빌보드는 클래스 토글만으로 동작한다.
export function mountScroll({ flow, ribbon, phones = [], hero = null, fx: initialFx = null } = {}) {
  let fx = initialFx;
  if (!flow) return { refresh() {}, destroy() {}, onSection() { return () => {}; }, onMeasure() { return () => {}; } };
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  const forceFull = dev.get('ribbon') === 'full';
  const snap = dev.get('snap') === '1';   // 디버그: lerp 없이 즉시 수렴(캡처용)
  const phoneItems = phones.filter(phone => phone.box).map(phone => ({ ...phone, node: phone.box }));
  const strip = document.querySelector('[data-cards]');
  const cards = strip ? Array.from(strip.querySelectorAll('[data-card]'), node => ({ node, last: '' })) : [];
  const stops = Array.from(document.querySelectorAll('[data-stop]'), node => ({ node, y: 0, len: 0, hit: false }));
  const glow = document.querySelector('[data-billboard-glow]');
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
  let stripTop = 0;
  let glowOn = null;
  let cardsKey = '';
  let booted = false;   // 첫 렌더(복원된 스크롤 위치)에서는 점 팝·빌보드 전환을 생략
  let drawn = 0;
  let decorHook = null;          // 꾸밈(decor.js) 훅: render마다 (drawn, currentY, vh). 자체 리스너·rAF 없음
  const measureListeners = [];   // onMeasure 구독: measure()가 끝날 때마다 호출(문서 좌표 캐시 갱신용)
  // ---- X 카드 스크롤 게이트: 스트립 등장 지점(gateY)에서 페이지를 붙잡고, 막힌 아래 방향 입력이 등장 진행률(pushTarget)을 민다.
  // 카드 3장이 다 들어오면(pushCur 1) 풀린다. 위로는 즉시 이동하며 진행 중인 카드를 함께 되감음. reduced·디버그·카드 없음이면 게이트 없음.
  const gateEnabled = !!strip && !dbg && dev.get('gate') !== '0';
  const GATE_AT = 0.30;                 // 멈춤 지점: 스트립 상단이 화면 30% 높이에 올 때
  let gateY = 0, pushTarget = 0, pushCur = 0, bypass = false, bypassTimer = 0;
  let deepHold = false;   // 초기 해시 딥링크 정착 중(아래 deepTarget): 카드·알림 게이트 모두 통과(사용자 입력 또는 load+3s에 해제)
  const pushRange = () => Math.max(300, viewportHeight * 0.5);   // 이만큼의 입력(px) = 등장 100%
  let multiTouch = false; // 핀치 중에는 입력·스크롤 위치 보정 모두 우회한다.
  const gateOn = () => gateEnabled && !reduced && !multiTouch;
  const gateLocked = () => gateOn() && !bypass && !deepHold && (pushTarget < 1 || pushCur < 0.995);
  const jumpTo = top => window.scrollTo({ top, behavior: 'instant' });   // CSS smooth 무시
  function openBypass() {
    bypass = true; clearTimeout(bypassTimer);
    bypassTimer = setTimeout(() => { bypass = false; }, 600);
  }
  function markDone() { pushTarget = pushCur = 1; cardsKey = ''; }
  // 아래로 dy / 위로 -dy 입력. 소비했으면 true(기본 동작 취소)
  function gateInput(dy) {
    if (!gateLocked() || dy === 0) return false;
    const y = window.scrollY;
    if (dy > 0) {
      if (y < gateY && y + dy <= gateY) return false;        // 게이트에 닿기 전 입력은 네이티브 스크롤
      const rest = y < gateY ? y + dy - gateY : dy;
      if (Math.abs(y - gateY) > 1) jumpTo(gateY);            // 관성·스크롤바로 넘어왔어도 잠금점에 고정
      pushTarget = Math.min(1, pushTarget + rest / pushRange());
    } else {
      if (y > gateY + 1 || pushTarget <= 0) return false;       // 되밀 진행이 없으면 페이지가 올라간다
      pushTarget = Math.max(0, pushTarget + dy / pushRange());
      requestTick();
      return false; // 카드는 되감되 위 방향 네이티브 스크롤은 소비하지 않는다.
    }
    requestTick();
    return true;
  }
  const GATE_KEYS = { ArrowDown: 40, ArrowUp: -40, PageDown: 0.875, PageUp: -0.875, ' ': 0.875, End: Infinity };
  const gateListeners = [];
  const scrollChecks = [];
  const gateCleanups = [];
  function onGate(target, type, fn, opts) { target.addEventListener(type, fn, opts); gateListeners.push([target, type, fn, opts]); }
  function onSingleTouchGate(consume) {
    let touchY = null;
    const reset = (e) => {
      multiTouch = e.touches.length > 1;
      touchY = e.type === 'touchstart' && e.touches.length === 1 ? e.touches[0].clientY : null;
    };
    onGate(window, 'touchstart', reset, { passive: true });
    onGate(window, 'touchend', reset, { passive: true });
    onGate(window, 'touchcancel', reset, { passive: true });
    onGate(window, 'touchmove', e => {
      multiTouch = e.touches.length > 1;
      if (e.touches.length !== 1) { touchY = null; return; }
      const y = e.touches[0].clientY;
      // 다중 → 단일 복귀 첫 이동은 기준점만 잡는다. 다른 손가락 좌표를 델타로 쓰지 않는다.
      if (touchY === null) { touchY = y; return; }
      const dy = touchY - y;
      touchY = y;
      if (e.cancelable && consume(dy)) e.preventDefault();
    }, { passive: false });
  }
  if (gateEnabled) {
    onGate(window, 'wheel', e => {
      if (e.ctrlKey) return;
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      if (gateInput(e.deltaY * unit)) e.preventDefault();
    }, { passive: false });
    onGate(window, 'keydown', e => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      if (t instanceof Element && t.closest('input, textarea, select, [contenteditable], [role="slider"], [role="tablist"]')) return;
      let k = GATE_KEYS[e.key];
      if (k === undefined) return;
      if (e.key === ' ' && e.shiftKey) k = -k;
      if (gateInput(Math.abs(k) <= 1 ? k * innerHeight : k)) e.preventDefault();
    });
    onSingleTouchGate(gateInput);
    // 스크롤바·관성이 잠금 중에 경계를 넘겨도 같은 잠금점으로 되돌린다.
    scrollChecks.push(() => {
      let y = window.scrollY;
      if (multiTouch) return;
      if (bypass) openBypass();
      if (y > gateY + 1 && (pushTarget < 1 || pushCur < 1)) {
        if (gateLocked()) { jumpTo(gateY); y = gateY; }
        else markDone();
      }
    });
    onGate(document, 'click', e => {
      const a = e.target instanceof Element && e.target.closest('a[href*="#"]');
      if (a && a.origin === location.origin && a.pathname === location.pathname) openBypass();
    }, true);
    onGate(window, 'hashchange', openBypass);
    onGate(window, 'popstate', openBypass);
    onGate(document, 'focusin', e => {
      if (strip.compareDocumentPosition(e.target) & Node.DOCUMENT_POSITION_FOLLOWING && !strip.contains(e.target)) openBypass();
    });
  }
  // X 알림 게이트도 기존 scroll 이벤트를 공유한다. 로컬 gate=0은 모든 게이트를 해제한다.
  const KEY_STEP = { ArrowDown: 40, PageDown: 0.875, ' ': 0.875, End: Infinity };

  function registerAlertGate(root, cards, getActive) {
    const panel = root.querySelector('.promo-panel');
    if (!panel || !cards.length || dbg || dev.get('gate') === '0') return;
    const jump = (top) => window.scrollTo({ top, behavior: 'instant' }); // CSS smooth 무시
    // 런웨이 끝(문서 좌표). 레이아웃 읽기만 하므로 매번 계산해도 강제 재배치가 없다
    const gateY = () => Math.round(root.getBoundingClientRect().top + window.scrollY + root.offsetHeight - panel.offsetHeight);

    let bypass = false, bypassTimer = 0;
    // 프로그램 스크롤(앵커·뒤로가기·포커스 이동)은 스크롤이 멎을 때까지 통과시킨다
    const openBypass = () => {
      bypass = true;
      clearTimeout(bypassTimer);
      bypassTimer = setTimeout(() => { bypass = false; }, 600);
    };
    gateCleanups.push(() => clearTimeout(bypassTimer));
    const locked = () => !bypass && !deepHold && !multiTouch && !preference.matches && getActive() < cards.length;

    // 끝 이전(또는 끝)에서 아래로 dy만큼 가려는 입력: 넘치면 끝까지만 보내고 true(취소 대상)
    function clampDown(dy) {
      if (!locked() || dy <= 0) return false;
      const end = gateY(), y = window.scrollY;
      if (y > end + 1 || y + dy <= end) return false; // 이미 아래에 있거나 끝에 못 미치면 그대로
      if (y < end) jump(end);
      return true;
    }

    onGate(window, 'wheel', (e) => {
      if (e.ctrlKey) return; // 핀치 줌
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1;
      if (clampDown(e.deltaY * unit)) e.preventDefault();
    }, { passive: false });

    onGate(window, 'keydown', (e) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || (e.key === ' ' && e.shiftKey)) return;
      const t = e.target;
      if (t instanceof Element && t.closest('input, textarea, select, [contenteditable], [role="slider"], [role="tablist"]')) return;
      const step = KEY_STEP[e.key];
      if (step === undefined) return;
      if (clampDown(step <= 1 ? step * innerHeight : step)) e.preventDefault();
    });

    onSingleTouchGate(clampDown);

    // 위에서 끝을 넘어 내려온 경우(스크롤바·터치 관성)만 되돌린다. 처음부터 아래에 있던 경우(새로고침 복원 등)는 건드리지 않는다
    let lastY = window.scrollY;
    scrollChecks.push(() => {
      let y = window.scrollY;
      if (bypass) openBypass(); // 프로그램 스크롤이 계속되는 동안 통과 연장
      else if (locked()) {
        const end = gateY();
        if (lastY <= end + 1 && y > end + 1) { jump(end); y = end; }
      }
      lastY = y;
    });

    onGate(document, 'click', (e) => {
      const a = e.target instanceof Element && e.target.closest('a[href*="#"]');
      if (a && a.origin === location.origin && a.pathname === location.pathname) openBypass();
    }, true);
    onGate(window, 'hashchange', openBypass);
    onGate(window, 'popstate', openBypass);
    // 키보드 Tab으로 섹션 아래 요소에 포커스가 가면 브라우저가 스크롤한다 → 통과
    onGate(document, 'focusin', (e) => {
      if (!root.contains(e.target) && root.compareDocumentPosition(e.target) & Node.DOCUMENT_POSITION_FOLLOWING) openBypass();
    });
  }

  // 히어로 핀: wrap 높이 = 100svh + pin. stage는 sticky라 pin 동안 고정된다.
  const heroWrap = hero?.wrap || null, heroStage = hero?.stage || null;
  let wrapTop = 0, pinLen = 0, layoutKey = '';
  const heroOnScroll = hero?.onScroll || null, heroOnMeasure = hero?.onMeasure || null;

  ribbon && (ribbon.onVisible = () => requestTick());

  function scrollNow() {
    if (!dbg) return window.scrollY;
    // hp: 핀 진행 p를 직접 지정(1 초과분은 핀 해제 후 스크롤 vh 단위), vscroll: 문서 비율
    if (Number.isFinite(dbg.hp)) return wrapTop + Math.min(dbg.hp, 1) * pinLen + Math.max(0, dbg.hp - 1) * viewportHeight;
    return dbg.frac * Math.max(0, documentHeight - viewportHeight);
  }

  function measure() {
    viewportHeight = dbg && dbg.h ? dbg.h : innerHeight;
    // 폭 또는 stage 높이(100svh = 주소창 접힘에 안정)가 바뀔 때만 히어로 scrub을 다시 짠다.
    // innerHeight를 키로 쓰면 모바일 주소창이 접힐 때마다 revert·재빌드·리플로우가 일어난다.
    // (.is-pin으로 문서 높이가 바뀌므로 아래 측정보다 먼저)
    const key = `${innerWidth}x${heroStage ? heroStage.offsetHeight : 0}`;
    if (fx?.layout && key !== layoutKey) { layoutKey = key; fx.layout(); cardsKey = ''; }
    const actualY = window.scrollY;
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
    // 카드 스트립 자체는 transform하지 않으므로 그대로 읽는다.
    if (strip) {
      stripTop = strip.getBoundingClientRect().top + actualY;
      gateY = Math.max(0, Math.round(stripTop - viewportHeight * GATE_AT));
    }
    sections.forEach(measureSection);
    if (heroWrap && heroStage) {
      wrapTop = heroWrap.getBoundingClientRect().top + actualY;
      pinLen = Math.max(0, heroWrap.offsetHeight - heroStage.offsetHeight);
    }
    ribbon?.resize();
    heroOnMeasure?.();   // 리본 착지점이 바뀌었을 수 있다 → U 경로 재계산
    stops.forEach(stop => {
      const rect = stop.node.getBoundingClientRect();
      stop.y = rect.top + actualY + rect.height / 2;
      stop.len = ribbon ? ribbon.lengthAtY(stop.y) : 0;
    });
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

  // 리본 목표 길이: 화면 70% 높이의 '진행 길이'(ribbon.progressAt: 1px당 증가 1..k로 고르게). 마지막 한 화면에서는 선단이 바닥까지 내려가 완성된다.
  // 실제 scrollY(targetY) 기준 — lerp된 currentY와 drawn lerp가 겹쳐 생기던 이중 지연을 없앤다. 속도 부스트는 없다(멈출 때 되감김 없음).
  function ribbonTarget() {
    if (!ribbon) return 0;
    if (reduced || forceFull) return ribbon.total;
    const maxScroll = Math.max(0, documentHeight - viewportHeight);
    const tailRange = Math.min(viewportHeight, maxScroll);
    const tail = tailRange > 0 ? smoothstep((targetY - (maxScroll - tailRange)) / tailRange) : 1;
    const tipY = targetY + viewportHeight * (TIP + (1 - TIP) * tail);
    const at = ribbon.progressAt || ribbon.lengthAtY;
    return clamp(at(tipY), 0, ribbon.total);
  }

  // 회색 완성 윤곽선 위로, 선단이 블롭에 닿는 길이(c.len)부터 리본 끝까지 이미지/무지개색이 펼쳐진다.
  // 리본 진입점(--ox/--oy)에서 원형 reveal이 블롭 모양으로 퍼진다. 시간 transition이 아니라 drawn에 직결(스크럽) —
  // 리본이 쭉 그려지는 속도 그대로 이미지가 따라 나오고, 되감으면 리본 끝으로 빨려 들어간다.
  // reduced-motion·리본 없음: 무장하지 않아 처음부터 완성 상태(style.css .is-armed)
  const rewardFrame = document.querySelector('[data-reward-frame]');
  const rewardVec = rewardFrame?.querySelector('.c-reward__vector') || rewardFrame;   // 변수는 vector에만 써서 스타일 재계산 범위를 줄인다
  let revealKey = '', armedFor = null, edgeEl, edgeKey = '', ringParts = [];
  // E에서 양쪽 반둘레를 240점씩 샘플링한다. 반경 누적최대 테이블은 resize 때만 만든다.
  // 매 프레임에는 이미지와 같은 원 반경에서 두 dash 길이만 역조회한다.
  function buildRing(c) {
    edgeEl ||= document.querySelector('[data-reward-edge]') || false;
    ringParts = []; edgeKey = '';
    if (!edgeEl || !c.ring) return;
    const { points, distances, total, entry, scaleX, scaleY } = c.ring;
    const pointAt = distance => {
      const d = ((distance % total) + total) % total;
      let lo = 0, hi = distances.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (distances[mid] < d) lo = mid; else hi = mid; }
      const t = (d - distances[lo]) / (distances[hi] - distances[lo] || 1);
      return { x: points[lo].x + (points[hi].x - points[lo].x) * t, y: points[lo].y + (points[hi].y - points[lo].y) * t };
    };
    const ns = 'http://www.w3.org/2000/svg';
    const node = (tag, attrs) => { const n = document.createElementNS(ns, tag); for (const key in attrs) n.setAttribute(key, attrs[key]); return n; };
    const defs = node('defs', {}), paths = [], start = pointAt(entry);
    const base = node('path', { d: document.querySelector('#reward-shape path').getAttribute('d') });
    Object.assign(base.style, { fill: 'none', stroke: '#d8d5df', strokeDasharray: 'none', strokeDashoffset: '0', opacity: '1' });
    for (const direction of [1, -1]) {
      const sampled = [], radii = [];
      let maxRadius = 0;
      for (let i = 0; i <= 240; i++) {
        const p = pointAt(entry + direction * total * .505 * i / 240);
        sampled.push(p);
        maxRadius = Math.max(maxRadius, Math.hypot((p.x - start.x) * scaleX, (p.y - start.y) * scaleY));
        radii.push(maxRadius);
      }
      const end = sampled[sampled.length - 1], id = `reward-ring-${direction === 1 ? 'f' : 'b'}`;
      const gradient = node('linearGradient', { id, gradientUnits: 'userSpaceOnUse', x1: start.x, y1: start.y, x2: end.x, y2: end.y });
      for (const [offset, color] of [[0, 'var(--b1, #FF9B63)'], [.30, 'var(--b2, #FF6F8E)'], [.65, 'var(--b3, #E96AB4)'], [1, 'var(--b4, #B99BF2)']]) {
        const stop = node('stop', { offset }); stop.style.stopColor = color; gradient.append(stop);
      }
      defs.append(gradient);
      const path = node('path', { d: sampled.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(3)} ${p.y.toFixed(3)}`).join(' '), pathLength: '.505' });
      const prop = direction === 1 ? '--af' : '--ab';
      Object.assign(path.style, { stroke: `url(#${id})`, strokeLinecap: 'round', strokeLinejoin: 'round', strokeDashoffset: '0', strokeDasharray: `var(${prop}, .505) 1`, opacity: '1', visibility: 'hidden' });
      ringParts.push({ path, radii, prop, last: '', radius: c.radiusPx }); paths.push(path);
    }
    edgeEl.replaceChildren(defs, base, ...paths);
  }
  function renderRing(progress) {
    const t = clamp(progress), key = t.toFixed(5);
    if (key === edgeKey) return;
    edgeKey = key;
    for (const part of ringParts) {
      const r = t * part.radius;
      let lo = 0, hi = 240;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (part.radii[mid] <= r) lo = mid; else hi = mid; }
      const f = clamp((r - part.radii[lo]) / (part.radii[hi] - part.radii[lo] || 1));
      const a = t >= 1 ? .505 : t <= 0 ? 0 : Math.min(.505, (lo + f) / 240 * .505);
      const value = a.toFixed(5);
      if (value === part.last) continue;
      part.last = value;
      edgeEl.style.setProperty(part.prop, value);
      part.path.style.visibility = a > 0 ? '' : 'hidden';
    }
  }
  function renderDock() {
    const c = ribbon?.contact;
    if (!rewardFrame) return;
    if (!c || reduced || forceFull) {
      if (c && armedFor !== c) { armedFor = c; buildRing(c); }
      if (revealKey !== 'off') { rewardFrame.classList.remove('is-armed', 'is-docked'); rewardVec.style.removeProperty('--rv'); revealKey = 'off'; }
      renderRing(1);
      return;
    }
    if (armedFor !== c || !rewardFrame.classList.contains('is-armed')) {
      const changed = armedFor !== c;
      armedFor = c;
      rewardVec.style.setProperty('--ox', (c.ox * 100).toFixed(1) + '%');
      rewardVec.style.setProperty('--oy', (c.oy * 100).toFixed(1) + '%');
      rewardVec.style.setProperty('--rr', c.radius.toFixed(3) + '%');
      if (changed) buildRing(c);
      if (!rewardFrame.classList.contains('is-armed')) rewardVec.style.setProperty('--rv', '0');
      rewardFrame.classList.add('is-armed');
    }
    // [접점 c.len, 리본 끝 total]의 동일한 원 반경으로 이미지와 양방향 색을 함께 펼친다.
    const end = ribbon.total, start = c.len;
    const t = clamp((drawn - start) / Math.max(1, end - start));
    renderRing(t); // 지연 없이 같은 거리 진행률로 동시에 시작하고, 역스크롤도 그대로 되감는다.
    const key = t.toFixed(4);
    if (key === revealKey) return;
    revealKey = key;
    rewardVec.style.setProperty('--rv', key);
    rewardFrame.classList.toggle('is-docked', t >= 1);
  }

  function renderRibbon(dt) {
    if (!ribbon) return true;
    const target = ribbonTarget();
    if (reduced || forceFull || snap) drawn = target;
    else {
      const tau = coarse.matches ? TAU.coarse : TAU.fine;
      drawn += (target - drawn) * (1 - Math.exp(-dt / tau));
      const lead = viewportHeight * LEAD * (ribbon.flowLimit || 1.6);   // 길이 단위
      drawn = clamp(drawn, target - lead, target + lead);
      if (Math.abs(target - drawn) < 0.1) drawn = target;
    }
    ribbon.setDrawn(drawn);
    renderDock();
    // 정거장 점: 리본이 점 높이를 지나면 .is-hit (되감으면 해제)
    stops.forEach(stop => {
      const hit = drawn >= stop.len - 0.5 && stop.len > 0;
      if (hit !== stop.hit) {
        stop.hit = hit; stop.node.classList.toggle('is-hit', hit);
        fx?.stop(stop.node, hit, booted && !reduced && !forceFull);
      }
    });
    // 빌보드 점등: 진행률 97% 이상 (opacity만)
    if (glow) {
      const lit = drawn / ribbon.total >= 0.97;
      if (lit !== glowOn) {
        glowOn = lit; glow.classList.toggle('is-lit', lit);
        fx?.glow(glow, lit, booted && !reduced && !forceFull);
      }
    }
    return target === drawn;
  }

  function renderCards(dt = 1 / 60) {
    if (!cards.length) return true;
    let p, settled = true;
    if (reduced) p = 1;
    else if (!gateEnabled) {
      // 게이트 없음: 스트립 top이 화면 90% -> 35%로 올라오는 동안의 진행률
      p = clamp((viewportHeight * 0.9 - (stripTop - currentY)) / (viewportHeight * 0.7));
    } else {
      // 게이트: 입력이 민 진행률(pushCur)이 곧 등장 진행률. 지점 위로 올라가면 부드럽게 걷힌다(연속)
      if (currentY < gateY - viewportHeight * 0.35 && (pushTarget || pushCur)) { pushTarget = pushCur = 0; cardsKey = ''; }   // 충분히 위: 초기화(p는 이미 0)
      pushCur += (pushTarget - pushCur) * (1 - Math.exp(-dt / 0.14));
      if (Math.abs(pushTarget - pushCur) < 0.002) pushCur = pushTarget; else settled = false;
      const above = currentY >= gateY ? 1 : clamp(1 - (gateY - currentY) / (viewportHeight * 0.35));
      p = pushCur * above;
    }
    // 리본 앞 레이어(패널 위·카드 아래): 카드가 다 들어온 뒤에만 켠다(들어오는 중엔 고정 구멍이 움직이는 카드와 어긋난다)
    ribbon?.setFront?.(p >= 0.999);
    if (fx?.cards) {
      const key = p.toFixed(4);
      if (key !== cardsKey) { cardsKey = key; fx.cards(p); }
      return settled;
    }
    // 패널(.c-cards 프레임)도 카드와 함께 나타난다
    if (strip) strip.style.opacity = reduced || p >= 0.3 ? "" : smoothstep(p / 0.3).toFixed(3);
    cards.forEach((card, i) => {
      const t = reduced ? 1 : smoothstep((p - i * 0.2) / 0.4);
      const value = t >= 1 ? '' : `${((1 - t) * 110).toFixed(2)}|${t.toFixed(3)}`;
      if (value === card.last) return;
      card.last = value;
      if (t >= 1) { card.node.style.transform = ''; card.node.style.opacity = ''; }
      else {
        card.node.style.transform = `translate3d(${((1 - t) * 110).toFixed(2)}%,0,0)`;
        card.node.style.opacity = t.toFixed(3);
      }
    });
    return settled;
  }

  // ---- onSection(el, fn, opts): 섹션별 진행률 구독. 진행원은 이 엔진 하나뿐(자체 scroll 리스너 금지).
  //   opts.mode 'view'(기본): el이 화면 아래에서 들어와 위로 완전히 나갈 때까지 0 -> 1
  //   opts.mode 'pin': 핀(sticky) 래퍼용. el 상단이 화면 상단에 닿을 때 0, 래퍼 높이 - 뷰포트만큼 스크롤했을 때 1
  //   fn(p, { visible, reduced, y, actualY, top, height, vh })은 p나 visible이 바뀔 때만 호출된다(등록 직후 1회 포함). 반환값 = 구독 해제 함수.
  const sections = [];
  function measureSection(item) {
    const rect = item.el.getBoundingClientRect();
    item.top = rect.top + window.scrollY;
    item.height = rect.height;
  }
  function fireSection(item) {
    const vh = viewportHeight;
    const p = item.mode === 'pin'
      ? clamp((currentY - item.top) / Math.max(1, item.height - vh))
      : clamp((currentY + vh - item.top) / (vh + item.height));
    const visible = currentY + vh > item.top && currentY < item.top + item.height;
    const v = +p.toFixed(4);
    if (v === item.lastP && visible === item.lastVisible) return;
    item.lastP = v; item.lastVisible = visible;
    item.fn(v, { visible, reduced, y: currentY, actualY: targetY, top: item.top, height: item.height, vh });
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

  // 히어로: 젤리 U·커튼(js/jelly-hero.js)은 실제 scrollY의 함수다(페이지가 네이티브 스크롤로 움직이므로 lerp 값을 쓰지 않는다).
  // 원판 끝 와이프도 여기서 같은 scrollY로 그린다(jelly-hero 풀 모드).
  // sy = tick 시작에 읽은 실제 scrollY(perf: 리본 쓰기 뒤에 window.scrollY를 다시 읽으면 강제 스타일·레이아웃이 돈다 — 4x CPU 와이프 ~0.5ms/프레임).
  // tick 밖 호출(초기·setFx)이나 디버그 가상 스크롤에서는 sy가 없어 이전처럼 window.scrollY를 읽는다.
  function renderHero(sy) {
    if (heroWrap) heroOnScroll?.(sy ?? window.scrollY);
  }

  function render(dt, sy) {
    const ribbonDone = renderRibbon(dt);
    renderHero(sy);
    sections.forEach(fireSection);
    const cardsDone = renderCards(dt);
    decorHook?.(drawn, currentY, viewportHeight, sy);

    phoneItems.forEach(item => {
      if (reduced) { item.setPose(item.base); return; }
      // 화면 위아래 한 화면 밖이면 자세 갱신을 건너뛴다
      if (item.top > currentY + viewportHeight * 2 || item.top + item.height < currentY - viewportHeight) return;
      const p = smoothstep((currentY + viewportHeight - item.top) / Math.max(1, viewportHeight + item.height));
      const phase = p * 2 - 1;
      const direction = item.base.ry < 0 ? -1 : 1;
      item.setPose({
        rx: +(item.base.rx - phase * 1.8).toFixed(3),
        ry: +(item.base.ry + direction * phase * 4).toFixed(3),
        rz: +(item.base.rz - direction * phase * 0.9).toFixed(3),
        gx: +(item.base.gx + phase * 16).toFixed(2),
      });
    });
    return ribbonDone && cardsDone;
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
  function onScroll() { scrollChecks.forEach(check => check()); requestTick(); }
  function refresh() { needsMeasure = true; requestTick(); }
  function onMotionChange() {
    reduced = preference.matches;
    currentY = targetY = scrollNow();
    cardsKey = ''; fx?.layout?.();
    if (reduced) cards.forEach(card => { card.last = ''; });
    refresh();
  }
  function onVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(frame); frame = 0; lastTime = 0;
    } else {
      currentY = targetY = scrollNow();
      refresh();
    }
  }
  function onPageShow() { currentY = targetY = scrollNow(); refresh(); }
  function onPageHide(event) { if (!event.persisted) destroy(); else onVisibility(); }
  // 폭이 바뀔 때만 다시 측정한다. flow 높이 변화(폰트 등)는 ResizeObserver가 잡는다.
  // (flow 안 이미지 load 캡처 리스너는 두지 않는다: 이미지는 width/height로 자리를 예약해 높이가 변하지 않고,
  //  lazy 이미지마다 measure → ribbon.resize 전체 재빌드가 돌아 모바일 long task를 만들었다)
  // 폭이 바뀐 경우(창 리사이즈)는 onResize 디바운스에 맡기고, 높이만 바뀐 경우에만 즉시 재측정한다
  let flowW = -1;
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(([entry]) => {
    const w = Math.round(entry.contentRect.width);
    if (flowW >= 0 && w !== flowW) { flowW = w; onResize(true); return; }
    flowW = w; refresh();
  }) : null;
  observer?.observe(flow);
  // 벤토 iframe은 로드 후 높이가 바뀐다(bento-frame.js). 그 아래 #alerts·#download의 문서 top 캐시가 낡지 않게 높이 변화마다 재측정.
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
    clearTimeout(bypassTimer);
    gateCleanups.forEach(clean => clean());
    scrollChecks.length = 0;
    document.removeEventListener('visibilitychange', onVisibility);
    preference.removeEventListener('change', onMotionChange);
    original.forEach((style, node) => style === null ? node.removeAttribute('style') : node.setAttribute('style', style));
    phoneItems.forEach(item => item.clearPose?.());
    cards.forEach(card => { card.node.style.transform = ''; card.node.style.opacity = ''; });
    gateListeners.forEach(([t, ty, fn, o]) => t.removeEventListener(ty, fn, o));
    ribbon?.setDrawn(ribbon.total);
    ribbon?.destroy();
  }
  // 초기 딥링크와 복원된 스크롤 위치를 첫 화면부터 그대로 사용한다.
  measure();
  currentY = targetY = prevScroll = scrollNow();
  if (gateEnabled && window.scrollY > gateY + 1) markDone();   // 복원된 스크롤이 이미 지점 아래
  drawn = reduced || forceFull ? ribbon?.total ?? 0 : (ribbon ? ribbonTarget() : 0);   // 첫 프레임은 점프, 이후부터 lerp
  render(1 / 60);
  booted = true;

  // 초기 딥링크(#download 등, 새 로드): 브라우저 앵커 점프는 측정(pin 높이·게이트)보다 먼저 일어나 어긋나거나,
  // 카드 게이트가 잠금점으로 되돌렸다(y≈3930, CHECK에서 멈춤). → 정착 중(deepHold)엔 카드·알림 게이트를 모두 통과시키고,
  // 첫 measure 직후(load를 기다리지 않음) + 이후 measure마다(load 뒤 3초까지) 대상으로 다시 스크롤한다.
  // 새 scroll 리스너 없이 onMeasure 훅만 쓴다. 사용자가 직접 움직이면 즉시 손을 뗀다.
  const deepTarget = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (deepTarget) {
    deepHold = true;
    let touched = false, until = Infinity, pending = 0, settling = false;
    const inputs = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    const release = () => { deepHold = false; inputs.forEach(t => removeEventListener(t, touch, { capture: true })); };
    function touch() { touched = true; release(); }
    inputs.forEach(t => addEventListener(t, touch, { passive: true, capture: true }));
    const pass = () => { if (gateEnabled && deepTarget.getBoundingClientRect().top + window.scrollY > gateY + 1) markDone(); };
    pass();
    const settle = () => {
      pending = 0;
      if (dead || touched || performance.now() > until) return;
      settling = true;   // 아래 measure()가 부르는 onMeasure 구독이 settle을 매 프레임 다시 거는 루프 방지
      measure();
      settling = false;
      pass();   // 첫 render가 '충분히 위(y 0)'로 보고 게이트를 초기화했을 수 있다 → 다시 통과 처리
      deepTarget.scrollIntoView({ behavior: 'instant', block: 'start' });   // scroll-margin 존중, CSS smooth 무시
      currentY = targetY = prevScroll = scrollNow();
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

  // GSAP가 늦게 도착하면 주입한다: 현재 상태를 애니메이션 없이 다시 적용한다.
  function setFx(next) {
    fx = next;
    cardsKey = ''; glowOn = null; layoutKey = '';
    stops.forEach(stop => { if (stop.hit) fx?.stop(stop.node, true, false); });
    booted = false;
    measure(); render(1 / 60);
    booted = true;
  }

  function setDecor(fn) { decorHook = typeof fn === 'function' ? fn : null; requestTick(); }
  return { refresh, destroy, setFx, setDecor, onSection, onMeasure, registerAlertGate };
}
