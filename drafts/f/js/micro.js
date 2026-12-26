// 마이크로 모션 공통 유틸 (css/micro.css) — 모든 페이지 <head>에서 module로 1회 로드.
//   1) 글자 롤링 호버: 메뉴·CTA·스토어 버튼 글자가 위로 굴러 나가고 같은 글자가 아래에서 올라온다.
//      원문 텍스트 노드는 흐름 안에 그대로 둔다 → 레이아웃 폭·높이 0px 변화, 스크린리더는 원문을 그대로 읽는다.
//      굴리는 순간에만 글자별 위치를 Range로 실측해 aria-hidden 오버레이를 그 자리에 깐다(커닝·자간까지 일치).
//   2) 투표 클릭 펄스: 누른 지점에서 링 + 하트 입자 + 젤리 눌림 (pulseAt). (푸터 이메일 Copy 버튼은 사용자 요청으로 제거)
//   공개 API: rollText(el, nextText, opts) · bindRoll(trigger, textEl?) · pulseAt(el, x?, y?, opts) · microOn()
// 끄기: ?micro=0 → head 인라인 스크립트가 html[data-micro="off"] (저장 안 함). 끄면 마크업을 하나도 만들지 않는다.
// reduced-motion · forced-colors: 롤링·눌림 없음, 텍스트만 바뀐다.

const root = document.documentElement;
const rmq = matchMedia('(prefers-reduced-motion: reduce)');
const fmq = matchMedia('(forced-colors: active)');
const hoverMq = matchMedia('(hover: hover) and (pointer: fine)');

/** 마이크로 모션 전체 스위치(?micro=0이면 false) */
export const microOn = () => root.dataset.micro !== 'off';
/** 움직임을 써도 되는가(스위치 + reduced-motion + 고대비) */
const canMove = () => microOn() && !rmq.matches && !fmq.matches;

// 글자 단위(한글 음절·이모지 조합 안전). 미지원 브라우저는 코드포인트 단위
const seg = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'grapheme' }) : null;
const graphemes = (s) => (seg ? Array.from(seg.segment(s), (x) => x.segment) : Array.from(s));

// 길이에 맞춘 스태거: 글자당 dur, 전체가 maxTotal을 넘지 않게 스태거를 줄인다(20~32ms 기본, 긴 라벨은 더 촘촘히)
function timing(n, { dur = 280, maxTotal = 440, stagger = 28 } = {}) {
  const s = n > 1 ? Math.max(10, Math.min(stagger, (maxTotal - dur) / (n - 1))) : 0;
  return { dur, s, total: dur + s * Math.max(0, n - 1) };
}

/* ───────────────────────── 1) 호버 롤링 ───────────────────────── */

// 자동 적용 대상: [텍스트를 가진 요소, 발동 요소(closest)]. 마크업이 8개 페이지에 복제돼 있어 data-roll을 붙이는 것보다
// 여기 한 곳에서 관리하는 게 유지보수가 쉽다. 새 대상은 이 목록에 한 줄 또는 마크업에 data-roll(요소 자신이 트리거).
const TARGETS = [
  ['.c-nav__list > li:not(.c-lang) > a:not([aria-current="page"][href="#top"])', 'a'],  // 상단 메뉴(index 홈 워드마크는 그라데이션 글자라 제외)
  ['.c-nav__links a > span', 'a'],          // 모바일 시트 메뉴
  ['.c-store__label', 'a'],                 // 고정 상단 스토어 버튼
  ['.c-nav__store > span', 'a'],            // 모바일 시트 스토어 버튼
  ['.c-get__btn > span', 'a'],              // 다운로드 섹션 스토어 CTA
  ['.m-cta__label', 'a'],                   // 모바일 하단 다운로드 CTA
  ['a.ab-chip', 'a'],                       // 서브페이지 칩 CTA(진행 중인 투표 → · 바로가기 · 스토어 칩). 화살표 span은 그대로
  ['.upf2-menu a, .upf2-policy a', 'a'],    // 푸터 메뉴
  ['[data-roll]', null],
];

