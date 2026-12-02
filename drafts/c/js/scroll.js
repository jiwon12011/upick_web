import { dev } from './dev.js';
// 네이티브 스크롤 위치를 유일한 진행원으로 사용한다. 정지·수렴 후에는 rAF도 멈춘다.
// 한 엔진(이 파일)이 리본·X 카드·정거장·빌보드·책갈피·폰 자세를 모두 소유한다.
const clamp = (value, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, value));
const smoothstep = value => { const p = clamp(value); return p * p * (3 - 2 * p); };

const TIP = 0.70;            // 리본 선두가 따라가는 화면 높이 비율
const LEAD = 0.35;           // 선두-목표 최대 차이 (vh)
const V_MAX = 2000;          // 속도 보정 상한 (px/s)
const V_GAIN = 0.12;         // 속도 보정 계수 (s)
// 디버그(헤드리스 캡처용): ?vscroll=0.5&vh=900 -> 실제 스크롤 없이 엔진이 문서 50% 지점의 900px 뷰포트로 동작한 상태를 만든다.

const dbg = Number.isFinite(parseFloat(dev.get('vscroll'))) || Number.isFinite(parseFloat(dev.get('hp')))
  ? { frac: clamp(parseFloat(dev.get('vscroll')) || 0), hp: parseFloat(dev.get('hp')), h: +dev.get('vh') || 0 } : null;

