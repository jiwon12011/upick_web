# 스크롤 연출·WebGL 랜딩 엔지니어링 지식

- 출처: upick_web `drafts/c-jelly` (2026-12-05~08). 정적 사이트, GSAP + three + SVG 리본.
- 이 파일은 취향이 아니라 기술적 사실·함정을 담는다.

## 스크롤 구조

- **window scroll 리스너는 하나만.** 진행 엔진(`scroll.js`) 하나가 구독자에게 값을 나눠 준다. decor.js가 이 규칙을 한 번 어겨 리스너가 추가됐고, 나중에 제거했다. 새 모듈을 넣을 때는 리스너가 몇 개인지 확인한다.
- **경로 페어링(fairing)에서 생기는 물결.** 가중치를 계단식으로 준 스무딩 창이나 짧은 knot 간격은 경로에 작은 물결을 만든다. 굵은 stroke에서는 이 물결이 울퉁불퉁하게 보인다. 매끄러운 가중치를 쓰고, knot 간격은 stroke 굵기보다 충분히 길게 둔다.

## 성능

- **측정 함정: `html{scroll-behavior:smooth}`.** 이 설정이 있으면 단순 `scrollTo` 루프 측정은 무효다(실제로 원하는 위치를 프레임마다 스크롤하지 않음). `scrollTo({top, behavior:'instant'})`를 쓴다. 이전 수치는 낙관적이었을 수 있다.
- **WebGL 리사이즈 이중 할당.** three에서 `setPixelRatio`와 `setSize`를 함께 부르면 버퍼를 두 번 재할당한다(4x CPU에서 최대 50ms 히치). `setDrawingBufferSize`를 한 번만 부르고, 크기가 같으면 건너뛰고, 픽셀 예산 상한을 둔다(2.5MP). 이렇게 해서 2560@2 long task 100~130ms가 0이 됐다.
- **상속되는 CSS 변수를 프레임마다 쓰면 비싸다.** `--hx`, `--arm`, `--bd`를 상위 요소에 매 프레임 쓰면 하위 트리 전체의 스타일이 재계산된다(프레임당 122~255회). 값을 대상 요소에 직접 쓰거나 transform으로 바꾸고, 변수가 꼭 필요하면 `@property { inherits: false }`로 등록한다.
- **SVG `<image>`는 `loading=lazy`를 무시한다.** IntersectionObserver로 `href`를 늦게 넣는다.

## 레이아웃·반응형

- **큰 화면 배율은 맞물린 요소 묶음 단위로 적용한다.** 서로 위치가 맞물린 장면(히어로·원판·리본·폰·리워드)은 vw를 그대로 쓴다. 독립 블록(섹션 글자·여백·내비)에만 완화 배율 `--vw`를 쓴다. 크기만 줄이고 배치를 그대로 두면 비율이 깨진다.
- **변형 클래스와 reduced-motion이 충돌한다.** `.is-lp` 같은 변형 클래스의 우선순위가 높아 reduced-motion 덮어쓰기를 이겼다. 변형 클래스를 추가하면 reduced-motion 규칙이 여전히 이기는지 확인한다.
- **iframe 안 정적 Tailwind 빌드.** 미리 빌드한 Tailwind CSS에는 새 arbitrary 클래스(`w-[37px]` 등)가 없다. 클래스를 추가하면 다시 빌드하거나 일반 CSS로 쓴다.

## 검수 환경 (병렬 에이전트)

- 병렬 에이전트가 puppeteer 브라우저 하나를 같이 쓰면 탭과 뷰포트가 서로 충돌한다. 에이전트마다 headless Chrome을 따로 띄우고 CDP 헬퍼로 연결한다.
- `python3 -m http.server`에 병렬 검수를 몰면 ERR_SOCKET / CONNECTION_RESET이 난다. 측정과 검수는 순차로 돌린다(성능 측정은 원래 단독 실행).
