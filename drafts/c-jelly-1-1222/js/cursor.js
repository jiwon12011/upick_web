// UPICK 커스텀 커서: 손그림 스프라이트(화살표·가리키는 손·편 손·쥔 손) + 이름 칩("U" / "PICK").
// 마우스(hover:hover + pointer:fine)일 때만 켠다. 시스템 커서는 첫 마우스 이동에서 html.has-cursor가 붙을 때 숨겨진다
// → JS가 실패하거나 아직 안 움직였으면 시스템 커서가 그대로 남는다. 스타일·크기는 css/cursor.css.
//
// 상태 판정(포인터 아래 요소 기준, pointerover = 스크롤로 밑의 요소가 바뀌어도 브라우저가 다시 쏜다):
//   native : 입력칸 위 → 커스텀 숨김, 시스템 커서(I빔). 벤토 iframe 안은 bridge()가 이벤트를 받아 같은 커서로 그린다
//   point  : 링크·버튼·[role=button]·투표 하트 등 → 가리키는 손 + "PICK"
//   grab   : 영상 캐러셀 → 편 손(누르면 쥔 손) + "PICK"
//   arrow  : 그 밖 → 화살표 + "U"
// 위치는 1:1(보간 없음). 이벤트에서는 값만 모으고 쓰기는 rAF 1회.

const FINE = '(hover: hover) and (pointer: fine)';
const NATIVE = 'input, textarea, select, iframe, [contenteditable]:not([contenteditable="false"])';
const POINT = 'a[href], button:not(:disabled), [role="button"], [role="link"], summary, label[for], [data-vote], video, [data-cursor="point"]';
const GRAB = '.c-reel__carousel, .bento-item, [data-cursor="grab"]';   // .bento-item = 벤토 iframe 안 카드(끌어서 자리 바꿈)
// 같은 출처 iframe(벤토) 안에서도 커스텀 커서: iframe 문서의 포인터 이벤트를 받아 부모 좌표로 옮긴다. 그 문서에도 cursor:none을 심는다
const FRAMES = '.c-bento-frame iframe';
const FRAME_CSS = 'html.has-cursor, html.has-cursor * { cursor: none !important; } html.has-cursor :is(input, textarea, select, [contenteditable]:not([contenteditable="false"])) { cursor: auto !important; }';

// 스프라이트는 같은 3겹: 그라데이션 테(가장 굵게, 뒤) → 흰 테 → 차콜 채움. 어두운 인트로에서는 흰 테가, 밝은 종이에서는 차콜+그라데이션이 읽힌다.
// hx/hy = 핫스팟(화살표 끝·손가락 끝)의 viewBox 좌표 — CSS가 이 점을 포인터 위치에 맞춘다.
const SPRITES = {
  arrow: {
    hx: 5, hy: 3, w: 26, h: 32,
    d: 'M5 3.2C4.9 2.5 5.6 2.1 6.2 2.5L22.4 16.6C23 17.1 22.7 18 21.9 18.1L15.9 18.8L19.2 25.9C19.5 26.6 19.2 27.3 18.5 27.6L16.3 28.6C15.6 28.9 14.9 28.6 14.6 27.9L11.4 20.9L6.9 25.2C6.3 25.8 5.4 25.4 5.4 24.6Z',
  },
  point: {
    hx: 11, hy: 2, w: 28, h: 31,
    d: 'M8.6 4.3C8.6 3 9.6 2 10.9 2S13.2 3 13.2 4.3V12.2C13.6 11.2 14.6 10.7 15.6 10.9C16.8 11.1 17.5 12.1 17.5 13.2C17.9 12.3 18.9 11.9 19.9 12.2C21 12.5 21.6 13.5 21.5 14.6C22 14 22.9 13.8 23.7 14.2C24.7 14.7 25.1 15.7 24.9 16.8L24.3 22.2C23.8 26 21 28.6 17.4 28.6H14.8C12.4 28.6 10.4 27.6 9 25.7L4.6 19.6C3.9 18.6 4.1 17.2 5.1 16.5S7.4 16 8.2 16.9L8.6 17.4Z',
    crease: 'M13.2 12.2V16.4M17.5 13.2V17M21.5 14.6V17.6',
  },
  grab: {
    hx: 15, hy: 15, w: 30, h: 31,
    d: 'M9.6 14V7C9.6 5.8 10.5 4.9 11.7 4.9S13.8 5.8 13.8 7V4.6C13.8 3.4 14.7 2.5 15.9 2.5S18 3.4 18 4.6V5.6C18 4.4 18.9 3.5 20.1 3.5S22.2 4.4 22.2 5.6V8.8C22.2 7.7 23.1 6.8 24.2 6.8S26.2 7.7 26.2 8.8V19.2C26.2 24.6 22.6 28.8 17.6 28.8H15.6C12.6 28.8 10.6 27.6 8.8 25.2L4.4 19C3.7 18 3.9 16.6 4.9 15.9S7.2 15.4 8 16.3L9.6 18Z',
    crease: 'M13.8 7V16.5M18 5.6V16.5M22.2 8.8V17',
  },
  grabbing: {
    hx: 15, hy: 15, w: 30, h: 31,
    d: 'M6.5 14.6C6.5 12.5 8 11 9.9 11H22.6C24.8 11 26.4 12.6 26.4 14.8V19.6C26.4 24.8 22.8 28.6 17.8 28.6H15.4C10.4 28.6 6.5 24.8 6.5 19.8Z',
    crease: 'M10.6 11.2V15M14.6 11.2V15.4M18.6 11.2V15.4M22.6 11.2V15M7 18.6C9.2 17.4 12.2 17.6 14.2 19',
  },
};

