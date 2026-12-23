// 시안 F-3D — 소품 공용 도구: 경량 소프트 셰이더(MeshPhysical 대신) · 지오메트리 합치기 · 둥근 상자 · 구슬 · 접촉 블롭 · 빛줄기
// 색은 전부 sRGB 값 그대로 셰이더에 넣는다(톤매핑·색공간 변환 없음). 안개 = mix(col, uFog, smoothstep(near, far, depth)).

export const hex3 = (THREE, hex) => new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

const VERT = `
  attribute vec3 aCol; attribute float aPh;
  uniform float uTime, uMove;
  varying vec3 vN, vL, vC; varying float vD; varying vec2 vUv;
  \${vertHead}
  void main(){
    vec3 p = position; vec3 nn = normal;
    #ifdef FLOATY
    p.y += sin(uTime * 0.9 + aPh) * 0.16 * uMove; p.x += sin(uTime * 0.6 + aPh * 1.7) * 0.08 * uMove;
    #endif
    \${vertBody}
    #ifdef USE_INSTANCING
    p = (instanceMatrix * vec4(p, 1.0)).xyz; nn = mat3(instanceMatrix) * nn;
    #endif
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vD = -mv.z; vN = normalize(normalMatrix * nn); vL = position; vC = aCol; vUv = uv;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAG = `
  precision highp float;
  uniform vec3 uA, uB, uRim, uFogA, uFogB;
  uniform float uY0, uY1, uFogNear, uFogFar, uSpec, uUseCol, uRimK, uAlpha, uTime, uMove; uniform vec2 uNear;
  varying vec3 vN, vL, vC; varying float vD; varying vec2 vUv;
  \${fragHead}
  void main(){
    vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
    float g = clamp((vL.y - uY0) / (uY1 - uY0), 0.0, 1.0);
    vec3 base = uUseCol > 0.5 ? vC : mix(uA, uB, g);
    float alpha = uAlpha, spec = uSpec, rimK = uRimK;
    \${hook}
    vec3 col = base;
    #ifndef UNLIT
    vec3 L = normalize(vec3(-0.45, 0.7, 0.55));
    float d = dot(n, L) * 0.5 + 0.5;
    col = base * (0.62 + 0.4 * d);
    col = mix(col * vec3(0.84, 0.76, 1.0), col, smoothstep(0.15, 0.7, d));   // 그림자는 보랏빛으로
    float fr = pow(1.0 - clamp(n.z, 0.0, 1.0), 2.4);
    col = mix(col, uRim, fr * rimK);
    float sp = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 34.0) * spec;
    col += vec3(1.0, 0.95, 0.97) * sp;
    #endif
    float f = smoothstep(uFogNear, uFogFar, vD);
    col = mix(col, mix(uFogA, uFogB, f), f);
    // 카메라 근접 페이드(공통): 투명 재질은 알파, 불투명 재질은 디더 discard
    float nf = smoothstep(uNear.x, uNear.y, vD);
    #ifdef DITHER
    if (nf < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard;
    #else
    alpha *= nf;
    #endif
    gl_FragColor = vec4(col, alpha);
  }`;

export function createKit(THREE, { low = false } = {}) {
  const v3 = (hex) => hex3(THREE, hex);
  // 모든 재질이 참조하는 공유 uniform(한 곳에서 갱신)
  const shared = {
    uTime: { value: 0 }, uMove: { value: 1 },
    uFogNear: { value: 6 }, uFogFar: { value: 38 },
    uFogA: { value: v3('#FFFBE3') }, uFogB: { value: v3('#F3EAFF') },
    uRimU: { value: v3('#C9A8FF') },
  };
  const fx = [];   // 품질을 낮추면 끄는 장식(빛줄기·글로우)

  function mat(o = {}) {
    const rep = (s, k, v) => s.replace('${' + k + '}', v || '');
    let vs = VERT; vs = rep(vs, 'vertHead', o.vertHead); vs = rep(vs, 'vertBody', o.vertBody);
    let fs = FRAG; fs = rep(fs, 'fragHead', o.fragHead); fs = rep(fs, 'hook', o.hook);
    const defines = {}; if (!o.transparent) defines.DITHER = ''; if (o.floaty) defines.FLOATY = ''; if (o.unlit) defines.UNLIT = '';
    return new THREE.ShaderMaterial({
      vertexShader: vs, fragmentShader: fs, defines,
      uniforms: {
        uTime: shared.uTime, uMove: shared.uMove, uFogNear: shared.uFogNear, uFogFar: shared.uFogFar, uFogA: shared.uFogA, uFogB: shared.uFogB,
        uA: { value: v3(o.a || '#FFFFFF') }, uB: { value: v3(o.b || o.a || '#FFFFFF') }, uRim: { value: v3(o.rim || '#7A4FD6') },
        uY0: { value: o.y0 ?? -1 }, uY1: { value: o.y1 ?? 1 }, uSpec: { value: o.spec ?? 0.3 }, uRimK: { value: o.rimK ?? 0.4 },
        uUseCol: { value: o.useCol ? 1 : 0 }, uAlpha: { value: o.alpha ?? 1 }, uNear: { value: new THREE.Vector2(...(o.near || [3, 9])) },
        ...(o.uniforms || {}),
      },
      transparent: !!o.transparent, depthWrite: o.depthWrite ?? !o.transparent, side: o.side ?? THREE.FrontSide,
    });
  }

  /** 지오메트리 합치기: items = [{ g, m?: Matrix4, col?: hex, ph?: number }] → position/normal/uv/aCol/aPh + index (draw 1회) */
  function merge(items) {
    let vn = 0, ni = 0;
    items.forEach((it) => { vn += it.g.attributes.position.count; ni += it.g.index ? it.g.index.count : it.g.attributes.position.count; });
    const pos = new Float32Array(vn * 3), nor = new Float32Array(vn * 3), uv = new Float32Array(vn * 2), col = new Float32Array(vn * 3), ph = new Float32Array(vn);
    const idx = new Uint32Array(ni);
    let vo = 0, io = 0;
    items.forEach((it) => {
      const g = it.m ? it.g.clone().applyMatrix4(it.m) : it.g;
      const c = g.attributes.position.count, rgb = v3(it.col || '#FFFFFF');
      pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
      for (let i = 0; i < c; i++) { col[(vo + i) * 3] = rgb.x; col[(vo + i) * 3 + 1] = rgb.y; col[(vo + i) * 3 + 2] = rgb.z; ph[vo + i] = it.ph || 0; }
      if (g.index) for (let i = 0; i < g.index.count; i++) idx[io++] = g.index.array[i] + vo;
      else for (let i = 0; i < c; i++) idx[io++] = vo + i;
      vo += c;
      if (it.m) g.dispose();
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); out.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); out.setAttribute('aPh', new THREE.BufferAttribute(ph, 1));
    out.setIndex(new THREE.BufferAttribute(idx, 1));
    return out;
  }

  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler();
  /** 변환 행렬 한 줄 생성(빌드 때만) */
  const xf = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(_p.set(...p), _q.setFromEuler(_e.set(...r)), typeof s === 'number' ? _s.set(s, s, s) : _s.set(...s));

  /** 둥근 상자(가운데 정렬). 베벨로 모서리가 부드럽다 */
  function rbox(w, h, d, r = 0.2, b = 0.05) {
    const W = w - 2 * b, H = h - 2 * b, rr = Math.min(r - b > 0.01 ? r - b : 0.01, W / 2, H / 2), s = new THREE.Shape();
    s.moveTo(-W / 2 + rr, -H / 2); s.lineTo(W / 2 - rr, -H / 2); s.absarc(W / 2 - rr, -H / 2 + rr, rr, -Math.PI / 2, 0, false);
    s.lineTo(W / 2, H / 2 - rr); s.absarc(W / 2 - rr, H / 2 - rr, rr, 0, Math.PI / 2, false);
    s.lineTo(-W / 2 + rr, H / 2); s.absarc(-W / 2 + rr, H / 2 - rr, rr, Math.PI / 2, Math.PI, false);
    s.lineTo(-W / 2, -H / 2 + rr); s.absarc(-W / 2 + rr, -H / 2 + rr, rr, Math.PI, Math.PI * 1.5, false);
    const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 5 });
    g.center();
    return g;
  }

  /** 구슬 묶음(draw 1회, 셰이더가 둥둥 띄운다): list = [{ p:[x,y,z], r, c:'#hex' }] */
  function beads(list, material) {
    const sph = new THREE.SphereGeometry(1, 14, 10);
    const m = new THREE.Mesh(merge(list.map((b, i) => ({ g: sph, m: xf(b.p, [0, 0, 0], b.r), col: b.c, ph: i * 1.9 + 0.7 }))), material);
    sph.dispose();
    m.frustumCulled = false;
    return m;
  }

  const blobMat = mat({
    a: '#A87BFF', unlit: true, transparent: true, alpha: 0.18,
    hook: 'alpha = uAlpha * smoothstep(1.0, 0.0, length(vUv - 0.5) * 2.0);',
  });
  /** 소품 밑 라벤더 접촉 블롭(alpha .18) */
  function blob(size, y = -1.8) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMat);
    m.rotation.x = -Math.PI / 2; m.position.y = y; m.scale.set(size, size, 1); m.renderOrder = -1;
    return m;
  }

  /** 위에서 내려오는 빛줄기(부드러운 투명 원뿔) */
  function beam(rTop, rBot, h, hex, a = 0.2) {
    const m = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBot, h, 28, 1, true),
      mat({ a: hex, y0: -h / 2, y1: h / 2, unlit: true, transparent: true, alpha: a, side: THREE.DoubleSide,
        hook: 'alpha = uAlpha * smoothstep(0.0, 0.85, g) * (0.35 + 0.65 * pow(abs(n.z), 1.4));' }),
    );
    m.renderOrder = -1;
    fx.push(m);
    return m;
  }

  return { THREE, shared, fx, mat, merge, xf, rbox, beads, blob, beam, v3, low };
}
