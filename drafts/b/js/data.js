// data.js — 사이트 데이터 + CONFIG(모든 매직넘버). 렌더러/로직은 여기 값만 읽는다.
//
// ★ 새 전광판 추가 = SITES 배열에 항목 하나만 추가하면 된다. 마커, 아크, 카드, 마퀴, 카운터가 자동 반영된다.
//   같은 도시(city+country 키 = code)에 여러 매체를 넣으면 한 마커로 묶이고 카드 탭이 된다.

// ---- 빛의 출발점(항상 서울). 국내 집행은 서울 마커/카드와 마퀴 맨 앞 KOREA 항목으로 대표한다 ----
export const ORIGIN = { id: 'seoul', code: 'SEL', country: 'KR', countryName: 'Korea', city: 'SEOUL', lat: 37.57, lng: 126.98, tag: 'K-POP CAPITAL' };
export const DOMESTIC = { venue: '국내 다수 집행', note: '수량 확인 예정' }; // 플레이스홀더

// ---- 해외 전광판 ----
// ※ temp:true 는 좌표(도심 대략값)와 아티스트 표기 모두 사용자 확인 전 임시값이다.
// ※ 브로드웨이(Broadway)는 이번 표에 없어 SITES 에서 뺐다. 필요하면 아래 줄을 SITES 로 옮기면 된다:
//   { id: 'nyc-broadway', country: 'US', countryName: 'USA', city: 'NEW YORK', code: 'NYC', venue: 'Broadway', tab: 'Broadway', lat: 40.762, lng: -73.982, temp: true, artist: { group: '', member: '' }, video: '', poster: '', fullUrl: '' }
// video/poster: 자체 호스팅한 짧은 무음 루프 mp4 + poster webp 가 기본. 비어 있으면 플레이스홀더.
// video(카드용 640×360) / thumb(마퀴용 6s 루프 384×216) / poster(webp) 는 아래 MEDIA 매핑에서 연결한다. 비어 있으면 플레이스홀더.
const S = (o) => ({ temp: true, video: '', thumb: '', poster: '', fullUrl: '', ...o });
export const SITES = [
  S({ id: 'nyc-timessq', country: 'US', countryName: 'USA', city: 'NEW YORK', code: 'NYC', venue: 'Times Square', tab: 'Times Square', lat: 40.758, lng: -73.986, artist: { group: 'ENHYPEN', member: 'NI-KI' } }),
  S({ id: 'tyo-unica', country: 'JP', countryName: 'Japan', city: 'TOKYO', code: 'TYO', venue: 'Unica Vision', tab: 'Unica', lat: 35.693, lng: 139.700, artist: { group: 'ENHYPEN', member: 'NI-KI' } }),
  S({ id: 'tyo-cross', country: 'JP', countryName: 'Japan', city: 'TOKYO', code: 'TYO', venue: 'Cross Shinjuku', tab: 'Cross', lat: 35.691, lng: 139.702, artist: { group: 'ZEROBASEONE', member: 'KIM JI WOONG' } }),
  S({ id: 'tyo-pandora', country: 'JP', countryName: 'Japan', city: 'TOKYO', code: 'TYO', venue: 'Pandora Vision', tab: 'Pandora', lat: 35.690, lng: 139.700, artist: { group: 'ALPHA DRIVE ONE', member: 'SANGWON' } }),
  S({ id: 'sin-wilkie', country: 'SG', countryName: 'Singapore', city: 'SINGAPORE', code: 'SIN', venue: 'Wilkie Edge', tab: 'Wilkie Edge', lat: 1.301, lng: 103.849, artist: { group: 'ENHYPEN', member: 'NI-KI' } }),
  S({ id: 'mnl-gcc', country: 'PH', countryName: 'Philippines', city: 'MANILA', code: 'MNL', venue: 'GCC Billboard', tab: 'GCC', lat: 14.55, lng: 121.05, artist: { group: 'ZEROBASEONE', member: 'KIM JI WOONG' } }), // 마닐라 일대 임시
  S({ id: 'bkk-siam', country: 'TH', countryName: 'Thailand', city: 'BANGKOK', code: 'BKK', venue: 'Siam Square One Lamp LED', tab: 'Siam Square', lat: 13.745, lng: 100.534, artist: { group: 'ENHYPEN', member: 'JUNGWON' } }),
  S({ id: 'pty-walking', country: 'TH', countryName: 'Thailand', city: 'PATTAYA', code: 'PTY', venue: 'Walking Street LED (est.)', tab: 'Walking Street', lat: 12.927, lng: 100.873, artist: { group: 'ZEROBASEONE', member: 'KIM JI WOONG' } }), // 추정
  S({ id: 'sha-nanjing', country: 'CN', countryName: 'China', city: 'SHANGHAI', code: 'SHA', venue: 'Nanjing East Rd · Century Square', tab: 'Century Square', lat: 31.236, lng: 121.478, artist: { group: 'ENHYPEN', member: 'NI-KI' } }),
  S({ id: 'jkt-meta', country: 'ID', countryName: 'Indonesia', city: 'JAKARTA', code: 'JKT', venue: 'META LED', tab: 'META LED', lat: -6.2, lng: 106.82, artist: { group: 'ENHYPEN', member: 'NI-KI' } }),
  S({ id: 'par-citadium', country: 'FR', countryName: 'France', city: 'PARIS', code: 'PAR', venue: 'CITADIUM Beaubourg', tab: 'CITADIUM', lat: 48.861, lng: 2.351, artist: { group: 'BTS', member: 'JIMIN' } }),
];

