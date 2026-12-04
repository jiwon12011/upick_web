// 시안 A 히어로 — 크롬 U + 나선(helix) 카드 (한 three 씬)
// 휠/드래그가 progress 하나를 움직이고, 그 값이 카드의 세로 위치(phase)와 둘레 각도(angle)를 함께 민다.
//   phase = frac(startHeight - progress)   angle = startAngle + progress·2π   (카드별 시작값은 CONFIG.cards.start에 직접 기입)
// U와 카드 20장이 같은 씬·깊이 버퍼를 쓴다. 카드는 평면 메시 + 버텍스 셰이더(원통 곡률 + 상하 가장자리 휘어짐/스미어).
// rAF 루프 하나가 자석 카드(updateMagnet) · three 렌더를 돌린다. 접근성은 sr-only <a> 목록이 맡는다.
// 레이어: three 캔버스(z2) 한 장 안에 뒤 카드 · U · 앞 카드가 모두 있다(같은 씬·깊이 버퍼). 별도 2D 오버레이 캔버스는 없다.
// 커서 효과 = 자석: 커서 쪽으로 근처 카드가 살짝 끌리고 기운다(CONFIG.magnet). U 접촉광은 별개(createChromeU.update).
// three 로드/WebGL 실패 시 정적 색 카드 링크 그리드로 폴백한다.

const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.158.0/build/three.module.min.js';

/* ================= 조정 상수 ================= */
const CONFIG = {
  ui: { sheetMax: 980 },   // 정보 패널만 시트로 전환 — 카드 배치의 mobileMax와 독립
  ring: {
    mobileMax: 640,         // 이 폭 이하 = 모바일 값 사용
    // 타원 궤도: 가로 반경 Rx = 화면 폭 * ratio, 깊이 반경 Rz = Rx * rzRatio (U는 중앙 z=0 — 카드가 앞뒤로 통과)
    rxRatio: 0.27, rxRatioMobile: 0.38, rzRatio: 0.5, // 0.33/0.42 → 카드가 U에 조금 더 붙게 · 데스크톱 .29 → .27 (오른쪽 위 패널과 궤도가 덜 붐비게)
    ySpanRatio: 3.0,        // 세로 순환 길이 = 화면 높이 * 3.0 (한 화면 ≈ 6~7장, 나머지는 화면 밖에서 순환) — 2.1(9~10장)에서 덜 붐비게
    sizeRatio: 0.09,        // 기준 카드 변 S = 화면 폭 * ratio (카드별 w·ratio로 변형) — 0.072에서 ~25% 키움
    sizeRatioMobile: 0.24,
    sizeMaxByHeight: 0.27,  // S ≤ 화면 높이 * 0.27
    yawDeg: 65,             // 카드 yaw = sin(angle) * 65° * (1 - face) — 옆면 근처 카드만 얇아진다
    fov: 30,                // 카메라 FOV (레퍼런스 ≈ 30°)
    fovMobile: 38,          // 세로 화면은 더 넓혀 원근을 살린다
    backScale: 0.85,
    // 뒤 카드는 opacity 없이 셰이더에서 회색 쪽으로 탈색 + 흰 안개를 섞는다 — 겹쳐도 비침 없음, 칙칙한 갈색도 방지
    bendRest: 0.12,         // 카드 휘어짐(rad, 원통 호 중심각) — 정지 시
    bendBoost: 0.4,         // 빠르게 움직일 때 추가로 더 휘어지는 양 (boost와 함께 지수 감쇠)
    cornerRatio: 0.07,      // 모서리 반경 = 짧은 변 * 비율
    fogBackDesat: 0.35, fogBackWhite: 0.15, // 가장 뒤 카드의 탈색/흰 안개 비율 (0.78/0.38 → 이미지 카드엔 과해서 완화)
    grid: true,             // 뒤 반원 곡면 그리드 라인 생성 (입체감 'grid'일 때 표시, 색은 THEMES[].depth.grid)
    gridLines: 14, gridRings: [-0.5, 0.5], // 큰 세로 패널 느낌 (뒤 반원)
  },
  // 반응하는 격자 ('grid' 모드): 뒤 반원을 지나는 카드 근처의 세로선·링이 잠깐 밝아졌다 잔상처럼 사라진다. 정지 시 모습은 기존 격자와 동일
  // reduced-motion·data-lowfx에선 꺼진다(정지 격자). 'tilt'엔 적용하지 않는다(격자가 기울어 카드 높이 매핑이 달라짐)
  gridReact: {
    on: true,
    sigmaDeg: 16,           // 카드 각도에서 선까지 퍼지는 폭 (가우시안 σ, 선 간격 ≈ 25.7°)
    peak: 0.2, peakDark: 0.22,   // 피크 알파 (기본 .07 / 다크 .08 → 여기까지). ?gridk 배율이 같이 곱해진다
    attack: 0.12,           // 밝아지는 시간상수(s)
    release: 1.0,           // 사라지는 데 걸리는 시간(s, ≈95%)
    ringK: 0.55,            // 링 반응 세기 (선 대비)
    vSigma: 0.22,           // 세로 폭 (격자 로컬 y, 원통 반높이 = 1) — 카드 높이 근처가 가장 세다
    speedBoost: 0.35,       // 스크롤/드래그 속도(flow.vel)에 따른 피크 증가율 (0 = 끔)
    segs: 24,               // 세로선 분할 수
    // 교차점 '+' 마커 (세로선 × 링, Points 1드로우콜 · 화면 고정 크기). 'tilt'엔 없음. reduced·lowfx = 점등 없이 정적
    marker: {
      on: true,
      every: 2,             // 세로선 N개마다 1개 (뒤 반원 9줄 × 링 2개 — 2 = 10개, 3 = 6개)
      size: 6, line: 1,     // css px: 십자 한 변 길이 · 선 굵기
      alphaLight: 0.22, alphaDark: 0.22, peak: 0.7,   // 정지 알파 / 반응 피크 알파 (?gridk 배율이 곱해지고 1에서 잘린다)
      colorLight: [20, 24, 32], colorDark: [255, 255, 255], hot: '#ff4fa3',   // 정지 색 → 반응 색(브랜드 핑크)
      attack: 0.05, release: 0.2,   // 시정수(s) — 올라갈 때 ≈150ms, 내려올 때 ≈600ms에 95%
      gain: 1.5,            // 노드 반응값 → 마커 목표 (포화)
    },
  },
  // 입체감 (URL ?depth=, 비교 패널): 'grid' 원통 격자 | 'tilt' 격자·사선 (CONFIG.gridFx). 색·알파는 둘 다 THEMES[].depth.grid
  depth: { mode: 'grid' },
  // 격자·사선 (입체감 'tilt'): 격자 전체가 사선으로 기울고, 세로선은 위아래로 녹아 사라진다.
  // split 테마 = 분할선과 평행(기본각 + ±range° 추종), 그 외 테마 = tilt.deg 고정
  // 링·선 진하기는 기본 격자와 같다
  // 알파 프로파일은 정점 색(RGBA)에 굽는다 → LineSegments 1드로우콜 그대로
  gridFx: {
    segs: 28,               // 세로선 분할 수 (정점마다 프로파일 알파)
    ringSegs: 96,
    // 세로선 프로파일 [페이드 시작, 0 도달] — 격자 로컬 |y|(원통 반높이 = 1, 뒤쪽에서 ≈ 화면 위/아래 끝). 세로선에만 적용, 링은 온전히
    // 페이드는 가장 바깥 링 바깥에서 시작 → 링이 걸리는 높이에서 세로선 알파 ≥ .5 (선이 링 근처에서 끊겨 보이지 않게)
    capLight: 0.14, capDark: 0.1,   // 정점 알파 상한 (?gridk 배율이 같이 곱해진다)
    // deg = split 외 테마의 고정 기울기(split 기본각과 같은 방향·부호, 오른쪽이 올라감) · rings 링 y(알파는 선과 같음)
    // ext = 회전으로 빈 모서리를 채우는 세로선 연장 · profile 세로선 페이드 (링 ±.8에서 세로선 .96)
    tilt: { deg: 10, rings: [-0.8, -0.5, 0.5, 0.8], ext: 1.25, profile: [0.75, 1.2] },
  },
  // 화면 상·하단 가장자리: 카드가 가장자리 쪽으로 휘며 늘어나고 색이 번진다
  // 카드가 위/아래로 빠질 때 효과: 'none'(휘어짐+스미어) | 'led'(전광판 픽셀 분해). URL ?fx= 로 전환 (그 외 값은 led)
  fx: 'none',               // 기본 = 휘어짐 (사용자 확정 2026-12-03)
  devPanel: true,           // 시안 비교 패널(왼쪽 아래: fx·크롬 즉시 전환 + 효과 미리보기). 확정되면 false 또는 패널 블록 삭제
  edge: {
    start: 0.78, end: 1.1,  // |클립 y| 이 구간에서 0→1 — 화면 맨 위/아래 ~10%에서만
    stretch: 0.2,           // 정점이 가장자리 쪽으로 늘어나는 양 (보이는 반높이 대비)
    squeeze: 0.1,           // 가장자리에서 가로로 좁아지는 양
    smear: 0.15,            // 프래그먼트 세로 스미어 길이(uv)
    fade: 0.85,             // 가장자리 알파 페이드
    samples: 5, samplesMobile: 3,
    reducedScale: 0.3,      // reduced-motion에선 강도 축소
  },
  // 나선 진행: 휠/드래그 → target, progress가 target을 따라간다
  flow: {
    drift: 0.012,           // 자동 드리프트 (cycle/s) — 아주 느리게
    wheelUnit: 1,           // target += deltaY * unit / (H*2)
    wheelClamp: 240,        // 한 이벤트 최대 deltaY(px)
    dragK: 0.8, dragXK: 0.45, // 세로/가로 드래그 → target (화면 높이/폭 비율)
    dragSlop: 6,            // 이 이상 움직이면 드래그(클릭 아님)
    lerpRate: 5.3,          // progress += (target-progress)*(1-exp(-dt*rate))
    inputBacklog: 0.08,     // 휠/드래그가 쌓아둘 최대 잔여 진행값(cycle)
    inputMaxSpeed: 0.28,    // 직접 입력의 실제 이동 상한(cycle/s) — 스냅은 기존 속도 유지
    velSat: 0.45,           // 이 속도(cycle/s)에서 휘어짐 boost 최대
  },
  cards: {
    seed: 20261130,         // 크기·비율 난수 시드 (배치는 start 표가 결정 — 시드 아님)
    sizeMin: 1, sizeMax: 1.45,
    ratios: [0.72, 0.72, 0.8, 1, 1.6, 1.6], // 가로/세로 — 세로 포스터·정사각·16:10 가로
    // 카드 20장의 시작 배치 (시드 아님 — 숫자를 직접 조정) :
    // [startAngle(deg), startHeight(0=위..1=아래), 가로 반경 배율, tiltZ(deg), tiltX(deg), face(0~0.4: 카메라 쪽으로 틀기), 깊이 반경 배율(작을수록 U 앞을 가깝게 지남)]
    // 높이는 위→아래 순·간격 불균일, 인접 높이끼리 각도 차 ≥ 100°, 보이는 9~10장이 같은 x에 3장 이상 쌓이지 않게 탐색한 값 (0°=앞, 90°=오른쪽, 180°=뒤)
    start: [
      [95, 0.011, 1.02, -14, 6, 0.1, 1],
      [-140, 0.073, 1.02, 9, -9, 0.3, 1],
      [-40, 0.12, 1.04, 16, 4, 0, 0.8],
      [60, 0.165, 1.03, -12, -7, 0.4, 1],
      [160, 0.225, 0.96, 13, 10, 0.2, 0.9],
      [-100, 0.255, 1.0, -17, -5, 0.35, 1],
      [0, 0.339, 1.05, 6, 8, 0.05, 0.78],
      [100, 0.375, 1.03, -9, -10, 0.25, 1],
      [-160, 0.419, 1.03, 15, 3, 0.4, 1],
      [-60, 0.48, 0.98, -13, 7, 0.15, 0.85],
      [40, 0.534, 1.05, 11, -6, 0, 0.8],
      [140, 0.575, 1.04, -16, 9, 0.3, 1],
      [-120, 0.613, 0.93, 8, -8, 0.2, 1],
      [-20, 0.695, 1.01, -6, 5, 0.4, 0.9],
      [80, 0.72, 0.98, 17, -4, 0.1, 1],
      [-180, 0.775, 0.94, -11, 10, 0.35, 1],
      [-80, 0.841, 1.0, 14, -9, 0.05, 0.82],
      [20, 0.865, 0.95, -8, 6, 0.25, 0.88],
      [120, 0.93, 1.0, 12, -3, 0.15, 1],
      [-98, 0.981, 0.96, -15, 8, 0.3, 1],
    ],
  },
  spin: {
    dtMax: 0.05,
    freezeRate: 10,         // speedScale → 0 : 1-exp(-dt*10)
    resumeRate: 3.5,        // speedScale → 1 : 1-exp(-dt*3.5)
    resumeDelay: 0.15,      // s
  },
  boost: {                  // 움직임 속도 → 곡률 boost
    tauUp: 0.08,
    tauDown: 0.6,
  },
  snap: {                   // 탭/포커스 스냅: 카드를 세로 중앙 근처·U 옆(가로 lo~hi, 화면 폭 비율)에 세운다
    spotDeg: 38, spotDegMobile: 26, // 선택 카드가 서는 각도(앞쪽, U 옆)
    phaseRange: 0.14, lo: 0.14, hi: 0.34, loMobile: 0.1, hiMobile: 0.24,
  },
  touch: { tapSlop: 12, idleMs: 5000, hint: '한 번 더 탭하면 이동합니다' },
  intro: {
    mode: 'melt',           // 'spiral' 나선 펼침(아래 값) | 'dive' 카메라 다이브 | 'melt' 크롬 맺힘 — URL ?intro= · 비교 패널 '인트로'. reduced = reducedFade만
    // dive (~1.7s): 위에서 내려다보는 카메라(tilt°, 거리 ×dist)가 easeInOutCubic으로 호를 그리며 정면 구도에 안착. 카드·격자는 정상 배치 그대로
    dive: { dur: 1.7, tilt: 66, dist: 1.4, cardsAt: 0.15, stagger: 0.015, cardFade: 0.45, gridDur: 0.3, flashAt: 1.4,
      parallax: 0.035,      // 배경(투톤 면·후광)이 카메라 틸트에 맞춰 위로 밀려 있다 내려오는 양 (화면 높이 비율)
      uiAt: 1.45, uiFade: 0.5, settleReact: 0.35, uDur: 0.25 },   // uiAt: 글래스 UI가 나타나는 시각 · settleReact: 안착 직전부터 격자 반응 켜기
    // melt (~1.7s): 0~dur U 정점 변위(출렁이다 수렴) → 확정 순간 스페큘러 펄스 + 격자 웨이브 → 웨이브가 지나는 순서로 카드가 제자리에서 튀어나옴
    melt: { dur: 0.7, amp: 0.16, ampMobile: 0.08, freq: 2.4, speed: 5.5, flashAt: 0.62, waveDur: 0.55, popDur: 0.45, back: 1.2, waveK: 0.85, uDur: 0.3 },
    uDur: 0.9, uScaleFrom: 0.92, uUnwind: 1.6, // U 페이드+스케일, 등장 시 감기는 회전(rad)
    // 카드 나선 펼침: U 중심(반지름 radiusFrom 배)에서 spiralTurns바퀴 감긴 각도로 시작 → 궤도 자리로. 카드 i는 cardsAt + i*stagger에 출발
    // 총 길이 = cardsAt + cardDur + 19*stagger ≈ 1.4s
    cardsAt: 0.1, cardDur: 0.95, stagger: 0.02, radiusFrom: 0.05,
    spiralTurns: 0.45, scaleFrom: 0.5, fadeSpeed: 2.4,   // fadeSpeed: 카드 알파는 펼침 진행의 N배 속도로 먼저 차오른다
    spinFrom: 0.6, total: 2.4,   // total: 모든 모드 공통 상한 (rush 구간·DPR 워밍업 기준)
    // 격자 그리기: 안쪽(U 뒤 중앙 세로선)부터 바깥으로. 링은 같은 값으로 좌우로 펼쳐진다. 마커는 markLag 만큼 뒤따른다
    gridAt: 0.15, gridDur: 1.0, gridSoft: 0.35, markLag: 0.12,
    // U 접촉광 펄스: 펼침이 끝나는 순간 flashDur 동안 한 번 (sin² 곡선)
    flashAt: 1.3, flashDur: 0.3, flashK: 0.55,
    texWaitMs: 700,         // 카드 텍스처 준비를 기다리는 최대 시간 (이후엔 그냥 시작 — 늦게 온 텍스처는 useTexture waiters가 붙인다). 900 → 700 (perf)
    readyWaitMs: 2000,      // 셰이더 컴파일(gl.ready) 최대 대기 — 컴파일이 멈춘 기기에서 introHold로 U·카드가 영영 숨는 것 방지
    rushRate: 4, rushTau: 8, // 시퀀스 중 스크롤/드래그: 인트로 시계가 부드럽게 최대 N배속으로 빨라져 합류 (튐 없음)
    reducedFade: 0.4,
  },
  // 배경 모션 (후광 · 진입 페이드 · split 기울기) — 전부 frame() 안, transform/opacity만. 테마별 후광 세기 = THEMES[].haloK
  halo: {
    rest: 0.1, max: 0.22,     // opacity: 정지 / 속도 최대 (× 테마 haloK × 진입 페이드) — 스크롤 시 너무 진하다는 피드백으로 .12/.35 → .1/.22
    scaleRest: 0.82, scaleMax: 1.18, // scale: 정지 / 속도 최대
    tilt: 5,                  // 흐름 방향으로 기운 최대 각도(deg) — 후광 안 색 덩어리가 중심 기준으로 살짝 돈다
    deadzone: 0.06,           // 자동 드리프트 수준의 boost는 무시 (정지 후광 유지)
    rise: 7, fall: 1.5,       // 속도 오를 때 / 멈춘 뒤 지수 감쇠 approach rate (fall 1.5 ≈ 0.7s 시정수)
    introDelay: 0.1, introDur: 1.2, introRise: 0.14, // 진입: 후광이 화면 높이의 14% 아래에서 올라오며 번짐 (s)
    eps: { op: 0.003, sc: 0.002, rot: 0.05, y: 0.3 }, // 이보다 덜 변하면 style을 쓰지 않는다
  },
  // split 테마: 분할선이 기본 기울기 주변 ±range° 안에서 포인터 x·흐름 속도에 따라 아주 느리게 움직인다 (rotate transform)
  // 공간 채움 (URL ?fill=, 패널 '공간' — 테마와 독립). 값만 바꾼다(재컴파일 없음). <html data-fill="void|light"> = CSS 레이어 훅 (none이면 속성 없음)
  //   haloRest: 후광 정지 세기(CONFIG.halo.rest 대체, × 테마 haloK) · haloScale: 후광 크기 배율(scaleRest·scaleMax에 곱)
  //   gridRelease·markRelease: 반응 격자·마커 잔광 시간(s) — gridReact.release(1.0)·marker.release(.2) 대체
  fill: {
    none: {},
    void: { haloRest: 0.06 },
    light: { haloRest: 0.18, haloScale: 1.15, gridRelease: 2.2, markRelease: 0.44 },
  },
  split: { range: 5, pointerDeg: 3.2, flowDeg: 2.5, lerp: 0.9, step: 0.05 },
  u: {
    U_SPIN_SPEED: 0.5,      // U 자전 목표 속도 rad/s (카드와 같은 방향). 항상 회전, reduced-motion에선 정면 정지
    spinLerp: 2.2,          // 속도 0↔목표 전환 / reduced 시 가장 가까운 정면 바퀴로 복귀하는 속도
    spinFlowK: 0.25,        // 휠/드래그 진행값이 U 자전에 섞이는 비율 (카드가 U와 함께 도는 느낌)
    chrome: 'C',            // 크롬 톤: C 다크 글로시(기준) · D 순한 · E 새틴 · F 뉴트럴 | J 소프트 · L 쿨실버 · K 하이콘 | M 은펄 · B 펄 | 유리: Q 클리어 · T 아이스 · R 스모크 · S 프로스트 | 브랜드: G 크롬 · H 캔디 — URL ?chrome=키
    // 브랜드 메인 그라데이션 (G·H 톤). sRGB hex — 셰이더에는 선형으로 변환해 넘긴다. 화면 기준 사선: a(시작) → b(끝)
    // angle: 그라데이션 방향(°, 0 = 왼→오, 45 = 왼위→오른아래, 시계방향+) · span: U 바운딩 구 지름 중 a→b가 차지하는 비율(작을수록 양 끝이 순색)
    // 원색 a·b는 그대로 두고 'mute'로 웜화이트(muteTo) 쪽에 sRGB로 섞어 쓴다 (순색 그대로면 플라스틱 스티커처럼 짜쳐 보임 — designer)
    //   light·dark에 hex를 적으면 그 값이 계산보다 우선 (designer 지정 — 계산값 light a는 #ffcc46라 더 진해서 hex로 고정)
    // deepDesat: 딥톤을 회색 쪽으로 빼는 비율 · deepK: G 어두운 반사 밝기 · shade: H 그늘 밝기 — 라이트/다크는 setBg가 uniform으로 (재컴파일 없음)
    brand: {
      a: '#ffba00', b: '#ff8490', angle: 45, span: 0.95,
      muteTo: '#fff6ea', mute: 0.30, muteDark: 0.25,
      light: { a: '#ffd36e', b: '#ffa6ab' }, dark: { a: '#ffc94a', b: '#ff94a0' },
      deepDesat: 0.35, deepK: { light: 0.60, dark: 0.45 }, shade: { light: 0.70, dark: 0.58 },
    },
    scale: 0.92,           // U 높이 ≈ 화면 높이의 0.5 (1.14 → 0.92로 축소)
    // 토글 OFF 기본 모션: 마우스를 아주 살짝, 느리게 따라가며 가볍게 흔들흔들 떠 있는 느낌 (자전 ON일 땐 이 위에 미세 흔들림만)
    motion: {
      followRate: 1.6,                        // 마우스 추종 lerp (≈ 0.6~0.8s 지연감)
      mouseRy: 0.18, mouseRx: 0.12, mousePos: 0.06, // 커서 쪽 기울기(rad)·위치(월드)
      // 서로 다른 주기(초)의 sin 2개 합 — [진폭(rad|world), 주기1, 주기2, 위상1, 위상2] (4~9초대, 위상 어긋남)
      wobbleRy: [0.14, 7.3, 4.7, 0, 1.3],
      wobbleRz: [0.05, 8.9, 5.3, 0.7, 2.2],
      wobbleRx: [0.07, 6.1, 4.3, 2.9, 0.4],
      floatY:   [0.04, 5.7, 8.1, 0, 1.7],
    },
    shadowLocalY: -1.7,     // 접촉 그림자 기준점(U 로컬 바닥)
    shadowWidth: 1.15,
    // 적응형 DPR 상한/하한. 모바일 1.25는 카드 이미지가 뭉개져서 2로 (원본 720px은 충분 — 문제는 렌더 해상도)
    dprMobile: 2, dprDesktop: 1.5, dprMin: 1, dprMinMobile: 1.5,
    // 하향 조건: 워밍업(인트로 total + warmup초) 뒤, 프레임 평균이 frameMs를 checkMs 간격으로 strikes회 연속 넘을 때만 step씩
    dprAdapt: { warmup: 2.5, frameMs: 28, checkMs: 1000, strikes: 2, step: 0.15, texQuietMs: 500 },
    camZ: 10.6, camZMobileHalfW: 3.2, // 데스크톱 카메라 거리 / 세로 화면에서 U가 가로로 차지할 반폭(유닛)
    // 밝은 배경 U 대비 보강 (designer) — 세기 배율은 THEMES[].uBounce·uRim(라이트 1, 다크 0 = 현행 유지)
    // bounce: 바닥에서 올라오는 옅은 반사광. 반사 벡터가 아래(r.y from→to)를 볼수록 col×k를 더한다 → 하단 곡면이 검게 꺼지지 않게
    //   k 0.6 ≈ C 톤매핑 후 하단 곡면 가장자리 #8a8d94 이상 (정면은 거의 그대로 — 다크 글로시 성격 유지)
    // rim: 실루엣 가장자리(프레넬 pow(1-ang, p))에 얇은 흰 림 — p가 클수록 얇다
    pop: { bounceCol: [0.86, 0.89, 0.95], bounceK: 0.6, bounceFrom: -0.1, bounceTo: -0.7, rimK: 0.55, rimP: 5.0 },
  },
  // 배경 테마 (THEMES 키, URL ?theme=) — 레퍼런스(순백+원통 격자)와 거리를 두려고 후보 4종 + 현행(classic) 비교
  theme: 'split',
  // 배경 밝게/어둡게 (URL ?bg=dark, 패널로 전환). 셰이더의 등장 페이드·안개·헤어라인 색이 배경을 따라간다
  bg: 'light',
  // classic(현행 흰 배경) 테마의 셰이더 값 — THEMES.classic이 그대로 가져다 쓴다
  bgTheme: {
    light: { base: [1, 1, 1], fog: [0.94, 0.95, 0.98], line: [0.07, 0.08, 0.16], glowK: 1, uLift: 0 },
    // #0b0d14 딥 네이비 — 안개는 배경 쪽으로 어둡게(흰 안개면 회색 떡), 헤어라인은 밝게(검은 카드 실루엣), 글로우 알파 ↑, U 림 보강
    dark:  { base: [0.043, 0.051, 0.078], fog: [0.07, 0.08, 0.115], line: [0.85, 0.88, 0.96], glowK: 1.7, uLift: 1 },
  },
  // 자석 커서 효과: 커서 쪽으로 근처 카드가 살짝 끌리고 기운다 (화면에 그리는 건 없음)
  magnet: {
    radius: 0.18, radiusMobile: 0.4, // 영향 반경(카드 가장자리 기준, 화면 폭 비율)
    pull: 0.22,             // 최대 끌림 = 카드 가로폭 * 이 값
    tilt: 0.32,             // 최대 기울기(rad) — 커서 쪽으로 카드 면을 튼다
    follow: 7,              // 오프셋 스무딩 (approach rate) — 흐름 중에도 튀지 않게
    uRelease: 0.7,          // U에 닿았을 때(hitK=1) 끌림이 줄어드는 비율
    flowCalm: 0.6,          // 카드 흐름이 빠를 때(boost=1) 끌림이 줄어드는 비율
    tapSec: 0.6,            // 모바일 탭: 끌림이 잠깐 유지되는 시간(s)
  },
};