// 주입 요소는 span 대신 정의 안 한 커스텀 태그 <m-r>(기본 inline): 기존 CSS의 '.x span' 같은 하위 선택자에 걸리지 않는다
const el_ = () => document.createElement('m-r');

const rolls = new WeakMap();   // trigger → { wrap, text, cells, busy }

// textEl의 (공백 아닌) 직계 텍스트 노드를 .mr 래퍼로 감싸고 빈 오버레이를 단다. 아이콘(svg 등 요소)은 그대로.
function prepare(textEl) {
  const node = [...textEl.childNodes].find((n) => n.nodeType === 3 && n.data.trim());
  if (!node || node.parentElement.classList.contains('mr')) return null;
  const wrap = el_();
  wrap.className = 'mr';
  node.replaceWith(wrap);
  wrap.append(node);
  const fx = el_();
  fx.className = 'mr-fx';
  fx.setAttribute('aria-hidden', 'true');
  wrap.append(fx);
  return { wrap, node, fx, busy: false, timer: 0 };
}

/** 발동 요소(trigger)에 롤링을 붙인다. textEl 생략 = trigger 자신의 텍스트 */
export function bindRoll(trigger, textEl = trigger) {
  if (!microOn() || !trigger || rolls.has(trigger)) return;
  const st = prepare(textEl);
  if (st) rolls.set(trigger, st);
}

// 굴리는 순간에만 실측: Range로 글자별 상자 → 오버레이 셀 배치. 조상 transform(눌림 scale 등)은 offsetWidth 비로 상쇄.
function layout(st) {
  const { wrap, node, fx } = st;
  const rects = wrap.getClientRects();
  if (rects.length !== 1) return 0;                 // 숨김(display:none) 또는 줄바꿈된 텍스트 → 굴리지 않음
  const box = rects[0];
  const k = wrap.offsetWidth ? box.width / wrap.offsetWidth : 1;
  if (!box.width || !k) return 0;
  const host = wrap.parentElement;
  if (host.scrollWidth > host.clientWidth + 1 && getComputedStyle(host).textOverflow === 'ellipsis') return 0;   // 말줄임 중이면 생략
  const range = document.createRange();
  const frag = document.createDocumentFragment();
  let off = 0, i = 0;
  for (const g of graphemes(node.data)) {
    const start = off;
    off += g.length;
    if (!g.trim()) continue;
    range.setStart(node, start);
    range.setEnd(node, off);
    const r = range.getBoundingClientRect();
    const cell = el_();
    cell.className = 'mr-cell';
    const h = r.height / k;
    cell.style.cssText = `left:${(r.left - box.left) / k}px;top:${(r.top - box.top) / k}px;width:${r.width / k + 1}px;height:${h}px;line-height:${h}px`;
    const inner = el_();
    inner.className = 'mr-in';
    inner.dataset.c = g;
    inner.textContent = g;
    inner.style.setProperty('--i', i++);
    cell.append(inner);
    frag.append(cell);
  }
  fx.replaceChildren(frag);
  return i;
}

function roll(st) {
  if (st.busy || !canMove()) return;
  const n = layout(st);
  if (!n) return;
  const t = timing(n);
  st.busy = true;
  st.wrap.style.setProperty('--mr-d', t.dur + 'ms');
  st.wrap.style.setProperty('--mr-s', t.s + 'ms');
  st.wrap.classList.add('is-roll');
  // 끝나면 같은 프레임에 원문으로 교대(마지막 글자와 원문이 같은 자리 → 깜빡임 없음). 떠나도 역재생하지 않고 끝까지 간다.
  st.timer = setTimeout(() => {
    st.wrap.classList.remove('is-roll');
    st.fx.replaceChildren();
    st.busy = false;
  }, t.total + 30);
}

