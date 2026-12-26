// 플로 꾸밈(왕관 뱃지·정거장 사이 소품). 진행원은 scroll.js 하나 — 이 모듈은 자체 scroll 리스너·rAF가 없다.
// scroll.setDecor(update)로 기존 틱에 걸리고, 측정은 scroll.onMeasure에서만 한다(프레임 안 레이아웃 읽기 금지).
//  · 왕관(살구): 1위 폰 중심이 화면 CROWN_AT 높이를 지나면 젤리 착지(1회, CSS), 충분히 되돌아가면 사라진다.
//  · 소품(반짝이 2개): 미세 패럴랙스 + 리본 선두가 닿으면 등장, CSS로 1회 반짝 후 정지.
//  (잼 한 쌍 자리는 비어 있음 — SVG로 다시 넣을 예정)
// transform/opacity/background-position만 쓴다. reduced-motion: 같은 배치로 정지.
const CROWN_AT = 0.6;    // 1위 폰 중심이 화면 이 높이(비율) 위로 올라오면 왕관 착지(일찍). 화면 안에서만 켜지므로 nav 뒤(상단)에서 뜨지 않는다
const CROWN_OFF = 0.3;   // 히스테리시스: 켜진 뒤 폰이 켜짐 지점보다 0.3vh 이상 아래로 물러나야 사라진다(살짝 올려 다시 볼 때 꺼지지 않게)