/* ================= 배경 테마 =================
   테마 하나 = { light, dark } 두 짝. 이 표 한 곳이 CSS(배경 칠·잉크·U 그림자·그레인·입체감)와
   셰이더(등장 페이드 기준색·안개·헤어라인·글로우 세기·U 림 보강)를 함께 정한다 → 테마 추가 = 항목 하나.
   모드 필드:
     paint  .hero 배경 레이어 스택(정적 CSS) — 앞 레이어가 위. var(--glow)·var(--floor-*)·var(--brush)는 applyLook/resize가 채운다
            (split 테마는 이 스택이 회전하지 않는 위 덮개(.bg-split::after)로 가고, 투톤 면은 split 필드가 따로 담당)
     split  (split 테마만) { a: 기본 기울기(deg, 오른쪽이 올라감), c: [위/왼쪽 색, 아래/오른쪽 색] } — 회전하는 면(.bg-split i)의 칠
     haloK  브랜드 후광 세기 배율(CONFIG.halo 기준 1) — 밝은 배경은 낮게, 어두운 배경은 높게
     bg     대표 단색(#hex) = --bg(포커스 링·칩 글자) + 셰이더 등장 페이드 기준색(화면 중앙 근처 색)
     glow   U 뒤 하이라이트(--glow) · ink 글자(--ink, 라이트에선 --tint도 이 색)
     fog    뒤 카드가 섞여 드는 안개색 — 라이트는 bg보다 한 단계 밝게(흰 얼룩 방지), 다크는 bg보다 살짝 밝게
     line   카드 헤어라인 색 · shadow U 접촉 그림자(CSS .u-shadow) [r, g, b, 최대 알파] · grain 그레인 불투명도
     glowK 호버 글로우 배율 · uLift 다크 U 림 보강(0/1) · uBounce·uRim 라이트 U 바운스광·흰 림(0/1, 값은 CONFIG.u.pop · 생략 = 0) · fogK 뒤 카드 안개 비율(생략 = CONFIG.ring.fogBackWhite)
     glass  (다크만) 유리 면 바탕 RGB — 가장 어두운 쪽 색으로 둬야 흰 카드가 뒤를 지나도 흰 글자 대비가 유지된다
     depth  입체감 값 { grid: [r, g, b, a] 원통 격자 선색 } — 'grid'·'tilt' 공통. 아래 gridDepth / DEPTH_DARK
     stars  (night만) true면 별 레이어(.bg-stars, STARS)를 켠다
     uNight (night만) U 크롬을 하늘 팔레트로 다시 칠하는 셰이더 보정 값 — 생략 = 보정 없음(현행 픽셀 그대로). 필드 뜻은 THEMES.night 주석
   테마 필드: only  'dark'|'light' — 한쪽 짝만 의미 있는 테마(night). applyLook이 bg를 그 값으로 고정한다 */
const glowAt = (size, at = '50% 48%', stop = 70) => `radial-gradient(${size} at ${at}, var(--glow) 0%, transparent ${stop}%)`;
const vignette = (rgb, a) => `radial-gradient(130% 105% at 50% 45%, rgba(${rgb}, 0) 52%, rgba(${rgb}, ${a}) 100%)`;
// U 바로 아래 타원 바닥 조명 — 블러 없이 그라데이션 스톱만. 위치는 resize가 U 바닥 투영점으로 맞춘다(--floor-x/y)
const floorSpot = (a) => `radial-gradient(34% 10% at calc(50% + var(--floor-x, 0px)) var(--floor-y, 76%), rgba(255, 255, 255, ${a}) 0%, rgba(255, 255, 255, ${+(a * 0.38).toFixed(3)}) 46%, rgba(255, 255, 255, 0) 100%)`;
// 투톤 사선 면: 회전하는 면(hero의 1.6배)에 수직 gradient — 분할선은 중앙(U 뒤)을 지나고 39~61% 구간이 번진다
// 기울기는 이 면의 transform: rotate(-a) 로 (정적 gradient를 바꾸지 않으므로 재페인트 없음)
const splitFace = (c1, c2) => `linear-gradient(180deg, ${c1} 0%, ${c1} 39%, ${c2} 61%, ${c2} 100%)`;
// 메탈: 중앙에서 퍼지는 은빛 각도 띠(정적 conic) — 띠 2개 밝게 + 1개 어둡게
const silverBands = (hi, dark) => `conic-gradient(from 200deg at 50% 48%, rgba(255, 255, 255, 0) 0deg, rgba(255, 255, 255, ${hi}) 26deg, rgba(255, 255, 255, 0) 58deg, rgba(${dark}) 112deg, rgba(255, 255, 255, 0) 150deg, rgba(255, 255, 255, ${+(hi * 0.8).toFixed(3)}) 205deg, rgba(255, 255, 255, 0) 238deg, rgba(255, 255, 255, 0) 360deg)`;
const brushed = 'var(--brush, none) 0 0 / 512px 128px repeat';   // 가로 헤어라인 결 타일 (makeTile이 1회 생성)
// 입체감 값 (THEMES[].depth). grid 원통 격자 [r,g,b,a] — 색은 0~255 RGB. 라이트 선 ≤ .14, 다크 선 ≤ .10 (U 그림자보다 항상 옅게)
const gridDepth = (rgb = [20, 24, 32]) => ({ grid: [...rgb, 0.07] });
const DEPTH_DARK = { grid: [255, 255, 255, 0.08] };
// 라이트 배경 U 대비 보강을 켜는 배율 (라이트 짝에만 펼친다 — 다크는 생략 = 0)
const U_POP_LIGHT = { uBounce: 1, uRim: 1 };

const THEMES = {
  // 그래파이트 스튜디오 (기본) — 세로 그라데이션 + U 아래 바닥 스포트 + 가장자리 비네트
  studio: {
    light: { paint: [vignette('16, 17, 22', 0.3), floorSpot(0.5), glowAt('58% 50%'), 'linear-gradient(180deg, #c9ccd2 0%, #9ea2aa 100%)'],
      bg: '#b4b7be', glow: '#dadce1', ink: '#121318', fog: '#c6c9cf', line: '#121318', shadow: [22, 24, 30, 0.34], grain: 0.05, glowK: 1.2, uLift: 0, haloK: 1, ...U_POP_LIGHT,
      depth: gridDepth([22, 24, 30]) },
    dark: { paint: [vignette('0, 0, 0', 0.5), floorSpot(0.12), glowAt('58% 50%'), 'linear-gradient(180deg, #3a3d44 0%, #14151a 100%)'],
      bg: '#26282e', glow: '#3d4048', ink: '#eceef3', fog: '#30333a', line: '#d8dbe2', shadow: [0, 0, 0, 0.5], grain: 0.06, glowK: 1.6, uLift: 1, glass: '13, 14, 18', haloK: 1.15, depth: DEPTH_DARK },
  },
  // 스톤 그레이지 — 따뜻한 회베이지, 비네트 약하게
  stone: {
    light: { paint: [vignette('60, 52, 40', 0.12), glowAt('60% 52%'), 'linear-gradient(180deg, #e4e1dc 0%, #cfccc6 100%)'],
      bg: '#d9d6d0', glow: '#efede9', ink: '#15151a', fog: '#e6e3de', line: '#15151a', shadow: [44, 36, 26, 0.24], grain: 0.05, glowK: 1.1, uLift: 0, haloK: 1, ...U_POP_LIGHT,
      depth: gridDepth([44, 36, 26]) },
    dark: { paint: [vignette('0, 0, 0', 0.45), glowAt('60% 52%'), 'linear-gradient(180deg, #14130f 0%, #0d0c0a 100%)'],
      bg: '#11100d', glow: '#26231d', ink: '#ece8e0', fog: '#1c1a16', line: '#e2ddd3', shadow: [0, 0, 0, 0.5], grain: 0.06, glowK: 1.7, uLift: 1, glass: '13, 12, 10', haloK: 1.15, depth: DEPTH_DARK },
  },
  // 투톤 대각 분할 — 분할선이 U 뒤를 지난다. 선은 포인터·흐름 속도에 따라 ±5° 안에서 느리게 움직인다 (CONFIG.split)
  split: {
    // 라이트: 한 단계 밝게 (#e4e2de/#b9bec7 → #f1f0ed/#d4d8df, 비네트 .14 → .08) · 후광은 약하게 (haloK .95 → .8)
    // glow: U 실루엣 분리용 옅은 흰 방사 — 반경 ≈ 340px @1440×900 (가로 24% · 세로 38% = 원), 흰 50% → 0 (넓은 #fbfaf8 → 좁고 또렷하게)
    light: { paint: [vignette('20, 24, 32', 0.08), glowAt('24% 38%', '50% 48%', 100)], split: { a: 10, c: ['#f1f0ed', '#d4d8df'] },
      bg: '#e3e4e6', glow: 'rgba(255, 255, 255, 0.5)', ink: '#14161c', fog: '#ebecee', line: '#14161c', shadow: [24, 28, 38, 0.28], grain: 0.05, glowK: 1.1, uLift: 0, haloK: 0.8, ...U_POP_LIGHT,
      depth: gridDepth() },
    dark: { paint: [vignette('0, 0, 0', 0.4), glowAt('46% 40%', '50% 48%', 75)], split: { a: 10, c: ['#2a2b30', '#0c0d11'] },
      bg: '#1b1c20', glow: '#2f3138', ink: '#eceef3', fog: '#25262b', line: '#d8dbe2', shadow: [0, 0, 0, 0.5], grain: 0.06, glowK: 1.7, uLift: 1, glass: '12, 13, 17', haloK: 1.15, depth: DEPTH_DARK },
  },
  // 메탈릭 실버 — 160° 대각 + 은빛 각도 띠 + 가로 결. U 뒤 glow를 반경 55%로 넓게 밝혀 U가 안 묻히게
  metal: {
    light: { paint: [brushed, glowAt('55% 55%', '50% 48%', 100), silverBands(0.4, '38, 46, 62, .1'), 'linear-gradient(160deg, #dde1e7 0%, #bfc5ce 100%)'],
      bg: '#ced3da', glow: '#f5f6f9', ink: '#14171e', fog: '#dde1e7', line: '#14171e', shadow: [28, 34, 48, 0.26], grain: 0.05, glowK: 1.1, uLift: 0, haloK: 0.9, ...U_POP_LIGHT,
      depth: gridDepth([28, 34, 48]) },
    dark: { paint: [brushed, glowAt('55% 55%', '50% 48%', 100), silverBands(0.07, '0, 0, 0, .25'), 'linear-gradient(160deg, #11141b 0%, #0a0c11 100%)'],
      bg: '#0e1016', glow: '#20263a', ink: '#e6eaf2', fog: '#181c26', line: '#d6dcea', shadow: [150, 172, 255, 0.14], grain: 0.06, glowK: 1.7, uLift: 1, glass: '10, 12, 17', haloK: 1.1, depth: DEPTH_DARK },
  },
  // 현행 (흰 배경) — 비교용. 셰이더 값은 CONFIG.bgTheme 그대로, 그레인 없음. 원통 격자는 입체감 옵션으로 어느 테마에서든
  classic: {
    light: { paint: [glowAt('62% 55%', '50% 50%'), '#fff'], ...CONFIG.bgTheme.light, ...U_POP_LIGHT,
      bg: '#ffffff', glow: '#f1f3f9', ink: '#12152a', shadow: [28, 34, 62, 0.2], grain: 0, haloK: 0.8,
      depth: gridDepth() },
    dark: { paint: [glowAt('62% 55%', '50% 50%'), '#0b0d14'], ...CONFIG.bgTheme.dark,
      bg: '#0b0d14', glow: '#171b2a', ink: '#e9ecf6', shadow: [150, 172, 255, 0.16], grain: 0, glass: '11, 13, 20', haloK: 1.1, depth: DEPTH_DARK },
  },
  // 잉크 (다크 위주 — <html data-look="ink">): 중앙이 살짝 뜨는 방사형 잉크 + 비네트. 빈 곳은 빛·비네트 깊이로 채운다 (바닥 스포트 없음)
  // 격자 선은 #d8dbe2 계열 · 알파 .1 (기존 다크 .08보다 한 단계 — 잉크 바탕이 더 어두워 같은 알파면 묻힌다)
  ink: {
    light: { paint: [vignette('18, 19, 24', 0.12), glowAt('40% 42%', '50% 46%', 80), 'radial-gradient(120% 100% at 50% 45%, #f4f4f6 0%, #e2e3e7 55%, #cfd1d6 100%)'],
      bg: '#e2e3e7', glow: 'rgba(255, 255, 255, 0.55)', ink: '#14151a', fog: '#ebecef', line: '#14151a', shadow: [20, 21, 28, 0.3], grain: 0.05, glowK: 1.1, uLift: 0, haloK: 0.85, ...U_POP_LIGHT,
      depth: gridDepth([20, 21, 28]) },
    dark: { paint: [vignette('0, 0, 0', 0.5), glowAt('40% 42%', '50% 46%', 75), 'radial-gradient(120% 100% at 50% 45%, #23242b 0%, #14151a 55%, #0a0a0d 100%)'],
      bg: '#14151a', glow: 'rgba(62, 64, 76, 0.55)', ink: '#eceef3', fog: '#1d1e24', line: '#d8dbe2', shadow: [0, 0, 0, 0.5], grain: 0.06, glowK: 1.7, uLift: 1, glass: '12, 13, 17', haloK: 1.15,
      depth: { grid: [216, 219, 226, 0.1] } },
  },
  // 펄 (라이트 위주 — <html data-look="pearl">): split 투톤(회전 면 재사용)의 명도 폭을 넓히고, 덮개에 브랜드 웜 빛 두 점(좌상 앰버 · 우하 코랄)
  pearl: {
    light: { paint: [vignette('20, 24, 32', 0.08), 'radial-gradient(55% 50% at 10% 6%, rgba(255, 186, 0, 0.16) 0%, rgba(255, 186, 0, 0) 100%)',
      'radial-gradient(50% 48% at 92% 96%, rgba(255, 132, 144, 0.12) 0%, rgba(255, 132, 144, 0) 100%)', glowAt('24% 38%', '50% 48%', 100)],
      split: { a: 10, c: ['#f6f5f2', '#c9ced8'] },
      bg: '#e0e1e5', glow: 'rgba(255, 255, 255, 0.55)', ink: '#14161c', fog: '#eef0f2', line: '#14161c', shadow: [24, 28, 38, 0.28], grain: 0.05, glowK: 1.1, uLift: 0, haloK: 0.8, ...U_POP_LIGHT,
      depth: { grid: [20, 22, 28, 0.095] } },   // 라이트 기본 .07보다 살짝 — 명도 폭이 넓어진 아래쪽 면에서도 읽히게
    dark: { paint: [vignette('0, 0, 0', 0.42), 'radial-gradient(55% 50% at 10% 6%, rgba(255, 186, 0, 0.07) 0%, rgba(255, 186, 0, 0) 100%)',
      'radial-gradient(50% 48% at 92% 96%, rgba(255, 132, 144, 0.06) 0%, rgba(255, 132, 144, 0) 100%)', glowAt('46% 40%', '50% 48%', 75)],
      split: { a: 10, c: ['#2e2e33', '#0b0c10'] },
      bg: '#1c1d21', glow: '#2f3138', ink: '#eceef3', fog: '#25262b', line: '#d8dbe2', shadow: [0, 0, 0, 0.5], grain: 0.06, glowK: 1.7, uLift: 1, glass: '12, 13, 17', haloK: 1.15, depth: DEPTH_DARK },
  },
  // 밤하늘 (비교용) — 딥 네이비 → 거의 검정 하늘 + 지평선 아래 브랜드 웜·라벤더 잔광 한 점 + 지평선 헤이즈. 성운·3층 별은 Canvas2D 레이어(stars)
  // 항상 어두운 테마라 짝이 하나 — only: 'dark'면 applyLook이 bg를 dark로 맞춘다(사용자가 고른 밝게/어둡게는 bgWant에 남아 다른 테마로 가면 복귀)
  // glow는 차가운 청회색 — U 실루엣을 하늘에서 떼어 낸다. 접촉 그림자는 검정이 안 보이니 classic·metal 다크처럼 쿨 반사광. 격자는 별보다 옅게(.06)
  night: (() => {
    const sky = { paint: [vignette('0, 0, 2', 0.55),
      'radial-gradient(62% 34% at 50% 112%, rgba(255, 132, 144, 0.11) 0%, rgba(169, 139, 255, 0.06) 48%, rgba(169, 139, 255, 0) 100%)',
      'linear-gradient(0deg, rgba(118, 132, 214, 0.1) 0%, rgba(118, 132, 214, 0.04) 22%, rgba(118, 132, 214, 0) 42%)',   // 지평선 헤이즈 (은하수 띠는 stars의 성운 레이어로 대체)
      glowAt('40% 42%', '50% 48%', 75), 'linear-gradient(180deg, #02030a 0%, #050818 40%, #080d20 78%, #0a1128 100%)'],
      bg: '#070b1a', glow: 'rgba(64, 80, 132, 0.42)', ink: '#e8ecf8', fog: '#10162b', line: '#d6dcef', shadow: [104, 124, 220, 0.1], grain: 0.04,
      glowK: 1.7, uLift: 1, glass: '8, 11, 22', haloK: 1.1, depth: { grid: [200, 212, 255, 0.06] }, stars: true,
      // U 밤하늘 보정 (셰이더 uNight* — 크롬 톤 C/D/Q/T/G/H 공통으로 얹힌다). 색은 톤매핑 전 값(0~1, 화면값 근사)
      //   k 전체 세기(0 = 스튜디오 크롬 그대로) · top 위쪽 반사 = 흰 스튜디오 반사가 바뀌는 색(딥 네이비) · hor 지평선 근처 반사색(탁한 라벤더)
      //   glowA/glowB 지평선 잔광 띠(코랄 ↔ 라벤더, 방위각 따라) · amb 밤공기 바닥(검정 대신) · moon 하이라이트·별 색(달빛)
      //   spec 스펙큘러·림·스파클·접촉광 색 배율 · grade 최종 컬러 그레이드 · star 별빛 반사 점 세기 · soft 반사 무르기(0~1) · lift 다크 림(uLift) 배율
      uNight: { k: 1, top: [0.17, 0.25, 0.52], hor: [0.22, 0.19, 0.36], glowA: [0.10, 0.04, 0.05], glowB: [0.06, 0.045, 0.13],
        amb: [0.006, 0.010, 0.026], moon: [0.85, 0.92, 1.10], spec: [0.88, 0.94, 1.05], grade: [0.98, 1.0, 1.04], star: 2.0, soft: 0.1, lift: 0.6 } };
    return { only: 'dark', light: sky, dark: sky };
  })(),
};
const THEME_LABELS = [['studio', '그래파이트'], ['stone', '스톤'], ['split', '투톤 사선'], ['metal', '메탈 실버'], ['classic', '현행'], ['ink', '잉크'], ['pearl', '펄'], ['night', '밤하늘']];
// 입체감 옵션 (URL ?depth=) → 켜는 요소. 값(색·알파)은 THEMES[][bg].depth.grid — 둘 다 U 그림자는 CSS .u-shadow 하나로 같다
const DEPTH_MODES = {
  grid: { grid: true },     // 원통 격자 (균일 알파, LineBasic opacity)
  tilt: { gridFx: true },   // 격자·사선 (CONFIG.gridFx — split은 분할선과 평행, 그 외 tilt.deg 고정. 세로선 위아래 페이드)
};
const DEPTH_ALIAS = { 'soft+tilt': 'tilt' };   // 구 URL 호환. 그 외 모르는 값은 CONFIG.depth.mode
const depthKey = (v) => { v = DEPTH_ALIAS[v] ?? v; return Object.hasOwn(DEPTH_MODES, v) ? v : CONFIG.depth.mode; };
const DEPTH_LABELS = [['grid', '격자'], ['tilt', '격자·사선']];

/* ================= 카드 데이터 =================
   CARDS 한 곳이 진실. 항목: { color, label, href, img?, border?, y, w, ratio }
   - y: -1(위)..1(아래), w: 크기 배율, ratio: 가로/세로 (0.72 세로 · 1 정사각 · 1.6 가로)
   - 기본값은 시드로 생성, 개별 카드는 CARD_OVERRIDES로 덮어쓴다 (예: { 3: { img: '...', ratio: 1.6 } })
   - y를 직접 지정한 카드는 겹침 해소에서 움직이지 않는다 */
const PALETTE = [
  '#FF2E63', '#FF5A36', '#FF8A00', '#FFB800', '#F2D600', '#B5E61D', '#5BD642', '#00C16E', '#00C9A7', '#00B8D9',
  '#1E9BFF', '#2F6BFF', '#5B4BFF', '#8A3DFF', '#B53DFF', '#E03DE0', '#FF3DA5', '#FF7A9E', '#111111', '#CDD2DA',
];
// ⚠ 임시 이미지 (시안 확인용) — 최종 시안 결정 후 img/temp/ 폴더째 삭제하고 실제 이미지로 교체.
//   11장을 카드 20장에 순서대로 반복 배치. 빈 배열로 두면 다시 색 박스.
//   카드 비율(가로/세로)은 이미지 원본 비율을 따른다 — 잘림 없음.
const TEMP_IMAGES = [1081 / 1231, 1, 1080 / 1230, 1, 1, 1, 1, 1, 563 / 317, 1080 / 1230, 563 / 317]   // 11 = APAN 2026 예선 (KMA에서 교체)
  .map((ratio, i) => ({ src: `./img/temp/temp-${String(i + 1).padStart(2, '0')}.webp`, ratio }));
const CARD_OVERRIDES = {
  // 0: { img: './img/vote-1.jpg' },
};

/* ================= 상단 UI 링크 (네비 · 패널) =================
   주소는 여기만 바꾼다 — 마크업의 [data-link="키"] href에 적용된다. '#' = 아직 미정.
   외부 링크(SNS·스토어·X)의 target=_blank rel=noopener는 마크업에 직접 있다 */
const GOOGLE_PLAY = 'https://play.google.com/store/apps/details?id=com.aheadkorea.upick';
const APP_STORE = 'https://apps.apple.com/kr/app/%EC%9C%A0%ED%94%BD-upick-%EA%B8%80%EB%A1%9C%EB%B2%8C-%ED%8C%AC%EB%8D%A4%ED%94%8C%EB%9E%AB%ED%8F%BC/id6443780271';
const LINKS = {
  home: '#',
  nav1: '#', nav2: '#', nav3: '#', nav4: '#', // 네비 텍스트 링크 (임시 문구 "upick")
  instagram: 'https://www.instagram.com/upick_official_/',
  youtube: 'https://www.youtube.com/channel/UCHYS3hBmHNv_-Dj4f_m-nDA',
  blog: 'https://blog.naver.com/upickapp',
  tiktok: 'https://www.tiktok.com/@upick_tv',
  weibo: 'https://weibo.com/u/2634268565',
  xiaohongshu: 'https://www.rednote.com/user/profile/64a6a4290000000010037d63', // 공유용 추적 파라미터 제거
  googlePlay: GOOGLE_PLAY, appStore: APP_STORE, // 앱 다운로드 2분할 카드
  x: 'https://x.com/UPICK_twt',               // X(트위터) — 미디어 카드
};

function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const deg = (d) => (d * Math.PI) / 180;
const CARDS = (() => {
  const K = CONFIG.cards;
  const rand = mulberry32(K.seed);
  return PALETTE.map((color, i) => {
    const st = K.start[i % K.start.length];
    const tmp = TEMP_IMAGES.length ? TEMP_IMAGES[i % TEMP_IMAGES.length] : null; // 임시 이미지
    const base = {
      color,
      img: tmp?.src,
      label: `투표 ${i + 1}`,
      href: `#vote-${i + 1}`,
      border: color === '#CDD2DA', // 흰 배경에 묻히는 색만 임시 1px 보더
      w: K.sizeMin + rand() * (K.sizeMax - K.sizeMin),
      ratio: ((r) => tmp ? tmp.ratio : r)(K.ratios[Math.floor(rand() * K.ratios.length)]), // rand는 항상 소비 — 크기 시드 유지
      startAngle: st[0],   // deg
      startHeight: st[1],  // 0=위 .. 1=아래
      rk: st[2] ?? 1,      // 반경 배율
      rzk: st[6] ?? 1,     // 깊이(z) 반경 배율 — U 관통 금지 범위 안에서만 줄인다
      tiltZ: deg(st[3] ?? 0),
      tiltX: deg(st[4] ?? 0),
      face: st[5] ?? 0,
    };
    // 개별 덮어쓰기 예: { 3: { startAngle: 60, startHeight: 0.4, rk: 0.9, img: '...' } }
    return { ...base, ...(CARD_OVERRIDES[i] || {}) };
  });
})();

