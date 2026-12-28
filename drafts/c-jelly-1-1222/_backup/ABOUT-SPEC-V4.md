# About V4 사양 (designer, 2026-12-18) — 핵심가치 CSS 3D 카드 · 히어로 새 안

기존 코드 사실:
- `.ab-rv` 등장은 개별 `translate` 속성(about.css) → `transform`은 틸트에 써도 충돌 없음.
- `.ab-card:hover`가 `transform: translateY(-4px)` 사용 → 핵심가치 카드에선 `translate: 0 -4px`로 옮겨 틸트와 합침.
- 히어로 키프레임은 `[data-ab-hero-word]` transform 사용, `.ab-hero__ch`는 background-clip:text. 텍스트 숨김 JS 없음.

## A) 핵심가치 카드 (HTML 그대로, CSS + 소량 JS)
- `.ab-values__list`: `perspective:1100px; perspective-origin:50% 40%`. `li`: `transform-style:preserve-3d`.
- 레이어:
  - L0 `li` 면 Z0: `--face` 그라데이션 + 테두리 + 그림자
  - L1 `li::before` Z -18px 판(두께): `color-mix(in srgb, var(--face) 82%, var(--ab-shade))`, `inset:6px -6px -8px 6px`, radius 동일
  - L2 `.ab-value__icon` Z +28px, SVG는 칩 위 +10px
  - L3 텍스트 `__no` +16 / `__title` +12 / `__desc` +6px (15px 초과 금지: 글자 번짐)
- `backface-visibility:hidden`, `will-change:transform`은 hover 중에만.
- 아이콘 칩(56px 원):
  - 배경 `radial-gradient(circle at 32% 26%, color-mix(in srgb, var(--ab-surface) 85%, var(--face)), color-mix(in srgb, var(--face) 70%, var(--ab-surface)) 62%, color-mix(in srgb, var(--face) 78%, var(--ab-shade)))`
  - 그림자 `inset 0 1px 0 color-mix(surface 70%, transparent), inset 0 -3px 6px -2px color-mix(shade 18%, transparent), 0 10px 18px -8px color-mix(shade 38%, transparent)`
  - SVG `filter: drop-shadow(0 2px 0 color-mix(in srgb, var(--ab-icon-stroke) 28%, transparent))`, `translateZ(10px)`
- 면 `linear-gradient(160deg, color-mix(face 88%, surface), var(--face) 55%, color-mix(face 90%, shade))`. 어둡게 섞는 비율 최대 10%.
- 테두리 `color-mix(face 70%, border)`.
- 그림자: 정지 `0 1px 2px color-mix(ink 6%), 0 24px 36px -26px color-mix(shade 38%)`, hover `0 36px 48px -28px color-mix(shade 48%)`.
- 틸트: `(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)`에서만.
  - ±7°, pointermove → li에 `--rx/--ry`, rAF로 묶음, pointerleave에서 0 복귀
  - `transform: rotateX(var(--rx,0deg)) rotateY(var(--ry,0deg)); transition: transform .5s cubic-bezier(.16,1,.3,1), box-shadow .3s`, 추적 중 `.12s linear`
  - hover 시 L1 -18→-26px, 칩 +28→+40px (시차)
- 기존 아이콘 hover 마이크로 모션 유지.
- 터치: 틸트 없이 정적 깊이(필요하면 rotateX(2deg) 고정). reduced-motion: 틸트 JS 미부착, transition none, 정적 깊이 유지. backdrop-filter 미사용.
- 반응형:

  | 폭 | 레이아웃 | L1 inset | 칩 | perspective |
  |---|---|---|---|---|
  | 1440 | 2×2, gap 24, max 1040 | 6/-6/-8/6 | 56 | 1100 |
  | 768 | 2×2 | 5/-5/-7/5 | 52 | 900 |
  | 390 | 1열, gap 28 | 4/-4/-6/4 | 48 | 700 |

- cool 톤: 토큰 자동 전환. cool에서만 L1 혼합 82%→88%.
- 대비: 라벤더·로즈 카드 하단 desc 4.5:1 실측. 부족하면 desc를 `--ab-ink`로.
- 흰 요소는 칩 inset 1px 하이라이트 하나뿐(거절된 "흰 선/광택"과 다름, 거슬리면 제거).

## B) 히어로 새 안 (`?hero=` 쿼리, 읽기만, 저장 안 함)
- head 인라인 스크립트에서 `html[data-hero=…]`. CSS는 전부 그 범위 안. 쿼리가 없으면 픽셀 동일. HTML 변경 없음.

### `?hero=stack` (추천): 깊이 쌓인 워드마크
- `.ab-hero__line`에 drop-shadow 압출: `filter: drop-shadow(0 1px 0 color-mix(g2 55%, ink)) drop-shadow(0 2px 0 …60%) drop-shadow(0 3px 0 …65%) drop-shadow(0 18px 22px color-mix(shade 28%, transparent))`
  - 1440: 3~4px + `0 18px 22px`
  - 390: 2px + `0 10px 14px`
- `.ab-hero__mark`: `perspective:1200px; preserve-3d`. AHEAD는 Z0, KOREA는 `translateZ(-60px) scale(1.05)`, 그림자 70%.
- 모션:
  - 등장은 기존 키프레임 그대로
  - 기존 scrub ±8vw에 KOREA rotateX 0→-6°, translateZ -60→-120 추가
  - 포인터 틸트 ±4°는 fine pointer에서만
  - 터치/reduced는 틸트 없음
- 압출이 `.ab-hero__mask` overflow에 잘리는지 QA 확인.

### `?hero=ribbon-depth` (대안): 겹친 두 줄
- AHEAD 앞, `--ab-grad` 그대로.
- KOREA 뒤:
  - 색 `color-mix(in srgb, var(--ab-g2) 38%, var(--ab-bg))`
  - 줄 간격 .9em → .7em
  - `translateZ(-80px) scale(1.08)`
- scrub에 translateZ 시차만 추가.

## 검수 포인트
- qa:
  - desc 대비
  - 390 가로 스크롤
  - stack 390 압출 잘림
  - 쿼리 없을 때 히어로 동일
  - reduced-motion
- perf:
  - drop-shadow 4단이 scrub 중 재래스터되는 비용(비싸면 pseudo 한 장으로 대체)
  - preserve-3d 레이어 수
