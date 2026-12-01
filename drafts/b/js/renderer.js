// renderer.js — draw(state) 만 담당. 상태는 읽기만 하고(예외: 마커 화면좌표/아크 가시성 출력 버퍼 mk, arcVis),
// 프레임당 할당 없음: 점 좌표/버킷/아크 투영 버퍼 모두 초기화 때 미리 할당.
// 합성 규칙: 본체·상시 마커·잔광 아크는 source-over, 빛(파면·펄스·도착 점등·글로우)만 lighter(드로우 50회 이하).
// shadowBlur 금지, 글로우는 스프라이트. 지구 중심은 화면 고정(st.cx, st.cy), 회전은 카메라 기저(st.cam)만.

import { TAU, clamp, dot3, llToVec, makeArc, tangentBasis, fibonacci } from './geo.js';

const RING_N = 96; // 링 사전 테이블 분할 수
const COS = new Float32Array(RING_N + 1), SIN = new Float32Array(RING_N + 1);
for (let i = 0; i <= RING_N; i++) { COS[i] = Math.cos((i / RING_N) * TAU); SIN[i] = Math.sin((i / RING_N) * TAU); }
const DASH = [3, 4], NODASH = []; // setLineDash 인자(재사용)

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

function glowSprite(rgb) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, `rgba(${rgb},1)`); r.addColorStop(0.22, `rgba(${rgb},.55)`); r.addColorStop(0.55, `rgba(${rgb},.12)`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c;
}
// 림 글로우: 지름 = 2.7R. 구 가장자리(1/1.35=0.74)에서 피크.
function rimSprite(rgb) {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), r = g.createRadialGradient(S / 2, S / 2, S * 0.5 * 0.6, S / 2, S / 2, S / 2);
  r.addColorStop(0, `rgba(${rgb},0)`); r.addColorStop(0.35, `rgba(${rgb},.1)`); r.addColorStop(0.5, `rgba(${rgb},.03)`); r.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = r; g.fillRect(0, 0, S, S); return c;
}