/* ================= 유틸 ================= */
const TAU = Math.PI * 2;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (a, b, v) => { const x = clamp01((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const easeOutQuad = (x) => 1 - (1 - x) * (1 - x);
const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
const easeInOutCubic = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const approach = (rate, dt) => 1 - Math.exp(-dt * rate);
const wrapAngle = (a) => ((a % TAU) + TAU) % TAU;

/* ================= 환경 / DOM ================= */
const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
const mqCoarse = matchMedia('(pointer: coarse)');
let reduced = mqReduce.matches;

const hero = document.querySelector('[data-hero]');
const stage = hero.querySelector('[data-stage]');
const uCanvas = stage.querySelector('[data-u]');
const uShadow = stage.querySelector('[data-u-shadow]');
const hint = hero.querySelector('[data-hint]');

const view = { w: 0, h: 0, top: 0, dpr: 1, dprCap: 0, mobile: false };

/* ================= 카드 생성 ================= */
const srList = document.createElement('nav');
srList.className = 'sr-only';
srList.setAttribute('aria-label', '투표 카드');
const cards = CARDS.map((d, i) => {
  const a = document.createElement('a');
  a.href = d.href;
  a.textContent = d.label;     // sr-only 목록 — aria-label과 동일
  a.setAttribute('aria-label', d.label);
  srList.append(a);
  // sx/sy: 화면 투영 중심(px, 스테이지 로컬 — 커서 효과 오프셋 적용 전) / mx,my: 자석 위치 오프셋(월드) / mtx,mty: 자석 기울기(rad)
  return { a, d, wpx: 0, hpx: 0, hover: 0, dim: 0, pull: 0, angDelta: 0, phDelta: 0, sx: 0, sy: 0, mx: 0, my: 0, mtx: 0, mty: 0 };
});
stage.after(srList);
const focusRing = document.createElement('div'); // 포커스 링: 캔버스 위 오버레이 (흰 + 잉크 2겹)
focusRing.className = 'focus-ring';
focusRing.setAttribute('aria-hidden', 'true');
stage.append(focusRing);

/* ================= 상태 ================= */
// 이탈 fx · 크롬 톤은 런타임 상태 — 패널에서 새로고침 없이 바꾼다 (초기값: URL > CONFIG)
const FX_MODES = ['none', 'led'];   // 인덱스 = 카드 셰이더 uFx
const CHROME_KEYS = ['C', 'B', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'Q', 'R', 'S', 'T'];
const qs = new URLSearchParams(location.search);
// 비교용: 격자 알파 배율 (?gridk=1~6, 기본 1). >1이면 알파 상한도 같이 풀린다 — 'grid'(opacity)와 격자 변형(정점 알파) 공통
// 패널 URL 동기화는 location.href에서 시작해 이 파라미터를 그대로 보존한다
const GRID_K = clamp(+qs.get('gridk') || 1, 1, 6);
const INTRO_MODES = ['spiral', 'dive', 'melt'];
const CHROME_PICK = ['D', 'C', 'Q', 'T', 'G', 'H'];   // 크롬 후보 (나머지 프리셋은 셰이더에 남아 있으나 선택지에서 제외)

const qChrome = (qs.get('chrome') || '').toUpperCase(), qBg = qs.get('bg'), qTheme = qs.get('theme') || '';
const look = {
  intro: INTRO_MODES.includes(qs.get('intro')) ? qs.get('intro') : (INTRO_MODES.includes(CONFIG.intro.mode) ? CONFIG.intro.mode : 'dive'),
  theme: Object.hasOwn(THEMES, qTheme) ? qTheme : CONFIG.theme,
  // 입체감: URLSearchParams는 '+'를 공백으로 읽으므로 되돌린다 (구 URL ?depth=soft+tilt 직접 입력 대응)
  depth: depthKey((qs.get('depth') || '').trim().replace(/ +/g, '+')),
  bg: qBg === 'dark' || qBg === 'light' ? qBg : CONFIG.bg,
  fx: !qs.has('fx') ? CONFIG.fx : (qs.get('fx').toLowerCase() === 'none' ? 'none' : 'led'),   // 알 수 없는 값은 led로 폴백
  chrome: CHROME_PICK.includes(qChrome) ? qChrome : CONFIG.u.chrome,
  fill: Object.hasOwn(CONFIG.fill, qs.get('fill') || '') ? qs.get('fill') : 'none',   // 공간 채움 (CONFIG.fill)
};
// 공간 채움 런타임 값 (updateBackdrop·격자 반응이 매 프레임 읽는다). applyFill이 CONFIG.fill[모드]로 채우고, 생략 필드는 기본값
const fillFx = { haloRest: 0, haloScale: 1, gridRelease: 1, markRelease: 0.2 };
function applyFill(mode) {
  look.fill = Object.hasOwn(CONFIG.fill, mode) ? mode : 'none';
  const F = CONFIG.fill[look.fill], G = CONFIG.gridReact;
  fillFx.haloRest = F.haloRest ?? CONFIG.halo.rest;
  fillFx.haloScale = F.haloScale ?? 1;
  fillFx.gridRelease = F.gridRelease ?? G.release;
  fillFx.markRelease = F.markRelease ?? G.marker.release;
  if (look.fill === 'none') delete document.documentElement.dataset.fill;
  else document.documentElement.dataset.fill = look.fill;   // CSS 훅: html[data-fill="void"|"light"]
  halo.op = -1;   // 다음 프레임에 후광 style을 다시 쓴다 (eps 임계에 막히지 않게)
}
const ring = { speedScale: 1, boost: 0 };
const uSpin = { speed: 0, angle: 0, mix: 0, flowDelta: 0 }; // U 자전 런타임 상태 (항상 회전, reduced-motion에선 정면 정지)
const flow = { target: 0, progress: 0, vel: 0, inputLimited: false };   // 나선 진행값 (1 = 한 바퀴 + 세로 한 주기)
const lay = { rx: 0, rz: 0, span: 0 };      // 궤도(px) — placeCards가 채움
let activeCard = null;
const hold = { focusVisible: false, hover: null, focus: null, touch: null, releasedAt: -Infinity };
const pointer = {
  x: 0, y: 0, tx: 0, ty: 0, clientY: 0,     // 스테이지 로컬 좌표
  nx: 0, ny: 0,                             // 마우스 기울기용 -1..1
  angle: 0, targetAngle: 0, last: 0, active: false, hasPrev: false, px: 0, py: 0,
};
const light = { k: 0 };                     // U 접촉광 에너지 (원본 uStripK)
let heroVisible = true;
let introT = 0;
let introHold = true;                       // true인 동안 인트로 시계 정지 (셰이더·텍스처 준비 대기) — 시작 코드가 푼다
let introRate = 1, introRush = false;       // 시퀀스 중 입력 → 시계 배속 (rushIntro)
const rushIntro = () => { if (introT < CONFIG.intro.total) introRush = true; };
// 인트로 모드별 공통 파라미터 (U 등장·펄스 시각·격자 그리기 구간). melt는 lowfx에서 dive로 대체 (setIntroKind)
const INTRO_P = (() => {
  const I = CONFIG.intro, D = I.dive, M = I.melt;
  return {
    spiral: { uDur: I.uDur, uScaleFrom: I.uScaleFrom, uUnwind: I.uUnwind, flashAt: I.flashAt, gridAt: I.gridAt, gridDur: I.gridDur },
    dive: { uDur: D.uDur, uScaleFrom: 1, uUnwind: 0, flashAt: D.flashAt, gridAt: 0, gridDur: D.gridDur },
    melt: { uDur: M.uDur, uScaleFrom: 1, uUnwind: 0, flashAt: M.flashAt, gridAt: M.dur, gridDur: M.waveDur },
  };
})();
let introKind = look.intro;
let diveK = 0;                              // dive 카메라 틸트 잔여 (1 → 0). 배경 패럴랙스가 읽는다
const setIntroKind = () => { introKind = look.intro === 'melt' && document.documentElement.hasAttribute('data-lowfx') ? 'dive' : look.intro; };
const diveBusy = () => !reduced && introKind === 'dive' && introT < CONFIG.intro.dive.dur;   // 카메라 이동 중 — 자석·호버 비활성
// 글래스 UI: dive는 카메라가 안착한 뒤 나타난다 (opacity만). 시작 시 즉시 숨기고, 실패·타임아웃이면 항상 보이게 복구
const uiEls = [...hero.querySelectorAll('.topbar, [data-panel]')];
let uiShown = true, uiTimer = 0;
function setUi(show, fade) {
  if (show === uiShown) return;
  uiShown = show;
  clearTimeout(uiTimer);
  for (const el of uiEls) {
    if (show) {
      el.style.transition = fade ? `opacity ${CONFIG.intro.dive.uiFade}s cubic-bezier(.22,1,.36,1)` : 'none';
      el.style.opacity = '';
      uiTimer = setTimeout(() => { for (const e2 of uiEls) e2.style.transition = ''; }, CONFIG.intro.dive.uiFade * 1000 + 100);
    } else { el.style.transition = 'none'; el.style.opacity = '0'; }
  }
}
if (!reduced && look.intro === 'dive') setUi(false);
setTimeout(() => { if (!uiShown) setUi(true, true); }, 6000);   // 안전망 — 인트로가 어떤 이유로든 안 돌면 UI를 복구
let gl = null;                             // three 준비되면 채워짐
let magnetTap = 0;                          // 모바일 탭 후 끌림 잔여 (1 → 0, CONFIG.magnet.tapSec)
let uReadyAt = 0;
let dirty = true;

// 배경 모션 상태 (updateBackdrop) — 마지막으로 쓴 값을 기억해 임계 이하 변화는 style을 건드리지 않는다
const haloEl = hero.querySelector('[data-halo]');
const splitEl = hero.querySelector('[data-split-rot]');
const halo = { k: 1, s: 0, v: 0, op: -1, sc: 0, rot: 0, y: 0 };   // k = 테마 haloK, s = 속도 0..1, v = 흐름 방향 -1..1
const splitFx = { on: false, base: 10, off: 0, written: NaN, par: 0 };      // off = 기본 기울기에서 벗어난 각(deg)

/* ================= 카드 링 ================= */
const isHeld = () => !!(hold.hover || hold.focus || hold.touch);

function updateActive() {
  activeCard = hold.touch || hold.focus || hold.hover;
  hero.style.cursor = hold.hover ? 'pointer' : '';
}

function setHold(key, card) {
  hold[key] = card;
  if (!isHeld()) hold.releasedAt = performance.now() / 1000;
  updateActive();
  dirty = true;
  kick();
}

const frac = (x) => x - Math.floor(x);
const cardPhase = (c, p) => frac(c.d.startHeight - p);
const cardAngle = (c, p) => deg(c.d.startAngle) + p * TAU;

// 카드를 화면 안(세로 중앙 근처, U 옆 가로 lo~hi, 가능하면 앞쪽)으로 오게 target을 정한다
function snapTo(card) {
  const S = CONFIG.snap, W = view.w;
  const lo = (view.mobile ? S.loMobile : S.lo) * W, hi = (view.mobile ? S.hiMobile : S.hi) * W;
  let bestP = 0, bestCost = Infinity;
  for (let k = -12; k <= 12; k++) {
    const ph = 0.5 + (k / 12) * S.phaseRange;
    const p = card.d.startHeight - ph;
    const ang = cardAngle(card, p);
    const x = Math.abs(Math.sin(ang)) * lay.rx * card.d.rk, z = Math.cos(ang);
    let cost = Math.abs(ph - 0.5) * 5;
    if (x < lo) cost += ((lo - x) / W) * 10;
    if (x > hi) cost += ((x - hi) / W) * 10;
    if (z < 0) cost += 2 * (1 - z);
    if (cost < bestCost) { bestCost = cost; bestP = p; }
  }
  flow.target = bestP + Math.round(flow.target - bestP);   // 현재 target에서 가장 가까운 주기
  flow.inputLimited = false; // 포커스/탭 스냅은 직접 입력의 속도 제한과 분리
  // 남은 오차는 카드 하나만 "스포트라이트" 위치(U 옆 앞쪽 ±spotDeg, 세로 중앙)로 끌어당긴다 — 나선 배치는 그대로
  const angN = cardAngle(card, flow.target);
  const spot = (Math.sin(angN) >= 0 ? 1 : -1) * deg(view.mobile ? S.spotDegMobile : S.spotDeg);
  card.angDelta = ((spot - angN + Math.PI) % TAU + TAU) % TAU - Math.PI;
  card.phDelta = 0.5 - cardPhase(card, flow.target);
  if (reduced) flow.progress = flow.target;
  dirty = true;
  kick();
}

function updateFlow(dt, now) {
  const S = CONFIG.spin, B = CONFIG.boost, F = CONFIG.flow;
  if (isHeld()) ring.speedScale += (0 - ring.speedScale) * approach(S.freezeRate, dt);
  else if (now - hold.releasedAt > S.resumeDelay) ring.speedScale += (1 - ring.speedScale) * approach(S.resumeRate, dt);

  if (!reduced) flow.target += F.drift * ring.speedScale * dt;   // 입력은 이 위에 더해진다
  const prev = flow.progress;
  if (reduced) flow.progress = flow.target;                       // 관성 없음
  else {
    const step = (flow.target - flow.progress) * approach(F.lerpRate, dt);
    const maxStep = F.inputMaxSpeed * dt;
    flow.progress += flow.inputLimited ? clamp(step, -maxStep, maxStep) : step;
  }
  flow.vel = dt > 0 ? (flow.progress - prev) / dt : 0;            // 부호 있는 속도 (후광·분할선 기울기용)
  const v = Math.abs(flow.vel);
  const tb = reduced ? 0 : Math.min(1, v / F.velSat);
  ring.boost += (tb - ring.boost) * (1 - Math.exp(-dt / (tb > ring.boost ? B.tauUp : B.tauDown)));
  flow.moving = v > 0.004;
  uSpin.flowDelta += flow.progress - prev;
}

/* ================= 자석 카드 (커서 효과) =================
   커서 쪽으로 근처 카드가 살짝 끌리고(위치 오프셋 c.mx/my) 면을 튼다(틸트 c.mty/mtx). 오프셋은 카드 화면 중심(c.sx/sy,
   buildCards.update가 자석 오프셋을 더하기 전에 기록)과 커서의 거리로 매 프레임 새로 구하고 approach로 스무딩 —
   카드가 흐르며 지나가도 연속이라 튀지 않는다. 화면에 그리는 건 없다. 반영은 buildCards.update(gl.update 안)가 한다. */
const MAGNET_TOUCH = () => isTouchPointer || mqCoarse.matches;   // 터치 기기: 마지막 탭 기준으로만 끌린다

// reduced 전환 시 오프셋·기울기를 모두 0으로 (frame이 reduced에선 updateMagnet을 부르지 않으므로)
function resetMagnet() {
  for (const c of cards) { c.mx = 0; c.my = 0; c.mtx = 0; c.mty = 0; }
  magnetTap = 0;
  dirty = true;
}

function updateMagnet(dt) {
  const K = CONFIG.magnet;
  magnetTap = Math.max(0, magnetTap - dt / K.tapSec);
  const src = MAGNET_TOUCH() ? magnetTap : (pointer.active ? 1 : 0);
  const release = 1 - K.uRelease * (gl ? gl.hitK : 0);   // U에 닿으면 끌림 해제
  const calm = 1 - K.flowCalm * ring.boost;                // 카드가 빠르게 흐를 땐 차분하게
  const R = view.w * (view.mobile ? K.radiusMobile : K.radius);
  const f = approach(K.follow, dt);
  for (const c of cards) {
    let tx = 0, ty = 0, rx = 0, ry = 0;
    if (src > 0.001 && c.wpx > 0 && c.ww > 0) {
      const dx = pointer.x - c.sx, dy = pointer.y - c.sy;
      const dist = Math.hypot(dx, dy) || 1e-6;
      const half = Math.max(c.wpx, c.hpx) * 0.5;
      // 가까울수록 세지되, 카드 중심 바로 위(dist→0)에선 0으로 수렴 — 방향이 뒤집혀도 튀지 않는다
      const inf = (1 - smoothstep(half * 0.5, half + R, dist)) * smoothstep(0, half * 0.6, dist) * src * release * calm;
      const nx = dx / dist, ny = dy / dist;
      const mag = c.ww * K.pull * inf;                      // 카드 폭(월드) 비율
      tx = nx * mag; ty = -ny * mag;                        // 화면 y는 아래가 +
      ry = nx * inf * K.tilt;                               // 커서가 오른쪽이면 면이 오른쪽(+y 회전)
      rx = ny * inf * K.tilt;                               // 커서가 아래면 면이 아래(+x 회전)
    }
    c.mx += (tx - c.mx) * f; c.my += (ty - c.my) * f;
    c.mty += (ry - c.mty) * f; c.mtx += (rx - c.mtx) * f;
  }
}


/* ================= 카드 실린더 (three 메시) ================= */
// 카드 1장 = PlaneGeometry(공유) 1개 + ShaderMaterial 1개. 버텍스 셰이더가 원통 곡률(uBend)을 만든다.
// 모서리는 프래그먼트 SDF + alphaToCoverage, 뒤 카드는 탈색 + 흰 안개(셰이더), 호버는 uDim + 글로우 메시 1개.
const CARD_VERT = `
  uniform float uBend; uniform vec4 uEdge; uniform float uTanHalf;
  varying vec2 vUv; varying float vA; varying float vDist; varying float vEdge;
  void main(){
    vUv = uv;
    float b = max(uBend, 0.02);
    float a = position.x * b;            // x ∈ [-.5,.5] → 호의 중심각 b
    vec3 p = position;
    p.x = sin(a) / b;                    // 메시 scale.z = scale.x라 z도 카드 폭 단위
    p.z = -(1.0 - cos(a)) / b;           // 가장자리가 안쪽으로 감긴다
    vA = a;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    // 화면 상·하단: 가장자리 쪽으로 늘어나며 말려 들어간다 (uEdge = start, end, stretch, squeeze)
    float yN = (projectionMatrix * mv).y / (projectionMatrix * mv).w;
    float e = smoothstep(uEdge.x, uEdge.y, abs(yN));
    float halfH = -mv.z * uTanHalf;
    mv.y += sign(yN) * e * e * uEdge.z * halfH;
    mv.x *= 1.0 - e * uEdge.w * 0.5;
    mv.z -= e * e * uEdge.z * halfH * 0.5;
    vEdge = e;
    vDist = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;
const CARD_FRAG = `
  uniform vec3 uColor; uniform sampler2D uMap;
  uniform float uHasMap, uTexAspect, uAspect, uRadius, uDim, uFade, uBorder, uFogNear, uFogFar, uFogDesat, uFogWhite, uSmear, uEdgeFade, uCell;
  uniform vec4 uEdge; uniform vec2 uRes, uSeed;
  uniform vec3 uBgCol, uFogCol, uLineCol; uniform float uDark;
  uniform int uFx;   // 이탈 fx: 0 = 휘어짐+스미어, 1 = 전광판. 유니폼이라 런타임 전환에 재컴파일 없음
  varying vec2 vUv; varying float vA; varying float vDist; varying float vEdge;
  float sdRB(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main(){
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
    float d = sdRB(p, vec2(uAspect, 1.0) * 0.5, uRadius);
    float aa = max(fwidth(d), 1e-5);
    float alpha = 1.0 - smoothstep(-aa * 0.5, aa * 0.5, d);
    alpha *= 1.0 - smoothstep(0.55, 1.0, vEdge) * uEdgeFade;   // 가장자리 알파 페이드
    if (alpha < 0.01) discard;
    vec2 uv = vUv;
    if (!gl_FrontFacing) uv.x = 1.0 - uv.x;           // 뒷면은 미러
    vec2 dux = dFdx(uv), duy = dFdy(uv);               // 미분은 분기 밖에서
    float led = 0.0, hsh = 0.5;
    if (uFx == 1) {
      // 전광판: 화면 픽셀 정렬 셀 격자(모아레 없음). 셀 중심의 uv/가장자리 값을 구해 셀 단위로 양자화
      vec2 fc = gl_FragCoord.xy;
      vec2 cellId = floor(fc / uCell);
      vec2 cen = (cellId + 0.5) * uCell;
      float eC = smoothstep(uEdge.x, uEdge.y, abs(cen.y / uRes.y * 2.0 - 1.0));
      // uv 셀 양자화는 전광판이 실제로 걸리는 가장자리 구간에서만 — 화면 가운데 이미지 카드는 원본 해상도 그대로
      if (eC > 0.0) uv += dux * (cen.x - fc.x) + duy * (cen.y - fc.y);
      hsh = fract(sin(dot(cellId + uSeed, vec2(12.9898, 78.233))) * 43758.5453);
      if (eC > hsh * 0.9 + 0.08) discard;             // 셀별 랜덤 임계값: 가장자리에서 먼저 꺼진다 / 들어올 때 켜진다
      vec2 cf = fract(fc / uCell);
      float ledGap = step(0.14, cf.x) * step(0.14, cf.y);
      led = smoothstep(0.0, 0.25, eC);
      alpha *= mix(1.0, ledGap, led);                 // 셀 사이 얇은 간격
      if (alpha < 0.01) discard;
    }
    vec3 col = uColor;
    float gloss = smoothstep(0.6, 0.0, (1.0 - uv.y) * 0.6 + uv.x * 0.4); // 응원봉 광택(왼쪽 위)
    if (uHasMap > 0.5) {
      vec2 s = uAspect > uTexAspect ? vec2(1.0, uTexAspect / uAspect) : vec2(uAspect / uTexAspect, 1.0); // cover
      float L = vEdge * uSmear;                          // 가장자리일수록 세로로 길게 번지는 색
      // 가운데 샘플(t=0)은 분기 밖(균일 제어흐름)에서 항상 읽는다 — 암시적 미분/LOD가 정의되는 위치
      vec2 c0 = (vec2(uv.x, clamp(uv.y, 0.0, 1.0)) - 0.5) * s + 0.5;
      col = texture2D(uMap, c0).rgb;
      #if __VERSION__ >= 300
      // 나머지 샘플은 L(varying) 분기 안이라 암시적 미분이 undefined → 미분을 분기 밖에서 구해 textureGrad로 명시.
      // 샘플 k 좌표의 미분 = 가운데 미분 + f_k * dL * s.y (원래 루프의 암시적 미분과 같은 값)
      vec2 gx0 = dFdx(c0), gy0 = dFdy(c0);
      float lx = dFdx(L) * s.y, ly = dFdy(L) * s.y;
      #endif
      if (L >= 0.002) {
        // 스미어 길이 ≈ 0(화면 가운데 카드 대부분)이면 여기 안 들어온다: 모든 샘플이 같은 텍셀이라 가운데 1회로 충분
        vec3 acc = col;                                  // 가운데 샘플 재사용 (SMEAR_N은 홀수 전제 — CONFIG 5/3)
        for (int k = 0; k < SMEAR_N; k++) {
          if (k * 2 == SMEAR_N - 1) continue;            // 가운데(t=0)는 이미 읽음
          float f = float(k) / float(SMEAR_N - 1) - 0.5;
          vec2 ck = (vec2(uv.x, clamp(uv.y + f * L, 0.0, 1.0)) - 0.5) * s + 0.5;
          #if __VERSION__ >= 300
          acc += textureGrad(uMap, ck, gx0 + vec2(0.0, f * lx), gy0 + vec2(0.0, f * ly)).rgb;
          #else
          acc += texture2D(uMap, ck).rgb;                // WebGL1: textureGrad 없음 — 경계(L≈0.002, 오프셋 ≤0.001uv)에서만 이론상 영향
          #endif
        }
        col = acc / float(SMEAR_N);
      }
      gloss *= 0.0;
    } else {
      col = mix(col, col + (1.0 - col) * 0.35, vEdge * vEdge); // 색 박스: 가장자리에서 밝게 번진다
    }
    col += (1.0 - col) * gloss * 0.28;
    col *= 1.0 + vA * 0.12;                              // 곡면 음영
    col = mix(col, uLineCol, smoothstep(-2.0 * aa, -1.0 * aa, d) * 0.14 * max(uBorder, uDark)); // 헤어라인: 밝게=흰 카드만, 어둡게=전 카드(검은 카드 실루엣)
    if (!gl_FrontFacing) col *= 0.95;
    float k = smoothstep(uFogNear, uFogFar, vDist);      // 뒤로 갈수록 회색 쪽 탈색 + 흰 안개
    float l = dot(col, vec3(0.299, 0.587, 0.114));
    col = mix(col, vec3(l), k * uFogDesat);
    col = mix(col, uFogCol, k * uFogWhite);           // 밝게=흰 안개, 어둡게=배경색 쪽으로
    col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114))), uDim * 0.4);    // 다른 카드 호버/선택 시: 채도 낮춤 (약하게)
    col = mix(col, vec3(1.0), uDim * 0.08);                                   // + 살짝 밝게 (반투명 아님)
    col *= 1.0 + led * (hsh - 0.5) * 0.35;           // 셀별 밝기 편차 (LED 느낌, led=0이면 무효)
    col = mix(uBgCol, col, uFade);                     // 등장 페이드는 배경색에서
    gl_FragColor = vec4(col, alpha);
  }`;
const GLOW_FRAG = `
  uniform vec3 uColor; uniform float uAspect, uRadius, uOpacity;
  varying vec2 vUv;
  float sdRB(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
  void main(){
    vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) * 2.0;
    float d = sdRB(p, vec2(uAspect, 1.0) * 0.5, uRadius);
    float a = exp(-max(d, 0.0) / 0.08) * 0.11 * smoothstep(0.0, 0.02, d);   // 호버 글로우: 은은하게 (반경 0.14→0.08, 알파 0.27→0.11)
    vec2 e = abs(vUv - 0.5) * 2.0;
    a *= 1.0 - smoothstep(0.75, 1.0, max(e.x, e.y));
    gl_FragColor = vec4(uColor, a * uOpacity);
  }`;
const GLOW_SIZE = 2.0;

function buildCards(THREE, scene, camera, uMeshes, renderer) {
  let FX;   // setFx()가 갱신 (look.fx = 런타임 상태)
  const C = CONFIG.ring, I = CONFIG.intro, E = CONFIG.edge;
  const coarse = mqCoarse.matches;
  // antialias: true를 요청해도 브라우저/드라이버가 MSAA를 거부할 수 있다. 그러면 alphaToCoverage가 무효라
  // 모서리가 계단지고 가장자리 알파 페이드도 안 보인다 → 그 경우만 SDF 알파를 블렌딩으로 쓴다 (아래 transparent 경로)
  const msaa = renderer.getContext().getContextAttributes()?.antialias === true;
  const maxAniso = Math.min(coarse ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  const group = new THREE.Group();
  scene.add(group);
  const geo = new THREE.PlaneGeometry(1, 1, coarse ? 16 : 28, coarse ? 8 : 12); // 세로 분할: 가장자리 휘어짐용
  const dummy = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  dummy.needsUpdate = true;
  const shared = {
    uEdge: { value: new THREE.Vector4(E.start, E.end, E.stretch, E.squeeze) }, uTanHalf: { value: 0.27 },
    uSmear: { value: E.smear }, uEdgeFade: { value: E.fade },
    uFogNear: { value: 10 }, uFogFar: { value: 14 },
    uFogDesat: { value: C.fogBackDesat }, uFogWhite: { value: C.fogBackWhite },
    uRes: { value: new THREE.Vector2(1, 1) }, uCell: { value: 8 }, uFx: { value: 0 },
    uBgCol: { value: new THREE.Vector3(1, 1, 1) }, uFogCol: { value: new THREE.Vector3() }, uLineCol: { value: new THREE.Vector3() }, uDark: { value: 0 },
  };
  const loader = new THREE.TextureLoader();
  const hexToVec = (h) => new THREE.Vector3(parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255);
  const meshes = [];

  // 텍스처 캐시: 이미지 11장을 카드 20장에 반복 배치하므로 src당 텍스처 1개를 공유한다 (GPU 업로드·VRAM 중복 제거)
  // 로드 전에 요청한 카드는 waiters에 쌓아 두고 onLoad에서 한꺼번에 반영. 실패하면 카드는 색 박스(uHasMap=0)로 남는다
  const texCache = new Map();   // src → { tex, state: 'loading' | 'ready' | 'failed', waiters: [apply] }
  // 인트로 시작 게이트: 모든 카드 텍스처가 ready/failed가 되면 resolve (시작 코드가 짧은 타임아웃과 race)
  let texPending = 0, texDone;
  const texReady = new Promise((res) => { texDone = res; });
  const texSettle = () => { if (--texPending <= 0) texDone(); };
  function useTexture(src, apply) {
    let e = texCache.get(src);
    if (!e) {
      e = { tex: null, state: 'loading', waiters: [] };
      texCache.set(src, e);
      texPending++;
      e.tex = loader.load(src, (t) => {
        t.colorSpace = THREE.NoColorSpace;   // 설정은 텍스처당 한 번 — 공유하므로 카드마다 달라질 일 없음
        // 밉맵은 three 기본값이지만 명시 (휘어진·비스듬한 카드에서 축소 샘플 품질). anisotropy는 모바일 4 / 데스크톱 8 상한
        t.generateMipmaps = true;
        t.minFilter = THREE.LinearMipmapLinearFilter;
        t.anisotropy = maxAniso;
        perf.quietUntil = performance.now() + CONFIG.u.dprAdapt.texQuietMs;   // 첫 GPU 업로드 스파이크는 DPR 측정에서 제외
        e.state = 'ready';
        for (const fn of e.waiters) fn(t);
        e.waiters.length = 0;
        texSettle();
        dirty = true; kick();
      }, undefined, (err) => {
        e.state = 'failed';
        e.waiters.length = 0;
        texSettle();
        console.warn('[시안 A] 카드 이미지 로드 실패 — 색 박스로 둡니다.', src, err);
      });
    }
    if (e.state === 'ready') { apply(e.tex); dirty = true; kick(); }
    else if (e.state === 'loading') e.waiters.push(apply);
  }

  for (const c of cards) {
    const mat = new THREE.ShaderMaterial({
      vertexShader: CARD_VERT, fragmentShader: CARD_FRAG,
      defines: { SMEAR_N: coarse ? E.samplesMobile : E.samples },
      side: THREE.DoubleSide,
      // MSAA 있음: 불투명 + alphaToCoverage (정렬 불필요). 없음: transparent 블렌딩으로 SDF 알파 사용 — depthWrite는 유지
      alphaToCoverage: msaa, transparent: !msaa,
      uniforms: {
        ...shared,
        uBend: { value: C.bendRest }, uColor: { value: hexToVec(c.d.color) }, uMap: { value: dummy }, uHasMap: { value: 0 }, uTexAspect: { value: 1 },
        uAspect: { value: 1 }, uRadius: { value: C.cornerRatio }, uDim: { value: 0 }, uFade: { value: 1 },
        uBorder: { value: c.d.border ? 1 : 0 }, uSeed: { value: new THREE.Vector2(cards.indexOf(c) * 7.13, cards.indexOf(c) * 3.77) },
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.card = c;
    mesh.frustumCulled = false; // 셰이더가 정점을 옮기므로 컬링 박스 신뢰 불가
    // MSAA 폴백(transparent)일 때: 투명 큐에서 유리 U pre-pass(0)·유리/글로우(1)보다 먼저 그려야
    // 기존처럼 U 뒤 카드가 비치고, 카드 깊이로 앞 카드가 U를 가린다. 카드끼리는 three가 z로 뒤→앞 정렬
    if (!msaa) mesh.renderOrder = -1;
    group.add(mesh);
    meshes.push(mesh);
    mesh.rotation.order = 'YXZ';
    c.mesh = mesh; c.mat = mat; c.ww = 1; c.hw = 1; c.yw = 0;
    if (c.d.img) {
      useTexture(c.d.img, (t) => {
        mat.uniforms.uMap.value = t;
        mat.uniforms.uTexAspect.value = t.image.width / t.image.height;   // 카드별 유니폼은 공유 텍스처 로드 후 카드마다 반영
        mat.uniforms.uHasMap.value = 1;
      });
    }
  }
  if (texPending === 0) texDone();

  // 호버/선택 카드 뒤 컬러 글로우 (메시 1개 재사용)
  const glowMat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Vector3() }, uAspect: { value: 1 }, uRadius: { value: C.cornerRatio }, uOpacity: { value: 0 } },
  });
  const glow = new THREE.Mesh(geo, glowMat);
  glow.rotation.order = 'YXZ'; glow.visible = false; glow.renderOrder = 1; glow.frustumCulled = false;
  group.add(glow);

  // 뒤 반원 곡면 그리드 (옅은 라인, 드로우콜 1)
  // 반응하는 격자: 정점 RGBA의 알파 = (기본 알파 + 반응량) / material.opacity. material.opacity = 피크(상한), 정지 시 정점 알파 = 기본/피크 → 화면 알파는 기존과 같다.
  // 상태는 "노드"(세로선 위 점 / 링 위 점) 단위로 들고, 정점은 노드 인덱스로 값을 읽는다
  const GR = CONFIG.gridReact;
  let grid = null;
  const gr = { n: 0, ang: null, y: null, ring: null, s: null, t: null, wr: null, vtx: null, col: null, base: 0.07, opMax: 0.07, peak: 0.07, force: true, active: false,
    norm: null, draw: null, gE: -1, redraw: false, wave: -1 };   // norm = 중앙(U 뒤)에서 가장자리까지 0..1 (인트로 그리기 순서) · draw = 노드별 그리기 진행 0..1
  // 교차점 마커: node = 세로선 위 노드 인덱스(반응값 재사용), s = 마커 자체 평활값(attack/release가 다르다)
  const MK = GR.marker;
  const gm = { n: 0, pts: null, node: null, s: null, wr: null, norm: null, aS: null, aD: null, mat: null, dark: false, active: false, drawG: -1 };
  if (C.grid) {
    const pos = [], vtx = [], nAng = [], nY = [], nRing = [];
    const back = (a) => Math.cos(a) < 0.3;
    const NL = C.gridLines, NV = GR.segs, RS = 96;
    const mPos = [], mNode = [], mAng = [], kc = Math.round(NL / 2);   // kc = 정중앙 선(180°)
    for (let k = 0; k < NL; k++) {
      const a = (k / NL) * TAU;
      if (!back(a)) continue;
      const n0 = nAng.length;
      if (Math.abs(k - kc) % MK.every === 0) {
        for (const ry of C.gridRings) {
          mPos.push(Math.sin(a), ry, Math.cos(a)); mNode.push(n0 + Math.round(((ry + 1) / 2) * NV)); mAng.push(a);
        }
      }
      for (let i = 0; i <= NV; i++) { nAng.push(a); nY.push(-1 + (2 * i) / NV); nRing.push(0); }
      for (let i = 0; i < NV; i++) {
        const y0 = -1 + (2 * i) / NV, y1 = -1 + (2 * (i + 1)) / NV;
        pos.push(Math.sin(a), y0, Math.cos(a), Math.sin(a), y1, Math.cos(a)); vtx.push(n0 + i, n0 + i + 1);
      }
    }
    for (const y of C.gridRings) {
      const n0 = nAng.length;
      for (let k = 0; k <= RS; k++) { nAng.push((k / RS) * TAU); nY.push(y); nRing.push(1); }
      for (let k = 0; k < RS; k++) {
        const a0 = (k / RS) * TAU, a1 = ((k + 1) / RS) * TAU;
        if (back(a0) && back(a1)) { pos.push(Math.sin(a0), y, Math.cos(a0), Math.sin(a1), y, Math.cos(a1)); vtx.push(n0 + k, n0 + k + 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const col = new Float32Array(vtx.length * 4).fill(1);   // rgb = 1 (색은 material.color), a는 reactWrite가 채운다
    gr.col = new THREE.BufferAttribute(col, 4);
    g.setAttribute('color', gr.col);
    grid = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ transparent: true, depthWrite: false, vertexColors: true }));   // 색·알파는 setBg
    grid.frustumCulled = false;
    scene.add(grid);
    gr.n = nAng.length; gr.ang = Float32Array.from(nAng); gr.y = Float32Array.from(nY); gr.ring = Uint8Array.from(nRing);
    gr.s = new Float32Array(gr.n); gr.t = new Float32Array(gr.n); gr.wr = new Float32Array(gr.n); gr.vtx = Uint16Array.from(vtx);
    // 그리기 순서: 뒤 반원 중앙(180°)에서의 각거리 / 반원 반폭 (1 = 가장자리)
    const half = Math.PI - Math.acos(0.3), angNorm = (a) => { let d = a - Math.PI; d -= TAU * Math.round(d / TAU); return Math.min(1, Math.abs(d) / half); };
    gr.norm = Float32Array.from(nAng, angNorm); gr.draw = new Float32Array(gr.n);   // draw 0 = 아직 안 그려짐 (introGrid가 채운다)
    if (MK.on && mNode.length) {
      const m = mNode.length;
      gm.n = m; gm.node = Uint16Array.from(mNode); gm.s = new Float32Array(m); gm.wr = new Float32Array(m); gm.norm = Float32Array.from(mAng, angNorm);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(mPos, 3));
      gm.aS = new THREE.BufferAttribute(new Float32Array(m), 1); gm.aD = new THREE.BufferAttribute(new Float32Array(m), 1);
      g.setAttribute('aS', gm.aS); g.setAttribute('aD', gm.aD);
      gm.mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false,
        uniforms: { uSize: { value: MK.size }, uLine: { value: MK.line }, uCol: { value: new THREE.Vector3() }, uHot: { value: hexToVec(MK.hot) }, uA0: { value: 0.22 }, uA1: { value: 0.7 } },
        vertexShader: 'attribute float aS; attribute float aD; uniform float uSize; varying float vS; varying float vD; void main(){ vS = aS; vD = aD; gl_PointSize = uSize; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        // 십자 마스크: 점 스프라이트 안에서 가운데 가로·세로 띠(uLine 두께) — 화면 고정 크기라 원근으로 커지지 않는다
        fragmentShader: `uniform float uSize, uLine, uA0, uA1; uniform vec3 uCol, uHot; varying float vS; varying float vD;
          void main(){
            vec2 p = abs(gl_PointCoord - 0.5) * uSize;
            float th = uLine * 0.5, hf = uSize * 0.5;
            float m = (1.0 - smoothstep(th - 0.5, th + 0.5, min(p.x, p.y))) * (1.0 - smoothstep(hf - 0.75, hf, max(p.x, p.y)));
            float a = mix(uA0, uA1, vS) * vD * m;
            if (a < 0.002) discard;
            gl_FragColor = vec4(mix(uCol, uHot, vS), a);
          }`,
      });
      gm.pts = new THREE.Points(g, gm.mat);
      gm.pts.frustumCulled = false;
      scene.add(gm.pts);
    }
  }
  // 노드 상태 s(0..1) → 정점 알파. 값이 바뀐 노드가 있을 때만 호출
  function reactWrite(boost) {
    const A = gr.col.array, { base, opMax, s, vtx } = gr;
    const hi = Math.min(opMax, gr.peak * boost);
    const k = hi > base && opMax > 0 ? (hi - base) / opMax : 0, b0 = opMax > 0 ? base / opMax : 1;
    const dr = gr.draw;
    for (let i = 0; i < vtx.length; i++) A[i * 4 + 3] = (b0 + k * s[vtx[i]]) * dr[vtx[i]];
    gr.wr.set(s);
    gr.col.needsUpdate = true;
  }
  // 인트로 격자 그리기 (update가 매 프레임 호출, 진행값이 바뀔 때만 노드 draw를 다시 채운다)
  // 중앙에서 바깥으로 훑는 전선(front) — 세로선·링 같은 규칙이라 링은 좌우로 펼쳐지듯 그려진다. 마커는 markLag만큼 뒤따른다
  function introGrid(t) {
    if (!gr.draw) return;
    const I = CONFIG.intro, P = INTRO_P[introKind];
    const g = reduced ? 1 : clamp01((t - P.gridAt) / P.gridDur);
    const gE = 1 - (1 - g) * (1 - g);   // easeOutQuad — 안쪽이 먼저 또렷, 가장자리는 부드럽게 안착
    // melt: 격자가 그려지는 전선 위를 밝은 링 파동이 지나간다 (reactUpdate가 노드·마커 목표값에 섞는다). 끝나면 -1
    gr.wave = !reduced && introKind === 'melt' && g > 0 && g < 1 ? gE * (1 + I.gridSoft) : -1;
    if (gE === gr.gE) return;
    gr.gE = gE;
    const soft = I.gridSoft, front = gE * (1 + soft), mf = introKind === 'melt' ? front : gE * (1 + soft + I.markLag) - I.markLag;
    for (let n = 0; n < gr.n; n++) gr.draw[n] = clamp01((front - gr.norm[n]) / soft);
    gr.redraw = true;
    if (gm.n) {
      for (let j = 0; j < gm.n; j++) gm.aD.array[j] = clamp01((mf - gm.norm[j]) / soft);
      gm.aD.needsUpdate = true;
    }
    if (gfx.mesh) gfx.mesh.material.opacity = smoothstep(0, 0.6, gE);   // 'tilt': 노드 단위 그리기 없이 전체 페이드
  }
  // 마커: 노드 목표(gr.t)를 자체 attack/release로 따라간다. 값이 바뀔 때만 attribute 갱신
  function markerUpdate(dt, live) {
    if (!gm.n) return;
    const aA = approach(1 / MK.attack, dt), aR = approach(1 / fillFx.markRelease, dt);
    let changed = false;
    for (let j = 0; j < gm.n; j++) {
      const t = live ? clamp01(gr.t[gm.node[j]] * MK.gain) : 0;
      let nx = gm.s[j] + (t - gm.s[j]) * (t > gm.s[j] ? aA : aR);
      if (t === 0 && nx < 0.004) nx = 0;
      gm.s[j] = nx;
      if (Math.abs(nx - gm.wr[j]) > 0.004 || (nx === 0 && gm.wr[j] !== 0)) changed = true;
    }
    if (changed) { gm.wr.set(gm.s); gm.aS.array.set(gm.s); gm.aS.needsUpdate = true; }
  }
  const gCard = [];   // 카드별 이번 프레임 값 (각도·로컬 y·가중) — 재사용 배열
  for (let i = 0; i < cards.length; i++) gCard.push({ a: 0, y: 0, w: 0 });
  const SIG = deg(GR.sigmaDeg), INV_S2 = 1 / (SIG * SIG), CUT = 3 * SIG;
  function reactUpdate(dt) {
    if (!grid || !gr.s) return;
    const on = GR.on && grid.visible && !reduced && !document.documentElement.hasAttribute('data-lowfx');
    if (gr.redraw) { gr.force = true; gr.redraw = false; }   // 인트로 그리기 진행 → 정점 알파 다시 쓰기
    if (!on) {   // 꺼짐: 남은 반응을 한 번에 지우고 쉰다
      if (gr.active) { gr.s.fill(0); reactWrite(1); gr.active = false; }
      else if (gr.force) { reactWrite(1); }
      if (gm.n && gm.active) { gm.s.fill(0); gm.wr.fill(0); gm.aS.array.fill(0); gm.aS.needsUpdate = true; gm.active = false; }
      gr.force = false;
      return;
    }
    const vel = clamp01(Math.abs(flow.vel) / CONFIG.flow.velSat), boost = 1 + GR.speedBoost * vel;
    const sy = gridScale.y, vs2 = 1 / (GR.vSigma * GR.vSigma), rs2 = vs2 / 9;
    let nc = 0;
    for (const c of cards) {
      const g = gCard[nc];
      const w = clamp01((0.3 - c.gCa) / 0.7) * c.mat.uniforms.uFade.value * smoothstep(0.55, 1, c.ie);   // 뒤쪽(cos<0.3)일수록·펼침이 끝나 자리 잡은 뒤일수록
      if (w < 0.02) continue;
      g.a = c.gAng; g.y = c.mesh.position.y / sy; g.w = w * (0.75 + 0.25 * c.depth); nc++;
    }
    const aA = approach(1 / GR.attack, dt), aR = approach(3 / fillFx.gridRelease, dt), { s, ang, y, ring } = gr;
    let changed = gr.force, live = false;
    for (let n = 0; n < gr.n; n++) {
      let t = 0;
      for (let i = 0; i < nc; i++) {
        const g = gCard[i];
        let d = ang[n] - g.a; d -= TAU * Math.round(d / TAU);
        if (d > CUT || d < -CUT) continue;
        const dy = y[n] - g.y;
        const v = ring[n] ? GR.ringK * Math.exp(-dy * dy * rs2) : Math.exp(-dy * dy * vs2);
        const e = g.w * v * Math.exp(-d * d * INV_S2);
        if (e > t) t = e;
      }
      if (gr.wave >= 0) {   // melt 웨이브: 전선(중앙→가장자리) 근처 노드를 밝힌다
        const dw = (gr.norm[n] - gr.wave) / 0.16, b = CONFIG.intro.melt.waveK * Math.exp(-dw * dw);
        if (b > t) t = b;
      }
      gr.t[n] = t;
      const cur = s[n];
      let nx = cur + (t - cur) * (t > cur ? aA : aR);
      if (t === 0 && nx < 0.004) nx = 0;
      s[n] = nx;
      if (nx > 0) live = true;
      if (Math.abs(nx - gr.wr[n]) > 0.004 || (nx === 0 && gr.wr[n] !== 0)) changed = true;
    }
    if (changed) reactWrite(boost);
    markerUpdate(dt, true);
    gm.active = true;
    gr.force = false;
    gr.active = live;
  }

  // 격자·사선 (입체감 'tilt'): 메시 1개(LineSegments 1드로우콜), 정점 RGBA에 세로선 페이드를 굽는다. 색·알파는 기본 격자와 같다(THEMES[].depth.grid).
  // 배치: 기본 격자의 세로선 9개를 ±ext로 연장(회전으로 빈 모서리 채움) + 링 tilt.rings. 처음 켤 때 한 번 만들고,
  // 색은 테마·밝기·모드 전환 때만 다시 굽는다 (페이드는 로컬 y 기준이라 resize와 무관, 매 프레임 쓰는 값 없음)
  const GF = CONFIG.gridFx;
  const gridScale = new THREE.Vector3(1, 1, 1);   // resize가 채움 — 기존 grid와 같은 원통
  const gfx = { mesh: null, spec: null, dark: false, rotDeg: NaN };
  const fxBack = (a) => Math.cos(a) < 0.3;
  function buildGridFx() {
    const h = GF.tilt.ext, pos = [], isLine = [];   // isLine 1 = 세로선(페이드 대상) / 0 = 링(온전히)
    for (let k = 0; k < C.gridLines; k++) {   // 현행 배치: gridLines 등분 중 뒤 반원 = 9개
      const a = (k / C.gridLines) * TAU;
      if (!fxBack(a)) continue;
      const x = Math.sin(a), z = Math.cos(a);
      for (let i = 0; i < GF.segs; i++) {
        pos.push(x, -h + (2 * h * i) / GF.segs, z, x, -h + (2 * h * (i + 1)) / GF.segs, z); isLine.push(1, 1);
      }
    }
    for (const y of GF.tilt.rings) {
      for (let i = 0; i < GF.ringSegs; i++) {
        const a0 = (i / GF.ringSegs) * TAU, a1 = ((i + 1) / GF.ringSegs) * TAU;
        if (fxBack(a0) && fxBack(a1)) { pos.push(Math.sin(a0), y, Math.cos(a0), Math.sin(a1), y, Math.cos(a1)); isLine.push(0, 0); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 4), 4));
    g.userData.isLine = isLine;
    return g;
  }
  const fxCol = new THREE.Color();
  // 정점 색 굽기: 세로선 알파 = 로컬 |y| 페이드(가운데 1 → 바깥 링 너머 0, 격자와 함께 기운다), 링은 그대로
  function bakeGridFx() {
    const S = gfx.spec, m = gfx.mesh;
    if (!S || !m?.visible) return;
    const g = m.geometry, P = g.attributes.position.array, col = g.attributes.color, A = col.array, { isLine } = g.userData;
    const cap = (gfx.dark ? GF.capDark : GF.capLight) * GRID_K, [p0, p1] = GF.tilt.profile;
    const [r, gg, b, a] = S.grid;
    fxCol.setRGB(r / 255, gg / 255, b / 255, THREE.SRGBColorSpace);   // 정점 색은 선형 공간 — sRGB 값을 변환해서 넣는다
    for (let i = 0, n = P.length / 3; i < n; i++) {
      A[i * 4] = fxCol.r; A[i * 4 + 1] = fxCol.g; A[i * 4 + 2] = fxCol.b;
      const p = isLine[i] ? 1 - smoothstep(p0, p1, Math.abs(P[i * 3 + 1])) : 1;
      A[i * 4 + 3] = Math.min(cap, GRID_K * a * p);
    }
    col.needsUpdate = true;
  }
  // spec = { grid, tiltDeg } | null(끔). 켤 때마다 기울기를 tiltDeg로 다시 쓴다 (split이면 이후 frame이 분할선을 따라 갱신)
  function setGridFx(spec, dark) {
    gfx.spec = spec; gfx.dark = dark;
    if (!spec) { if (gfx.mesh) gfx.mesh.visible = false; return; }
    if (!gfx.mesh) {
      gfx.mesh = new THREE.LineSegments(buildGridFx(), new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
      gfx.mesh.frustumCulled = false;
      if (gr.gE >= 0) gfx.mesh.material.opacity = smoothstep(0, 0.6, gr.gE);   // 인트로 진행 중에 만들어져도 같은 페이드에 합류
      gfx.mesh.scale.copy(gridScale);
      scene.add(gfx.mesh);
    }
    gfx.mesh.visible = true;
    gfx.rotDeg = NaN;
    setGridTilt(spec.tiltDeg);
    bakeGridFx();
  }
  // 기울기(deg, 오른쪽이 올라감 — split 분할선과 같은 부호). 사선 모드가 켜져 있고 값이 바뀐 경우만 쓰고 true 반환
  function setGridTilt(d) {
    if (!gfx.mesh?.visible || d === gfx.rotDeg) return false;
    gfx.rotDeg = d;
    gfx.mesh.rotation.z = deg(d);
    return true;
  }

  const rc = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const pickList = meshes.concat(uMeshes);
  const tmp = new THREE.Vector3();
  const rect = { l: 0, t: 0, w: 0, h: 0 };
  let ppu = 100;
  const lw = { rx: 3, rz: 2, span: 6 };

  // resize 때만: px 레이아웃 → 월드 유닛
  function resize() {
    const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
    ppu = view.h / (2 * camera.position.z * tanHalf); // z=0 평면에서 1유닛 = ppu px
    lw.rx = lay.rx / ppu; lw.rz = lay.rz / ppu; lw.span = lay.span / ppu;
    group.rotation.x = 0;
    shared.uTanHalf.value = tanHalf;
    for (const c of cards) {
      c.ww = c.wpx / ppu; c.hw = c.hpx / ppu;
      const asp = c.wpx / c.hpx;
      c.mat.uniforms.uAspect.value = asp;
      c.mat.uniforms.uRadius.value = C.cornerRatio * Math.min(asp, 1);
    }
    shared.uFogNear.value = camera.position.z - lw.rz * 0.9;
    shared.uFogFar.value = camera.position.z + lw.rz * 0.9;
    const Rg = lw.rx * 1.5;
    gridScale.set(Rg, (camera.position.z + Rg) * tanHalf * 1.1, Rg);
    grid?.scale.copy(gridScale);
    gm.pts?.scale.copy(gridScale);
    if (gm.mat) { gm.mat.uniforms.uSize.value = MK.size * view.dpr; gm.mat.uniforms.uLine.value = MK.line * view.dpr; }   // 화면 고정 크기: css px → 기기 px
    gfx.mesh?.scale.copy(gridScale);
    shared.uRes.value.set(view.w * view.dpr, view.h * view.dpr);
    shared.uCell.value = Math.max(4, Math.round((coarse ? 7 : 8) * view.dpr));   // 정수 px — 모아레 방지
    applyEdgeStrength();
  }

  // 배경 테마 + 밝게/어둡게 + 입체감: 카드 셰이더 색 + 안개 + 그리드(입체감 'grid'일 때만) / 격자·사선(tilt일 때만, 색은 둘 다 THEMES[].depth.grid)
  // + 글로우 세기
  let glowK = 1;
  function setBg(T, dark) {
    shared.uBgCol.value.fromArray(T.base); shared.uFogCol.value.fromArray(T.fog); shared.uLineCol.value.fromArray(T.line);
    shared.uDark.value = dark ? 1 : 0;
    shared.uFogWhite.value = T.fogK ?? C.fogBackWhite;
    glowK = T.glowK;
    if (grid) {
      grid.visible = !!T.grid;
      if (T.grid) {
        const [r, g, b, a] = T.grid;
        grid.material.color.set(`rgb(${r}, ${g}, ${b})`);   // CSS 색 문자열 = sRGB로 해석 (기존 hex와 같은 경로)
        gr.base = Math.min(1, a * GRID_K);
        gr.peak = Math.min(1, (dark ? GR.peakDark : GR.peak) * GRID_K);
        gr.opMax = GR.on ? Math.min(1, Math.max(gr.base, gr.peak * (1 + GR.speedBoost))) : gr.base;   // opacity = 상한, 정점 알파가 비율로 맞춘다
        grid.material.opacity = gr.opMax;
        gr.force = true;
        if (gm.mat) {   // 마커: 정지 알파·피크 알파에도 ?gridk 배율 (1에서 잘림)
          const [mr, mg, mb] = dark ? MK.colorDark : MK.colorLight;
          gm.mat.uniforms.uCol.value.set(mr / 255, mg / 255, mb / 255);
          gm.mat.uniforms.uA0.value = Math.min(1, (dark ? MK.alphaDark : MK.alphaLight) * GRID_K);
          gm.mat.uniforms.uA1.value = Math.min(1, MK.peak * GRID_K);
        }
      }
    }
    setGridFx(T.gridFx ?? null, dark);
  }

  // 이탈 fx 런타임 전환 (none ↔ led)
  function setFx(mode) {
    FX = mode === 'none' ? 'none' : 'led';
    shared.uFx.value = FX_MODES.indexOf(FX);
    applyEdgeStrength();
  }
  setFx(look.fx);

  function applyEdgeStrength() {
    const none = FX === 'none';
    const k = none ? (reduced ? E.reducedScale : 1) : 0;   // led에선 휘어짐·스미어 끔 (픽셀 분해가 대신 연출)
    shared.uEdge.value.set(E.start, E.end, E.stretch * k, E.squeeze * k);
    shared.uSmear.value = E.smear * k;
    shared.uEdgeFade.value = none ? E.fade : 0;
  }

  // 카메라가 움직이는 인트로(dive)에서 안개 거리를 카메라 거리에 맞춘다 (카드 탈색이 거리로 계산되므로)
  function setFogDist(d) { shared.uFogNear.value = d - lw.rz * 0.9; shared.uFogFar.value = d + lw.rz * 0.9; }
  // 인트로 리플레이: 격자 그리기·웨이브를 처음부터 다시
  function resetIntro() { gr.gE = -1; gr.wave = -1; gr.force = true; }

  function update(dt, t) {
    const motion = !reduced;
    const bend = C.bendRest + (motion ? C.bendBoost * ring.boost : 0);
    let top = null, topH = 0.02;
    const hasActive = !!activeCard;
    const p = flow.progress;
    const yawMax = deg(C.yawDeg);
    const pullCard = hold.touch || (hold.focusVisible ? hold.focus : null);
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      c.pull += ((c === pullCard ? 1 : 0) - c.pull) * (reduced ? 1 : approach(8, dt));
      // 인트로 (모드별, 끝 상태는 모두 정상 배치): spiral = x(카드별 진행)로 U 중심에서 나선 펼침 / dive = 카메라만 이동(카드는 알파 페이드인) / melt = 웨이브 순서로 scale 팝
      const kind = motion ? introKind : 'none';
      const x = kind === 'spiral' ? clamp01((t - I.cardsAt - i * I.stagger) / I.cardDur) : 1;
      const e = 0.5 * (easeOutCubic(x) + x * x * (3 - 2 * x));   // easeOutCubic과 smoothstep의 평균 — 중심에서 머무는 구간 없이 부드럽게 퍼진다
      const ang = cardAngle(c, p) + c.pull * c.angDelta - (1 - x) * (1 - x) * I.spiralTurns * TAU, sa = Math.sin(ang), ca = Math.cos(ang);
      const ph = cardPhase(c, p);
      let ie = 1, fade = 1, pop = 1;   // ie = 격자 반응 허용(0..1) · fade = 카드 알파 · pop = melt scale
      if (kind === 'spiral') { ie = x; fade = easeOutCubic(clamp01(x * I.fadeSpeed)); }
      else if (kind === 'dive') {
        fade = easeOutCubic(clamp01((t - I.dive.cardsAt - i * I.dive.stagger) / I.dive.cardFade));
        ie = clamp01((t - (I.dive.dur - I.dive.settleReact)) / I.dive.settleReact);
      } else if (kind === 'melt') {   // 웨이브 반경: 가로 위치 + 높이를 섞은 중심 거리 → 중심에서 가까운 카드부터
        const M = I.melt, rw = clamp01(Math.hypot(sa * c.d.rk, (0.5 - ph) * 1.2) / 1.5);
        const px = clamp01((t - M.dur - rw * M.waveDur) / M.popDur);
        ie = px; fade = clamp01(px * 4);
        pop = px <= 0 ? 0 : 1 + (M.back + 1) * Math.pow(px - 1, 3) + M.back * (px - 1) * (px - 1);   // easeOutBack (약하게)
      }
      c.ie = ie;
      const depth = smoothstep(0, 1, (1 - ca) * 0.5);
      c.depth = depth; // 0=앞 .. 1=뒤 (호버 글로우 감쇠용)
      c.gAng = ang; c.gCa = ca;   // 격자 반응용
      c.hover += ((c === activeCard ? 1 : 0) - c.hover) * approach(14, dt);
      c.dim += ((hasActive && c !== activeCard ? 1 : 0) - c.dim) * approach(10, dt);
      const rr = c.d.rk * (I.radiusFrom + (1 - I.radiusFrom) * e);
      const sc = (I.scaleFrom + (1 - I.scaleFrom) * e) * (1 - (1 - C.backScale) * depth) * (1 + 0.03 * c.hover) * pop; // 호버 확대 6% → 3%
      // 세로: 카드마다 다른 높이 — 휠 아래로 → progress↑ → phase↓ → 위로 흐른다 (인트로 중엔 U 높이(0)에서 e만큼 벌어진다)
      c.mesh.position.set(sa * lw.rx * rr, (0.5 - cardPhase(c, p) - c.pull * c.phDelta) * lw.span * e, ca * lw.rz * rr * c.d.rzk);
      // 화면 투영 중심 (커서 효과가 읽는다 — 자석 오프셋을 더하기 전 값이라 되먹임 없음)
      tmp.copy(c.mesh.position).project(camera);
      c.sx = (tmp.x * 0.5 + 0.5) * view.w; c.sy = (0.5 - tmp.y * 0.5) * view.h;
      c.mesh.position.x += c.mx; c.mesh.position.y += c.my;                       // 자석 끌림 (효과가 꺼지면 0)
      c.mesh.rotation.set(c.d.tiltX + c.mtx, sa * yawMax * (1 - c.d.face) + c.mty, c.d.tiltZ); // order YXZ
      c.mesh.scale.set(c.ww * sc, c.hw * sc, c.ww * sc);
      const u = c.mat.uniforms;
      u.uDim.value = c.dim;
      u.uFade.value = fade;
      u.uBend.value = bend;
      if (c.hover > topH) { top = c; topH = c.hover; }
    }
    if (top) {
      const u = glowMat.uniforms;
      u.uColor.value.copy(top.mat.uniforms.uColor.value);
      u.uAspect.value = top.mat.uniforms.uAspect.value;
      u.uRadius.value = top.mat.uniforms.uRadius.value;
      // 뒤쪽 카드는 안개에 묻혀 있어 글로우만 튀어 보인다 → 깊이에 따라 크게 줄임 (맨 뒤 ≈ 10%)
      u.uOpacity.value = Math.min(1, topH * glowK) * (1 - 0.9 * smoothstep(0.15, 0.8, top.depth ?? 0));
      glow.position.copy(top.mesh.position);
      glow.rotation.copy(top.mesh.rotation);
      glow.translateZ(-0.05 * top.ww);
      const s = 1 + 0.03 * top.hover;
      glow.scale.set(top.ww * s * GLOW_SIZE, top.hw * s * GLOW_SIZE, 1);
      glow.visible = true;
    } else glow.visible = false;
    introGrid(t);
    if (gm.pts) gm.pts.visible = !!grid?.visible;
    reactUpdate(dt);
  }

  // 화면 좌표(스테이지 로컬 px) → 카드 (U가 더 앞이면 null)
  function pick(x, y) {
    ndc.set((x / view.w) * 2 - 1, 1 - (y / view.h) * 2);
    rc.setFromCamera(ndc, camera);
    const hit = rc.intersectObjects(pickList, false)[0];
    return hit ? hit.object.userData.card || null : null;
  }

  // 카드의 화면 투영 사각형 (포커스 링용) — 렌더 직후 호출
  function focusRect(c) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let k = 0; k < 4; k++) {
      tmp.set(k & 1 ? 0.5 : -0.5, k & 2 ? 0.5 : -0.5, 0).applyMatrix4(c.mesh.matrixWorld).project(camera);
      const px = (tmp.x * 0.5 + 0.5) * view.w, py = (0.5 - tmp.y * 0.5) * view.h;
      if (px < x0) x0 = px; if (px > x1) x1 = px;
      if (py < y0) y0 = py; if (py > y1) y1 = py;
    }
    rect.l = x0; rect.t = y0; rect.w = x1 - x0; rect.h = y1 - y0;
    return rect;
  }

  return { resize, update, pick, focusRect, applyEdgeStrength, setFx, setBg, setGridTilt, texReady, setFogDist, resetIntro };
}

/* ================= 크롬 U (three) ================= */
// '#rrggbb' → 선형 RGB Vector3. 셰이더 안 그라데이션 보간은 선형에서 해야 두 색 사이가 탁해지지 않는다 (sRGB 공식 그대로 — ColorManagement 설정과 무관)
function hexToLinear(THREE, hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return new THREE.Vector3(lin((n >> 16 & 255) / 255), lin((n >> 8 & 255) / 255), lin((n & 255) / 255));
}
// 브랜드 끝점 hex (배경별): CONFIG.u.brand.light/dark hex가 있으면 그대로, 없으면 원색을 muteTo 쪽으로 sRGB에서 mute만큼 섞는다
function brandEnds(dark) {
  const B = CONFIG.u.brand, o = (dark ? B.dark : B.light) || {}, k = dark ? B.muteDark : B.mute;
  const rgb = (h) => { const n = parseInt(h.replace('#', ''), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const mix = (h) => '#' + rgb(h).map((c, i) => Math.round(c + (rgb(B.muteTo)[i] - c) * (k ?? 0)).toString(16).padStart(2, '0')).join('');
  return { a: o.a || mix(B.a), b: o.b || mix(B.b) };
}
function createChromeU(THREE) {
  const coarse = mqCoarse.matches;
  const renderer = new THREE.WebGLRenderer({ canvas: uCanvas, antialias: true, alpha: true, /* 카드 모서리 alphaToCoverage에 MSAA 필요 — 모바일 포함 */ powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.ring.fov, 1, 0.1, 100);
  camera.position.set(0, 0, CONFIG.u.camZ);

  const U = {
    uTime: { value: 0 }, uLight: { value: new THREE.Vector3(-0.6, 0.7, 0.5) },
    uHit: { value: new THREE.Vector3() }, uHitK: { value: 0 },
    uStripPos: { value: new THREE.Vector3(0, 2, 4) }, uStripAxis: { value: new THREE.Vector3(1, 0, 0) },
    uStripK: { value: 0 }, uImpactAge: { value: 2 }, uFade: { value: 1 }, uFlash: { value: 0 },
    uBgCol: { value: new THREE.Vector3(1, 1, 1) }, uLift: { value: 0 },   // 배경색(등장 페이드) · 다크 배경 실루엣 보강
    uMelt: { value: 0 }, uMeltK: { value: new THREE.Vector2(CONFIG.intro.melt.freq, CONFIG.intro.melt.speed) },   // melt 인트로 정점 변위량(0 = 끔 — 평상시엔 셰이더 분기 1회) · (빈도, 속도)
    uBounce: { value: 0 }, uRim: { value: 0 },                           // 라이트 배경 하단 바운스광 · 흰 림 (CONFIG.u.pop)
    // 밤하늘 보정 (THEMES[].uNight — night만). uNight 0 = 보정 없음(다른 테마 픽셀 동일). 값 의미는 THEMES.night 주석
    uNight: { value: 0 }, uNSoft: { value: 0 }, uNStar: { value: 0 },
    uNTop: { value: new THREE.Vector3() }, uNHor: { value: new THREE.Vector3() }, uNGlowA: { value: new THREE.Vector3() }, uNGlowB: { value: new THREE.Vector3() },
    uNAmb: { value: new THREE.Vector3() }, uNMoon: { value: new THREE.Vector3() }, uNSpec: { value: new THREE.Vector3(1, 1, 1) }, uNGrade: { value: new THREE.Vector3(1, 1, 1) },
    uBrandA: { value: hexToLinear(THREE, brandEnds(false).a) }, uBrandB: { value: hexToLinear(THREE, brandEnds(false).b) }, // 브랜드 그라데이션 양 끝 (선형 RGB — G·H 톤만 사용, setBg가 배경별로 교체)
    uBrandDeepK: { value: CONFIG.u.brand.deepK.light }, uBrandShade: { value: CONFIG.u.brand.shade.light }, // G 딥톤 밝기 · H 그늘 밝기 (배경별)
    uBrandAxis: { value: new THREE.Vector3(0, 0, 0.25) }, uBrandDir: { value: new THREE.Vector2(Math.SQRT1_2, -Math.SQRT1_2) }, // (U 화면 중심 x·y, 1/그라데이션 폭) · 화면 방향 — updateBrandAxis가 매 프레임
  };
  // 크롬 톤다운 (designer 안 A/B) — 셰이더 상수. 톤 전환 = 프래그먼트 재생성 + needsUpdate (three가 프로그램을 캐시해 두 번째부턴 즉시)
  const base = { // 공통(A/B) 톤다운 값
    tone: '1.5', cmp: '0.80,0.83,0.88', cmpK: '0.65', ground: '0.72,0.75,0.80', groundAdd: '0.12', noise: '0.008', spark: '0.12', energy: '0.35',
    skyLo: '0.72,0.76,0.83', skyHi: '0.97,0.98,1.0', tint: '0.93,0.96,1.0', holo: '0',
    hor: '-0.35,0.3', band: '0.12', bandLo: '0.5', hlA: '3.0', hlB: '0.25', hlC: '0.6', specK: '0.45', specP: '60.0', rimP: '3.0', rimK: '0.35', gamma: '1.0',
    holoK: '0.10', holoF: '5.0', holoRim: '1.0', // 홀로 틴트 세기 · 줄무늬 빈도 · 림 집중도(1=가장자리만, 0=전체)
    grain: '55.0,55.0,55.0',                     // 표면 결 노이즈 축별 빈도 — 한 축만 크게 하면 헤어라인(브러시드)
    // 유리(반투명): glass '1'이면 알파 블렌딩 — 가운데는 비치고(gA) 가장자리는 프레넬로 불투명(gP), 밝은 반사(gHi 이상)는 불투명 유지, gMilk = 젖빛(흰색 섞기)
    glass: '0', gA: '1.0', gP: '3.0', gHi: '0.75', gMilk: '0.0',
    lift: 0.25,                                  // 다크 배경 실루엣 보강 배율 (셰이더 밖 — liftOf)
    brand: '0',                                  // 브랜드 그라데이션: 0 끔 · 1 크롬(반사색이 그라데이션) · 2 캔디(베이스가 그라데이션 + 클리어코트)
    bFloor: '0.0', bGain: '1.0', candy: '1.0', coat: '0.4', // G 어두운 반사 바닥(bc²) · G 반사 밝기 배율 · H 베이스 세기 · H 정면 클리어코트 반사 비율(가장자리는 프레넬로 1)
  };
  const C_DARK = { ...base, tone: '2.1', cmpK: '1.0', ground: '0.02,0.02,0.03', groundAdd: '0.06', skyHi: '0.80,0.82,0.86', skyLo: '0.22,0.24,0.28', tint: '0.94,0.97,1.0',
    noise: '0.008', spark: '0.12', energy: '0.45', hor: '-0.06,0.1', band: '0.9', bandLo: '0.80', hlA: '10.0', hlB: '0.5', hlC: '1.4', specK: '1.2', specP: '90.0', rimP: '4.5', rimK: '0.6', gamma: '1.18', lift: 1 };
  // 밝은 크롬 기준 (designer) — 기존 A/B는 cmp 압축 + 밝은 바닥으로 어두운 앵커가 없어 흰 배경에 묻히고 탁했다.
  // 하늘은 밝게, 바닥·띠는 중간 회색까지 내려 형태를 읽히게 하고, 흰 림은 거의 없앤다.
  const S_LIGHT = { ...base, tone: '1.7', cmp: '0.16,0.17,0.20', cmpK: '0.92', ground: '0.20,0.21,0.25', groundAdd: '0.10',
    skyHi: '0.92,0.94,0.98', skyLo: '0.50,0.54,0.62', tint: '0.97,0.98,1.0', hor: '-0.10,0.12', band: '0.62', bandLo: '0.70',
    noise: '0.006', spark: '0.10', energy: '0.40', hlA: '6.0', hlB: '0.3', hlC: '1.0', specK: '0.8', specP: '80.0',
    rimP: '4.0', rimK: '0.12', gamma: '1.12', lift: 0.35 };
  // 펄 기준 — 따뜻한 화이트 + 림에만 약한 간섭색 (전면 무지개 X)
  const P_PEARL = { ...S_LIGHT, tint: '1.0,0.98,0.97', skyHi: '0.97,0.95,0.95', skyLo: '0.62,0.60,0.68',
    ground: '0.30,0.28,0.33', groundAdd: '0.12', cmp: '0.22,0.20,0.25', cmpK: '0.86', band: '0.50', hlA: '4.5', hlB: '0.5', hlC: '0.9',
    specK: '0.7', specP: '55.0', rimK: '0.2', rimP: '3.0', gamma: '1.06', spark: '0.2',
    holo: '1', holoK: '0.08', holoF: '2.4', holoRim: '0.9', lift: 0.35 };
  const CHROMES = {
    // 라이트 가족: J 소프트 · A 라이트(기준) · L 쿨실버 · K 하이콘
    J: { ...S_LIGHT, cmpK: '0.80', band: '0.45', ground: '0.28,0.29,0.33', hlA: '4.0', hlC: '0.8', specK: '0.6', gamma: '1.05', lift: 0.25 },
    L: { ...S_LIGHT, tint: '0.90,0.95,1.0', skyHi: '0.88,0.93,1.0', skyLo: '0.44,0.52,0.66', ground: '0.17,0.20,0.28' },
    K: { ...S_LIGHT, tone: '1.8', ground: '0.14,0.15,0.19', band: '0.72', hlA: '9.0', hlC: '1.4', specK: '1.1', specP: '110.0', rimK: '0.16', gamma: '1.20', lift: 0.45 },
    // 펄 가족: M 은펄 · B 펄(기준)
    M: { ...P_PEARL, holoK: '0.04', band: '0.42', cmpK: '0.80', hlA: '3.5', lift: 0.25 },
    B: P_PEARL,
    // C: 다크 글로시 크롬 (최초 셰이더 값 기반 — 몸통은 거의 검정, 위쪽 흰 스튜디오 반사선, 강한 대비). 노이즈 입자는 적게, 접촉광은 둥글고 부드럽게
    C: C_DARK,
    // D~H: C(다크 글로시) 기준 미세 변주 (designer 제안) — 스펙트럼: D·E 완화 / C 기준 / F·G 색온도 / H 강화
    // D 순한: 검정이 살짝 뜨고 반사선이 약간 눌림 (가장 약한 완화)
    D: { ...C_DARK, cmp: '0.30,0.32,0.36', cmpK: '0.88', band: '0.80', hlA: '8.0', hlC: '1.2', specK: '1.05', gamma: '1.14', lift: 0.85 },
    // E 새틴: 번짐 넓고 반사선 흐린 반광 크롬 + 거의 안 보이는 헤어라인 결 (흰 배경에서 우윳빛이면 cmpK 0.82로)
    E: { ...C_DARK, cmp: '0.34,0.36,0.40', cmpK: '0.76', band: '0.68', bandLo: '0.75', ground: '0.04,0.04,0.05', hlA: '5.5', hlB: '0.7', hlC: '0.9', specK: '0.85', specP: '60.0', rimK: '0.5', gamma: '1.10', noise: '0.016', grain: '10.0,120.0,10.0', spark: '0.06', lift: 0.7 },
    // F 뉴트럴: 청색기를 뺀 순회색, 대비는 C와 동일
    F: { ...C_DARK, tint: '1.0,1.0,1.0', skyHi: '0.82,0.82,0.83', skyLo: '0.25,0.25,0.26', ground: '0.025,0.025,0.025' },
    // 유리 가족 (반투명 — 뒤 카드가 U를 통해 비친다). 다크 크롬 반사를 바탕으로 가운데만 투명하게
    // Q 클리어: 거의 투명, 가장자리 윤곽과 반사선만
    Q: { ...C_DARK, glass: '1', gA: '0.10', gP: '2.2', gHi: '0.70', tint: '0.92,0.96,1.0', lift: 0.6 },
    // T 아이스: 살짝 푸른 맑은 유리
    T: { ...C_DARK, glass: '1', gA: '0.18', gP: '2.0', gHi: '0.70', tint: '0.78,0.90,1.0', skyHi: '0.80,0.88,0.98', lift: 0.6 },
    // R 스모크: 어둡게 틴트된 유리 — 크롬과 유리 사이
    R: { ...C_DARK, glass: '1', gA: '0.38', gP: '2.6', gHi: '0.75', tint: '0.85,0.88,0.95', lift: 0.8 },
    // S 프로스트: 젖빛(불투명에 가까운 반투명), 부드러운 반사
    S: { ...C_DARK, glass: '1', gA: '0.50', gP: '1.6', gHi: '0.80', gMilk: '0.55', noise: '0.03', specP: '40.0', hlA: '4.0', lift: 0.4 },
    // 브랜드 가족 (CONFIG.u.brand a→b, 화면 사선 — CONFIG.u.brand.angle). C 반사 구조 그대로 + 색만 브랜드
    // G 브랜드 크롬: 반사색이 그라데이션 — 밝은 반사는 흰색으로 남기고(크롬으로 읽힘), 어두운 반사는 색의 제곱(호박·딥코랄)으로 내려 회색으로 안 탁해지게
    G: { ...C_DARK, brand: '1', ground: '0.05,0.05,0.05', groundAdd: '0.10', bFloor: '0.07', bGain: '1.15', lift: 0.5 },
    // H 브랜드 캔디: 베이스 자체가 그라데이션(빛 받는 쪽 원색 → 그늘 딥톤) + 위에 클리어코트 반사(밝은 반사선·프레넬만)
    H: { ...C_DARK, brand: '2', tone: '1.5', gamma: '1.0', specK: '1.4', specP: '120.0', rimK: '0.25', hlB: '0.2', candy: '0.96', coat: '0.55', lift: 0.4 },
  };
  // CONFIG.u.pop 숫자 → GLSL float 리터럴 (5 → '5.0': 정수 리터럴이면 pow(float, int) 컴파일 에러)
  const glf = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));
  const POP = Object.fromEntries(Object.entries(CONFIG.u.pop).map(([k, v]) => [k, Array.isArray(v) ? v.map(glf).join(',') : glf(v)]));
  const mat = new THREE.ShaderMaterial({
    transparent: (CHROMES[look.chrome] || CHROMES.C).glass === '1', // 크롬은 알파 1(블렌딩 없음), 유리만 반투명 — setChrome에서 갱신
    defines: coarse ? { MOBILE: '' } : {},
    uniforms: U,
    vertexShader: `
      varying vec3 vWN; varying vec3 vWP; varying vec3 vLP;
      varying vec2 vSP;   // 화면 좌표(NDC, x는 종횡비 보정 — y 단위로 통일) — 브랜드 그라데이션 축
      uniform float uMelt; uniform float uTime; uniform vec2 uMeltK;   // uMeltK = (진동 빈도, 속도)
      void main(){
        vec3 pos = position, nrm = normal;
        if (uMelt > 0.0) {
          // 크롬 맺힘: 노이즈 기반 법선 방향 변위 (sin 3개 곱 — 물방울처럼 출렁) + 같은 장의 기울기로 법선도 흔들어 반사가 일렁이게
          vec3 a = position * uMeltK.x + vec3(uTime * uMeltK.y, -uTime * uMeltK.y * 0.8, uTime * uMeltK.y * 0.6);
          vec3 s = sin(a), c = cos(a);
          float f = s.x * s.y * s.z + 0.5 * sin(a.x * 1.7 + a.y * 2.3 - a.z) ;
          vec3 g = uMeltK.x * vec3(c.x * s.y * s.z + 0.85 * cos(a.x * 1.7 + a.y * 2.3 - a.z), s.x * c.y * s.z + 1.15 * cos(a.x * 1.7 + a.y * 2.3 - a.z), s.x * s.y * c.z - 0.5 * cos(a.x * 1.7 + a.y * 2.3 - a.z));
          pos += normal * f * uMelt;
          nrm = normalize(normal - (g - normal * dot(g, normal)) * uMelt * 1.2);
        }
        vWN = normalize(mat3(modelMatrix) * nrm);
        vec4 wp = modelMatrix * vec4(pos,1.0);
        vWP = wp.xyz; vLP = position;
        gl_Position = projectionMatrix * viewMatrix * wp;
        vSP = gl_Position.xy / gl_Position.w * vec2(projectionMatrix[1][1] / projectionMatrix[0][0], 1.0);   // P11/P00 = 종횡비
      }`,
    fragmentShader: chromeFrag(CHROMES[look.chrome] || CHROMES.C),
  });
  function chromeFrag(K) {
    // 브랜드 톤만 바운스광·다크 림을 브랜드색으로 (쿨 블루가 따뜻한 그라데이션 위에서 뜨지 않게). 그 외 톤은 기존 문자열 그대로
    const brand = K.brand !== '0';
    const liftCol = brand ? 'mix(bc, vec3(1.0), 0.45)' : 'vec3(0.80, 0.86, 1.0)';
    const bounceCol = brand ? 'bdeep' : `vec3(${POP.bounceCol})`;   // 브랜드: 바닥광도 채도 뺀 브랜드색으로 — 흰 바운스는 우윳빛, bc²는 짜친 주황으로 뜬다
    return `
      uniform vec3 uBrandA; uniform vec3 uBrandB; uniform float uBrandDeepK; uniform float uBrandShade; uniform vec3 uBrandAxis; uniform vec2 uBrandDir; varying vec2 vSP;
      uniform float uTime; uniform vec3 uLight; uniform vec3 uHit; uniform float uHitK; uniform vec3 uStripPos; uniform vec3 uStripAxis; uniform float uStripK; uniform float uImpactAge; uniform float uFade; uniform vec3 uBgCol; uniform float uLift; uniform float uFlash; uniform float uBounce; uniform float uRim;
      uniform float uNight; uniform float uNSoft; uniform float uNStar; uniform vec3 uNTop; uniform vec3 uNHor; uniform vec3 uNGlowA; uniform vec3 uNGlowB; uniform vec3 uNAmb; uniform vec3 uNMoon; uniform vec3 uNSpec; uniform vec3 uNGrade;
      varying vec3 vWN; varying vec3 vWP; varying vec3 vLP;
      float hash(vec3 p){ p = fract(p*0.3183099 + 0.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float vnoise(vec3 x){
        vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x), f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x), f.y), f.z);
      }
      float fbm(vec3 p){ return vnoise(p)*0.55 + vnoise(p*2.1)*0.3 + vnoise(p*4.3)*0.15; }
      vec3 env(vec3 r){
        float up = r.y;
        vec3 sky = mix(vec3(${K.skyHi}), vec3(${K.skyLo}), smoothstep(0.0,0.85,up)); // 흰 배경용 밝은 스튜디오 톤
        float cl = smoothstep(0.48,0.78, fbm(r*2.6 + vec3(uTime*0.02,0.0,0.0)));
        sky = mix(sky, vec3(1.0), cl*smoothstep(-0.05,0.35,up));
        // 흰 배경용: 바닥 반사를 올려 U 하단이 구멍처럼 꺼지지 않게
        vec3 ground = vec3(${K.ground}) + vec3(${K.groundAdd})*smoothstep(-0.25,0.0,up);
        vec3 c = mix(ground, sky, smoothstep(${K.hor},up));
        c *= 1.0 - ${K.band}*smoothstep(${K.bandLo},${(parseFloat(K.bandLo) < 0.7 ? '1.0' : '0.98')}, sin(atan(r.x,r.z)*2.0 + 0.6)); // 크롬 띠는 남기되 흰 배경에서 검게 뭉치지 않게
        c += vec3(1.0) * smoothstep(0.97,1.0, sin(atan(r.x,r.z)*5.0 + 2.0)) * 0.8 * smoothstep(-0.1,0.2,up);
        float d = dot(r, normalize(uLight));
        c += vec3(1.0) * (pow(max(d,0.0), 220.0)*${K.hlA} + pow(max(d,0.0), 18.0)*${K.hlB});
        c += vec3(1.0) * smoothstep(0.93,0.99, dot(r, normalize(vec3(0.7,0.4,0.6)))) * ${K.hlC};
        return c;
      }
      // 밤하늘 환경: 스튜디오 반사의 '밝기 구조'(띠·구름·하이라이트)만 남기고 색·노출을 하늘 팔레트로 다시 칠한다
      //   위 = 딥 네이비(uNTop) · 지평선 근처 = 탁한 라벤더(uNHor) + 코랄↔라벤더 잔광 띠(uNGlowA/B, 방위각 따라 섞임) · 1을 넘는 하이라이트 = 달빛(uNMoon, log 압축)
      //   uNAmb = 밤공기 바닥(검정 대신 네이비) · 별빛 반사 점 = 방향 격자 해시 (위쪽 반구만)
      vec3 nightEnv(vec3 r, vec3 e){
        float L = dot(e, vec3(0.2126, 0.7152, 0.0722));
        float up = r.y;
        vec3 c = mix(uNHor, uNTop, smoothstep(-0.05, 0.6, up)) * min(L, 1.0) + uNMoon * log(1.0 + max(L - 1.0, 0.0));
        c += mix(uNGlowA, uNGlowB, 0.5 + 0.5 * sin(atan(r.x, r.z) + 1.2)) * exp(-pow((up + 0.08) / 0.16, 2.0));
        c += uNAmb;
        vec3 q = r * 15.0, f = fract(q) - 0.5;
        c += uNMoon * uNStar * step(0.975, hash(floor(q) + 3.1)) * smoothstep(0.2, 0.0, length(f)) * smoothstep(0.05, 0.35, up);
        return c;
      }
      void main(){
        vec3 n = normalize(vWN);
        vec3 gp = vLP * vec3(${K.grain});
#ifdef MOBILE
        float gn = vnoise(gp)-0.5; // 모바일: 노이즈 1회로 표면 결 근사
        n = normalize(n + ${K.noise}*vec3(gn, -gn*0.7, gn*0.4));
#else
        n = normalize(n + ${K.noise}*vec3(vnoise(gp)-0.5, vnoise(gp+7.3)-0.5, vnoise(gp+13.1)-0.5));
#endif
        vec3 v = normalize(cameraPosition - vWP);
        vec3 r = reflect(-v, n);
        if (uNight > 0.0) r = normalize(mix(r, n, uNSoft * uNight));   // 밤공기 금속: 반사를 법선 쪽으로 눕혀 상을 넓고 무르게 (거칠기 근사)
        float ang = clamp(dot(n,v), 0.0, 1.0);
        float ea = uTime*0.18;
        vec3 rr = vec3(cos(ea)*r.x - sin(ea)*r.z, r.y, sin(ea)*r.x + cos(ea)*r.z);
        vec3 e = env(rr);
        if (uNight > 0.0) e = mix(e, nightEnv(rr, e), uNight);
        vec3 lc = mix(vec3(1.0), uNSpec, uNight);   // 광원성 항(스파클·스펙큘러·림·접촉광) 색 — uNight 0이면 정확히 1
#if ${K.holo}
        e += ${K.holoK}*vec3(0.5+0.5*sin(rr.y*${K.holoF}), 0.5+0.5*sin(rr.y*${K.holoF}+2.1), 0.5+0.5*sin(rr.y*${K.holoF}+4.2))*mix(1.0, 1.0-ang, ${K.holoRim}); // 홀로 틴트 (B·G·I)
#endif
        vec3 metal = e * vec3(${K.tint}); // 살짝 쿨 틴트
#if ${K.brand}
        // 브랜드색: 선형에서 보간 → 표시 공간(이 셰이더는 출력 인코딩 없이 화면값을 직접 쓴다)으로 근사 변환
        // 축: 화면 대각선(uBrandDir, 기본 왼위→오른아래) — U가 자전해도 로고 그라데이션처럼 화면 기준으로 고정. U 화면 중심 = 0.5
        float bt = clamp(0.5 + dot(vSP - uBrandAxis.xy, uBrandDir) * uBrandAxis.z, 0.0, 1.0);
        vec3 bc = pow(mix(uBrandA, uBrandB, smoothstep(0.0, 1.0, bt)), vec3(1.0/2.2));
        float el = dot(e, vec3(0.3333));
        // 딥톤 재료: 브랜드색에서 채도를 deepDesat만큼 뺀 색 (bc² 딥톤은 갈색·마룬으로 탁해졌다 — designer)
        float bl = dot(bc, vec3(0.3333));
        vec3 bdeep = mix(bc, vec3(bl), ${glf(CONFIG.u.brand.deepDesat)});
#endif
#if ${K.brand} == 1
        // 크롬(펄 샴페인) = 그라데이션 맵: 반사 '밝기'(el)만 톤매핑해 0~1로 → 딥톤(bdeep·uBrandDeepK, 로즈 브론즈) → 브랜드색 → 웜화이트(밝은 반사·스튜디오 띠)로 칠한다.
        // 환경의 쿨 틴트를 곱하면 코랄이 보라로, 채널별 톤매핑을 거치면 골드가 레몬으로 틀어져서 — 색은 화면값으로 정하고 아래 톤매핑·감마의 역함수를 미리 건다
        float lt = 1.0 - exp(-(el * ${K.bGain} + ${K.bFloor}) * ${K.tone});
        vec3 gm = mix(mix(bdeep * uBrandDeepK, bc, smoothstep(0.0, 0.62, lt)), vec3(1.0, 0.97, 0.94), smoothstep(0.78, 1.0, lt));
        metal = -log(1.0 - min(pow(gm, vec3(1.0/${K.gamma})), vec3(0.96))) / ${K.tone};
#elif ${K.brand} == 2
        // 새틴 파스텔: 베이스(램버트 랩) = 그늘 bdeep·uBrandShade → 빛 받는 면 bc. 아래 톤매핑(1-exp(-x·tone))의 역함수를 미리 걸어
        // 베이스가 화면에 정확히 브랜드색으로 떨어지게 한다(톤매핑이 채도를 빼서 레몬·파스텔로 뜨는 것 방지). 위에 클리어코트 = 밝은 반사만 × 프레넬
        float lam = clamp(dot(n, normalize(uLight)) * 0.5 + 0.5, 0.0, 1.0);
        float fr = 0.04 + 0.96 * pow(1.0 - ang, 4.0);
        vec3 base = min(mix(bdeep * uBrandShade, bc, lam) * ${K.candy}, vec3(0.96));
        metal = -log(1.0 - base) / ${K.tone} + max(e - vec3(0.45), 0.0) * mix(${K.coat}, 1.0, fr);
#endif
#ifndef MOBILE
        metal += vec3(pow(vnoise(vLP*150.0 + r*4.0), 14.0)) * ${K.spark} * (0.3 + e.r) * lc; // 회절 스파클
#endif
        vec3 L = normalize(uLight);
        metal += vec3(pow(max(dot(reflect(-L,n),v),0.0), ${K.specP})) * ${K.specK} * lc;
        metal += vec3(0.95) * pow(1.0-ang, ${K.rimP}) * ${K.rimK} * lc;
        // 다크 배경: 어두운 몸통이 배경에 묻히지 않게 쿨 림 + 하늘 반사를 살짝 올린다 (uLift 0=밝게)
        metal += uLift * (${liftCol} * pow(1.0-ang, 2.4) * 0.9 + e * 0.12);
        // 밝은 배경: 바닥 바운스광(아래를 비추는 반사일수록, 가장자리 쪽 조금 더) + 얇은 흰 프레넬 림 — 다크 배경은 uBounce·uRim 0
        metal += uBounce * ${bounceCol} * ${POP.bounceK} * (1.0 - smoothstep(${POP.bounceTo}, ${POP.bounceFrom}, r.y)) * mix(0.55, 1.0, 1.0-ang); // smoothstep은 edge0<edge1만 정의 → 1-뒤집기
        metal += uRim * vec3(1.0) * pow(1.0-ang, ${POP.rimP}) * ${POP.rimK};
        metal = 1.0 - exp(-metal*${K.tone});
        metal = mix(vec3(${K.cmp}), metal, ${K.cmpK}); // 대비 압축 — A/B만 (C는 1.0 = 압축 없음)
        metal = pow(max(metal, vec3(0.0)), vec3(${K.gamma}));
        if (uNight > 0.0) metal *= mix(vec3(1.0), uNGrade, uNight);   // 밤 컬러 그레이드(브랜드 톤까지 하늘 쪽으로 살짝)
        // 접촉광: 커서를 이동 점광원(uStripPos)으로 보고 법선 기반 스페큘러를 '가산' — 기존 크롬 반사를 지우지 않고,
        // 튜브 곡률 때문에 하이라이트가 원이 아니라 표면을 따라 늘어난 타원이 된다 (designer 안 A)
        vec3 delta = vWP-uHit;
        float d2 = dot(delta,delta);
        float energy = uHitK*uStripK*${K.energy};
        vec3 Lc = normalize(uStripPos - vWP);
        float sp = max(dot(reflect(-Lc, n), v), 0.0);
        float core = pow(sp, 140.0);
        float body = pow(sp, 22.0);
        float near = exp(-d2 / 1.2);
        float age = 1.0 - exp(-uImpactAge / 0.15);       // 접촉 순간 살짝 피어오름
        float glint = (core * 2.2 + body * 0.5) * near * energy * (0.4 + 0.6 * age);
        metal += vec3(0.97, 0.99, 1.0) * lc * (1.0 - exp(-glint * 1.6));
        // 인트로 끝 펄스(uFlash 0→피크→0, 1회): 광원 쪽 스페큘러 + 림을 은은하게 얹는다
        metal += vec3(0.97, 0.99, 1.0) * lc * uFlash * (1.4 * pow(max(dot(reflect(-L,n),v),0.0), 36.0) + 0.3 * pow(1.0-ang, 3.0));
#if ${K.glass}
        // 유리: 가운데는 비치고 가장자리(프레넬)·밝은 반사·접촉광은 불투명 — 불투명 카드가 먼저 그려지므로 U 너머 카드가 보인다
        float lum = dot(metal, vec3(0.299, 0.587, 0.114));
        float ga = ${K.gA} + (1.0 - ${K.gA}) * pow(1.0 - ang, ${K.gP});
        ga = max(ga, smoothstep(${K.gHi}, 1.0, lum));
        gl_FragColor = vec4(mix(metal, vec3(1.0), ${K.gMilk}), clamp(ga, 0.0, 1.0) * uFade); // 등장 페이드는 알파로
#else
        gl_FragColor = vec4(mix(uBgCol, metal, uFade),1.0); // 등장 페이드는 배경색으로 섞는다 (캔버스 opacity는 카드와 공유라 못 씀)
#endif
      }`; }
  // 다크 실루엣 보강은 다크 글로시(C)에만 온전히 — 이미 밝은 A/B에 다 얹으면 우윳빛으로 뜬다
  const liftOf = (key) => CHROMES[key]?.lift ?? 0.25;
  let bgLift = 0;
  function setBg(T, dark) {
    U.uBgCol.value.fromArray(T.base);
    const N = T.uNight;   // 밤하늘 보정 (없으면 0 = 현행 그대로)
    bgLift = T.uLift * (N?.lift ?? 1); U.uLift.value = bgLift * liftOf(look.chrome);
    U.uBounce.value = T.uBounce ?? 0; U.uRim.value = T.uRim ?? 0;
    U.uNight.value = N ? (N.k ?? 1) : 0;
    if (N) {
      U.uNSoft.value = N.soft; U.uNStar.value = N.star;
      for (const [u, v] of [['uNTop', N.top], ['uNHor', N.hor], ['uNGlowA', N.glowA], ['uNGlowB', N.glowB], ['uNAmb', N.amb], ['uNMoon', N.moon], ['uNSpec', N.spec], ['uNGrade', N.grade]]) U[u].value.fromArray(v);
    }
    const B = CONFIG.u.brand, ends = brandEnds(dark), bk = dark ? 'dark' : 'light';
    U.uBrandA.value.copy(hexToLinear(THREE, ends.a)); U.uBrandB.value.copy(hexToLinear(THREE, ends.b));
    U.uBrandDeepK.value = B.deepK[bk]; U.uBrandShade.value = B.shade[bk];
    cardsApi.setBg(T, dark);
  }
  function setChrome(key) {
    const K = CHROMES[key];
    if (!K) return;
    U.uLift.value = bgLift * liftOf(key);
    mat.fragmentShader = chromeFrag(K);
    mat.transparent = K.glass === '1';
    setGlassPrepass?.(mat.transparent);
    mat.needsUpdate = true;
  }

  // U자 경로 (원본 그대로)
  const R = 0.8, TUBE = 0.55, pts = [];
  for (let y = 1.0; y >= 0; y -= 0.2) pts.push(new THREE.Vector3(-R, y, 0));
  for (let a = Math.PI; a <= Math.PI * 2; a += Math.PI / 24) pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0));
  for (let y = 0.2; y <= 0.45; y += 0.2) pts.push(new THREE.Vector3(R, y, 0));
  const curve = new THREE.CatmullRomCurve3(pts);

  const shape = new THREE.Group();
  shape.add(new THREE.Mesh(new THREE.TubeGeometry(curve, coarse ? 120 : 160, TUBE, coarse ? 40 : 64, false), mat));
  const capGeo = new THREE.SphereGeometry(TUBE, coarse ? 40 : 64, coarse ? 30 : 48);
  [pts[0], pts[pts.length - 1]].forEach((p) => { const m = new THREE.Mesh(capGeo, mat); m.position.copy(p); shape.add(m); });
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.42, coarse ? 40 : 64, coarse ? 30 : 48), mat);
  dot.position.set(0.8, 1.55, 0);
  shape.add(dot);
  shape.position.y = -0.3;
  const hitMeshes = shape.children.slice();
  // 브랜드 그라데이션 기준 = U(점 포함)의 shape 로컬 바운딩 구. 구는 회전 불변이라 자전해도 그라데이션 폭이 출렁이지 않는다
  const brandBox = new THREE.Box3();
  for (const m of hitMeshes) { m.geometry.computeBoundingBox(); brandBox.union(m.geometry.boundingBox.clone().translate(m.position)); }
  const brandSphere = brandBox.getBoundingSphere(new THREE.Sphere());
  const brandC = new THREE.Vector3();
  // 매 프레임(렌더 직전): 바운딩 구를 화면에 투영해 중심·반경을 uniform으로 — 리사이즈·dive 카메라·스케일 인트로를 그대로 따라간다
  function updateBrandAxis() {
    const B = CONFIG.u.brand, a = deg(B.angle ?? 45);
    brandC.copy(brandSphere.center).applyMatrix4(shape.matrixWorld);
    const r = brandSphere.radius * shape.matrixWorld.getMaxScaleOnAxis();
    const depth = Math.max(0.01, -tmp.copy(brandC).applyMatrix4(camera.matrixWorldInverse).z);
    brandC.project(camera);
    const rNdc = r / (depth * Math.tan(deg(camera.fov / 2)));   // 반경을 NDC y 단위로 (셰이더 vSP와 같은 단위)
    U.uBrandAxis.value.set(brandC.x * camera.aspect, brandC.y, 1 / Math.max(1e-4, 2 * rNdc * (B.span ?? 0.8)));
    U.uBrandDir.value.set(Math.cos(a), -Math.sin(a));
  }

  // 유리 depth pre-pass: U는 튜브 + 끝 구 2개 + 점 구가 겹쳐 붙은 형태라, 반투명이면 겹친 안쪽 면(구가 튜브 속에 들어간 반구,
  // 튜브 열린 끝 테두리)이 원처럼 비친다. 유리일 때만 깊이를 먼저 기록(색 없음)하고 본 재질은 그 깊이와 같은 '맨 바깥 표면'만 그린다.
  // 둘 다 transparent 큐(불투명 카드 다음)라 U 뒤 카드는 그대로 비친다. renderOrder: pre-pass 0 → 유리 1 → 글로우 1(z 정렬).
  // 유리 재질과 '같은 버텍스 셰이더'를 써야 깊이가 비트 단위로 일치한다 (MeshBasicMaterial은 modelViewMatrix 경로라 미세하게 달라 z-fighting 점박이가 생김).
  // 추가로 polygonOffset으로 pre-pass 깊이를 아주 살짝 뒤로 밀어 맨 바깥 표면이 확실히 통과하게 한다 (안쪽 겹친 면은 훨씬 뒤라 계속 가려짐).
  const depthMat = new THREE.ShaderMaterial({
    vertexShader: mat.vertexShader,
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
    uniforms: { uMelt: U.uMelt, uMeltK: U.uMeltK, uTime: U.uTime },   // 유리 pre-pass도 같은 변위 (깊이 일치)
    colorWrite: false, depthWrite: true, transparent: true,
    polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4,
  });
  const depthMeshes = hitMeshes.map((m) => {
    const d = new THREE.Mesh(m.geometry, depthMat);
    d.position.copy(m.position); d.renderOrder = 0; d.visible = false;
    m.renderOrder = 1;
    shape.add(d);
    return d;
  });
  const setGlassPrepass = (on) => { for (const d of depthMeshes) d.visible = on; };
  setGlassPrepass(mat.transparent);

  const holder = new THREE.Group();
  const tilt = new THREE.Group(); tilt.rotation.set(0.05, 0, -0.35); // 왼쪽 위 → 오른쪽 아래로 기운 U
  const spinner = new THREE.Group();
  spinner.add(shape); tilt.add(spinner); holder.add(tilt); scene.add(holder);

  const rc = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const cardsApi = buildCards(THREE, scene, camera, hitMeshes, renderer);
  const hitNormal = new THREE.Vector3(), viewAtHit = new THREE.Vector3(), desiredLight = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const cur = { x: 0, y: 0 };
  let ctxLost = false;
  let contactWas = false, impactStarted = -10000;
  let camRest = CONFIG.u.camZ, camMoved = false;   // camRest = 기본 카메라 거리 (resize가 갱신) · dive 중에만 카메라가 벗어난다
  const api = {
    hitK: 0, resize, update, pick: cardsApi.pick, focusRect: cardsApi.focusRect, applyEdgeStrength: cardsApi.applyEdgeStrength,
    setFx: cardsApi.setFx, setGridTilt: cardsApi.setGridTilt, setChrome, setBg, texReady: cardsApi.texReady, resetIntro,
    get lost() { return ctxLost; },
    // 셰이더 컴파일을 끝낸 뒤 인트로 시작 (첫 프레임 끊김 방지)
    ready: renderer.compileAsync ? renderer.compileAsync(scene, camera).catch(() => {}) : Promise.resolve(),
  };

  function resetIntro() { cardsApi.resetIntro(); }   // 인트로 리플레이 (카메라·변위는 update가 introT로 다시 계산)

  // GPU 컨텍스트 유실(모바일 백그라운드 등) 대비 — 복구되면 크기 재설정
  uCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ctxLost = true; });
  uCanvas.addEventListener('webglcontextrestored', () => { ctxLost = false; resize(); dirty = true; kick(); });

  function resize() {
    renderer.setPixelRatio(view.dpr);
    renderer.setSize(view.w, view.h, false);
    const aspect = view.w / view.h;
    const portrait = aspect < 1;
    camera.fov = portrait ? CONFIG.ring.fovMobile : CONFIG.ring.fov;
    camera.aspect = aspect;
    camera.position.z = portrait
      ? CONFIG.u.camZMobileHalfW / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.max(aspect, 0.55))
      : CONFIG.u.camZ;
    camRest = camera.position.z;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    cardsApi.resize();

    // 접촉 그림자: U 바닥점을 화면에 투영해서 CSS 그림자를 정확히 붙인다 (resize 때만 계산)
    const s = CONFIG.u.scale;
    tmp.set(0, CONFIG.u.shadowLocalY, 0).applyEuler(tilt.rotation).multiplyScalar(s);
    const pxPerUnit = view.h / (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    tmp.project(camera);
    uShadow.style.setProperty('--sx', `${(tmp.x * 0.5 * view.w).toFixed(1)}px`);
    uShadow.style.setProperty('--sy', `${((0.5 - tmp.y * 0.5) * view.h).toFixed(1)}px`);
    uShadow.style.setProperty('--sw', `${(2.9 * s * pxPerUnit * CONFIG.u.shadowWidth).toFixed(1)}px`);
    // 배경 바닥 스포트(studio)도 같은 점에 — :root에 둬야 :root의 --hero-paint 안 var()가 이 값으로 풀린다
    const rootStyle = document.documentElement.style;
    rootStyle.setProperty('--floor-x', `${(tmp.x * 0.5 * view.w).toFixed(1)}px`);
    rootStyle.setProperty('--floor-y', `${((0.5 - tmp.y * 0.5) * view.h).toFixed(1)}px`);
  }

  function update(dt, nowMs, t, uT) {
    const C = CONFIG.u, I = CONFIG.intro, P = INTRO_P[introKind], D = I.dive, MT = I.melt;
    const motion = !reduced;
    const M = C.motion;
    const f = approach(M.followRate, dt);
    cur.x += ((motion ? pointer.nx : 0) - cur.x) * f;
    cur.y += ((motion ? pointer.ny : 0) - cur.y) * f;

    U.uTime.value = motion ? t : 0;
    U.uLight.value.set(cur.x * 1.2 - 0.2, -cur.y * 1.0 + 0.6, 0.6);

    // 등장: 페이드 + scale .92→1 + 살짝 감기는 회전
    const e = motion ? easeOutCubic(clamp01(uT / P.uDur)) : 1;
    U.uFade.value = e;
    const fl = motion ? clamp01((t - P.flashAt) / I.flashDur) : 0;   // t = introT
    U.uFlash.value = fl > 0 && fl < 1 ? I.flashK * Math.sin(Math.PI * fl) ** 2 : 0;
    holder.scale.setScalar(C.scale * (P.uScaleFrom + (1 - P.uScaleFrom) * e));
    // U 자전: 항상 켜짐 — 속도 0→목표로 lerp. reduced-motion이면 속도를 줄이며 가장 가까운 정면 바퀴로 복귀 (툭 끊기지 않게)
    const spinOn = motion;
    uSpin.speed += ((spinOn ? C.U_SPIN_SPEED : 0) - uSpin.speed) * approach(C.spinLerp, dt);
    if (spinOn) uSpin.angle += uSpin.speed * dt + uSpin.flowDelta * C.spinFlowK * TAU;
    else uSpin.angle += (Math.round(uSpin.angle / TAU) * TAU - uSpin.angle) * approach(C.spinLerp, dt) + uSpin.speed * dt;
    uSpin.flowDelta = 0;
    uSpin.mix += ((spinOn ? 1 : 0) - uSpin.mix) * approach(C.spinLerp, dt); // 스웨이는 자전 중엔 줄인다
    spinner.rotation.y = (motion ? (1 - e) * P.uUnwind : 0) + uSpin.angle;
    const wob = (w) => w[0] * (0.6 * Math.sin((t * TAU) / w[1] + w[3]) + 0.4 * Math.sin((t * TAU) / w[2] + w[4]));
    holder.rotation.y = motion ? wob(M.wobbleRy) + cur.x * M.mouseRy : 0;
    holder.rotation.x = motion ? wob(M.wobbleRx) + cur.y * M.mouseRx : 0;
    holder.rotation.z = motion ? wob(M.wobbleRz) : 0;
    holder.position.x = cur.x * M.mousePos;
    holder.position.y = motion ? wob(M.floatY) - cur.y * M.mousePos : 0;
    if (uCanvas.style.opacity !== '1') uCanvas.style.opacity = '1';

    // dive 카메라: 위에서 내려다본 호(tilt°·거리 ×dist) → easeInOutCubic으로 정면 구도 안착. 끝나면 정확히 기본 자세로 복구 (이후 로직 불변)
    let diveP = 1;
    if (motion && introKind === 'dive' && t < D.dur) {
      diveP = clamp01(t / D.dur);
      const k = diveP < 0.5 ? 4 * diveP * diveP * diveP : 1 - Math.pow(-2 * diveP + 2, 3) / 2;   // easeInOutCubic
      const phi = deg(D.tilt) * (1 - k), dd = camRest * (1 + (D.dist - 1) * (1 - k));
      camera.position.set(0, Math.sin(phi) * dd, Math.cos(phi) * dd);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld(true);
      cardsApi.setFogDist(dd);
      camMoved = true;
    } else if (camMoved) {
      camera.position.set(0, 0, camRest); camera.quaternion.identity();
      camera.updateMatrixWorld(true);
      cardsApi.setFogDist(camRest);
      camMoved = false;
    }
    diveK = 1 - (diveP < 0.5 ? 4 * diveP ** 3 : 1 - Math.pow(-2 * diveP + 2, 3) / 2);   // 0 = 안착 (배경 패럴랙스용)
    // melt 변위: 0~dur 동안 1→0 (제곱 감쇠), 모바일은 진폭 축소. 끝나면 0 → 셰이더 분기 꺼짐
    const mp = motion && introKind === 'melt' ? clamp01(t / MT.dur) : 1;
    U.uMelt.value = mp < 1 ? (coarse ? MT.ampMobile : MT.amp) * Math.pow(1 - mp, 1.6) : 0;
    const se = introKind === 'dive' && motion ? smoothstep(0.55, 1, diveP) : e;   // dive: 그림자(바닥)는 카메라가 내려온 뒤에
    if (se < 1 || uShadow.style.opacity !== '1') uShadow.style.opacity = se.toFixed(3);
    cardsApi.update(dt, t);

    // 커서 ↔ U 접촉
    U.uStripK.value = light.k;
    U.uStripAxis.value.set(Math.cos(pointer.angle), -Math.sin(pointer.angle), 0);
    scene.updateMatrixWorld(true);
    let hit = null;
    if (pointer.active && motion) {
      ndc.set((pointer.x / view.w) * 2 - 1, 1 - (pointer.y / view.h) * 2);
      rc.setFromCamera(ndc, camera);
      hit = rc.intersectObjects(hitMeshes, false)[0] || null;
    }
    const contactWas0 = contactWas;
    if (hit && !contactWas) impactStarted = nowMs;
    contactWas = !!hit;
    U.uImpactAge.value = (nowMs - impactStarted) / 1000;
    if (hit) {
      hitNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      viewAtHit.copy(hit.point).sub(camera.position).normalize().reflect(hitNormal);
      desiredLight.copy(hit.point).addScaledVector(viewAtHit, 3.2);
      // 히트점과 광원 위치를 같은 속도로 따라가 하이라이트가 한 덩어리로 움직이게 (첫 접촉은 즉시)
      if (contactWas0) {
        U.uHit.value.lerp(hit.point, approach(18, dt));
        U.uStripPos.value.lerp(desiredLight, approach(18, dt));
      } else {
        U.uHit.value.copy(hit.point);
        U.uStripPos.value.copy(desiredLight);
      }
    }
    // 비대칭 페이드: 빠르게 켜지고(≈150ms) 천천히 사라짐(≈450ms)
    U.uHitK.value += ((hit ? 1 : 0) - U.uHitK.value) * approach(hit ? 16 : 5, dt);
    api.hitK = U.uHitK.value;

    updateBrandAxis();   // scene.updateMatrixWorld 이후 — 이번 프레임 자세·카메라 기준
    if (!ctxLost) renderer.render(scene, camera);
  }

  return api;
}

/* ================= 레이아웃 (resize 때만 layout read) ================= */
// 카드 px 크기·반경·세로·각도 계산 (resize 때만). 겹침 최소화: 회전 12 위상에서 투영 겹침 0인 후보를 리젝션 샘플링.
function placeCards() {
  const C = CONFIG.ring;
  const S = Math.min(view.w * (view.mobile ? C.sizeRatioMobile : C.sizeRatio), view.h * C.sizeMaxByHeight);
  for (const c of cards) {
    const k = Math.pow(c.d.ratio, 0.8); // 가로형은 더 넓게, 세로 포스터는 좁게 (레퍼런스: 가로 .11~.14W / 세로·정사각 ≈ .08W)
    c.wpx = S * c.d.w * k;
    c.hpx = c.wpx / c.d.ratio;
  }
  lay.rx = view.w * (view.mobile ? C.rxRatioMobile : C.rxRatio);
  lay.rz = lay.rx * C.rzRatio;
  lay.span = view.h * C.ySpanRatio;
}

function layout() {
  const rect = stage.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, mqCoarse.matches ? CONFIG.u.dprMobile : CONFIG.u.dprDesktop, view.dprCap || Infinity);
  view.top = rect.top + scrollY;
  // 같은 크기면 조기 종료 (100svh라 모바일 주소창 출렁임엔 크기가 안 바뀐다)
  if (Math.round(rect.width) === Math.round(view.w) && Math.round(rect.height) === Math.round(view.h) && dpr === view.dpr) return;
  view.w = Math.max(1, rect.width);
  view.h = Math.max(1, rect.height);
  view.dpr = dpr;

  const C = CONFIG.ring;
  view.mobile = innerWidth <= C.mobileMax;
  placeCards();
  stars.resize();

  gl?.resize(); // 카메라 확정 후 px → 월드 유닛 변환
  dirty = true;
  kick();
}

let resizeQueued = false;
addEventListener('resize', () => {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => { resizeQueued = false; layout(); });
});

/* ================= 루프 (단 하나) ================= */
let running = false;
let lastMs = 0;

const canRun = () => heroVisible && !document.hidden && !(gl && gl.lost);
const keepRunning = () =>
  canRun() && (!reduced || introT < CONFIG.intro.reducedFade || Math.abs(flow.target - flow.progress) > 1e-4 || dirty);

// 적응형 DPR: 워밍업이 끝난 뒤 프레임 평균이 frameMs를 strikes회 연속 넘으면 step씩 낮춘다 (바닥 = 플랫폼별 하한)
// 인트로·셰이더 컴파일·텍스처 첫 업로드의 일시적 스파이크로 화질을 영구히 깎지 않기 위해 조건을 완화했다
const perf = { ema: 0.016, lastCheck: 0, strikes: 0, quietUntil: 0 };
function adaptDpr(raw, ms) {
  if (raw <= 0 || raw > 0.25) return;
  const A = CONFIG.u.dprAdapt;
  // 워밍업 / 텍스처 업로드 직후: 측정 제외 (ema도 초기화해 스파이크가 이월되지 않게)
  if (introT < CONFIG.intro.total + A.warmup || ms < perf.quietUntil) {
    perf.ema = 0.016; perf.strikes = 0; perf.lastCheck = ms;
    return;
  }
  perf.ema += (raw - perf.ema) * 0.05;
  if (ms - perf.lastCheck < A.checkMs) return;
  perf.lastCheck = ms;
  perf.strikes = perf.ema > A.frameMs / 1000 ? perf.strikes + 1 : 0;
  if (perf.strikes < A.strikes) return;
  perf.strikes = 0;
  perf.ema = 0.016;
  // 지속적으로 느리면 <html data-lowfx> — CSS가 패널 블러를 끄고 불투명 면으로 떨군다 (되돌리지 않음).
  // 이미 하한인 기기도 여기서 걸리도록 DPR 하향 여부와 분리 (같은 완화 조건을 따른다)
  document.documentElement.dataset.lowfx = '';
  // 하한은 플랫폼별(모바일 1.5 / 데스크톱 1). 기기 DPR이 하한보다 낮으면 그 값이 바닥 — 올려 잡지 않는다
  const floor = Math.min(mqCoarse.matches ? CONFIG.u.dprMinMobile : CONFIG.u.dprMin, view.dpr);
  if (view.dpr > floor) {
    view.dpr = Math.max(floor, Math.round((view.dpr - A.step) * 100) / 100);
    view.dprCap = view.dpr;
    gl?.resize();
  }
}

function kick() {
  if (running || !canRun()) return;
  running = true;
  lastMs = 0;
  requestAnimationFrame(frame);
}

/* ================= 배경 모션 (frame()이 매 프레임 호출) =================
   1) 브랜드 후광: 속도(ring.boost)·방향(flow.vel)에 반응 — scale·opacity·rotate만. 진입 땐 아래에서 올라오며 번진다
   2) split 테마 분할선: 포인터 x·흐름 방향에 느리게 rotate (정적 gradient를 바꾸지 않음)
   reduced = 정지 후광(진입은 reducedFade만) · 분할 고정 / data-lowfx = 반응 끄고 정적. 값이 임계 이하로 변하면 아무것도 쓰지 않는다 */
function updateBackdrop(dt) {
  const H = CONFIG.halo, S = CONFIG.split, E = H.eps;
  const calm = reduced || document.documentElement.hasAttribute('data-lowfx');   // 입력 반응 없음 (정적)

  // 속도 신호: 자동 드리프트 수준은 deadzone으로 잘라 정지 후광을 유지. 오를 땐 빠르게, 멈추면 지수 감쇠
  const dz = H.deadzone;
  const s0 = calm ? 0 : clamp01((ring.boost - dz) / (1 - dz));
  const dirN = calm ? 0 : clamp(flow.vel / CONFIG.flow.velSat, -1, 1);
  const v0 = Math.sign(dirN) * clamp01((Math.abs(dirN) - dz) / (1 - dz));
  const rate = approach(s0 > halo.s ? H.rise : H.fall, dt);
  halo.s += (s0 - halo.s) * rate;
  halo.v += (v0 - halo.v) * rate;
  if (reduced) { halo.s = 0; halo.v = 0; }   // reduced는 루프가 곧 멈추므로 감쇠 도중에 얼지 않게 바로 정지 후광으로

  // 진입: gl 준비(= introT 리셋) 전에는 숨김. reduced는 기존 reducedFade 페이드만
  const hi = !gl ? 0 : reduced ? clamp01(introT / CONFIG.intro.reducedFade) : easeOutCubic(clamp01((introT - H.introDelay) / H.introDur));
  const op = Math.max(0.001, (fillFx.haloRest + (H.max - fillFx.haloRest) * halo.s) * halo.k * hi);   // 0이면 합성 레이어가 버려질 수 있어 .001 바닥
  const sc = (H.scaleRest + (H.scaleMax - H.scaleRest) * halo.s) * fillFx.haloScale * (reduced ? 1 : 0.92 + 0.08 * hi);
  const rot = halo.v * H.tilt;
  // dive: 카메라 틸트에 맞춘 아주 약한 패럴랙스 — 안착 전엔 배경이 위로 밀려 있다 내려온다 (rise는 쓰지 않음). 반 px 단위로만 갱신
  const par = reduced || introKind !== 'dive' ? 0 : Math.round(-diveK * CONFIG.intro.dive.parallax * view.h * 2) / 2;
  const y = reduced ? 0 : (1 - hi) * H.introRise * view.h * (introKind === 'dive' ? 0 : 1) + par;
  if (Math.abs(op - halo.op) > E.op || Math.abs(sc - halo.sc) > E.sc || Math.abs(rot - halo.rot) > E.rot || Math.abs(y - halo.y) > E.y) {
    halo.op = op; halo.sc = sc; halo.rot = rot; halo.y = y;
    haloEl.style.opacity = op.toFixed(3);
    haloEl.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0) scale(${sc.toFixed(3)}) rotate(${rot.toFixed(2)}deg)`;
  }

  // split 분할선: 목표각 = 포인터 x · 흐름 방향, 아주 느린 lerp (calm이면 기본각으로 복귀·고정)
  if (splitFx.on) {
    const tgt = calm ? 0 : clamp(pointer.nx * S.pointerDeg + halo.v * S.flowDeg, -S.range, S.range);
    splitFx.off = calm ? 0 : splitFx.off + (tgt - splitFx.off) * approach(S.lerp, dt);
    if (!(Math.abs(splitFx.off - splitFx.written) < S.step) || par !== splitFx.par) {
      splitFx.par = par;
      splitFx.written = splitFx.off;
      splitEl.style.transform = `${par ? `translate3d(0, ${par}px, 0) ` : ""}rotate(${(-(splitFx.base + splitFx.off)).toFixed(2)}deg) scale(2)`;   // scale(2): CSS가 80% 크기 면을 1.6배로 합성
      if (gl?.setGridTilt(splitFx.base + splitFx.off)) dirty = true;   // 격자·사선: 분할선을 따라 기운다 (값 바뀔 때만, 렌더 1프레임 보장)
    }
  }
}

