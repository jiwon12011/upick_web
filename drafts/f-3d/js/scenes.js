// 시안 F-3D — 정거장 10개의 소품 + 정거장 사이를 잇는 공용 연출(타일 보드→카드, 푸터의 먼 점)
// 규칙: 팔레트는 보라 · 핑크 · 크림. 정거장당 소품 1~2개 + 구슬. 그룹은 |J-k|<1일 때만 켜지고(stage.js) 같은 때만 update가 돈다.
// 움직임: 한 화면에서 2종 이하. 읽는 동안(c.move ≤ .25)엔 배경 움직임을 줄인다. 도착 연출(톤암·왕관·하트)은 도착 후 시간(c.arT)의 함수라 되감겨도 같다.
import { PER } from './path.js';

const TAU = Math.PI * 2;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutBack = (t) => { const c = 1.70158; t = clamp01(t) - 1; return 1 + (c + 1) * t * t * t + c * t * t; };
// 감쇠 스프링 0→1(오버슈트 약 15%)
const springOut = (t) => (t <= 0 ? 0 : 1 - Math.exp(-5.5 * t) * Math.cos(11 * t));

const PAL = { purple: '#A87BFF', deep: '#7A4FD6', pink: '#FF7EB6', hot: '#FF5C9A', cream: '#FFF6E4', lav: '#CDB6FF', peach: '#FFB48A', plum: '#2A1B45' };
const BEAD_COLS = ['#A87BFF', '#FF7EB6', '#FFF1D6', '#CDB6FF', '#FF9CC8', '#8A5CE8'];

