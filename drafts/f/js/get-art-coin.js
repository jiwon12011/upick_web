// 다운로드 우측 3차 후보 ?getart=coin — 젤리 U 1위 트로피 코인(three). 스타일 css/get-art-coin.css, 연결 js/get-motion.js(쿼리일 때만 로드).
//   앞면 = 진주빛 메달 면 + 월계수·원형 각인 + 히어로와 같은 젤리 U(jelly-u.js 재사용, z만 눌러 양각) / 뒷면 = 브랜드 그라데이션 + WINNER · 앱 아이콘 · No.1
//   진입: 화면에 들어오면 회전하며 떨어져 두 번 튀고 착지 / 상시: 둥실 + 표면을 지나가는 빛 / 드래그: 좌우 회전(관성 → 스프링 복귀) / 탭·Enter·Space: 코인 토스
//   뒷면이 나오면 스토어 버튼에 짧은 하이라이트(.coin-cta-flash)
// 성능: 컨텍스트는 섹션이 한 화면 앞에 오면 만든다 · DPR ≤ 1.5 · 화면 밖·탭 숨김·오래 가만히 있으면 rAF 정지 · 리사이즈는 ResizeObserver
// reduced-motion: 앞면 한 프레임만 그리고, 탭하면 모션 없이 앞뒤 전환. three·WebGL 실패 = CSS 코인(정지 이미지, 클릭 시 앞뒤 전환)
import { createJellyU, U_SIZE, readBrandColors } from './jelly-u.js';

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.min.js';   // 히어로와 같은 URL → 같은 모듈 인스턴스·캐시
const ICON = '../../images/upick-app-icon.webp';
const JELLY_STILL = 'assets/img/jelly-u-still.webp';
const FONT = '"Pretendard Variable", Pretendard, system-ui, sans-serif';
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mark = (n) => { try { performance.mark(n); } catch {} };
const easeOutCubic =(p) => 1 - (1 - p) ** 3;
const easeInOutSine = (p) => -(Math.cos(Math.PI * p) - 1) / 2;

// 장면 치수(월드 유닛): 코인 반지름 1, 카메라 fov 30 · z 5.8 → 화면 반높이 ≈ 1.554(예전 6.4 · 1.715). 쉼 위치가 약간 아래(토스 머리 공간)
const R = 1, T = 0.15, REST_Y = -0.12, CAM_Z = 5.8;   // 5.8: 지름 ≈ 무대 64%(지구 80%와 비교 무게 맞춤, F-R2 P2-3). 토스 최고점 1.48 < 화면 반높이 1.554 → 안 잘림. CSS 포커스 원·바닥 그림자와 짝
const ENTRY_H = 2.9, ENTRY_DUR = 1.5, TOSS_H = 0.6, TOSS_DUR = 0.95;
const IDLE_SLEEP_MS = 12000;   // 이만큼 손대지 않으면 둥실을 잦아들게 하고 rAF를 멈춘다(보이면·만지면 다시 깨어남)

