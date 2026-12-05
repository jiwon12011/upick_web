# UPICK c-jelly 작업 인계 (2026-12-05)

## 실행·범위
- 정적 사이트, 빌드 없음. 레포 루트에서 `python3 -m http.server 8080`을 실행하고 `http://localhost:8080/drafts/c-jelly/`를 연다.
- 변경 범위는 `drafts/c-jelly/`만. 다른 시안과 `drafts/shared/base.css`는 수정하지 않는다.
- 디자인 계약은 `NEXT.md`의 **확정된 결정**을 따른다. 데스크톱 U는 착지 → 눌림 1회 → 짧게 녹아 사라짐, 모바일은 카드 위에서 왼쪽 리본 노출점으로 바톤 터치한다. 펜촉 라이딩은 복구하지 않는다.
- 리본 경로·굵기·방향, 커튼 radius와 기존 카피를 유지한다. 캐러셀 캡션/썸네일 정리 등 제외 항목과 01 폰 하트 탭 보류도 그대로다.

## 현재 구조
| 파일 | 책임 |
| --- | --- |
| `index.html`, `style.css` | 페이지 마크업, 흐름·단계 카드·리워드 배치 및 SVG 마스크 |
| `js/main.js` | 모듈 조립, GSAP 비동기 주입, 진단 패널 마운트 |
| `js/scroll.js` | 유일한 window scroll 리스너, 리본·폰·카드 진행, 섹션 구독, CHECK 및 X 알림 게이트 |
| `js/jelly-hero.js`, `css/hero.css` | U 경로·착지·녹음, 커튼과 제목 가시성. `scroll.js`가 실제 스크롤 위치를 전달 |
| `js/jelly-u.js` | three 기반 젤리 U 셰이더·모델·색 전환(`uGShift`). three 로드 전 SVG 폴백 |
| `js/ribbon.js` | 리본 경로·그리기·선단. `progressAt(docY)`, `tipPoint(len)`, `tangentAt(len)`, `lengthAtY` 제공 |
| `js/phone.js`, `css/phone.css` | 폰 목업과 자세 |
| `js/phone-screen.js`, `css/phone-screen.css` | `index.html`의 `.ps`/data-* 기반 폰 내부 UI. `screens[i].setCount()` 훅 |
| `js/motion.js`, `css/motion.css` | GSAP 카드·단계 타이핑·리워드 효과. 진행률은 엔진에서 수신 |
| `js/sections.js`, `css/sections.css` | 릴 마운트, 다운로드 U 드로잉, 하단 섹션·푸터 스타일 |
| `js/reel.js` | 7개 원본 영상 카드와 inert 복제 루프, 재생·포커스 이동 |
| `assets/bento-reference.html`, `assets/bento-tailwind.css` | 실제 사용 중인 iframe 벤토와 정적 Tailwind CSS. iframe 내부에서 드래그·테마 관리 |
| `js/bento-frame.js` | 유휴 시간 iframe 선로딩, ResizeObserver 기반 높이 동기화 |
| `js/alert.js`, `css/alert.css` | X 알림 카드 3장, 최소 450ms 간격. `scroll.onSection(..., { mode: 'pin' })`과 `registerAlertGate` 사용 |
| `js/inview.js`, `js/dev.js`, `js/diagnostics.js` | 화면 밖 반복 모션 정지, 로컬 옵션, 8초 rAF/long-task 계측 |

`bento-drag.js`와 `sections.js`의 인라인 벤토 헬퍼는 남아 있지만, 현재 벤토 UI의 수정 대상은 iframe의 `assets/bento-reference.html`이다.
GSAP·three·웹폰트는 외부 CDN 의존성이 남아 있다. Tailwind 런타임 CDN은 사용하지 않는다.

## 이번 수정
- `b593a0d`: 릴 포커스 이동 거리를 음수 modulo 대신 `[0, loop)`로 제한. 움직인 릴의 첫 원본 카드가 x≈-2266으로 밀리던 문제를 해결했다.
- `79bcc18`: X 알림 게이트와 기존 CHECK 게이트의 scroll 처리를 엔진의 기존 리스너로 통합했다. 알림 모듈의 독립 scroll 폴백도 제거했다.
- 로컬 `?gate=0`이 X 알림 게이트에도 적용된다. 기존에는 알림 끝에서 스크롤이 붙잡혀 푸터 검수와 일정한 계측 경로를 방해했다.
- 일반 모드의 3장 표시 대기·해제와 앵커/포커스 우회, reduced-motion 게이트 해제는 유지한다. 엔진 파기 시 등록한 게이트 리스너와 타이머도 정리한다.

## 로컬 검증 옵션
- `?snap=1&gate=0`: 즉시 스크럽, 두 게이트 모두 해제.
- `?perf=1&gate=0`: 측정 시작 버튼을 누른 뒤 8초 동안 스크롤. FPS·p95·33ms 초과 프레임·long task·LCP 표시.
- `?dev`: 벤토 다크 토글·Reset 표시.
- 옵션은 localhost/127.0.0.1/file 환경에서만 읽는다. 새 window scroll 리스너를 추가하지 않는다.

