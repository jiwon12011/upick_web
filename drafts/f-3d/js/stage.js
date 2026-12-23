// 시안 F-3D — 3D 무대: 크림 안개 공간 속 젤리 투어
// 구조: 렌더러 1개 · 원근 카메라(FOV 고정, 줌 없음) · 정거장 그룹 10개(|J-k|<1일 때만 켜짐) · 가이드 젤리 U 1개 · 보라→핑크 리본 스트립 1개
// 카메라: 경로 룩업(path.js)의 J 위치 + 구도별 오프셋. 보간은 ease-in-out(정거장 도착 후엔 부유만). 화면 속 주인공 자리는 렌즈 시프트(투영 행렬 오프셋)로 옮긴다
//         → 카메라를 돌리지 않으니 yaw·roll이 작고 줌(FOV 변화)도 없다.
// 계약: createStage({ THREE, canvas, stations, quality }) — js/main.js 맨 위 주석 참고.
import { bakePath, STATIONS, U_POSES, FOCUS_C, N_ST, PER, RIBBON_DROP } from './path.js';
import { createJellyU, U_SIZE } from './jelly-u.js';
import { createKit } from './kit.js';
import { buildScenes } from './scenes.js';

const FOV = 32;
const TAU = Math.PI * 2;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeIO = (t) => t * t * (3 - 2 * t);
const easeOutBack = (t) => { const c = 1.70158; t = clamp01(t) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
const approach = (rate, dt) => 1 - Math.exp(-dt * rate);
const MAX_ROT = 0.314;   // 카메라 각속도 상한 rad/s(≈18°/s)
const MOB_K = [1, 1, 1.12, 1.12, 1.18, 1, 1, 1, 1, 1];   // 모바일: 폰이 위를 차지하는 정거장은 3D를 더 멀리·작게
const MOB_U = [1, 1, 1, 1, 1, 1, 1, 1, 1.7, 1];         // 모바일 U 배율(S9는 작은 U를 키운다)

export function createStage({ THREE, canvas, stations, quality }) {
  const coarse = matchMedia('(pointer: coarse)').matches;
  let Q = quality, low = Q === 't2' || Q === 't1';
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: Q === 't4' && !coarse, alpha: true, premultipliedAlpha: true,
    powerPreference: coarse || innerWidth < 768 ? 'default' : 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 140);
  camera.rotation.order = 'YXZ';

  const K = createKit(THREE, { low });
  const { shared } = K;
  const built = buildScenes(K);
  const scenes = built.scenes;
  scenes.forEach((s) => scene.add(s.group));
  scene.add(built.tiles.mesh);

  const u = createJellyU(THREE, { coarse: coarse || Q === 't3' || Q === 't2', shared });
  scene.add(u.holder);

  // ---------- 리본 스트립(브랜드 보라 → 핑크, 흰 선 없음) ----------
  let path = null, xk = 0;
  const RIB_HW = 0.3;
  let ribGeo = null, ribPos = null, ribNor = null;
  function buildRibbon() {
    const N = path.N, n = N + 1;
    if (!ribGeo) {
      ribPos = new Float32Array(n * 2 * 3); ribNor = new Float32Array(n * 2 * 3);
      const uv = new Float32Array(n * 2 * 2), idx = new Uint32Array(N * 6);
      for (let i = 0; i < n; i++) { uv.set([-1, i / N, 1, i / N], i * 4); }
      for (let i = 0; i < N; i++) { const a = i * 2; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], i * 6); }
      ribGeo = new THREE.BufferGeometry();
      ribGeo.setAttribute('position', new THREE.BufferAttribute(ribPos, 3)); ribGeo.setAttribute('normal', new THREE.BufferAttribute(ribNor, 3));
      ribGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); ribGeo.setIndex(new THREE.BufferAttribute(idx, 1));
    }
    const L = path.lut, t = new THREE.Vector3(), s = new THREE.Vector3(), nn = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= N; i++) {
      const a = Math.max(0, i - 1) * 3, b = Math.min(N, i + 1) * 3;
      t.set(L[b] - L[a], L[b + 1] - L[a + 1], L[b + 2] - L[a + 2]).normalize();
      s.crossVectors(t, up).normalize(); nn.crossVectors(s, t).normalize();
      const cx = L[i * 3], cy = L[i * 3 + 1] - RIBBON_DROP, cz = L[i * 3 + 2];
      ribPos.set([cx - s.x * RIB_HW, cy - s.y * RIB_HW, cz - s.z * RIB_HW, cx + s.x * RIB_HW, cy + s.y * RIB_HW, cz + s.z * RIB_HW], i * 6);
      ribNor.set([nn.x, nn.y, nn.z, nn.x, nn.y, nn.z], i * 6);
    }
    ribGeo.attributes.position.needsUpdate = true; ribGeo.attributes.normal.needsUpdate = true;
  }
  const ribMat = K.mat({
    spec: 0.3, rimK: 0, side: THREE.DoubleSide, transparent: true, near: [6, 16],
    hook: `base = mix(vec3(0.659, 0.482, 1.0), vec3(1.0, 0.494, 0.714), smoothstep(0.0, 1.0, vUv.y));
      float eg = pow(abs(vUv.x), 3.0); base = mix(base, vec3(0.478, 0.31, 0.839), eg * 0.85);`,
  });
  let ribbon = null;

  // 정거장 위치(모바일은 좌우 폭 40%)
  const Fw = (k, out) => out.set(STATIONS[k].F[0] * xk, STATIONS[k].F[1], STATIONS[k].F[2]);
  function setXk(v) {
    if (v === xk) return;
    xk = v; path = bakePath(THREE, xk); buildRibbon();
    if (!ribbon) { ribbon = new THREE.Mesh(ribGeo, ribMat); ribbon.frustumCulled = false; scene.add(ribbon); }
    const t = new THREE.Vector3();
    scenes.forEach((s, k) => { Fw(k, t); s.group.position.copy(t); s.rebuild?.(Fw); });
  }
  setXk(1);

  // ---------- 상태(프레임 안에서 new 하지 않는다) ----------
  const view = { w: 1, h: 1, dpr: 1 };
  const S = { Js: 0, init: false, camYaw: 0, camPitch: 0, camX: 0, T: 0, vx: 0, fx: 0.72, fy: 0.5, vel: 0, lastJ: 0 };
  const arT = new Float32Array(N_ST), ar = new Float32Array(N_ST);
  const ux = { pop: 1, wob: 0, squash: 0, lift: 0 };
  const spin = { angle: 0 };
  const ptr = { x: 0, y: 0, tx: 0, ty: 0 };
  // 클릭 반응용 젤리 구슬(10개, 평소엔 숨김·draw 0)
  const poke = { t: 99 };
  const burst = [];
  {
    const g = new THREE.SphereGeometry(1, 10, 8), ms = ['#FF7EB6', '#A87BFF', '#FFF1D6'].map((h) => K.mat({ a: h, b: h, rim: '#7A4FD6', rimK: 0.4, spec: 0.7 }));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * TAU + 0.3, sp = 2.6 + ((i * 37) % 7) * 0.3, m = new THREE.Mesh(g, ms[i % 3]);
      m.visible = false; m.frustumCulled = false; scene.add(m);
      burst.push({ m, r: 0.12 + ((i * 5) % 4) * 0.04, v: [Math.cos(a) * sp, Math.sin(a) * sp * 0.7 + 2.4, ((i * 3) % 5 - 2) * 0.5] });
    }
  }
  const cam = new THREE.Vector3(), tgt = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), tmpC = new THREE.Vector3();
  const mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ'), UP = new THREE.Vector3(0, 1, 0);
  const ctx = { J: 0, T: 0, dt: 0, move: 1, ar: 0, arT: 0, reduced: false, mobile: false, ux, Fw, vel: 0, popU: 1, lpSpin: 0 };
  let lost = false, dirty = 1, lastKey = '', mobile = false, tint = null, discMode = 'creamlp';
  let lastCalls = 0, lastTris = 0;

  const onPtr = (e) => { ptr.tx = (e.clientX / innerWidth) * 2 - 1; ptr.ty = (e.clientY / innerHeight) * 2 - 1; };
  if (!coarse) addEventListener('pointermove', onPtr, { passive: true });
  const onLost = (e) => { e.preventDefault(); lost = true; };
  const onRestored = () => { lost = false; dirty++; };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  function resize(w, h, dpr) {
    view.w = w; view.h = h; view.dpr = dpr;
    renderer.setDrawingBufferSize(w, h, dpr);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    scenes[9].setViewH?.(h * dpr);
    dirty++;
  }

  // 정거장 k의 3D 주인공 화면 지점(0~1)
  function focusOf(k, st, out) {
    if (st.mobile) return out.set(st.focus.x, st.focus.y + (k >= 2 && k <= 4 ? 0.0 : 0.03), 0);
    if (FOCUS_C[k]) return out.set(FOCUS_C[k][0], FOCUS_C[k][1], 0);
    const side = stations[k]?.side || 'c';
    if (side === 'c') { const f = FOCUS_C[k] || [0.5, 0.5]; return out.set(f[0], f[1], 0); }
    return out.set(side === 'l' ? 0.72 : 0.25, 0.54, 0);
  }

  function update(J, dt, st) {
    if (lost) return;
    const reduced = !!st.reduced;
    if (st.mobile !== mobile || !S.init) {
      mobile = !!st.mobile; setXk(mobile ? 0.4 : 1); S.init = false;
    }
    dt = Math.min(dt, 0.1);
    S.T += reduced ? 0 : dt;
    // 목표 J: 정거장 i + ease(travel). reduced = 정지 프레임(가까운 정거장)
    const target = reduced ? (st.travel > 0.5 ? Math.min(N_ST - 1, st.i + 1) : st.i) : Math.min(N_ST - 1, st.i + easeIO(st.travel));
    if (!S.init || reduced || Math.abs(target - S.Js) > 1.3) S.Js = target;
    else S.Js += (target - S.Js) * approach(11, dt);
    const Js = S.Js;
    const vel = reduced ? 0 : (Js - S.lastJ) / Math.max(dt, 1e-3); S.lastJ = Js; S.vel += (vel - S.vel) * approach(8, dt);
    const i0 = Math.min(N_ST - 2, Math.floor(Js)), f = Js - i0;
    const move = reduced ? 0 : 0.25 + 0.75 * sstep(0.02, 0.3, st.travel);   // 읽는 동안 배경 움직임 ≤25%
    shared.uMove.value = move;
    shared.uTime.value = S.T;
    const mk = mobile ? lerp(MOB_K[i0], MOB_K[i0 + 1], f) : 1;
    const distK = (mobile ? 2.0 * mk : view.w < 1100 ? 1.3 : 1), xCam = mobile ? 0.35 : 1;

    // ----- 카메라: 경로 + 구도 오프셋 -----
    path.sample(Js, tmpA);
    const A = STATIONS[i0], B = STATIONS[i0 + 1];
    const ox = lerp(A.cam[0], B.cam[0], f) * xCam, oy = lerp(A.cam[1], B.cam[1], f) * distK, oz = lerp(A.cam[2], B.cam[2], f) * distK;
    const bob = reduced ? 0 : Math.sin(S.T * 0.7) * 0.05 * (0.3 + 0.7 * move);
    cam.set(tmpA.x + ox, tmpA.y + oy + bob, tmpA.z + oz);
    tgt.set(tmpA.x + lerp(A.look[0], B.look[0], f), tmpA.y + lerp(A.look[1], B.look[1], f), tmpA.z + lerp(A.look[2], B.look[2], f));
    camera.position.copy(cam);
    mtx.lookAt(cam, tgt, UP); quat.setFromRotationMatrix(mtx); eul.setFromQuaternion(quat, 'YXZ');
    if (!S.init || reduced) { S.camYaw = eul.y; S.camPitch = eul.x; }
    else {   // 각속도 상한 + 지수 보간
      const dy = Math.atan2(Math.sin(eul.y - S.camYaw), Math.cos(eul.y - S.camYaw)), dp = eul.x - S.camPitch, lim = MAX_ROT * dt * (Math.abs(target - Js) > 0.6 ? 3 : 1);
      S.camYaw += Math.max(-lim, Math.min(lim, dy * approach(7, dt)));
      S.camPitch += Math.max(-lim, Math.min(lim, dp * approach(7, dt)));
    }
    const vx = reduced ? 0 : (cam.x - S.camX) / Math.max(dt, 1e-3); S.camX = cam.x; S.vx += (vx - S.vx) * approach(5, dt);
    camera.rotation.set(S.camPitch, S.camYaw, Math.max(-0.05, Math.min(0.05, -S.vx * 0.004)));   // roll ≤3°

    // ----- 렌즈 시프트: 주인공을 패널 반대편으로(투영 오프셋). 줌 없음 -----
    focusOf(i0, st, tmpB); focusOf(i0 + 1, st, tmpC);
    const fxT = lerp(tmpB.x, tmpC.x, easeIO(f)), fyT = lerp(tmpB.y, tmpC.y, easeIO(f));
    if (!S.init || reduced) { S.fx = fxT; S.fy = fyT; } else { S.fx += (fxT - S.fx) * approach(5, dt); S.fy += (fyT - S.fy) * approach(5, dt); }
    const pe = camera.projectionMatrix.elements;
    pe[8] = -(S.fx * 2 - 1); pe[9] = -(1 - S.fy * 2);

    // ----- 안개(앞 크림 → 뒤 라벤더). 벤토에선 짙게, 모바일은 거리 보정 -----
    const w7 = sstep(0.0, 1.0, 1 - Math.abs(Js - 7));
    shared.uFogNear.value = lerp(6, 2, w7) * distK;
    shared.uFogFar.value = lerp(38, 19, w7) * distK;

    // ----- 도착 시간(arT) · 그룹 표시 -----
    for (let k = 0; k < N_ST; k++) {
      const d = Math.abs(Js - k);
      if (reduced) arT[k] = d < 0.5 ? 10 : 0;
      else if (d < 0.3) arT[k] += dt; else if (d > 0.9) arT[k] = 0;
      ar[k] = 1 - clamp01((d - 0.15) / 0.5);
    }
    ux.pop = 1; ux.wob = 0; ux.squash = 0; ux.lift = 0;
    ctx.arT6 = arT[6]; ctx.J = Js; ctx.T = S.T; ctx.dt = dt; ctx.move = move; ctx.reduced = reduced; ctx.mobile = mobile; ctx.vel = S.vel; ctx.popU = 1;
    for (let k = 0; k < N_ST; k++) {
      const s = scenes[k], d = Math.abs(Js - k), p = reduced ? (d < 0.5 ? 1 : 0) : clamp01((1 - d) / 0.55);
      const on = p > 0.003;
      s.group.visible = on;
      if (!on) continue;
      const sc = reduced ? 1 : Math.max(0.001, easeOutBack(p));
      s.group.scale.setScalar(sc);
      ctx.ar = ar[k]; ctx.arT = arT[k];
      s.update?.(ctx);
    }
    built.tiles.update(ctx);
    // 에셋은 n-1 정거장에서 미리(큐 1개)
    if (Js > 2.2 && !texStarted) { texStarted = true; built.tiles.load(renderer, mobile, () => { dirty++; }); }

    // ----- 클릭 반응(stage.poke): U가 통통 튀고 젤리 구슬이 퍼진다(reduced는 작게 한 번만) -----
    if (poke.t < 1.7) {
      poke.t += dt;
      const t = poke.t;
      if (reduced) { if (t < 0.4) ux.squash += Math.sin((t / 0.4) * Math.PI) * 0.05; }
      else {
        ux.squash += Math.sin(t * 22) * Math.exp(-t * 4.5) * 0.18;
        ux.lift += Math.abs(Math.sin(t * 8)) * Math.exp(-t * 3.2) * 0.45;
        ux.wob += Math.exp(-t * 3) * 1.1;
      }
      const show = !reduced && t < 1.4;
      for (let i = 0; i < burst.length; i++) {
        const b = burst[i];
        b.m.visible = show;
        if (!show) continue;
        const k = Math.max(0.0001, b.r * (1 - t / 1.4) * (t < 0.08 ? t / 0.08 : 1));
        b.m.position.set(u.holder.position.x + b.v[0] * t, u.holder.position.y + 0.3 + b.v[1] * t - 3.2 * t * t, u.holder.position.z + 0.8 + b.v[2] * t);
        b.m.scale.setScalar(k);
      }
      if (reduced) dirty++;
    }
    // ----- 가이드 젤리 U: 정거장 사이를 아치로 날아간다(카메라보다 살짝 앞서) -----
    const PA = U_POSES[i0], PB = U_POSES[i0 + 1], fu = clamp01(f * 1.2);
    Fw(i0, tmpA); Fw(i0 + 1, tmpB);
    const sU = lerp(PA.s * (mobile ? MOB_U[i0] : 1), PB.s * (mobile ? MOB_U[i0 + 1] : 1), fu);
    const hop = reduced ? 0 : Math.sin(Math.PI * fu) * 1.6;
    u.holder.position.set(
      lerp(tmpA.x + PA.off[0], tmpB.x + PB.off[0], fu),
      lerp(tmpA.y + PA.off[1], tmpB.y + PB.off[1], fu) + hop + ux.lift,
      lerp(tmpA.z + PA.off[2], tmpB.z + PB.off[2], fu));
    const w0 = 1 - clamp01(Js), w2 = 1 - clamp01(Math.abs(Js - 2) / 0.6), w1 = 1 - clamp01(Math.abs(Js - 1) / 0.7);
    const sm = sU * lerp(1, ctx.popU, easeIO(w2)) * (reduced ? 1 : 1);
    u.holder.scale.set(sm * (1 + ux.squash * 0.6), Math.max(1e-4, sm * (1 - ux.squash)), sm * (1 + ux.squash * 0.6));
    u.holder.visible = sm > 0.004;
    // 포인터를 눈으로 따라가며 살짝 선회(히어로)
    ptr.x += (ptr.tx - ptr.x) * approach(4, dt); ptr.y += (ptr.ty - ptr.y) * approach(4, dt);
    const px = reduced ? 0 : ptr.x * w0, py = reduced ? 0 : ptr.y * w0;
    u.holder.rotation.set(lerp(PA.rot[0], PB.rot[0], fu) - py * 0.22, lerp(PA.rot[1], PB.rot[1], fu) + px * 0.55 + (reduced ? 0 : Math.sin(S.T * 0.5) * 0.16 * w0 * (0.3 + 0.7 * move)), lerp(PA.rot[2], PB.rot[2], fu));
    // LP 위에선 판과 같이 돈다 · 나머지에선 가장 가까운 정면으로 돌아온다
    const front = Math.round(spin.angle / TAU) * TAU;
    if (reduced) spin.angle = front;
    else { spin.angle += dt * (0.5 + 1.1 * move) * w1; spin.angle += (front - spin.angle) * approach(3.5 * (1 - w1), dt); }
    u.spinner.rotation.y = spin.angle;
    u.uniforms.uWob.value = reduced ? 0 : ux.wob + Math.min(0.5, Math.abs(S.vel) * 0.25) + Math.abs(px - ptr.tx * w0) * 0.2;
    u.uniforms.uSway.value = reduced ? 0 : Math.max(-0.5, Math.min(0.5, -S.vx * 0.02)) + (reduced ? 0 : px * 0.08);
    u.uniforms.uBreath.value = reduced ? 0 : 0.4 + 0.6 * move;

    // ----- 리본: J ± 1.5 정거장만 그린다 -----
    const a = Math.max(PER, Math.floor((Js + 1 - 1.5) * PER)), b = Math.min((N_ST) * PER, Math.ceil((Js + 1 + 1.5) * PER));
    ribMat.uniforms.uAlpha.value = 1 - 0.9 * sstep(8.3, 9, Js);
    ribGeo.setDrawRange(a * 6, Math.max(0, b - a) * 6);

    S.init = true;
    // reduced: 바뀐 게 없으면 렌더하지 않는다
    const key = reduced ? `${target}|${view.w}x${view.h}|${dirty}|${mobile}` : "";
    if (reduced && key === lastKey) return;
    lastKey = key;
    // 저사양(t2): 서 있을 땐 30fps로 제한
    if (Q === 't2' && st.travel < 0.01 && poke.t > 1.7 && (skip ^= 1)) return;
    renderer.render(scene, camera);
    lastCalls = renderer.info.render.calls; lastTris = renderer.info.render.triangles;
  }
  let texStarted = false, skip = 0;

  // 웜업: 전 그룹을 켠 채 셰이더 컴파일(첫 프레임 끊김 방지) → 텍스처 업로드는 로드 큐가 initTexture로 한다
  const ready = (async () => {
    const vis = scenes.map((s) => s.group.visible), tv = built.tiles.mesh.visible;
    scenes.forEach((s) => { s.group.visible = true; }); built.tiles.mesh.visible = true; u.holder.visible = true;
    try { await (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera))); } catch { /* 첫 렌더에서 컴파일 */ }
    scenes.forEach((s, i) => { s.group.visible = vis[i]; }); built.tiles.mesh.visible = tv;
  })();

  function setQuality(q) {
    Q = q; low = q === 't2' || q === 't1';
    K.fx.forEach((m) => { m.visible = !low; });
    dirty++;
  }
  function setTint(hex) {
    const c = K.v3(hex); tint = [c.x, c.y, c.z];
    u.setTint(tint, 0.5); built.scenes[1].setTint?.(tint); dirty++;
  }
  function setDisc(m) { discMode = m; built.scenes[1].setDisc?.(m); dirty++; }

  return {
    ready, resize, update, setQuality, setTint, setDisc,
    poke() { poke.t = 0; dirty++; },
    stats: () => ({ calls: lastCalls, tris: lastTris }),
    dispose() {
      removeEventListener('pointermove', onPtr);
      canvas.removeEventListener('webglcontextlost', onLost); canvas.removeEventListener('webglcontextrestored', onRestored);
      scene.traverse((o) => { if (o.isMesh || o.isPoints) { o.geometry?.dispose(); o.material?.dispose?.(); } });
      built.tiles.dispose(); u.dispose(); ribGeo?.dispose(); ribMat.dispose(); renderer.dispose();
    },
  };
}
