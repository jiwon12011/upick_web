#!/usr/bin/env node
/* 꾸밈요소 스프라이트 굽기 — .c-flow 스크롤 구간용 (WebGL 컨텍스트를 페이지에 더 띄우지 않으려고 미리 렌더)
 *
 * 사용:
 *   node drafts/c-jelly/tools/bake-decor.cjs \
 *     --jam   ~/Downloads/UPICK_Blue_Pink_Jam_3D_Matte.html \
 *     --crown ~/Downloads/UPICK_Jelly_Crown_Badge_3D.html \
 *     [--out drafts/c-jelly/assets/decor] [--size 256] [--max-kb 120] [--keep-png]
 *
 * 원리
 *  - 원본 HTML은 수정하지 않는다. 셰이더/메시 코드는 원본에서 그대로 뽑아 빈 페이지(헤드리스 Chrome)에서 다시 그린다.
 *    · 잼: 원본 <script>의 VERTEX/FRAGMENT 템플릿 문자열을 정규식으로 추출. UV 구 메시(72×44)는 원본과 같은 식으로 재구성.
 *    · 왕관: 원본에 있는 QA 분기(typeof document==='undefined' → globalThis.BADGE)를 이용해 VERT/FRAG/makeMesh/themes를 그대로 받음.
 *  - 라벤더 잼은 블루잼(pink=0)의 색 상수만 여기서 문자열 치환한다(원본이 바뀌어 치환 대상이 없으면 즉시 실패).
 *  - 각 프레임은 2배 크기로 렌더(MSAA) 후 2D 캔버스로 축소 → 가장자리 알파가 부드럽다. 드롭섀도는 굽지 않는다(CSS 몫).
 *  - 가로 스트립 PNG → cwebp(알파)로 품질을 낮춰가며 --max-kb 이하가 되는 가장 높은 품질을 고른다.
 *  - 메타는 decor.json 하나에 모은다.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const { execFileSync } = require('child_process');
const { createRequire } = require('module');

const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

/* ---------- 인자 ---------- */
function args() {
  const a = process.argv.slice(2), o = { out: path.resolve(__dirname, '../assets/decor'), size: 256, maxKb: 120, keepPng: false };
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    if (k === '--jam') o.jam = a[++i];
    else if (k === '--crown') o.crown = a[++i];
    else if (k === '--out') o.out = a[++i];
    else if (k === '--size') o.size = +a[++i];
    else if (k === '--max-kb') o.maxKb = +a[++i];
    else if (k === '--keep-png') o.keepPng = true;
    else throw Error(`알 수 없는 인자: ${k}`);
  }
  if (!o.jam || !o.crown) throw Error('--jam <잼 html> --crown <왕관 html> 둘 다 필요');
  o.jam = path.resolve(o.jam.replace(/^~/, os.homedir()));
  o.crown = path.resolve(o.crown.replace(/^~/, os.homedir()));
  o.out = path.resolve(o.out);
  return o;
}

/* 레포에 package.json이 없어서 puppeteer는 환경변수 → 일반 resolve → 형제 프로젝트 순으로 찾는다 */
function loadPuppeteer() {
  const tries = [process.env.PUPPETEER_MODULE, 'puppeteer-core', 'puppeteer',
    path.join(os.homedir(), 'upick-motion-studio/node_modules/puppeteer')].filter(Boolean);
  for (const t of tries) { try { return createRequire(__filename)(t); } catch {} }
  throw Error('puppeteer를 찾지 못함. PUPPETEER_MODULE=/절대경로/node_modules/puppeteer 로 지정');
}

/* ---------- 원본에서 셰이더 추출 ---------- */
function jamSource(file) {
  const html = fs.readFileSync(file, 'utf8');
  const grab = (type) => {
    const m = html.match(new RegExp(`shader\\(gl\\.${type},\`([\\s\\S]*?)\`\\)`));
    if (!m) throw Error(`잼 원본에서 ${type} 셰이더를 찾지 못함 — 원본 구조가 바뀜`);
    return m[1];
  };
  return { vert: grab('VERTEX_SHADER'), frag: grab('FRAGMENT_SHADER') };
}

/* 블루(pink=0) 쪽 색 상수 → 라벤더. 우리 팔레트 피치→핑크→라벤더의 끝단(#cbaaff 계열, 매트라 채도는 한 톤 낮춤) */
const LAVENDER = [
  ['vec3(.325,.420,.68)', 'vec3(.455,.355,.665)'],  // shade(그늘 쪽 안료)
  ['vec3(.58,.69,.916)',  'vec3(.765,.665,.945)'],  // body(밝은 쪽 안료)
  ['vec3(.76,.80,.90)',   'vec3(.86,.80,.93)'],     // 하트 프린트 그늘 쪽
];
function tintLavender(frag) {
  for (const [from, to] of LAVENDER) {
    if (!frag.includes(from)) throw Error(`라벤더 치환 대상 없음: ${from}`);
    frag = frag.replace(from, to);
  }
  return frag;
}

