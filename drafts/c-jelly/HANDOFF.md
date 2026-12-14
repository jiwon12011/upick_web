# UPICK c-jelly 작업 인계 (구조 갱신 2026-12-09 · 측정 기록 2026-12-05~06)

> 남은 결정·다음 할 일·결정 기록은 `NEXT.md`. 이 문서는 구조·실행·검증 방법과 당시 측정 기록이다.
> 개발팀 전달용 목표 스택: Next.js(App Router) + TypeScript + Tailwind, 모션은 GSAP·Three.js 유지. 현재 시안은 정적 HTML/바닐라 JS(ES 모듈)이며 전환 시점은 사용자 확인 후.

## 현재 기본값·비교 토글 (2026-12-09)
- 원판 스킨: 크림 LP 기본(`.c-breath.is-creamlp`), 젤리 판 토글(`?disc=jelly`). 선택은 클릭할 때만 localStorage(`upick-c-disc-v3`)에 저장, 쿼리가 우선. 톤암은 두 스킨 공통, 모바일은 판 층·톤암·토글 숨김.
- 히어로 테마: 아이스블루 기본 / 기본(`?hero=ice|classic`, 저장 키 `upick:hero-theme-v2`). 커튼 테마는 제거.
- 다운로드 티켓 모션(`js/get-motion.js`): `mix`(티켓 출력 진입 1회 + 절제된 스크롤 찢기)로 확정, 비교 쿼리 없음. reduced-motion이면 마운트하지 않음.
- X 알림 섹션: 메인에서 숨김, `?alert=1`이면 표시·마운트(head 인라인 스크립트 → `html.alert-on`).
- 꾸밈: 왕관 + 데스크톱 반짝이 2개(`?decor=0`으로 끄기). 잼·픽셀 소품은 제거.
- 인트로: 매 로드 재생(해시 딥링크·reduced-motion 생략, 로컬 `?intro=0|1`).

## 2026-12-06 결함 수정 (당시 기록)
- 추가 CTA·현재 단계 내비·섹션 재배치는 넣지 않고 재현된 결함만 수정했다.
- 히어로 제목의 idle 명도 변동과 U 뒤 잔상을 제거했다. U 홈 크기는 낮은 가로 화면에서 내비 하단 +20px 안쪽으로 제한한다.
- 데스크톱 착지 압축은 진입에서 준비해 접점에서 한 번 최대가 되도록 스크롤 위치와 동기화했다. 기존 녹음 거리·알파, 리본 경로와 모바일 바톤 터치는 유지한다.
- 단계 본문은 즉시 읽히는 원문으로 두고 배지·제목만 짧게 등장한다. 카드 중심이 화면 중앙을 지나면 제목도 완성한다.
- CHECK 게이트는 위 방향 네이티브 이동을 막지 않는다. 두 게이트 모두 다중 터치를 우회하고 단일 터치 복귀 시 좌표 기준을 다시 잡는다.
- 실제 Reward 앵커에 내비 회피 여백을 적용했다. 7개 폰 하트는 inert 장식으로 두되 data-vote 훅은 유지한다. 투표 기능 보류는 그대로다.
- reduced-motion 전환 시 리워드 SVG의 filter transition도 즉시 해제한다.
- 검증: 320/390/768/1024/1290/1440/1920 및 844×390. 제목 idle opacity 1, y=150 잔상 opacity 0, 문서 가로 넘침 0. 390/1440에서 600/1200/2000px/s 단계 설명 가독성, CHECK 25/50/75% 상태의 첫 역스크롤 이동, 합성 다중 터치 미취소·단일 복귀를 확인했다.
- Reward 앵커는 내비 하단 약16px 아래, reduced-motion에서 블롭 마스크 유지·진행 중 CSS animation/transition 0, 목업 하트는 접근성 트리 버튼에서 제외됨을 확인했다. 실제 휴대폰 핀치 확대는 미검증이다.