// fx(선택): GSAP 효과 훅 { cards(p), bookmark(v), stop(node,hit,animate), glow(node,lit,animate) }.
// fx가 없으면(CDN 실패) 카드·책갈피는 인라인 transform으로, 점·빌보드는 클래스 토글만으로 동작한다.
export function mountScroll({ flow, ribbon, phones = [], hero = null, fx: initialFx = null } = {}) {
  let fx = initialFx;
  if (!flow) return { refresh() {}, destroy() {}, onSection() { return () => {}; } };
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer: coarse)');
  const forceFull = dev.get('ribbon') === 'full';
  const snap = dev.get('snap') === '1';   // 디버그: lerp 없이 즉시 수렴(캡처용)
  const phoneItems = phones.filter(phone => phone.box).map(phone => ({ ...phone, node: phone.box }));
  const strip = document.querySelector('[data-cards]');
  const cards = strip ? Array.from(strip.querySelectorAll('[data-card]'), node => ({ node, last: '' })) : [];
  const stops = Array.from(document.querySelectorAll('[data-stop]'), node => ({ node, y: 0, len: 0, hit: false }));
  const glow = document.querySelector('[data-billboard-glow]');
  const bookmark = document.querySelector('[data-bookmark-fill]');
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
  let bookmarkLast = '';
  let cardsKey = '';
  let booted = false;   // 첫 렌더(복원된 스크롤 위치)에서는 점 팝·빌보드 전환을 생략
  let drawn = 0;
  // 히어로 핀: wrap 높이 = 100svh + pin. stage는 sticky라 pin 동안 고정된다.
  const heroWrap = hero?.wrap || null, heroStage = hero?.stage || null;
  let wrapTop = 0, pinLen = 0, heroP = -1, onFill = false, layoutKey = '';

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
    if (fx?.layout && key !== layoutKey) { layoutKey = key; fx.layout(); heroP = -1; cardsKey = ''; }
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
    if (strip) stripTop = strip.getBoundingClientRect().top + actualY;
    sections.forEach(measureSection);
    if (heroWrap && heroStage) {
      wrapTop = heroWrap.getBoundingClientRect().top + actualY;
      pinLen = Math.max(0, heroWrap.offsetHeight - heroStage.offsetHeight);
    }
    ribbon?.resize();
    stops.forEach(stop => {
      const rect = stop.node.getBoundingClientRect();
      stop.y = rect.top + actualY + rect.height / 2;
      stop.len = ribbon ? ribbon.lengthAtY(stop.y) : 0;
    });
    needsMeasure = false;
  }

  // 리본 목표 길이: 화면 70% 지점의 길이 + 속도 보정. 마지막 한 화면에서는 선단이 바닥까지 내려가 끝까지 완성된다.
  function ribbonTarget() {
    if (!ribbon) return 0;
    if (reduced || forceFull) return ribbon.total;
    const maxScroll = Math.max(0, documentHeight - viewportHeight);
    const tailRange = Math.min(viewportHeight, maxScroll);
    const tail = tailRange > 0 ? smoothstep((currentY - (maxScroll - tailRange)) / tailRange) : 1;
    // 진입 램프: 핀 해제 후 0.6vh 동안 선단이 화면 아래(기둥 끝)에서 바로 자라 TIP 높이로 내려온다.
    const ramp = pinLen > 8 ? 1 - smoothstep((targetY - (wrapTop + pinLen)) / (viewportHeight * 0.6)) : 0;
    const tipY = targetY + viewportHeight * (TIP + (1 - TIP) * Math.max(tail, ramp));
    const boost = clamp(velocity, -V_MAX, V_MAX) * V_GAIN;
    return clamp(ribbon.lengthAtY(tipY) + boost, 0, ribbon.total);
  }

  function renderRibbon(dt) {
    if (!ribbon) return true;
    const target = ribbonTarget();
    if (reduced || forceFull || snap) drawn = target;
    else {
      const tau = coarse.matches ? 0.12 : 0.18;
      drawn += (target - drawn) * (1 - Math.exp(-dt / tau));
      const lead = viewportHeight * LEAD;
      drawn = clamp(drawn, target - lead, target + lead);
      if (Math.abs(target - drawn) < 0.1) drawn = target;
    }
    ribbon.setDrawn(drawn);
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

  function renderCards() {
    if (!cards.length) return;
    // 스트립 top이 화면 90% -> 35%로 올라오는 동안의 진행률 p
    const p = reduced ? 1 : clamp((viewportHeight * 0.9 - (stripTop - currentY)) / (viewportHeight * 0.45));
    if (fx?.cards) {
      const key = p.toFixed(4);
      if (key !== cardsKey) { cardsKey = key; fx.cards(p); }
      return;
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
  }

  function renderBookmark() {
    if (!bookmark) return;
    const max = Math.max(1, documentHeight - viewportHeight);
    const v = +clamp(targetY / max).toFixed(4);
    const value = `scaleY(${v})`;
    if (value === bookmarkLast) return;
    bookmarkLast = value;
    if (fx?.bookmark) fx.bookmark(v); else bookmark.style.transform = value;
  }

  // ---- onSection(el, fn, opts): 섹션별 진행률 구독. 진행원은 이 엔진 하나뿐(자체 scroll 리스너 금지).
  //   opts.mode 'view'(기본): el이 화면 아래에서 들어와 위로 완전히 나갈 때까지 0 -> 1
  //   opts.mode 'pin': 핀(sticky) 래퍼용. el 상단이 화면 상단에 닿을 때 0, 래퍼 높이 - 뷰포트만큼 스크롤했을 때 1
  //   fn(p, { visible, reduced, y, top, height, vh })은 p나 visible이 바뀔 때만 호출된다(등록 직후 1회 포함). 반환값 = 구독 해제 함수.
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
    item.fn(v, { visible, reduced, y: currentY, top: item.top, height: item.height, vh });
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

  // 히어로 핀 진행 p(0~1): lerp된 currentY 기준. --hp 기록, .is-on-fill, GSAP scrub 훅.
  function renderHero() {
    if (!heroWrap) return;
    const pinned = pinLen > 8 && !reduced;
    const p = pinned ? +clamp((currentY - wrapTop) / pinLen).toFixed(4) : 0;
    // 그라데이션 풀스크린이 네비·책갈피 뒤를 덮는 동안만(p 0.52~ 그리고 stage 하단이 네비 아래에 있는 동안). 히스테리시스 포함.
    const stageBottom = wrapTop + pinLen + (heroStage ? heroStage.offsetHeight : 0) - currentY;
    const onNow = pinned && (onFill ? (p >= 0.50 && stageBottom > 90) : (p >= 0.52 && stageBottom > 110));
    if (onNow !== onFill) { onFill = onNow; document.documentElement.classList.toggle("is-on-fill", onNow); }
    if (p === heroP) return;
    heroP = p;
    if (pinned) heroWrap.style.setProperty("--hp", p); else heroWrap.style.removeProperty("--hp");
    fx?.hero?.(p);
  }

  function render(dt) {
    const ribbonDone = renderRibbon(dt);
    renderHero();
    sections.forEach(fireSection);
    renderCards();
    renderBookmark();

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
    return ribbonDone;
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
    const ribbonDone = render(dt);
    if (currentY !== targetY || !ribbonDone || Math.abs(velocity) > 1) frame = requestAnimationFrame(tick);
    else lastTime = 0;
  }
  function requestTick() {
    if (!dead && !document.hidden && !frame) frame = requestAnimationFrame(tick);
  }
  function onScroll() { requestTick(); }
  function refresh() { needsMeasure = true; requestTick(); }
  function onMotionChange() {
    reduced = preference.matches;
    currentY = targetY = scrollNow();
    heroP = -1; cardsKey = ''; fx?.layout?.();
    cardsKey = '';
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
  // 폭이 바뀔 때만 다시 측정한다 (높이 변화는 이미지 로드·폰트로도 생기므로 flow는 그대로 관찰)
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(refresh) : null;
  observer?.observe(flow);
  window.addEventListener('scroll', onScroll, { passive: true });
  let lastWidth = innerWidth;
  function onResize() {
    viewportHeight = dbg && dbg.h ? dbg.h : innerHeight;
    if (innerWidth !== lastWidth) { lastWidth = innerWidth; refresh(); } else requestTick();
  }
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('load', refresh);
  window.addEventListener('hashchange', refresh);
  window.addEventListener('pageshow', onPageShow);
  window.addEventListener('pagehide', onPageHide);
  flow.addEventListener('load', refresh, true);
  document.addEventListener('visibilitychange', onVisibility);
  preference.addEventListener('change', onMotionChange);
  document.fonts?.ready.then(() => { if (!dead) refresh(); });

  function destroy() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('load', refresh);
    window.removeEventListener('hashchange', refresh);
    window.removeEventListener('pageshow', onPageShow);
    window.removeEventListener('pagehide', onPageHide);
    flow.removeEventListener('load', refresh, true);
    document.removeEventListener('visibilitychange', onVisibility);
    preference.removeEventListener('change', onMotionChange);
    original.forEach((style, node) => style === null ? node.removeAttribute('style') : node.setAttribute('style', style));
    cards.forEach(card => { card.node.style.transform = ''; card.node.style.opacity = ''; });
    ribbon?.setDrawn(ribbon.total);
    ribbon?.destroy();
  }
  // 초기 딥링크와 복원된 스크롤 위치를 첫 화면부터 그대로 사용한다.
  measure();
  currentY = targetY = prevScroll = scrollNow();
  drawn = reduced || forceFull ? ribbon?.total ?? 0 : (ribbon ? ribbonTarget() : 0);   // 첫 프레임은 점프, 이후부터 lerp
  render(1 / 60);
  booted = true;

  // GSAP가 늦게 도착하면 주입한다: 현재 상태를 애니메이션 없이 다시 적용한다.
  function setFx(next) {
    fx = next;
    cardsKey = ''; bookmarkLast = ''; glowOn = null; layoutKey = ''; heroP = -1;
    stops.forEach(stop => { if (stop.hit) fx?.stop(stop.node, true, false); });
    booted = false;
    measure(); render(1 / 60);
    booted = true;
  }

  return { refresh, destroy, setFx, onSection };
}