export function mount(sec) {
  const art = sec.querySelector('.get-art');
  if (!art || art.querySelector('.coin')) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // 원래 figure는 장식(aria-hidden)이다. 코인은 버튼이라 낭독 트리에 있어야 한다 → 속성을 뗀다(기존 장식 자식은 CSS display:none이라 낭독에도 안 잡힌다)
  art.removeAttribute('aria-hidden');

  const host = document.createElement('div');
  host.className = 'coin';
  host.innerHTML = `
    <span class="coin__floor" aria-hidden="true"></span>
    <button type="button" class="coin__btn" aria-label="코인 뒤집기" aria-describedby="coin-state"></button>
    <p class="coin__hint" aria-hidden="true"><span class="coin__hint-fine">끌어서 돌리고 · 눌러서 던지기</span><span class="coin__hint-coarse">밀어서 돌리고 · 탭해서 던지기</span></p>
    <span class="sr-only" id="coin-state" aria-live="polite"></span>`;
  art.append(host);
  const btn = host.querySelector('.coin__btn');
  const live = host.querySelector('#coin-state');

  // 앞/뒤가 바뀔 때 공통: 낭독 문구 + 뒷면이면 스토어 버튼 하이라이트
  let face = 0;   // 0 앞 · 1 뒤
  function setFace(f, { announce = true } = {}) {
    face = f;
    host.classList.toggle('is-back', f === 1);
    if (announce) live.textContent = f ? '뒷면: WINNER, 1위 UPICK 앱 아이콘' : '앞면: 젤리 U 1위 코인';
    if (f === 1) flashStores(sec);
  }

  // ---------- 폴백: CSS 코인(three·WebGL 실패) ----------
  function fallback() {
    if (host.classList.contains('is-fallback')) return;
    host.classList.add('is-fallback', 'is-ready');
    host.querySelector('.coin__gl')?.remove();
    btn.insertAdjacentHTML('afterbegin', `
      <span class="coin__css" aria-hidden="true">
        <span class="coin__css-face is-front"><img src="${JELLY_STILL}" width="523" height="640" alt="" decoding="async"></span>
        <span class="coin__css-face is-back"><b>WINNER</b><img src="${ICON}" width="240" height="240" alt="" decoding="async"><b>No.1</b></span>
      </span>`);
    btn.onclick = () => { host.classList.add('is-touched'); setFace(face ? 0 : 1); };
  }

  // 한 화면 앞에 오면 three를 받고 컨텍스트를 만든다(그 전엔 비용 0)
  if (!('IntersectionObserver' in window)) { boot(); return; }
  const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) { near.disconnect(); boot(); } }, { rootMargin: '100% 0px' });
  near.observe(host);

  async function boot() {
    let THREE;
    mark('coin:boot');
    try { THREE = await import(THREE_URL); } catch { fallback(); return; }
    mark('coin:three');
    let world;
    try { world = createWorld(THREE, host, btn, reduced); mark('coin:world'); } catch (err) { console.warn('[coin] WebGL 실패 → CSS 코인', err); fallback(); return; }
    if (!world) { fallback(); return; }
    world.onFace = (f) => setFace(f);
    world.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); world.sleep(); fallback(); });
    host.classList.add('is-ready');
  }
}

// 스토어 버튼 하이라이트(애니메이션은 CSS). 연속 토스면 다시 시작
function flashStores(sec) {
  sec.querySelectorAll('.c-get__btn').forEach((b) => {
    b.classList.remove('coin-cta-flash');
    void b.offsetWidth;   // 같은 클래스를 다시 붙여도 애니메이션이 처음부터 돌게
    b.classList.add('coin-cta-flash');
    clearTimeout(b._coinT);
    b._coinT = setTimeout(() => b.classList.remove('coin-cta-flash'), 1800);
  });
}

// ---------- 텍스처(2D 캔버스) ----------
function makeCanvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// 브랜드색 반사 환경: 위 = 흰 하늘 → 핑크 수평선 → 라벤더 → 아래 짙은 자두(금속 대비) + 소프트박스 몇 개. PMREM으로 굽는다(RoomEnvironment 대체: importmap이 없어 examples 모듈을 못 쓴다)
function makeEnv(THREE, renderer, cols) {
  const c = makeCanvas(512, 256), g = c.getContext('2d');
  const v = g.createLinearGradient(0, 0, 0, 256);
  v.addColorStop(0, '#ffffff'); v.addColorStop(0.32, '#ffe9f1'); v.addColorStop(0.5, cols[1]);
  v.addColorStop(0.62, cols[3]); v.addColorStop(0.8, '#5a2d66'); v.addColorStop(1, '#2a1636');
  g.fillStyle = v; g.fillRect(0, 0, 512, 256);
  const blob = (x, y, rx, ry, col, a) => {
    g.save(); g.translate(x, y); g.scale(rx, ry);
    const r = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    r.addColorStop(0, col); r.addColorStop(0.55, col); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalAlpha = a; g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore();
  };
  // 정면 반사는 u≈.75(x≈384) 근처를 본다 → 그 주변에 키 라이트, 돌릴 때 지나가도록 양옆에 띠
  blob(330, 70, 70, 34, '#ffffff', 1);
  blob(452, 96, 22, 60, '#ffffff', 0.95);
  blob(210, 90, 40, 50, '#ffffff', 0.8);
  blob(400, 160, 60, 24, cols[0], 0.9);
  blob(60, 130, 60, 40, cols[3], 0.8);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromEquirectangular(tex);
  tex.dispose(); pm.dispose();
  return rt;
}

