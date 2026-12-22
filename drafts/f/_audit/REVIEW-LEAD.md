# team-lead 대조 검수: 12/23 요청과 반영 결과

- 일자: 2026-12-23 · 역할: team-lead(코드 수정 없음, 대조와 게이트 판단만 함)
- 대상: worktree `/Users/jiwon/upick_web-rev` · 브랜치 `rev/1223-feedback` (HEAD `2d61a63`) · 비교 기준 `781861e`(= main = origin/main)
- 커밋: f8af0ba(1차 wip) → 6fb029f → 3b6d209 → 72660a6 · 8e2725e(CLAUDE.md) → de546cd → 3221eea → 89d224b → f67a043 → b485eb5 → 72bee1b → 45827a0 → 783c73e → 2d61a63
- 화면 확인: puppeteer(headless Chrome, 1440·390)로 vote·projects·portfolio·award-detail(collab/apan)·index(?intro=gif)·about을 열었습니다. **pageerror·console error 0건.** 스크린샷은 `/private/tmp/claude-501/s/869466378638/scratchpad/lead2/`에 있습니다(footer-1440·footer-390·collab·award·vote-detail-*·vote-sheet-390·proj-rail·intro-gif-*).
- 깊이 검수(모션 체감·성능·간격 디테일)는 qa·designer·perf가 맡았습니다. 이 문서는 **요청이 빠짐없이, 요청한 대로 반영됐는지**만 봅니다.
- team-memory: `decisions/2026-12-08-c-jelly-user-judgments.md`, `patterns/query-toggle-ab.md`(비교안은 쿼리로 두고 기본값은 사용자가 정한다)를 기준으로 삼았습니다. 이번 작업도 이 패턴을 잘 따랐습니다(?titlefont, ?getart, ?adout, ?hero, ?detail=v1).

표기: ✅ 요청대로 반영 · ⚠️ 반영은 됐지만 해석 차이나 잔여 문제가 있음 · ❌ 빠졌거나 요청과 다름

---

## 1. 체크리스트 대조

### 인트로
| 항목 | 판정 | 근거 |
|---|---|---|
| E안(?intro=gif)에 기존 인트로 마지막 전환 추가 | ✅ | `js/intro-gif.js:52~`: GIF의 U가 3D 젤리 U로 바뀌고, 회전·늘어남·elastic 착지·kick이 이어집니다. sky와 같은 시간 비율입니다. 화면(intro-gif-4.5.png)에서도 착지 후 히어로가 정상으로 보입니다. |

### 메인
| 항목 | 판정 | 근거 |
|---|---|---|
| New world 제목 폰트 → Fredoka + ?titlefont 비교 | ✅ | `index.html` head의 #title-font(Fredoka 600, text= 서브셋), `css/hero.css:185~`. 비교안은 unbounded/bricolage/outfit/jakarta입니다. 화면에서 Fredoka 적용을 확인했습니다. |
| 리본선 시작 흐리게 | ✅ | `js/ribbon.js` LEAD_* 알파 마스크(시작 구간 타일에만 적용) |
| 폰 목업 간격 2-3 = 1-2 | ✅(코드) | `style.css --a-win-y`와 `ribbon.js` squeeze(리본 경로를 같이 압축). 실측은 qa 영역입니다. |
| 1번째 목업이 3번째처럼 우측을 바라봄 | ✅ | `css/phone.css` `.c-phone--vote` ry/rz 반전, `dock.js` WIDE 분기에도 반영 |
| UPLAY: Join → 하트 차오름, 게이지는 다음 화면에서 | ✅ | `js/uplay-demo.js:1~6`: 입력 중에는 메인 게이지를 건드리지 않고, Confirm 뒤 시트 게이지가 1.8초 동안 찹니다. |
| WINNER: 화려한 팡 + 왕관 뱃지 연관, 자동 1회 이후 클릭, 폰 안에서 튀어나옴 | ✅(코드) | `js/winner-burst.js` 헤더 주석과 `phone-screen.js` `crown.auto()/fire()/consumeAuto()`. 실제 .c-crown 하나를 사진 좌표에서 출발시키고 GSAP 팝아웃을 씁니다. 체감 검수는 qa 영역입니다. |
| 마지막 광고 퇴장 모션(팀 추천) | ✅ | `dock.js` AD_OUT: 기본 A는 핀-축소 도킹(같은 장소 카드), 비교는 ?adout=b(아이리스)·?adout=old |
| 다운로드 우측 이미지(사용자 고민 중 → 기본값 유지 + 후보 쿼리) | ⚠️ | 후보 ?getart=c·d·e·feed는 쿼리로만 켜집니다(`js/get-art-x.js`, `get-motion.js`). **다만 지금 기본값은 1차(f8af0ba)에서 팀 추천으로 바꾼 '폰 두 대(A)'이고, 원래 디자인은 ?getart=old입니다.** 여기서 '기본값 유지'는 'A 유지'라는 뜻이었습니다. 사용자가 원래 디자인을 기본으로 기대했는지는 확인이 필요합니다(결정 대기 D1). |