export function createRenderer(canvas, { CONFIG, ORIGIN, CITIES, land, light }) {
  const ctx = canvas.getContext('2d');
  const { dots: DC, arc: AC, wave: WC } = CONFIG;
  const BK = DC.buckets, LB = 4, NC = CITIES.length;
  const NEUTRAL = CONFIG.neutralDot, LIGHT = light.css, CORE = light.coreCss;
  const spLight = glowSprite(light.rgb), spCore = glowSprite(light.coreRgb), spRim = rimSprite(light.rgb);

  // ---- 월드 고정 데이터 ----
  const S = llToVec(ORIGIN.lat, ORIGIN.lng, new Float64Array(3));
  const cityV = CITIES.map((c) => llToVec(c.lat, c.lng, new Float64Array(3)));
  const cityE1 = CITIES.map(() => new Float64Array(3)), cityE2 = CITIES.map(() => new Float64Array(3));
  cityV.forEach((v, i) => tangentBasis(v, cityE1[i], cityE2[i]));
  const siteN = Uint8Array.from(CITIES.map((c) => c.sites.length));
  const arcs = cityV.map((v) => {
    const w = Math.acos(clamp(dot3(S, v), -1, 1));
    const pts = makeArc(S, v, AC.heightBase + (AC.heightPerPi * w) / Math.PI, AC.segments);
    const n = AC.segments + 1, lift = new Float32Array(n);
    for (let i = 0; i < n; i++) lift[i] = Math.hypot(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]) - 1;
    return { pts, lift, vf: 0, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), vis: new Uint8Array(n) };
  });

  // 점 세트(hi/lo): 서울 각거리·기본 알파·크기 배율은 초기화 때 1회
  const rnd = mulberry32(20241201);
  function makeSet(xyz) {
    const n = xyz.length / 3, th = new Float32Array(n), a0 = new Float32Array(n), sz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      th[i] = Math.acos(clamp(xyz[i * 3] * S[0] + xyz[i * 3 + 1] * S[1] + xyz[i * 3 + 2] * S[2], -1, 1));
      const q = rnd();
      a0[i] = 0.5 + rnd() * 0.5; sz[i] = q > 0.94 ? 1.6 : q > 0.75 ? 1.25 : 1.0;
      if (q > 0.94) a0[i] = 1;
    }
    return { xyz, n, th, a0, sz };
  }
  const sets = { hi: makeSet(land.hi), lo: makeSet(land.lo) };
  const maxN = Math.max(sets.hi.n, sets.lo.n);

  // 바다: 성긴 피보나치 점 중 육지와 겹치는 것 제거(초기화 1회, 공간 해시로 O(N))
  const sea = (() => {
    const all = fibonacci(DC.seaCount), keep = [], cs = Math.cos(0.032), h = land.hi, CELL = 20, grid = new Map();
    const key = (a, b, c) => ((a + 25) * 64 + (b + 25)) * 64 + (c + 25);
    for (let j = 0; j < h.length; j += 3) {
      const k = key(Math.floor(h[j] * CELL), Math.floor(h[j + 1] * CELL), Math.floor(h[j + 2] * CELL));
      const l = grid.get(k); if (l) l.push(j); else grid.set(k, [j]);
    }
    outer: for (let i = 0; i < DC.seaCount; i++) {
      const x = all[i * 3], y = all[i * 3 + 1], z = all[i * 3 + 2];
      const ix = Math.floor(x * CELL), iy = Math.floor(y * CELL), iz = Math.floor(z * CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) {
        const l = grid.get(key(ix + a, iy + b, iz + c)); if (!l) continue;
        for (const j of l) if (x * h[j] + y * h[j + 1] + z * h[j + 2] > cs) continue outer;
      }
      keep.push(x, y, z);
    }
    return Float32Array.from(keep);
  })();
  const seaN = sea.length / 3;

  // 프레임 버퍼
  const sx = new Float32Array(maxN), sy = new Float32Array(maxN), litL = new Float32Array(maxN);
  const buckets = Array.from({ length: BK }, () => new Uint16Array(maxN)), cnt = new Int32Array(BK);
  const lit = Array.from({ length: LB }, () => new Uint16Array(maxN)), litCnt = new Int32Array(LB);
  const backList = new Uint16Array(maxN);
  const mk = new Float32Array((NC + 1) * 3);  // 출력: [0]=서울, [1..]=도시 순서(CITIES). x, y, z(가시성)
  const actArc = new Uint8Array(NC);
  const arcVis = new Float32Array(NC);        // 출력: 아크 위 최대 z (펄스 출발 판단용)

  // 엠버(시간의 순수 함수로 위치 계산 → 상태 없음)
  const emN = CONFIG.embers.desktop, em = new Float32Array(emN * 5);
  for (let i = 0; i < emN; i++) { em[i * 5] = rnd(); em[i * 5 + 1] = rnd(); em[i * 5 + 2] = 0.012 + rnd() * 0.03; em[i * 5 + 3] = rnd() * TAU; em[i * 5 + 4] = 3.5 + rnd() * 5; }

  const q = { set: 'hi', back: true, glow: true, embers: true, emberN: emN, sizeMax: DC.sizeMax, arcMinVf: 0 };
  let W = 0, H = 0, dpr = 1;
  // draw() 가 프레임마다 채우고 drawSet() 이 읽는 공유 값(클로저를 프레임마다 만들지 않으려는 것)
  let Cx = 0, Cy = 0, R = 0, rx = 0, ry = 0, rz = 0, ux = 0, uy = 0, uz = 0, fx = 0, fy = 0, fz = 0;
  let wn = 0, wr = null, wa = null, ww = null, thr = 0, lo = -10, hiX = 0, hiY = 0, ds = 1, round = false, nBack = 0, ig = 0;

  function resize(w, h, d) { W = w; H = h; dpr = d; canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); }
  function setQuality(o) { Object.assign(q, o); }

  // ---------------------------------------------------------------- 보조 그리기
  let _x = 0, _y = 0;
  function arcPt(a, f) { // 아크 위 실수 인덱스 보간
    if (f < 0) f = 0; else if (f > AC.segments) f = AC.segments;
    const i = Math.min(Math.floor(f), AC.segments - 1), t = f - i;
    _x = a.x[i] + (a.x[i + 1] - a.x[i]) * t; _y = a.y[i] + (a.y[i + 1] - a.y[i]) * t;
  }

  // 구면 위 원(중심 c, 각반경 th)을 사전 테이블로. 앞면(z>0)만 선을 잇는다.
  function ringOn(c, e1, e2, th, stride, fw, rr, uu) {
    const ct = Math.cos(th), st = Math.sin(th);
    let pen = false;
    for (let j = 0; j <= RING_N; j += stride) {
      const ca = COS[j], sa = SIN[j];
      const vx = c[0] * ct + st * (e1[0] * ca + e2[0] * sa), vy = c[1] * ct + st * (e1[1] * ca + e2[1] * sa), vz = c[2] * ct + st * (e1[2] * ca + e2[2] * sa);
      if (vx * fw[0] + vy * fw[1] + vz * fw[2] > 0.02) {
        const px = Cx + R * (vx * rr[0] + vy * rr[1] + vz * rr[2]), py = Cy - R * (vx * uu[0] + vy * uu[1] + vz * uu[2]);
        if (pen) ctx.lineTo(px, py); else { ctx.moveTo(px, py); pen = true; }
      } else pen = false;
    }
  }
  const sE1 = new Float64Array(3), sE2 = new Float64Array(3); tangentBasis(S, sE1, sE2); // 서울 파면 전용 접선 기저(고정)

  function pulsePath(a, f0, f1) {
    if (f0 < 0) f0 = 0;
    arcPt(a, f0); ctx.moveTo(_x, _y);
    for (let j = Math.ceil(f0 + 1e-6); j < f1; j++) ctx.lineTo(a.x[j], a.y[j]);
    arcPt(a, Math.min(f1, AC.segments)); ctx.lineTo(_x, _y);
  }

  function drawSet(set, amul, collectBack) {
    const n = set.n, xyz = set.xyz, th = set.th, a0 = set.a0, sz = set.sz;
    cnt.fill(0); litCnt.fill(0);
    for (let i = 0; i < n; i++) {
      const j = i * 3, vx = xyz[j], vy = xyz[j + 1], vz = xyz[j + 2];
      const px = Cx + R * (vx * rx + vy * ry + vz * rz), py = Cy - R * (vx * ux + vy * uy + vz * uz);
      if (px < lo || px > hiX || py < lo || py > hiY) continue;
      const z = vx * fx + vy * fy + vz * fz;
      sx[i] = px; sy[i] = py;
      if (z <= 0) { if (collectBack) backList[nBack++] = i; continue; }
      const zz = z * 1.8 > 1 ? 1 : z * 1.8;
      let b = ((a0[i] * (0.3 + 0.7 * zz) * 1.25 * amul) * BK) | 0; if (b >= BK) b = BK - 1;
      buckets[b][cnt[b]++] = i;
      if (wn) {
        let L = 0;
        for (let k = 0; k < wn; k++) { let d = th[i] - wr[k]; if (d < 0) d = -d; const w = ww[k]; if (d < w) { const t = 1 - d / w; L += t * t * wa[k]; } }
        if (L > thr) { L *= zz; if (L > thr) { let lb = (L * LB) | 0; if (lb >= LB) lb = LB - 1; lit[lb][litCnt[lb]++] = i; litL[i] = L; } }
      }
    }
    ctx.fillStyle = NEUTRAL;
    for (let b = 0; b < BK; b++) {
      const c = cnt[b]; if (!c) continue;
      ctx.globalAlpha = ((b + 1) / BK) * 0.95 * ig; ctx.beginPath();
      const arr = buckets[b];
      if (round) for (let k = 0; k < c; k++) { const i = arr[k], r = (ds * sz[i]) / 2; ctx.moveTo(sx[i] + r, sy[i]); ctx.arc(sx[i], sy[i], r, 0, TAU); }
      else for (let k = 0; k < c; k++) { const i = arr[k], s = ds * sz[i]; ctx.rect(sx[i] - s / 2, sy[i] - s / 2, s, s); }
      ctx.fill();
    }
    // 파면이 지나가는 점 점등(빛 색, lighter)
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = LIGHT;
    for (let b = 0; b < LB; b++) {
      const c = litCnt[b]; if (!c) continue;
      ctx.globalAlpha = Math.min(1, 0.35 + ((b + 1) / LB) * 0.65) * ig; ctx.beginPath();
      const arr = lit[b];
      for (let k = 0; k < c; k++) { const i = arr[k], r = (ds * sz[i] * (0.75 + litL[i] * 0.9)) / 2 + 0.3; ctx.moveTo(sx[i] + r, sy[i]); ctx.arc(sx[i], sy[i], r, 0, TAU); }
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // ---------------------------------------------------------------- draw
  function draw(st) {
    const { cam, intro } = st;
    const rr = cam.r, uu = cam.u, fw = cam.fw;
    R = st.R; Cx = st.cx; Cy = st.cy;
    const kk = clamp(R / 320, 0.85, 1.7);
    ig = intro.globe; const isr = intro.seoul, ia = intro.arcs;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);

    // 림 글로우(링 밴드 0.8R~1.35R 가 화면과 교차할 때만)
    const rimD = Math.hypot(Cx - W / 2, Cy - H / 2), rimH = Math.hypot(W, H) / 2;
    if (0.8 * R <= rimD + rimH && 1.35 * R >= rimD - rimH) {
      ctx.globalAlpha = ig * (0.6 + 0.4 * st.intensity);
      ctx.drawImage(spRim, Cx - 1.35 * R, Cy - 1.35 * R, 2.7 * R, 2.7 * R);
    }

    // ---- 점: 투영 + 버킷팅 → 알파 버킷당 fill 1회 ----
    rx = rr[0]; ry = rr[1]; rz = rr[2]; ux = uu[0]; uy = uu[1]; uz = uu[2]; fx = fw[0]; fy = fw[1]; fz = fw[2];
    wn = st.waves.n; wr = st.waves.r; wa = st.waves.a; ww = st.waves.w; thr = WC.litThreshold;
    lo = -10; hiX = W + 10; hiY = H + 10;
    const zm = st.zoom || 1, sq = Math.sqrt(zm); // 점 크기는 줌에 약하게(√zoom)만 반응
    ds = clamp(DC.sizeBase + DC.sizePerR * (R / zm) * sq, DC.sizeMin, q.sizeMax * sq); round = ds > DC.roundAbove;
    nBack = 0;

    // 바다(아주 희미, 한 배치)
    ctx.fillStyle = NEUTRAL; ctx.globalAlpha = DC.seaAlpha * ig;
    ctx.beginPath();
    const sds = ds * 0.7;
    for (let i = 0; i < seaN; i++) {
      const j = i * 3, vx = sea[j], vy = sea[j + 1], vz = sea[j + 2];
      if (vx * fx + vy * fy + vz * fz <= 0.04) continue;
      const px = Cx + R * (vx * rx + vy * ry + vz * rz), py = Cy - R * (vx * ux + vy * uy + vz * uz);
      if (px < lo || px > hiX || py < lo || py > hiY) continue; // 줌인 시 화면 밖 컬링
      ctx.rect(px - sds / 2, py - sds / 2, sds, sds);
    }
    ctx.fill();

    drawSet(sets[q.set], 1, q.back);
    // 후면(고정 저알파 한 배치, 저사양에서는 컬링)
    if (q.back && nBack) {
      ctx.fillStyle = NEUTRAL; ctx.globalAlpha = DC.backAlpha * ig; ctx.beginPath();
      const bs = ds * 0.8;
      for (let k = 0; k < nBack; k++) { const i = backList[k]; ctx.rect(sx[i] - bs / 2, sy[i] - bs / 2, bs, bs); }
      ctx.fill();
    }

    // ---- 아크 투영: 앞면(z>0) 점만 사용. 뒷면 아크는 z 만 보고 투영 생략 ----
    const nn = AC.segments + 1, capR = R * (1 + AC.maxLift), cap2 = capR * capR;
    actArc.fill(0);
    for (let s = 0; s < st.pulseArc.length; s++) if (st.pulseArc[s] >= 0) actArc[st.pulseArc[s]] = 1;
    for (let k = 0; k < NC; k++) {
      const a = arcs[k], p = a.pts;
      let maxZ = -1;
      for (let i = 0; i < nn; i++) { const z = p[i * 3] * fx + p[i * 3 + 1] * fy + p[i * 3 + 2] * fz; a.z[i] = z; if (z > maxZ) maxZ = z; }
      arcVis[k] = maxZ;
      a.vf = clamp((maxZ + 0.1) / 0.3); // 아크 전체가 뒷면이면 페이드아웃
      if (maxZ < -0.1 || a.vf < q.arcMinVf) { a.vf = 0; continue; } // 저사양: 거의 안 보이는 아크 생략
      for (let i = 0; i < nn; i++) {
        const vx = p[i * 3], vy = p[i * 3 + 1], vz = p[i * 3 + 2];
        let dx = R * (vx * rx + vy * ry + vz * rz), dy = -R * (vx * ux + vy * uy + vz * uz);
        const d2 = dx * dx + dy * dy;
        if (d2 > cap2) { const s = capR / Math.sqrt(d2); dx *= s; dy *= s; } // 고도는 3D 반경 방향으로만, 투영 거리도 R*(1+maxLift) 이내
        a.x[i] = Cx + dx; a.y[i] = Cy + dy;
        a.vis[i] = a.z[i] > 0 ? 1 : 0; // 뒷면 점은 그리지 않는다(고스트 없음)
      }
    }
    // 아크 본체(무채색 잔광) — source-over. 알파 4단계 버킷으로 묶어 stroke 4회 이내
    ctx.strokeStyle = NEUTRAL; ctx.lineWidth = 1;
    const nGrow = Math.floor(clamp(ia) * AC.segments);
    if (nGrow >= 2) for (let lv = 0; lv < 4; lv++) {
      let any = false;
      for (let k = 0; k < NC; k++) {
        const a = arcs[k]; if (a.vf < 0.02) continue;
        const al = (0.15 + 0.22 * actArc[k]) * ia * a.vf; let b = (al / 0.37 * 4) | 0; if (b > 3) b = 3;
        if (b !== lv) continue;
        if (!any) { ctx.beginPath(); any = true; }
        let pen = false;
        for (let i = 0; i <= nGrow; i++) {
          if (a.vis[i] === 1) { if (pen) ctx.lineTo(a.x[i], a.y[i]); else { ctx.moveTo(a.x[i], a.y[i]); pen = true; } } else pen = false;
        }
      }
      if (any) { ctx.globalAlpha = ((lv + 0.5) * 0.37) / 4; ctx.stroke(); }
    }

    // ---- 상시 요소(source-over): 도시 마커 링/점, 전광판 박스, 서울 링/점 ----
    // 서울
    {
      const px = Cx + R * (S[0] * rx + S[1] * ry + S[2] * rz), py = Cy - R * (S[0] * ux + S[1] * uy + S[2] * uz), z = S[0] * fx + S[1] * fy + S[2] * fz;
      mk[0] = px; mk[1] = py; mk[2] = z;
      if (z > 0.03) {
        const zf = clamp(z * 3) * isr;
        ctx.globalAlpha = 0.95 * zf; ctx.strokeStyle = CORE; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, 9 * kk, 0, TAU); ctx.stroke();
        ctx.fillStyle = CORE; ctx.beginPath(); ctx.arc(px, py, 3.6 * kk, 0, TAU); ctx.fill();
      }
    }
    // 해외 도시: 위치
    for (let k = 0; k < NC; k++) {
      const v = cityV[k];
      mk[(k + 1) * 3] = Cx + R * (v[0] * rx + v[1] * ry + v[2] * rz); mk[(k + 1) * 3 + 1] = Cy - R * (v[0] * ux + v[1] * uy + v[2] * uz); mk[(k + 1) * 3 + 2] = v[0] * fx + v[1] * fy + v[2] * fz;
    }
    // 링/점: 앞면(z>0.33) 마커는 알파 위상 4그룹으로 묶어 stroke/fill 배칭, 림 근처(0.03<z≤0.33)는 개별 알파
    ctx.strokeStyle = CORE; ctx.lineWidth = 1.2;
    for (let g = 0; g < 4; g++) {
      let any = false;
      for (let k = g; k < NC; k += 4) {
        if (mk[(k + 1) * 3 + 2] <= 0.33 || st.mkFlag[k] === 1) continue;
        if (!any) { ctx.beginPath(); any = true; }
        ctx.moveTo(mk[(k + 1) * 3] + 6.5 * kk, mk[(k + 1) * 3 + 1]); ctx.arc(mk[(k + 1) * 3], mk[(k + 1) * 3 + 1], 6.5 * kk, 0, TAU);
      }
      if (any) { ctx.globalAlpha = (0.55 + 0.25 * Math.sin(st.clock * 2 + g * 1.57)) * ia; ctx.stroke(); }
    }
    for (let pass = 0; pass < 2; pass++) { // pass0: 같은 도시 다중 = 링 2겹, pass1: 근접 병합 = 점선 외곽링
      let any = false;
      for (let k = 0; k < NC; k++) {
        if (mk[(k + 1) * 3 + 2] <= 0.33 || st.mkFlag[k] === 1) continue;
        if (pass === 0 ? siteN[k] <= 1 : st.mkFlag[k] !== 2) continue;
        if (!any) { ctx.beginPath(); any = true; }
        const r = (pass === 0 ? 10.5 : 15.5) * kk; ctx.moveTo(mk[(k + 1) * 3] + r, mk[(k + 1) * 3 + 1]); ctx.arc(mk[(k + 1) * 3], mk[(k + 1) * 3 + 1], r, 0, TAU);
      }
      if (any) { if (pass) ctx.setLineDash(DASH); ctx.globalAlpha = (pass ? 0.6 : 0.4) * ia; ctx.stroke(); if (pass) ctx.setLineDash(NODASH); }
    }
    {
      let any = false; ctx.fillStyle = CORE;
      for (let k = 0; k < NC; k++) {
        if (mk[(k + 1) * 3 + 2] <= 0.33 || st.mkFlag[k] === 1) continue;
        if (!any) { ctx.beginPath(); any = true; }
        ctx.moveTo(mk[(k + 1) * 3] + 2.6 * kk, mk[(k + 1) * 3 + 1]); ctx.arc(mk[(k + 1) * 3], mk[(k + 1) * 3 + 1], 2.6 * kk, 0, TAU);
      }
      if (any) { ctx.globalAlpha = 0.95 * ia; ctx.fill(); }
    }
    for (let k = 0; k < NC; k++) { // 림 근처 마커(개별 알파)
      const z = mk[(k + 1) * 3 + 2]; if (z <= 0.03 || z > 0.33 || st.mkFlag[k] === 1) continue;
      const px = mk[(k + 1) * 3], py = mk[(k + 1) * 3 + 1], zf = clamp(z * 3) * ia;
      ctx.globalAlpha = 0.6 * zf; ctx.strokeStyle = CORE; ctx.beginPath(); ctx.arc(px, py, 6.5 * kk, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 0.95 * zf; ctx.fillStyle = CORE; ctx.beginPath(); ctx.arc(px, py, 2.6 * kk, 0, TAU); ctx.fill();
    }
    // 도착 점등 중이면 전광판 박스(점멸)
    for (let s = 0; s < st.flashCity.length; s++) {
      const k = st.flashCity[s]; if (k < 0) continue;
      const fl = st.flashAge[s], life = AC.flashLife, z = mk[(k + 1) * 3 + 2]; if (fl < 0 || fl >= life || z <= 0.03 || st.mkFlag[k] === 1) continue;
      const px = mk[(k + 1) * 3], py = mk[(k + 1) * 3 + 1], zf = clamp(z * 3) * ia, lv = 1 - fl / life;
      const bl = Math.min(1, fl < 0.8 ? (((fl * 14) | 0) & 1 ? 0.3 : 1) : lv / (1 - 0.8 / life));
      const bw = 18 * kk, bh = 11 * kk, bx = px - bw / 2, by = py - bh / 2 - 17 * kk;
      ctx.globalAlpha = bl * 0.35 * zf; ctx.fillStyle = LIGHT; ctx.fillRect(bx, by, bw, bh);
      ctx.globalAlpha = bl * 0.9 * zf; ctx.lineWidth = 1.3; ctx.strokeStyle = CORE; ctx.strokeRect(bx, by, bw, bh);
    }

    // ---- 빛(lighter) — 최악 약 40회: 점등 ≤4, 파면 ≤10, 펄스 ≤15, 도착 글로우/리플 ≤6, 서울 2, 엠버 ≤8 ----
    ctx.globalCompositeOperation = 'lighter';

    // 파면 링: 경로는 한 번만 만들고 stroke 두 번(글로우 + 본선)
    ctx.strokeStyle = LIGHT;
    for (let k = 0; k < wn; k++) {
      const a = wa[k] * ig; if (a < 0.02) continue;
      ctx.beginPath(); ringOn(S, sE1, sE2, wr[k], 1, fw, rr, uu);
      if (q.glow && a > 0.3) { ctx.globalAlpha = a * 0.12; ctx.lineWidth = 5; ctx.stroke(); }
      ctx.globalAlpha = a * 0.55; ctx.lineWidth = 1.2; ctx.stroke();
    }

    // 펄스(꼬리 3단 + 헤드 글로우)
    for (let s = 0; s < st.pulseArc.length; s++) {
      const k = st.pulseArc[s], u = st.pulseU[s]; if (k < 0 || u < 0) continue;
      const a = arcs[k], pos = u * AC.segments, tr = AC.trail, vis = a.vis[Math.min(AC.segments, Math.round(pos))] ? 1 : 0.2;
      const base = 0.85 * ia * vis * a.vf; if (base < 0.01) continue;
      ctx.strokeStyle = LIGHT; ctx.lineWidth = 1.6;
      ctx.globalAlpha = base * 0.28; ctx.beginPath(); pulsePath(a, pos - tr, pos - tr * 0.62); ctx.stroke();
      ctx.globalAlpha = base * 0.55; ctx.beginPath(); pulsePath(a, pos - tr * 0.62, pos - tr * 0.3); ctx.stroke();
      ctx.strokeStyle = CORE; ctx.lineWidth = 1.9;
      ctx.globalAlpha = base * 0.95; ctx.beginPath(); pulsePath(a, pos - tr * 0.3, pos); ctx.stroke();
      arcPt(a, pos);
      if (q.glow) { ctx.globalAlpha = base * 0.55; const r1 = 16 * kk; ctx.drawImage(spLight, _x - r1, _y - r1, r1 * 2, r1 * 2); }
      ctx.globalAlpha = base; const r2 = 6 * kk; ctx.drawImage(spCore, _x - r2, _y - r2, r2 * 2, r2 * 2);
    }

    // 도착 점등: 글로우 + 구면 리플 1겹
    for (let s = 0; s < st.flashCity.length; s++) {
      const k = st.flashCity[s]; if (k < 0) continue;
      const fl = st.flashAge[s], life = AC.flashLife; if (fl < 0 || fl >= life) continue;
      const z = mk[(k + 1) * 3 + 2]; if (z <= 0.03 || st.mkFlag[k] === 1) continue;
      const lv = 1 - fl / life, zf = clamp(z * 3) * ia, px = mk[(k + 1) * 3], py = mk[(k + 1) * 3 + 1];
      if (q.glow) { ctx.globalAlpha = lv * 0.85 * zf; const gr = (34 + 46 * (1 - lv)) * kk; ctx.drawImage(spLight, px - gr, py - gr, gr * 2, gr * 2); }
      const t = fl / 1.7;
      if (t > 0 && t < 1) {
        ctx.strokeStyle = LIGHT; ctx.lineWidth = 1.1; ctx.globalAlpha = (1 - t) * 0.7 * zf; ctx.beginPath();
        ringOn(cityV[k], cityE1[k], cityE2[k], 0.012 + 0.15 * t, 2, fw, rr, uu); ctx.stroke();
      }
    }

    // 서울 비컨 글로우(가장 밝게) — 앞면일 때만
    {
      const z = mk[2];
      if (z > 0.03) {
        const zf = clamp(z * 3), boost = st.seoulBoost, b0 = 0.9 + 0.1 * Math.sin(st.clock * 1.6), px = mk[0], py = mk[1];
        if (q.glow) { ctx.globalAlpha = Math.min(1, (0.42 + 0.3 * boost) * isr * b0) * zf; const r = (62 + 16 * boost) * kk; ctx.drawImage(spLight, px - r, py - r, r * 2, r * 2); }
        ctx.globalAlpha = Math.min(1, (0.8 + 0.2 * boost) * isr) * zf; const r2 = 24 * kk; ctx.drawImage(spCore, px - r2, py - r2, r2 * 2, r2 * 2);
      }
    }

    // 엠버
    if (q.embers && !st.reduced) {
      const t = st.clock;
      for (let i = 0; i < q.emberN; i++) {
        const o = i * 5, yf = (((em[o + 1] - em[o + 2] * t) % 1) + 1) % 1, s = em[o + 4] * (0.8 + 0.4 * kk);
        const a = Math.sin(Math.PI * yf) * (0.45 + 0.35 * Math.sin(t * 1.3 + em[o + 3])) * isr;
        if (a < 0.03) continue;
        ctx.globalAlpha = a * 0.55;
        ctx.drawImage(spLight, W * (em[o] + 0.015 * Math.sin(t * 0.35 + em[o + 3])) - s, H * yf - s, s * 2, s * 2);
      }
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  }

  return { draw, resize, setQuality, mk, arcVis, S };
}
