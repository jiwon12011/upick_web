// 피날레 연출 2종(레퍼런스 원리만 채택, 그래픽·카피 복제 없음)
//  [3] 깔때기 수렴: 리본 끝이 전광판 테두리로 빨려 드는 띠. 리본 자체는 건드리지 않는다.
//      진행 t는 scroll.js(renderDock)가 이미 쓰는 --rv를 MutationObserver로 그대로 받는다(새 scroll 리스너·rAF 없음).
//      t의 순수 함수라 되감으면 그대로 되돌아간다. reduced-motion·무장 전(.is-armed 없음)에는 숨김.
//  [8] 다운로드 제목 흐림→선명: IntersectionObserver 1회. CSS(sections.css)가 데스크톱/모바일/reduced를 나눈다.
// ribbon.js·scroll.js는 읽기만 한다(DOM 계약: [data-reward-edge] 안 #reward-ring-f 그라데이션 x1/y1 = 접점, pathLength .505 반둘레 2개).

const NS = 'http://www.w3.org/2000/svg';
const VB_W = 1709, VB_H = 967;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v) => { const x = clamp(v); return x * x * (3 - 2 * x); };
const FALLBACK = ['#FF9B63', '#FF6F8E', '#E96AB4', '#B99BF2'];
const OFFS = [0, 0.30, 0.65, 1];   // ribbon.js GRAD_STOPS와 같은 위치

function hexRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(String(hex).trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}
function gradAt(u, cs) {
  const cols = FALLBACK.map((f, i) => hexRgb(cs.getPropertyValue(`--b${i + 1}`)) || hexRgb(f));
  let i = 0;
  while (i < OFFS.length - 2 && u > OFFS[i + 1]) i++;
  const k = clamp((u - OFFS[i]) / (OFFS[i + 1] - OFFS[i]));
  const c = cols[i].map((v, j) => Math.round(v + (cols[i + 1][j] - v) * k));
  return `rgb(${c.join(' ')})`;
}