### VOTE
| 항목 | 판정 | 근거 |
|---|---|---|
| 한 달 기준 전체 목록 | ✅ | `js/vote/page.js:114` POLL_WINDOW_DAYS=30, upcoming은 제외. 화면에서 6건(진행 4, 종료 2)을 확인했습니다. |
| 팝업에 '앱에서 투표하기', 진행·종료 통일 | ✅ / ⚠️ | 진행(birthday)과 종료(voice) 모두 '앱에서 투표하기 ↗'로 나옵니다(v2, v1 공통 `appLink`). 다만 `APP_VOTE_URL='#'`(`js/vote/data.js:17`)라서 지금은 눌러도 이동하지 않습니다. 실제 딥링크나 스토어 주소가 필요합니다(D6). |
| '최근 한 달·기간·총 N개' 문구 제거 | ✅ | 본문에 해당 정규식 일치가 없습니다. |
| 이미지 없는 투표 제거 | ✅ | de546cd. 카드 6장 모두 배너 이미지가 있습니다. |
| 2월 생일 투표 2026.12.21~2027.01.07 진행 중 | ✅ | `sample.js:29`, 카드에 '진행 중 · 2026.12.21 – 2027.01.07', 상세에 'D-16'으로 나옵니다. |
| 상세는 팝업 유지 + 새 디자인 기본(이전 ?detail=v1) | ✅ | `page.js:7`, `detail-v2.js`. 데스크톱은 2단 모달, 390은 바텀시트(vote-sheet-390.png)입니다. |

### PORTFOLIO
| 항목 | 판정 | 근거 |
|---|---|---|
| 히어로 모션 변경(구체 말고) | ✅ | `js/showcase/portfolio-hero.js`: 기본은 필름 릴, ?hero=b는 스크린 월, ?hero=sphere는 이전 구체입니다. 직접 짠 JS라 외부 라이브러리 없음. |
| 검색바 '장소' 텍스트 제거 | ✅ | placeholder·label이 '아티스트 검색'입니다. |
| 분류 전체·한국·글로벌 | ✅ | `page.js` regionOf. 화면 필터는 [전체, 한국, 글로벌]입니다. |
| 주 1회 영상 업데이트(스크립트 + 워크플로) | ✅ / ⚠️ | `scripts/sync-upick-videos.mjs`(RSS, 키 없음, 기존 항목은 건드리지 않음)와 `.github/workflows/sync-upick-videos.yml`(월 09:10 KST, PR 생성). **대상 경로가 `drafts/c-jelly-1/js/showcase/youtube-ads.js`로 고정돼 있습니다.** 시안 F를 다른 폴더로 올리면 main의 원본 c-jelly-1이 매주 수정되고 시안 F는 갱신되지 않습니다(D2). 저장소 설정에서 'Actions가 PR 생성 허용'도 켜야 합니다. |