function frame(ms) {
  if (!canRun()) { running = false; return; }
  const raw = lastMs ? (ms - lastMs) / 1000 : 0;
  const dt = Math.min(raw, CONFIG.spin.dtMax);
  lastMs = ms;
  if (!reduced && gl) adaptDpr(raw, ms);
  const now = ms / 1000;
  if (!introHold) {
    if (introRush && introT < CONFIG.intro.total) introRate += (CONFIG.intro.rushRate - introRate) * approach(CONFIG.intro.rushTau, dt);
    introT += dt * introRate;
    if (introT >= CONFIG.intro.total) { introRate = 1; introRush = false; }   // 시퀀스 끝 — U 시간(env 회전)은 정속으로
  }
  if (!uiShown && !introHold && (reduced || introKind !== 'dive' || introT >= CONFIG.intro.dive.uiAt)) setUi(true, !reduced);   // dive: 안착 직전 글래스 UI 등장
  dirty = false;

  // 포인터 스무딩 + 접촉광 에너지
  pointer.x += (pointer.tx - pointer.x) * approach(18, dt);
  pointer.y += (pointer.ty - pointer.y) * approach(18, dt);
  pointer.angle += (pointer.targetAngle - pointer.angle) * approach(9, dt);
  const moving = Math.exp(-Math.max(0, ms - pointer.last - 100) / 420);
  const energy = pointer.active && !reduced ? 0.35 + 0.65 * moving : 0;
  light.k += (energy - light.k) * approach(8, dt);

  updateFlow(dt, now);
  if (!reduced && !diveBusy()) updateMagnet(dt);           // 자석 오프셋은 gl.update(카드 배치) 전에 갱신
  if (gl) {
    gl.update(dt, ms, introT, introT - uReadyAt);
    // 호버 raycast는 포인터가 움직였을 때만 (프레임당 최대 1회)
    if (flow.moving && pointer.active && !isTouchPointer) pickReq = true; // 카드가 흐르는 동안은 커서 아래 카드가 바뀐다
    if (pickReq && !diveBusy()) {
      pickReq = false;
      const c = pointer.active && !isTouchPointer ? gl.pick(pointer.tx, pointer.ty) : null;
      if (c !== hold.hover) setHold('hover', c);
    }
    updateFocusRing();
  }

  updateBackdrop(dt);
  stars.update(ms);                                         // night 테마가 아니면 즉시 반환
  if (reduced) stage.style.opacity = clamp01(introT / CONFIG.intro.reducedFade).toFixed(3);

  if (keepRunning()) requestAnimationFrame(frame);
  else running = false;
}

