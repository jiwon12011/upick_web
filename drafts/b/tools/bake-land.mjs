// 육지 점 베이크 스크립트 (빌드 단계 아님 — 결과 js/land.js 를 레포에 커밋해 둔다)
//
// 사용:
//   node drafts/b/tools/bake-land.mjs [land-110m.json 경로] [--region]
//   (경로 생략 시 jsDelivr 의 world-atlas@2 land-110m.json 을 받는다)
//
// 동작: Natural Earth 110m land(TopoJSON) → 폴리곤 복원 → 피보나치 구면 격자 점마다
//       point-in-polygon(경위도 평면, even-odd) → 육지 점만 (lat,lon) 정수로 인코딩.
//   인코딩: lat 0.2° / lon 0.2° 양자화 → latQ*2048+lonQ (24bit) → base64 4글자/점.
//   LAND_HI(데스크톱 ~2800점) / LAND_LO(모바일·저사양 ~1500점) 두 벌.
//
// bake()/renderModule() 은 순수 함수 — 브라우저/노드 어디서든 동일하게 돈다.

const TARGETS = { HI: 3000, LO: 1500 }; // 데스크톱 ~3k / 모바일 ~1.5k (런타임 land.js 는 HI, LO 만 사용)
// 도쿄 챕터에서 크게 줌인할 때 점 간격이 너무 성기지 않도록, 동아시아만 고밀도 격자를 따로 베이크한다.
const REGION = { name: 'ASIA', lat0: 15, lat1: 55, lon0: 105, lon1: 160, step: 0.5 }; // 데스크톱용(고밀도)
const REGION_LO = { ...REGION, name: 'ASIA_LO', step: 0.7 };                           // 모바일용
const LAT_MIN = -60; // 남극은 화면에 거의 안 잡히므로 제외(점 예산 절약)
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** TopoJSON(land) → 폴리곤 배열. 폴리곤 = 링 배열, 링 = [[lon,lat],...] */
export function decodeLand(topo, objName = 'land') {
  const { scale, translate } = topo.transform;
  // 델타 인코딩 풀기
  const arcs = topo.arcs.map((arc) => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => {
      x += dx; y += dy;
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
    });
  });
  const arcPts = (i) => (i >= 0 ? arcs[i] : arcs[~i].slice().reverse());
  const ring = (idxs) => {
    const pts = [];
    idxs.forEach((i, k) => {
      const a = arcPts(i);
      for (let j = k ? 1 : 0; j < a.length; j++) pts.push(a[j]);
    });
    return pts;
  };
  const polys = [];
  const obj = topo.objects[objName];
  const geoms = obj.type === 'GeometryCollection' ? obj.geometries : [obj];
  for (const g of geoms) {
    if (g.type === 'Polygon') polys.push(g.arcs.map(ring));
    else if (g.type === 'MultiPolygon') g.arcs.forEach((p) => polys.push(p.map(ring)));
  }
  // bbox 사전 계산
  return polys.map((rings) => {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const [x, y] of rings[0]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { rings, x0, x1, y0, y1 };
  });
}

function inRing(ring, x, y) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

function isLand(polys, lon, lat) {
  for (const p of polys) {
    if (lon < p.x0 || lon > p.x1 || lat < p.y0 || lat > p.y1) continue;
    let c = false; // even-odd: 외곽 + 구멍
    for (const r of p.rings) if (inRing(r, lon, lat)) c = !c;
    if (c) return true;
  }
  return false;
}

/** 피보나치 격자 N점 중 육지인 것만 [latQ, lonQ] 로 */
function sample(polys, N) {
  const out = [];
  for (let i = 0; i < N; i++) {
    const lat = (Math.asin(1 - (2 * (i + 0.5)) / N) * 180) / Math.PI;
    if (lat < LAT_MIN) continue;
    let lon = (((i * GOLDEN * 180) / Math.PI) % 360);
    if (lon > 180) lon -= 360;
    if (isLand(polys, lon, lat)) out.push([Math.round((lat + 90) * 5), Math.round((lon + 180) * 5)]);
  }
  return out;
}

