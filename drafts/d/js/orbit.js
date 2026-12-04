// 시안 D — ORBIT 카드 링 (InstancedMesh 1개 = 드로우콜 1, 아틀라스 텍스처 1장)
// 서 있는 U 둘레를 이미지 카드 11장(세로 3:4)이 링으로 돈다. 링은 화면 기준 좌표(카메라 상대)에 놓여 U 중심을 따라간다.
//   · 카드: 링 접선을 따라 살짝 휜 곡면(버텍스 셰이더), 둥근 모서리(프래그먼트 마스크), 항상 바깥을 향함, 뒷면은 디밍
//   · 회전: 자동 .05rad/s + 스크롤 속도(감쇠)를 각속도에 더함 → 스크롤하면 샥 빨라지고 멈추면 천천히 돌아온다
//   · 호버(pointer fine만): 가장 가까운 앞 카드를 .3 당기고 1.08배, 나머지 디밍, 링 감속 — 레이캐스트 없이 카드 중심의 화면 투영 거리로 판정
//   · 등장(CHECK→ORBIT): 카드가 stagger로 커지며 나타남 / 퇴장(ORBIT→PICK): 링 수축 + 10장 stagger 페이드, 첫 장만 정면에 남음
// 이미지는 drafts/d/img/orbit/temp-01~11.webp (임시 — 최종 이미지로 교체 예정, HANDOFF.md 참고)
// 텍스처: 구간 2부터 지연 로드 → 캔버스 아틀라스에 cover로 그려 CanvasTexture 1장 → renderer.initTexture로 미리 업로드.
//   데스크톱 1280×1281(셀 320×427) / 모바일 960×960(셀 240×320) — mip 포함 약 6.5MB / 3.7MB

const TAU = Math.PI * 2;
const N_MAX = 11, COLS = 4, ROWS = 3;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const VERT = `
  attribute float aCell; attribute vec3 aState;   // aState: x 알파, y 호버, z 디밍
  uniform float uBend;
  varying vec2 vUv; varying vec3 vS; varying float vCell;
  void main(){
    vec3 p = position;
    p.z -= p.x * p.x * uBend;                       // 링 접선을 따라 중심 쪽으로 휨
    mat4 m = modelMatrix;
    #ifdef USE_INSTANCING
      m = modelMatrix * instanceMatrix;
    #endif
    vUv = uv; vS = aState; vCell = aCell;
    gl_Position = projectionMatrix * viewMatrix * m * vec4(p, 1.0);
  }`;
const FRAG = `
  uniform sampler2D uTex; uniform vec2 uGrid;
  varying vec2 vUv; varying vec3 vS; varying float vCell;
  void main(){
    float c = mod(vCell + 0.5, uGrid.x), r = floor((vCell + 0.5) / uGrid.x);
    vec2 auv = vec2((floor(c) + vUv.x) / uGrid.x, 1.0 - (r + 1.0) / uGrid.y + vUv.y / uGrid.y);
    vec3 col = texture2D(uTex, auv).rgb;
    // 둥근 모서리 (3:4 카드, 반경 = 폭의 9%)
    vec2 q = (vUv - 0.5) * vec2(3.0, 4.0);
    float d = length(max(abs(q) - vec2(1.5, 2.0) + 0.27, 0.0)) - 0.27;
    float mask = 1.0 - smoothstep(-0.03, 0.01, d);
    float rim = smoothstep(-0.07, 0.0, d) * 0.35;      // 가장자리 얇은 밝은 테
    float k = mix(1.0, 0.42, vS.z) + vS.y * 0.12;
    float a = vS.x * mask;
    if (!gl_FrontFacing) { col *= 0.38; a *= 0.8; k = 1.0; }   // 뒷면 디밍
    col = col * k + vec3(0.8, 0.88, 1.0) * rim * (0.4 + vS.y);
    gl_FragColor = vec4(col, a);
  }`;