// 원형 글자(위쪽 호, 시계 방향으로 읽힘)
function arcText(g, c, text, r, font, fill, track = 0) {
  g.save(); g.font = font; g.fillStyle = fill; g.textAlign = 'center'; g.textBaseline = 'middle';
  const ws = [...text].map((ch) => g.measureText(ch).width + track);
  const total = ws.reduce((s, w) => s + w, 0) - track;
  let acc = 0;
  [...text].forEach((ch, i) => {
    const a = -Math.PI / 2 - total / (2 * r) + (acc + (ws[i] - track) / 2) / r;
    acc += ws[i];
    g.save(); g.translate(c + Math.cos(a) * r, c + Math.sin(a) * r); g.rotate(a + Math.PI / 2); g.fillText(ch, 0, 0); g.restore();
  });
  g.restore();
}
// 월계수: 아래 가운데에서 양옆으로 올라가는 두 가지(잎 끝이 가지 끝을 향함)
function laurel(g, c, r, L, fill, span = 1.75, n = 9) {
  g.save(); g.fillStyle = fill; g.strokeStyle = fill; g.lineWidth = L * 0.12; g.lineCap = 'round';
  for (const s of [-1, 1]) {
    const a0 = Math.PI / 2 + s * 0.16, a1 = Math.PI / 2 + s * span;
    g.beginPath(); g.arc(c, c, r, Math.min(a0, a1), Math.max(a0, a1)); g.stroke();
    for (let i = 0; i < n; i++) {
      const a = a0 + s * (i + 0.5) * ((span - 0.16) / n);
      const px = c + Math.cos(a) * r, py = c + Math.sin(a) * r;
      const tan = a + s * Math.PI / 2, len = L * (1 - i * 0.035);
      for (const side of [-1, 1]) {
        const d = tan + side * 0.62;
        g.beginPath();
        g.ellipse(px + Math.cos(d) * len * 0.85, py + Math.sin(d) * len * 0.85, len, len * 0.36, d, 0, TAU);
        g.fill();
      }
    }
    // 가지 끝 잎 하나
    const ae = a1 + s * 0.02, ex = c + Math.cos(ae) * r, ey = c + Math.sin(ae) * r, td = ae + s * Math.PI / 2;
    g.beginPath(); g.ellipse(ex + Math.cos(td) * L * 0.8, ey + Math.sin(td) * L * 0.8, L * 0.9, L * 0.32, td, 0, TAU); g.fill();
  }
  g.restore();
}
function rays(g, c, r, n, style) {
  g.save(); g.fillStyle = style;
  for (let i = 0; i < n; i += 2) {
    const a = (i / n) * TAU, b = ((i + 1) / n) * TAU;
    g.beginPath(); g.moveTo(c, c); g.arc(c, c, r, a, b); g.closePath(); g.fill();
  }
  g.restore();
}
function ring(g, c, r, w, style, dash) {
  g.save(); g.strokeStyle = style; g.lineWidth = w; if (dash) g.setLineDash(dash);
  g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke(); g.restore();
}
function brandLinear(g, S, cols, x0 = 0, y0 = 0, x1 = S, y1 = S) {
  const lg = g.createLinearGradient(x0, y0, x1, y1);
  [0, 0.38, 0.7, 1].forEach((o, i) => lg.addColorStop(o, cols[i]));
  return lg;
}