// 젤리 재질(12-10 사용자: 통통·글로우, 안쪽 선(광택 줄·손가락 주름) 없음): 굵고 둥근 흰 테(통통함) → 브랜드 그라데이션 채움
// → 왼쪽 위 부드러운 빛 번짐(radial) + 아래쪽 은은한 그늘(linear)로 볼륨. 선은 하나도 없고 면의 명암으로만 부푼 느낌. 바깥 핑크 글로우는 css/cursor.css
const sprite = (name, { hx, hy, w, h, d }) =>
  `<svg class="u-cursor__sprite" data-sprite="${name}" viewBox="0 0 ${w} ${h}" style="--w:${w};--h:${h};--hx:${hx};--hy:${hy}">` +
  `<path d="${d}" fill="#fff" stroke="#fff" stroke-width="4.6" stroke-linejoin="round"/>` +
  `<path d="${d}" fill="url(#u-cursor-grad)"/>` +
  `<path d="${d}" fill="url(#u-cursor-shade)"/>` +
  `<path d="${d}" fill="url(#u-cursor-hl)"/>` +
  `</svg>`;

// 그라데이션 정의는 보이지 않는 별도 svg(0×0)에 둔다. display:none인 svg 안 defs는 Chrome이 참조를 못 그리는 경우가 있어
// 스프라이트 전환도 display가 아니라 opacity로 한다.
const MARKUP =
  `<svg class="u-cursor__defs" width="0" height="0" focusable="false"><defs>` +
  `<linearGradient id="u-cursor-grad" x1="0" y1="0" x2="1" y2="1">` +
  `<stop offset="0" stop-color="#FF9B63"/><stop offset=".36" stop-color="#FF6F8E"/><stop offset=".68" stop-color="#E96AB4"/><stop offset="1" stop-color="#B99BF2"/>` +
  `</linearGradient>` +
  `<radialGradient id="u-cursor-hl" cx=".34" cy=".26" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".55" stop-color="#fff" stop-opacity=".18"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>` +
  `<linearGradient id="u-cursor-shade" x1="0" y1="0" x2="0" y2="1"><stop offset=".5" stop-color="#9E2A78" stop-opacity="0"/><stop offset="1" stop-color="#9E2A78" stop-opacity=".28"/></linearGradient>` +
  `</defs></svg>` +
  Object.entries(SPRITES).map(([n, s]) => sprite(n, s)).join('') +
  `<span class="u-cursor__chip" lang="en">` +
  `<span class="u-cursor__slot" data-label="u"><span>U</span></span>` +
  `<span class="u-cursor__slot" data-label="pick"><span>PICK</span></span></span>`;