export function createOrbit(THREE, ctx) {
  const { view } = ctx;
  const cols = view.coarse || view.portrait ? { w: 240, h: 320 } : { w: 320, h: 427 };
  const geo = new THREE.PlaneGeometry(1, 4 / 3, 8, 1);
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(new Float32Array(N_MAX), 1));
  geo.setAttribute('aState', new THREE.InstancedBufferAttribute(new Float32Array(N_MAX * 3), 3));
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTex: { value: null }, uGrid: { value: new THREE.Vector2(COLS, ROWS) }, uBend: { value: 0.1 } },
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N_MAX);
  mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false; mesh.count = 0;
  const cell = geo.attributes.aCell, st = geo.attributes.aState;

  // 스크래치 (매 프레임 할당 없음)
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), tgt = new THREE.Vector3();
  const qr = new THREE.Quaternion(), qy = new THREE.Quaternion(), qc = new THREE.Quaternion(), qid = new THREE.Quaternion(), eul = new THREE.Euler();
  const yAxis = new THREE.Vector3(0, 1, 0), proj = new THREE.Vector3(), camP = new THREE.Vector3();
  const order = new Int8Array(N_MAX), dist = new Float32Array(N_MAX), hov = new Float32Array(N_MAX), alpha = new Float32Array(N_MAX);

  const S = { ang: 0.6, boost: 0, lastJ: NaN, lastT: -1, any: 0, px: 9, py: 9, loaded: false, ready: false, hoverOk: !view.coarse };
  addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || S.hoverOk === false) return;
    S.px = (e.clientX / innerWidth) * 2 - 1; S.py = -(e.clientY / innerHeight) * 2 + 1;
  }, { passive: true });
  addEventListener('pointerleave', () => { S.px = S.py = 9; });

  /** 아틀라스 로드 (구간 2부터 한 번). 다 그린 뒤 initTexture로 GPU에 미리 올린다 */
  function load() {
    if (S.loaded) return;
    S.loaded = true;
    const cv = document.createElement('canvas');
    cv.width = cols.w * COLS; cv.height = cols.h * ROWS;
    const g = cv.getContext('2d');
    g.fillStyle = '#10142a'; g.fillRect(0, 0, cv.width, cv.height);
    const jobs = [];
    for (let i = 0; i < N_MAX; i++) {
      const img = new Image();
      img.decoding = 'async';
      img.src = new URL(`../img/orbit/temp-${String(i + 1).padStart(2, '0')}.webp`, import.meta.url).href;
      jobs.push(img.decode().then(() => {
        const cx = (i % COLS) * cols.w, cy = Math.floor(i / COLS) * cols.h;
        const s = Math.max(cols.w / img.naturalWidth, cols.h / img.naturalHeight);   // cover
        const w = img.naturalWidth * s, h = img.naturalHeight * s;
        g.drawImage(img, cx + (cols.w - w) / 2, cy + (cols.h - h) / 2, w, h);
      }).catch(() => {}));
    }
    Promise.all(jobs).then(() => {
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.NoColorSpace;      // 다른 장면 셰이더와 같이 sRGB 값을 그대로 출력
      tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
      mat.uniforms.uTex.value = tex;
      ctx.renderer?.initTexture?.(tex);
      S.ready = true;
    });
  }

  /**
   * 매 프레임(구간 3·4 훅에서 불리지만 같은 프레임엔 한 번만).
   * jt = J - ORBIT 구간 번호.  -1..0 등장 · 0 정위치 · 0.12..0.8 수축/퇴장 · 1.2..1.7 남은 한 장 퇴장
   * center = U 중심(카메라 상대가 아닌 월드, x·y)
   */
  function tick(ctx2, jt, cx, cy, tx, ty) {
    if (ctx2.time === S.lastT && S.lastT !== 0) return;
    S.lastT = ctx2.time;
    const { camera, dt, reduced } = ctx2;
    const portrait = view.portrait, n = portrait ? 8 : 11;
    const halfW = view.halfW, halfH = view.halfH;

    // 링 크기: 가로 W = .28 halfH (R = 4.2 W) · 세로는 반경을 폭 기준으로 줄인다 (R = 3.4 W)
    let W, R;
    if (portrait) { R = 0.95 * halfW; W = R / 3.0; } else { W = 0.28 * halfH; R = 4.2 * W; }
    mat.uniforms.uBend.value = 0.5 / R;

    // 각속도: 자동 + 스크롤 속도 감쇠
    const dJ = Number.isNaN(S.lastJ) ? 0 : Math.abs(ctx2.J - S.lastJ);
    S.lastJ = ctx2.J;
    if (!reduced && dt > 0) {
      S.boost = Math.max(S.boost * Math.exp(-dt * 2.4), Math.min(4, (dJ / dt) * 1.1));
      S.ang += (0.05 + S.boost) * (1 - 0.75 * S.any) * dt;
    }

    // 호버 대상 (가장 가까운 앞 카드)
    let hit = -1, best = 0.1;
    const active = S.hoverOk && !reduced && jt > -0.35 && jt < 0.5 && S.px < 5;
    camP.copy(camera.position);
    eul.set(0.26, 0, -0.1); qr.setFromEuler(eul);                     // 링 기울기: X +15° (앞 카드가 아래로) · Z -6°

    const enter = jt, e = clamp01((jt - 0.12) / 0.7);
    const ringS = (0.45 + 0.55 * smooth(-0.6, -0.05, enter)) * (1 - 0.72 * smooth(0, 0.85, e));
    let vis = 0;
    for (let i = 0; i < n; i++) {
      const a = S.ang + (i * TAU) / n;
      const cs = Math.cos(a), sn = Math.sin(a);
      let al = smooth(-0.8 + i * 0.04, -0.3 + i * 0.04, enter) * ((1 - 0.15 * smooth(0.2, 0.9, cs)));
      if (i > 0) al *= 1 - smooth(i * 0.04, 0.4 + i * 0.04, e);
      else al *= 1 - smooth(1.2, 1.7, jt);
      if (reduced) al = jt > -0.5 && jt < 0.6 ? (1 - 0.15 * smooth(0.2, 0.9, cs)) : (i === 0 && jt >= 0.6 && jt < 1.5 ? 1 : 0);
      alpha[i] = al;
      pos.set(R * ringS * sn, 0, R * ringS * cs).applyQuaternion(qr);
      pos.x += cx; pos.y += cy;
      qy.setFromAxisAngle(yAxis, a); qc.copy(qr).multiply(qy);
      let sc = W;
      if (i === 0) {                                      // 첫 장만 정면으로 남는다
        const m = smooth(0.35, 0.95, e);
        pos.x += (tx - pos.x) * m; pos.y += (ty - pos.y) * m; pos.z += (0.2 - pos.z) * m;
        qc.slerp(qid, m); sc *= 1 + 0.3 * m;
      }
      // 호버 판정
      proj.copy(pos).project(camera);
      const dd = Math.hypot((proj.x - S.px), (proj.y - S.py));
      if (active && cs > 0.1 && al > 0.5 && dd < best) { best = dd; hit = i; }
      dist[i] = (pos.x - camP.x) ** 2 + (pos.y - camP.y) ** 2 + (pos.z - camP.z) ** 2;
      // 임시로 행렬 대신 상태만 저장 — 정렬 뒤 한 번에 기록
      alphaPos[i * 3] = pos.x; alphaPos[i * 3 + 1] = pos.y; alphaPos[i * 3 + 2] = pos.z;
      quats[i * 4] = qc.x; quats[i * 4 + 1] = qc.y; quats[i * 4 + 2] = qc.z; quats[i * 4 + 3] = qc.w;
      scales[i] = sc;
      if (al > 0.01) vis++;
    }
    // 호버 값 · 링 감속 계수
    let any = 0;
    for (let i = 0; i < n; i++) {
      hov[i] += ((i === hit ? 1 : 0) - hov[i]) * (1 - Math.exp(-dt * 10));
      if (hov[i] > any) any = hov[i];
    }
    S.any += (any - S.any) * (1 - Math.exp(-dt * 6));

    // 먼 카드부터(알파 블렌딩 순서) 기록
    for (let i = 0; i < n; i++) order[i] = i;
    for (let i = 1; i < n; i++) { const o = order[i]; let j = i - 1; while (j >= 0 && dist[order[j]] < dist[o]) { order[j + 1] = order[j]; j--; } order[j + 1] = o; }
    for (let s = 0; s < n; s++) {
      const i = order[s], h = hov[i];
      pos.set(alphaPos[i * 3], alphaPos[i * 3 + 1], alphaPos[i * 3 + 2]);
      pos.z += 0.3 * W * h;                               // 호버: 앞으로 .3
      qc.set(quats[i * 4], quats[i * 4 + 1], quats[i * 4 + 2], quats[i * 4 + 3]);
      scl.setScalar(scales[i] * (1 + 0.08 * h));
      m4.compose(pos, qc, scl);
      mesh.setMatrixAt(s, m4);
      cell.setX(s, i);
      st.setXYZ(s, alpha[i], h, S.any * (1 - h) * 0.58);
    }
    mesh.instanceMatrix.needsUpdate = true; cell.needsUpdate = true; st.needsUpdate = true;
    mesh.count = n;
    mesh.visible = S.ready && vis > 0;
    void tgt;
  }

  const alphaPos = new Float32Array(N_MAX * 3), quats = new Float32Array(N_MAX * 4), scales = new Float32Array(N_MAX);
  return { mesh, tick, load, state: S };
}