export function buildScenes(K) {
  const { THREE, mat, merge, xf, rbox, beads, blob, beam } = K;
  const v3 = K.v3;

  // ---------- 공용 재질 ----------
  const mCream = mat({ a: '#FFFAEC', b: '#F1DFCF', rim: '#A98AE0', rimK: 0.5, spec: 0.22, y0: -2, y1: 2 });
  const mStatic = mat({ useCol: true, rim: '#7A4FD6', rimK: 0.4, spec: 0.35 });                 // 정점 색(합친 소품)
  const mBead = mat({ useCol: true, rim: '#7A4FD6', rimK: 0.42, spec: 0.7, floaty: true });     // 구슬(둥둥)
  const mHeart = mat({ a: '#FF9B63', b: '#FF4F8E', rim: '#B24FD6', rimK: 0.5, spec: 0.9, y0: -1, y1: 1.1 });
  const mCrown = mat({ a: '#FFC78A', b: '#FF7EB6', rim: '#9A3FD0', rimK: 0.4, spec: 0.9, y0: 0, y1: 0.9 });
  const mCheck = mat({ a: '#FFF6E4', b: '#FFE3C9', rim: '#B24FD6', rimK: 0.35, spec: 0.6, y0: -1, y1: 1 });
  const mBadge = mat({ a: '#FF9CC8', b: '#FF5C9A', rim: '#8A3FC8', rimK: 0.5, spec: 0.7, y0: -1, y1: 1 });
  const mGlow = mat({
    a: '#CDB6FF', unlit: true, transparent: true, alpha: 0.55,
    hook: 'alpha = uAlpha * pow(smoothstep(1.0, 0.0, length(vUv - 0.5) * 2.0), 1.6);',
  });
  const mGlass = mat({
    a: '#DCCBFF', b: '#FFD3E6', unlit: true, transparent: true, alpha: 0.3, side: THREE.DoubleSide, y0: -4, y1: 4,
    hook: `float dg = abs(fract((vUv.x + vUv.y) * 1.3 + 0.1) - 0.5); alpha = uAlpha * (0.8 + 0.7 * smoothstep(0.1, 0.0, abs(dg - 0.3)));
           float ed = max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)); base = mix(base, vec3(0.66, 0.48, 1.0), smoothstep(0.46, 0.5, ed)); alpha = mix(alpha, 0.9, smoothstep(0.47, 0.5, ed));`,
  });
  // 리본류(스트립): 보라 → 핑크, 가장자리는 어두운 보라(흰색 없음). 정거장 사이 강조선 없음
  const stripHook = `base = mix(vec3(0.659, 0.482, 1.0), vec3(1.0, 0.494, 0.714), smoothstep(0.0, 1.0, vUv.y));
    float eg = pow(abs(vUv.x), 3.0); base = mix(base, vec3(0.478, 0.31, 0.839), eg * 0.85); rimK = 0.0;`;
  const mStrip = mat({ spec: 0.3, hook: stripHook, side: THREE.DoubleSide });
  // 크림 LP: 홈 · 라벨 · 회전 단서(반사 부채꼴 + 노치). uJelly = 젤리 판 모드(0 크림 LP → 1 젤리)
  const mDisc = mat({
    a: '#E9D8C4', rim: '#9A6FE0', rimK: 0.35, spec: 0.2, y0: -1, y1: 1,
    uniforms: { uLabA: { value: v3('#FF7EB6') }, uLabB: { value: v3('#A87BFF') }, uJelly: { value: 0 } },
    fragHead: 'uniform vec3 uLabA, uLabB; uniform float uJelly;',
    hook: `float r = length(vL.xz); float a = atan(vL.z, vL.x); float top = step(0.043, vL.y);
      vec3 vin = vec3(1.0, 0.955, 0.87);
      float gr = 0.5 + 0.5 * sin(r * 135.0);
      vec3 lp = mix(vin * 0.84, vin, 0.4 + 0.6 * gr);
      lp = mix(lp, lp * vec3(0.9, 0.82, 1.0), smoothstep(2.05, 2.45, r));
      lp += vec3(1.0, 0.86, 0.92) * pow(max(sin(a * 2.0 + 0.5), 0.0), 6.0) * 0.16 * smoothstep(0.9, 1.3, r);
      lp *= 1.0 - 0.18 * smoothstep(0.1, 0.0, abs(a - 1.2)) * step(1.05, r) * step(r, 2.3);
      float lab = 1.0 - smoothstep(0.8, 0.84, r);
      lp = mix(lp, mix(uLabA, uLabB, clamp(r / 0.8, 0.0, 1.0) * 0.8 + 0.2 * sin(a * 3.0)), lab);
      lp = mix(lp, vec3(0.2, 0.12, 0.3), 1.0 - smoothstep(0.05, 0.09, r));
      vec3 jl = mix(vec3(1.0, 0.6, 0.4), vec3(0.72, 0.55, 0.98), smoothstep(-2.4, 2.4, vL.x));
      jl = mix(jl, vec3(1.0, 0.44, 0.72), 0.35 + 0.3 * sin(a * 2.0 + r * 1.4));
      jl = mix(jl, vec3(1.0, 0.93, 0.95), 1.0 - smoothstep(0.1, 0.5, r) * 0.0) * (0.85 + 0.2 * smoothstep(2.3, 0.2, r));
      base = mix(base, mix(lp, jl, uJelly), top);
      spec = mix(0.12, 0.75, uJelly); rimK = mix(0.3, 0.55, uJelly);`,
  });

  const rgbOf = (hex) => v3(hex);
  const Q = { low: K.low };
  const mk = (k) => { const g = new THREE.Group(); g.visible = false; return { k, group: g }; };
  const ring = (n, rad, y0, y1, seed = 0) => Array.from({ length: n }, (_, i) => {   // 구슬 자리: 원통 둘레에 흩뿌림
    const a = (i / n) * TAU + seed, rr = rad * (1.0 + 0.3 * ((i * 7 + seed * 3) % 5) / 5);
    return { p: [Math.cos(a) * rr, lerp(y0, y1, ((i * 5 + 2) % n) / n), Math.sin(a) * rr * 0.3 - 1.8], r: [0.1, 0.17, 0.25, 0.13, 0.2][i % 5], c: BEAD_COLS[i % BEAD_COLS.length] };
  });

  // =====================================================================
  // S1 hero — 젤리 U(가이드, stage.js) + 구슬 궤도
  // =====================================================================
  const s0 = mk(0);
  {
    const b = beads([[2.4, 1.6, -0.5, 0.22, 0], [3.2, -0.2, 0.2, 0.3, 1], [2.1, -1.3, 0.4, 0.14, 2], [-0.4, 2.3, -1.2, 0.16, 3], [3.6, 1.9, -1.4, 0.12, 4], [1.2, 2.5, 0.2, 0.2, 1], [2.9, 0.9, -1.8, 0.25, 5]].map(([x, y, z, r, c]) => ({ p: [x, y, z], r, c: BEAD_COLS[c] })), mBead);
    s0.group.add(b, blob(3.6, -1.85));
    s0.update = (c) => { b.rotation.y = c.T * 0.12 * c.move; };
  }

  // =====================================================================
  // S2 breath — 크림 LP 턴테이블 + 톤암 (setDisc로 크림/젤리 전환)
  // =====================================================================
  const s1 = mk(1);
  const lp = { jelly: 0, jellyTo: 0, spin: 0 };
  {
    const plinth = new THREE.Mesh(merge([
      { g: rbox(6.5, 0.5, 5.4, 0.34, 0.08), m: xf([0, -1.4, 0]), col: '#FBEBD6' },
      { g: new THREE.CylinderGeometry(0.4, 0.46, 0.32, 24), m: xf([2.7, -1.0, -1.95]), col: PAL.pink },
      { g: new THREE.CylinderGeometry(0.16, 0.16, 0.06, 16), m: xf([0, -1.0, 0]), col: PAL.deep },
      ...[[-2.7, -2.1], [2.7, 2.1], [-2.7, 2.1], [2.7, -2.1]].map(([x, z]) => ({ g: new THREE.SphereGeometry(0.2, 10, 8), m: xf([x, -1.72, z]), col: PAL.purple })),
      { g: rbox(1.5, 0.14, 0.62, 0.2, 0.04), m: xf([-2.2, -1.1, 2.0]), col: PAL.lav },   // 작은 버튼 슬랩
    ]), mStatic);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.09, 72), mDisc);
    disc.position.y = -1.0;
    // 톤암: 피벗 그룹(yaw) → 암 메시. 암 끝 = -x
    const pivot = new THREE.Group(); pivot.position.set(2.7, -0.86, -1.95);
    const arm = new THREE.Mesh(merge([
      { g: new THREE.BoxGeometry(2.45, 0.09, 0.09), m: xf([-1.15, 0, 0]), col: PAL.purple },
      { g: rbox(0.62, 0.12, 0.3, 0.1, 0.03), m: xf([-2.45, -0.02, 0]), col: PAL.pink },
      { g: new THREE.CylinderGeometry(0.2, 0.2, 0.36, 16), m: xf([0.5, 0, 0], [Math.PI / 2, 0, 0]), col: PAL.deep },
      { g: new THREE.SphereGeometry(0.17, 12, 10), m: xf([0, 0, 0]), col: PAL.cream },
    ]), mStatic);
    pivot.add(arm);
    const b = beads(ring(7, 4.9, -1.5, 0.8, 1.1), mBead);
    s1.group.add(plinth, disc, pivot, b, blob(7.4, -1.78));
    // 암 각도: 대기(원판 밖, 살짝 들림) → 재생(바늘이 홈 위)
    s1.update = (c) => {
      const t = c.reduced ? 1 : sstep(0.25, 1.35, c.arT);
      pivot.rotation.y = lerp(-0.3, 0.5, t);
      arm.rotation.z = lerp(-0.2, 0.0, t);
      // 판 회전(읽는 동안은 느리게 · 이동 중 빠르게). 젤리 판은 두껍게
      lp.jelly += (lp.jellyTo - lp.jelly) * (1 - Math.exp(-c.dt * 6));
      mDisc.uniforms.uJelly.value = lp.jelly;
      disc.scale.y = 1 + 2.4 * lp.jelly; disc.position.y = -1.0 + 0.045 * 2.4 * lp.jelly;
      lp.spin += c.dt * (0.5 + 1.1 * c.move) * t * (c.reduced ? 0 : 1);
      disc.rotation.y = lp.spin;
      c.lpSpin = lp.spin;
      b.rotation.y = c.T * 0.1 * c.move;
    };
    s1.setDisc = (m) => { lp.jellyTo = m === 'jelly' ? 1 : 0; };
    s1.setTint = (rgb) => { mDisc.uniforms.uLabA.value.set(...rgb.map((x) => Math.min(1, x + (1 - x) * 0.12))); mDisc.uniforms.uLabB.value.set(...rgb.map((x) => x * 0.8)); };
  }

  // =====================================================================
  // S3 vote — 하트 받침 + 젤리 하트(→ U) + 빛줄기
  // =====================================================================
  const s2 = mk(2);
  {
    const pts = []; for (let i = 0; i < 44; i++) { const t = (i / 44) * TAU; pts.push(new THREE.Vector2((16 * Math.sin(t) ** 3) / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17)); }
    const hs = new THREE.Shape(pts);
    const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.2, bevelSegments: 4, curveSegments: 4 });
    hg.center();
    const heart = new THREE.Mesh(hg, mHeart);
    heart.position.set(0, 0.45, 0.3); heart.scale.setScalar(1.45);
    const base = new THREE.Mesh(merge([
      { g: new THREE.CylinderGeometry(1.95, 2.1, 0.34, 40), m: xf([0, -1.55, 0]), col: '#FBEBD6' },
      { g: new THREE.CylinderGeometry(1.45, 1.6, 0.3, 40), m: xf([0, -1.25, 0]), col: PAL.pink },
      { g: new THREE.CylinderGeometry(0.95, 1.05, 0.26, 40), m: xf([0, -0.97, 0]), col: PAL.lav },
      { g: rbox(1.4, 2.2, 0.16, 0.3, 0.05), m: xf([-2.35, -0.4, -0.6], [0, 0.4, 0.1]), col: '#E9DCFF' },   // 폰 슬랩 받침(장식)
    ]), mStatic);
    const bm = beam(0.5, 2.2, 6, '#FFC9E3', 0.22); bm.position.set(0, 2.2, 0);
    const b = beads(ring(7, 3.0, -0.9, 2.4, 2.0), mBead);
    s2.group.add(base, heart, bm, b, blob(5.2, -1.78));
    s2.update = (c) => {
      const pu = c.reduced ? 1 : springOut((c.arT - 0.55) / 1.0);   // U가 하트에서 튀어나오는 시점
      c.popU = pu;
      const hv = c.reduced ? 0 : 1 - sstep(0.4, 0.72, c.arT);
      const bob = c.reduced ? 0 : Math.sin(c.T * 2.2) * 0.05 * c.move;
      heart.visible = hv > 0.01;
      heart.scale.setScalar(Math.max(0.0001, 1.45 * hv));
      heart.position.y = 0.45 + bob;
      heart.rotation.y = c.reduced ? 0.35 : Math.sin(c.T * 0.7) * 0.4 * c.move + 0.2;
      b.rotation.y = c.T * 0.1 * c.move;
    };
  }

  // =====================================================================
  // S4 check — 부채꼴 카드 판 + 체크 뱃지(스프링) + U
  // =====================================================================
  const s3 = mk(3);
  {
    const plates = new THREE.Mesh(merge([
      { g: rbox(3.0, 4.3, 0.2, 0.5, 0.06), m: xf([-1.9, 0.1, -0.7], [0, 0.5, 0.06]), col: '#CDB2FF' },
      { g: rbox(3.0, 4.3, 0.2, 0.5, 0.06), m: xf([0.0, 0.35, -1.1], [0, 0, 0]), col: '#FBEBD6' },
      { g: rbox(3.0, 4.3, 0.2, 0.5, 0.06), m: xf([1.9, 0.1, -0.7], [0, -0.5, -0.06]), col: '#FFA0CB' },
      { g: new THREE.CylinderGeometry(1.5, 1.7, 0.3, 36), m: xf([0, -1.85, 0.3]), col: PAL.lav },
    ]), mStatic);
    const badge = new THREE.Group();
    badge.add(new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.34, 40), mBadge));
    badge.children[0].rotation.x = Math.PI / 2;
    const chk = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-0.42, 0.0, 0), new THREE.Vector3(-0.12, -0.34, 0), new THREE.Vector3(0.46, 0.34, 0)]), 20, 0.12, 10, false), mCheck);
    chk.position.z = 0.22; badge.add(chk);
    badge.position.set(1.2, 2.3, 1.5); badge.rotation.set(0, -0.2, 0.12);
    const b = beads(ring(7, 3.3, -0.8, 2.6, 0.6), mBead);
    s3.group.add(plates, badge, b, blob(5.8, -1.98));
    s3.update = (c) => {
      const t = c.reduced ? 1 : easeOutBack(clamp01((c.arT - 0.35) / 0.5));
      badge.scale.setScalar(Math.max(0.0001, t));
      badge.rotation.y = -0.2 + (c.reduced ? 0 : Math.sin(c.T * 0.8) * 0.12 * c.move);
      plates.rotation.y = c.reduced ? 0 : Math.sin(c.T * 0.5) * 0.05 * c.move;
      b.rotation.y = c.T * 0.1 * c.move;
    };
  }

  // =====================================================================
  // S5 winner — 시상대 + 왕관 낙하 → 젤리 출렁
  // =====================================================================
  const s4 = mk(4);
  const CROWN_REST = [0.78, 2.34, 0.0];
  {
    const pod = new THREE.Mesh(merge([
      { g: rbox(1.95, 1.75, 1.7, 0.3, 0.07), m: xf([0, -0.93, 0]), col: '#FBEBD6' },
      { g: rbox(1.75, 1.15, 1.6, 0.3, 0.07), m: xf([-1.95, -1.22, 0.05]), col: '#C9AEFF' },
      { g: rbox(1.75, 0.75, 1.6, 0.3, 0.07), m: xf([1.95, -1.42, 0.05]), col: '#FF9CC8' },
      { g: rbox(5.9, 0.22, 2.2, 0.1, 0.05), m: xf([0, -1.9, 0]), col: '#E4D3FF' },
    ]), mStatic);
    const cs = new THREE.Shape();
    [[-0.65, 0], [0.65, 0], [0.74, 0.78], [0.36, 0.4], [0, 0.95], [-0.36, 0.4], [-0.74, 0.78]].forEach(([x, y], i) => (i ? cs.lineTo(x, y) : cs.moveTo(x, y)));
    const cg = new THREE.ExtrudeGeometry(cs, { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 3 });
    cg.center();
    const crown = new THREE.Mesh(cg, mCrown);
    crown.scale.setScalar(0.62);
    const bm = beam(0.4, 2.8, 7.5, '#E6D6FF', 0.24); bm.position.set(0, 3.0, 0);
    const b = beads(ring(10, 3.3, -0.4, 3.4, 0.2), mBead);
    s4.group.add(pod, crown, bm, b, blob(6.6, -2.02));
    s4.update = (c) => {
      // 낙하: .25~.75초(가속) → 착지. 착지 후 U가 출렁(스프링)
      const k = c.reduced ? 1 : clamp01((c.arT - 0.25) / 0.5), fall = (1 - k) * (1 - k);
      crown.position.set(CROWN_REST[0], CROWN_REST[1] + 6.5 * fall, CROWN_REST[2]);
      crown.rotation.set(0, (1 - k) * 5.0, -0.2 * k);
      crown.visible = c.arT > 0.02 || c.reduced;
      const h = c.reduced ? 0 : Math.max(0, c.arT - 0.75);
      if (!c.reduced && c.arT > 0.75) { c.ux.wob = Math.exp(-h * 2.8) * 1.0; c.ux.squash = Math.sin(h * 20) * Math.exp(-h * 5.5) * 0.12; }
      b.rotation.y = c.T * 0.1 * c.move;
    };
  }

  // =====================================================================
  // S6 전광판 — 크림 프레임 + LED 판(타일은 아래 tiles가 채움) + 라벤더 글로우
  // =====================================================================
  const s5 = mk(5);
  {
    const frame = new THREE.Mesh(merge([
      { g: rbox(13.7, 8.0, 0.7, 0.6, 0.1), m: xf([0, 0, -0.05]), col: '#FAF7F4' },
      { g: rbox(12.3, 7.0, 0.2, 0.3, 0.05), m: xf([0, 0, 0.32]), col: '#1E1040' },
      { g: rbox(1.0, 2.2, 0.5, 0.3, 0.05), m: xf([0, -5.3, -0.2]), col: '#EADFFF' },
    ]), mStatic);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(30, 19), mGlow); glow.position.z = -1.5; K.fx.push(glow);
    const board = new THREE.Group(); board.add(frame, glow);
    s5.group.add(board, blob(11, -5.3));
    s5.update = (c) => { const k = Math.max(0.0001, 1 - sstep(5.0, 5.28, c.J)); board.scale.set((c.mobile ? 0.26 : 1) * k, (c.mobile ? 0.58 : 1) * k, k); };
  }

  // =====================================================================
  // S7 릴 — 나선 리본(카드는 tiles). 스크롤 속도가 흐름을 만든다
  // =====================================================================
  const s6 = mk(6);
  const HELIX = { R: 3.7, top: 2.2, h: 4.6, turn: 1.9 * Math.PI, start: -0.35 * Math.PI };
  {
    const seg = 90, pos = [], nor = [], uvs = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const s = i / seg, th = HELIX.start + s * HELIX.turn, y = HELIX.top - s * HELIX.h, cx = Math.cos(th), cz = Math.sin(th);
      [-1, 1].forEach((sd) => { pos.push(cx * HELIX.R, y + sd * 0.16, cz * HELIX.R); nor.push(cx, 0, cz); uvs.push(sd, s); });
      if (i < seg) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    const strip = new THREE.Mesh(g, mStrip);
    const b = beads(ring(6, 5.6, -1.5, 2.6, 0.9), mBead);
    s6.group.add(strip, b, blob(11, -3.4));
    s6.update = (c) => { b.rotation.y = c.T * 0.1 * c.move; };
  }

  // =====================================================================
  // S8 벤토 — 격자 셀 배경(3D는 물러나고 안개가 짙어짐)
  // =====================================================================
  const s7 = mk(7);
  {
    const cells = [], cols = ['#EDE3FF', '#FBEBD6', '#FFD9EA', '#D9C6FF', '#FFF9EE'];
    const nx = 9, ny = 5;
    for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
      const x = (ix - (nx - 1) / 2) * 2.3, y = (iy - (ny - 1) / 2) * 2.3, i = ix * ny + iy;
      cells.push({ g: rbox(2.0, 2.0, 0.28, 0.5, 0.06), m: xf([x, y, -4 - ((i * 7) % 5) * 0.35]), col: cols[(ix * 3 + iy * 2) % cols.length], ph: i * 0.77 });
    }
    const mCell = mat({ useCol: true, rim: '#9A6FE0', rimK: 0.3, spec: 0.2, vertBody: 'p.z += sin(uTime * 0.5 + aPh) * 0.35 * uMove;' });
    s7.group.add(new THREE.Mesh(merge(cells), mCell));
  }

  // =====================================================================
  // S9 download — 큰 U(stage.js) + 유리판 + 구슬
  // =====================================================================
  const s8 = mk(8);
  {
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 7.2), mGlass);
    pane.position.set(0.9, 0, 1.9); pane.rotation.y = -0.22; K.fx.push(pane);
    const base = new THREE.Mesh(merge([
      { g: new THREE.CylinderGeometry(2.2, 2.4, 0.34, 44), m: xf([0, -2.4, 0]), col: '#FBEBD6' },
      { g: new THREE.CylinderGeometry(1.6, 1.8, 0.3, 44), m: xf([0, -2.1, 0]), col: PAL.pink },
    ]), mStatic);
    const b = beads(ring(9, 3.4, -1.6, 3.4, 1.7), mBead);
    pane.scale.setScalar(0.4); base.scale.setScalar(0.4); b.scale.setScalar(0.5); s8.group.add(pane, base, b, blob(3.2, -1.2));
    s8.update = (c) => {
      // U 바운스: 도착 후 스프링으로 두 번 튕김
      if (!c.reduced && c.arT > 0.2) { const h = c.arT - 0.2; c.ux.lift = Math.abs(Math.sin(h * 6.2)) * Math.exp(-h * 1.9) * 1.3; c.ux.squash = -Math.cos(h * 6.2) * Math.exp(-h * 2.2) * 0.06; }
      b.rotation.y = c.T * 0.1 * c.move;
    };
  }

  // =====================================================================
  // S10 푸터 — 구슬 + 안개 속에 멀어진 지난 정거장(큰 부드러운 점)
  // =====================================================================
  const s9 = mk(9);
  {
    const b = beads(ring(14, 3.6, -1.0, 4.0, 0.4), mBead);
    // 지난 정거장: 점(Points) 1 draw. 위치는 rebuild에서 채운다
    const pg = new THREE.BufferGeometry();
    const parr = new Float32Array(9 * 3), carr = new Float32Array(9 * 3);
    ['#A87BFF', '#FF7EB6', '#CDB6FF', '#FF9CC8', '#A87BFF', '#FFB3D5', '#CDB6FF', '#FF7EB6', '#A87BFF'].forEach((h, i) => { const c = v3(h); carr.set([c.x, c.y, c.z], i * 3); });
    pg.setAttribute('position', new THREE.BufferAttribute(parr, 3)); pg.setAttribute('aCol', new THREE.BufferAttribute(carr, 3));
    const pm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uScale: { value: 400 }, uFogA: K.shared.uFogA, uFogB: K.shared.uFogB, uAmt: { value: 1 } },
      vertexShader: 'attribute vec3 aCol; uniform float uScale; varying vec3 vC; varying float vD; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; vC = aCol; gl_PointSize = clamp(uScale * 4.0 / vD, 4.0, 120.0); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'precision highp float; uniform vec3 uFogA, uFogB; uniform float uAmt; varying vec3 vC; varying float vD; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.2, d) * 0.55 * uAmt; float f = smoothstep(14.0, 52.0, vD); vec3 col = mix(vC, mix(uFogA, uFogB, f), f * 0.6); gl_FragColor = vec4(col, a * (1.0 - f * 0.25)); }',
    });
    const pts = new THREE.Points(pg, pm); pts.frustumCulled = false; pts.renderOrder = -2;
    s9.group.add(b, pts, blob(7, -2.4));
    s9.rebuild = (Fw) => {
      // 지나온 정거장: 여정을 줄인 점 열(이른 정거장일수록 깊이 안개 속으로)
      const f9 = Fw(9, new THREE.Vector3()), t = new THREE.Vector3();
      for (let k = 0; k < 9; k++) { Fw(k, t); parr.set([(t.x - f9.x) * 0.45, 4.3 + (t.y - f9.y) * 0.1 + k * 0.05, -3 - (9 - k) * 3.4], k * 3); }
      pg.attributes.position.needsUpdate = true;
    };
    s9.setViewH = (h) => { pm.uniforms.uScale.value = h * 0.9; };
    s9.update = (c) => { b.rotation.y = c.T * 0.1 * c.move; };
  }

  const scenes = [s0, s1, s2, s3, s4, s5, s6, s7, s8, s9];
  scenes.forEach((s) => s.group.name = `st${s.k}`);

  // =====================================================================
  // 타일 보드 → 카드 → 나선 위 카드열 (S6에서 S7로 이어지는 한 덩어리, draw 1회)
  // =====================================================================
  const tiles = createTiles(K, { smoothstep: sstep, HELIX });
  return { scenes, tiles, mat: { disc: mDisc }, ring };
}

