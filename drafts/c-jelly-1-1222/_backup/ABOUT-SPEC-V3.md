# About 3차 확정 스펙 (team-lead 결정, 2026-12-18)

사용자: "어바웃 꼭 파란색이어야 하나?" / 히어로 기본(B) 좋음 / 캐러셀 교차형이 좋음 / "서브페이지가 좀 더 길었으면, 각 내용이 더 다양한 모션으로 눈길을 끌게".
이전 스펙: ABOUT-RENEWAL-SPEC.md (유지되는 결정: 핵심가치 2×2, 연혁 sticky 제거, 핀 최대 1개, 히어로 글자 JS 비의존).
2차 상태 백업: _backup/about-v2/

## 0. 결정
1. 순서: 히어로 → A 숫자 → 핵심가치 → 연혁 → B 서비스 흐름(핀) → C 리워드 갤러리 → 언론 → 파트너 → D 회사정보+CTA
2. 숫자 3개 3열(≥768 3열 + 세로 구분선 --ab-rule, 390 1열 가로 행: 오브제 왼쪽·숫자 오른쪽)
3. 핵심가치 2×2 유지
4. 서비스 흐름 4단계 핀(상단 단계 라벨 4개 + 진행바 4구간)
5. 연혁 sticky 제거 유지
6. blur 동시 최대 2개: 레일 + 갤러리 글래스 대표 카드 1장. 갤러리 블롭은 radial(블러 없음). `.c-nav`가 이미 backdrop-filter면 레일 blur 끄고 불투명 rgb(255 253 251/.92).
7. 언론: 커서 추적 썸네일 보류(실제 기사 올 때). 지금은 3열 카드 + 호버 화살표 4px + 행/카드 구분선 왼→오 draw.
8. 갤러리: 모든 폭 가로 스크롤 스냅 트랙(핀 아님). 1440 카드 320px·4:5·r28 + 이전/다음 버튼, 390 78vw(최대 300px) 스냅. 트랙 앞에 글래스 대표 카드 1장.

## 1. 토글 (team-memory/patterns/query-toggle-ab.md)
- 톤: 기본 웜 / `?tone=cool` → html[data-tone=cool]이 변수만 덮어씀(cool = 2차 값 그대로)
- 히어로: 기본 B / `?hero=u`
- 캐러셀: 기본 교차형 / `?marquee=brick` (예전 `alt` 저장값·쿼리도 수용, 저장은 클릭 시에만)
- 로고: 기본 원색 / `?logos=mono`