function mountFunnel() {
  const frame = document.querySelector('[data-reward-frame]');
  const vec = frame?.querySelector('.c-reward__vector');
  const edge = frame?.querySelector('[data-reward-edge]');
  if (!frame || !vec || !edge || !window.MutationObserver) return;

  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'c-reward__funnel');
  svg.setAttribute('viewBox', `0 0 ${VB_W} ${VB_H}`);
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const defs = document.createElementNS(NS, 'defs');
  const grad = document.createElementNS(NS, 'radialGradient');
  grad.id = 'reward-funnel-grad';
  grad.setAttribute('gradientUnits', 'userSpaceOnUse');
  const stops = [0, 0.38, 1].map((o) => { const s = document.createElementNS(NS, 'stop'); s.setAttribute('offset', o); grad.append(s); return s; });
  defs.append(grad);
  const band = document.createElementNS(NS, 'path');
  band.setAttribute('fill', 'url(#reward-funnel-grad)');
  svg.append(defs, band);
  edge.after(svg);   // 테두리 위, 프레임 안

  let geo = null, dirty = true, lastKey = '';

  // 접점·반둘레·리본 폭이 바뀔 때만(리사이즈 → buildRing 재생성) 다시 만든다. 레이아웃 읽기는 여기서만.
  function build() {
    dirty = false; geo = null;
    const ring = edge.querySelector('#reward-ring-f');
    const halves = [...edge.querySelectorAll('path[pathLength=".505"]')];
    const fw = frame.offsetWidth, fh = frame.offsetHeight;
    if (!ring || halves.length < 2 || !fw || !fh) return;
    const sx = fw / VB_W, sy = fh / VB_H;
    const ex = +ring.getAttribute('x1'), ey = +ring.getAttribute('y1');
    const parse = (d) => (d.match(/-?[\d.]+/g) || []).map(Number).reduce((a, v, i) => (i % 2 ? a[a.length - 1].push(v) : a.push([v]), a), []);
    const sides = halves.map((h) => parse(h.getAttribute('d')));
    // 리본 폭(문서 px)과 접점 색. 프레임은 줌 연출로 scale될 수 있어 rect 비율로 로컬 px를 환산한다.
    const ribbonEl = document.querySelector('[data-ribbon]');
    const rRect = ribbonEl?.getBoundingClientRect(), fRect = frame.getBoundingClientRect();
    const zoom = fRect.width / fw || 1;
    const ribbonW = +(ribbonEl?.querySelector('path[stroke-width]')?.getAttribute('stroke-width')) || fw * 0.2;
    const lineHalf = (parseFloat(getComputedStyle(halves[0]).strokeWidth) || 8) * sx / 2;
    // 입구 반폭: 리본 폭의 약 1/4(바깥쪽으로 더 넓어 리본 끝과 겹친다), 전광판 폭 6%(모바일 9%) 상한(그림을 덮지 않게)
    const mouth = Math.max(lineHalf * 3, Math.min(ribbonW / zoom * 0.24, fw * (fw < 600 ? 0.09 : 0.06)));
    let perim = 0;
    const lens = sides.map((pts) => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot((pts[i][0] - pts[i - 1][0]) * sx, (pts[i][1] - pts[i - 1][1]) * sy); perim += s; return s; });
    const L = Math.min(mouth * 5, perim * 0.12);
    // 바깥 방향: 블롭 무게중심 반대쪽
    let cx = 0, cy = 0, n = 0;
    sides.forEach((pts) => pts.forEach(([x, y]) => { cx += x; cy += y; n++; }));
    cx /= n; cy /= n;
    const rails = sides.map((pts) => {
      const out = [], inn = [];
      let s = 0;
      for (let i = 0; i < pts.length; i++) {
        if (i) s += Math.hypot((pts[i][0] - pts[i - 1][0]) * sx, (pts[i][1] - pts[i - 1][1]) * sy);
        if (s > L) break;
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
        let tx = (b[0] - a[0]) * sx, ty = (b[1] - a[1]) * sy;
        const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
        let nx = -ty, ny = tx;
        if (nx * (pts[i][0] - cx) * sx + ny * (pts[i][1] - cy) * sy < 0) { nx = -nx; ny = -ny; }
        const k = 1 - s / L;
        const h = lineHalf + (mouth - lineHalf) * k * k * (1.6 - 0.6 * k);   // 깔때기: 입구에서 넓고 오목하게 좁아진다
        // 바깥쪽을 더 넓게(리본이 바깥에서 들어오므로) 7:3
        out.push([pts[i][0] + nx * h * 1.4 / sx, pts[i][1] + ny * h * 1.4 / sy]);
        inn.push([pts[i][0] - nx * h * 0.6 / sx, pts[i][1] - ny * h * 0.6 / sy]);
      }
      return { out, inn };
    });
    const [f, bk] = rails;
    const poly = [...f.out.slice().reverse(), ...bk.out, ...bk.inn.slice().reverse(), ...f.inn];
    if (poly.length < 6) return;
    band.setAttribute('d', 'M' + poly.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z');
    // 색: 입구 = 리본이 접점에서 띤 색, 끝 = 테두리 선 시작색(--b1 쪽) → 끝에서 선과 이음매 없이 만난다
    let mouthColor = FALLBACK[3];
    const g = ribbonEl?.querySelector('linearGradient');
    if (g && rRect) {
      const px = fRect.left + ex / VB_W * fRect.width - rRect.left, py = fRect.top + ey / VB_H * fRect.height - rRect.top;
      const ax = +g.getAttribute('x1'), ay = +g.getAttribute('y1'), bx = +g.getAttribute('x2'), by = +g.getAttribute('y2');
      const u = clamp(((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / (((bx - ax) ** 2 + (by - ay) ** 2) || 1));
      mouthColor = gradAt(u, getComputedStyle(ribbonEl));
    }
    const cs = getComputedStyle(frame);
    stops[0].style.stopColor = mouthColor;
    stops[1].style.stopColor = mouthColor;
    stops[2].style.stopColor = (cs.getPropertyValue('--b1').trim() || FALLBACK[0]);
    grad.setAttribute('cx', ex); grad.setAttribute('cy', ey);
    grad.setAttribute('r', (L / sx).toFixed(1));
    svg.style.setProperty('--fx', (ex / VB_W * 100).toFixed(2) + '%');
    svg.style.setProperty('--fy', (ey / VB_H * 100).toFixed(2) + '%');
    const rr = parseFloat(vec.style.getPropertyValue('--rr')) || 150;
    geo = { mouth, L, R: rr / 100 * Math.hypot(fw, fh) / Math.SQRT2 };
    lastKey = '';
  }

  // t(=--rv) → 입구가 열리고(리본 도착 순간 차오름) 색 전선과 함께 퍼진 뒤, 이미지가 다 차오르면 선 굵기로 가라앉는다.
  function render() {
    const armed = frame.classList.contains('is-armed');
    const raw = vec.style.getPropertyValue('--rv');
    const t = armed && raw !== '' ? clamp(parseFloat(raw) || 0) : -1;
    if (t > 0 && dirty) build();
    if (!geo || t <= 0 || t >= 1) {
      if (lastKey !== 'off') { svg.style.visibility = 'hidden'; lastKey = 'off'; }
      return;
    }
    const open = smooth(t / 0.06);
    const r = Math.max(open * geo.mouth * 3.6, t * geo.R * 1.5);   // mask 전선이 부드러워 40% 여유를 더 준다
    const fade = 1 - smooth((t - 0.3) / 0.45);
    const key = r.toFixed(1) + '|' + fade.toFixed(3);
    if (key === lastKey) return;
    lastKey = key;
    svg.style.visibility = 'visible';
    svg.style.setProperty('--fr', r.toFixed(1) + 'px');
    svg.style.opacity = (fade * open).toFixed(3);
  }

  new MutationObserver(() => { dirty = true; render(); }).observe(edge, { childList: true });
  new MutationObserver(render).observe(vec, { attributes: true, attributeFilter: ['style'] });
  new MutationObserver(render).observe(frame, { attributes: true, attributeFilter: ['class'] });
  addEventListener('resize', () => { dirty = true; }, { passive: true });
  render();
}

function mountGetTitle() {
  const title = document.querySelector('.c-get__title');
  if (!title) return;
  const root = document.documentElement;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !window.IntersectionObserver) return;
  // 이미 화면 안(해시 딥링크·bfcache)이어도 IO가 첫 콜백으로 곧바로 is-in을 준다(짧은 등장 1회)
  root.classList.add('has-get-reveal');
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    title.classList.add('is-in');
    io.disconnect();
  }, { threshold: 0.4 });
  io.observe(title);
}

mountFunnel();
mountGetTitle();