## 화면·접근성 검증
macOS Chrome 158.0.8127.108(headless, Playwright/CDP), 2026-12-05. 모바일은 뷰포트 에뮬레이션이며 실제 기기 검증은 아니다.

- 320 / 390 / 768 / 1024 / 1290 / 1440 / 1920px에서 히어로·커튼·착지·CHECK·리워드·벤토·X 알림·푸터 및 정/역 스크롤을 확인했다. 390은 DPR3, 나머지 DPR2.
- 전 폭에서 문서 가로 넘침 0px, 콘솔 error 및 pageerror 0건. GSAP·WebGL 활성화도 확인했다.
- 커튼 모서리에 흰 틈, U와 히어로/숨 고르기 제목의 가림은 검수 장면에서 발견하지 못했다. 모바일 리본 경로는 변경하지 않았다.
- 390/1440 `?dev` 다크모드 확인. 이전 빌드와의 픽셀 비교 자료는 없어 동일 픽셀임을 보장하지는 않는다.
- 실제 `prefers-reduced-motion: reduce` 에뮬레이션 및 실행 중 설정 전환: 리워드 image의 `clip-path=url(#reward-shape)` 유지, 바깥 원형 리빌 해제, 리본 dashoffset 0, U는 히어로의 문서 위치에 고정, X 알림 3장 즉시 표시.
- 릴을 20초 진행한 상태에서 390/1440의 원본 7개 카드를 Tab, 역방향 6개를 Shift+Tab으로 이동: 모든 포커스 카드가 뷰포트 안에 들어온다.
- 일반 모드에서 알림 게이트가 대기 후 해제되고, 푸터 이메일로 포커스를 옮기면 통과하는 것을 확인했다.
- `node --check`는 `js/*.js` 각각에 실행, 전부 통과. `git diff --check` 통과.

## 작은 QA 판단
- 이메일 링크 높이 **28.09px**: 24px 기준 충족, 기존 CSS 유지.
- 390 벤토 마지막 카드 → iframe 내용 하단 **32px**(iframe 높이 보정 +2px 별도). 다음 X 섹션 제목은 고정 내비 아래 100px 위치를 유지한다. 기존 160px 여백 문제에 추가 수정은 하지 않았다.
- 320 다운로드 제목은 한 줄, 실제 범위 **x=25.81~294.19px**. 화면 넘침 없음.
- CHECK 패널은 기존 흰색 알파 0.88, 모바일 설명 패널은 크림 알파 0.82다. 리본 분홍 비침을 확인했지만 읽기를 방해하는 결함으로 판단하지 않아 유지했다. 불투명 전환은 디자인 확인 사항이다.

## 성능 재측정
`?perf=1&gate=0`, 각 새 브라우저 컨텍스트에서 load 후 7초 대기 → 측정 시작 → rAF마다 문서 전체를 4초 하행/4초 상행. CDP CPU 1x/4x, 다른 검수 브라우저 작업과 동시에 실행하지 않았다. 수정 후 최종 측정:

| 뷰포트 / DPR | CPU | 평균 FPS | p95(ms) | >33ms 프레임 | Long tasks | LCP(ms) |
| --- | --- | --- | --- | --- | --- | --- |
| 1440×900 / 2 | 1x | 60.0 | 16.8 | 0/479 | 0 | 428 |
| 1440×900 / 2 | 4x | 59.8 | 16.7 | 2/477 | 0 | 344 |
| 390×844 / 3 | 1x | 59.9 | 16.8 | 1/478 | 0 | 172 |
| 390×844 / 3 | 4x | 59.9 | 16.7 | 1/478 | 0 | 1104 |

p95 ≤17.5ms와 long task 0 기준은 최종 4조건에서 충족했다. 평균은 59.8~60.0fps로 60fps 근처이며, 모든 조건이 정확히 60.0 이상인 것은 아니다. 드문 33ms 초과 프레임은 남아 있다.

수정 전 390/4x에서는 51ms long task 1회, 단독 재측정에서도 50ms 1회가 있었다. 해당 long-animation-frame은 script attribution이 비어 있어 특정 함수 원인으로 단정하지 않았다. 게이트 통합 후 최종 측정에서는 재현되지 않았지만, 한 번의 통과로 간헐적인 지연까지 해결됐다고 보지는 않는다.

FPS/p95는 rAF 간격 지표이며 GPU 프레임이나 실제 휴대폰 성능을 보장하지 않는다. LCP도 로컬 CDN/캐시 상태의 영향을 받는 탐색 지표다.

## 남은 확인
- 실제 iOS/Android 기기 및 Safari 성능은 미측정.
- CHECK 반투명 패널의 비침을 의도한 효과로 확정할지 디자인 확인이 남아 있다.
- 기존 푸터 약관/개인정보처리방침 링크는 `href="#"` 임시 상태다. 이번 범위에서 새 URL을 만들지 않았다.
- 01 폰 하트 탭은 계속 보류한다.
