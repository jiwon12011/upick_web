// About 히어로 새 안 — ?hero=constellation "팬 별자리 지도" (Canvas 2D, 외부 라이브러리 없음)
// 소유: motion-engineer. head 인라인이 html[data-hero="constellation"]일 때만 이 파일 + css/about-hero-constellation.css를 싣는다.
// about-motion.js(GSAP)와 독립: reduced-motion에서도 실려 정적 한 장면을 그린다. 히어로 scrub은 about-motion.js가 이 안에선 건너뛴다
// (타임라인 소유자 = 이 파일 하나: 점·호·스크롤 줌/페이드 전부).
//
// 구조  .ab-hero > .abc-frame(지도 자리, CSS가 크기·위치 결정) > canvas.abc-canvas(프레임보다 조금 크게 — 호·글로우 여유)
// 흐름  0~1.1s 서울에서 점이 물결처럼 켜짐 → 0.7~2s 호가 도시로 하나씩 그려짐 + 끝점 펄스 → 이후 혜성(호 위 빛) 앰비언트
// 상호  포인터 근처 점이 밀려났다 스프링으로 복귀(젤리), 탭/클릭 = 물결. 스크롤 = 지도 살짝 줌 + 페이드(프레임 transform/opacity만)
import { MASK, SEOUL, CITIES } from './about-hero-constellation-data.js';

const root = document.documentElement;
const sec = document.querySelector('[data-ab-hero] .ab-hero');
const inner = sec && sec.querySelector('.ab-hero__inner');
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOB = matchMedia('(max-width: 768px)');

