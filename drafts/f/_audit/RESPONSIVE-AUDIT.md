# UPICK 시안 C(c-jelly-1) — 전 페이지 반응형·타이포·간격 진단

- 진단일: 2026-12-23 · 역할: designer + qa-reviewer · **코드 수정 없음(진단만)**
- 대상: `http://localhost:8095/drafts/c-jelly-1/` — index · about · vote · portfolio · projects · award-detail(`?type=collab&id=heart-of-woman`, `?id=apan-2026`) · terms · privacy
- 폭: 1920×1080 · 1440×900 · 1280×800 · 1024×768 · 768×1024 · 390×844 · 360×780 (390/360은 isMobile+touch)
- 방법: headless Chrome(puppeteer-core) 스크립트로 각 폭 로드 → 끝까지 스크롤(리빌 트리거) → `getComputedStyle`·`getBoundingClientRect`·Range로 줄 수/마지막 줄 폭 측정. 스크립트: `_audit/tools/audit.js`(측정), `summ.py`(표 출력), `vp.js`(스크롤 위치별 뷰포트 캡처)
- 스크린샷: `_audit/shots/{page}-{width}.png`(풀페이지), `_audit/shots/index-scroll/vp-index-{w}.jpg`(메인은 스크롤 연출 때문에 풀페이지가 실제와 달라 뷰포트 단위 몽타주로 대체), `award-detail-collab-*.png` / `award-detail-apan-*.png`, `vote-card-label-{1440,390}.png`
- ✅ **12/23 서브페이지 1차 처리 완료 — 항목별 결과는 맨 아래 §7.** 메인 항목은 '메인 정리 때'.
- ⚠️ **index.html은 다른 팀원이 수정 중** — 메인 항목엔 `[작업중]` 표시. 히어로 폰트 교체·리본·UPLAY·WINNER·푸터 개편 요청이 걸린 영역은 값이 바뀔 수 있으니 수정 후 재측정 권장.

---

## 0. 한눈 요약

| 구분 | 결과 |
|---|---|
| 가로 스크롤 (scrollWidth > innerWidth) | **전 페이지·전 폭 0건** ✅ |
| 이미지/영상 종횡비 왜곡(object-fit:fill + 비율 3% 이상 차이) | **0건** ✅ |
| JS 에러 | **projects.html 1건**(스크롤 시 매번) ❌ |
| P1 깨짐 | **2건** |
| P2 눈에 띄는 불일치 | **14건** |
| P3 다듬기 | **10건** |
| 선택(요청 외 디자인 제안) | 3건 — 맨 끝에 따로 |

가장 큰 구조적 원인 2개:
1. **768~1023 태블릿 구간 "골짜기"** — 대부분 크기가 `clamp(min, Nvw, max)` + `≤767 모바일 오버라이드` 구조라, 768에서 vw 값이 바닥(min)에 붙고 모바일 오버라이드는 안 받는다. 그래서 **768이 390보다 글자가 작은** 역전이 메인 히어로·vote·portfolio에서 반복된다.
2. **메인(`--s-*`)과 서브(`--ab-*`)가 다른 토큰 체계** — 섹션 여백·eyebrow·제목→설명 간격이 페이지마다 미묘하게 다르다(모바일 68 vs 96px, 1920 160 vs 200px). §5 공통 토큰 하나로 묶으면 대부분 같이 풀린다.

---

## 1. P1 — 깨짐 (바로 보이는 문제)

### P1-1. projects.html 스크롤 시 JS 에러 (전 폭)
- 위치: `js/showcase/page.js:409` — `reveal(node.querySelector('img'), …)`
- 증상: `TypeError: Cannot read properties of null (reading 'animate')`. Collaboration의 `.sc-story--folder`(Heart of Woman)는 커버가 `<img>` 없는 div라 `querySelector('img')`가 null. 에러가 IntersectionObserver 콜백 for 루프를 끊어서, **같은 배치에 들어온 다른 요소들의 리빌도 건너뛴다**(fill:backwards라 내용은 보이지만 연출이 빠짐).
- 제안: `reveal`을 null-safe로 — `const reveal=(el,from,delay=0)=>el?.animate(…)`. 또는 `node.querySelector('img, .sc-folder-cover')`로 커버 div에도 같은 clip 리빌을 준다(권장: Heart of Woman 카드도 연출을 받음).

### P1-2. vote 투표 카드 — 배너 글자가 카드 가장자리에 붙어 잘려 보임 (전 폭)
- 선택자: `.poll-banner .vote-art-label` (`css/vote.css:50`)
- 실측: 두 줄로 넘어가는 라벨(`ENDING FAIRY IDOL · FINAL`, `DECEMBER MONTHLY PICK`, `POSITION MATCH · RAPPER`)은 **좌우 여백 0px**(1440: 라벨 폭 580 = 카드 폭 580, 390: 350 = 350), `text-align:start`라 왼쪽 끝에 딱 붙음. 한 줄 라벨은 가운데 정렬처럼 보여서 카드끼리 정렬도 들쭉날쭉. 두 줄일 때 `line-height:1.5`라 줄 사이가 크게 벌어짐.
- 증거: `shots/vote-card-label-1440.png`, `vote-card-label-390.png`, `vote-1440.png`
- 제안:
  ```css
  .poll-banner{padding-inline:8%}
  .vote-art-label{text-align:center;line-height:1.02;text-wrap:balance;
    font-size:clamp(26px, 1rem + 2.6vw, 64px)}   /* 1440 ≈ 53, 390 ≈ 26 */
  ```

