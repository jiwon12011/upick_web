// 플로 꾸밈(왕관 뱃지·정거장 사이 소품). 진행원은 scroll.js 하나 — 이 모듈은 자체 scroll 리스너·rAF가 없다.
// scroll.setDecor(update)로 기존 틱에 걸리고, 측정은 scroll.onMeasure에서만 한다(프레임 안 레이아웃 읽기 금지).
//  · 왕관(살구): 1위 폰 중심이 화면 CROWN_AT 높이를 지나면 젤리 착지(1회, CSS), 충분히 되돌아가면 사라진다.
//  · 소품: 미세 패럴랙스(속도 .02~.1) + CSS idle. 리본 선두가 닿으면 등장.
//  (잼 한 쌍 스프라이트는 제거 — SVG로 다시 넣을 예정)
// transform/opacity/background-position만 쓴다. reduced-motion: 같은 배치로 정지.
const CROWN_AT = 0.6;    // 1위 폰 중심이 화면 이 높이(비율) 위로 올라오면 왕관 착지(일찍). 화면 안에서만 켜지므로 nav 뒤(상단)에서 뜨지 않는다
const CROWN_OFF = 0.3;   // 히스테리시스: 켜진 뒤 폰이 켜짐 지점보다 0.3vh 이상 아래로 물러나야 사라진다(살짝 올려 다시 볼 때 꺼지지 않게)

// ---------- 픽셀 소품: 타일 SVG 한 장(span[data-px]). 타일은 행(아래→위) 그룹 단위로만 시차를 준다(CSS --g) ----------
// 'X' = 타일. 색은 대각 그라데이션(좌상→우하), 일부 타일은 옅게 섞어 반짝임. 장식이라 aria-hidden 영역 안.
const HUES = {
  pl: ['#F0609A', '#A98BEB'],               // 핑크 → 라벤더(레퍼런스 하트)
  al: ['#FF9B63', '#FF6F8E', '#E96AB4'],    // 브랜드 앞쪽(살구 → 핑크)
  br: ['#FF9B63', '#FF6F8E', '#E96AB4', '#B99BF2'],   // brand.js 그라데이션
};
const PIXEL = {
  heart: {
    hue: 'pl', w: 16, h: 14, ox: 2, oy: 2,
    rows: ['..XXX..XXX..', '.XXXXXXXXXX.', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', 'XXXXXXXXXXXX', '.XXXXXXXXXX.', '..XXXXXXXX..', '...XXXXXX...', '....XXXX....', '.....XX.....'],
    // 하트 주변 흩어진 점(1~3타일): [x, y, 색]
    dots: [[0, 1, '#FFB37E'], [14, 0, '#F0609A'], [15, 0, '#F0609A'], [0, 6, '#B99BF2'], [15, 9, '#FFB37E'], [15, 10, '#FFB37E'],
           [0, 12, '#B99BF2'], [1, 12, '#B99BF2'], [1, 11, '#B99BF2'], [7, 0, '#FFB37E'], [8, 13, '#F0609A'], [13, 13, '#B99BF2']],
  },
  star:   { hue: 'al', w: 5, h: 5, rows: ['..X..', '.XXX.', 'XXXXX', '.XXX.', '..X..'] },
  heartS: { hue: 'pl', w: 7, h: 6, rows: ['.XX.XX.', 'XXXXXXX', 'XXXXXXX', '.XXXXX.', '..XXX..', '...X...'] },
  u:      { hue: 'br', w: 5, h: 6, rows: ['X...X', 'X...X', 'X...X', 'X...X', 'XX.XX', '.XXX.'] },
};
const hex = (h) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
function lerpStops(stops, t) {
  const f = Math.min(Math.max(t, 0), 1) * (stops.length - 1), i = Math.min(Math.floor(f), stops.length - 2);
  const a = hex(stops[i]), b = hex(stops[i + 1]), k = f - i;
  return a.map((v, n) => Math.round(v + (b[n] - v) * k));
}
const rgb = (c, white = 0) => `rgb(${c.map(v => Math.round(v + (255 - v) * white)).join(',')})`;

function buildPixel(node) {
  const spec = PIXEL[node.dataset.px], svg = node.querySelector('svg');
  if (!spec || !svg) return;
  const stops = HUES[node.dataset.hue || spec.hue], ox = spec.ox || 0, oy = spec.oy || 0;
  const R = spec.rows.length, C = spec.rows[0].length, SZ = .84, IN = (1 - SZ) / 2;
  const tile = (x, y, fill, g, tw) =>
    `<rect class="c-px__t${tw ? ' tw' : ''}" style="--g:${g}" x="${(x + IN).toFixed(2)}" y="${(y + IN).toFixed(2)}" width="${SZ}" height="${SZ}" rx=".2" fill="${fill}"/>`;
  let out = '';
  spec.rows.forEach((row, r) => {
    for (let c = 0; c < C; c++) {
      if (row[c] !== 'X') continue;
      const t = (c / Math.max(C - 1, 1) + r / Math.max(R - 1, 1)) / 2;
      const light = (c * 7 + r * 13) % 5 === 0 ? .38 : (c * 3 + r * 5) % 7 === 0 ? .2 : 0;   // 몇 타일만 옅게
      const tw = R > 6 && (c * 5 + r * 3) % 11 === 0;   // 큰 하트만 은은히 반짝이는 타일(≈7개)
      out += tile(ox + c, oy + r, rgb(lerpStops(stops, t), light), R - 1 - r, tw);
    }
  });
  (spec.dots || []).forEach(([x, y, col], i) => { out += tile(x, y, col, R + (i % 3), false); });
  svg.setAttribute('viewBox', `0 0 ${spec.w} ${spec.h}`);
  svg.style.setProperty('--n', R + (spec.dots ? 2 : 0));
  svg.innerHTML = out;
}

export function mountDecor({ scroll, ribbon } = {}) {
  const layer = document.querySelector('[data-decor]');
  if (!layer || !scroll?.setDecor) return null;
  layer.querySelectorAll('[data-px]').forEach(buildPixel);
  const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const crown = layer.querySelector('[data-crown]');
  // data-prop = 패럴랙스 속도, data-tilt = 스크롤 1px당 기울기(deg)
  const props = [...layer.querySelectorAll('[data-prop]')].map(node => ({
    node, speed: parseFloat(node.dataset.prop) || 0, tilt: parseFloat(node.dataset.tilt) || 0, y: 0, ty: 0, shown: false, last: '',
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
    setCrown(reduced || (crownOn ? phoneAt <= CROWN_AT + CROWN_OFF : phoneAt <= CROWN_AT), booted && !reduced);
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
      const v = p.tilt ? `translate3d(0,${ty.toFixed(1)}px,0) rotate(${(d * p.tilt).toFixed(2)}deg)` : `translate3d(0,${ty.toFixed(1)}px,0)`;
      if (v !== p.last) { p.node.style.transform = v; p.last = v; p.ty = ty; }
    }
    booted = true;
  }

  // 화면 밖이면 CSS idle(둥실·반짝)을 멈춘다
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