### PROJECTS
| 항목 | 판정 | 근거 |
|---|---|---|
| Fan Mix 문구는 수정하지 않음(후보만) | ✅ | `project-mix.js`는 변경 없음. 카피 후보는 `_audit/REFERENCE-MEETING.md` A3에만 있습니다. |
| 섹션 타이틀 영문 Awards·Thanks to·Collaboration | ✅ | `projects.html:122/141/150` |
| 하트오브우먼 섹션 높이 줄이기 | ✅ | `showcase.css` `.sc-story--folder` padding과 `.sc-folder-cover` min-height(440→300 상한) 축소 |
| 'PROJECT FOLDER~' → Collaboration Marketing | ✅ | `page.js`, 화면에서 확인 |
| Heart of Woman · THE 1st MINI ALBUM ETERNAL FADE · 2026.10.23~11.20 | ✅ | `data.js` album·period, 화면에 '기간 2026.10.23 ~ 11.20'으로 표시 |
| 히어로 바로가기 버튼 영문 | ✅ | `.sc-links`가 Awards / Thanks to / Collaboration입니다. |
| 서브메뉴 영문(PROJECTS만) | ✅ / ⚠️ | sub-rail은 'Projects Awards Thanks to Collaboration'입니다(화면 1200·2400px 스크롤에서 확인). 다른 페이지는 그대로 둬서 범위를 지켰습니다. **해석 차이:** 원래 질문은 '서브 메뉴와 섹션 제목 위 작은 라벨이 한글'이었는데, 이번에 바뀐 건 서브 메뉴뿐이고 eyebrow는 여전히 한글(시상식 투표 / 아티스트 감사 인사 / 아티스트 콜라보)입니다. 원래 eyebrow는 영문이고 h2가 한글이었는데 이번에 둘이 뒤바뀐 구조입니다. 영문 제목 위 한글 보조 라벨이 의도라면 OK이고, 아니라면 eyebrow도 바꿔야 합니다(D7). |

### 시상식 상세 · 콜라보 상세
| 항목 | 판정 | 근거 |
|---|---|---|
| 시상식: 사용자 제공 4개 데이터, 아티스트 이미지 자리, 관련 뉴스 자리 | ✅ | `award-data.js`: 4개 시상식에 winners, APAN은 빈 배열('발표 대기' 표시), 사진 슬롯 규격 주석, news 슬롯('관련 소식 준비 중'), `&demo=1`은 예시 카드입니다. 실제 사진과 기사는 비어 있어 사용자 자료가 필요합니다. |
| 콜라보: 디자인 → 추측 내용 제거 → 숨긴 코드도 삭제(히어로 + 다른 프로젝트만) | ✅ | 89d224b → f67a043 → b485eb5. 화면의 섹션은 `award-detail`(히어로)과 `ad-sec--others` 2개뿐이고, `collab-detail.js/.css`에 campaign·metric·gallery·video·news 흔적이 없습니다(collab.png). |

### 푸터
| 항목 | 판정 | 근거 |
|---|---|---|
| UPICK 텍스트 작게 | ✅ | `.upf2-logo` max-width 620→440(태블릿 420→320, 모바일 230→180) |
| '글로벌 팬덤 플랫폼' 제거 | ✅ | `.upf2-tag` 삭제(전 페이지) |
| 이메일 작게·숨김, SNS 키우기 | ✅ | 사업자 정보 줄에 '문의 help.upick@gmail.com'(12.5px), SNS는 52px 원형 |
| 높이 줄이기 | ✅ | 상단 padding clamp(72,7.8vw,120)→(48,5vw,80). 실측 1440은 547px, 390은 589px |
| SNS 7개 동일 원형 한 줄 | ✅ / ⚠️ | 1440과 390 모두 7개가 같은 크기(52/44px)로 같은 top에 한 줄입니다. **남은 흔적:** `li.upf2-sns-main` 클래스, 숨긴 `<span class="upf2-sns-id">@UPICK_twt</span>`, aria-label의 핸들, HTML 주석 'SNS(X·Instagram 강조)'가 전 페이지에 남아 있습니다. X·Instagram을 강조하던 중간안의 흔적이라 화면 영향은 없지만 정리 대상입니다. 'FOLLOW UPICK' 라벨(`.upf2-sns::before`)은 요청에 없던 추가입니다(§2). |