const triggerOf = (el) => {
  for (let n = el instanceof Element ? el : null; n && n !== document.body; n = n.parentElement) {
    if (rolls.has(n)) return n;
  }
  return null;
};

// 위임 리스너 3개: 마우스 진입(정밀 포인터만) · 키보드 포커스(:focus-visible) · 터치/펜 탭 1회.
// :hover CSS를 쓰지 않으므로 터치 뒤 hover가 남지 않는다.
function listen() {
  document.addEventListener('pointerover', (e) => {
    if (e.pointerType !== 'mouse' || !hoverMq.matches) return;
    const tr = triggerOf(e.target);
    if (tr && !(e.relatedTarget instanceof Node && tr.contains(e.relatedTarget))) roll(rolls.get(tr));
  }, { passive: true });
  document.addEventListener('focusin', (e) => {
    const tr = triggerOf(e.target);
    if (tr && tr === e.target && tr.matches(':focus-visible')) roll(rolls.get(tr));
  });
  document.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    const tr = triggerOf(e.target);
    if (tr) roll(rolls.get(tr));
  }, { passive: true });
}

function autoBind(scope = document) {
  for (const [sel, trig] of TARGETS) {
    scope.querySelectorAll(sel).forEach((el) => {
      const tr = trig ? el.closest(trig) : el;
      if (tr) bindRoll(tr, el);
    });
  }
}

/* ───────────────────────── rollText (공개) ───────────────────────── */

const texts = new WeakMap();   // el → { sr, vis, text, timer, resolve }
const NUMERIC = /^[\s\d.,:+\-−%]+$/;

function ensureText(el) {
  let st = texts.get(el);
  // 다른 코드가 textContent로 덮어써 구조가 사라졌으면 다시 만든다
  if (st && st.vis.parentNode === el && st.sr.parentNode === el) return st;
  if (st) { clearTimeout(st.timer); st.wAnim?.cancel(); st.resolve?.(); }
  const text = el.textContent;
  const sr = el_();
  sr.className = 'mr-sr';
  sr.textContent = text;
  const vis = el_();
  vis.setAttribute('aria-hidden', 'true');
  vis.textContent = text;
  el.classList.add('mr-text');
  el.replaceChildren(sr, vis);
  st = { sr, vis, text, timer: 0, resolve: null };
  texts.set(el, st);
  return st;
}

function settle(st) {
  clearTimeout(st.timer);
  st.vis.textContent = st.text;
  st.vis.classList.remove('is-rolling');
  st.wAnim?.cancel(); st.wAnim = null;
  st.vis.parentElement?.classList.remove('is-down');
  const r = st.resolve;
  st.resolve = null;
  r?.();
}

/**
 * el의 글자를 nextText로 "촤르르" 굴려 바꾼다. 숫자·문구 모두, 길이가 달라도 된다.
 * - 접근성: 원문은 시각적으로 숨긴 span(.mr-sr)에, 굴러가는 글자는 aria-hidden span에. 낭독 여부는 호출 측이 el(또는 조상)에
 *   aria-live를 달아 정한다(이 함수는 aria-live를 건드리지 않는다).
 * - el에 tabular-nums가 적용된다(.mr-text). 진행 중 다시 부르면 이전 롤링을 즉시 끝내고 새로 굴린다.
 * - ?micro=0 · reduced-motion · 고대비: 애니메이션 없이 텍스트만 바꾼다.
 * @param {HTMLElement} el
 * @param {string|number} nextText
 * @param {{ dir?: 'up'|'down', align?: 'auto'|'start'|'end', changedOnly?: boolean,
 *           duration?: number, stagger?: number, maxTotal?: number, from?: string }} [opts]
 *   dir: 'up'(기본, 위로 굴러 나감) | 'down'(감소 표현 등)
 *   align: 'auto'(숫자면 오른쪽 정렬 = 자리값끼리, 그 외 왼쪽) | 'start' | 'end'
 *   changedOnly: 바뀐 칸만 굴린다(기본: 숫자 true, 문구 false)
 *   duration(글자당 ms, 기본 300) · stagger(기본 28) · maxTotal(전체 상한, 기본 460)
 *   from: 출발 글자를 지정(기본 = 지금 보이는 글자). "" 이면 빈 칸에서 굴러 들어온다
 * @returns {Promise<void>} 롤링이 끝나면(또는 즉시 바뀌면) resolve
 */