---

## 2. P2 — 눈에 띄는 불일치

| # | 페이지 | 폭 | 선택자 | 현재값 | 제안값 |
|---|---|---|---|---|---|
| P2-1 | index `[작업중]` | 768 | `.c-hero__title` | **25px**(390에선 33px, 1024 33px) → 태블릿이 폰보다 작음. 히어로 위아래 빈 공간도 큼 | `font-size: clamp(30px, 1.1rem + 2.6vw, 64px)` (390≈28→30, 768≈38, 1440≈55, 1920≈64). ※ 폰트 교체 요청 영역이라 교체 후 같은 식 적용 |
| P2-2 | index `[작업중]` | 1440·1280·1024·768·360 | `.c-step__title`(MONTHLY PICK / 1PICK) | 폭 380px 고정(1440·1280 동일) → `1PICK`이 둘째 줄에 고아. 768은 220px라 3줄 | 제목 박스 `width:auto; max-width:none` 또는 `min-width:max-content`, 슬래시 앞뒤 `white-space:nowrap`로 "MONTHLY PICK" / "1PICK" 덩어리 유지. 360은 `font-size:22px` |
| P2-3 | index `[작업중]` | 390·360 | `.c-step__title` | 24px — 같은 페이지 `.c-sec__title`(32/30px)보다 한 단계 작아 스텝 제목 위계가 약함 | `clamp(26px, 1.2rem + 1.6vw, 64px)` → 390≈26 (섹션 h2보다 살짝 작게 유지) |
| P2-4 | index | 전 폭 | `.c-reel__tile-caption`, `small` | **font-family: Arial**(button이 폰트를 상속 안 함) → 사이트 유일의 Arial | `.c-reel__tile{font:inherit}` 또는 `font-family:var(--font-body)` |
| P2-5 | index·about·vote·portfolio·projects | 390·360 | `.c-sec__lead`(-0.04em) · `.ab-hero__sub`(-0.04) · `.vote-intro p`(-0.04) · `.sc-copy`(-0.045) | 한글 16~20px 본문/리드에 자간 -0.04em → 모바일에서 글자가 뭉침 | ≤20px 한글: **-0.01em**, 21~32px: -0.02em, 33px+: -0.03em (§5 규칙) |
| P2-6 | portfolio | 390·360 | `.portfolio-feature .feature-caption h2` (`showcase.css:222,224`) | `white-space:nowrap` + `clamp(15px,4.15vw,30px)` → **h2가 16/15px**(본문과 같은 크기) | 모바일에서 `white-space:normal; text-wrap:balance; font-size:clamp(24px, 6.4vw, 30px)` — 두 줄 허용 |
| P2-7 | vote | 390·360·768·1024 | `.place-total` 10~11px · `.poll-state` 11 · `.poll-lead span` 10~11 · `.poll-summary span` 11~12 · `.place-rank` 11 | 실데이터(득표수·기간·상태)가 12px 미만 | 메타 최소 **12px**, 상태칩·순위칩 **12px/700**. `.place-total{font-size:max(12px,.81em)}` 식으로 하한만 추가 |
| P2-8 | vote | 768 vs 390 | `.vote-filter button` 13 vs 14 · `.poll-summary strong` 17 vs 20 · `#months` 13 vs 16 · `.place strong` 13 vs 14 | 태블릿이 폰보다 작음(`--v` 하한 14px × em 배수) | `.vote-page{--v:clamp(15px, .8rem + .35vw, 22px)}` — 768≈15.5, 1440≈18 로 하한만 올림 |
| P2-9 | projects | 전 폭(특히 ≤1024) | `.award-card__label` 11px · `.sc-folder-period span` 11 · `.sc-folder-copy small` 12 | 라벨류 11px | 하한 12px, 대문자 라벨이면 자간 .08em 유지 |
| P2-10 | vote·portfolio·projects | 768(태블릿 세로) | `.vote-hero` / `.sc-hero` `min-height:94svh` | 768×1024에서 히어로가 963px, 콘텐츠는 세로 가운데 → 위아래 약 250px씩 빈 띠 | `@media (min-width:768px) and (max-width:1023px){ min-height:auto; padding-block: calc(var(--nav-top) + var(--nav-h) + 56px) 72px }` |
| P2-11 | 메인 vs 서브 | 390·360 | `.c-sec`(68px) vs `.ab-sec`(96px) | 같은 사이트인데 섹션 상하 여백 차이 28px. 서브페이지 모바일이 휑함(about 390 문서 길이 6259 > 768의 6046) | 공통 `--sec-y` (§5) — 390≈72 |
| P2-12 | 메인 vs 서브 | 1920 | `.c-sec`(160) vs `.ab-sec`(200, `--ab-unit` 스케일) | 1920에서 서브만 25% 더 벌어짐 | 상한 160으로 통일(§5) |
| P2-13 | 전 페이지 `[푸터 작업중]` | 390·360 | `.upf2-menu a`, `.upf2-policy a` 높이 18px, `.upf2-mail` 14px | 터치 타깃 44px 미달 | `a{display:inline-flex;align-items:center;min-height:44px}`(시각 크기 그대로, 줄 간격은 `gap:0 20px`로) — 메일은 요청대로 축소·숨김 이동 시 같이 처리 |
| P2-14 | award-detail `?type=collab` | 전 폭 | `.award-detail h1` 58px/**lh 1.5**/ls 0, 본문 섹션 없음 | 다른 페이지 h1·h2는 lh 1.04~1.28·ls -0.035~-0.045인데 혼자 느슨함. 1440에서 커버 아래 ~220px 빈 공간 후 푸터 | `h1{line-height:1.1;letter-spacing:-.04em;margin:.4em 0 .6em}`; 콘텐츠 없을 땐 `ab-sec` 하단 여백을 `--sec-y`의 0.6배로. (APAN 상세 `.ad-title` 1.04/-0.045가 기준값으로 적당) |