/* ================= 포커스 링 (캔버스 위 오버레이) ================= */
let pickReq = false;
let isTouchPointer = false;
let ringKey = '';
function updateFocusRing() {
  const c = hold.focus;
  if (!c || !hold.focusVisible || !gl) {
    if (ringKey) { focusRing.style.opacity = '0'; ringKey = ''; }
    return;
  }
  const r = gl.focusRect(c);
  const key = `${r.l | 0},${r.t | 0},${r.w | 0},${r.h | 0}`;
  if (key === ringKey) return;
  ringKey = key;
  focusRing.style.transform = `translate(${r.l.toFixed(1)}px, ${r.t.toFixed(1)}px)`;
  focusRing.style.width = `${r.w.toFixed(1)}px`;
  focusRing.style.height = `${r.h.toFixed(1)}px`;
  focusRing.style.opacity = '1';
}

/* ================= 입력 ================= */
// 상단 UI(네비·토글·패널·메뉴 버튼)는 [data-ui] — 그 위의 입력은 휠/드래그/카드 클릭·탭/자석으로 새지 않는다
const onUI = (e) => !!e.target.closest?.('[data-ui]');

// 마우스/펜: 커서 위치(자석·U 접촉광) + U 기울기
addEventListener('pointermove', (e) => {
  if (onUI(e)) { if (pointer.active) leaveLight(); return; } // UI 위 = 커서가 히어로를 떠난 것으로 본다
  const lx = e.clientX, ly = e.clientY + scrollY - view.top;
  pointer.clientY = e.clientY;
  isTouchPointer = e.pointerType === 'touch';
  if (!isTouchPointer) pickReq = true;
  if (e.pointerType !== 'touch') {
    pointer.nx = (e.clientX / innerWidth) * 2 - 1;
    pointer.ny = (e.clientY / innerHeight) * 2 - 1;
  }
  if (pointer.hasPrev) {
    const dx = lx - pointer.px, dy = ly - pointer.py;
    if (Math.hypot(dx, dy) > 2) {
      let a = Math.atan2(dy, dx);
      while (a - pointer.targetAngle > Math.PI / 2) a -= Math.PI;
      while (a - pointer.targetAngle < -Math.PI / 2) a += Math.PI;
      pointer.targetAngle = a;
    }
  }
  if (!pointer.active) { pointer.x = lx; pointer.y = ly; }
  pointer.tx = lx; pointer.ty = ly;
  const now = performance.now();
  pointer.last = now; pointer.active = true;
  pointer.px = lx; pointer.py = ly; pointer.hasPrev = true;
  kick();
}, { passive: true });

