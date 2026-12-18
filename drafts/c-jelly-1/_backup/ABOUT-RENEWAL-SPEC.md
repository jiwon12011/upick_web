# About 리뉴얼 확정 스펙 (team-lead 결정, 2026-12-18)

사용자 요구: 세련됨 · 모션 강화 · 색 덜 튀게 · 핵심가치 SVG 제대로 · 연혁 날짜를 잇는 선+모션 · 파트너 카테고리 없이 3줄 지그재그 무한 캐러셀 · 서브페이지 오른쪽 위치 표시 네비.
기준선 백업: drafts/c-jelly-1/_backup/about-before-renewal/

## 파일 소유 (한 파일 = 수정자 한 명)
- developer: about.html, css/about.css, js/about.js, 새 js/subnav.js, 새 css/subnav.css, js/subpage.js(import 한 줄), portfolio/projects/vote.html(subnav.css link 한 줄)
- motion-engineer: 새 js/about-motion.js, 새 css/about-motion.css. developer 인계 후 about.html의 `.ab-hero` 내부와 `[data-ab-icon]` 내부 SVG만 편집 (+ about.html에 link/script 1회 추가)

## 훅 계약
- `[data-ab-hero]` 히어로 루트 / `[data-ab-hero-word]` 워드마크 글자(또는 단어) span
- `[data-ab-icon="passion|proactive|creative|challenge"]` 아이콘 슬롯
- `[data-ab-tl-line]` 연혁 세로 진행선 / `[data-ab-tl-node]` 연도 노드 (상태 클래스: is-active / is-past)
- `[data-subnav][data-subnav-label="..."]` 사이드 레일 대상 섹션
- 기존 `.ab-rv`, `[data-ab-stagger]` 유지. 단 GSAP로 연출하는 요소엔 `.ab-rv` 금지(이중 애니메이션 방지)

## 1. 충돌 결정
1. 히어로: B안(타이포 중심) 기본. A안(젤리 U) = `?hero=u` 토글(team-memory/patterns/query-toggle-ab.md). 두 마크업 공존, `html.is-hero-u`일 때 하나 display:none, localStorage는 클릭 시에만 저장. A안은 기존 U 톤다운 + 좌7/우5 레이아웃만, U 기울기 MAX 9→13.
2. 강조 그라데이션: `--ab-grad: linear-gradient(90deg, #7B63D9, #5B8FD9)` 하나. 브랜드 오렌지·핑크 그라데이션은 About에서 제거. 히어로와 연혁 진행선에만 사용.
3. 아이콘: Passion=불꽃+불씨 / Proactive=↗화살+출발점 원 / Creative=전구+빛줄기3 / Challenge=산 두 개+깃발. viewBox 0 0 32 32, 표시 28px, stroke 2, #7B63D9 단색, round cap/join, 포인트 면 1곳만 흰색 .7 채움. 칩 56px 원, 흰 .6 + 1px #E6E2F2. 아이스 채움 없음.
4. 연혁: 왼쪽 sticky 연도 nav(.ab-tl__nav/.ab-tl__pill) 제거, 연도를 선 위 노드로 흡수.
5. 파트너 로고 원색 기본. `?logos=mono` 토글(기본 꺼짐): grayscale + opacity .6, 호버 원색.
6. 핵심가치 카드 2×2 (≥768 2열, 미만 1열).