function encode(pts) {
  let s = '';
  for (const [la, lo] of pts) {
    const v = la * 2048 + lo;
    s += B64[(v >> 18) & 63] + B64[(v >> 12) & 63] + B64[(v >> 6) & 63] + B64[v & 63];
  }
  return s;
}

/** 목표 점 수에 맞춰 N 을 보정해 샘플링 */
function bakeOne(polys, target) {
  const probe = sample(polys, 20000).length / 20000; // 육지 비율 추정
  let N = Math.round(target / probe);
  let pts = sample(polys, N);
  // 2~3회 보정
  for (let k = 0; k < 3 && Math.abs(pts.length - target) > target * 0.02; k++) {
    N = Math.round((N * target) / pts.length);
    pts = sample(polys, N);
  }
  return { N, pts };
}

/** 위도 행마다 경도 간격을 step/cos(lat) 로 늘려 면적 균일한 지역 격자 */
function bakeRegion(polys, r) {
  const pts = [];
  for (let lat = r.lat0; lat <= r.lat1; lat += r.step) {
    const dl = r.step / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
    for (let lon = r.lon0; lon <= r.lon1; lon += dl) {
      if (isLand(polys, lon, lat)) pts.push([Math.round((lat + 90) * 5), Math.round((lon + 180) * 5)]);
    }
  }
  return { N: 0, pts };
}

export function bake(topo, targets = TARGETS, opts = { region: false }) {
  const polys = decodeLand(topo);
  const res = {};
  for (const k of Object.keys(targets)) res[k] = bakeOne(polys, targets[k]);
  if (opts.region) res[REGION.name] = bakeRegion(polys, REGION); // 옵션: 지역 고밀도 세트(현재 런타임 미사용)
  if (opts.region) res[REGION_LO.name] = bakeRegion(polys, REGION_LO);
  return res;
}

export function renderModule(res) {
  const lines = [
    '// 자동 생성 파일 — drafts/b/tools/bake-land.mjs (Natural Earth 110m land, world-atlas@2)',
    '// 인코딩: 점당 base64 4글자 = (latQ*2048+lonQ), latQ=(lat+90)*5, lonQ=(lon+180)*5 (0.2° 단위)',
    '// 디코더: js/geo.js decodeLandDots()',
  ];
  for (const k of Object.keys(res)) {
    lines.push(`export const LAND_${k}_COUNT = ${res[k].pts.length};`);
    lines.push(`export const LAND_${k} = '${encode(res[k].pts)}';`);
  }
  if (res[REGION.name]) lines.push(`export const LAND_${REGION.name}_BOX = [${REGION.lat0}, ${REGION.lat1}, ${REGION.lon0}, ${REGION.lon1}]; // lat0, lat1, lon0, lon1`);
  return lines.join('\n') + '\n';
}

// ---- CLI (노드에서 직접 실행했을 때만) ----
const isNode = typeof process !== 'undefined' && process.versions && process.versions.node;
if (isNode && process.argv[1] && import.meta.url.endsWith(process.argv[1].split(/[\\/]/).pop())) {
  const { readFile, writeFile } = await import('node:fs/promises');
  const { fileURLToPath } = await import('node:url');
  const { dirname, join } = await import('node:path');
  const src = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const topo = src
    ? JSON.parse(await readFile(src, 'utf8'))
    : await (await fetch('https://cdn.jsdelivr.net/npm/world-atlas@2/land-110m.json')).json();
  const out = renderModule(bake(topo, TARGETS, { region: process.argv.includes('--region') })); // --region: 지역 고밀도 세트도 베이크
  const dest = join(dirname(fileURLToPath(import.meta.url)), '..', 'js', 'land.js');
  await writeFile(dest, out);
  console.log('wrote', dest, out.length, 'bytes');
}