const S = 1024, C = S / 2;
// 앞면: mode 'color' = 색 / 'bump' = 흑백 높이(흰 = 솟음)
function paintFront(g, cols, mode) {
  const bump = mode === 'bump';
  g.clearRect(0, 0, S, S);
  if (bump) { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); }
  else {
    const rg = g.createRadialGradient(C * 0.8, C * 0.7, 0, C, C, C);
    rg.addColorStop(0, '#fffafc'); rg.addColorStop(0.62, '#ffe6f0'); rg.addColorStop(1, '#f6c3da');
    g.fillStyle = rg; g.fillRect(0, 0, S, S);
  }
  rays(g, C, C, 96, bump ? 'rgba(255,255,255,.18)' : 'rgba(233,106,180,.05)');
  const ink = bump ? '#fff' : brandLinear(g, S, cols);
  ring(g, C, C * 0.93, 10, ink);
  ring(g, C, C * 0.735, 5, ink);
  ring(g, C, C * 0.7, 6, bump ? 'rgba(255,255,255,.7)' : 'rgba(185,155,242,.55)', [2, 14]);
  arcText(g, C, "UPICK  ·  FAN'S No.1 PICK  ·  EST. 2021", C * 0.835, `850 64px ${FONT}`, bump ? '#fff' : '#a8336f', 7);
  laurel(g, C, C * 0.6, 34, bump ? '#fff' : brandLinear(g, S, cols, 0, S, S, 0), 1.55, 8);
  // 아래 가운데 작은 별
  star(g, C, C * 1.66, 26, bump ? '#fff' : cols[1]);
}
function paintBack(g, cols, mode, icon) {
  const bump = mode === 'bump';
  g.clearRect(0, 0, S, S);
  if (bump) { g.fillStyle = '#000'; g.fillRect(0, 0, S, S); }
  else {
    g.fillStyle = brandLinear(g, S, cols, 0, 0, S, S); g.fillRect(0, 0, S, S);
    const sh = g.createRadialGradient(C * 0.6, C * 0.45, 0, C * 0.6, C * 0.45, C * 1.1);
    sh.addColorStop(0, 'rgba(255,255,255,.38)'); sh.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sh; g.fillRect(0, 0, S, S);
  }
  rays(g, C, C, 96, bump ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.07)');
  const ink = bump ? '#fff' : 'rgba(255,255,255,.92)';
  ring(g, C, C * 0.93, 10, ink);
  ring(g, C, C * 0.735, 5, ink);
  arcText(g, C, '★  No.1 FAN PICK  ★', C * 0.835, `850 62px ${FONT}`, ink, 8);
  laurel(g, C, C * 0.6, 30, bump ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.55)', 1.25, 6);
  g.save(); g.fillStyle = bump ? '#fff' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  if (!bump) { g.shadowColor = 'rgba(110,30,80,.35)'; g.shadowBlur = 18; g.shadowOffsetY = 6; }
  g.font = `900 104px ${FONT}`;
  if ('letterSpacing' in g) g.letterSpacing = '10px';
  g.fillText('WINNER', C + 5, C - 150);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.font = `900 92px ${FONT}`;
  g.fillText('No.1', C, C + 250);
  g.restore();
  // 앱 아이콘(둥근 사각 + 흰 테두리). 아직 안 왔으면 흰 판만
  const s = 230, x = C - s / 2, y = C - s / 2 + 18, rr = s * 0.23;
  g.save();
  if (!bump) { g.shadowColor = 'rgba(110,30,80,.4)'; g.shadowBlur = 30; g.shadowOffsetY = 10; }
  g.fillStyle = '#fff'; roundRect(g, x - 12, y - 12, s + 24, s + 24, rr + 10); g.fill();
  g.restore();
  if (!bump && icon) { g.save(); roundRect(g, x, y, s, s, rr); g.clip(); g.drawImage(icon, x, y, s, s); g.restore(); }
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
function star(g, x, y, r, fill) {
  g.save(); g.fillStyle = fill; g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath(); g.fill(); g.restore();
}
// 옆면 톱니(밀링) 높이맵
function paintMill() {
  const c = makeCanvas(1024, 8), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 8); g.fillStyle = '#fff';
  for (let i = 0; i < 1024; i += 8) g.fillRect(i, 0, 4, 8);
  return c;
}