---

## 3. P3 — 다듬기

| # | 페이지 | 폭 | 선택자 | 현재 | 제안 |
|---|---|---|---|---|---|
| P3-1 | about | 1024 | `.ab-value__desc` | 2줄 중 마지막 줄이 29~54px(한 단어 고아) | `text-wrap:balance` 또는 1024~1279에서 `font-size:14px` |
| P3-2 | index `[작업중]` | 768 | `.c-step--win .c-step__desc` | 3줄, 마지막 줄 67px | `text-wrap:balance` |
| P3-3 | portfolio | 390·360 | `.sc-info strong` | 20px, 3~4줄(긴 영문 캠페인명) | `font-size:17px; line-height:1.4; -webkit-line-clamp:3` |
| P3-4 | index | 전 폭 | `.c-get__title` | ls **-0.065em**(가장 좁음) | -0.045em (한글 굵은 디스플레이 한계선) |
| P3-5 | 전 페이지 | — | eyebrow 자간 | index reel/get `.14em` · breath `.08em` · 서브 섹션 eyebrow `-.005em`(소문자) · award-detail `.14em` · legal `.02em` | 대문자 eyebrow는 **.12em 하나로**, 서브의 "● 이름" 소문자형은 0 유지(의도된 별도 스타일) |
| P3-6 | 메인 vs 서브 | 1440 | 섹션 머리 간격 | eyebrow→h2: 메인 17px / 서브 20px · h2→lead: 메인 17 / 서브 16, 390: 12/14 · 12/17 | §5 `--head-gap-1`, `--head-gap-2`로 통일 |
| P3-7 | projects | 1440 | `#thanks` | 섹션 843px 중 카드 아래 빈 공간이 큼(하단 160 패딩 + 캐러셀 여유) | 하단만 `calc(var(--sec-y) * .7)` |
| P3-8 | projects | 390 | `#thanks .sc-between` | 제목이 좌측 정렬(+화살표), 다른 섹션 제목은 가운데 | 모바일은 제목 가운데 + 화살표를 캐러셀 아래로(또는 반대로 전 섹션 좌측 정렬 — 둘 중 하나로 통일) |
| P3-9 | terms·privacy | 390 | `.lg-tabs a` 34px · `.lg-toc__list a` 31px · `.lg-end a` 14px | 44px 미만 | `min-height:44px`(패딩으로) |
| P3-10 | footer `[작업중]` | 1024 | `.upf2-nav .upf2-policy` | 정책 링크가 다음 줄로 떨어지면서 왼쪽 세로 구분선만 남음 | 줄바꿈되는 폭에선 `border-left:0; padding-left:0`(현재 ≤767만 처리) |

참고(문제 아님): `award-detail.html?type=collab`을 id 없이 열면 "프로젝트 정보를 찾을 수 없습니다"가 뜨지만, projects의 실제 링크는 `&id=heart-of-woman`을 붙이므로 정상. 메인 히어로 `New world created…`가 390에서 단어 간격이 벌어져 보이는 프레임은 글자 등장 연출 도중 캡처 — 폰트 교체 후 재확인 필요.

---

## 4. 실측표

### 4-1. 타이포 스케일 (font-size px / line-height 배수 / letter-spacing em)