// 모바일: 탭하면 근처 카드가 잠깐 끌린다 (자석)
addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch' || reduced || onUI(e)) return;
  const lx = e.clientX, ly = e.clientY + scrollY - view.top;
  pointer.x = pointer.tx = lx; pointer.y = pointer.ty = ly;
  pointer.last = performance.now(); pointer.active = true;
  magnetTap = 1;
  kick();
}, { passive: true });

function leaveLight() {
  pointer.active = false; pointer.hasPrev = false;
  if (hold.hover) setHold('hover', null);
}
document.documentElement.addEventListener('mouseleave', leaveLight);
addEventListener('blur', leaveLight);
addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') leaveLight(); });
addEventListener('pointercancel', leaveLight);

// 나선 입력: 휠 / 드래그 → flow.target (페이지 스크롤은 없다 — 한 화면 히어로)
const F = CONFIG.flow;
// 이벤트 빈도와 무관하게 입력이 쌓일 공간을 제한한다. 스냅 목표는 snapTo가 따로 소유한다.
function addFlowInput(delta) {
  flow.inputLimited = true;
  flow.target = flow.progress + clamp(flow.target + delta - flow.progress, -F.inputBacklog, F.inputBacklog);
}
const drag = { id: -1, x: 0, y: 0, dist: 0 };
hero.addEventListener('wheel', (e) => {
  if (onUI(e)) return;
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? view.h : 1; // deltaMode 정규화
  rushIntro();
  const dy = Math.max(-F.wheelClamp, Math.min(F.wheelClamp, e.deltaY * unit));
  const dx = Math.max(-F.wheelClamp, Math.min(F.wheelClamp, e.deltaX * unit));
  addFlowInput(((dy + dx * 0.5) * F.wheelUnit) / (view.h * 2));
  if (!isTouchPointer) pickReq = true;
  dirty = true; kick();
}, { passive: false });

