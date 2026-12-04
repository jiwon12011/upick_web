// 시안 D — 밤하늘 별 (THREE.Points 1개 = 드로우콜 1)
// A의 STARS(Canvas2D 3층)를 GL로 옮긴 단순판: 층 대신 실제 깊이(z)에 뿌려 두면 카메라가 아래로 내려갈 때
// 원근만으로 먼 별은 느리게·가까운 별은 빠르게 흐른다(패럴랙스 계산 없음). 반짝임은 셰이더 uTime — CPU는 매 프레임 아무것도 안 한다.
// 성운·지평선 잔광은 CSS 배경(.d-sky)이 맡는다 (GL 실패 시에도 하늘이 남게).

const TINTS = [[1, 1, 1], [0.81, 0.86, 1], [1, 0.89, 0.77]];   // 흰 · 청백 · 웜 (A와 같은 색)

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * @param opts.count   별 개수 (데스크톱 2500 / 모바일 1200 예산)
 * @param opts.yTop / yBottom  카메라가 지나는 세로 범위(월드) — 이 범위 + 시야 여유만큼 채운다
 * @param opts.camZ    카메라 z (시야 폭 계산용)
 * @param opts.aspect  가로 시야 배율 계산용 (빌드 시점 값, 여유 1.25배)
 */
export function createStars(THREE, { count, yTop, yBottom, camZ, aspect, fovDeg }) {
  const rand = mulberry32(1977);
  const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), info = new Float32Array(count * 4);
  const tanH = Math.tan((fovDeg * Math.PI) / 360) * 1.25;
  const asp = Math.min(2.4, Math.max(0.5, aspect));
  for (let i = 0; i < count; i++) {
    const z = -6 - 64 * Math.pow(rand(), 0.6);            // 먼 쪽이 촘촘
    const dist = camZ - z, half = dist * tanH;
    pos[i * 3] = (rand() * 2 - 1) * half * asp;
    pos[i * 3 + 1] = yBottom - half + rand() * (yTop - yBottom + half * 2);
    pos[i * 3 + 2] = z;
    const tr = rand(), c = TINTS[tr < 0.72 ? 0 : tr < 0.9 ? 1 : 2];
    col.set(c, i * 3);
    const mag = Math.pow(rand(), 2.4);                    // 대부분 작고 흐리게, 드물게 크고 밝게
    info[i * 4] = 0.05 + mag * 0.16;                      // 월드 크기
    info[i * 4 + 1] = 0.25 + mag * 0.7;                   // 기본 알파
    info[i * 4 + 2] = 0.9 + rand() * 2.0;                 // 반짝임 각속도(rad/s)
    info[i * 4 + 3] = rand() * Math.PI * 2;               // 위상
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));

  const uniforms = { uTime: { value: 0 }, uScale: { value: 1 }, uMaxPx: { value: 6 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec3 aColor; attribute vec4 aInfo;
      uniform float uTime; uniform float uScale; uniform float uMaxPx;
      varying vec3 vC; varying float vA;
      void main(){
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = aInfo.x * uScale / -mv.z;
        gl_PointSize = clamp(px, 1.0, uMaxPx);
        float tw = 1.0 - 0.45 * (0.5 + 0.5 * sin(uTime * aInfo.z + aInfo.w));
        vA = aInfo.y * tw * min(px, 1.0);   // 1px보다 작게 계산된 별은 크기 대신 밝기로 줄인다 (깜빡이는 점 방지)
        vC = aColor;
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vA;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d); a *= a;
        gl_FragColor = vec4(vC, a * vA);
      }`,
  });
  const points = new THREE.Points(geo, material);
  points.frustumCulled = false;   // 넓은 범위 1덩어리 — 컬링 계산 무의미
  // 투명 큐라 불투명 U 다음에 그려진다 — depthTest(기본 켬)로 U 뒤 별은 가려진다

  /** 리사이즈: 월드 크기 → 픽셀 크기 배율 (화면 높이 px × dpr / 시야 높이@거리1) */
  function resize(hPx, dpr, fov) {
    uniforms.uScale.value = (hPx * dpr) / (2 * Math.tan((fov * Math.PI) / 360));
    uniforms.uMaxPx.value = 5 * dpr;
  }
  return { points, uniforms, resize };
}