| 역할 | 페이지·선택자 | 1920 | 1440 | 1280 | 1024 | 768 | 390 | 360 |
|---|---|---|---|---|---|---|---|---|
| 히어로 디스플레이 | about `.ab-hero__mark` / vote `#monthly-title` / portfolio `.sc-mark` | 183/.9 | 144 | 128 | 102 | **77** | 59 | 54 |
| 〃 | projects `.sc-mark` | 148/.98 | 117 | 104 | 83 | **62** | 57 | 52 |
| 메인 히어로 카피 `[작업중]` | index `.c-hero__title` (Plus Jakarta) | 60/1.05/-.025 | 46 | 41 | 33 | **25** ❌ | 33 | 30 |
| 히어로 h1(작은 제목) | `.ab-hero__eyebrow`(투표 Vote 등) | 56/1.2/-.055 | 43 (3줄❗) | 38 | 31 | 30 | 30 | 30 |
| 히어로 서브카피 | `.sc-copy`·`.vote-intro p`·`.ab-hero__sub` | 37/1.4/-.04~-.045 | 28 | 25 | 20 | 20 | 17 | 16 |
| 섹션 h2 | index `.c-sec__title` | 70/1.08/-.035 | 56 | 50 | 40 | 36 | 32 | 30 |
| 〃 | 서브 `.ab-h2` | 70/1.28/-.035 | 56 | 50 | 40 | 32 | 32 | 32 |
| 스텝 제목 `[작업중]` | index `.c-step__title` | 64/1.1/-.02 | 48 (2줄) | 43 (2줄) | 34 | 32 (3줄) | **24** | 24 |
| 상세 h1 | award `.ad-title` | — | 63/1.04/-.045 | — | — | — | 36 | — |
| 〃 | collab `.award-detail h1` | 76/**1.5/0** | 58 | 51 | 41 | 32 | 32 | 32 |
| 상세 h2 | award `.ad-head__title` | — | 36/1.2/-.035 | — | — | — | 26 | — |
| 카드 제목 h3 | about `.ab-value__title` | 48/1.05/-.04 | 38 | 34 | 30 | 30 | 34 | 34 |
| 〃 | vote `.poll-summary strong` | 32/1.5/-.04 | 26 | 23 | 20 | **17** | 20 | 20 |
| 〃 | portfolio `.sc-info strong` | 30/1.5/-.019 | 24 | 22 | 20 | 20 | 20 (3~4줄) | 20 |
| 〃 | projects `.award-card__info strong` | 20/1.25 | 15 | 15 | 15 | 15 | 15 | 15 |
| 리드 | index `.c-sec__lead` | 28/1.55/**-.04** | 21 | 19 | 16 | 16 | 16 | 16 |
| 〃 | 서브 `.ab-lead` | 22/1.65/-.01 | 18 | 16 | 16 | 16 | 16 | 16 |
| 본문 | index `.c-step__desc` | 29/1.55/0 | 22 | 22 | 18 | 18 | 15 | 15 |
| 〃 | legal `.lg-sec p` | 16/1.8 | 16 | 16 | 16 | 16 | 16/1.75 | 16 |
| eyebrow | index `.c-sec__eyebrow` | 21/1.2/.14 | 16 | 14 | 13 | 13 | 13 | 13 |
| 〃 | 서브 `.ab-sec .ab-eyebrow` | 20/1.2/-.005 | 16 | 15 | 15 | 15 | 15 | 15 |
| 메타·캡션 | vote `.place-total` | 17 | 13 | 12 | **11** | **11** | **11** | **10** |
| 〃 | vote `.poll-state` | 18 | 15 | 13 | **11** | **11** | **11** | **11** |
| 〃 | projects `.award-card__label` | 16/.08 | 13 | 12 | **11** | **11** | **11** | **11** |
| 〃 | index `.c-reel__tile-caption` (**Arial**) | 15 | 13 | 12 | 12 | 12 | 14 | 14 |
| 푸터 법정 문구 `[작업중]` | `.upf2-legal` | 16/1.6 | 12 | 12 | 12 | 12 | 12/1.55 | 12 |

관찰: 1440↔1920은 대부분 1.25배로 매끄럽다(about의 `--ab-unit`, 메인의 `--vw`가 잘 작동). 문제는 **768 골짜기**와 **12px 미만 메타**, **한글 본문 자간 -0.04em**에 몰려 있다. 한글 본문 행간은 전부 1.5 이상 ✅(legal 1.75~1.8, 리드 1.55~1.65).

### 4-2. 섹션 상하 여백 (padding-top / bottom, px)

| 섹션 | 1920 | 1440 | 1280 | 1024 | 768 | 390 | 360 |
|---|---|---|---|---|---|---|---|
| index `.c-sec`(reel·get) | 160 | 144 | 128 | 102 | 96 | reel 64/48 · get 68 | 〃 |
| index `.c-reward` `[작업중]` | 80/72 | 72/58 | 64/51 | 51/41 | 40 | 24/0 | 〃 |
| 서브 `.ab-sec` | **200** | 160 | 142 | 114 | 96 | **96** | **96** |
| projects `#collab` | 120 | 108 | 96 | 77 | 64 | 64 | 64 |
| 서브 히어로 상단 (`.sc-hero` 등) | 209 | 158 | 141 | 130 | 130 | 95 | 95 |
| 서브 히어로 하단 | 96 | 80 | 71 | 57 | 56 | 62~74 | 〃 |
| legal `.lg-body` | 64/140 | — | — | — | — | — | — |
| 푸터 높이 `[작업중]` | 685 | 547 | 511 | 505 | **629** | 557 | 553 |

섹션 머리 간격(eyebrow→h2 / h2→lead, px): index 1440 17/17 · 768 12/12 · 390 12/12 — 서브 1440 20/16 · 768 20/17 · 390 14/17.

### 4-3. 비율·오버플로·겹침
- 가로 오버플로: 0건(전 페이지 × 7폭, `scrollWidth === innerWidth`).
- 종횡비 왜곡: 0건. 영상 썸네일·포스터·폰 목업 모두 `object-fit:cover` 또는 고유비율 유지.
- 화면 밖 요소: 없음(장식 요소는 overflow:clip 조상 안).
- 메인 다운로드(1440, `[작업중]`): 폰 목업·앱 아이콘이 고정 내비 위로 지나가는 프레임 있음 — 연출 의도로 보이며 깨짐 아님. 다운로드 우측 이미지 교체 요청 영역이라 교체 후 재확인.

### 4-4. 터치 타깃(<44px, 390 기준)
- 푸터 링크 18px·메일 14px(전 페이지) — P2-13
- legal 탭 34 · 목차 31 · 맨위로/전환 링크 14 — P3-9
- about 미리보기 스위치(라인/지구본/↻) 35px — 시안 비교용 UI라 제외
- index 폰 목업 안 하트 버튼 24px — 데모 목업이라 제외

---

## 5. 사이트 공통 토큰 제안 (구현팀 일괄 적용용)

`style.css`의 `:root`(또는 `../shared/base.css`)에 한 번 선언하고, `--s-*`(sections.css)·`--ab-*`(about.css)·showcase/vote/legal의 개별 clamp를 이 토큰으로 치환. 값은 **360~1920 사이에서 연속**이라 768~1023 골짜기가 생기지 않는다(브레이크포인트 오버라이드 불필요).

```css
:root{
  /* ── 타이포 스케일 (360 → 1440 → 1920) ── */
  --fs-display: clamp(52px, 1.6rem + 8.4vw, 183px);   /* 히어로 마크. 390≈58 768≈90 1440≈147 1920≈183 (세로 짧은 창은 기존처럼 min(…, 20vh) 병행) */
  --fs-h1:      clamp(34px, 1.3rem + 3vw, 72px);      /* 상세 h1·메인 다운로드 제목. 390≈33→34 768≈44 1440≈64 1920≈72 */
  --fs-h2:      clamp(30px, 1.2rem + 2.6vw, 70px);    /* 섹션 h2. 390≈30 768≈39 1024≈46 1440≈56 1920≈69 */
  --fs-h3:      clamp(18px, .85rem + .75vw, 28px);    /* 카드 제목. 390≈18 768≈19.4 1440≈24.4 1920≈28 */
  --fs-lead:    clamp(16px, .9rem + .4vw, 22px);      /* 리드·히어로 서브. 390≈16 1440≈20.2 1920≈22 */
  --fs-body:    16px;                                  /* 본문 고정(legal 포함) */
  --fs-small:   clamp(13px, .76rem + .15vw, 15px);    /* 메타(기간·득표수). 하한 13 */
  --fs-label:   clamp(12px, .7rem + .12vw, 14px);     /* 상태칩·순위칩·eyebrow 대문자 — 하한 12 (이 아래 금지) */

  /* ── 행간 ── */
  --lh-display: .92;  --lh-h1: 1.06;  --lh-h2: 1.18;  /* 한글 h2는 1.25 */
  --lh-h3: 1.3;  --lh-lead: 1.6;  --lh-body: 1.7;  --lh-small: 1.5;

  /* ── 섹션 간격 ── */
  --sec-y:      clamp(72px, 2.8rem + 6.85vw, 160px);  /* 390≈72 768≈98 1024≈115 1440≈144 1920≈160(상한) — 메인·서브 공용 */
  --sec-y-tight: calc(var(--sec-y) * .66);            /* #collab 등 작은 섹션 · 콘텐츠 짧은 상세 */
  --gutter:     clamp(20px, .6rem + 2.2vw, 56px);     /* 좌우 여백. 390≈20 1440≈41 1920≈52 */
  --head-gap-1: clamp(12px, .5rem + .55vw, 20px);     /* eyebrow → h2 */
  --head-gap-2: clamp(12px, .5rem + .6vw, 20px);      /* h2 → lead */
  --head-gap-3: clamp(32px, 1.25rem + 3vw, 80px);     /* 섹션 머리 → 콘텐츠. 390≈32 768≈43 1440≈63 1920≈78 */
}
```

### 자간 규칙 (한 줄 요약: **크면 좁게, 작으면 0, 대문자는 넓게**)
| 대상 | letter-spacing |
|---|---|
| 영문/숫자 디스플레이 ≥ 64px | -0.045em ~ -0.056em (현행 유지) |
| 영문 제목 32~63px | -0.035em |
| **한글 제목** 24~63px | -0.025em ~ -0.03em |
| 한글 굵은 디스플레이(800+) | 최소 -0.045em (현재 -0.065 금지) |
| **한글 본문·리드 ≤ 20px** | **-0.01em** (최대 -0.02em) — 현재 -0.04 다수 |
| 21~32px 한글 카피 | -0.02em |
| 대문자 라벨·eyebrow | +0.12em 단일 값 |
| 숫자(득표수·기간·카운트) | 0 + `font-variant-numeric: tabular-nums` |

### 적용 순서 제안
1. 토큰 선언 → `.c-sec`·`.ab-sec` 패딩을 `var(--sec-y) var(--gutter)`로(P2-11·12 해결).
2. `.c-sec__title`·`.ab-h2`·`.vote-head h2` → `--fs-h2` (+ 한글이면 `--lh-h2` 1.25).
3. 메타/라벨 하한 12~13px 일괄(P2-7·9) — `max(12px, …)`만 덧대는 최소 변경으로도 가능.
4. 한글 본문 자간 -0.01em 일괄(P2-5).
5. P1 2건은 토큰과 무관하게 즉시 수정.
6. `[작업중]` 메인 영역은 팀원 수정 병합 후 같은 스크립트(`_audit/tools/audit.js`)로 재측정.

---

## 6. 선택 (요청 외 디자인 제안 — 결정은 사용자/팀장)
- **[선택] 태블릿(768~1023) 전용 레이아웃**: 지금은 데스크톱 2열을 그대로 좁힌 형태라 서브 히어로가 작아 보인다. 이 구간만 히어로를 1열(타이틀 위, 아트 아래)로 쌓으면 디스플레이 글자를 90px대로 키울 여유가 생긴다.
- **[선택] vote 배너 라벨**: 플레이스홀더 컬러 카드의 라벨을 글래스 칩(반투명 흰 면 + 1px 하이라이트) 위에 올리면, 이미지 배너(포지션어워즈 등)와 섞여 있을 때 톤이 덜 튄다.
- **[선택] 메인 스텝 제목**: "MONTHLY PICK / 1PICK"을 "MONTHLY PICK" + 작은 서브 라벨 "1PICK"으로 나누면 줄바꿈 문제가 구조적으로 사라진다(카피 변경이라 ideator·사용자 확인 필요).

---

## 7. 처리 결과 — 서브페이지 1차 (12/23, developer+designer)

범위: vote · portfolio · projects · award-detail(시상식 `.ad`) · about · terms · privacy · 공통 서브 CSS · 푸터. **메인(index·메인 전용 CSS/JS)은 손대지 않음 → '메인 정리 때'.**
공통 토큰: `css/tokens.css` 신설(§5 값 + `--ls-*` 자간, `--sub-hero-*-tab`, `--ease-out`, `--tap`) → 서브페이지 7개 HTML에만 `base.css`보다 앞에 링크. 메인에는 아직 링크 안 함.

| # | 결과 | 처리 내용 (파일) |
|---|---|---|
| P1-1 | ✅ 완료 | `reveal`을 null-safe(`el?.animate`)로, 폴더형 카드는 `img, .sc-folder-cover`에 같은 clip 리빌 (`js/showcase/page.js`). 재측정 pageerror 0 |
| P1-2 | ✅ 완료 | `.poll-banner{padding-inline:8%}` + 라벨 가운데·`line-height:1.02`·`text-wrap:balance`·`clamp(26px,1rem+2.6vw,64px)` (`css/vote.css`). ※ 이미지 없는 샘플 투표는 사용자 요청으로 제거됨 → 지금 화면엔 안 나오지만 데이터에 이미지가 없을 때의 대비로 유지 |
| P2-1 · P2-2 · P2-3 · P2-4 | → §7-2 (메인) | 메인 히어로/스텝/릴. (서브페이지는 `tokens.css`의 `:where(button,input,select,textarea){font:inherit}`로 Arial 상속 문제 예방) |
| P2-5 | ✅ 서브 완료 / ⏸ 메인 `.c-sec__lead`는 메인 정리 때 | 히어로 서브카피 `.sc-copy`·`.vote-intro p`·`.ab-hero__sub`(+about-preview 변형) 21~37px = `-.02em`, ≤767 = `-.01em`; `.ab-value__desc` -.02→-.01 |
| P2-6 | ✅ 완료 | 모바일 피처 h2 `white-space:normal; text-wrap:balance; clamp(24px,6.4vw,30px)` → 390 25px / 360 24px (`css/showcase.css`) |
| P2-7 | ✅ 완료 | `.place-total`·`.poll-state`·`.place-rank`·`.poll-lead span`·`.poll-summary span` 하한 12px, 상세 모달 `.vd2-share/.vd2-live/.vd2-rank/.vd2-count`도 12px (`vote.css`, `vote-detail-v2.css`) |
| P2-8 | ✅ 완료 | `--v` 하한 14→15, 태블릿 `--v:13px` 오버라이드 삭제, 단상 `.vote-stage` 하한 13→15 → 768/1024 필터 15 · 월 선택 15 (390: 15/16). 1440 값(18/16.4) 그대로 |
| P2-9 | ✅ 완료 | `.award-card__label` · `.sc-folder-period span` · 폴더 커버 라벨 하한 12px. 남은 12px 미만은 앨범 슬리브/티켓 일러스트 안 글자(`.sleeve small`, `.ticket-name`)와 커스텀 커서 칩 — 그림의 일부라 제외 |
| P2-10 | ✅ 완료 | 768~1023: `.vote-page .vote-hero` · `.showcase .sc-hero` · `.ab .ab-hero--type` · `.ab-hero[data-v]` = `min-height:auto` + `var(--sub-hero-top-tab)`/`72px` (about.css, about-preview.css). 768 히어로 963 → vote 554 · portfolio 502 · projects 486 · about 502. 겹침 방지로 about 768 서브카피 `max-width:60%` |
| P2-11 · P2-12 | ✅ 서브 완료 / ⏸ 메인 `.c-sec`는 메인 정리 때 | `.ab-sec --ab-sec-y: var(--sec-y)` · 1441+ `--ab-unit` 오버라이드 삭제 → 390 72 · 768 97 · 1440 143 · 1920 160 (전: 96/96/160/200). `#collab` = `--sec-y-tight` |
| P2-13 | ✅ 완료 | 푸터: ≤767 또는 터치 태블릿에서 메뉴·정책 링크 `min-height:44px`(행 간격 0으로 보정), 메일은 패딩+음수 마진으로 누르는 영역만 확장 (`footer-b.css` — 메인 푸터에도 같이 적용됨) |
| P2-14 | ↪ 이관 | collab 상세는 다른 팀원이 새로 디자인 중(collab-detail.css) → 그쪽에서 처리 |
| P3-1 | ✅ 완료 | `.ab-value__desc{text-wrap:balance}` |
| P3-2 · P3-4 | → §7-2 (메인) | |
| P3-3 | ✅ 완료 | 모바일 `.sc-info strong` 17px/1.4 · 3줄 말줄임 |
| P3-5 | ✅ 서브 완료 / ⏸ 메인 eyebrow는 메인 정리 때 | 대문자 eyebrow `.ab-eyebrow` · `.ad-eyebrow` · `.ab-hero__eyebrow span` = `var(--ls-caps)` .12em. 서브 "● 이름" 소문자형·`.ad-head__eyebrow`는 0 |
| P3-6 | ✅ 서브 완료 | 섹션 머리 문법 통일: eyebrow →`--head-gap-1`→ h2 →`--head-gap-2`→ lead →`--head-gap-3`→ 콘텐츠 (`.ab-head`, `.vote-filter` 아래, 시상식 `.ad-head`는 gap-3×0.7). 1440: 20/16/80 → 16/17/63 |
| P3-7 | ✅ 완료 | `#thanks` 하단 패딩 ×0.7 |
| P3-8 | ✅ 완료 | 모바일 `.ab-head--center .sc-between` 세로 배치 → 제목 가운데 + 화살표 아래 |
| P3-9 | ✅ 완료 | ≤1023 `.lg-tabs a`·`.lg-toc__list a`·`.lg-end a`·`.lg-top` 44px (`legal.css`) |
| P3-10 | ✅ 완료 | 1024~1279 정책 링크 왼쪽 구분선 제거 (`footer-b.css`) |
| 선택 3건 | — 적용 안 함 | 요청 외 디자인 변경 |
| 시상식 상세(추가) | ✅ 완료 | 수상자 카드 이름 줄 정렬: 카드를 행 높이로 늘리고 이름 블록을 바닥 정렬(그룹 유무·부문명 줄 수 무관). 관련 소식 ≤900 가로형: 썸네일이 카드 높이를 채워 하단 빈 띠 제거 (`award-detail.css`) |
| 레퍼런스 회의 TOP2 | ✅ 완료 | `--ease-out: cubic-bezier(.2,.8,.2,1)` + `js/ease.js EASE.out` → projects/portfolio 리빌, vote 카드 등장, vote/showcase 히어로·단상 CSS 등장에 적용 |