hero.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || onUI(e)) return; // UI 클릭은 드래그가 아니다
  rushIntro();
  drag.id = e.pointerId; drag.x = e.clientX; drag.y = e.clientY; drag.dist = 0;
  hero.setPointerCapture?.(e.pointerId);
});
hero.addEventListener('pointermove', (e) => {
  if (e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  drag.x = e.clientX; drag.y = e.clientY;
  drag.dist += Math.abs(dx) + Math.abs(dy);
  if (drag.dist > F.dragSlop) {
    addFlowInput((-dy / view.h) * F.dragK + (dx / view.w) * F.dragXK);  // 위로 끌면 카드가 위로
    dirty = true; kick();
  }
});
const endDrag = (e) => { if (e.pointerId === drag.id) drag.id = -1; };
hero.addEventListener('pointerup', endDrag);
hero.addEventListener('pointercancel', endDrag);

/* ================= 상단 UI: 네비 · 패널 · KST 시계 · 모바일 시트 ================= */
const panel = hero.querySelector('[data-panel]');
const menuBtn = hero.querySelector('[data-menu]');

// 모바일 시트용 네비 링크 — 원본 목록 하나를 복제해 문구·링크의 진실을 한곳에 둔다.
// 데스크톱에선 .panel-nav, 모바일에선 .nav__links가 display:none이라 스크린리더에 중복 노출되지 않는다
{
  const sheetNav = document.createElement('nav');
  sheetNav.className = 'panel-nav';
  sheetNav.setAttribute('aria-label', '주요');
  const list = hero.querySelector('[data-nav-links]').cloneNode(true);
  list.removeAttribute('data-nav-links');
  list.removeAttribute('class');
  sheetNav.append(list);
  panel.prepend(sheetNav);
}

// 링크 주소 적용 (LINKS 상수 → [data-link])
for (const a of hero.querySelectorAll('[data-link]')) {
  const url = LINKS[a.dataset.link];
  if (url != null) a.href = url;
}

// 서울 시계 (KST, HH:MM:SS) — 매 틱마다 다음 초 경계로 재예약(드리프트 없음), 탭이 숨겨지면 멈춘다.
// hour12:false는 일부 엔진에서 자정을 '24'로 찍어서 hourCycle 'h23'으로 24시간제를 고정
const clockEl = panel.querySelector('[data-clock]');
const fmtKST = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});
let clockTimer = 0;
let clockText = '';
function tickClock() {
  const t = fmtKST.format(Date.now());
  if (t !== clockText) clockEl.textContent = clockText = t; // 값이 바뀔 때만 DOM 쓰기
  clockTimer = setTimeout(tickClock, 1000 - (Date.now() % 1000));
}
function stopClock() { clearTimeout(clockTimer); clockTimer = 0; }
function startClock() { stopClock(); tickClock(); }
document.addEventListener('visibilitychange', () => (document.hidden ? stopClock() : startClock()));
if (!document.hidden) startClock();

// 정보 패널(≤ sheetMax): 메뉴 버튼 → 위에서 내려오는 시트. 카드 배치의 모바일 분기와 독립.
const mqSheet = matchMedia(`(max-width: ${CONFIG.ui.sheetMax}px)`);
const isSheetOpen = () => panel.hasAttribute('data-open');
function setSheet(open) {
  panel.toggleAttribute('data-open', open);
  menuBtn.setAttribute('aria-expanded', String(open));
}
menuBtn.addEventListener('click', () => setSheet(!isSheetOpen()));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !isSheetOpen()) return;
  const inside = panel.contains(document.activeElement);
  setSheet(false);
  if (inside) menuBtn.focus(); // 시트 안 포커스가 visibility:hidden으로 사라지지 않게 버튼으로 돌려준다
});
// 캡처 단계 — 바깥 탭은 시트만 닫는다 (카드 첫 탭은 스냅뿐이라 그대로 흘려도 이동하지 않음)
document.addEventListener('pointerdown', (e) => {
  if (isSheetOpen() && !panel.contains(e.target) && !menuBtn.contains(e.target)) setSheet(false);
}, true);
mqSheet.addEventListener('change', () => setSheet(false)); // 데스크톱으로 넓어지면 상태 초기화

// 카드: 키보드 포커스 (sr-only 링크) — 포커스 = 정면 스냅 + freeze + 하이라이트 + 링 오버레이
for (const c of cards) {
  c.a.addEventListener('focus', () => {
    hold.focusVisible = c.a.matches(':focus-visible');
    setHold('focus', c);
    if (hold.focusVisible) snapTo(c); // 마우스 클릭 포커스는 스냅 안 함
  });
  c.a.addEventListener('blur', () => { if (hold.focus === c) { hold.focusVisible = false; setHold('focus', null); } });
}

// 마우스 클릭: 호버 중인 카드로 이동 (터치는 아래 touchend가 처리하고 합성 click을 막는다)
hero.addEventListener('click', (e) => { if (onUI(e)) return; if (drag.dist <= F.dragSlop && hold.hover) location.href = hold.hover.a.href; }); // 드래그 끝의 click은 무시

// 모바일 터치: 첫 탭 = 정면 스냅 + 힌트, 같은 카드 재탭 = 이동
const tap = { start: null, timer: 0 };

function releaseTouch() {
  clearTimeout(tap.timer);
  if (!hold.touch) return;
  hint.classList.remove('is-on');
  hint.textContent = '';
  setHold('touch', null);
}

function selectTouch(c) {
  setHold('touch', c);
  snapTo(c);
  hint.textContent = CONFIG.touch.hint;
  hint.classList.add('is-on');
  clearTimeout(tap.timer);
  tap.timer = setTimeout(releaseTouch, CONFIG.touch.idleMs);
}

hero.addEventListener('touchstart', (e) => {
  if (e.touches.length !== 1 || onUI(e)) { tap.start = null; return; }
  const t = e.touches[0];
  tap.start = { x: t.clientX, y: t.clientY, moved: false };
}, { passive: true });

hero.addEventListener('touchmove', (e) => {
  if (!tap.start) return;
  const t = e.touches[0];
  if (Math.hypot(t.clientX - tap.start.x, t.clientY - tap.start.y) >= CONFIG.touch.tapSlop) tap.start.moved = true;
}, { passive: true });

hero.addEventListener('touchend', (e) => {
  const s = tap.start;
  tap.start = null;
  if (!s || s.moved) return;
  const t = e.changedTouches[0];
  const card = gl ? gl.pick(t.clientX, t.clientY + scrollY - view.top) : null;
  if (card) {
    if (e.cancelable) e.preventDefault(); // 합성 click 차단 — 첫 탭에 바로 이동하지 않게
    if (hold.touch === card) {
      const href = card.a.href;
      releaseTouch();
      location.href = href;
    } else {
      selectTouch(card);
    }
  } else if (hold.touch) {
    releaseTouch(); // 빈 곳 탭 → 해제
  }
}, { passive: false });

/* ================= 가시성 / 모션 설정 ================= */
new IntersectionObserver(([entry]) => {
  heroVisible = entry.isIntersecting;
  if (!heroVisible) releaseTouch();
  kick();
}).observe(hero);

document.addEventListener('visibilitychange', () => { if (!document.hidden) kick(); });

mqReduce.addEventListener('change', (e) => {
  reduced = e.matches;
  stage.style.opacity = '';
  gl?.applyEdgeStrength();
  if (reduced) flow.progress = flow.target;
  if (reduced) { resetMagnet(); leaveLight(); }  // 자석 끄기 — 오프셋·기울기를 0으로
  dirty = true;
  kick();
});

/* ================= 폴백 (WebGL 불가) ================= */
// 정적 색 카드 링크 그리드 — 링크 목록이 sr-only 중복이 되지 않게 숨긴다
function showFallback() {
  if (hero.querySelector('.fallback')) return;
  const box = document.createElement('div');
  box.className = 'fallback';
  for (const c of cards) {
    const a = document.createElement('a');
    a.href = c.d.href;
    a.setAttribute('aria-label', c.d.label);
    a.style.setProperty('--c', c.d.color);
    if (c.d.img) a.style.backgroundImage = `url("${c.d.img}")`;
    box.append(a);
  }
  hero.append(box);
  srList.remove();         // 링크 중복 방지 — 폴백 그리드가 대신한다
  focusRing.remove();
  stage.hidden = true;
}

/* ================= 밤하늘 별 (THEMES[].stars — night 테마만) =================
   Canvas2D 1장(.bg-stars, z0: 배경 칠 위 · 후광·그레인·three 캔버스 아래). 배치는 시드 고정, 개수는 화면 면적 비례.
   공간감: 깊이 3층(먼·중간·가까운 — STARS.layers)이 포인터 패럴랙스·카드 흐름(flow.progress)에 서로 다른 배율로 반응하고,
   성운(STARS.nebula)은 미리 렌더한 오프스크린 1장을 느리게 드리프트, 지평선·가장자리 별은 굽기 시점에 옅게(haze·vig). 급한 휠에선 가까운 층만 짧게 늘어남(streak).
   반짝임 = 별마다 다른 주기·위상의 sin으로 알파만 변조. frame()이 매 프레임 부르지만 STARS.fps로 솎아 그린다.
   스프라이트(점·십자 글린트·유성 꼬리)는 켤 때 1회 생성 → 그리기는 drawImage + globalAlpha뿐, 매 프레임 할당 없음.
   reduced-motion·data-lowfx = 한 번 그리고 정지(lowfx는 개수도 절반). 테마를 벗어나면 캔버스를 0×0으로 비우고 update는 즉시 반환 */