export function rollText(el, nextText, opts = {}) {
  if (!el) return Promise.resolve();
  const next = String(nextText);
  const st = ensureText(el);
  if (st.resolve) settle(st);              // 진행 중이면 즉시 마무리
  const prev = opts.from ?? st.text;      // from: 이 글자에서 출발(예: "" = 빈 칸에서 굴러 들어오기)
  st.text = next;
  st.sr.textContent = next;                // aria-live가 있으면 여기서 1회 낭독
  // 탭이 안 보이거나 요소가 화면 밖이면 굴리지 않고 텍스트만(보이지 않는 롤링에 프레임을 쓰지 않는다)
  const vr = el.getBoundingClientRect();
  const unseen = document.hidden || vr.bottom < 0 || vr.top > innerHeight || (!vr.width && !vr.height);
  if (prev === next || !canMove() || !el.isConnected || unseen) {
    st.vis.textContent = next;
    return Promise.resolve();
  }
  const a = graphemes(prev), b = graphemes(next);
  const numeric = NUMERIC.test(prev) && NUMERIC.test(next);
  const alignEnd = opts.align === 'end' || (opts.align !== 'start' && numeric);
  const changedOnly = opts.changedOnly ?? numeric;
  const len = Math.max(a.length, b.length);
  const pad = (arr) => (alignEnd ? [...Array(len - arr.length).fill(''), ...arr] : [...arr, ...Array(len - arr.length).fill('')]);
  const A = pad(a), B = pad(b);

  // 옛 줄·새 줄을 따로 만든다(같은 칸에 겹치면 셀 폭이 max(옛, 새)가 돼 시작 프레임 자간이 벌어진다).
  // 롤링 중에만 vis가 inline-grid 한 칸에 두 줄을 겹친다 → 옛 글자는 원래 자리에서 나가고, 새 글자는 최종 자리로 들어온다.
  const line = (cls) => { const l = el_(); l.className = `mr-line ${cls}${alignEnd ? ' is-end' : ''}`; return l; };
  const oldLine = line('mr-line--old'), newLine = line('mr-line--new');
  oldLine.setAttribute('aria-hidden', 'true');
  let i = 0;
  const cell = (ch, cls, go, idx) => {
    const c = el_(); c.className = 'mr-rc' + (go ? ' is-go' : '');
    if (go) c.style.setProperty('--i', idx);
    const g = el_(); g.className = cls; g.textContent = ch;
    c.append(g);
    return c;
  };
  for (let k = 0; k < len; k++) {
    const go = !(changedOnly && A[k] === B[k]);
    const idx = go ? i++ : 0;
    if (A[k]) oldLine.append(cell(A[k], 'mr-o', go, idx));
    if (B[k]) newLine.append(cell(B[k], 'mr-n', go, idx));
  }
  if (!i) { st.vis.textContent = next; return Promise.resolve(); }
  const t = timing(i, { dur: opts.duration ?? 300, stagger: opts.stagger ?? 28, maxTotal: opts.maxTotal ?? 460 });
  el.style.setProperty('--mr-d', t.dur + 'ms');
  el.style.setProperty('--mr-s', t.s + 'ms');
  el.classList.toggle('is-down', opts.dir === 'down');
  const w0 = st.vis.offsetWidth;            // 지금 보이는 폭(평문) — transform 영향 없는 레이아웃 폭
  st.vis.classList.add('is-rolling');
  st.vis.replaceChildren(newLine, oldLine);
  const w1 = newLine.offsetWidth;
  // 폭은 옛 폭 → 새 폭으로 이어 준다: 시작 프레임 = 정지 상태, 끝 = 최종 상태(뒤따르는 글자가 튀지 않고 미끄러진다)
  if (Math.abs(w1 - w0) > .5 && st.vis.animate) {
    st.wAnim = st.vis.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], { duration: t.total, easing: 'cubic-bezier(.65, 0, .25, 1)' });
  }
  return new Promise((resolve) => {
    st.resolve = resolve;
    st.timer = setTimeout(() => settle(st), t.total + 20);
  });
}