function crownScript(file) {
  const html = fs.readFileSync(file, 'utf8');
  const s = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).find(t => t.includes('globalThis.BADGE'));
  if (!s) throw Error('왕관 원본에서 BADGE QA 분기를 찾지 못함 — 원본 구조가 바뀜');
  return s;
}

/* ---------- 브라우저 안에서 도는 렌더러 ---------- */
// spec: {kind:'jam'|'crown', size, frames:[{...angles}], ...}; 반환: 스트립 PNG dataURL + 알파 bbox
function browserBake(spec) {
  const SS = 2, S = spec.size, R = S * SS;
  const gpu = document.createElement('canvas'); gpu.width = gpu.height = R;
  const gl = gpu.getContext('webgl', { alpha: true, premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: true, depth: true });
  if (!gl) throw Error('WebGL 없음');
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, spec.vert)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, spec.frag));
  gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const U = n => gl.getUniformLocation(prog, n);
  let count;
  if (spec.kind === 'jam') {
    // 원본과 동일한 닫힌 UV 구
    const slices = 72, rings = 44, v = [], ix = [];
    for (let j = 0; j <= rings; j++) { const t = j * Math.PI / rings, s = Math.sin(t);
      for (let i = 0; i <= slices; i++) { const a = i * 2 * Math.PI / slices; v.push(s * Math.cos(a), Math.cos(t), s * Math.sin(a)); } }
    for (let j = 0; j < rings; j++) for (let i = 0; i < slices; i++) { const a = j * (slices + 1) + i, b = a + slices + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 0, 0);
    count = ix.length;
    gl.uniform1f(U('pink'), spec.pink);
  } else {
    const B = globalThis.BADGE, { v, ix } = B.makeMesh();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    for (const [k, n, off] of [['aPosition', 3, 0], ['aNormal', 3, 12], ['aRim', 1, 24]]) {
      const l = gl.getAttribLocation(prog, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 28, off); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    count = ix.length;
    const t = B.themes[spec.theme];
    gl.uniform3fv(U('uLight'), t.light); gl.uniform3fv(U('uTint'), t.tint); gl.uniform3fv(U('uEdge'), t.edge);
    gl.uniform2f(U('uFit'), spec.fit, spec.fit);
    gl.depthFunc(gl.LEQUAL);
  }
  gl.enable(gl.DEPTH_TEST); gl.clearColor(0, 0, 0, 0); gl.viewport(0, 0, R, R);

  const strip = document.createElement('canvas'); strip.width = S * spec.frames.length; strip.height = S;
  const ctx = strip.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  spec.frames.forEach((f, k) => {
    if (spec.kind === 'jam') { gl.uniform1f(U('yaw'), f.yaw); gl.uniform1f(U('pitch'), f.pitch); }
    else gl.uniform3f(U('uAngles'), f.pitch, f.yaw, f.roll);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
    ctx.drawImage(gpu, 0, 0, R, R, k * S, 0, S, S);  // 2배 → 1배 다운샘플
  });
  // 전 프레임 합친 알파 bbox(프레임 로컬 좌표) — 잘림/여백 점검용
  const d = ctx.getImageData(0, 0, strip.width, S).data; let x0 = S, y0 = S, x1 = -1, y1 = -1;
  for (let y = 0; y < S; y++) for (let x = 0; x < strip.width; x++) if (d[(y * strip.width + x) * 4 + 3] > 8) {
    const lx = x % S; if (lx < x0) x0 = lx; if (lx > x1) x1 = lx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { png: strip.toDataURL('image/png'), bbox: [x0, y0, x1, y1] };
}

/* ---------- 프레임 각도 ---------- */
const TAU = Math.PI * 2, deg = d => d * Math.PI / 180;
const turn = (n, fn) => Array.from({ length: n }, (_, k) => fn(k * TAU / n));  // 0..n-1, 마지막→첫 프레임이 이음매 없이 이어짐

function plans(o, jam, crown) {
  const N = 24;
  // 원본 갤러리 정지 자세(핑크 yaw .29 / pitch .11)를 기준으로 한 바퀴.
  // yaw: 세로축 회전 = 좌우로 굴러가는 모습, pitch: 가로축 회전 = 위아래로 굴러가는 모습(세로 스크롤 흐름엔 이쪽이 자연스러움)
  const jamFrames = {
    yaw:   turn(N, a => ({ yaw: .29 + a, pitch: .11 })),
    pitch: turn(N, a => ({ yaw: .29, pitch: .11 + a })),
  };
  const pinkFrag = jam.frag, lavFrag = tintLavender(jam.frag);
  // 왕관: 정면 중심 yaw ±30°, 12프레임. 각도를 코사인 분포로 뽑아 steps()로 왕복(alternate)만 돌려도 끝에서 감속하는 사인 흔들림이 된다.
  // 잼 흔들림(주인공 소품): 원본 갤러리 정지 자세 기준 yaw ±35° 왕복. 하트 프린트가 항상 앞면에 남는다.
  // 코사인 간격 → CSS steps() alternate만으로 끝에서 감속하는 흔들림. DPR2·220px까지 선명하게 512px로 굽는다.
  const S = 15, sway = (yaw, pitch) => Array.from({ length: S }, (_, k) => ({ yaw: yaw - deg(35) * Math.cos(Math.PI * k / (S - 1)), pitch }));
  const M = 12;
  const crownFrames = Array.from({ length: M }, (_, k) => ({ pitch: .2, roll: .1, yaw: -deg(30) * Math.cos(Math.PI * k / (M - 1)) }));
  return [
    // 원본 색 그대로(블루 = pink 0, 라벤더 치환 없음). 정지 자세: 블루 yaw -.22/pitch -.10, 핑크 .29/.11(원본 views 초기값)
    { name: 'jam-pink-sway',   kind: 'jam', vert: jam.vert, frag: pinkFrag, pink: 1, frames: sway(.29, .11),  loop: 'pingpong', axis: 'yaw±35°', size: 512, maxKb: 240 },
    { name: 'jam-blue-sway',   kind: 'jam', vert: jam.vert, frag: jam.frag, pink: 0, frames: sway(-.22, -.10), loop: 'pingpong', axis: 'yaw±35°', size: 512, maxKb: 240 },
    // fit: 원본은 .73(스테이지 여백 포함). ±30° + 원근 확대까지 프레임에 들어오는 최대치로 키움(bbox 로그로 확인)
    { name: 'crown-apricot',   kind: 'crown', theme: 0, fit: .86, frames: crownFrames, loop: 'pingpong', axis: 'yaw±30°' },
  ].map(p => ({ ...p, size: p.size || o.size, maxKb: p.maxKb || o.maxKb, crownScript: p.kind === 'crown' ? crown : null }));
}

/* ---------- webp 인코딩: 용량 상한 안에서 최고 품질 ---------- */
function encode(png, webp, maxKb) {
  let pick = null;
  for (const q of [90, 85, 80, 75, 70, 65, 60, 55, 50]) {
    execFileSync('cwebp', ['-quiet', '-q', String(q), '-alpha_q', '100', '-m', '6', '-sharp_yuv', '-exact', png, '-o', webp]);
    const kb = fs.statSync(webp).size / 1024;
    pick = { q, kb };
    if (kb <= maxKb) break;
  }
  return pick;
}

/* ---------- main ---------- */
(async () => {
  const o = args();
  const jam = jamSource(o.jam), crown = crownScript(o.crown);
  fs.mkdirSync(o.out, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bake-decor-'));
  const puppeteer = loadPuppeteer();
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=metal', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const meta = { generatedBy: 'tools/bake-decor.cjs', sources: { jam: path.basename(o.jam), crown: path.basename(o.crown) }, sprites: {} };
  try {
    const page = await browser.newPage();
    await page.goto('about:blank');
    for (const p of plans(o, jam, crown)) {
      if (p.crownScript) {
        // QA 분기를 타도록 document를 가린 채 원본 스크립트 실행 → globalThis.BADGE
        await page.evaluate(src => { new Function('document', src)(undefined); if (!globalThis.BADGE) throw Error('BADGE 없음'); },
          p.crownScript);
        const B = await page.evaluate(() => ({ VERT: BADGE.VERT, FRAG: BADGE.FRAG }));
        p.vert = B.VERT; p.frag = B.FRAG;
      }
      const { crownScript: _, maxKb: __, ...spec } = p;
      const r = await page.evaluate(browserBake, spec);
      const png = path.join(tmp, `${p.name}.png`), webp = path.join(o.out, `${p.name}.webp`);
      fs.writeFileSync(png, Buffer.from(r.png.split(',')[1], 'base64'));
      const enc = encode(png, webp, p.maxKb);
      if (o.keepPng) fs.copyFileSync(png, path.join(o.out, `${p.name}.png`));
      const [x0, y0, x1, y1] = r.bbox, S = p.size;
      if (x0 <= 0 || y0 <= 0 || x1 >= S - 1 || y1 >= S - 1) console.warn(`  ! ${p.name}: 프레임 가장자리에 닿음(잘림 가능) bbox=${r.bbox}`);
      meta.sprites[p.name] = { file: `${p.name}.webp`, frames: p.frames.length, frameW: S, frameH: S,
        stripW: S * p.frames.length, loop: p.loop, axis: p.axis, bbox: r.bbox, quality: enc.q, kb: +enc.kb.toFixed(1) };
      console.log(`${p.name.padEnd(16)} ${p.frames.length}f ${S}px  q${enc.q}  ${enc.kb.toFixed(1)}KB  bbox=${r.bbox}`);
    }
  } finally { await browser.close(); }
  fs.writeFileSync(path.join(o.out, 'decor.json'), JSON.stringify(meta, null, 2) + '\n');
  fs.rmSync(tmp, { recursive: true, force: true });
})().catch(e => { console.error(e.message || e); process.exit(1); });