### 재측정 (audit.js, 360·390·768·1024·1280·1440·1920 × vote·portfolio·projects·about·terms·privacy·award-detail + `?id=kma-2026&demo=1` 1440/768/390)
- 가로 스크롤 0 · 오버플로 0 · pageerror 0 (portfolio·projects의 REQFAIL은 유튜브 임베드 트래킹 요청 차단 — 페이지 에러 아님)
- 12px 미만 실데이터 글자 0 (일러스트 내부 글자·커서 칩 제외)
- 스크린샷: `shots/after/{page}-{1440,768,390}.png`, `award-detail-kma-demo-*.png`, 전후 비교 `shots/after/compare-*.png`

---

## 7-2. 처리 결과 — 메인(index) 정리 (12/23, developer+designer)

범위: `index.html`(tokens 링크 1줄 + 스텝 제목 NBSP 1자) · `style.css` · `css/hero.css` · `css/sections.css` · `js/motion.js`(스텝 제목 분할 정규식) · `js/scroll.js`(모바일 전광판 프리롤 상수 1개). 서브 CSS·tokens.css 값은 안 건드림. 리본·폰 배치 기하(js/ribbon.js) 무변경.
공통 토큰: `css/tokens.css`를 `index.html`의 `base.css` 앞에 링크 → 서브페이지와 같은 `--sec-y` · `--head-gap-1/2` · `--ls-*` · 폼 요소 `font:inherit` 적용.

