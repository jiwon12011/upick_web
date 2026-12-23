// 시안 F-3D — 정거장 좌표 · 카메라 구도 · 경로 룩업
// 월드: 정거장 k의 3D 소품은 F[k]에 놓인다. 카메라는 곡선 위 J에서 구도별 오프셋(옆·위·뒤)만큼 떨어져 소품을 바라본다.
// 경로: CatmullRom centripetal(앞뒤 가상 점 포함) → 시작할 때 한 번 Float32Array로 굽고(N 샘플), 이후엔 룩업 보간만 한다.

export const N_ST = 10;
export const PER = 48;                       // 구간당 샘플 수(정거장 사이) → 11구간 × 48 = 528 샘플
export const RIBBON_DROP = 1.9;              // 리본은 소품 밑으로 이만큼 내려앉는다

// F: 소품 위치 · cam: 카메라 오프셋(소품 기준 x 옆 · y 위 · z 뒤) · look: 바라보는 점 오프셋
// 좌/우와 상/하를 번갈아 쓴다. yaw ≤ 15° 안쪽으로(오프셋 x/z)
export const STATIONS = [
  { id: 'hero',   F: [0, 0, 0],      cam: [0, 0.4, 8.9],    look: [0, 0, 0] },
  { id: 'breath', F: [5, 0, -12],    cam: [2.4, 6.2, 15.5], look: [0, -0.6, 0] },
  { id: 'vote',   F: [-6, 1, -26],   cam: [-2.4, 2.6, 10.8], look: [0, 0.1, 0] },
  { id: 'check',  F: [6, -1, -40],   cam: [3.6, 1.2, 14.5], look: [0, 0, 0] },
  { id: 'win',    F: [0, 2, -54],    cam: [0, -2.6, 16.0], look: [0, 0.9, 0] },
  { id: 'reward', F: [-7, 1, -70],   cam: [0, 0, 15.2],     look: [0, 0, 0] },
  { id: 'reel',   F: [6, -2, -86],   cam: [0, 7.2, 10.8], look: [0, -1.1, 0] },
  { id: 'bento',  F: [-3, -1, -100], cam: [0, 0, 12.5],     look: [0, 0, 0] },
  { id: 'get',    F: [3, 3, -114],   cam: [0, -2.8, 10.4],  look: [0, 0.5, 0] },
  { id: 'footer', F: [0, -6, -128],  cam: [0, 3.4, 13.5],   look: [0, 1.4, 0] },
];

// 젤리 U 자세(소품 기준): 가이드 U가 정거장마다 자리를 옮긴다. s = 스케일(0이면 숨음 → 다음 정거장에서 날아와 다시 나타남)
export const U_POSES = [
  { off: [0, 0, 0],       s: 1.0,  rot: [0, 0, 0] },
  { off: [-0.7, -0.3, 0],   s: 0.55, rot: [0, 0, 0] },
  { off: [0, 0.35, 0.3],  s: 0.8,  rot: [0.05, 0, 0.05] },
  { off: [-0.3, -0.35, 1.0], s: 0.72, rot: [0, 0.35, 0] },
  { off: [0, 1.12, 0],    s: 0.8,  rot: [0, 0, 0] },
  { off: [0, 0, 2],       s: 0,    rot: [0, 0, 0] },
  { off: [0, 0, 0],       s: 0,    rot: [0, 0, 0] },
  { off: [0, 0, 1],       s: 0,    rot: [0, 0, 0] },
  { off: [0, 0.1, 0],     s: 0.55, rot: [0, 0, 0] },
  { off: [0, 0, 0],       s: 0,    rot: [0, 0, 0] },
];

// 가운데(c) 패널 정거장에서 3D 주인공이 놓일 화면 지점(0~1). 좌/우 패널은 main.js가 주는 focus를 쓴다
export const FOCUS_C = { 0: [0.74, 0.5], 1: [0.5, 0.15], 4: [0.8, 0.5], 5: [0.5, 0.5], 6: [0.5, 0.42], 7: [0.5, 0.5], 8: [0.93, 0.5], 9: [0.5, 0.17] };

export function bakePath(THREE, xk = 1) {
  const pre = STATIONS[0].F, post = STATIONS[N_ST - 1].F;
  const pts = [
    new THREE.Vector3(pre[0] * xk, pre[1], pre[2] + 16),
    ...STATIONS.map((s) => new THREE.Vector3(s.F[0] * xk, s.F[1], s.F[2])),
    new THREE.Vector3(post[0] * xk, post[1] - 1.5, post[2] - 16),
  ];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const segs = N_ST + 1, N = segs * PER;
  const lut = new Float32Array((N + 1) * 3);
  const v = new THREE.Vector3();
  // CatmullRomCurve3.getPoint(t)는 t를 제어점 구간에 균등 배분 → 정거장 k는 t = (k+1)/(N_ST+1) = 샘플 (k+1)·PER에 정확히 걸린다
  for (let i = 0; i <= N; i++) { curve.getPoint(i / N, v); lut[i * 3] = v.x; lut[i * 3 + 1] = v.y; lut[i * 3 + 2] = v.z; }
  return {
    N, lut,
    /** J(0~9, 소수 가능) → out(Vector3). 새 객체를 만들지 않는다 */
    sample(J, out) {
      const f = Math.min(N - 0.0001, Math.max(0, (J + 1) * PER)), i = f | 0, t = f - i, a = i * 3;
      out.set(lut[a] + (lut[a + 3] - lut[a]) * t, lut[a + 1] + (lut[a + 4] - lut[a + 1]) * t, lut[a + 2] + (lut[a + 5] - lut[a + 2]) * t);
      return out;
    },
  };
}