export function mountDecor({ scroll, ribbon } = {}) {
  const layer = document.querySelector('[data-decor]');
  if (!layer || !scroll?.setDecor) return null;
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const crown = layer.querySelector('[data-crown]');
  // data-prop = 패럴랙스 속도
  const props = [...layer.querySelectorAll('[data-prop]')].map(node => ({
    node, speed: parseFloat(node.dataset.prop) || 0, y: 0, ty: 0, shown: false, last: '',
  }));
  const win = document.querySelector('.c-phone--win');
  const winScreen = win?.querySelector('.ps--win');

  let top = 0, height = 0, winY = Infinity, crownOn = null, celebrate = 0, lastY = NaN, lastDrawn = NaN, booted = false;

  function measure() {
    const rect = layer.getBoundingClientRect();
    top = rect.top + scrollY; height = rect.height;
    if (win) { const w = win.getBoundingClientRect(); winY = w.top + scrollY + w.height / 2; }
    props.forEach(p => {
      const b = p.node.getBoundingClientRect();
      p.y = b.top + scrollY + b.height / 2 - p.ty;   // 현재 패럴랙스 오프셋을 빼 원위치로
    });
    measureFollow();
    lastY = NaN;
  }

  // 왕관 자세 따라가기: 왕관은 폰 3D 밖 꾸밈 층이라, 폰 화면의 한 점(--crown-ax/ay, 폰 상자 비율)을 폰과 같은 회전·원근으로 투영해
  // 바깥 .c-crown에 translate, 안쪽 .c-crown__pose에 rotate·scale(폰 기울기 + --crown-tilt)을 쓴다 → 스크롤 자세가 바뀌어도 폰 위 같은 자리에 붙어 있다.
  // 레이아웃은 measure에서만 읽고(아래 geo), 프레임마다는 .phone 인라인 자세 변수(--prx…, scroll.js가 같은 render에서 먼저 씀)만 읽어 계산한다.
  const winPhone = win?.querySelector('.phone'), winWrap = win?.querySelector('.phone-wrap');
  const crownPose = crown?.querySelector('.c-crown__pose');
  let geo = null, lastFollow = '';
  const deg = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
  function measureFollow() {
    geo = null;
    if (!crown || !crownPose || !winPhone || !winWrap) return;
    const lr = layer.getBoundingClientRect(), br = win.getBoundingClientRect();
    const ws = getComputedStyle(winWrap), ps = getComputedStyle(winPhone), bs = getComputedStyle(win), cs = getComputedStyle(crown);
    const [ox, oy] = ws.perspectiveOrigin.split(' ').map(parseFloat);
    geo = {
      bx: br.left - lr.left + winWrap.offsetLeft, by: br.top - lr.top + winWrap.offsetTop,   // 원근 상자 왼쪽 위(꾸밈 층 좌표)
      px: winPhone.offsetLeft, py: winPhone.offsetTop, w: parseFloat(ps.width), h: parseFloat(ps.height),
      ox, oy, d: parseFloat(ws.perspective) || 0,
      base: [deg(bs.getPropertyValue('--rx'), 0), deg(bs.getPropertyValue('--ry'), 0), deg(bs.getPropertyValue('--rz'), 0)],
      ax: deg(cs.getPropertyValue('--crown-ax'), .5), ay: deg(cs.getPropertyValue('--crown-ay'), .1), tilt: deg(cs.getPropertyValue('--crown-tilt'), 0),
      cx: crown.offsetLeft + crown.offsetWidth / 2, cy: crown.offsetTop + crown.offsetHeight / 2,   // CSS 제자리 중심(transform 무관)
    };
    geo.k0 = project(geo.base).k;   // 정지 자세 크기 = 1
    lastFollow = '';
  }
  function project([rx, ry, rz]) {
    const g = geo;
    let m = new DOMMatrix().translate(g.ox, g.oy);
    if (g.d) m = m.multiply(new DOMMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -1 / g.d, 0, 0, 0, 1]));
    m = m.translate(g.px + g.w / 2 - g.ox, g.py + g.h / 2 - g.oy)
      .rotateAxisAngle(1, 0, 0, rx).rotateAxisAngle(0, 1, 0, ry).rotateAxisAngle(0, 0, 1, rz);
    const at = (x, y) => { const q = m.transformPoint(new DOMPoint(x, y, 0, 1)); return [q.x / q.w, q.y / q.w]; };
    const lx = (g.ax - .5) * g.w, ly = (g.ay - .5) * g.h, e = g.w * .1;
    const [x, y] = at(lx, ly), [x1, y1] = at(lx + e, ly), [x2, y2] = at(lx, ly + e);
    return { x: g.bx + x, y: g.by + y, r: Math.atan2(y1 - y, x1 - x) * 180 / Math.PI, k: (Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x, y2 - y)) / (2 * e) };
  }
  function follow() {
    if (!geo) return;
    const st = winPhone.style;
    const p = project([deg(st.getPropertyValue('--prx'), geo.base[0]), deg(st.getPropertyValue('--pry'), geo.base[1]), deg(st.getPropertyValue('--prz'), geo.base[2])]);
    const v = `${(p.x - geo.cx).toFixed(1)}px ${(p.y - geo.cy).toFixed(1)}px|${(p.r + geo.tilt).toFixed(2)}deg|${(p.k / geo.k0).toFixed(3)}`;
    if (v === lastFollow) return;
    lastFollow = v;
    const [t, r, k] = v.split('|');
    crown.style.translate = t; crownPose.style.rotate = r; crownPose.style.scale = k;
  }

  function setCrown(on, animate) {
    if (on === crownOn || !crown) return;
    crownOn = on;
    crown.classList.toggle('is-on', on);
    crown.classList.toggle('is-out', !on && animate);
    crown.classList.toggle('is-still', on && !animate);
    // 착지 순간 1위 사진 팝(phone-screen.css의 기존 축하 연출 재사용)
    if (on && animate && winScreen && !winScreen.classList.contains('is-celebrating')) {
      winScreen.classList.add('is-celebrating');
      clearTimeout(celebrate);
      celebrate = setTimeout(() => winScreen.classList.remove('is-celebrating'), 780);
    }
  }

  let nudgePull = null;   // 왕관 끌림 재확인(아래 마우스 따라오기에서 채움). 별도 scroll 리스너 대신 update 경로에서 부른다
  function update(drawn, y, vh) {
    if (y !== lastY) nudgePull?.();   // 스크롤로 왕관이 커서에서 멀어지면 놓기
    if (y + vh * 2 < top || y - vh > top + height) return;   // 플로 밖이면 쓰지 않는다
    if (y === lastY && drawn === lastDrawn) return;   // 선두(drawn)가 아직 정착 중이면 y가 같아도 계속 갱신
    lastY = y; lastDrawn = drawn;
    const reduced = reducedQuery.matches;
    const tipP = ribbon?.tipPoint?.(drawn), tip = tipP ? tipP.y : null;
    // 폰 중심이 화면 CROWN_AT 높이 위로 오면 착지, 켜진 뒤엔 CROWN_OFF만큼 더 물러나야 사라진다(히스테리시스 -> 축하 팝 반복 방지도 겸함)
    const phoneAt = (winY - y) / vh;
    // 왕관은 1위 폰과 늘 함께 보인다(착지·사라짐 연출 끔). 위 CROWN_AT/CROWN_OFF 판정은 지금 쓰지 않는다
    void phoneAt; setCrown(true, false);
    follow();
    const center = y + vh / 2;
    for (const p of props) {
      // 소품: 리본 선두가 닿으면(0.04vh 앞) 등장, 되감으면 같은 자리에서 퇴장. 리본 없음: 스크롤 기준 1회
      if (tip !== null) {
        const on = reduced || tip >= p.y - vh * 0.04;
        if (on !== p.shown) { p.shown = on; p.node.classList.toggle('is-in', on); }
      } else if (!p.shown && p.y < y + vh * 0.86) { p.shown = true; p.node.classList.add('is-in'); }
      if (reduced) { if (p.last) { p.node.style.transform = ''; p.last = ''; p.ty = 0; } continue; }
      if (Math.abs(p.y - center) > vh * 1.5) continue;
      const d = center - p.y;
      const ty = d * p.speed;
      const v = `translate3d(0,${ty.toFixed(1)}px,0)`;
      if (v !== p.last) { p.node.style.transform = v; p.last = v; p.ty = ty; }
    }
    booted = true;
  }

  // 화면 밖이면 CSS idle(왕관 흔들·둥실)을 멈춘다
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(en => en.target.classList.toggle('is-offscreen', !en.isIntersecting)), { rootMargin: '120px 0px' });
    [crown, ...props.map(p => p.node)].filter(Boolean).forEach(n => io.observe(n));
  }
  reducedQuery.addEventListener('change', () => { lastY = NaN; lastDrawn = NaN; crownOn = null; });

  // 왕관 스프라이트 지연 로드: 꾸밈 층이 1.5화면 안에 오면 .is-sprites 1회. IO가 없으면 즉시.
  // 로드 실패해도 배경만 비고 배치·연출은 그대로. reduced-motion도 같은 경로.
  const loadSprites = () => layer.classList.add('is-sprites');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      if (!entries.some(en => en.isIntersecting)) return;
      io.disconnect(); loadSprites();
    }, { rootMargin: '150% 0px' });
    io.observe(layer);
  } else loadSprites();

  // 왕관 마우스 따라오기(호버 가능한 정밀 포인터만, reduced-motion 제외): 커서가 왕관 근처(지름 약 1.2배 원)에 오면
  // 커서 쪽으로 살짝 끌려오고(최대 왕관 폭 12%) 그쪽으로 기운다. 벗어나면 제자리. 레이어는 pointer-events none이라 창에서 듣고,
  // 레이아웃 읽기는 rAF 한 번(이동 중 1프레임 1회). 값은 .c-crown__img의 개별 translate/rotate(착지·둥실 transform과 분리, CSS 전환으로 부드럽게)
  const crownImg = crown?.querySelector('.c-crown__img');
  const hoverMq = matchMedia('(hover: hover) and (pointer: fine)');
  if (crownImg) {
    let px = 0, py = 0, raf = 0, pulled = false;
    const setPull = (tx, ty, r) => { crownImg.style.translate = `${tx.toFixed(1)}px ${ty.toFixed(1)}px`; crownImg.style.rotate = `${r.toFixed(2)}deg`; };
    const release = () => { if (pulled) { pulled = false; crownImg.style.translate = ''; crownImg.style.rotate = ''; } };
    const follow = () => {
      raf = 0;
      if (!crownOn || reducedQuery.matches) { release(); return; }
      const b = crownImg.parentElement.getBoundingClientRect();
      const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
      const dx = px - cx, dy = py - cy, R = b.width * 1.2;
      if (dx * dx + dy * dy > R * R) { release(); return; }
      const k = 0.22, lim = b.width * 0.12;
      const tx = Math.max(-lim, Math.min(lim, dx * k)), ty = Math.max(-lim, Math.min(lim, dy * k));
      pulled = true;
      setPull(tx, ty, (dx / R) * 8);
    };
    addEventListener('pointermove', e => {
      if (!hoverMq.matches || e.pointerType !== 'mouse') return;
      px = e.clientX; py = e.clientY;
      if (!raf) raf = requestAnimationFrame(follow);
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', release);
    nudgePull = () => { if (pulled && !raf) raf = requestAnimationFrame(follow); };
  }

  scroll.onMeasure(measure);
  scroll.setDecor(update);
  return { update, measure };
}
