# REVIEW-QA — c-jelly-1 (rev/1223-feedback, 2026-12-23)

검수자: qa-reviewer · 코드 수정 없음(검수만)
대상: http://localhost:8095/drafts/c-jelly-1/ · 범위: `781861e..HEAD` (f8af0ba ~ 2d61a63)
방법: 헤드리스 Chrome(puppeteer) 스크립트 · 1920/1440/1024/768/390/360 × 13페이지 전수 + 상호작용 시나리오 + reduced-motion 에뮬레이션
스크립트·스크린샷: `/private/tmp/claude-501/s/869466378638/scratchpad/qa2/` (sweep.cjs, links.cjs, vote.cjs, inter.cjs, idx.cjs, idxf.cjs, reel.cjs, rm.cjs, misc.cjs / 결과 sweep.json, links.txt)

## 요약
- **P1(깨짐) 0건 · P2(눈에 띔) 1건 · P3(다듬기) 9건**
- 가로 스크롤·화면 밖 요소 0건(78조합), 깨진 이미지 0건, 내부 링크 404 0건, 로컬 리소스 404 0건.
- 콘솔 에러는 직접 로드 시 0건. 포트폴리오 필터/검색 조작 후에만 JS 에러 1종(P2-1).

## 이슈 표

| # | 심각도 | 페이지 | 폭 | 내용 | 재현 방법 | 스크린샷/근거 |
|---|---|---|---|---|---|---|
| 1 | **P2** | portfolio.html (그리고 같은 탭에서 이어 연 projects.html) | ≥768 (1440에서 확인. 390에서는 안 남) | `TypeError: Cannot read properties of null (reading 'children')` at `js/showcase/page.js:406` — IntersectionObserver 콜백에서 `.sc-case`의 `node.parentElement`가 null. 필터·검색·페이지 이동으로 카드가 다시 그려져 **DOM에서 빠진 카드**에 대해 콜백이 늦게 와서 생김. 화면은 멀쩡하지만 한 번 에러가 나면 같은 콜백 묶음에 있는 나머지 카드는 등장 연출을 건너뜀. 수정 방향: 콜백 앞쪽에 `if(!node.isConnected) continue;` 추가, 또는 다시 그리기 전에 기존 카드를 `observer.unobserve`. | 1440 portfolio → 광고 사례에서 `한국`→`글로벌`→`전체` 탭 클릭 → 검색창에 `UPICK` 입력 → 지운 뒤 `zzzqqq` 입력 → 콘솔 확인 | inter2.cjs 출력(스택 포함) |
| 2 | P3 | projects.html | 전 폭 | 서브메뉴(사이드 레일)·히어로 바로가기 버튼은 영문(Awards / Thanks to / Collaboration)으로 바뀌었는데, **섹션 제목 위 작은 라벨(`.ab-eyebrow`)은 아직 한글**: 시상식 투표 / 아티스트 감사 인사 / 아티스트 콜라보. 이번 요청이 서브메뉴만이었다면 정상. 라벨도 영문으로 할지 사용자 확인 필요. | projects.html 각 섹션 제목 위 | full/projects_html-1440.png, fs-projects.png |
| 3 | P3 | about.html | 390, 360 | 히어로 바로가기 칩 줄(핵심가치·회사연혁·언론보도·파트너십)이 가로 스크롤 영역인데, 마지막 칩 `파트너십`이 오른쪽 끝(right 407px)에서 잘림. 페이드나 화살표 같은 스크롤 표시가 없어서 잘린 것처럼 보임. | 390 about 첫 화면 | full/about_html-390.png |
| 4 | P3 | portfolio.html | 전 폭 | 아티스트 검색이 **한글 이름에 반응하지 않음**: `에반`·`지우` → 0건, `evan` → 15건, `JIWOO` → 35건. 카드 제목 데이터가 영문뿐이라서 생김. 한국 사용자는 한글로 검색할 가능성이 높으니 별칭(한글명) 필드를 검토. | 검색창에 `에반` 입력 | misc.cjs 출력 |
| 5 | P3 | about / portfolio / privacy / index | 390, 360 | 터치 타깃이 44px보다 작음: about 지구본 토글 `라인` 37×35, `지구본` 47×35, `모션 다시 보기` 34×35 · portfolio `.feature-watch`(YouTube에서 보기) 118×20 · privacy 본문 외부 링크 높이 19px · index 폰 목업 속 `.ps-heart` 21~23px. ps-heart가 장식이라면 `tabindex=-1`/`aria-hidden` 처리. | sweep.json의 `tt` | sweep.json |
| 6 | P3 | projects.html Awards 카드 | 360 | APAN 카드의 투표 기간이 `2026년 · 11월 19일 ~ 12월 15` / `일`로 줄바꿈되어 '일' 한 글자만 다음 줄로 떨어짐. 날짜 덩어리에 `white-space:nowrap`를 주거나 형식을 `2026.11.19 – 12.15`로 줄이는 방안. | 360 projects → Awards | full/projects_html-360.png, fs-projects-m.png |
| 7 | P3 | index (메인) 광고 퇴장 → "Made possible by fans" | 1440 | 빠르게 연속 스크롤하면 타임스퀘어 이미지가 줄어들며 올라가는 동안 잠깐 **헤드라인 아래쪽 절반을 덮음**. 멈추면(0.7초) 정상 위치로 정리됨(reel-1440-*.png에서는 겹침 없음). scrub 지연으로 생기는 일시적인 현상. | 1440 `?intro=0&gate=0`, 450px씩 250ms 간격으로 스크롤 | idx-fine-1440-s018.png |
| 8 | P3 | 공통 푸터(물리 캔버스) | 1440 | 푸터에 처음 들어올 때 떨어지는 UPICK 조각이 FOLLOW UPICK·사업자 정보 글자 위를 잠깐 지나감. 정착하면 아래로 모임. 의도된 연출이라면 무시해도 됨. | 1440 메인 끝까지 스크롤 | idx-fine-1440-s023.png |
| 9 | P3 | about.html 언론보도 | 전 폭 | 자리표시 내용이 아직 남아 있음: `기사 제목이 들어갑니다`(href="#"), 매체명, 연혁 `(예시)` 항목. 실제 데이터가 들어올 자리임을 알고 있다면 무시. | about 언론보도·연혁 | full/about_html-1440.png |
| 10 | P3 | award-detail.html?type=collab&id=heart-of-woman | 1440, 1920 | 섹션을 지운 뒤라(사용자 요청) 히어로 오른쪽이 비고 페이지가 짧음(1920 높이 2438). 깨진 곳은 없음. 나중에 섹션을 새로 만들 때 참고. | — | full/award-detail_html_type_collab_id_heart-of-woman-1920.png, fs-collab.png |