// 표면을 지나가는 빛 띠: 표준 재질에 붙이는 셰이더 조각(코인 로컬 xy 기준 사선 띠)
function addSweep(mat, uni, k = 0.4) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uSweep = uni;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSw;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSw = position.xy;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uSweep;\nvarying vec2 vSw;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float swd = (vSw.x * 0.78 + vSw.y * 0.62 - uSweep) / 0.16;
        gl_FragColor.rgb += vec3(1.0, 0.97, 0.98) * exp(-swd * swd) * ${k.toFixed(2)};`);
  };
}

// ---------- 3D 월드 ----------
function createWorld(THREE, host, btn, reduced) {
  const canvas = document.createElement('canvas');
  canvas.className = 'coin__gl';
  const glOpts = { alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' };
  const gl = canvas.getContext('webgl2', glOpts) || canvas.getContext('webgl', glOpts);
  if (!gl) return null;
  btn.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, alpha: true });
  renderer.setClearColor(0x000000, 0);
  const cols = readBrandColors();
  const coarse = matchMedia('(pointer: coarse)').matches;

  const scene = new THREE.Scene();
  const env = makeEnv(THREE, renderer, cols);
  scene.environment = env.texture;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(0, 0, CAM_Z);
  const key = new THREE.DirectionalLight(0xffffff, 0.9); key.position.set(-2, 3, 4); scene.add(key);

  // 텍스처
  const mkTex = (cnv, srgb = true) => { const t = new THREE.CanvasTexture(cnv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const cv = { fc: makeCanvas(S), fb: makeCanvas(S), bc: makeCanvas(S), bb: makeCanvas(S) };
  const tex = { fc: mkTex(cv.fc), fb: mkTex(cv.fb, false), bc: mkTex(cv.bc), bb: mkTex(cv.bb, false) };
  let icon = null;
  function paint() {
    paintFront(cv.fc.getContext('2d'), cols, 'color'); paintFront(cv.fb.getContext('2d'), cols, 'bump');
    paintBack(cv.bc.getContext('2d'), cols, 'color', icon); paintBack(cv.bb.getContext('2d'), cols, 'bump', icon);
    Object.values(tex).forEach((t) => { t.needsUpdate = true; });
    requestFrame();
  }

  const sweep = { value: -3 };
  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xffd6e6, metalness: 1, roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.15,
    iridescence: 0.55, iridescenceIOR: 1.5, envMapIntensity: 1.2,
  });
  addSweep(chrome, sweep, 0.35);
  const mill = new THREE.CanvasTexture(paintMill());
  const sideMat = chrome.clone();
  sideMat.bumpMap = mill; sideMat.bumpScale = 3; sideMat.iridescence = 0;   // 옆면은 얇아 무지개 막이 안 보인다 → 셰이더 비용만 덜기
  addSweep(sideMat, sweep, 0.3);
  // 금속감은 테두리·옆면이 맡고, 면은 클리어코트 에나멜(금속을 올리면 핑크 반사가 섞여 색이 탁해졌다)
  const faceOpts = { metalness: 0.12, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1, bumpScale: 2.2 };
  const frontMat = new THREE.MeshPhysicalMaterial({ ...faceOpts, map: tex.fc, bumpMap: tex.fb });
  const backMat = new THREE.MeshPhysicalMaterial({ ...faceOpts, map: tex.bc, bumpMap: tex.bb, metalness: 0.18 });
  addSweep(frontMat, sweep, 0.42); addSweep(backMat, sweep, 0.42);

  // 지오메트리: 옆면(축 z) + 양면 테두리 링 + 오목한 원판 두 장
  const geos = [];
  const G = (g) => { geos.push(g); return g; };
  const sideGeo = G(new THREE.CylinderGeometry(R, R, T, 128, 1, true)); sideGeo.rotateX(Math.PI / 2);
  const rimGeo = G(new THREE.TorusGeometry(R - 0.05, 0.05, 18, 128));
  const faceGeo = G(new THREE.CircleGeometry(R - 0.06, 128));
  const coin = new THREE.Group();
  coin.add(new THREE.Mesh(sideGeo, sideMat));
  const rimF = new THREE.Mesh(rimGeo, chrome); rimF.position.z = T / 2 - 0.01; coin.add(rimF);
  const rimB = new THREE.Mesh(rimGeo, chrome); rimB.position.z = -T / 2 + 0.01; coin.add(rimB);
  const front = new THREE.Mesh(faceGeo, frontMat); front.position.z = T / 2 - 0.012; coin.add(front);
  // 뒷면은 x축으로 뒤집어 둔다 → 코인을 x축으로 π 토스하면 똑바로 보인다
  const back = new THREE.Mesh(faceGeo, backMat); back.position.z = -T / 2 + 0.012; back.rotation.x = Math.PI; coin.add(back);

  // 젤리 U 양각(히어로와 같은 모듈·셰이더). z만 눌러 메달 위 부조처럼
  const ju = createJellyU(THREE, { coarse, colors: cols });
  const us = 1.04 / U_SIZE.h;
  ju.holder.scale.set(us, us, us * 0.5);
  ju.holder.position.set(0, -0.02, T / 2 + 0.005);
  ju.tilt.rotation.set(0, 0, -0.1);
  ju.uniforms.uBreath.value = 0.5;
  coin.add(ju.holder);

  // 계층: root(위치·둥실·흔들림·호버 기울기) → yawG(드래그 회전) → flipG(토스 회전) → coin
  const root = new THREE.Group(), yawG = new THREE.Group(), flipG = new THREE.Group();
  flipG.add(coin); yawG.add(flipG); root.add(yawG); scene.add(root);
  if (!reduced) root.position.y = ENTRY_H + 2;   // 진입 전엔 화면 위(빈 무대)

  // ---------- 상태 ----------
  const st = {
    phase: reduced ? 'rest' : 'waiting',   // waiting(진입 전, 화면 위) → entry → rest
    t: 0, entryT: 0, tossT: -1, flipFrom: 0, flipTo: 0, face: 0,
    yaw: 0, yawV: 0, yawTarget: 0, spinning: false,
    wob: 0, wobV: 0, idle: 1, idleTo: 1, lastTouch: performance.now(),
    hx: 0, hy: 0, tx: 0, ty: 0,
  };
  const world = { canvas, onFace: null, sleep };

  // ---------- 크기 ----------
  let W = 0;
  function resize() {
    const r = host.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (w === W && camera.aspect === w / h) return;
    W = w;
    const pr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setDrawingBufferSize(w, h, pr);   // CSS 크기는 CSS(.coin__gl 100%)가 맡는다
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderOnce();
  }
  const ro = new ResizeObserver(() => resize());
  ro.observe(host);

  // ---------- 루프 ----------
  let raf = 0, last = 0, visible = false;
  function requestFrame() {
    if (reduced) { renderOnce(); return; }
    if (raf || !visible || document.hidden) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  }
  function sleep() { cancelAnimationFrame(raf); raf = 0; }
  function wake() { st.lastTouch = performance.now(); st.idleTo = 1; requestFrame(); }

  function renderOnce() {
    if (reduced) applyStatic();
    renderer.render(scene, camera);
  }
  function applyStatic() {
    root.position.set(0, REST_Y, 0); root.rotation.set(0, 0, 0);
    yawG.rotation.y = 0.32;   // 정지 프레임도 3/4 각도(두께·테두리가 보이게)
    flipG.rotation.x = st.face * Math.PI;
    sweep.value = -3;
    host.style.setProperty('--lift', '0');
  }

  function tick(now) {
    raf = 0;
    const dt = Math.min(0.033, (now - last) / 1000); last = now;
    st.t += dt;
    let y = 0, flip = flipG.rotation.x, busy = false;

    // 진입: 위에서 회전하며 떨어져 두 번 튀고 착지
    if (st.phase === 'entry') {
      busy = true;
      st.entryT += dt;
      const e = clamp(st.entryT / ENTRY_DUR);
      y = ENTRY_H * landCurve(e);
      st.yaw = (4 * Math.PI + 0.5) * (1 - easeOutCubic(clamp(e / 0.78)));
      st.yawV = 0;
      flip = -1.1 * (1 - easeOutCubic(clamp(e / 0.6)));
      // 바닥에 닿는 순간 젤리 출렁
      if (st.hit0 === undefined && e >= 0.55) { st.hit0 = true; kick(1); }
      if (st.hit1 === undefined && e >= 0.82) { st.hit1 = true; kick(0.45); }
      if (e >= 1) { st.phase = 'rest'; st.sweepAt = st.t; st.lastTouch = now; }
    }

    // 토스: 포물선 + x축 1.5바퀴(앞↔뒤)
    if (st.tossT >= 0) {
      busy = true;
      st.tossT += dt;
      const p = clamp(st.tossT / TOSS_DUR);
      y = TOSS_H * 4 * p * (1 - p);
      flip = st.flipFrom + (st.flipTo - st.flipFrom) * easeInOutSine(p);
      if (p >= 1) {
        st.tossT = -1; flip = st.flipTo;
        st.face = st.face ? 0 : 1;
        kick(0.9); st.sweepAt = st.t;
        world.onFace?.(st.face);
      }
    }
    if (st.phase !== 'waiting') flipG.rotation.x = flip;

    // 드래그 회전: 놓으면 관성 → 느려지면 가장 가까운 바른 면(2π 배수)으로 스프링 복귀. 쉴 때는 목표가 좌우로 살짝 흔들린다(3/4 뷰)
    if (st.phase === 'rest' && !st.dragging) {
      if (st.spinning && Math.abs(st.yawV) > 3.2) {
        st.yawV *= Math.exp(-dt * 1.4);
        st.yaw += st.yawV * dt;
      } else {
        if (st.spinning) { st.spinning = false; st.yawTarget = Math.round(st.yaw / TAU) * TAU; }
        const target = st.yawTarget + (Math.sin(st.t * 0.55) * 0.34 + 0.12) * st.idle + st.hx * 0.3;
        const a = -38 * (st.yaw - target) - 7.5 * st.yawV;
        st.yawV += a * dt; st.yaw += st.yawV * dt;
      }
    }
    yawG.rotation.y = st.yaw;

    // 젤리 출렁(스프링) + 회전 속도만큼 U가 쏠린다
    st.wobV += (-120 * st.wob - 7 * st.wobV) * dt; st.wob += st.wobV * dt;
    const U = ju.uniforms;
    U.uTime.value = st.t;
    U.uWob.value = clamp(Math.abs(st.wob), 0, 1.2);
    U.uSway.value = U.uSway.value + (clamp(-st.yawV * 0.035, -0.35, 0.35) - U.uSway.value) * Math.min(1, dt * 10);

    // 둥실·호버 기울기·잔여 휴식
    st.idle += (st.idleTo - st.idle) * Math.min(1, dt * 1.6);
    st.tx += (st.hy * 0.22 - st.tx) * Math.min(1, dt * 6);
    const float = Math.sin(st.t * 1.25) * 0.05 * st.idle;
    root.position.y = (st.phase === 'waiting' ? ENTRY_H + 2 : REST_Y + y + float);
    root.rotation.x = st.tx + Math.sin(st.t * 0.8) * 0.05 * st.idle;
    root.rotation.z = Math.sin(st.t * 0.95) * 0.05 * st.idle;

    // 빛 띠: 착지·토스 직후 한 번 + 쉴 때 5.5초마다(-2.2 → 2.2를 1.4초에)
    const since = st.t - (st.sweepAt ?? -99);
    const cyc = since < 1.4 ? since : (st.t % 5.5);
    sweep.value = cyc < 1.4 ? -2.2 + (cyc / 1.4) * 4.4 : -3;

    // 그림자: 높이(0..1)를 CSS 변수로
    const lift = st.phase === 'waiting' ? 1 : clamp((y + float + 0.05) / 1.2);
    host.style.setProperty('--lift', lift.toFixed(3));

    renderer.render(scene, camera);

    // 오래 가만히 있으면 둥실을 잦아들게 한 뒤 멈춘다
    if (!busy && !st.dragging && now - st.lastTouch > IDLE_SLEEP_MS) st.idleTo = 0;
    const settled = !busy && !st.dragging && st.idle < 0.002 && Math.abs(st.yawV) < 0.002 && Math.abs(st.wob) < 0.002 && sweep.value === -3;
    if (st.phase === 'waiting' || settled) return;   // waiting은 진입 신호로 다시 깨운다
    raf = requestAnimationFrame(tick);
  }
  function kick(k) { st.wobV += 9 * k; }
  // 진입 낙하 곡선(1 = 출발 높이): 떨어짐 → 큰 튐 → 작은 튐
  function landCurve(e) {
    if (e < 0.55) { const p = e / 0.55; return 1 - p * p; }
    if (e < 0.82) { const p = (e - 0.55) / 0.27; return 0.13 * 4 * p * (1 - p); }
    if (e < 1) { const p = (e - 0.82) / 0.18; return 0.035 * 4 * p * (1 - p); }
    return 0;
  }

  // ---------- 동작 ----------
  function toss() {
    if (reduced) {   // 모션 없이 앞뒤만
      host.classList.add('is-touched'); st.face = st.face ? 0 : 1; renderOnce(); world.onFace?.(st.face); return;
    }
    if (st.phase !== 'rest' || st.tossT >= 0) return;
    host.classList.add('is-touched');
    st.flipFrom = flipG.rotation.x;
    st.flipTo = st.flipFrom + 3 * Math.PI;   // 1.5바퀴 → 면이 바뀐다
    st.tossT = 0;
    st.spinning = false; st.yawTarget = Math.round(st.yaw / TAU) * TAU;
    kick(0.5);
    wake();
  }

  // 포인터: 가로 드래그 = 회전, 짧은 탭 = click(토스). 세로 스크롤은 touch-action: pan-y로 브라우저에 맡긴다
  let drag = null, eatClick = false;
  btn.addEventListener('pointerdown', (e) => {
    eatClick = false;
    if (reduced || e.button !== 0 || st.phase !== 'rest') return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, t: performance.now(), moved: false };
    wake();
  });
  btn.addEventListener('pointermove', (e) => {
    if (!drag) {   // 마우스 호버: 커서 쪽으로 살짝 기울기
      if (e.pointerType === 'mouse' && !reduced) {
        const r = host.getBoundingClientRect();
        st.hx = clamp((e.clientX - r.left) / r.width * 2 - 1, -1, 1);
        st.hy = clamp((e.clientY - r.top) / r.height * 2 - 1, -1, 1);
        wake();
      }
      return;
    }
    if (e.pointerId !== drag.id) return;
    const now = performance.now();
    if (!drag.moved) {
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
      drag.moved = true; st.dragging = true; st.spinning = false;
      host.classList.add('is-dragging', 'is-touched');
      try { btn.setPointerCapture(drag.id); } catch {}
    }
    const k = TAU / (Math.max(W, 240) * 1.1);   // 폭의 1.1배를 끌면 한 바퀴
    const d = (e.clientX - drag.x) * k, dtt = Math.max(1, now - drag.t) / 1000;
    st.yaw += d;
    st.yawV = st.yawV * 0.5 + (d / dtt) * 0.5;
    drag.x = e.clientX; drag.t = now;
    st.lastTouch = now;
  });
  const endDrag = (e) => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    if (drag.moved) {
      eatClick = true;   // 끌기 뒤에 따라오는 click은 토스가 아니다
      st.dragging = false; st.spinning = true;
      if (performance.now() - drag.t > 80) st.yawV = 0;   // 멈췄다 놓으면 관성 없음
      host.classList.remove('is-dragging');
    }
    drag = null;
    wake();
  };
  btn.addEventListener('pointerup', endDrag);
  btn.addEventListener('pointercancel', (e) => { endDrag(e); eatClick = false; });
  btn.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !drag) { st.hx = 0; st.hy = 0; } });
  btn.addEventListener('click', () => { if (eatClick) { eatClick = false; return; } toss(); });
  btn.addEventListener('focus', wake);

  // 보이면 깨우고(첫 등장 = 진입 연출), 안 보이면 멈춘다
  const vis = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!visible) { sleep(); return; }
    if (st.phase === 'waiting' && e.intersectionRatio >= 0.3) { st.phase = 'entry'; st.entryT = 0; }
    wake();
  }, { threshold: [0, 0.3] });
  document.addEventListener('visibilitychange', () => { if (document.hidden) sleep(); else if (visible) wake(); });

  // 글꼴·아이콘이 오면 텍스처를 다시 칠한다
  paint();
  const img = new Image(); img.decoding = 'async'; img.src = ICON;
  img.decode().then(() => { icon = img; paint(); }).catch(() => {});
  document.fonts?.load(`900 100px ${FONT}`, 'WINNER No.1 UPICK').then(paint).catch(() => {});

  resize();
  if (reduced) { applyStatic(); renderOnce(); }
  // 셰이더를 먼저 컴파일하고(가능하면 KHR_parallel_shader_compile로 메인 스레드를 막지 않게) 그 뒤에 진입을 건다 → 진입 첫 프레임이 끊기지 않는다
  const compiled = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
  compiled.catch(() => {}).then(() => { mark('coin:compiled'); vis.observe(host); });
  world.toss = toss;
  host._coin = { st, renderOnce, toss };   // 디버그(콘솔에서 상태 확인)
  return world;
}
