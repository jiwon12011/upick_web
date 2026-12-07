// 플로 꾸밈(잼 한 쌍·왕관 뱃지·정거장 사이 소품). 진행원은 scroll.js 하나 — 이 모듈은 자체 scroll 리스너·rAF가 없다.
// scroll.setDecor(update)로 기존 틱에 걸리고, 측정은 scroll.onMeasure에서만 한다(프레임 안 레이아웃 읽기 금지).
//  · 잼 한 쌍(핑크·블루): VOTE 옆 크림 바탕에 '놓인' 3D 오브젝트. 처음 보일 때 젤리 팝(CSS, 1회) — 단 와이프 훅(setRide)이 있으면
//    팝 대신 원판 끝 와이프 띠 경계를 타고 와 착지한다(위치·눌림·불투명도 = 훅, js/jelly-hero.js jamRide).
//    이후 yaw ±35° 스프라이트 흔들림(CSS idle) + 스크롤에 따른 미세 패럴랙스·기울기(여기).
//  · 왕관(살구): 1위 폰 중심이 화면 62% 높이를 지나면 젤리 착지(1회, CSS), 위로 되돌아가면 사라진다.
//  · 소품: 미세 패럴랙스(속도 .02~.1) + CSS idle. 등장은 처음 한 번만.
// transform/opacity/background-position만 쓴다. reduced-motion: 같은 배치로 정지.
const CROWN_AT = 0.62;   // 1위 폰 중심이 이 화면 높이(비율)를 지나면 왕관 착지

