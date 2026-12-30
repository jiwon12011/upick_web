// 휘리릭(기본 인트로, 빼고 보기 = ?intro=plain) — 영상 U의 형태 그대로 빛이 번지고 → 그 번짐 속에서 흐린 흰 U가 선명해지며 가운데로 와 커지고 → 휘리릭 → 점.
// 점이 터지며 글자 팝(이후는 intro-earth.js 그대로). 빛나는 U의 번짐 3겹·halo·성장(easeOutBack)·회전(-1.1바퀴)·가속(p^2.1)·눌림과
// 반짝 별·빛줄기(drawSpark·drawTwinkles)는 c-jelly-1-1222/js/intro.js "2)" 구간의 값이다.
// 시각(초, 안개 시작 b 기준): 0~0.16 U 모양 빛 번짐 · 0.08~0.2 흐린 흰 U · 0.2~0.36 선명해짐 · 0.22~0.62 커짐 · 0.5~0.84 휘리릭 → 점 · 0.79 빛 번짐 · 0.84 글자 팝
export const SPIN_BURST = 0.79, SPIN_LOGO = 0.84, SPIN_FOG = 0.66;
const LIGHT = [0, 0.16], OUT = [0.22, 0.5], SOFT = [0.08, 0.2], SHARP = [0.2, 0.36], RISE = [0.22, 0.62], TURN = [0.5, 0.84], END = 0.84;   // 다 커지기 직전부터 돌기 시작(가만히 서 있는 구간 없음)
// 영상 마지막 U(몸통 + 점)가 원본(16:9)에서 차지하는 자리(비율)
const BOX = { x: 0.3882, y: 0.4343, w: 0.2162, h: 0.3761 };

// u 글리프(= index.html #lg-u)
const U_D = 'M116.02,111.39c-13.61,0-24.63,10.24-24.63,22.88v25.73c0,7.88-6.9,14.3-15.39,14.3-8.49,0-15.4-6.41-15.4-14.29v-48.6c0-12.63-11.04-22.87-24.65-22.87-13.61,0-24.63,10.24-24.63,22.88v48.6c.01,33.1,29.03,60.03,64.68,60.03,35.66,0,64.66-26.94,64.66-60.05v-25.73c0-12.63-11.04-22.87-24.64-22.87Z';
const UC = { x: 76.85, y: 137.23, w: 131.1, h: 165.65 };
const SPR = { w: 420, h: 460 };

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (t, [a, b]) => clamp((t - a) / (b - a));
const smooth = (t) => t * t * (3 - 2 * t);
const inOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const outBack = (g, c = 1.25) => 1 + (c + 1) * (g - 1) ** 3 + c * (g - 1) ** 2;
const mk = (w, h) => Object.assign(document.createElement('canvas'), { width: Math.round(w), height: Math.round(h) });
// 스프라이트는 CPU에서 굽는다(GPU에서 흐림을 처음 쓰면 셰이더 컴파일로 화면이 멈춘다)
const soft = (c) => c.getContext('2d', { willReadFrequently: true });
const radial = (stops) => {
  const c = mk(256, 256), g = soft(c), gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  return c;
};

