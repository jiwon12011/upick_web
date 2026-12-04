// 시안 D — 풀스크린 WebGL 스테이지 (렌더러 · 카메라 · 크롬 U · 별 · 구간 장면 그룹)
// 3D 여정: 장면 k의 자리는 월드 y = -k·DROP. 카메라는 진행값 J를 따라 아래로 내려가고, U는 카메라와 함께 내려오며
// 구간 키프레임(KEYS) 사이를 보간한다. 위치·크기는 '시야 비율'로 적어서 화면 비율이 바뀌어도 구도가 유지된다.
//   x, y   U 중심 — 시야 반폭/반높이 비율 (-1..1, z = 0 평면)
//   h      U 높이 — 화면 높이 대비 비율 (세로 화면은 가로 폭 한도로 한 번 더 묶는다)
//   rx ry rz  holder 회전(rad) — tilt 기본 기울기(rz -0.35) 위에 얹힌다. rz 0.35 = 똑바로 선 U
//   spin   자전 세기 0..1 (0 = 가장 가까운 정면으로 돌아와 멈춤)
//   camX camY  카메라 위치 오프셋(시야 반폭/반높이 비율) · look  카메라가 바라보는 높이(반높이 비율)

import { createChromeU, U_SIZE } from './chrome-u.js';
import { createStars } from './stars.js';
import { SCENES } from './scenes.js';

const TAU = Math.PI * 2;
const FOV = 30, CAM_Z = 10.6;                     // 세로 FOV 고정 = U 크기가 화면 높이 기준으로 일정 (A 데스크톱 값)
const HALF_H = CAM_Z * Math.tan((FOV * Math.PI) / 360);
const DROP = HALF_H * 2;                          // 장면 간 세로 간격 = 화면 한 장
const SPIN = 0.5, SCROLL_SPIN = 0.35;             // 자전 rad/s · J 1 이동당 추가 회전(바퀴)
const UP = Math.PI / 2;

// 가로 화면 키프레임 (1440 기준 구도) — ideator/팀장 1차 방향
const KEYS_RAW = [
  { x: 0, y: 0.17, h: 0.7, rx: 0, ry: 0, rz: 0, spin: 1, camX: 0, camY: 0, look: 0 },                   // 0 히어로: 화면 높이 70% 중앙 자전
  { x: 0.42, y: -0.24, h: 0.4, rx: 0.15, ry: -0.3, rz: 0.1, spin: 1, camX: 0.06, camY: 0, look: 0 },    // 1 VOTE: 작아지며 아래로
  { x: -0.46, y: -0.04, h: 0.46, rx: 0.15, ry: 0, rz: UP + 0.35, spin: 0, camX: -0.06, camY: 0, look: 0 }, // 2 CHECK: 90° 눕힘
  { x: -0.25, y: 0.02, h: 0.46, rx: 0, ry: 0, rz: 0.35, spin: 0.1, camX: 0, camY: 0, look: 0 },               // 3 ORBIT: 일어서 중앙에서 천천히 자전 — 카드 링이 주위를 돈다
  { x: 0.345, y: 0, h: 0.56, rx: 0, ry: 0, rz: 0.35, spin: 0, camX: 0, camY: 0, look: 0 },              // 4 YOUR PICK: 일어서 정면 (환경색 훅 — scenes.js)
  { x: -0.72, y: 0.1, h: 0.46, rx: -0.1, ry: 0.4, rz: 0.15, spin: 0.6, camX: 0, camY: -0.75, look: 0.15 }, // 5 REWARD: 카메라가 아래에서 올려다봄
  { x: 0, y: 0.47, h: 0.3, rx: 0, ry: 0, rz: 0.35, spin: 0, camX: 0, camY: 0, look: 0 },               // 6 DOWNLOAD: 중앙 정지 + 숨쉬기(훅)
];
const KEYS = KEYS_RAW.map((k) => ({ camZ: 0, fov: 0, ...k }));   // camZ: 카메라 z 오프셋(월드) · fov: 시야각 오프셋(deg) — 전환 연출용(scenes.js 훅이 고친다)
// 세로 화면 덮어쓰기 — 카피가 아래쪽이라 U는 위쪽 절반
const PORTRAIT = [
  { x: -0.07, y: 0.14, h: 0.46 }, { x: 0.05, y: -0.03, h: 0.34 }, { x: 0, y: 0.38, h: 0.3 },
  { x: 0, y: 0.34, h: 0.3 }, { x: 0, y: 0.36, h: 0.34 }, { x: 0, y: 0.52, h: 0.26 }, { x: 0, y: 0.32, h: 0.32 },
];
const KEYS_P = KEYS.map((k, i) => ({ ...k, camX: 0, ...PORTRAIT[i] }));
const FIELDS = Object.keys(KEYS[0]);

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const approach = (rate, dt) => 1 - Math.exp(-dt * rate);

/**
 * @param opts.canvas   WebGL 캔버스
 * @param opts.coarse   모바일(세그먼트·셰이더 축소)
 * @param opts.starCount 별 개수
 */