- 이번 수정 후 8초 성능 계측(기존과 같은 방법): 1440/DPR2 1x=60.0fps·p95 16.8ms·long task 0, 4x=59.8fps·16.8ms·50ms 1회. 390/DPR3 1x=59.9fps·16.8ms·0, 4x=59.8fps·16.7ms·50ms 1회. 간헐적 CPU 4x 지연은 남아 있으며 아래 12/05 통과 수치를 최신 무결점 결과로 해석하지 않는다.

## 실행·범위
- 정적 사이트, 빌드 없음. 레포 루트에서 `python3 -m http.server 8080`을 실행하고 `http://localhost:8080/drafts/c-jelly/`를 연다.
- 변경 범위는 `drafts/c-jelly/`만. 다른 시안과 `drafts/shared/base.css`는 수정하지 않는다.
- 디자인 계약은 `NEXT.md`의 **④ 결정 기록**을 따른다. 히어로 U는 원판 가운데 하단으로 내려와 pin 동안 머문 뒤 대각 노이즈 와이프로 퇴장한다(예전 '착지 → 눌림 → 녹음'·펜촉 라이딩은 삭제).
- 리본 경로·굵기·방향과 기존 카피를 유지한다. 캐러셀 캡션/썸네일 정리 등 제외 항목도 그대로다. 01 폰 하트는 데모 투표 버튼으로 동작한다(득표 카운트업·순위 교체).

## 현재 구조
| 파일 | 책임 |
| --- | --- |
| `index.html`, `style.css` | 페이지 마크업(head 인라인: 인트로·히어로 테마·X 알림 판정), 흐름·단계 카드·리워드 배치, flow 배경 |
| `js/main.js` | 모듈 조립, 첫 화면 아래 모듈 유휴 지연 마운트, GSAP 비동기 주입(인트로 뒤) |
| `js/scroll.js` | 유일한 window scroll 리스너, 리본·폰·카드 진행, 리워드 리빌, 섹션 구독, CHECK 및 X 알림 게이트 |
| `js/intro.js`, `css/intro.css` | 인트로 오버레이(차콜 + 테두리 프레임 → 로고 → paper 원 덮기 → 3D U 교체·착지) |
| `js/jelly-hero.js`, `css/hero.css` | 히어로 U 경로(히어로 → 원판), 커튼, 원판 끝 와이프(같은 three 캔버스 풀 모드). `scroll.js`가 실제 스크롤 위치를 전달 |
| `js/breath.js`, `css/hero.css` | 원판 회전 구간(.c-breath pin): 문구 회전, 색점 흡수, 톤암, 원판 스킨 토글. 모바일은 자막 넘김 + 칩 판 |
| `js/hero-theme.js`, `css/hero-theme*.css`, `assets/hero/` | 히어로 테마 장면(아이스블루) 인라인 삽입·비교 토글 |
| `js/jelly-u.js`, `js/brand.js` | three 기반 젤리 U 셰이더·모델 / 브랜드 그라데이션 단일 출처. three 로드 전 SVG 폴백 |
| `js/ribbon.js`, `css/ribbon-fx.css` | 리본 경로·그리기·선단. `progressAt(docY)`, `tipPoint(len)`, `tangentAt(len)`, `lengthAtY` 제공 |
| `js/decor.js`, `css/decor.css`, `assets/decor/` | 왕관 착지·반짝이 2개(scroll.js 틱 훅, 자체 리스너 없음) |
| `js/phone.js`, `css/phone.css` | 폰 목업과 자세 |
| `js/phone-screen.js`, `css/phone-screen.css` | `index.html`의 `.ps`/data-* 기반 폰 내부 UI, 데모 투표·자동 시연. `screens[i].setCount()` 훅 |
| `js/motion.js`, `css/motion.css` | GSAP X 카드 scrub·단계 설명·리워드 진입. 진행률은 엔진에서 수신 |
| `js/dock.js`, `css/dock.css` | 리워드 블롭 줌아웃 도킹 → 영상 카드 부채(GSAP 불필요) |
| `js/sections.js`, `css/sections.css` | 영상 마퀴 마운트·다운로드/푸터 노출 신호, 하단 섹션 스타일(다운로드 티켓 모션 CSS 4-3 포함) |
| `js/get-motion.js`, `js/finale.js` | 다운로드 티켓 모션 / 다운로드 제목 흐림→선명 |
| `js/footer.js`, `css/footer.css` | 클라우드 푸터 모션·모바일 사업자 정보 토글 |
| `js/focus.js`, `js/ease.js` | 키보드 포커스 화면 안 유지 / 이징 2종(CSS `--ease-flow`·`--ease-jelly`와 같은 값) |
| `js/reel.js` | 7개 원본 영상 카드와 inert 복제 루프, 재생·포커스 이동 |
| `assets/bento-reference.html`, `assets/bento-tailwind.css` | 실제 사용 중인 iframe 벤토와 정적 Tailwind CSS. iframe 내부에서 드래그·테마 관리 |
| `js/bento-frame.js` | 유휴 시간 iframe 선로딩, ResizeObserver 기반 높이 동기화 |
| `js/alert.js`, `css/alert.css` | X 알림 카드 3장, 최소 450ms 간격. `scroll.onSection(..., { mode: 'pin' })`과 `registerAlertGate` 사용. 메인에선 `?alert=1`일 때만 |
| `js/inview.js`, `js/dev.js`, `js/diagnostics.js` | 화면 밖 반복 모션 정지, 로컬 옵션, 8초 rAF/long-task 계측 |