export function mountCursor() {
  const mq = matchMedia(FINE);
  const root = document.documentElement;
  let el = null, raf = 0;
  let x = 0, y = 0, moved = false, visible = false, pressed = false, state = 'arrow';
  const shown = {};   // 마지막으로 DOM에 쓴 값(바뀔 때만 쓴다)

  const set = (key, value) => {
    if (shown[key] === value) return;
    shown[key] = value;
    if (key === 'xy') el.style.transform = value;
    else el.dataset[key] = value;
  };
  const render = () => {
    raf = 0;
    if (!el) return;
    set('xy', `translate3d(${x}px, ${y}px, 0)`);
    set('state', state === 'grab' && pressed ? 'grabbing' : state);
    set('pressed', pressed ? '1' : '0');
    set('hidden', visible && moved && state !== 'native' ? '0' : '1');
  };
  const schedule = () => { if (!raf) raf = requestAnimationFrame(render); };

  const classify = (target) => {
    if (!target || target.nodeType !== 1) return 'arrow';   // instanceof Element는 iframe(다른 realm) 요소에서 거짓이라 nodeType으로
    if (target.closest(NATIVE)) return 'native';
    if (target.closest(POINT)) return 'point';
    if (target.closest(GRAB)) return 'grab';
    return 'arrow';
  };

  // 터치·펜 입력이 섞인 기기(터치 노트북)에서는 그 입력 동안 숨긴다
  const isMouse = (e) => e.pointerType === 'mouse';
  const onMove = (e) => {
    if (!isMouse(e)) { visible = false; schedule(); return; }
    x = e.clientX; y = e.clientY; visible = true;
    if (!moved) { moved = true; state = classify(e.target); root.classList.add('has-cursor'); }
    schedule();
  };
  const onOver = (e) => { if (isMouse(e)) { state = classify(e.target); schedule(); } };
  // relatedTarget 없음 = 창 밖 또는 iframe(다른 문서) 안으로 들어감 → 숨김. 돌아오면 pointermove가 다시 보인다
  const onOut = (e) => { if (!e.relatedTarget) { visible = false; pressed = false; schedule(); } };
  const onDown = (e) => { if (isMouse(e) && e.button === 0) { pressed = true; schedule(); } };
  const onUp = () => { if (pressed) { pressed = false; schedule(); } };
  const onBlur = () => { visible = false; pressed = false; schedule(); };

  const events = [
    [window, 'pointermove', onMove], [document, 'pointerover', onOver], [document, 'pointerout', onOut],
    [window, 'pointerdown', onDown], [window, 'pointerup', onUp], [window, 'pointercancel', onUp], [window, 'blur', onBlur],
  ];

  // ---- 같은 출처 iframe(벤토): 안쪽 이벤트를 부모 좌표로 받아 같은 커서를 움직인다 ----
  // iframe 박스 위치는 이벤트마다 읽는다(iframe 안 이동 중에만 → 부모 스크롤·리사이즈에도 맞음, 비용은 rect 1회)
  const bridged = new Map();   // iframe -> 해제 함수
  const bridge = (frame) => {
    const doc = frame.contentDocument;
    if (!doc?.documentElement || bridged.get(frame)?.doc === doc) return;
    bridged.get(frame)?.undo();
    const style = doc.createElement('style');
    style.textContent = FRAME_CSS;
    doc.head?.append(style);
    if (moved) doc.documentElement.classList.add('has-cursor');
    const fMove = (e) => {
      if (!isMouse(e)) { visible = false; schedule(); return; }
      const r = frame.getBoundingClientRect();
      x = r.left + frame.clientLeft + e.clientX; y = r.top + frame.clientTop + e.clientY; visible = true;
      if (!moved) { moved = true; root.classList.add('has-cursor'); }
      doc.documentElement.classList.add('has-cursor');
      state = classify(e.target);   // 안쪽 입력칸이면 native(시스템 커서), 링크는 PICK, 카드는 grab
      schedule();
    };
    const fOver = (e) => { if (isMouse(e)) { state = classify(e.target); schedule(); } };
    const fOut = (e) => { if (!e.relatedTarget) { visible = false; pressed = false; schedule(); } };
    const list = [['pointermove', fMove], ['pointerover', fOver], ['pointerout', fOut], ['pointerdown', onDown], ['pointerup', onUp], ['pointercancel', onUp]];
    list.forEach(([type, fn]) => doc.addEventListener(type, fn, { passive: true }));
    bridged.set(frame, { doc, undo: () => { list.forEach(([type, fn]) => doc.removeEventListener(type, fn)); style.remove(); doc.documentElement?.classList.remove('has-cursor'); } });
  };
  const onFrameLoad = (e) => bridge(e.currentTarget);
  const frames = () => document.querySelectorAll(FRAMES);
  const on = () => {
    if (el) return;
    el = document.createElement('div');
    el.className = 'u-cursor';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = MARKUP;
    el.dataset.hidden = '1';
    el.dataset.state = 'arrow';
    document.body.append(el);
    // 칩 문구 폭을 em으로 한 번 잰다(css 폭 전환의 끝값). 웹폰트 교체 뒤 값이 맞게 fonts.ready 이후. 실패해도 css 근사값이 남는다
    document.fonts?.ready.then(() => el?.querySelectorAll('.u-cursor__slot').forEach((slot) => {
      const label = slot.firstElementChild, fs = parseFloat(getComputedStyle(slot).fontSize);
      if (fs) slot.style.setProperty('--lw', `${(label.offsetWidth / fs).toFixed(3)}em`);
    }));
    events.forEach(([t, type, fn]) => t.addEventListener(type, fn, { passive: true }));
    // iframe은 지연 로드(js/bento-frame.js)라 load마다 다시 잇는다. 이미 로드됐으면 바로
    frames().forEach((f) => { f.addEventListener('load', onFrameLoad); if (f.getAttribute('src') && f.contentDocument?.readyState === 'complete') bridge(f); });
  };
  const off = () => {
    if (!el) return;
    events.forEach(([t, type, fn]) => t.removeEventListener(type, fn));
    frames().forEach((f) => f.removeEventListener('load', onFrameLoad));
    bridged.forEach((b) => b.undo()); bridged.clear();
    cancelAnimationFrame(raf); raf = 0;
    el.remove(); el = null;
    root.classList.remove('has-cursor');
    moved = visible = pressed = false; state = 'arrow';
    for (const k in shown) delete shown[k];
  };

  const sync = () => (mq.matches ? on() : off());
  mq.addEventListener('change', sync);
  sync();
  return { off };
}