export function createStage(THREE, { canvas, coarse, antialias = false, starCount, sections }) {
  // 성능 예산: 블룸/포스트 없음. MSAA는 컨텍스트 생성 때만 정해진다 — main.js 규칙: 모바일(타일 GPU) 또는 실효 DPR<1.5 화면에서만 켬
  const renderer = new THREE.WebGLRenderer({ canvas, antialias, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);
  camera.position.set(0, 0, CAM_Z);

  const u = createChromeU(THREE, { coarse });
  scene.add(u.holder);

  const view = { w: 1, h: 1, dpr: 1, halfW: HALF_H, halfH: HALF_H, portrait: false, coarse };
  const stars = createStars(THREE, {
    count: starCount, yTop: HALF_H, yBottom: -(sections - 1) * DROP - HALF_H, camZ: CAM_Z,
    aspect: innerWidth / Math.max(1, innerHeight), fovDeg: FOV,
  });
  scene.add(stars.points);

  // 장면 그룹 + 재사용 ctx
  const pose = Object.fromEntries(FIELDS.map((f) => [f, 0]));
  const scenes = SCENES.slice(0, sections).map((def, k) => {
    const group = new THREE.Group();
    group.position.y = -k * DROP;
    group.visible = false;
    scene.add(group);
    const ctx = {
      THREE, renderer, k, group, DROP, keyPose: (n) => (view.portrait ? KEYS_P : KEYS)[n], progress: 0, presence: 0, transition: { value: 0 }, J: 0, dt: 0, time: 0, reduced: false, tail: 0,
      pose, u: { holder: u.holder, tilt: u.tilt, spinner: u.spinner, uniforms: u.uniforms }, camera, view,
    };
    def.setup?.(ctx);
    return { def, ctx, active: false };
  });

  const spin = { angle: 0 };
  const look = new THREE.Vector3();
  let lastJ = NaN, lost = false;

  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  canvas.addEventListener('webglcontextrestored', () => { lost = false; resize(view.w, view.h, view.dpr); });

  function resize(w, h, dpr) {
    view.w = w; view.h = h; view.dpr = dpr;
    view.portrait = w < h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    view.halfH = HALF_H; view.halfW = HALF_H * camera.aspect;
    stars.resize(h, dpr, FOV);
  }

  // J → pose (키프레임 사이: 앞 15%는 머무름, 70% 동안 easeInOutCubic, 뒤 15% 도착 유지)
  function samplePose(J) {
    const K = view.portrait ? KEYS_P : KEYS;
    const k = Math.min(K.length - 2, Math.floor(J)), f = easeInOutCubic(clamp01((J - k - 0.15) / 0.7));
    const a = K[k], b = K[k + 1];
    for (const n of FIELDS) pose[n] = a[n] + (b[n] - a[n]) * f;
  }

  /**
   * 매 프레임. st = scroll.state
   * reduced: 가장 가까운 구간 자세로 스냅, 자전·시간 정지
   */
  function update(dt, time, st, reduced) {
    const J = reduced ? st.seg : st.J;
    const dJ = Number.isNaN(lastJ) ? 0 : J - lastJ;
    lastJ = J;
    samplePose(J);

    // 장면 훅 (U 자세 적용 전 — 훅이 pose를 고칠 수 있다)
    for (const s of scenes) {
      const c = s.ctx, pr = reduced ? (st.seg === c.k ? 1 : 0) : st.sec[c.k].presence;
      const on = pr > 0;
      c.group.visible = on;
      if (!on && !s.active) continue;
      s.active = on;
      c.progress = st.sec[c.k].p; c.presence = pr; c.transition.value = pr;
      c.J = J; c.dt = dt; c.time = time; c.reduced = reduced; c.tail = reduced ? 0 : st.tail || 0;
      s.def.update?.(c);
    }

    // 자전: 세기(pose.spin)만큼 돌고, 세기가 빠지면 가장 가까운 정면 바퀴로 돌아온다
    const front = Math.round(spin.angle / TAU) * TAU;
    if (reduced) spin.angle = front;
    else {
      spin.angle += (SPIN * dt + dJ * SCROLL_SPIN * TAU) * pose.spin;
      spin.angle += (front - spin.angle) * approach(3 * (1 - pose.spin), dt);
    }
    u.spinner.rotation.y = spin.angle;

    // 카메라: 장면 자리(-J·DROP)로 내려가며 키프레임 오프셋
    const baseY = -J * DROP, { halfW, halfH } = view;
    camera.position.set(pose.camX * halfW, baseY + pose.camY * halfH, CAM_Z + pose.camZ);
    if (Math.abs(camera.fov - (FOV + pose.fov)) > 0.01) { camera.fov = FOV + pose.fov; camera.updateProjectionMatrix(); }
    camera.lookAt(look.set(pose.camX * halfW * 0.5, baseY + pose.look * halfH, 0));

    // U: 카메라와 함께 내려오며 시야 비율 자리에. 크기 = 화면 높이 비율 (세로 화면은 폭 86% 한도)
    let s = (pose.h * 2 * halfH) / U_SIZE.h;
    if (view.portrait) s = Math.min(s, (0.86 * 2 * halfW) / U_SIZE.w);
    const bob = reduced ? 0 : 0.035 * Math.sin(time * 1.1);
    u.holder.position.set(pose.x * halfW, baseY + pose.y * halfH + bob, 0);
    u.holder.scale.setScalar(s);
    u.holder.rotation.set(pose.rx, pose.ry, pose.rz);

    const tt = reduced ? 0 : time;
    u.uniforms.uTime.value = tt;
    stars.uniforms.uTime.value = tt;
  }

  function render() { if (!lost) renderer.render(scene, camera); }

  return {
    renderer, scene, camera, view, resize, update, render, setTone: u.setTone,
    get lost() { return lost; },
    // 셰이더 웜업: 컴파일을 끝낸 뒤 캔버스를 보이게 (첫 프레임 끊김 방지)
    ready: renderer.compileAsync ? renderer.compileAsync(scene, camera).catch(() => {}) : Promise.resolve(),
  };
}