| # | 결과 | 처리 내용 (파일) |
|---|---|---|
| P2-1 | ✅ 완료 | `.c-hero__title` 하한 `clamp(25px→32px, 3.2vw, 60px)×--tk` → 768: 28 → **36px**(390 33 · 1024 37 — 역전 해소). 1000px 이상은 기존 값 그대로(1440 52 · 1920 67) (`css/hero.css`) |
| P2-2 | ✅ 완료 | 'MONTHLY PICK /&nbsp;1PICK'(NBSP) + `mountSteps` 분할을 일반 공백 기준으로(NBSP는 어절 안에 유지) → 전 폭 **'MONTHLY PICK' / '/ 1PICK'** 두 줄(1440·1280·1024·900·768·360), 390은 한 줄 그대로. 768~923은 설명 폭 220이라 제목 30px(32 → 30, 3줄 → 2줄) (`index.html`, `js/motion.js`, `style.css`) |
| P2-3 | ⏸ 보류 | 모바일 스텝 제목 24 → 26px이면 390에서 'MONTHLY PICK / 1PICK'이 한 줄 → 두 줄로 늘어 카드 높이·리본 정거장 링 위치가 바뀜. 스텝 제목은 섹션 h2가 아니라 배지 옆 카드 제목이라 24 유지 권장(사용자 확인 시 `clamp(24px, 6.67vw, 28px)` 한 줄) |
| P2-4 | ✅ 완료 | tokens.css `:where(button,…){font:inherit}`로 영상 타일 캡션 Arial → Pretendard(크기·굵기 동일). 다른 메인 버튼은 글꼴을 직접 지정해 변화 없음(전후 타이포 표 diff로 확인) |
| P2-5 (메인) | ✅ 완료 | `.c-reel .c-sec__lead` · `.get-copy p` -.04em → 21px 이상(≥1370) `--ls-copy` -.02 / 20px 이하 `--ls-body` -.01 (`css/sections.css`) |
| P2-11 · P2-12 (메인) | ✅ 완료 | `--s-sec-y: var(--sec-y)`, 모바일 68px 고정 오버라이드 삭제, 모바일 `.c-reel` 상단 64 → `--s-sec-y`(72, 하단 48 + 벤토 16 구조 유지) → `.c-sec` 390 72 · 768 97 · 1024 115 · 1280 132 · 1440 143 · 1920 160 = 서브 `.ab-sec`과 같은 값 |
| P3-2 | ✅ 완료 | 768~1023 `.c-step__desc{text-wrap:pretty}`(balance가 `<br>` 뒤 구간엔 안 먹음) → '주어져요!' 고아 줄(67px) → '글로벌한 광고의 / 기회가 주어져요!' |
| P3-4 | ✅ 완료 | `.c-get__title` -.065em → -.045em |
| P3-5 (메인) | ✅ 완료 / 일부 제외 | 대문자 eyebrow `.c-reel .c-sec__eyebrow` · `.get-label` .14 → `--ls-caps` .12. 제외: 원판 `.c-breath__eyebrow`(한글 문장형, .08 유지), 벤토 iframe `.sec-head__eyebrow`(별도 문서 assets/bento-reference.html, .08) — 통일하려면 iframe 쪽 1줄 |
| P3-6 (메인) | ✅ 일부 | eyebrow→h2 `--head-gap-1`, h2→lead `--head-gap-2`(1440 17/17 → 16/17, 1920 23 → 19/20, 1024 12 → 14). **머리→콘텐츠(`--s-gap-content` 1440 40px)는 유지** — 서브 `--head-gap-3`(1440 63)로 맞추면 1440 영상 섹션이 23px 길어져 확정 데스크톱 디자인이 바뀜 → 사용자 결정 필요 |
| 섹션 h2 | — 유지 | `.c-sec__title`(390 32 · 768 36 · 1440 56)은 서브 `.ab-h2`(390 32 · 1440 56)와 이미 같은 결이라 토큰 `--fs-h2`(390 30)로 바꾸지 않음 |
| 390 전광판이 WINNER 폰을 덮음 | ✅ 실제 문제 → 수정 | 아래 별도 기록 |