## 통과 (확인 완료)
- ✅ **가로 스크롤·겹침**: 13페이지 × 6폭 = 78조합 모두 `scrollWidth == innerWidth`, 화면 밖으로 나간 요소 0개.
- ✅ **이미지**: 깨진 `<img>` 0개. 로컬 리소스 4xx 0건. 외부 요청 중 실패는 YouTube 임베드·광고 추적 요청의 ERR_ABORTED뿐(헤드리스에서 정상).
- ✅ **내부 링크**: 모든 내부 href 200. award-detail 6개 id(kma-2026 · d-awards-2026 · d-awards-2025 · k-world-2024 · apan-2026 · collab heart-of-woman) 모두 제목이 정상 렌더. 해시 대상(#awards/#thanks/#collab/#archive/#download/#polls 등) 존재 확인. (`#vote/<id>`는 JS 라우트라 정상)
- ✅ **VOTE 상세 팝업**(1440/768/390/360): 카드 6개 모두 배너 이미지 있음(이미지 없는 투표 제거 반영). 2월 생일 투표 `2026.12.21 – 2027.01.07`, 진행 중 D-16 표시. 열기 → 1/6, 다음(→2/6), ← 키, 첫 카드에서 이전 버튼 disabled, Esc 닫기, 닫기 버튼, 배경 클릭 닫기, 브라우저 뒤로가기 = 닫기, 딥링크 `#vote/birthday` 바로 열림. 닫은 뒤 스크롤 잠금 해제. 모바일은 바텀시트, 내부 스크롤 끝까지 잘림 없음. 팝업 버튼은 모두 44px 이상.
- ✅ **PORTFOLIO**: 분류 전체 662 / 한국 584 / 글로벌 78, 결과 없음 문구 정상, 검색어 지우면 복귀, 페이지네이션 표시. 사례 카드 클릭 → YouTube 새 탭.
- ✅ **원판 정지 버튼**: portfolio에서 정지 → projects로 이동(전환 포함)해도 `data-motion=paused`·`aria-pressed=true`·`PAUSED` 문구 유지, 무한 애니메이션 0개. 뒤로·앞으로 가도 유지. projects에서 다시 재생 → `NOW VOTING`.
- ✅ **페이지 전환**: 전환 후 main·footer opacity 1, `pt-enter` 남지 않음. 뒤로가기(bfcache) 복귀 시에도 본문 정상 표시.
- ✅ **PROJECTS**: 히어로 바로가기 Awards / Thanks to / Collaboration → 섹션 상단 88px(모바일 74px)에 정확히 멈추고 레일 현재 위치도 맞음. 레일 라벨 영문(Projects/Awards/Thanks to/Collaboration), 390에서는 레일 숨김.
- ✅ **메인 인트로**: 기본(E) / `?intro=gif` / `?intro=0&gate=0` 모두 인트로 → 히어로("New world created by the choice U make")로 정상 넘어감. 스크롤 잠금 해제, 콘솔 에러 0.
- ✅ **메인 스크롤 연출**(1440/768/390, 끝까지): 통계 카운터 → 01 MONTHLY PICK → 02 U play → 03 WINNER(왕관 뱃지 폰 밖 팝아웃) → 타임스퀘어 광고 확대·퇴장 → Made possible by fans 릴 → Let's UPICK 벤토 → 다운로드("나의 한 표로 최애를 1위로") → 푸터 순서로 정상 동작. 끝에서 숨겨진 텍스트 0개. 모바일 하단 고정 "UPICK 앱 다운로드" 바가 다운로드 섹션에서 사라짐.
- ✅ **reduced-motion**: 9개 페이지(1440/390)에서 화면에 들어온 본문 요소 중 opacity 0이나 visibility hidden인 것 0개. 인트로 생략, portfolio/projects는 처음부터 `paused`, 콘솔 에러 0.
- ✅ terms/privacy 목차 앵커 전부 존재.

## 주요 스크린샷 경로 (모두 `/private/tmp/claude-501/s/869466378638/scratchpad/qa2/`)
- 전 페이지 전체 화면: `full/<page>-<width>.png`
- 메인 스크롤 프레임: `idx-fine-{1440,768,390}-sNNN.png`, 모아 보기 `sheet-fine-1440-a.png`, `sheet-fine-1440-b.png`, `sheet-fine-390.png`
- 인트로: `sheet-intro-1440-intro.png`, `sheet-gif-1440.png`, `sheet-gif-390.png`
- VOTE 팝업: `vote-detail-{1440,768,390,360}.png`, `vote-detail-next-*.png`, `vote-detail-bottom-*.png`, `vote-deeplink-*.png`
- 전환·원판: `pt-projects-*.png`, `pt-back-portfolio-*.png`, `pt-back-projects-*.png`
- reduced-motion: `rm-*.png`, `sheet-rm-390.png`

---

## 수정 결과 (12/23 developer·perf-engineer)

| # | 결과 | 내용 |
|---|---|---|
| 1 (P2) | ✅ 완료 | `js/showcase/page.js` IO 콜백에 `if(!node.isConnected)continue;`, MutationObserver가 빠진 카드(`removedNodes`)를 `unobserve`. 1440·768·390에서 분류 탭 전체 순회 + 검색(UPICK→zzzqqq→지움) + 페이지네이션을 4회 반복 → pageerror·console error 0 |
| 2 | 보류(사용자 결정) | eyebrow 한글/영문은 손대지 않음 |
| 3 | ✅ 완료 | about ≤767 히어로 칩 줄 오른쪽 36px 페이드 마스크(가로 스크롤 유지, 끝까지 밀면 마지막 칩은 거의 그대로) — `css/about.css` |
| 4 | 보류 | 한글 이름 검색은 데이터(별칭 필드) 작업이라 범위 밖 |
| 5 | ✅ 완료 | 보이는 크기는 그대로, 히트 영역만 확장: portfolio `YouTube에서 보기` 118×20 → 히트 높이 44(`::after`) · privacy 본문 링크(터치 기기) 19 → 45(인라인 상하 패딩, 줄 배치 변화 없음) · about 지구본 토글 3개 35 → 44(`::after`). index `.ps-heart`는 상호작용(데모 투표) 버튼이고 이미 `::after` 히트 확장이 있어 실측 히트 47~49px 확인 → 수정 없음 |
| 6 | ✅ 완료 | 기간 '일' 한 글자 줄바꿈: JS가 `11월 19일`을 NBSP로 묶고 `.award-card__period{word-break:keep-all}` → 360에서 `2026년 · 11월 19일 ~` / `12월 15일`로 날짜 단위 줄바꿈 |
| 7·8·9·10 | 보류 | 연출 의도·자리표시 데이터·사용자 섹션 작업 대기 항목 |

재검: 9개 URL(index ?intro=0&gate=0 · vote · portfolio · projects · award-detail kma/apan/collab · about · privacy) × 1440·768·390 → 콘솔 에러 0, 가로 스크롤 0, 화면 밖 요소 0, 깨진 이미지 0, 로컬 4xx 0(실패는 헤드리스 YouTube 임베드 ERR_ABORTED뿐). 페이지 전환·bfcache 뒤로/앞으로·reduced-motion에서 main/footer opacity 1, `pt-enter` 잔존 없음. 스크립트: `/private/tmp/claude-501/s/869466378638/scratchpad/fix/`(sweep.cjs·sweep2.cjs·pf2.cjs·bf.cjs·hit.cjs·disc.cjs).