// ---- 임시 영상 연결 ----
// 임시 영상 — 정식 영상 수령 시 같은 규격(카드 640×360 / 썸네일 384×216 6s / webp 포스터)으로 교체.
// 경로: assets/video/<이름>.mp4(카드) · <이름>-thumb.mp4(마퀴) · <이름>.webp(포스터). 나머지 5곳(Cross, Pandora, SIN, BKK, PTY)은 플레이스홀더 유지.
const MEDIA = { 'nyc-timessq': 'nyc-times-square', 'mnl-gcc': 'ph-gcc', 'par-citadium': 'paris-citadium', 'sha-nanjing': 'shanghai-nanjing', 'jkt-meta': 'jakarta-meta', 'tyo-unica': 'tokyo-unica' };
const mediaOf = (n) => ({ video: `assets/video/${n}.mp4`, thumb: `assets/video/${n}-thumb.mp4`, poster: `assets/video/${n}.webp` });
SITES.forEach((s) => { if (MEDIA[s.id]) Object.assign(s, mediaOf(MEDIA[s.id])); });

// 국내(서울): 첫 항목 = 영등포 타임스퀘어. ※ temp: 아티스트 표기 사용자 확인 전 임시. 이 목록은 서울 마커 카드(탭)와 마퀴 맨 앞 항목에 쓴다.
export const DOMESTIC_SITES = [
  { id: 'kr-yeongdeungpo', country: 'KR', countryName: 'Korea', city: 'SEOUL', venue: 'Times Square Yeongdeungpo', tab: 'Yeongdeungpo', temp: true, artist: { group: 'CORTIS', member: 'JAMES' }, fullUrl: '', ...mediaOf('seoul-yeongdeungpo') },
];

// ---- 파생 데이터: 도시 단위 묶음(서울에서 가까운 순), 마퀴 항목, 카운터 ----
const R2D = Math.PI / 180;
function distFromOrigin(lat, lng) { // 각거리(rad)
  const a = lat * R2D, b = ORIGIN.lat * R2D, dl = (lng - ORIGIN.lng) * R2D;
  return Math.acos(Math.min(1, Math.max(-1, Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(dl))));
}
function buildCities(sites) {
  const map = new Map();
  for (const s of sites) {
    let c = map.get(s.code);
    if (!c) { c = { id: s.code.toLowerCase(), code: s.code, city: s.city, country: s.country, countryName: s.countryName, sites: [], lat: 0, lng: 0 }; map.set(s.code, c); }
    c.sites.push(s);
  }
  const list = [...map.values()];
  for (const c of list) { c.lat = c.sites.reduce((a, s) => a + s.lat, 0) / c.sites.length; c.lng = c.sites.reduce((a, s) => a + s.lng, 0) / c.sites.length; c.dist = distFromOrigin(c.lat, c.lng); }
  return list.sort((a, b) => a.dist - b.dist);
}
export const CITIES = buildCities(SITES);
export const STATS = { screens: SITES.length, countries: new Set(SITES.map((s) => s.country)).size, cities: CITIES.length };

/** 마퀴: KOREA 먼저, 이어서 해외(서울에서 가까운 순). 항목은 3줄 = 국가코드·도시 / 매체명 / 아티스트 */
export const MARQUEE = [
  ...DOMESTIC_SITES.map((s) => ({ key: s.id, cityIdx: -1, siteId: s.id, l1: 'KR · KOREA', l2: s.venue, l3: `${s.artist.group} · ${s.artist.member}`, ko: false, poster: s.poster, thumb: s.thumb, video: s.video, fullUrl: s.fullUrl })),
  ...CITIES.flatMap((c, ci) => c.sites.map((s) => ({
    key: s.id, cityIdx: ci, siteId: s.id, l1: `${s.country} · ${c.city}`, l2: s.venue, l3: s.artist.group ? `${s.artist.group} · ${s.artist.member}` : '', ko: false, poster: s.poster, thumb: s.thumb, video: s.video, fullUrl: s.fullUrl,
  }))),
];