/* ───────────────────────── 2) 투표 클릭 펄스 ───────────────────────── */

// 위임 click 대상: [선택자, pulseAt 옵션]. 동적으로 그려지는 버튼(투표 상세 팝업)도 그대로 잡힌다.
const PULSE_TARGETS = [
  ['.vote-app-link', {}],                              // 투표 상세 "앱에서 투표하기"(링 + 하트 입자 + 젤리 눌림)
  ['[data-ps] [data-vote]', { particles: 0, press: false, ringScale: 2.2 }],   // 메인 폰 데모 하트: 자체 스파크·눌림이 있어 링만 더한다
  ['[data-pulse]', {}],
  // "한 표" 누름 반응(css/press.css): 1차 CTA = 누른 지점 링 1겹만(눌림 .97은 CSS :active, 하트 입자는 투표 버튼 전용)
  ['.c-store__btn, .c-nav__store, .c-get__btn, .m-cta__btn, .c-step__link, a.ab-chip', { particles: 0, press: false, ringScale: 2.2 }],
];
const MAX_PARTICLES = 5, MAX_RINGS = 3;
const liveParticles = [], liveRings = [];   // 오래된 것부터 정리 → 연타해도 상한 유지, 끝나면 DOM에서 제거
const PCOLORS = ['#FF6F8E', '#B99BF2', '#FF9B63', '#E96AB4'];

// 상한 초과분은 즉시(동기) 제거 — cancel 이벤트는 비동기라 그걸 기다리면 연타 때 잠깐 상한을 넘는다
function track(list, el, anim, max) {
  const item = { el, anim };
  anim.onfinish = () => { el.remove(); const i = list.indexOf(item); if (i >= 0) list.splice(i, 1); };
  list.push(item);
  while (list.length > max) { const old = list.shift(); old.anim.onfinish = null; old.anim.cancel(); old.el.remove(); }
}

/**
 * el 위의 한 점(clientX/Y, 생략 = 중심)에서 링 1개가 퍼지고 작은 하트 입자가 톡 튄다 + 젤리 눌림.
 * transform·opacity만, 상시 will-change 없음. 입자 DOM은 전체 5개 이하(연타 시 오래된 것부터 정리).
 * ?micro=0 · reduced-motion · 고대비에서는 아무것도 하지 않는다.
 * @param {HTMLElement} el
 * @param {number} [x] clientX
 * @param {number} [y] clientY
 * @param {{ particles?: number, ring?: boolean, press?: boolean, ringScale?: number }} [opts]
 *   particles: 입자 수(기본 4, 최대 5) · ring: 링(기본 true) · press: 젤리 눌림(기본 true) · ringScale: 링 지름 = 요소 짧은 변 × 값(기본 2.6)
 */