벤토 UI는 iframe의 `assets/bento-reference.html`만 수정 대상이다(예전 `bento-drag.js`·`sections.js` 인라인 벤토 헬퍼는 제거됨).
GSAP·three·웹폰트는 외부 CDN 의존성이 남아 있다. Tailwind 런타임 CDN은 사용하지 않는다.

## 2026-12-05 수정 (당시 기록)
- `b593a0d`: 릴 포커스 이동 거리를 음수 modulo 대신 `[0, loop)`로 제한. 움직인 릴의 첫 원본 카드가 x≈-2266으로 밀리던 문제를 해결했다.
- `79bcc18`: X 알림 게이트와 기존 CHECK 게이트의 scroll 처리를 엔진의 기존 리스너로 통합했다. 알림 모듈의 독립 scroll 폴백도 제거했다.
- 로컬 `?gate=0`이 X 알림 게이트에도 적용된다. 기존에는 알림 끝에서 스크롤이 붙잡혀 푸터 검수와 일정한 계측 경로를 방해했다.
- 일반 모드의 3장 표시 대기·해제와 앵커/포커스 우회, reduced-motion 게이트 해제는 유지한다. 엔진 파기 시 등록한 게이트 리스너와 타이머도 정리한다.

## 로컬 검증 옵션
- `?snap=1&gate=0`: 즉시 스크럽, 두 게이트 모두 해제.
- `?perf=1&gate=0`: 측정 시작 버튼을 누른 뒤 8초 동안 스크롤. FPS·p95·33ms 초과 프레임·long task·LCP 표시.
- `?dev`: 벤토 다크 토글·Reset 표시.
- 그 외: `?decor=0`(꾸밈 끄기), `?scrollto=1500` 또는 `?scrollto=%23alerts&scrolladd=50`(헤드리스 캡처), `?ribbon=full`, `?hp=0.4`, `?gsapwait=ms`, `?pose=wide` — 목록은 `js/dev.js` 주석.
- 옵션은 localhost/127.0.0.1/file 환경에서만 읽는다(`js/dev.js`). 예외: `?intro=`·`?alert=1`은 head 인라인 스크립트, `?disc=`·`?hero=`는 시안 비교용이라 어디서나 읽는다. 새 window scroll 리스너를 추가하지 않는다.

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
- 아래 화면·성능 수치는 12-05~06 기준이다. 이후 히어로·원판·와이프·꾸밈·푸터가 크게 바뀌어 최신 값이 아니다(전 폭 회귀는 `NEXT.md` ③).