const STARS = {
  seed: 1977,
  perArea: 230 / (1440 * 900),   // 1440×900에서 ≈230개 (먼 층이 대부분 — 작고 흐려 비용 거의 없음)
  min: 60, max: 320, mobileK: 0.65, lowfxK: 0.5,
  period: [2.2, 6.5],            // 반짝임 주기 범위(s)
  fps: 30,
  // 깊이 3층 (한 캔버스 안). share 개수 비율 · px 포인터 패럴랙스 최대 css px · flow 카드 진행값 1(나선 한 주기)당 흐르는 css px
  //   r 코어 반경(css px) · a 알파 범위 · sz 스프라이트/코어 배율(클수록 소프트) · glint 십자 글린트 확률 · dive 인트로 dive 패럴랙스 배율
  layers: [
    { share: 0.62, px: 1.5, flow: 5,  r: [0.35, 0.7],  a: [0.14, 0.5],  sz: 5, glint: 0,    dive: 0.3 },   // 먼 층: 작고 흐리고 촘촘, 거의 안 움직임
    { share: 0.31, px: 9,   flow: 26, r: [0.55, 1.25], a: [0.25, 0.85], sz: 6, glint: 0.04, dive: 0.65 },  // 중간 층
    { share: 0.07, px: 26,  flow: 90, r: [1.5, 2.6],   a: [0.5, 0.95],  sz: 9, glint: 0.18, dive: 1 },     // 가까운 층: 드물고 크고 밝고 소프트
  ],
  flowY: 0.3,                    // 흐름의 세로 성분 비율 (가로 대비)
  haze: 0.7,                     // 지평선(아래쪽) 별 감쇠 (0 = 없음)
  vig: 0.5,                      // 가장자리 별 감쇠 (비네트, 0 = 없음)
  // 휠을 세게 굴릴 때만 가까운 층이 가로로 늘어난다 (|flow.vel|/velSat이 from을 넘는 만큼, len = 최대 늘어남 배수 · 0이면 끔)
  streak: { from: 0.55, len: 3 },
  // 성운: 미리 렌더한 저해상 오프스크린 1장 — 프레임당 drawImage 1회. 별보다 훨씬 느린 패럴랙스 + 수십 초 주기 드리프트
  //   px 포인터 · flow 진행값(사인으로 묶임) · driftPx 드리프트 진폭 · period 주기(s) — 전부 css px
  nebula: { on: true, scale: 0.5, margin: 70, px: 3, flow: 28, driftPx: 22, period: 70 },
  meteor: { every: [10, 22], dur: 0.9, len: 0.14 },   // 유성: 간격(s) 범위 · 지속(s) · 꼬리 길이(화면 대각 비율)
  dprMax: 1.5,                   // 별 캔버스 해상도 상한 (view.dpr 이하에서 추가로 묶음)
};
const stars = (() => {
  const S = STARS;
  const el = hero.querySelector('[data-stars]');
  const ctx = el?.getContext('2d');
  const root = document.documentElement;
  // 대부분 흰빛, 일부 청백·웜 — 인덱스가 스프라이트 배열 인덱스
  const TINTS = ['255, 255, 255', '206, 220, 255', '255, 226, 196'];
  let list = [], on = false, still = true, w = 0, h = 0, dpr = 1, last = -1, sp = null, neb = null, sk = 0;
  const par = { x: 0, y: 0 };                                       // 포인터 패럴랙스 (정규화 -1..1, 스무딩) — 층별 px를 곱해 쓴다
  const met = { t: -1, wait: 6, x: 0, y: 0, c: 1, s: 0 };           // 유성: t<0 = 대기 중 (wait초 남음)

  const sprite = (size, paint) => { const c = document.createElement('canvas'); c.width = c.height = size; paint(c.getContext('2d'), size / 2); return c; };
  function makeSprites() {
    const dot = TINTS.map((rgb) => sprite(32, (g, m) => {
      const rg = g.createRadialGradient(m, m, 0, m, m, m);
      rg.addColorStop(0, `rgba(${rgb}, 1)`); rg.addColorStop(0.2, `rgba(${rgb}, 0.8)`); rg.addColorStop(0.38, `rgba(${rgb}, 0.24)`);
      rg.addColorStop(0.62, `rgba(${rgb}, 0.05)`); rg.addColorStop(1, `rgba(${rgb}, 0)`);
      g.fillStyle = rg; g.fillRect(0, 0, m * 2, m * 2);
    }));
    // 글린트: 작은 코어 + 가로·세로 가는 빛살(끝으로 갈수록 사라짐)
    const glint = TINTS.map((rgb) => sprite(96, (g, m) => {
      for (const vert of [false, true]) {
        const lg = vert ? g.createLinearGradient(m, 0, m, m * 2) : g.createLinearGradient(0, m, m * 2, m);
        lg.addColorStop(0, `rgba(${rgb}, 0)`); lg.addColorStop(0.5, `rgba(${rgb}, 0.9)`); lg.addColorStop(1, `rgba(${rgb}, 0)`);
        g.fillStyle = lg;
        if (vert) g.fillRect(m - 0.75, 0, 1.5, m * 2); else g.fillRect(0, m - 0.75, m * 2, 1.5);
      }
      const rg = g.createRadialGradient(m, m, 0, m, m, m * 0.3);
      rg.addColorStop(0, `rgba(${rgb}, 1)`); rg.addColorStop(0.3, `rgba(${rgb}, 0.6)`); rg.addColorStop(1, `rgba(${rgb}, 0)`);
      g.fillStyle = rg; g.fillRect(0, 0, m * 2, m * 2);
    }));
    // 유성 꼬리: 가로 256×8 — 왼쪽(꼬리) 투명 → 오른쪽(머리) 흰빛
    const tail = document.createElement('canvas');
    tail.width = 256; tail.height = 8;
    const g = tail.getContext('2d'), lg = g.createLinearGradient(0, 0, 256, 0);
    lg.addColorStop(0, 'rgba(220, 228, 255, 0)'); lg.addColorStop(0.85, 'rgba(235, 240, 255, 0.55)'); lg.addColorStop(1, 'rgba(255, 255, 255, 1)');
    g.fillStyle = lg; g.fillRect(0, 3, 256, 2);
    sp = [dot, glint, tail];
  }

  // 같은 시드라 개수가 바뀌어도 앞쪽 별들의 자리는 그대로다 (별 하나당 rand 소비 횟수 고정)
  function build() {
    const lowfx = root.hasAttribute('data-lowfx');
    still = reduced || lowfx;
    if (still) { par.x = par.y = 0; sk = 0; }   // 정지 프레임엔 패럴랙스·스트릭 잔여 없이
    // 별은 점이라 1.5배면 충분 — 모바일 DPR 2에서도 캔버스 업로드 면적을 줄인다 (기존 상한 view.dpr 이하)
    w = view.w; h = view.h; dpr = Math.min(view.dpr, S.dprMax);
    el.width = Math.round(w * dpr); el.height = Math.round(h * dpr);
    const rand = mulberry32(S.seed);
    const n = clamp(Math.round(w * h * S.perArea * (view.mobile ? S.mobileK : 1) * (lowfx ? S.lowfxK : 1)), S.min, S.max);
    list = new Array(n);
    const Wd = w * dpr, Hd = h * dpr, LY = S.layers;
    for (let i = 0; i < n; i++) {
      // 별 하나당 rand 소비 횟수 고정 (개수가 바뀌어도 앞쪽 별 자리 유지)
      const lr = rand(), gr = rand(), tr = rand(), mag = Math.pow(rand(), 2.2), xr = rand(), yr = Math.pow(rand(), 1.2);
      const amp = rand(), per = rand(), ph = rand();
      const li = lr < LY[0].share ? 0 : lr < LY[0].share + LY[1].share ? 1 : 2, L = LY[li];
      const glint = gr < L.glint;
      const r = glint ? L.r[1] * (0.9 + mag * 0.4) : L.r[0] + mag * (L.r[1] - L.r[0]);   // 코어 반경(css px)
      // 대기 원근: 아래(지평선)로 갈수록 · 가장자리로 갈수록 옅게 — 위쪽 가운데가 가장 또렷 (정적이라 한 번만 굽는다)
      const hz = clamp01((yr - 0.5) / 0.5), vx = (xr - 0.5) / 0.62, vy = (yr - 0.42) / 0.7;
      const atmo = (1 - S.haze * hz * hz * (3 - 2 * hz)) * (1 - S.vig * clamp01((Math.hypot(vx, vy) - 0.55) / 0.6));
      list[i] = {
        x: xr * Wd, y: yr * Hd,                                       // 위쪽(하늘 높은 곳)이 살짝 더 촘촘
        size: r * (glint ? 22 : L.sz) * dpr,                          // 스프라이트 그리기 크기 (코어가 반경 r이 되게)
        a: (glint ? 0.85 : L.a[0] + mag * (L.a[1] - L.a[0])) * atmo,
        amp: glint ? 0.35 : 0.2 + amp * 0.55,                         // 반짝임 깊이 (알파 1-amp..1)
        w: TAU / (S.period[0] + per * (S.period[1] - S.period[0])),
        ph: ph * TAU,
        px: L.px * dpr, fx: -L.flow * dpr, dv: L.dive,                // 층별 패럴랙스·흐름·dive 배율 (css px → device px)
        near: li === 2,
        img: sp[glint ? 1 : 0][tr < 0.72 ? 0 : tr < 0.9 ? 1 : 2],   // 색: 흰 72% · 청백 18% · 웜 10%
        glint,
      };
    }
    buildNebula();
  }

  // 성운 2~3덩이를 저해상 오프스크린에 1회 렌더 (가장자리 여유 margin = 드리프트 이동분)
  function buildNebula() {
    neb = null;
    const N = S.nebula;
    if (!N.on) return;
    const m = N.margin, k = N.scale * dpr;
    const c = document.createElement('canvas');
    c.width = Math.ceil((w + m * 2) * k); c.height = Math.ceil((h + m * 2) * k);
    const g = c.getContext('2d'), rand = mulberry32(S.seed + 7);
    g.scale(k, k); g.translate(m, m);
    // [중심 x, y (화면 비율), 반경 x, y (화면 비율), 기울기(rad), 색, 알파] — 네이비 위 라벤더·코랄 소량
    const blobs = [[0.2, 0.3, 0.36, 0.2, -0.4, '128, 116, 240', 0.17], [0.52, 0.14, 0.4, 0.14, 0.12, '78, 112, 232', 0.12],
      [0.82, 0.58, 0.32, 0.2, 0.5, '255, 128, 142', 0.095]];
    for (const [bx, by, rx, ry, rot, rgb, a] of blobs) {
      for (let j = 0; j < 4; j++) {             // 덩이마다 작은 로브 4개를 겹쳐 덩어리진 볼륨을 만든다 (첫 로브 = 큰 본체)
        const big = j === 0, q = big ? 1 : 0.35 + rand() * 0.35;
        g.save();
        g.translate((bx + (big ? 0 : (rand() - 0.5) * rx * 1.1)) * w, (by + (big ? 0 : (rand() - 0.5) * ry * 1.1)) * h);
        g.rotate(rot + (rand() - 0.5) * 0.5);
        g.scale(rx * w * q, ry * h * q);
        const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1), aa = a * (big ? 1 : 0.8);
        rg.addColorStop(0, `rgba(${rgb}, ${aa})`); rg.addColorStop(0.35, `rgba(${rgb}, ${aa * 0.55})`);
        rg.addColorStop(0.7, `rgba(${rgb}, ${aa * 0.14})`); rg.addColorStop(1, `rgba(${rgb}, 0)`);
        g.fillStyle = rg; g.fillRect(-1, -1, 2, 2);
        g.restore();
      }
    }
    neb = c;
  }

  const wrap = (v, pad, size) => { const r = size + pad * 2; return ((v + pad) % r + r) % r - pad; };

  function draw(t, dive) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, el.width, el.height);
    const Wd = el.width, Hd = el.height;
    const fp = still ? 0 : flow.progress;                 // 카드 흐름 진행값 — 층별 속도로 별이 흐른다 (정지 모드는 0)
    if (neb) {                                            // 성운: 가장 먼 층 — 별보다 한참 느리게
      const N = S.nebula, m = N.margin * dpr;
      const dr = still ? 0 : Math.sin(t * TAU / N.period) * N.driftPx, dr2 = still ? 0 : Math.cos(t * TAU / (N.period * 1.37)) * N.driftPx * 0.6;
      const nx = (par.x * N.px + dr + Math.sin(fp * 0.3) * N.flow) * dpr, ny = (par.y * N.px * 0.6 + dr2) * dpr + dive * 0.12;
      ctx.drawImage(neb, -m + nx, -m + ny, Wd + m * 2, Hd + m * 2);
    }
    const fy = S.flowY, K = S.streak.len;
    for (const s of list) {
      const k = still ? 1 : 1 - s.amp * (0.5 + 0.5 * Math.sin(t * s.w + s.ph));
      let D = s.glint && !still ? s.size * (0.8 + 0.2 * k) : s.size;   // 글린트는 빛살 길이도 같이 숨쉰다
      const x = wrap(s.x + par.x * s.px + fp * s.fx, D, Wd), y = wrap(s.y + par.y * s.px * 0.6 + dive * s.dv + fp * s.fx * fy, D, Hd);
      ctx.globalAlpha = s.a * k;
      if (s.near && sk > 0.01 && !s.glint) {                           // 스트릭: 가까운 층 점만 가로로 짧게 늘어난다
        const W = D * (1 + sk * K);
        ctx.drawImage(s.img, x - W / 2, y - D / 2, W, D);
      } else ctx.drawImage(s.img, x - D / 2, y - D / 2, D, D);
    }
    if (met.t >= 0) {
      const M = S.meteor, p = met.t / M.dur;
      const L = Math.hypot(w, h) * dpr * M.len;
      const hx = met.x + met.c * L * 1.6 * p, hy = met.y + met.s * L * 1.6 * p;   // 머리 위치
      const tl = L * Math.min(1, p * 2.5);                                         // 꼬리는 출발 직후 빠르게 자란다
      ctx.globalAlpha = Math.sin(Math.PI * p) * 0.8;
      ctx.setTransform(met.c, met.s, -met.s, met.c, hx, hy);
      const th = 5 * dpr;                                                          // 스프라이트 8px 중 선 2px → 두께 ≈1.25 css px
      ctx.drawImage(sp[2], -tl, -th / 2, tl, th);
    }
  }

  return {
    setOn(v) {
      if (!ctx || v === on) return;
      on = v;
      el.hidden = !v;
      if (!v) { el.width = el.height = 0; list = []; neb = null; return; }   // 비트맵 해제 — 다른 테마에선 메모리·그리기 0
      if (!sp) makeSprites();
      last = -1; met.t = -1;
      if (view.w > 1) { build(); draw(0, 0); }   // 첫 layout 전이면 resize()가 채운다
    },
    resize() {
      if (!on || view.w <= 1) return;
      build(); draw(0, 0);
    },
    update(ms) {
      if (!on || !list.length) return;
      // reduced·lowfx 진입/해제 → 다시 배치(lowfx는 개수 절반)하고 정지 프레임 1장
      if ((reduced || root.hasAttribute('data-lowfx')) !== still) { build(); draw(0, 0); last = -1; return; }
      if (still || ms - last < 1000 / S.fps - 4) return;
      const dt = last < 0 ? 0 : Math.min(0.1, (ms - last) / 1000);
      last = ms;
      par.x += (pointer.nx - par.x) * approach(2.5, dt);
      par.y += (pointer.ny - par.y) * approach(2.5, dt);
      // 스트릭 세기: 휠을 세게 굴릴 때만 (속도가 from을 넘는 만큼), 빠르게 붙고 부드럽게 빠진다
      const sT = S.streak.len > 0 ? clamp01((Math.abs(flow.vel) / CONFIG.flow.velSat - S.streak.from) / 0.6) : 0;
      sk += (sT - sk) * approach(sT > sk ? 14 : 5, dt);
      // dive 인트로: 후광·분할면과 같은 배경 패럴랙스(안착 전엔 위로 밀려 있다 내려온다)
      const dive = introKind === 'dive' ? -diveK * CONFIG.intro.dive.parallax * view.h * dpr : 0;
      // 유성: 드물게 하나. 화면 위쪽 절반에서 출발해 오른쪽 아래(또는 왼쪽 아래)로
      const M = S.meteor;
      if (met.t < 0) {
        met.wait -= dt;
        if (met.wait <= 0) {
          const rand = Math.random, a = deg(18 + rand() * 22), dir = rand() < 0.5 ? 1 : -1;
          met.c = Math.cos(a) * dir; met.s = Math.sin(a);
          met.x = (0.15 + rand() * 0.7) * w * dpr; met.y = rand() * 0.4 * h * dpr;
          met.t = 0;
        }
      } else if ((met.t += dt) > M.dur) {
        met.t = -1; met.wait = M.every[0] + Math.random() * (M.every[1] - M.every[0]);
      }
      draw(ms / 1000, dive);
    },
  };
})();

/* ================= 배경 테마 · 밝게/어둡게 · 입체감 ================= */
// THEMES[theme][bg] 한 짝 + DEPTH_MODES[depth]로 CSS 변수(:root 인라인 — 스타일시트의 기본값·data-bg 블록보다 우선) · 셰이더 색을 한 번에 바꾼다.
// gl 생성 전이면 CSS만, 생성 후 다시 호출된다. 배경은 전부 정적 — 매 프레임 바뀌는 값 없음
const hex3 = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const rgbOf = (h) => hex3(h).map((v) => Math.round(v * 255)).join(', ');
const toVec = (v) => (Array.isArray(v) ? v : hex3(v));
// 사용자가 고른 밝게/어둡게 — night처럼 bg가 고정된 테마(THEMES[].only)에선 look.bg만 덮이고 이 값은 남아, 다른 테마로 가면 복귀한다
let bgWant = look.bg;
function applyLook(theme = look.theme, bg = look.bg, depth = look.depth) {
  look.theme = Object.hasOwn(THEMES, theme) ? theme : CONFIG.theme;
  const T = THEMES[look.theme];
  look.bg = T.only ?? (bg === 'dark' ? 'dark' : 'light');
  look.depth = depthKey(depth);
  const dark = look.bg === 'dark';
  const M = T[look.bg];
  const on = DEPTH_MODES[look.depth], D = M.depth;
  const root = document.documentElement;
  root.dataset.bg = look.bg;
  root.dataset.theme = look.theme;
  // CSS 훅 html[data-look="ink"|"pearl"] (가장자리 빛줄기·코너 틀 등) — 잉크·펄 테마를 고르면 자동으로 따라간다. 그 외 테마는 속성 없음
  if (look.theme === 'ink' || look.theme === 'pearl') root.dataset.look = look.theme; else delete root.dataset.look;
  root.dataset.depth = look.depth;
  const vars = {
    '--bg': M.bg, '--glow': M.glow, '--ink': M.ink,
    '--tint': dark ? '255, 255, 255' : rgbOf(M.ink),          // 패널 선·흐린 글자 기준 (라이트 = 잉크)
    // split 테마: 회전하는 투톤 면(.bg-split i)이 바닥, 비네트·glow는 그 위 덮개(--split-over)로 — 회전하지 않는다
    '--hero-paint': M.split ? 'none' : M.paint.join(', '),
    '--split-bg': M.split ? splitFace(...M.split.c) : null,
    '--split-over': M.split ? M.paint.join(', ') : null,
    '--u-shadow-c': M.shadow.slice(0, 3).join(', '), '--u-shadow-a': String(M.shadow[3]),
    '--grain-o': String(M.grain),
    // 다크 유리 바탕 + 블러 없는 경로의 불투명 면(= 흰 10% over 바탕을 미리 합성). 라이트는 스타일시트 기본값
    '--glass-base': dark ? M.glass : null,
    '--panel-solid': dark ? `rgb(${M.glass.split(',').map((v) => Math.round(+v * 0.9 + 25.5)).join(', ')})` : null,
  };
  for (const [k, v] of Object.entries(vars)) {
    if (v == null) root.style.removeProperty(k);
    else root.style.setProperty(k, v);
  }
  halo.k = M.haloK ?? 1;
  // 투톤 회전 면을 쓰는 테마가 split 말고도 생겼다(pearl) — 스타일시트는 [data-theme="split"]에만 .bg-split을 켜므로 인라인으로 보강
  // (CSS 쪽에서 선택자를 넓히면 이 줄은 지워도 된다)
  splitEl.parentElement.style.display = M.split && look.theme !== 'split' ? 'block' : '';
  splitFx.on = !!M.split;
  splitFx.base = M.split?.a ?? 10;
  splitFx.written = NaN;                  // 다음 프레임에 현재 각도로 다시 쓴다
  stars.setOn(!!M.stars);                 // 밤하늘 별 레이어 (다른 테마 = 숨김·비트맵 해제·그리기 정지)
  gl?.setBg({
    base: toVec(M.base ?? M.bg), line: toVec(M.line), glowK: M.glowK, uLift: M.uLift, uBounce: M.uBounce, uRim: M.uRim, uNight: M.uNight,
    fog: toVec(M.fog), fogK: M.fogK,
    grid: on.grid ? D.grid : null,
    // 격자·사선: 기본 격자와 같은 색·알파. split = 분할선 기본각(이후 frame이 추종), 그 외 = 고정각
    gridFx: on.gridFx ? { grid: D.grid, tiltDeg: M.split ? M.split.a : CONFIG.gridFx.tilt.deg } : null,
  }, dark);
  dirty = true; kick();
}
const applyBg = (bg) => { bgWant = bg; applyLook(look.theme, bg); };   // 밝게/어둡게만 바꿀 때 (고정 테마에선 기억만, 적용은 only)
applyLook();
applyFill(look.fill);

// 정적 텍스처 타일 2장을 canvas로 1회 생성 → blob URL을 :root 변수로 (애니메이션 없음, 외부 파일 없음)
//   --grain : 128px 모노 노이즈. 픽셀마다 흰/검 + 알파 = 편차 → 어떤 배경 위에서도 평균 밝기가 그대로다 (.hero::before, 불투명도는 테마별 --grain-o)
//   --brush : 512×128 가로 헤어라인 결 (metal 배경 레이어). 줄마다 밝기 편차 + 정수 주기 sin 변조라 가로로 이음매 없이 반복
function makeTile(w, h, fill) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const ctx = cv.getContext('2d');
  if (!ctx) return Promise.resolve(null);
  const img = ctx.createImageData(w, h);
  fill(img.data, w, h);
  ctx.putImageData(img, 0, 0);
  return new Promise((res) => cv.toBlob((b) => res(b ? URL.createObjectURL(b) : null), 'image/png'));
}
{
  const rand = mulberry32(7);
  const setUrl = (name) => (url) => { if (url) document.documentElement.style.setProperty(name, `url("${url}")`); };
  // 타일은 128 * DPR(최대 3) px로 생성, CSS가 128px로 표시 → 고DPR에서도 입자가 물리 픽셀 1:1로 선명
  const gpx = 128 * Math.min(3, Math.max(1, Math.ceil(devicePixelRatio || 1)));
  makeTile(gpx, gpx, (d) => {
    for (let i = 0; i < d.length; i += 4) {
      const v = rand();
      d[i] = d[i + 1] = d[i + 2] = v > 0.5 ? 255 : 0;
      d[i + 3] = Math.abs(v - 0.5) * 2 * 255;
    }
  }).then(setUrl('--grain'));
  makeTile(512, 128, (d, w, h) => {
    for (let y = 0; y < h; y++) {
      const r = rand() * 2 - 1, k = 1 + Math.floor(rand() * 3), ph = rand() * TAU;
      for (let x = 0; x < w; x++) {
        const a = r * (0.55 + 0.45 * Math.sin((TAU * k * x) / w + ph));
        const i = (y * w + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = a > 0 ? 255 : 0;
        d[i + 3] = Math.abs(a) * 0.06 * 255;   // 최대 알파 6% — '아주 미세한' 결
      }
    }
  }).then(setUrl('--brush'));
}

/* ================= 시안 비교 패널 (검토용 — CONFIG.devPanel) =================
   카드 이탈 fx · U 크롬 톤을 새로고침 없이 전환 + '효과 미리보기'(진행값을 한 번 크게 밀기).
   선택은 URL(?fill= ?fx= ?chrome= ?theme= ?bg= ?depth= ?intro=)에 replaceState로 동기화 → 새로고침해도 유지.
   시안 확정 후엔 이 블록(스타일 포함)을 통째로 지우면 된다. */
function mountDevPanel() {
  const GROUPS = [
    { key: 'fill', label: '공간', opts: [['none', '기본'], ['void', '비우기'], ['light', '빛']] },   // 테마와 독립 (CONFIG.fill)
    { key: 'fx', label: '카드 이탈 효과', opts: [['none', '기본 휘어짐'], ['led', '전광판 픽셀']] },
    { key: 'chrome', label: 'U 크롬', opts: [['D', '순한'], ['C', '다크 글로시'], ['Q', '클리어 유리'], ['T', '아이스 유리'], ['G', '브랜드 크롬'], ['H', '브랜드 캔디']] },
    { key: 'theme', label: '배경 테마', opts: THEME_LABELS },
    { key: 'bg', label: '배경', opts: [['light', '밝게'], ['dark', '어둡게']] },
    { key: 'depth', label: '입체감', opts: DEPTH_LABELS },
    { key: 'intro', label: '인트로', opts: [['spiral', '나선'], ['dive', '카메라 다이브'], ['melt', '크롬 맺힘']] },
  ];
  const css = document.createElement('style');
  css.textContent = `
    .dp { position: absolute; z-index: 10; left: max(16px, env(safe-area-inset-left)); bottom: max(16px, env(safe-area-inset-bottom));
      width: 236px; padding: 10px; border-radius: 14px; font-size: 11.5px; line-height: 1.2; color: var(--ink);
      --dp-bg: rgba(255, 255, 255, .66); --dp-chip: rgba(18, 21, 42, .06); --dp-chip-h: rgba(18, 21, 42, .12); --dp-edge: rgba(18, 21, 42, .08);
      background: var(--dp-bg); -webkit-backdrop-filter: blur(14px) saturate(1.3); backdrop-filter: blur(14px) saturate(1.3);
      box-shadow: 0 0 0 1px var(--dp-edge), 0 10px 30px -12px rgba(0, 0, 0, .3); touch-action: manipulation; cursor: default; }
    :root[data-bg="dark"] .dp { --dp-bg: rgba(22, 26, 40, .62); --dp-chip: rgba(255, 255, 255, .08); --dp-chip-h: rgba(255, 255, 255, .16); --dp-edge: rgba(255, 255, 255, .1); }
    .dp[data-folded] { width: auto; padding: 6px 6px 6px 12px; }
    .dp__head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .dp__title { font-weight: 700; letter-spacing: .02em; opacity: .55; }
    .dp__fold { width: 22px; height: 22px; border: 0; border-radius: 50%; background: var(--dp-chip); color: inherit; font: inherit; font-size: 13px; cursor: pointer; }
    .dp__body { display: grid; gap: 10px; margin-top: 8px; }
    .dp[data-folded] .dp__body { display: none; }
    .dp__label { display: block; margin-bottom: 5px; font-weight: 600; opacity: .55; }
    .dp__opts { display: flex; flex-wrap: wrap; gap: 4px; }
    .dp__opt { padding: 5px 8px; border: 0; border-radius: 999px; background: var(--dp-chip); color: inherit; font: inherit; cursor: pointer;
      transition: background-color .2s var(--ease), color .2s var(--ease); }
    .dp__opt:hover { background: var(--dp-chip-h); }
    .dp__opt[aria-checked="true"] { background: var(--ink); color: var(--bg); }
    .dp__opt[aria-disabled="true"] { opacity: .4; }
    .dp__go { padding: 7px 10px; border: 0; border-radius: 9px; background: #ff3d7f; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .dp__go:active { transform: translateY(1px); }
    .dp button:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--ink); }
    @media (prefers-reduced-motion: reduce) { .dp__opt { transition: none; } }`;
  document.head.append(css);

  const panel = document.createElement('aside');
  panel.className = 'dp';
  panel.setAttribute('aria-label', '시안 비교');
  panel.innerHTML = `
    <div class="dp__head"><span class="dp__title">시안 비교</span>
      <button class="dp__fold" type="button" aria-expanded="true" aria-controls="dp-body" aria-label="패널 접기">–</button></div>
    <div class="dp__body" id="dp-body">
      ${GROUPS.map((g) => `<div><span class="dp__label" id="dp-${g.key}">${g.label}</span>
        <div class="dp__opts" role="radiogroup" aria-labelledby="dp-${g.key}" data-group="${g.key}">
          ${g.opts.map(([v, l]) => `<button class="dp__opt" type="button" role="radio" data-value="${v}">${l}</button>`).join('')}
        </div></div>`).join('')}
      <button class="dp__go" type="button" data-preview>효과 미리보기</button>
    </div>`;
  hero.append(panel);

  // 패널 위 입력이 캔버스(휠=카드 흐름, 드래그, 카드 클릭/탭, 자석)로 새지 않게
  for (const t of ['wheel', 'pointerdown', 'pointermove', 'click', 'touchstart', 'touchmove', 'touchend']) {
    panel.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
  }
  panel.addEventListener('pointerenter', leaveLight);

  const apply = {
    fill: applyFill,
    fx: (v) => { look.fx = v; gl?.setFx(v); },
    chrome: (v) => { look.chrome = v; gl?.setChrome(v); },
    theme: (v) => applyLook(v, bgWant),   // night → 어둡게 고정, 벗어나면 사용자가 고른 bg로 복귀
    bg: applyBg,
    depth: (v) => applyLook(look.theme, look.bg, v),
    intro: (v) => replayIntro(v),
  };
  function syncUrl() {
    const u = new URL(location.href);
    u.searchParams.delete('look');   // 룩 프리셋 제거 — 예전 링크의 ?look= 는 지운다 (잉크·펄은 테마로 고른다)
    if (look.fill === 'none') u.searchParams.delete('fill'); else u.searchParams.set('fill', look.fill);
    u.searchParams.set('fx', look.fx);
    u.searchParams.delete('contact');   // 접촉광 선택지 제거(스페큘러 고정) — 예전 링크의 ?contact= 는 지운다
    u.searchParams.set('chrome', look.chrome.toLowerCase());
    u.searchParams.set('theme', look.theme);
    u.searchParams.set('bg', look.bg);
    u.searchParams.set('depth', look.depth);   // '+'는 %2B로 인코딩된다
    u.searchParams.set('intro', look.intro);
    history.replaceState(history.state, '', u);
  }
  function render(group) {
    const key = group.dataset.group, val = look[key];
    const only = key === 'bg' ? THEMES[look.theme].only : null;   // bg 고정 테마(night)면 반대쪽 칩을 비활성 표시
    for (const b of group.querySelectorAll('[role="radio"]')) {
      const on = b.dataset.value === val;
      b.setAttribute('aria-checked', String(on));
      b.tabIndex = on ? 0 : -1;   // 로빙 tabindex — 그룹당 Tab 정지 1회
      if (only && b.dataset.value !== only) b.setAttribute('aria-disabled', 'true'); else b.removeAttribute('aria-disabled');
    }
  }
  function select(group, btn) {
    apply[group.dataset.group](btn.dataset.value);
    for (const g of groups) render(g);   // 테마가 bg를 바꿀 수 있어(night) 전 그룹을 다시 표시
    syncUrl();
    dirty = true; kick();
  }
  const groups = panel.querySelectorAll('[role="radiogroup"]');
  for (const group of groups) {
    render(group);
    group.addEventListener('click', (e) => { const b = e.target.closest('[role="radio"]'); if (b) select(group, b); });
    group.addEventListener('keydown', (e) => {
      const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
      if (!step) return;
      e.preventDefault();
      const all = [...group.querySelectorAll('[role="radio"]')];
      const next = all[(all.indexOf(document.activeElement) + step + all.length) % all.length];
      select(group, next);
      next.focus();
    });
  }

  // 효과 미리보기: 휠을 세게 굴린 것처럼 진행값을 한 번 크게 민다 → 카드가 위로 흘러 빠지며 선택한 효과가 보인다
  panel.querySelector('[data-preview]').addEventListener('click', () => {
    flow.target += 0.35;
    dirty = true; kick();
  });

  const fold = panel.querySelector('.dp__fold');
  fold.addEventListener('click', () => {
    const open = panel.toggleAttribute('data-folded') === false;
    fold.setAttribute('aria-expanded', String(open));
    fold.setAttribute('aria-label', open ? '패널 접기' : '패널 펼치기');
    fold.textContent = open ? '–' : '+';
  });
}
if (CONFIG.devPanel) mountDevPanel();

/* ================= 인트로 리플레이 (비교 패널에서 모드를 고르면 처음부터 다시) ================= */
function replayIntro(mode = look.intro) {
  look.intro = INTRO_MODES.includes(mode) ? mode : look.intro;
  setIntroKind();
  if (!gl) return;
  gl.resetIntro();
  introT = 0; introRate = 1; introRush = false; introHold = false; uReadyAt = 0;
  if (!reduced) {
    if (introKind === 'dive') setUi(false);   // 글래스 UI도 다시 숨겼다 안착 때 등장
    else setUi(true);
  }
  splitFx.written = NaN;   // 배경 패럴랙스 값을 현재 모드 기준으로 다시 쓴다
  dirty = true; kick();
}

/* ================= 시작 ================= */
if (reduced) stage.style.opacity = '0'; // 0.4s 페이드 시작점 (깜빡임 방지)
layout();
kick();

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const withTimeout = (pr, ms) => Promise.race([pr, new Promise((_, rej) => setTimeout(() => rej(new Error('three import timeout')), ms))]);
// 카드 이미지 선요청: three 모듈 import와 병렬로 받아 두면 TextureLoader가 이미지 메모리 캐시에서 바로 꺼낸다.
// crossOrigin은 TextureLoader 기본값('anonymous')과 맞춰야 캐시 키(CORS 모드)가 같아 재요청이 없다. 배열은 GC 방지용으로 쥐고 있는다
const prefetchedImgs = [...new Set(CARDS.map((c) => c.img).filter(Boolean))].map((src) => {
  const im = new Image(); im.crossOrigin = 'anonymous'; im.decoding = 'async'; im.src = src; return im;
});
withTimeout(import(THREE_URL), 8000)
  .then(async (THREE) => {
    try { gl = createChromeU(THREE); } catch (err) { gl = null; throw err; }
    gl.resize();
    applyLook();
    // 셰이더 컴파일(최대 readyWaitMs) + 카드 텍스처 준비(최대 texWaitMs) 후 인트로 시작 — 빈 회색 카드가 펼쳐지지 않게.
    // 컴파일이 시간 안에 안 끝나도 시작한다 (첫 프레임에 동기 컴파일로 끊길 수는 있어도 화면이 영영 비는 것보다 낫다)
    await Promise.race([gl.ready, wait(CONFIG.intro.readyWaitMs)]);
    await Promise.race([gl.texReady, wait(CONFIG.intro.texWaitMs)]);
    setIntroKind();
    introT = 0; uReadyAt = 0; introHold = false;
    dirty = true;
    kick();
  })
  .catch((err) => { setUi(true); console.warn('[시안 A] three/WebGL 실패 — 정적 카드 그리드로 폴백합니다.', err); showFallback(); });