### 390 리워드 전광판 × WINNER 폰
- **실측(수정 전)**: 1위 폰(508px)이 화면에 100% 들어오는 스크롤 구간(폰 상단 기준 -300 ~ -20px) 전체에서 전광판 벡터가 화면을 덮고 있었음(`--pop-scale` 1.5~1.88). 폰이 가려지지 않고 보이는 최대 비율 63%(이미 반쯤 위로 지나간 뒤). 360도 같음. 768·1440은 폰이 옆에 있어 해당 없음.
- **원인**: `js/scroll.js renderDock` — 전광판 리빌이 접점보다 **1.2 화면 앞**에서 시작해 화면 채움(coverScale)으로 커진다. 모바일은 폰과 전광판이 24px 간격으로 세로로 쌓여 있어, 1.2 화면 프리롤이면 폰이 화면에 다 들어오기도 전에 채움이 시작된다. 리본 기하 문제는 아님.
- **수정(1줄)**: `preRoll = innerWidth < 768 ? 0.5 : 1.2` — 모바일만 리빌 시작을 늦춤. 데스크톱·태블릿·reduced-motion 경로 무변경, 연출 순서(선 → 사각 확장 → 화면 채움 → 프레임 복귀)는 같고 모바일에서 구간이 짧아짐.
- **결과**: 390 폰 가림 없음 최대 89%(-370 ~ -300px, 전광판은 아직 선/얇은 띠), 그 뒤 채움. 360 동일(90%). 증거 `shots/after/main-390-billboard-win.png`(위 전 / 아래 후).

### 재측정 (audit.js + 스크롤 콘솔 프로브, 1920·1440·1280·1024·768·390·360, `?intro=0&gate=0`)
- 가로 스크롤 0 · 오버플로 0 · pageerror 0 · 콘솔 error 0
- 문서 높이(전 → 후): 1920 14341→14333 · 1440 11384→11380 · 1280 10206→10224 · 1024 9131→9159 · 768 10470→10473 · 390 6571→6587 · 360 6276→6292
- 1440에서 달라진 것: 섹션 패딩 144 → 143.4 · 영상 eyebrow→제목 17 → 16 · eyebrow 자간 .14 → .12 · 리드/다운로드 설명 자간 -.04 → -.02 · 다운로드 제목 자간 -.065 → -.045(줄 폭 823 → 848) · 영상 캡션 Arial → Pretendard · 'MONTHLY PICK / 1PICK' 줄바꿈 위치
- 전후 비교: `shots/after/main-{768-hero, 1440-hero, 1440-step-vote, 1024-step-vote, 768-step-vote, 768-step-win, 360-step-vote, 1440-reel, 390-reel, 1440-get, 390-get, 390-billboard-win}.png`