### 레퍼런스 TOP 1~4 · 반응형 · 스택
| 항목 | 판정 | 근거 |
|---|---|---|
| TOP1 알림 피드(후보) | ✅ | `?getart=feed`로만 켜지고, 화면 밖이거나 탭이 숨겨지면 멈추며, reduced-motion이면 정적입니다. |
| TOP2 토큰·섹션 머리 통일 | ✅ / ⚠️ | `css/tokens.css` `--sec-y`, `--head-gap-1~3`, `--ls-*`. 서브페이지는 완료했고, 메인의 머리→콘텐츠 간격(40 vs 63)은 사용자 결정으로 보류했습니다(D3). |
| TOP3 GSAP 페이지 전환 | ✅ | `js/page-transition.js`(본문만, 합계 .7s, reduced-motion이면 끔, 실패해도 링크는 동작). 전 페이지 head에 들어가 있습니다. |
| TOP4 NOW VOTING 원판 | ✅ / ⚠️ | `js/autoplay-toggle.js`(WCAG 2.2.2 자동재생 정지). PROJECTS Fan Mix에서는 맞는 표현입니다. **PORTFOLIO에도 같은 원판이 'NOW VOTING ·'으로 붙어 있는데**, 포트폴리오는 광고 영상 릴이라 '투표 중' 의미가 맞지 않습니다(회의록의 대안은 NOW PLAYING). 이 부분은 카피 결정이 필요합니다(D8). |
| 형광펜 마커 제외 | ✅ | 이번 diff에 마커 관련 추가가 없습니다(검색에 걸린 legal.css·jelly-u.js·flight-seoul.js는 기존 코드이고 무관합니다). |
| 반응형(비율·폰트·섹션 간격·자간) | ✅ / ⚠️ | 72bee1b(서브)와 2d61a63(메인). `RESPONSIVE-AUDIT.md` §7에 P1 2건, P2 대부분 완료로 적혀 있습니다. P2-3(모바일 스텝 24 vs 26)과 메인 head-gap-3은 보류했습니다(D3, D4). |
| 외부 라이브러리 GSAP·Three.js만 | ✅ | 원격 import는 gsap@3.12.7(+ScrollTrigger)와 three@0.158.0뿐입니다. Lenis·Swiper·Matter·jQuery·Framer는 0건입니다. 그 밖의 외부 요청은 폰트(Pretendard jsdelivr, Google Fonts), 유튜브 썸네일 이미지(i.ytimg.com), YouTube embed라서 라이브러리가 아닙니다. 워크플로의 `peter-evans/create-pull-request@v7`은 GitHub Action이라 웹 스택 규칙 대상이 아닙니다. 참고로 `_audit/tools/*.js`가 쓰는 puppeteer는 개발 도구이고 시안 런타임에 포함되지 않습니다. |
| 보관: main·기존 c-jelly-1 무변경(브랜치에만) | ✅ | main=origin/main=781861e이고, rev/1223-feedback은 원격에 없고(push 전) 작업 트리도 깨끗합니다. **단, 수정은 브랜치 안의 `drafts/c-jelly-1/`에 바로 들어가 있습니다.** 시안 F로 올릴 때 폴더 분리가 필요합니다(§5 게이트). |

---

## 2. 요청하지 않았는데 들어간 변경('요청 안 한 변경 금지' 저촉 여부)