## 2. 웜 토큰 (변수명 유지, 값만)
bg #FFFDFB · bg-alt #FAF4EE · ice #FCEFE8 · lav #F2EBF5 · ink #2A2220 · ink-sub #6B5F5A · ink-mute #A0928E(장식만) · border #EDE3DC · rule(연혁선·구분선) #E9DDE6 · accent #D1558A(면·점·선 전용) · accent-ink #A9355A(색 글자 전부) · accent-soft #FCE9E4
grad: linear-gradient(90deg, #D96A45, #D1558A, #8F72D0) — 워드마크, 연혁 진행선, CTA 버튼, 레일 활성만.
아이콘 stroke #C4506F · 노드 미도달 #DCC6D2 / 지남 텍스트 #BFB2B4 · 레일 활성 #D1558A / 비활성 #DCC6D2
shadow: 0 1px 2px rgb(42 34 32/.05), 0 18px 40px -28px rgb(150 80 70/.30)
핵심가치 카드: Passion 피치 #FBE3D4 · Proactive 라벤더 #E7DFF6 · Creative 버터 #F5EACB · Challenge 로즈 #F8DCE3 (비슷한 색 대각, 1열에서도 인접 구분)
면적: 바탕 ~70% / 파스텔 ≤25% / 진한 색 ≤5%. 대비: 본문 4.5:1, 큰 글자·아이콘 3:1.
하드코딩 색 0개(전부 토큰). cool 토글에서도 SVG·모션 색 깨지지 않게.
⚠ 히어로 워드마크가 크니 qa가 "튐" 판정 → 튀면 그라데이션 채도 한 단계 낮춤.

## 3. 배경 리듬
1 히어로 흰 + 피치·라벤더 radial .35(블러 없음) / 2 숫자 크림 / 3 핵심가치 흰 / 4 연혁 크림 / 5 흐름 파스텔 띠 ice→lav / 6 갤러리 흰 + 글래스 / 7 언론 흰 + 위 hairline / 8 파트너 크림 / 9 CTA 파스텔 띠 lav→ice
섹션 패딩 --ab-pad-y 유지, 같은 면이 이어지면 간격 한쪽만. h2 clamp(28px,3.2vw,44px) lh1.25. 컨테이너 max 1200px.
새 섹션 모두 data-subnav + data-subnav-label: 숫자 / 서비스 흐름 / 리워드 / 문의.
페이지 길이 목표 ~1.8배.

## 4. 섹션별 (한 섹션 = 한 모션 언어)
### A 숫자 (출처: index.html .c-stat, 라벨은 메인 문구 그대로)
- 13M+ (보조 12,093,953명) · 328K+ (보조 328,745명) · 147개국 — 라벨은 메인의 실제 라벨(누적 가입자 / 평균 MAU / 유저 국가)을 확인해 그대로.
- 오브제: img/stats/lightstick.webp, heart.webp, globe.webp (640×640).
- 모션: 자릿수 오도미터 롤 0.9s cubic-bezier(.2,.8,.2,1), 자릿수 시차 .08s. 오브제 y 24→0 + rotate -6°→0. 진입 1회.
- 접근성: 실제 숫자 텍스트(sr)는 DOM에, 롤 자릿수는 aria-hidden(메인 .c-stat__sr 패턴). JS 없을 때 최종 숫자 보임.
- 390 1열 가로 행, 숫자 36px / 768 3열 숫자 40px / 1440 3열 + 세로선, 숫자 56px, 라벨 15px.

### 핵심가치 / 연혁: 기존 모션 유지, 토큰 색만.

### B 서비스 흐름 (핀, 페이지 유일)
- 4단계 "(예시)": 01 투표 – 좋아하는 아티스트에게 한 표를 보냅니다. / 02 집계 – 전 세계 팬들의 표가 실시간으로 쌓입니다. / 03 리워드 – 1위의 응원이 도심 전광판 광고로 돌아옵니다. / 04 팬 인증 – 내 한 표가 걸린 순간을 인증합니다.
- 이미지: assets/img/screen-vote.webp(모바일 screen-vote-360.webp), screen-win.webp(-360), billboard-900.webp, assets/reel/ 1장. 집계 숫자는 메인 .ps-row__count 값(58,705,287 등) 재사용 가능.
- 좌: 번호·제목·문구 / 우: 목업.
- ≥1024 핀: end "+=300%"(약 300vh), 단계당 75vh. 목업 clip-path inset(0 0 100% 0)→inset(0) .6s power3.out, 번호 yPercent 100→0, 지난 단계 opacity .25, 상단 단계 라벨 4개 + 진행바 4구간 scrub.
- ≤1023 핀 해제: 세로 스택, 단계마다 clip 리빌 1회.
- reduced-motion: 4단계 정적 세로 나열.

### C 리워드 갤러리
- assets/reel/: seoul-yeongdeungpo, nyc-times-square, tokyo-unica, paris-citadium, shanghai-nanjing, jakarta-meta, ph-gcc (실제 확장자 확인). 캡션 = 파일명 추정 도시·장소 + "(예시)".
- eyebrow Rewards / h2 "팬들의 한 표가 도시를 밝힙니다" / lead "서울에서 뉴욕까지, 투표가 광고로 걸렸습니다."
- 트랙: 가로 스크롤 스냅(scroll-snap), 1440 카드 320px 4:5 r28 + 이전/다음 버튼(aria-label), 768 280px, 390 78vw 최대 300px. 트랙 키보드 스크롤 가능(tabindex=0 + aria-label, 또는 버튼).
- 트랙 앞 글래스 대표 카드 1장: backdrop-filter blur(16px)(모바일 8px), 배경 rgb(255 253 251/.55), 1px rgb(255 255 255/.6), 이너 하이라이트. 뒤 코랄·로즈·라벤더 radial 블롭 opacity .5.
- 모션: 진입 clip-path 와이프 .9s 시차 .1s + 내부 이미지 scale 1.15→1. 트랙 스크롤 시 내부 이미지 패럴랙스 x ±8%(모바일 ±4%) — 트랙 scroll 이벤트가 아니라 rAF/quickTo 하나로.
- reduced-motion: 전부 최종, 패럴랙스 없음.

### 언론: 3열 카드(768 2열, 390 1열 리스트), 카드 리빌 + 구분선 왼→오 draw + 호버 화살표 4px.

### 파트너: 교차형 기본.

### D 회사정보 + CTA
- eyebrow Contact / h2 "함께 판을 만들어요" / 버튼: 제휴·광고 문의(mailto:help.upick@gmail.com) · 앱 받기(메인 .c-get__btn href).
- 회사 정보: 메인 푸터 사업자 정보 요약(dl).
- 레이아웃: 1440 7:5 그리드, 768 2열, 390 1열 + 버튼 풀폭 52px. CTA 버튼 = grad 필(이 섹션의 강조 1개).
- 모션: h2 마스크 리빌 / 버튼(fine pointer만) 마그네틱 반경 90px 최대 12px gsap.quickTo .4s power3 + 호버 시 버튼 글자 위로 스왑 / 모바일 탭 scale .97.

## 5. 공통
- reduced-motion이면 GSAP import 안 함, 전부 최종 상태.
- 반복 애니메이션 화면 밖 정지(IO). ScrollTrigger.refresh 1회.
- 마그네틱·패럴랙스는 rAF/quickTo 하나.
- 공통 window scroll 리스너는 subpage.js 1개, 페이지 전용 ScrollTrigger만 예외.
- 히어로 글자 JS 비의존(CSS keyframes).
- 이미지: webp + width/height + loading="lazy" + decoding="async". 첫 화면 밖은 fetchpriority 없음.

## 6. 소유
- developer: about.html(히어로 내부·아이콘 내부 제외), about.css, about.js, subnav.*, 이 스펙 파일. 마크업 인계 후 about.html 수정 금지.
- motion-engineer: about-motion.js/.css, 히어로 내부, 아이콘 내부(+ 인계 후 새 섹션 내부에 모션용 래퍼가 꼭 필요하면 developer와 합의).