## 2. 토큰 (about.css)
bg #FFFFFF · bg-alt #F7F6FB · ice #EEF3FA · lav #ECE8F8 · ink #1F1B2E · ink-sub #5B5870 · ink-mute #8A87A0(장식만) · border #E6E2F2 · accent #7B63D9 · accent-soft #EFEBFC · --ab-grad 위.
젤리 radial 피치·핑크 제거, `.ab-sec--jelly` 핑크 계열 제거.
타이포: B안 서브 H1 clamp(20px,1.6vw,26px) 600 ink-sub / A안 h1 clamp(40px,4.6vw,76px) 700 ls -.035em lh1.12 / h2 clamp(28px,2.8vw,44px) 700 ls -.03em / lead clamp(15px,1.18vw,18px) lh1.7 ink-sub.
eyebrow 13px 600 ls .14em 대문자 accent, 앞에 16×1 선(#CFC8EC). 섹션 세로 패딩 clamp(64px,8.33vw,128px). 구분선 전부 #DDD6F3 1px (검정 금지).

## 3. 히어로 B안
- 워드마크 `AHEAD KOREA`: clamp(72px,14vw,220px), 800, ls -.04em, lh .9, 색 --ab-grad(background-clip:text, background-size 200%). 글자마다 span + `[data-ab-hero-word]`, 마스크용 overflow 래퍼. h1에 원문 전체(스크린리더), 글자 span 쪽 aria-hidden.
- 서브 "팬들을 위해, 팬들과 함께 성장하는" (서브 H1 크기). 바로가기 칩 유지, 톤다운(흰 바탕·border·ink-sub).
- 진입: 글자별 아래→위 마스크 리빌, stagger .035s, 글자당 .7s, expo.out, 전체 ≤1.1s. 서브·칩 .25s 뒤 opacity + y12.
- 스크롤 scrub(히어로 영역 내): AHEAD x 0→−8vw, KOREA 0→+8vw, 그라데이션 background-position 0→100%. ≤767은 ±4vw.
- 모바일: 상단 nav+20px, 하단 48px, 좌우 20px, min-height min(100svh,640px), 워드마크 2줄(AHEAD / KOREA).

## 4. 핵심가치
- 그리드 max 1040px, 2×2, gap 24, 패딩 40/36(모바일 28/24), radius 28.
- 면: Passion #E4DDFA · Proactive #D6E6F7 · Creative #E6E0F5 · Challenge #D9ECEA + 1px #E6E2F2. 제목 ink, 본문 #433F58.
- 등장: 카드 stagger 후 아이콘 stroke-dashoffset 드로우 .9s(아이콘 간 .12s) → 포인트 면 fade-in.
- 호버(fine pointer만, transform만): 불꽃 일렁임 / 화살 ↗ 4px 이동 후 복귀 / 빛줄기 깜빡 / 깃발 펄럭.

## 5. 연혁
- 단일 컬럼. 왼쪽 세로선 + 각 연도 노드, 노드 오른쪽에 연도 clamp(28px,2.6vw,40px) tabular-nums, 아래 월 항목.
- 트랙 2px #DDD6F3. 진행선 --ab-grad 세로, scaleY scrub(origin top). 끝에 8px accent 헤드 점.
- 노드 12px: 미도달 흰 면 + #DDD6F3 테두리, 연도 #B6B1CC / 활성 accent 채움, scale 1.15, 6px 링(.18) 퍼짐 1회, 연도 ink / 지남 accent 채움, 링 없음, 연도 ink-sub.
- 헤드가 노드에 닿으면 상태 변경. 월 항목 x16 + opacity, stagger .06s.
- NOW 알약: 2026 옆, accent-soft 바탕 + accent 글자. 링 맥동 2.4s(opacity만), reduced-motion이면 없음.

## 6. 파트너 캐러셀 (developer, CSS keyframes, GSAP 없음)
- 카테고리 제거. 3줄 모두 로고 20종, 줄마다 시작 순서 shift 0/7/14. 트랙 2벌 복제 translateX(0→-50%). 첫 벌만 `ul`(스크린리더), 복제본 aria-hidden="true" + inert.
- 셀: 높이 clamp(64px,6.4vw,92px), 폭 높이×2.1, gap clamp(10px,.97vw,14px), 흰 바탕, 1px border, r14, 약한 그림자(0 6px 16px -12px rgb(80 64 140/.2)). 글래스 없음.
- 로고: max-height 56%, max-width 72%, object-fit contain 단일 규칙. 정방형만 data-shape="square" → 68%. --r/--k 폐기. 검은 바탕 로고(골드메달리스트)는 radius 4px 박스 유지. jtbc는 .jpg.
- 움직임: 1줄 왼쪽 64s / 2줄 오른쪽 76s + 반 칸 오프셋(지그재그) / 3줄 왼쪽 88s, linear infinite. 모바일 셀 56×118, 주기 ×1.4.
- 양끝 mask-image 페이드 8%/92% (모바일 6/94), -webkit- 병기.
- 일시정지: hover, focus-within, 화면 밖(IO) → animation-play-state paused.
- reduced-motion: 애니메이션 없이 줄바꿈 그리드, 복제본 숨김.
- 이미지: 복제본 loading="lazy", decoding="async". 줄 컨테이너 contain: paint.

## 7. 공통 사이드 레일 .sub-rail (js/subnav.js + css/subnav.css)
- 대상 `[data-subnav][data-subnav-label]`. About: 소개(히어로)·핵심가치·연혁·언론보도·파트너십. 대상 2개 미만이면 생성 안 함.
- fixed, right max(16px,1.39vw), 세로 중앙, z-index 40. `<nav class="sub-rail" aria-label="페이지 내 위치"><ol><li><a href="#id">`.
- 도트 8px, 간격 14px, 히트 24px. 비활성 #CFC8EC, 활성 accent 8×22 세로 필(높이 전환 .35s). 라벨은 hover/focus 때만 왼쪽 툴팁(흰 바탕, ink, 12px, 600, r999, padding 4px 10px).
- 현재 위치: IntersectionObserver rootMargin "-45% 0px -50% 0px", aria-current="true". scroll 리스너 추가 금지.
- 숨김: ≤767px, html.is-download-visible 상태(.c-store와 같은 규칙).
- 섹션 오른쪽 패딩 ≥56px 확인. 키보드 포커스 링 보이게.

## 8. 공통 규칙
- reduced-motion이면 about-motion.js는 GSAP를 import하지 않고 모든 요소 최종 상태.
- GSAP + ScrollTrigger 3.12.7, 메인과 같은 jsdelivr ESM URL로 동적 import. Lenis 없음.
- 모바일 애니메이션은 transform/opacity만.
- window scroll 리스너는 subpage.js 1개만.