| 변경 | 위치 | 판단 |
|---|---|---|
| 'FOLLOW UPICK' 라벨 추가 | `footer-b.css .upf2-sns::before` | 저촉(경미). SNS 정리 요청에 딸린 작은 장식입니다. 사용자에게 알리거나 빼는 게 맞습니다. |
| X·Instagram 강조 중간안 흔적(class·숨김 span·주석) | 전 페이지 푸터 HTML | 화면 영향은 없지만 코드 잔재입니다. 정리를 권장합니다. |
| PORTFOLIO에도 NOW VOTING 원판 | portfolio.html | TOP4의 범위를 넓힌 것입니다. 기능(자동재생 정지)은 접근성상 타당하지만 카피가 맞지 않습니다. |
| 오타 수정 '타임스스퀘어' → '타임스퀘어' | `js/showcase/data.js` | 명백한 오타라 허용합니다. 보고에 적어 두면 충분합니다. |
| 메인 '1PICK' 줄바꿈 nbsp, 모바일 전광판이 WINNER 폰을 덮던 문제 수정 | index.html, 2d61a63 | 반응형 정리 요청 범위 안의 버그 수정이라 허용합니다. |
| 다운로드 기본 이미지를 폰 두 대로 교체(1차) | `get-art.css` | '다른 것' 요청에 대한 팀 추천이라 범위 안입니다. 다만 사용자가 아직 고민 중이라 기본값 확정이 필요합니다(D1). |
| CLAUDE.md 스택 규칙 추가 | 72660a6, 8e2725e | 사용자와 개발팀이 합의한 문서라 허용합니다. 시안 F 푸시 때 main으로 같이 들어갑니다(의도 확인). |
| `_audit/`(회의록·진단·도구·스크린샷) | `drafts/c-jelly-1/_audit` | 산출물입니다. 숨김 폴더라도 main에 푸시하면 공개 저장소에 scratchpad 경로가 남습니다. 포함할지 결정이 필요합니다(D9). |

방향을 근거 없이 갈아엎은 변경은 없습니다. 기본값을 바꾼 곳마다 이전 안을 쿼리로 되돌려 볼 수 있습니다(?titlefont=jakarta, ?getart=old, ?adout=old, ?hero=sphere, ?detail=v1).

---

## 3. 사용자 결정 대기

| # | 결정할 것 | 현재 상태 / 팀장 권고 |
|---|---|---|
| D1 | 다운로드 우측 이미지 기본값 | 지금은 A(폰 두 대). 후보는 old·b·c·d·e·feed입니다. 사용자 선택 전까지 A를 유지하고, 링크 목록을 함께 전달합니다. |
| D2 | 주간 영상 동기화 경로 | 지금은 `drafts/c-jelly-1/...youtube-ads.js`입니다. 시안 F 폴더로 옮길지, 원본과 F 둘 다 갱신할지 정해야 합니다. 원본 무변경 원칙을 지키려면 **시안 F 경로로 바꾸는 것**을 권장합니다. 저장소 Actions PR 권한 설정도 필요합니다. |
| D3 | 메인 섹션 머리→콘텐츠 간격 40 vs 63(1440) | 지금은 40을 유지(확정된 데스크톱 디자인 보존). 사이트 통일을 원하면 63입니다. |
| D4 | 모바일 스텝 제목 24 vs 26px | 지금은 24 유지. 26이면 390에서 줄 수와 리본 정거장 위치가 바뀝니다. 24를 권장합니다. |
| D5 | 다운로드 앱 아이콘 떠다니는 애니메이션 `get-float` | 기본 A에서는 `animation:none`이라 멈춰 있고, `?getart=old`(이전 큰 아이콘)에서만 3.6초 둥실 루프가 돕니다(`sections.css:246`). old가 다시 기본이 되면 유지할지 정해야 합니다. |
| D6 | '앱에서 투표하기' 링크 주소 | 지금은 `APP_VOTE_URL='#'`라 눌러도 이동하지 않습니다(title '준비 중'). 딥링크나 스토어 주소가 필요합니다. |
| D7 | PROJECTS eyebrow(섹션 제목 위 작은 라벨) 한글 유지 여부 | 서브 메뉴만 영문으로 바꿨습니다. 라벨도 영문을 원했는지 확인이 필요합니다. |
| D8 | PORTFOLIO 원판 카피 | 'NOW VOTING'은 맞지 않습니다. 'NOW PLAYING'으로 바꾸거나 PORTFOLIO에서 원판을 빼는 것 중 하나를 고르면 됩니다. |
| D9 | `_audit/` 폴더를 시안 F 푸시에 포함할지 | 제외를 권장합니다(브랜치에만 남김). |
| D10 | 'FOLLOW UPICK' 라벨 | 요청 외 추가입니다. 빼거나 유지하도록 사용자에게 한 줄로 물어보면 됩니다. |
| — | 메인 스텝 제목 'MONTHLY PICK' + 서브 라벨 '1PICK' 분리 | 디자이너 선택 제안이며 카피 변경입니다. 이번에는 진행하지 않습니다. |