// ---- CONFIG ----
export const CONFIG = {
  // 빛 색은 CSS 변수 --light 하나. 캔버스는 이 값을 읽고(없으면 fallback), 코어는 흰색 쪽으로 섞어 만든다.
  light: { cssVar: '--light', fallback: '#FFD08A', coreMix: 0.82 },
  neutralDot: '#e9ebf0', // 지구 점/아크 본체(무채색)

  // 헤드라인 카피: 사용자 미확정 → 기본 OFF.
  headline: { enabled: false, text: 'Light travels from Seoul.' },

  // 입력: 자유 회전(yaw 무제한, pitch ±pitchMaxDeg). 관성은 프레임률과 무관한 exp 감쇠.
  input: {
    maxYawV: 2.0,           // 최대 회전 속도(rad/s ≈ 115°/s) — 너무 빠르지 않게
    damp: 2.2,              // 관성 감쇠(1/s): v *= exp(-dt*damp)
    dragDeadPx: 6,          // 이동이 이보다 작으면 클릭
    keyYaw: 0.1, keyPitch: 0.08, // 방향키 한 번(rad)
    pitchMaxDeg: 55,        // 파리(48.9°)까지 정면에 놓을 수 있게. 서울(37.57°) 시작 포즈는 영향 없음
    goalK: 3.2, goalMaxV: 2.4, // Home/마퀴 클릭 시 부드럽게 정면으로(지수 접근, 최대 속도 rad/s)
    flingMaxV: 3.2,
  },

  // 줌: 휠(로그 스케일)·핀치·+/-  범위 0.8×~2.6×. 스무딩 k≈9(손에 붙는 느낌). 모바일은 zoom>hiAbove 에서만 HI 점 세트.
  zoom: { min: 0.8, max: 2.6, wheelK: 0.0015, pinchK: 0.01, smoothK: 9, keyStep: 1.15, hiAbove: 1.6 },

  camera: { baseRadius: { desktop: 0.44, mobile: 0.46 } }, // 구 반경 = 가용 영역 짧은 변 × 값 (고정). 모바일 0.46 → 지름이 폭의 92%

  // 빛의 파면 (서울 기준 각거리 링 웨이브) — 서울이 뒷면이어도 앞면으로 넘어온 부분은 보인다
  wave: {
    periodMax: 5.2, periodMin: 3.2,
    speedMin: 0.5, speedMax: 0.78,
    widthMin: 0.085, widthMax: 0.16, widthGrow: 0.035,
    endRadius: 2.8,
    slots: 6, burst: { count: 3, gap: 0.42 },
    litThreshold: 0.07,
  },

  // 아크(서울→도시) + 펄스(라운드로빈 순차 출발) + 도착 점등
  arc: {
    segments: 72, heightBase: 0.05, heightPerPi: 0.12, maxLift: 0.18, // 아크 고도(구 표면 위) 상한 0.18R
    durBase: 1.5, durPerPi: 1.2, trail: 14,
    launchEvery: { desktop: 1.2, mobile: 1.7 }, // 펄스 출발 간격(s)
    maxPulses: { desktop: 3, mobile: 2 },        // 동시 활성
    maxFlashes: 2,                               // 동시 도착 점등(자동). 슬롯 하나는 포커스 펄스용
    flashLife: 2.2,
  },

  // 점
  dots: {
    seaCount: 520, seaAlpha: 0.075,
    backAlpha: 0.05,
    buckets: 6,
    sizeBase: 0.2, sizePerR: 0.0042, sizeMin: 1.2, sizeMax: 3.4, sizeMaxMobile: 2.9, roundAbove: 3.0,
  },

  embers: { desktop: 8, mobile: 5 },

  // 마커
  marker: {
    mergePx: { desktop: 48, mobile: 30 },  // 화면 거리 이내면 하나로 병합(같은 도시 묶음은 항상 한 마커)
    hitMin: 18,                            // 마커가 겹칠 때 히트 반경 = 이웃 거리의 절반, 최소 이 값
    labelZ: 0.55,                          // 이 값보다 앞(z)에서만 도시코드 상시 표시
    visibleZ: 0.1,                         // 이 값 이하(지평선 근처/뒷면)면 숨김
  },

  // 성능
  perf: {
    dprMax: { desktop: 2, mobile: 1.5 },
    fpsCap: 60,
    adaptWindow: 20, workDownMs: 9.5, slowFrameMs: 24, workUpMs: 5, upWindows: 6,
    idleCapMs: 33, idleAfterMs: 1000,
    hzCalibFrames: 24, hzSkipBelowMs: 9.1,
    mobileMaxShort: 700,
  },

  // 인터랙션
  hit: { mouse: 28, touch: 28, hoverDelay: 150, closeDelay: 250, scrollQuietMs: 300 },
  marquee: { pxPerSec: 55 }, // 항목 수와 무관하게 속도 일정
};