// 브랜드 그라데이션(서울에서 멀어질수록 피치 → 코랄 → 핑크 → 라벤더)
const STOPS = ['#FF9B63', '#FF6F8E', '#E96AB4', '#B99BF2'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
const mix = (t) => {
  t = Math.min(1, Math.max(0, t)) * (STOPS.length - 1);
  const i = Math.min(STOPS.length - 2, Math.floor(t)), f = t - i, a = STOPS[i], b = STOPS[i + 1];
  return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * f));
};
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);
const easeInOut = (t) => (t = clamp01(t), t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const hash = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// 타이밍(ms)
const T = { dotSpread: 1000, dotFade: 420, arcStart: 700, arcGap: 120, arcDur: 520 };
const BUCKETS = 24;   // 점 색 단계(스프라이트 아틀라스 칸 수)

if (sec && inner) mount();

function mount() {
  const frame = document.createElement('div');
  frame.className = 'abc-frame';
  frame.setAttribute('aria-hidden', 'true');
  const cv = document.createElement('canvas');
  cv.className = 'abc-canvas';
  frame.appendChild(cv);
  sec.insertBefore(frame, inner);
  const ctx = cv.getContext('2d');

  let W = 0, H = 0, dpr = 1, mob = false;
  let dots = [], arcs = [], hub = null, spacing = 8, dotR = 2, maxD = 1;
  let atlas = null, cell = 0;
  let labelFont = '', inkSub = '#6B5F5A';

  // ---------- 레이아웃: 프레임 안에 지도 맞추기 → 점·호 좌표 ----------
  function layout() {
    mob = MOB.matches;
    W = cv.clientWidth; H = cv.clientHeight;
    if (!W || !H) return false;
    dpr = Math.min(devicePixelRatio || 1, mob ? 1.5 : 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);

    // 프레임 = 캔버스 안의 지도 영역(캔버스는 프레임보다 바깥으로 inset 음수만큼 크다)
    const fx = -cv.offsetLeft, fy = -cv.offsetTop, fw = frame.clientWidth, fh = frame.clientHeight;
    const stride = mob ? 2 : 1;
    const cols = Math.floor(MASK.cols / stride), rows = Math.floor(MASK.rows / stride);
    // 모바일: 좌우 3% 여백(끝 도시 라벨 자리)
    const mw = mob ? fw * 0.94 : fw;
    spacing = Math.min(mw / cols, fh / rows);
    const gw = spacing * cols, gh = spacing * rows;
    const ox = fx + (fw - gw) / 2, oy = fy + (mob ? (fh - gh) * 0.72 : (fh - gh) / 2);
    dotR = spacing * (mob ? 0.3 : 0.27);
    const proj = (lon, lat) => {
      let l = lon - MASK.lon0; if (l < 0) l += 360;
      return [ox + (l / (MASK.step * stride)) * spacing, oy + ((MASK.lat0 - lat) / (MASK.step * stride)) * spacing];
    };

    const [hx, hy] = proj(SEOUL.lon, SEOUL.lat);
    hub = { x: hx, y: hy };

    // 점: stride×stride 블록에 육지가 절반 이상이면(모바일) 한 점. 이전 상태(물리)는 버린다
    const prev = dots;
    dots = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      let n = 0;
      for (let y = 0; y < stride; y++) for (let x = 0; x < stride; x++) if (MASK.bits[r * stride + y][c * stride + x] === '#') n++;
      if (n * 2 < stride * stride) continue;
      const x = ox + (c + 0.5) * spacing, y = oy + (r + 0.5) * spacing;
      const d = Math.hypot(x - hx, y - hy);
      if (d < spacing * 1.1) continue;   // 서울 노드 자리 비움
      const i = dots.length;
      dots.push({ x, y, d, dx: 0, dy: 0, vx: 0, vy: 0, a: 0.5 + hash(i) * 0.38, ph: hash(i + 7) * 6.283, b: 0, k: 0 });
    }
    maxD = dots.reduce((m, p) => Math.max(m, p.d), 1);
    // 색: 서울 거리 기준(가까움 = 피치·코랄, 멂 = 라벤더). 서울 주변 4칸은 살짝 더 밝게
    for (const p of dots) {
      p.k = Math.min(BUCKETS - 1, Math.round(Math.pow(p.d / maxD, 0.8) * (BUCKETS - 1)));
      if (p.d < spacing * 6) p.a = Math.min(1, p.a + 0.25);
    }
    if (prev.length === dots.length) dots.forEach((p, i) => { p.dx = prev[i].dx; p.dy = prev[i].dy; });

    // 호: 2차 베지어. 제어점은 중점에서 위쪽 법선으로 길이 × 0.3(짧은 호는 최소 높이)
    arcs = CITIES.map((c, i) => {
      const [x, y] = proj(c.lon, c.lat);
      const dx = x - hx, dy = y - hy, len = Math.hypot(dx, dy);
      let nx = -dy / len, ny = dx / len;
      if (ny > 0 || (Math.abs(ny) < 0.2 && nx > 0 && dx > 0)) { nx = -nx; ny = -ny; }
      const lift = Math.max(len * (mob ? 0.42 : 0.3), spacing * 3);
      const cx = (hx + x) / 2 + nx * lift, cy = (hy + y) / 2 + ny * lift;
      const N = 64, pts = new Float32Array((N + 1) * 2);
      for (let j = 0; j <= N; j++) {
        const t = j / N, u = 1 - t;
        pts[j * 2] = u * u * hx + 2 * u * t * cx + t * t * x;
        pts[j * 2 + 1] = u * u * hy + 2 * u * t * cy + t * t * y;
      }
      const col = mix(Math.pow(Math.hypot(dx, dy) / maxD, 0.8));
      const g = ctx.createLinearGradient(hx * dpr, hy * dpr, x * dpr, y * dpr);
      g.addColorStop(0, rgb(mix(0.12), 0.95));
      g.addColorStop(1, rgb(col, 0.95));
      return { ...c, x, y, len, pts, N, col, g, order: i, seed: hash(i + 31) };
    });
    // 가까운 도시부터 차례로
    arcs.slice().sort((a, b) => a.len - b.len).forEach((a, i) => { a.order = i; });

    buildAtlas();
    const cs = getComputedStyle(sec);
    inkSub = cs.getPropertyValue('--ab-ink-sub').trim() || inkSub;
    const fam = getComputedStyle(root).getPropertyValue('--font-body').trim() || 'system-ui, sans-serif';
    labelFont = `600 ${(mob ? 10 : 12) * dpr}px ${fam}`;
    return true;
  }

  // 점 스프라이트: 색 단계별 원(가장자리 살짝 부드럽게) 한 줄 아틀라스 → drawImage만으로 그린다
  function buildAtlas() {
    const r = Math.max(1, dotR * dpr);
    cell = Math.ceil(r * 2 + 4);
    atlas = document.createElement('canvas');
    atlas.width = cell * BUCKETS; atlas.height = cell;
    const a = atlas.getContext('2d');
    for (let k = 0; k < BUCKETS; k++) {
      const c = mix(k / (BUCKETS - 1)), cx = k * cell + cell / 2, cy = cell / 2;
      const g = a.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, rgb(c, 1)); g.addColorStop(0.72, rgb(c, 1)); g.addColorStop(1, rgb(c, 0));
      a.fillStyle = g;
      a.beginPath(); a.arc(cx, cy, r, 0, Math.PI * 2); a.fill();
    }
  }

  // ---------- 상호작용 상태 ----------
  const ptr = { x: 0, y: 0, on: false };
  const ripples = [];   // { x, y, t }
  let clock = RM ? 1e9 : 0;   // 연출 시계(ms) — 화면 밖·탭 숨김 동안은 멈춘다
  let last = 0, raf = 0, visible = true, shown = !document.hidden;
  let scrollT = 0, scrollS = 0;

  const toLocal = (e) => {
    const r = cv.getBoundingClientRect();
    return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)];
  };

  // ---------- 그리기 ----------
  function draw(t) {
    const R = dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, cv.width, cv.height);

    // 서울 뒤 은은한 후광(지도 전체 톤을 서울 쪽으로 모은다)
    const halo = ctx.createRadialGradient(hub.x * R, hub.y * R, 0, hub.x * R, hub.y * R, spacing * 22 * R);
    halo.addColorStop(0, 'rgba(255,111,142,0.16)');
    halo.addColorStop(1, 'rgba(255,111,142,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, cv.width, cv.height);

    // 등장 물결 링(서울에서 퍼짐)
    if (t < T.dotSpread + 600) {
      const p = t / (T.dotSpread + 600);
      ctx.strokeStyle = rgb(mix(0.15), 0.35 * (1 - p));
      ctx.lineWidth = 1.5 * R;
      ctx.beginPath(); ctx.arc(hub.x * R, hub.y * R, p * maxD * 1.05 * R, 0, Math.PI * 2); ctx.stroke();
    }

    // 점
    const pr = 92, pr2 = pr * pr, push = mob ? 10 : 16;
    const s = cell / R;   // 스프라이트 CSS px 크기
    for (let i = 0; i < dots.length; i++) {
      const p = dots[i];
      // 등장: 거리 비례 지연 + 팝(1.35 → 1)
      const u = (t - 80 - (p.d / maxD) * T.dotSpread) / T.dotFade;
      if (u <= 0) continue;
      const on = clamp01(u);
      const pop = u < 1 ? 1 + 0.35 * Math.sin(on * Math.PI) : 1;

      if (!RM) {
        // 목표 변위: 포인터 반발 + 물결
        let tx = 0, ty = 0, glow = 0;
        if (ptr.on) {
          const ddx = p.x - ptr.x, ddy = p.y - ptr.y, d2 = ddx * ddx + ddy * ddy;
          if (d2 < pr2 && d2 > 0.01) {
            const d = Math.sqrt(d2), f = (1 - d / pr) * (1 - d / pr);
            tx += (ddx / d) * f * push; ty += (ddy / d) * f * push; glow += f;
          }
        }
        for (let j = 0; j < ripples.length; j++) {
          const w = ripples[j], age = t - w.t, rad = age * 0.55, band = 46;
          const ddx = p.x - w.x, ddy = p.y - w.y, d = Math.hypot(ddx, ddy);
          const k = 1 - Math.abs(d - rad) / band;
          if (k > 0 && d > 0.01) {
            const fade = Math.max(0, 1 - age / 1600);
            tx += (ddx / d) * k * 9 * fade; ty += (ddy / d) * k * 9 * fade; glow += k * fade;
          }
        }
        // 스프링(덜 감쇠 = 젤리처럼 한 번 출렁)
        p.vx = (p.vx + (tx - p.dx) * 0.11) * 0.8;
        p.vy = (p.vy + (ty - p.dy) * 0.11) * 0.8;
        p.dx += p.vx; p.dy += p.vy;
        p.b += (Math.min(1, glow) - p.b) * 0.2;
      }

      const tw = RM ? 1 : 0.88 + 0.12 * Math.sin(t * 0.0016 + p.ph);
      ctx.globalAlpha = Math.min(1, (p.a * tw + p.b * 0.5) * on);
      const sz = s * pop * (1 + p.b * 0.45);
      ctx.drawImage(atlas, p.k * cell, 0, cell, cell, (p.x + p.dx - sz / 2) * R, (p.y + p.dy - sz / 2) * R, sz * R, sz * R);
    }
    ctx.globalAlpha = 1;

    // 호
    ctx.lineCap = 'round';
    for (const a of arcs) {
      const t0 = T.arcStart + a.order * T.arcGap;
      const q = easeInOut((t - t0) / T.arcDur);
      if (q <= 0) continue;
      const n = Math.max(1, Math.round(q * a.N));
      const path = () => {
        ctx.beginPath(); ctx.moveTo(a.pts[0] * R, a.pts[1] * R);
        for (let j = 1; j <= n; j++) ctx.lineTo(a.pts[j * 2] * R, a.pts[j * 2 + 1] * R);
      };
      path();
      ctx.strokeStyle = a.g;
      ctx.globalAlpha = 0.14; ctx.lineWidth = 7 * R; ctx.stroke();   // 글로우
      ctx.globalAlpha = 0.9; ctx.lineWidth = (mob ? 1.2 : 1.6) * R; ctx.stroke();
      ctx.globalAlpha = 1;

      // 그리는 중 머리 빛
      if (q < 1) spark(a.pts[n * 2], a.pts[n * 2 + 1], a.col, 1);

      // 도착 후: 끝점 + 펄스 + 라벨 + 혜성
      const arr = (t - t0 - T.arcDur) / 1;
      if (arr >= 0) {
        const pa = clamp01(arr / 260);
        // 펄스: 도착 직후 1번 크게, 이후 3.2s 주기 은은히
        const cyc = RM ? -1 : ((arr + a.seed * 3200) % 3200) / 3200;
        if (arr < 900) ring(a.x, a.y, a.col, arr / 900, 26);
        else if (cyc >= 0 && cyc < 0.45) ring(a.x, a.y, a.col, cyc / 0.45, 16);
        node(a.x, a.y, a.col, (mob ? 3 : 3.6) * (1 + 0.5 * Math.sin(Math.PI * clamp01(arr / 360))) * pa);
        if (!mob || a.mob !== false) label(a, pa);
        // 혜성: 서울 → 도시로 흐르는 빛(주기 4.6s, 도시마다 위상 다름)
        if (!RM && arr > 600) {
          const ct = ((arr - 600 + a.seed * 4600) % 4600) / 1400;
          if (ct < 1) comet(a, easeInOut(ct));
        }
      }
    }

    // 서울 허브(맨 위)
    const breathe = RM ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.0025);
    const hp = easeOut(t / 500);
    ring(hub.x, hub.y, mix(0.1), RM ? 0.35 : (t % 2400) / 2400, 30);
    const hg = ctx.createRadialGradient(hub.x * R, hub.y * R, 0, hub.x * R, hub.y * R, (14 + breathe * 6) * R);
    hg.addColorStop(0, 'rgba(255,111,142,0.55)'); hg.addColorStop(1, 'rgba(255,111,142,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(hub.x * R, hub.y * R, (14 + breathe * 6) * R, 0, Math.PI * 2); ctx.fill();
    node(hub.x, hub.y, mix(0.12), (mob ? 4.5 : 5.5) * hp);
    label({ name: SEOUL.name, x: hub.x, y: hub.y, side: 't', hub: true }, hp);
  }

  function node(x, y, c, r) {
    if (r <= 0) return;
    const R = dpr;
    ctx.fillStyle = rgb(c, 1);
    ctx.beginPath(); ctx.arc(x * R, y * R, r * R, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath(); ctx.arc(x * R, y * R, r * 0.42 * R, 0, Math.PI * 2); ctx.fill();
  }
  function ring(x, y, c, p, max) {
    if (p < 0 || p > 1) return;
    const R = dpr;
    ctx.strokeStyle = rgb(c, 0.55 * (1 - p));
    ctx.lineWidth = 1.2 * R;
    ctx.beginPath(); ctx.arc(x * R, y * R, (4 + easeOut(p) * max) * R, 0, Math.PI * 2); ctx.stroke();
  }
  function spark(x, y, c, a) {
    const R = dpr, g = ctx.createRadialGradient(x * R, y * R, 0, x * R, y * R, 9 * R);
    g.addColorStop(0, `rgba(255,255,255,${0.95 * a})`); g.addColorStop(0.3, rgb(c, 0.6 * a)); g.addColorStop(1, rgb(c, 0));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x * R, y * R, 9 * R, 0, Math.PI * 2); ctx.fill();
  }
  function comet(a, h) {
    const R = dpr, head = Math.round(h * a.N), tail = Math.max(0, head - 10);
    if (head <= tail) return;
    ctx.beginPath(); ctx.moveTo(a.pts[tail * 2] * R, a.pts[tail * 2 + 1] * R);
    for (let j = tail + 1; j <= head; j++) ctx.lineTo(a.pts[j * 2] * R, a.pts[j * 2 + 1] * R);
    const g = ctx.createLinearGradient(a.pts[tail * 2] * R, a.pts[tail * 2 + 1] * R, a.pts[head * 2] * R, a.pts[head * 2 + 1] * R);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.95)');
    ctx.strokeStyle = g; ctx.lineWidth = 2 * R; ctx.stroke();
    spark(a.pts[head * 2], a.pts[head * 2 + 1], a.col, 0.9 * Math.sin(Math.PI * h));
  }
  // 라벨: 반투명 흰 알약 + 글자. 서울은 진한 알약(허브 강조)
  function label(a, alpha) {
    if (alpha <= 0) return;
    const R = dpr;
    ctx.font = labelFont;
    const fs = (mob ? 10 : 12), padX = (mob ? 6 : 8), h = fs + (mob ? 8 : 10);
    const w = ctx.measureText(a.name).width / R + padX * 2;
    const gap = a.hub ? 14 : 9;
    let x = a.x, y = a.y;
    let side = a.side;
    if (side === 'r' && a.x + gap + w > W - 2) side = 'l';
    else if (side === 'l' && a.x - gap - w < 2) side = 'r';
    if (side === 'r') { x += gap; y -= h / 2; }
    else if (side === 'l') { x -= gap + w; y -= h / 2; }
    else if (side === 't') { x -= w / 2; y -= gap + h; }
    else { x -= w / 2; y += gap; }
    // 캔버스 밖으로 나가지 않게
    x = Math.max(2, Math.min(W - w - 2, x));
    const lift = (1 - alpha) * 6;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = a.hub ? 'rgba(42,34,32,0.92)' : 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x * R, (y + lift) * R, w * R, h * R, (h / 2) * R) : ctx.rect(x * R, (y + lift) * R, w * R, h * R);
    ctx.fill();
    if (!a.hub) { ctx.strokeStyle = rgb(a.col, 0.35); ctx.lineWidth = 1 * R; ctx.stroke(); }
    ctx.fillStyle = a.hub ? '#fff' : inkSub;
    ctx.textBaseline = 'middle';
    ctx.fillText(a.name, (x + padX) * R, (y + lift + h / 2 + 0.5) * R);
    ctx.globalAlpha = 1;
  }

  // ---------- 루프 ----------
  function tick(now) {
    raf = 0;
    const dt = last ? Math.min(50, now - last) : 16;
    last = now;
    clock += dt;
    for (let i = ripples.length - 1; i >= 0; i--) if (clock - ripples[i].t > 1800) ripples.splice(i, 1);
    // 스크롤 줌/페이드: 목표값으로 부드럽게 따라감(scrub 0.15)
    scrollS += (scrollT - scrollS) * 0.15;
    if (Math.abs(scrollT - scrollS) < 0.0005) scrollS = scrollT;
    applyScroll();
    draw(clock);
    start();
  }
  function start() {
    if (RM || raf || !visible || !shown) return;
    raf = requestAnimationFrame(tick);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; last = 0; }

  let lastS = -1;
  function applyScroll() {
    if (scrollS === lastS) return;
    lastS = scrollS;
    const p = scrollS;
    frame.style.transform = p ? `translate3d(0, ${(-p * 8).toFixed(2)}%, 0) scale(${(1 + p * 0.14).toFixed(4)})` : '';
    frame.style.opacity = p ? Math.max(0, 1 - p).toFixed(3) : '';
  }
  function readScroll() {
    const r = sec.getBoundingClientRect();
    scrollT = clamp01(-r.top / Math.max(1, r.height * 0.85));
  }

  // ---------- 연결 ----------
  const relayout = () => { if (layout()) { if (RM) draw(clock); } };
  relayout();
  new ResizeObserver(() => { relayout(); }).observe(frame);
  MOB.addEventListener?.('change', relayout);
  // 웹폰트가 늦게 오면 라벨 글꼴만 다시(정적 모드는 한 번 더 그림)
  document.fonts?.ready.then(() => relayout());

  if (RM) return;   // 정적 한 장면: 루프·포인터·스크롤 없음

  new IntersectionObserver(([en]) => { visible = en.isIntersecting; visible ? start() : stop(); }, { rootMargin: '80px' }).observe(sec);
  document.addEventListener('visibilitychange', () => { shown = !document.hidden; shown ? start() : stop(); });
  addEventListener('scroll', () => { readScroll(); start(); }, { passive: true });
  readScroll(); scrollS = scrollT;

  sec.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') return;
    [ptr.x, ptr.y] = toLocal(e); ptr.on = true;
  }, { passive: true });
  sec.addEventListener('pointerleave', () => { ptr.on = false; });
  sec.addEventListener('pointerdown', (e) => {
    if (e.target.closest('a, button')) return;
    const [x, y] = toLocal(e);
    if (x < 0 || y < 0 || x > W || y > H) return;
    ripples.push({ x, y, t: clock });
    if (ripples.length > 4) ripples.shift();
  }, { passive: true });

  root.classList.add('abc-on');
  start();
}