---

## 4. 리스크
- VOTE 샘플 기간은 2026-12 날짜로 고정돼 있고 30일 창으로 거릅니다. 2027년 1월 말 이후 열면 목록이 비고 '해당하는 투표가 없습니다'만 보입니다. 시안 리뷰 기간이 길어지면 날짜를 갱신하거나 기준일을 고정해야 합니다.
- 시상식 상세의 아티스트 사진과 관련 기사는 슬롯만 있습니다. 초상권이 확인된 사진과 실제 기사가 필요합니다.
- 메인 연출(WINNER 팝아웃, 광고 퇴장, 폰 간격)은 코드로만 대조했습니다. 체감·성능 판정은 qa·perf 보고서를 따릅니다.

---

## 5. 시안 F 푸시 전 게이트

**판정: 보류(조건부 통과).** 요청 반영도는 높습니다(❌ 0건, ⚠️ 8건, 콘솔 에러 0건). 다만 아래 필수 조건 없이 지금 브랜치를 main에 그대로 머지하면 '기존 c-jelly-1은 건드리지 않음' 원칙이 깨집니다.

필수(푸시 전):
1. **폴더 분리**: 브랜치의 수정본 `drafts/c-jelly-1/`을 새 숨김 폴더(예: `drafts/f/`, 이름은 사용자 확인)로 복사합니다. main에 들어가는 diff에서 `drafts/c-jelly-1/`은 781861e 그대로여야 합니다. 머지 후 `git diff 781861e -- drafts/c-jelly-1`이 비어 있는지 확인합니다.
2. **drafts 목록에 노출하지 않기**: `drafts/index.html`에 F 카드나 링크를 추가하지 않습니다(사용자 요청 '내가 기억해둘께'). 새 폴더 안에서 `../../images`, `../shared/base.css` 같은 상대 경로가 같은 깊이에서 그대로 동작하는지 확인합니다.
3. **워크플로 경로(D2)**: `scripts/sync-upick-videos.mjs`의 DATA_FILE과 workflow의 `add-paths`를 시안 F 경로로 바꿉니다. 그대로 두면 매주 원본 c-jelly-1이 바뀝니다.
4. qa·designer·perf 보고서에 P1(깨짐)이 남아 있지 않아야 합니다.

권장(같이 처리하면 좋음, 요청 범위 안):
5. 푸터 X·Instagram 강조 흔적 정리, 'FOLLOW UPICK' 라벨 결정(D10)
6. PORTFOLIO 원판 카피(D8)
7. `_audit/` 제외(D9)

필수 1~4를 충족하면 **통과**입니다. 결정 대기 D1·D3·D4·D5·D6·D7은 쿼리 비교나 기본값이 이미 있어 푸시를 막지 않고, F를 올린 뒤 사용자가 고르면 됩니다.

---

## 수정 결과 (12/23 developer·perf-engineer)

- QA P2 1건(포트폴리오 IO 에러) 해결 → QA·PERF·DESIGN 보고서 기준 **P1·P2 깨짐 없음**(§5 게이트 4 충족). 각 보고서 맨 아래 '수정 결과' 참고.
- 성능 P1 4건 처리: projects 2.5MB → 1.2MB, vote 2.5MB → 0.77MB, 전환 본문 숨김 ~1.1s → ≤0.41s, CLS portfolio·award-detail·about → 0. vote CLS(단상 렌더)는 화면 변화가 필요해 보류.
- 디자인은 객관적 버그(VOTE 팝업 칩 가림·색 띠)만 수정. 결정 대기 항목(D1~D7, eyebrow 언어, `?getart=old`용 get-float 규칙 등)은 그대로 둠.
- 커밋·푸시는 하지 않음.