export function pulseAt(el, x, y, { particles = 4, ring = true, press = true, ringScale = 2.6 } = {}) {
  if (!el || !el.isConnected || !canMove() || !el.animate) return;
  const box = el.getBoundingClientRect();
  if (!box.width) return;
  const k = el.offsetWidth ? box.width / el.offsetWidth : 1;   // 조상·자신의 scale 상쇄
  const inside = x != null && y != null && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  const lx = ((inside ? x : box.left + box.width / 2) - box.left) / k;
  const ly = ((inside ? y : box.top + box.height / 2) - box.top) / k;

  let layer = el.querySelector(':scope > .mp-layer');
  if (!layer) {
    if (getComputedStyle(el).position === 'static') el.classList.add('mp-host');
    el.classList.add('mp-iso');
    layer = el_();
    layer.className = 'mp-layer';
    layer.setAttribute('aria-hidden', 'true');
    el.prepend(layer);
  }

  if (ring) {
    const d = Math.min(el.offsetWidth, el.offsetHeight) * ringScale;   // 짧은 변 기준 → 긴 CTA에서도 링이 과하지 않게
    const r = el_();
    r.className = 'mp-ring';
    r.style.cssText = `left:${lx - d / 2}px;top:${ly - d / 2}px;width:${d}px;height:${d}px`;
    layer.append(r);
    track(liveRings, r, r.animate([
      { transform: 'scale(0)', opacity: 1 },
      { transform: 'scale(1)', opacity: 0 },
    ], { duration: 500, easing: 'cubic-bezier(.2, .7, .3, 1)' }), MAX_RINGS);
  }

  const n = Math.min(MAX_PARTICLES, particles);
  for (let i = 0; i < n; i++) {
    const p = el_();
    p.className = 'mp-dot';
    const s = 11 + Math.random() * 5;
    p.style.cssText = `left:${lx - s / 2}px;top:${ly - s / 2}px;width:${s}px;height:${s}px;color:${PCOLORS[i % PCOLORS.length]}`;
    layer.append(p);
    // 위쪽 부채꼴(-90° ± 70°)에 고르게 나눈 뒤 흔든다 → 랜덤이지만 한쪽으로 몰리지 않게
    const a = (-90 + (n > 1 ? -70 + (140 * i) / (n - 1) : 0) + (Math.random() * 24 - 12)) * Math.PI / 180;
    const dist = 30 + Math.random() * 24;
    const dx = Math.cos(a) * dist, dy = Math.sin(a) * dist;
    const rot = Math.random() * 80 - 40;
    track(liveParticles, p, p.animate([
      { transform: 'translate(0, 0) rotate(0deg)', opacity: 0 },
      { transform: `translate(${dx * .35}px, ${dy * .35}px) rotate(${rot * .4}deg)`, opacity: 1, offset: .12 },
      { transform: `translate(${dx}px, ${dy}px) rotate(${rot}deg)`, opacity: 1, offset: .62 },
      { transform: `translate(${dx * 1.1}px, ${dy * 1.1 + 10}px) rotate(${rot * 1.3}deg)`, opacity: 0 },
    ], { duration: 520 + Math.random() * 160, easing: 'cubic-bezier(.2, .8, .3, 1)' }), MAX_PARTICLES);
  }

  // 젤리 눌림. 개별 scale 속성 → 요소의 기존 transform(호버 translateY 등)과 섞이지 않는다
  if (press) el.animate([
    { scale: '1 1' }, { scale: '1.04 .9', offset: .25 }, { scale: '.98 1.05', offset: .6 }, { scale: '1 1' },
  ], { duration: 520, easing: 'cubic-bezier(.3, .7, .4, 1)' });
}

function listenPulse() {
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    for (const [sel, opts] of PULSE_TARGETS) {
      const el = e.target.closest(sel);
      if (!el || el.disabled) continue;
      // 키보드 click(detail 0, 좌표 0) → 버튼 중심
      const kb = e.detail === 0;
      pulseAt(el, kb ? null : e.clientX, kb ? null : e.clientY, opts);
      return;
    }
  });
}

/* ───────────────────────── 시작 ───────────────────────── */

function init() {
  if (!microOn()) return;
  import('./pill-flip.js').then((m) => m.mountPillFlip()).catch(() => {});   // A-M5 활성 알약 이동(탭·필터·페이지 번호가 있는 페이지에서만 할 일이 있다)
  autoBind();
  listen();
  listenPulse();
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
else init();