// screenBox(box) = 원본 비율 상자 → 화면 px { cx, cy, w, h }. sky = 안개 안의 층(여기에 옅은 구름 결을 깐다)
export function createSpin({ root, before, sky, video, screenBox, mobile, dpr }) {
  const cv = document.createElement('canvas');
  cv.className = 'c-ev__spin';
  cv.setAttribute('aria-hidden', 'true');
  root.insertBefore(cv, before);
  const ctx = cv.getContext('2d');

  const UP = new Path2D(U_D);
  UP.moveTo(118 + 24.38, 78.78);
  UP.arc(118, 78.78, 24.38, 0, Math.PI * 2);
  const halo = radial([[0, 'rgba(255,255,255,.9)'], [0.25, 'rgba(228,196,250,.6)'], [0.6, 'rgba(200,170,245,.22)'], [1, 'rgba(200,170,245,0)']]);
  // 번짐 스프라이트(원본과 같은 3겹, 한 번만 굽는다)
  const uSpr = mk(SPR.w, SPR.h);
  {
    const g = soft(uSpr);
    g.translate(SPR.w / 2 - UC.x, SPR.h / 2 - UC.y);
    g.fillStyle = '#fff';
    [[120, 'rgba(233,106,180,.55)'], [70, 'rgba(255,140,200,.8)'], [26, 'rgba(255,255,255,.95)']].forEach(([b, col]) => { g.shadowColor = col; g.shadowBlur = b; g.fill(UP); });
  }

  // 흐린 흰 U: 윤곽 없이 그림자만 굽는다(또렷한 U로 바뀌기 전 단계)
  // 화면 밖에 그리고 그림자만 제자리로 당기는 방식(ctx.filter가 없는 Safari에서도 같은 흐림)
  const shadowOnly = (g, blur, color, paint) => { g.save(); g.shadowColor = color; g.shadowBlur = blur; g.shadowOffsetX = 3000; g.translate(-3000, 0); paint(); g.restore(); };
  const uSoft = mk(SPR.w, SPR.h);
  {
    const g = soft(uSoft);
    const paint = () => { g.translate(SPR.w / 2 - UC.x, SPR.h / 2 - UC.y); g.fill(UP); };
    [[70, 'rgba(236,120,190,.8)'], [34, 'rgba(255,190,226,.95)'], [22, '#fff']].forEach(([b, col]) => shadowOnly(g, b, col, paint));
  }

  // 이음매의 빛 = 영상 마지막 U를 크게 흐린 것: 원판이 아니라 U 모양으로 번진다.
  // 마스크는 영상 3.72s의 분홍 화소를 미리 떠 둔 100×98 PNG(재생 중에 영상 화소를 읽으면 0.1s 이상 멈춘다). 영상이 바뀌면 다시 떠야 한다
  const M = 100, PAD = 60;
  let light = null;
  const mask = new Image();
  mask.src = 'data:image/png;base64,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';
  const baked = mask.decode().then(() => {
    light = mk(M + PAD * 2, mask.height + PAD * 2);
    const lg = soft(light);
    [[43, 'rgba(236,125,195,.85)'], [20, 'rgba(255,200,232,.95)'], [13, '#fff'], [9, 'rgba(255,255,255,.85)']].forEach(([b, col]) => shadowOnly(lg, b, col, () => lg.drawImage(mask, PAD, PAD)));
  }).catch(() => {});
  // 4방향 반짝 별(✦) + 가느다란 빛줄기 + 옅은 후광(원본 drawSpark)
  const SPARK = new Path2D();
  SPARK.moveTo(0, -1);
  [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([x, y]) => SPARK.quadraticCurveTo(0, 0, x, y));
  SPARK.closePath();
  function spark(x, y, r, a, rays) {
    if (a <= 0.01 || r <= 0.3) return;
    ctx.save(); ctx.translate(x, y);
    ctx.globalAlpha = a * 0.55; ctx.drawImage(halo, -r * 2.6, -r * 2.6, r * 5.2, r * 5.2);
    ctx.globalAlpha = a;
    if (rays) {
      const len = r * 2.6, gr = ctx.createLinearGradient(-len, 0, len, 0);
      gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr;
      const w = Math.max(r * 0.07, 0.6);
      ctx.fillRect(-len, -w / 2, len * 2, w);
      ctx.rotate(Math.PI / 2); ctx.fillRect(-len, -w / 2, len * 2, w); ctx.rotate(-Math.PI / 2);
    }
    ctx.scale(r, r); ctx.fillStyle = '#fff'; ctx.fill(SPARK);
    ctx.restore();
  }
  // 배경 별: [x, y(화면 비율), 크기(높이 비율), 빛줄기] — 원본 TW에서 덜어 냄 + 작은 점
  const TW = [[0.13, 0.2, 0.024, 1], [0.86, 0.15, 0.03, 1], [0.88, 0.66, 0.018, 1], [0.17, 0.6, 0.014, 0], [0.33, 0.11, 0.01, 0], [0.73, 0.33, 0.011, 0], [0.14, 0.83, 0.014, 0], [0.79, 0.85, 0.012, 0]];
  const DOTS = [];
  for (let s = 7, i = 0; DOTS.length < (mobile ? 16 : 30) && i < 200; i++) {
    const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const x = rnd(), y = rnd() * 0.9, r = 0.0016 + rnd() * 0.0024, ph = rnd() * 6.28;
    if (x < 0.3 || x > 0.7) DOTS.push({ x, y, r, ph });
  }
  function twinkles(t, a) {
    if (a <= 0) return;
    ctx.fillStyle = '#fff';
    DOTS.forEach((d) => { ctx.globalAlpha = a * (0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 8 + d.ph))); ctx.beginPath(); ctx.arc(d.x * W, d.y * H, Math.max(d.r * H, 0.9), 0, 6.29); ctx.fill(); });
    TW.forEach(([x, y, s, rays], i) => {
      const pulse = 0.5 + 0.5 * Math.sin(t * 7 + i * 1.7);
      spark(x * W, y * H, H * s * (0.7 + 0.3 * pulse) * a, a * (0.55 + 0.45 * pulse), rays);
    });
  }

  // 구름 결: 영상 아래쪽(U보다 아래 = 구름만)을 작게 떠서 위를 녹여 깐다(작게 뜬 것을 늘리면 저절로 부드러워진다)
  let clouds = null;
  function paintClouds() {
    if (!sky || !video?.videoWidth) return;
    const vw = video.videoWidth, vh = video.videoHeight;
    clouds ||= mk(Math.min(240, vw), 72);   // 준비 때 한 번(첫 프레임), 휘리릭 때 같은 캔버스에 다시
    clouds.className = 'c-ev__spinclouds';
    const g = clouds.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, clouds.width, clouds.height);
    g.drawImage(video, 0, vh * 0.84, vw, vh * 0.16, 0, 0, clouds.width, clouds.height);
    g.fillStyle = 'rgba(255,236,247,.45)'; g.fillRect(0, 0, clouds.width, clouds.height);   // 그늘진 보랏빛이 탁하게 남지 않게 밝힌다
    g.globalCompositeOperation = 'destination-in';
    const gr = g.createLinearGradient(0, 0, 0, clouds.height);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.75, 'rgba(0,0,0,1)');
    g.fillStyle = gr; g.fillRect(0, 0, clouds.width, clouds.height);
    sky.append(clouds);
  }

  // 캔버스 픽셀 예산 ≈3.2MP(js/footer.js와 같은 방식): 큰 화면(2560@2·4K)에서만 DPR을 낮춘다. 1440@1·1920@1·모바일은 그대로
  const PX_BUDGET = 3.2e6;
  let W = 0, H = 0, D = 1;
  function size() {
    const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
    if (w === W && h === H) return;
    W = w; H = h; D = Math.min(devicePixelRatio || 1, dpr, Math.sqrt(PX_BUDGET / (w * h)));
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
  }
  const blob = (img, cx, cy, rx, ry, a) => { if (a <= 0 || rx <= 0) return; ctx.globalAlpha = a; ctx.drawImage(img, cx - rx, cy - ry, rx * 2, ry * 2); };

  function glyph(cx, cy, h, rot, a, sx, sy) {
    const s = h / UC.h;
    ctx.save();
    ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sx, sy); ctx.globalAlpha = a;
    ctx.drawImage(uSpr, -SPR.w / 2 * s, -SPR.h / 2 * s, SPR.w * s, SPR.h * s);
    ctx.scale(s, s); ctx.translate(-UC.x, -UC.y);
    ctx.fillStyle = '#fff'; ctx.fill(UP);
    ctx.restore();
  }

  function draw(t) {
    size();
    ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const from = screenBox(BOX);
    // 빛나는 U의 최대 높이. 휴대폰은 폭이 화면의 56% 안팎(넘침 튐 포함 57%)
    const uB = mobile ? Math.min(H * 0.46, W * 0.555 * UC.h / UC.w) : Math.min(H * 0.5, W * 0.6);
    const e = range(t, TURN) ** 2.1;
    const p = range(t, RISE), pe = inOut(p);
    const cx = lerp(from.cx, W / 2, pe), cy = lerp(from.cy, H / 2, pe);
    twinkles(t, smooth(range(t, [0.14, 0.42])) * (1 - smooth(range(t, [0.66, END]))));
    // 영상 U와 같은 자리·비슷한 크기에서 시작해 커진다
    const h = lerp(Math.min(from.h, uB), uB, outBack(p)), sA = smooth(range(t, SOFT)), hA = smooth(range(t, SHARP));
    const L = smooth(range(t, LIGHT)), out = smooth(range(t, OUT));
    if (light && out < 1) {
      const k = from.w / M * (1 + 0.14 * out) * lerp(1, h / from.h, pe);
      ctx.globalAlpha = L * (1 - out);
      ctx.drawImage(light, cx - light.width / 2 * k, cy - light.height / 2 * k, light.width * k, light.height * k);
    }
    if (sA > 0) {
      const eg = clamp(h / uB, 0, 1.1);
      const R = lerp(uB * 0.95, uB * 0.22, e) * (0.6 + 0.4 * eg);
      blob(halo, cx, cy, R, R, hA * (0.55 + 0.45 * e));
      const sq = clamp((t - (END - 0.176)) / 0.11);
      const hh = Math.max(h * (1 - e), uB * 0.012), rot = -Math.PI * 2.2 * e, s = hh / UC.h;
      if (hA < 1) { ctx.save(); ctx.translate(cx, cy); ctx.globalAlpha = sA * (1 - hA); ctx.drawImage(uSoft, -SPR.w / 2 * s, -SPR.h / 2 * s, SPR.w * s, SPR.h * s); ctx.restore(); }
      if (hA > 0) glyph(cx, cy, hh, rot, hA, 1 + 0.08 * sq, 1 - 0.12 * sq);
      // 커질 때: 점 옆에 한 번 반짝
      const glint = Math.sin(Math.PI * range(t, [0.34, 0.64]));
      spark(cx + h * 0.4, cy - h * 0.46, uB * 0.085 * glint, glint * (1 - e), 1);
      // 돌 때: 작은 별 셋이 같이 감겨 들어간다
      const spin = range(t, TURN), fade = Math.sin(Math.PI * clamp(spin * 1.05));
      for (let i = 0; i < 3; i++) {
        const a = rot * 1.25 + i * 2.094 - 0.5, r = uB * lerp(0.62, 0.08, spin);
        spark(cx + Math.cos(a) * r, cy + Math.sin(a) * r, uB * (0.05 - i * 0.008) * fade, fade, i === 0);
      }
    }
    ctx.globalAlpha = 1;
  }

  // 재생 전(포스터로 기다리는 동안) 준비: 쓰는 그림·그라데이션을 거의 안 보이게 한 번씩 그려 셰이더 컴파일과 첫 래스터를 끝낸다
  let used = false;
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  async function warm() {
    await baked;
    if (used) return;
    sky?.classList.add('c-ev__dusk--spin');
    paintClouds();
    cv.style.opacity = '0.012';
    for (const t of [0.12, 0.3, 0.45, 0.7]) { await frame(); if (used) break; draw(t); }
    await frame();
    cv.style.opacity = '';
    if (!used) ctx.clearRect(0, 0, W, H);
  }

  return {
    ready: () => !!ctx && !!light,
    warm,
    // base(장면 초)부터 END까지 그리고 캔버스를 숨긴다
    play(shell, base) {
      used = true;
      cv.style.opacity = '';
      sky?.classList.add('c-ev__dusk--spin');
      paintClouds();
      const off = shell.onFrame((now) => {
        const t = now - base;
        if (t >= END) { cv.width = cv.height = 0; cv.style.display = 'none'; off(); return; }
        if (t >= 0) draw(t);
      });
    },
    remove: () => { used = true; cv.remove(); clouds?.remove(); sky?.classList.remove('c-ev__dusk--spin'); },
  };
}