function createTiles(K, { smoothstep: sstep, HELIX }) {
  const { THREE } = K;
  const NT = 8;
  const geo = new THREE.PlaneGeometry(1, 1);
  const cell = new Float32Array(NT * 2), tile = new Float32Array(NT * 2), mixA = new Float32Array(NT);
  for (let i = 0; i < NT; i++) { cell.set([i % 4, (i / 4) | 0], i * 2); }
  geo.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2));
  geo.setAttribute('aTile', new THREE.InstancedBufferAttribute(tile, 2));
  const mixAttr = new THREE.InstancedBufferAttribute(mixA, 1); mixAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aMix', mixAttr);
  const uni = { uCards: { value: null }, uLed: { value: null }, uCardsOn: { value: 0 }, uLedOn: { value: 0 }, uGrid: { value: new THREE.Vector2(4, 2) }, uDots: { value: new THREE.Vector2(44, 48) }, uReady: { value: 0 } };
  const m = K.mat({
    useCol: false, a: '#CDB6FF', rim: '#7A4FD6', rimK: 0.25, spec: 0.12, side: THREE.DoubleSide, uniforms: uni, transparent: true, alpha: 0.9, near: [5, 14],
    vertHead: 'attribute vec2 aCell; attribute vec2 aTile; attribute float aMix; varying vec2 vCell, vTile; varying float vMix;',
    vertBody: 'vCell = aCell; vTile = aTile; vMix = aMix;',
    fragHead: 'uniform sampler2D uCards, uLed; uniform float uCardsOn, uLedOn; uniform vec2 uGrid, uDots; uniform float uReady; varying vec2 vCell, vTile; varying float vMix;',
    hook: `vec2 q = vUv - 0.5; float rr = 0.09; vec2 dq = abs(q) - (0.5 - rr);
      float sdf = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - rr;
      if (sdf > 0.0) discard;
      vec3 card = mix(vec3(0.82, 0.74, 1.0), vec3(1.0, 0.62, 0.78), vUv.y);
      if (uCardsOn > 0.5) card = texture2D(uCards, vec2((vCell.x + vUv.x) * 0.25, 1.0 - (vCell.y + 1.0 - vUv.y) * 0.5)).rgb;
      vec3 led = vec3(0.3, 0.2, 0.5);
      if (uLedOn > 0.5) led = texture2D(uLed, vec2((vTile.x + vUv.x) / uGrid.x, 1.0 - (vTile.y + 1.0 - vUv.y) / uGrid.y)).rgb;
      float dm = mix(1.0, smoothstep(0.52, 0.28, length(fract(vUv * uDots) - 0.5)), smoothstep(7.0, 16.0, vD));
      vec3 ledc = mix(vec3(0.1, 0.07, 0.18), led * 1.3, 0.12 + 0.88 * dm);
      base = mix(mix(card, vec3(1.0, 0.97, 0.9), smoothstep(-0.035, 0.0, sdf)) * 1.12, ledc, vMix); alpha *= uReady;`,
  });
  const mesh = new THREE.InstancedMesh(geo, m, NT);
  mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 1;
  const dummy = new THREE.Object3D();
  const cur = { mobile: null, phase: 0, vel: 0 };
  const _a = new THREE.Vector3(), _b = new THREE.Vector3();
  const TAU = Math.PI * 2;
  const ease = (t) => t * t * (3 - 2 * t);

  function setLayout(mobile) {
    if (cur.mobile === mobile) return;
    cur.mobile = mobile;
    const cols = mobile ? 2 : 4, rows = mobile ? 4 : 2;
    uni.uGrid.value.set(cols, rows);
    uni.uDots.value.set(mobile ? 22 : 44, mobile ? 15 : 48);
    for (let i = 0; i < NT; i++) tile.set([i % cols, (i / cols) | 0], i * 2);
    geo.attributes.aTile.needsUpdate = true;
  }

  function update(c) {
    const J = c.J, on = J > 3.9 && J < 7.2;
    mesh.visible = on;
    if (!on) return;
    setLayout(c.mobile);
    const mobile = c.mobile, cols = mobile ? 2 : 4, rows = mobile ? 4 : 2;
    const tw = mobile ? 1.35 : 2.95, th = mobile ? 0.95 : 3.3, gap = mobile ? 0.05 : 0.1;
    const cw = mobile ? 1.5 : 2.3, chh = mobile ? 1.5 : 2.5;
    const nCards = mobile ? 6 : 6;
    const blend = clamp(J - 5, 0, 1);
    // S7에 서 있을 땐 패널 뒤 카드를 비운다(움직일 때만 흐른다)
    const reelOn = c.reduced ? 0 : Math.max(sstep(0.04, 0.25, Math.abs(c.vel)), 1 - sstep(0.3, 1.1, c.arT6) * sstep(5.85, 6.0, J));
    const rdy = (uni.uLedOn.value && uni.uCardsOn.value) ? 1 : 0; uni.uReady.value += (rdy - uni.uReady.value) * (1 - Math.exp(-c.dt * 4));
    const enter = clamp((J - 4.1) / 0.6, 0, 1) * clamp((7.2 - J) / 0.6, 0, 1);
    c.Fw(5, _a); c.Fw(6, _b);
    // 나선 위상: 스크롤 속도가 흐름을 만든다
    cur.phase += c.dt * (0.06 * c.move + c.vel * 0.5);
    for (let i = 0; i < NT; i++) {
      const col = i % cols, row = (i / cols) | 0;
      const ax = _a.x + (col - (cols - 1) / 2) * (tw + gap), ay = _a.y + ((rows - 1) / 2 - row) * (th + gap), az = _a.z + 0.56 - (1 - enter) * 6;
      // 카드: 나선 위 s(0~1) 순환
      let s = ((i / nCards + cur.phase) % 1 + 1) % 1;
      const th2 = HELIX.start + s * HELIX.turn, hx = _b.x + Math.cos(th2) * HELIX.R, hy = _b.y + HELIX.top - s * HELIX.h + 0.1, hz = _b.z + Math.sin(th2) * HELIX.R;
      const cardVis = i < nCards ? sstep(0, 0.1, s) * (1 - sstep(0.9, 1, s)) : 0;
      const e = ease(clamp(blend * 1.55 - i * 0.075, 0, 1));
      const lift = Math.sin(Math.PI * e) * (2.0 + (i % 3) * 0.9);
      let ry = Math.PI / 2 - th2; ry -= Math.round(ry / TAU) * TAU;
      dummy.position.set(ax + (hx - ax) * e, ay + (hy - ay) * e, az + (hz - az) * e + lift);
      dummy.rotation.set(0, ry * e, Math.sin(Math.PI * e) * 0.12 * (i % 2 ? 1 : -1));
      const fl = 1 - 0.25 * Math.sin(Math.PI * e), sc = enter * ((1 - e) + e * cardVis * reelOn) * fl;
      dummy.scale.set(Math.max(0.0001, (tw + (cw - tw) * e) * sc), Math.max(0.0001, (th + (chh - th) * e) * sc), 1);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      mixA[i] = 1 - e;
    }
    mesh.instanceMatrix.needsUpdate = true; mixAttr.needsUpdate = true;
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  // 모바일은 앞 6장만(큰 webp 2장은 데스크톱 전용)
  const CARD_SRC = ['poll-february-birthday.webp', 'poll-pick-of-year-final-900w.webp', 'poll-position-awards-final-900w.webp', 'screen-vote-360.webp', 'screen-win-360.webp', 'poll-next-icon-preliminary.webp', 'poll-position-dancer-round2.webp', 'poll-position-visual-round2.webp'];

  // ----- 텍스처: 카드 아틀라스(4×2 셀) + 전광판 LED 이미지. 로드 큐 1개 -----
  const BASE = new URL('../../f/assets/img/', import.meta.url).href;
  const loadImg = (src) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
  let started = false, atlas = null;
  async function load(renderer, mobile, onDone) {
    if (started) return; started = true;
    const cs = mobile ? 192 : 256, cv = document.createElement('canvas'); cv.width = cs * 4; cv.height = cs * 2;
    const g = cv.getContext('2d'); g.fillStyle = '#E9DCFF'; g.fillRect(0, 0, cv.width, cv.height);
    for (let i = 0; i < (mobile ? 6 : CARD_SRC.length); i++) {   // 한 장씩(큐 1개)
      const im = await loadImg(BASE + CARD_SRC[i]);
      if (!im) continue;
      const sc = Math.max(cs / im.naturalWidth, cs / im.naturalHeight), w = im.naturalWidth * sc, h = im.naturalHeight * sc;
      g.drawImage(im, (i % 4) * cs + (cs - w) / 2, ((i / 4) | 0) * cs + (cs - h) / 2, w, h);
      await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 200 }) : setTimeout(r, 16)));
    }
    atlas = new THREE.CanvasTexture(cv); atlas.minFilter = THREE.LinearFilter; atlas.generateMipmaps = false; atlas.flipY = true;
    renderer.initTexture(atlas); uni.uCards.value = atlas; uni.uCardsOn.value = 1; cv.width = cv.height = 0;   // 업로드 끝: 소스 canvas 메모리 해제
    const led = await loadImg(BASE + (mobile ? 'billboard-portrait.webp' : 'billboard-900.webp'));
    if (led) {
      const t = new THREE.Texture(led); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
      renderer.initTexture(t); uni.uLed.value = t; uni.uLedOn.value = 1;
    }
    onDone?.();
  }
  return { mesh, update, load, dispose() { geo.dispose(); m.dispose(); atlas?.dispose(); uni.uLed.value?.dispose(); } };
}