export function mountDecor({ scroll } = {}) {
  const layer = document.querySelector('[data-decor]');
  if (!layer || !scroll?.setDecor) return null;
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const crown = layer.querySelector('[data-crown]');
  // data-prop = 패럴랙스 속도, data-tilt = 스크롤 1px당 기울기(deg)
  const props = [...layer.querySelectorAll('[data-prop]')].map(node => ({
    node, speed: parseFloat(node.dataset.prop) || 0, tilt: parseFloat(node.dataset.tilt) || 0, y: 0, ty: 0, shown: false, last: '',
    jam: node.classList.contains('c-jam'), cx: 0, size: 0, lastO: '',
  }));
  let ride = null;   // 잼 와이프 타기 훅: (제자리 중심 화면 x, y, 크기) => { x, y, sx, sy, o } | null
  const win = document.querySelector('.c-phone--win');
  const winScreen = win?.querySelector('.ps--win');
  const pinkJam = layer.querySelector('.c-jam--pink');

  let top = 0, height = 0, winY = Infinity, crownOn = null, celebrate = 0, lastY = NaN, booted = false;

  function measure() {
    const rect = layer.getBoundingClientRect();
    top = rect.top + scrollY; height = rect.height;
    if (win) { const w = win.getBoundingClientRect(); winY = w.top + scrollY + w.height / 2; }
    props.forEach(p => {
      const b = p.node.getBoundingClientRect();
      p.y = b.top + scrollY + b.height / 2 - p.ty;   // 현재 패럴랙스 오프셋을 빼 원위치로
      if (p.jam) {   // 잼은 와이프 훅이 크기·눌림까지 쓰므로 변형과 무관한 레이아웃 값(offset)으로 잰다
        p.size = p.node.offsetWidth;
        p.cx = rect.left + p.node.offsetLeft + p.size / 2;
        p.y = top + p.node.offsetTop + p.node.offsetHeight / 2;
      }
    });
    lastY = NaN;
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

  // sy(선택) = scroll.js가 tick 시작에 읽은 실제 scrollY. 없으면 직접 읽는다(쓰기 뒤 scrollY 읽기 = 강제 레이아웃이라 넘겨받는다)
  function update(drawn, y, vh, sy) {
    if (y + vh * 2 < top || y - vh > top + height) return;   // 플로 밖이면 쓰지 않는다
    if (y === lastY) return;
    lastY = y;
    const reduced = reducedQuery.matches;
    setCrown(reduced || y + vh * CROWN_AT >= winY, booted && !reduced);
    const center = y + vh / 2;
    for (const p of props) {
      if (!p.shown && p.y < y + vh * 0.86) { p.shown = true; p.node.classList.add('is-in'); }
      if (reduced) { if (p.last) { p.node.style.transform = ''; p.last = ''; p.ty = 0; } continue; }
      const r = p.jam && ride ? ride(p.cx, p.y - (sy ?? scrollY), p.size) : null;
      if (!r && Math.abs(p.y - center) > vh * 1.5) continue;
      const d = center - p.y;
      const ty = d * p.speed;
      if (r) {
        const v = `translate3d(${r.x.toFixed(1)}px,${(ty + r.y).toFixed(1)}px,0) rotate(${(d * p.tilt).toFixed(2)}deg) scale(${r.sx.toFixed(3)},${r.sy.toFixed(3)})`;
        if (v !== p.last) { p.node.style.transform = v; p.last = v; p.ty = ty; }
        const o = r.o >= 1 ? '' : r.o.toFixed(3);
        if (o !== p.lastO) { p.node.style.opacity = o; p.lastO = o; }
        continue;
      }
      const v = p.tilt ? `translate3d(0,${ty.toFixed(1)}px,0) rotate(${(d * p.tilt).toFixed(2)}deg)` : `translate3d(0,${ty.toFixed(1)}px,0)`;
      if (v !== p.last) { p.node.style.transform = v; p.last = v; p.ty = ty; }
    }
    booted = true;
  }

  // 하트 탭: 핑크잼이 톡 튄다(phone-screen.js의 투표 버튼 클릭을 위임으로 듣기만 한다)
  const hop = pinkJam?.querySelector('.c-jam__hop');
  document.querySelector('.c-phone--vote')?.addEventListener('click', e => {
    if (!hop || reducedQuery.matches || !e.target.closest?.('[data-vote]')) return;
    hop.classList.remove('is-hop'); void hop.offsetWidth; hop.classList.add('is-hop');
  });
  hop?.addEventListener('animationend', e => { if (e.animationName === 'c-jam-hop') hop.classList.remove('is-hop'); });

  // 화면 밖이면 CSS idle(흔들림·둥실·반짝)을 멈춘다
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(en => en.target.classList.toggle('is-offscreen', !en.isIntersecting)), { rootMargin: '120px 0px' });
    [crown, ...props.map(p => p.node)].filter(Boolean).forEach(n => io.observe(n));
  }
  reducedQuery.addEventListener('change', () => { lastY = NaN; crownOn = null; });

  // 스프라이트 지연 로드(잼 2 + 왕관 ≈ 340KB): 원판(.c-breath) 구간에 들어오거나 꾸밈 층이 1.5화면 안에 오면 .is-sprites 1회.
  // 잼은 원판 끝 와이프 경계를 타고 오므로(setRide) 원판 진입 시점에 받기 시작해야 착지 전에 끝난다.
  // IO가 없으면 즉시. 로드 실패해도 배경만 비고(이전과 같음) 배치·연출은 그대로. reduced-motion도 같은 경로.
  //  원판 진입 = 원판 상단이 화면 아래 25% 선을 넘을 때(첫 화면 로드와는 경합하지 않음)
  const loadSprites = () => layer.classList.add('is-sprites');
  if ('IntersectionObserver' in window) {
    const ios = [];
    const watch = (node, rootMargin) => {
      if (!node) return;
      const io = new IntersectionObserver(entries => {
        if (!entries.some(en => en.isIntersecting)) return;
        ios.forEach(o => o.disconnect()); loadSprites();
      }, { rootMargin });
      ios.push(io); io.observe(node);
    };
    watch(layer, '150% 0px');
    watch(document.querySelector('.c-breath'), '0px 0px -25% 0px');
  } else loadSprites();

  // 와이프 훅 등록(main.js): 잼은 팝 대신 훅이 등장·착지를 소유한다(.is-ride). reduced-motion이면 훅이 null을 돌려 제자리 정지
  function setRide(fn) {
    ride = typeof fn === 'function' ? fn : null;
    props.forEach(p => { if (p.jam) p.node.classList.toggle('is-ride', !!ride); });
    lastY = NaN;
  }

  scroll.onMeasure(measure);
  scroll.setDecor(update);
  return { update, measure, setRide };
}
