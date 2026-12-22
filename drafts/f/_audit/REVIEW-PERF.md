# REVIEW-PERF — c-jelly-1 (12-23 변경분 중심)

작성: perf-engineer · 2026-12-23 · **점검만, 코드는 고치지 않았습니다**
대상: `781861e..HEAD` (14커밋, c-jelly-1 63파일 +3743/−487)

## 측정 방법
- headless Chrome(puppeteer), 모바일 에뮬(390×844, DPR 3, iPhone UA), **Slow-4G(1.6Mbps·RTT 150ms) + CPU 4x**, 캐시 끔. 스크롤 프레임은 DPR 2 + CPU 1x/4x, 휠 100px씩 60ms 간격.
- 지표: PerformanceObserver(LCP·CLS·longtask·paint), CDP Network(요청·전송량), CDP Tracing(스크롤 구간), rAF 호출 출처 집계(래퍼로 스택 파일:줄 기록).
- 스크립트: `/private/tmp/claude-501/s/869466378638/scratchpad/perf2/` (`load.js` · `runtime.js` · `jankloc.js` · `prof.js` · `ptcheck.js` · `cls.js`), 원자료 `mobile.json` · `raf.json` · `scroll.json`.
- ⚠️ 로컬 서버가 Python SimpleHTTP라 **gzip/brotli 없음·캐시 헤더 없음**. JS/CSS 용량은 실제 배포보다 3~4배 크게 나옴 → 절대값보다는 페이지끼리 비교와 원인을 보세요. 이미지·폰트는 원래 압축된 형식이라 수치가 그대로 유효합니다.

## 페이지별 요약 (모바일 · Slow-4G · CPU 4x · 캐시 끔)

| 페이지 | 요청 | 전송 | 이미지 | 폰트 | FCP | LCP(요소) | CLS | 긴 작업(합/최대) |
|---|---|---|---|---|---|---|---|---|
| 메인 `?intro=0&gate=0` | 89 | 1.30MB | 91KB | 340KB(14) | 2.9s | 2.9s H1 제목 | 0.001 | 481 / 238ms |
| 메인 기본(인트로) | 98 | 1.56MB | 152KB | 370KB | 3.0s | 3.3s H1 | 0.001 | 758 / 347ms (three 129KB 포함) |
| vote | 50 | **2.48MB** | **1.85MB** | 287KB | 1.7s | 1.7s | **0.157** | 89 / 89ms |
| portfolio | 86 | 1.80MB | 834KB(32) | 409KB(16) | 2.1s | 2.1s P | **0.23** | 646 / 127ms |
| projects | 56 | **2.51MB** | **1.65MB** | 308KB | 2.2s | 3.2s B | 0 | 196 / 146ms |
| award-detail | 41 | 0.61MB | 0 | 254KB | 1.8s | 2.4s H1 | **0.22** | 0 |
| about | 65 | 0.76MB | 102KB | 260KB | 2.1s | 2.1s | **0.29** | 605 / 125ms |

- GSAP는 **모든 페이지에서 `gsap@3.12.7/+esm` 1회만** 받습니다(중복 없음). about만 `ScrollTrigger/+esm` 17KB 추가, 이것도 gsap을 다시 받지 않습니다. `gsap-load.js`·`main.js`·`about-motion.js`가 같은 URL을 쓰기 때문에 모듈 캐시에서 같은 인스턴스를 씁니다. 다만 URL 문자열이 3곳에 중복돼 있습니다(P3).
- Fredoka `text=` 서브셋은 **3KB**, 제목이 첫 페인트 전에 도착해 LCP=FCP로 손해가 없습니다. `?titlefont=` 후보는 쿼리를 줄 때만 받습니다(기본 비용 0). 다운로드 후보 c/d/e/feed도 쿼리를 줄 때만 CSS와 모듈을 받습니다(기본 비용 0). 둘 다 문제없습니다.
- 푸터 물리 rAF는 IntersectionObserver와 visibilitychange로 막혀 있어 **화면 밖에서는 0회**, 푸터가 보일 때 약 13회/s(쉬는 중)입니다. 문제없습니다.

---

## P1 — 바로 체감되는 것

### P1-1. projects 시상식 포스터 원본이 과대: `apan-star-awards-2026.webp` 5455×7714, **1.03MB**를 166×249로 표시
- 근거: projects 이미지 1.65MB 중 1.47MB가 포스터 3장입니다(apan 1031KB · km-chart 274KB(2388×3371) · d-awards 162KB). 화면 표시 크기 대비 apan은 **11배**(DPR 3 기준), km-chart는 4.8배입니다. `page.js:233`에서 `loading='eager'`이고 width/height가 없습니다.
- 개선: 포스터를 **긴 변 1000px 안팎 webp(q≈75)**로 다시 뽑습니다(카드 최대 표시 폭 약 330px × DPR 3). award-detail의 큰 포스터용으로 1600px을 하나 더 두고 `srcset`을 씁니다. 첫 화면 밖 카드는 `loading='lazy'`, 크기 예약을 위해 `width/height`를 넣습니다.
- 예상: projects 전송 **2.5MB → 약 1.1MB**, Slow-4G 기준 load가 약 7s 단축됩니다. 디코딩 메모리도 apan 한 장에서 약 168MB → 약 6MB로 줄어듭니다(모바일 크래시 위험 제거).

### P1-2. vote 배너가 PNG 원본, lazy 없음: `poll-pick-of-year-final.png` **952KB**, `poll-position-awards-final.png` 444KB, `poll-february-birthday.png` 125KB
- 근거: vote 전송 2.48MB 중 이미지가 1.85MB입니다. 6장 모두 294×210으로 표시되는데 원본은 1235×751입니다. `js/vote/page.js:37`의 `node('img')`에 lazy가 없어서 첫 화면 밖 4장(top 1851~2888px)도 즉시 받습니다.
- 개선: PNG 3장을 **webp 900w(q≈78)**로 바꿉니다(예상 각 60~110KB). `image.loading='lazy'`와 `decoding='async'`를 넣습니다. 첫 2장은 eager로 둡니다.
- 예상: vote 전송 **2.5MB → 약 0.9MB**, Slow-4G load 12.4s → 약 5s.

### P1-3. 오늘 추가된 페이지 전환: 들어올 때 본문이 **GSAP 도착을 기다리며 숨어 있음** → LCP 지연, 나갈 때 내비게이션 +300~550ms
- 근거(vote → portfolio 실제 링크 클릭, Slow-4G·CPU 4x·캐시 끔): `html.pt-enter` 1913ms → 2942ms. 본문이 **약 1.03초 투명**했고 FCP 1916ms(네비 링크)인데 LCP(P)는 **2956ms**입니다. 같은 페이지를 그냥 로드하면 LCP=FCP입니다. 캐시가 있으면 이 차이는 거의 사라지지만(무스로틀 측정 68ms), 첫 방문 저속망에서는 그대로 드러납니다.
- 나가기: vote·award-detail처럼 원래 GSAP을 안 쓰는 페이지는 **클릭 순간 GSAP(25KB)을 받기 시작**하고, 페이드 .3s와 안전 타이머(최대 .55s)가 끝난 뒤에야 `location.href`가 실행됩니다. 내부 이동마다 고정 지연이 붙습니다.
- 개선(둘 다 스택 규칙 안에서 가능):
  1. **opacity 페이드만 하므로 GSAP 대신 WAAPI나 CSS transition**을 씁니다(CLAUDE.md "단순 모션은 직접 JS·CSS OK"). 그러면 로더 import, modulepreload, GSAP 대기가 모두 사라집니다. 숨김은 `html.pt-enter main{opacity:0}` → DOMContentLoaded에서 클래스를 바꾸는 CSS transition 한 줄이면 됩니다.
  2. GSAP을 유지한다면 안전 해제 타이머를 1200ms → **약 400ms**로 줄이고, 나가기는 클릭 직후 바로 이동을 예약합니다(페이드 .2s). 또는 `pointerdown`/hover 시점에 GSAP과 다음 문서를 `<link rel=prefetch>`로 미리 받습니다.
- 예상: 전환 진입 LCP 지연 **약 1.0s → 0**(저속 첫 방문), 내부 이동 체감 지연 −0.3s 안팎.

### P1-4. CLS — 오늘 바뀐 portfolio·award-detail에서 큰 레이아웃 이동
| 페이지 | CLS | 원인(previous→current rect) |
|---|---|---|
| portfolio(모바일) | **0.23** | 히어로 아트(필름 릴)가 JS로 붙으면서 `.ap-disc` y239→577, `.sc-links` y324→668, 아래 `#portfolio-feature`까지 밀림. `[data-hero-art]`(`.sc-art`) 빈 상자가 높이를 예약하지 않음 |
| award-detail | **0.22**(모바일) / 0.11(데스크톱) | `<main>`이 비어 있다가 `award-detail.js`가 채우면서 푸터가 y287→529로 밀림 |
| about(기존) | **0.29** / 0.14 | `.ab-hero__inner` h338→571, `ab-hero__mask` 줄 높이 214→153. 히어로 변형(`about-preview.js`가 `data-v` 지정)과 마스크 리빌이 첫 페인트 뒤에 적용됨 |
| vote(기존) | 0.16(모바일 DPR3 1회) / 0.09(데스크톱) | `.ab-wrap` 높이 512→540, JS로 목록을 렌더한 뒤 히어로·목록 높이가 바뀜 |
- 개선: `.sc-art{aspect-ratio:1}`(릴과 같은 비율)처럼 JS가 채울 컨테이너의 크기를 CSS로 먼저 예약합니다. award-detail은 `main{min-height:100svh}`나 히어로 스켈레톤(포스터 3/4 상자)을 HTML에 미리 둡니다. about은 기본 변형을 head 인라인 스크립트(이미 있는 `data-hero` 처리 자리)에서 `data-v`로 미리 붙입니다.
- 예상: 네 페이지 모두 CLS **< 0.05**(Good 0.1 기준 통과).

---

## P2 — 고치면 확실히 좋아지는 것

### P2-1. portfolio·projects: **무한 GSAP 회전 원판이 화면 위에 있는 동안 GSAP ticker를 60fps로 계속 돌림**(autoplay-toggle, 오늘 추가)
- 근거: 첫 화면에서 가만히 3초 동안 rAF 출처가 `gsap` 180회(=60/s)였고 다른 출처는 0입니다. `autoplay-toggle.js:67` `gsap.to(ring,{rotation:360,svgOrigin,repeat:-1})`는 SVG transform 속성을 매 프레임 메인 스레드에서 씁니다. 화면 밖에서는 IO로 멈추는 게 확인됐습니다(푸터 근처 0회).
- 개선: 일정한 무한 회전은 **CSS `@keyframes rotate` + `animation-play-state`**로 바꿉니다(합성 스레드에서 돌고 메인 스레드 비용 0). 브레이크 감속 연출이 필요하면 WAAPI `anim.playbackRate`를 보간합니다(필름 릴이 이미 이 방식). GSAP은 토글 순간의 감속에만 씁니다.
- 예상: 페이지 대기 중 메인 스레드 rAF 60/s → 0. 저사양 모바일 배터리와 스크롤 여유가 늘어납니다.

### P2-2. portfolio 필름 릴: 썸네일 28장 × 2(루프 복제) = **56 img**, 대형 썸네일 3장
- 근거: 릴 4줄 × 7장 × 2벌, `mqdefault.jpg` 320×180(8~16KB, 합계 약 370KB / 28회 고유 요청)이 128×83으로 표시됩니다. 적당한 크기입니다. WAAPI translate3d 무한(합성 전용)이라 스크롤 중 프레임 드롭은 없었습니다(CPU 4x p95 16.8ms). 다만 같은 화면에 `maxresdefault.jpg` 3장(204+163+103 = **470KB**, 1280×720을 351×197로 표시)이 함께 뜹니다.
- 개선: 피처 포스터는 `sddefault`(640×480, 약 40KB) 또는 `hqdefault`로 바꿉니다. 릴은 줄마다 첫 묶음만 eager, 복제 묶음은 같은 URL이라 추가 요청이 없으니 그대로 둡니다. `.sc-reel__track{will-change:transform}` 4개 레이어는 괜찮습니다.
- 예상: portfolio 이미지 834KB → 약 450KB.

### P2-3. portfolio·projects: `youtube-ads.js` **160KB**(비압축) 데이터를 정적 import
- 근거: 영상 메타데이터 전체(약 4.6k줄)를 page.js, portfolio-hero.js, project-art.js가 정적 import합니다. projects는 이 중 몇 개만 씁니다. gzip하면 약 25KB로 예상되지만 파싱 비용은 남습니다.
- 개선: 이식할 때 서버(RSC)에서 필요한 개수만 잘라 넘깁니다. 시안에서는 그대로 둬도 됩니다.

### P2-4. 메인 스크롤: 모바일 CPU 4x에서 **c-breath → c-flow 첫 파트 구간에 프레임 드롭이 몰림**
- 근거: 전체 스크롤 평균 53fps, p95 33ms, 33ms 넘는 프레임 12개(CPU 1x에서는 58fps, p95 16.8ms). 드롭 위치는 scrollY 700~1900(c-breath·c-flow>c-part)에 집중되고 reward 2, download 1입니다. 같은 구간 Trace(약 2s): `scroll.js:518 tick` **216ms**, Layerize 209ms, UpdateLayoutTree 194ms, Paint 188ms.
- 해석: 스크롤 틱에서 쓰는 스타일이 매 프레임 스타일 재계산과 레이어 재구성을 부릅니다(합성 전용 속성 외에 CSS 변수, 클래스 토글을 같이 쓰는 것으로 보임). 오늘 바뀐 건 scroll.js +5줄 정도라 기존 비용이 대부분입니다.
- 개선: tick에서 바꾸는 CSS 변수를 상위 요소가 아니라 **실제로 움직이는 요소에만** 씁니다(상속 범위가 넓으면 하위 전체 스타일을 다시 계산함). `contain: layout paint`를 섹션 단위로 넣습니다. 레이어 수(Layerize 209ms)를 DevTools Layers 패널에서 확인해 정적인 `will-change`를 정리합니다. motion-engineer와 같이 봐야 합니다.

### P2-5. 메인 보상 섹션 사진 `main-reward-new-york-times-square.jpg` 2560×1440 **639KB**(JPG) + portrait 225KB
- 근거: 인라인 스크립트(index.html:644)가 SVG 마스크 이미지로 넣습니다. 첫 로드에는 받지 않는 것을 확인했지만, 스크롤로 도달하면 639KB를 받습니다.
- 개선: webp 1600w(약 150KB)와 모바일 portrait webp 800w(약 60KB).
- 예상: 해당 구간 진입 시 −650KB.

### P2-6. 폰트: Pretendard dynamic-subset이 **페이지마다 10~16개 조각, 250~410KB**
- 근거: 메인 14개 340KB, portfolio 16개 409KB입니다. 메인은 벤토 iframe이 **Plus Jakarta Sans(27KB) + Pretendard static CSS**를 따로 한 번 더 받습니다.
- 개선: 이식할 때 `next/font/local`로 Pretendard를 KS X 1001 2,350자 서브셋 woff2(굵기 범위 variable 1장, 약 300KB 이하·1요청) 또는 실제로 쓰는 굵기만 self-host합니다. 벤토는 iframe을 없애고 컴포넌트로 옮기면 폰트를 한 번만 받습니다.

### P2-7. 렌더 차단 CSS: 메인 **27개**, 서브 14~15개 스타일시트 + 서드파티 CSS 2곳(jsDelivr Pretendard, Google Fonts)
- 근거: Slow-4G에서 FCP가 메인 2.9s, 서브 1.7~2.2s입니다. `fonts.googleapis.com`에는 preconnect가 없습니다(gstatic만 있음).
- 개선(시안): `<link rel="preconnect" href="https://fonts.googleapis.com">` 한 줄 → 약 1 RTT(150ms) 단축. 이식할 때는 번들링되므로 자연히 해결됩니다.

---

## P3 — 작은 것

- **WINNER 컨페티**(오늘): 조각 74개(폰 안 40 + 왕관 34)를 WAAPI로 transform·opacity만 움직이고, 끝나면 `remove()`합니다. 구조는 좋습니다. 다만 `.wb-p{will-change:transform,opacity}` 때문에 한순간 레이어가 74개 생깁니다. WAAPI가 transform을 알아서 합성 레이어로 올리므로 `will-change`는 빼도 됩니다(저사양 GPU 메모리 스파이크 완화). `.wb-ring`의 box-shadow 애니메이션 .9s는 1회라 문제없습니다.
- **GSAP URL 중복 정의**: `main.js:27`, `about-motion.js:15`, `gsap-load.js:3`, `page-transition.js`(modulepreload 문자열). 버전을 바꿀 때 한 곳만 바뀌면 **GSAP을 두 벌 받게** 됩니다. `gsap-load.js`의 `GSAP_URL`을 단일 출처로 씁니다.
- **앱 아이콘 `upick-app-icon.webp` 240×240을 3회 요청**(메인, 캐시를 끈 측정 기준이라 실제로는 1회), 표시는 26~32px입니다. 96px 버전 하나로 충분합니다.
- **about 파트너 로고 20개 lazy 누락**(top 약 5190px, 원본 SVG/PNG 최대 1000×294 → 66×19 표시). 루프 복제분에만 lazy가 있습니다. 원본에도 `loading="lazy"`를 넣고 PNG 로고는 작게 다시 뽑습니다.
- **about 대기 중 rAF**: 첫 화면에서 `about-globe.js:64` 60/s + gsap ticker 약 124/s입니다(ScrollTrigger와 무한 트윈 추정). 푸터 근처에서도 gsap이 65/s로 돕니다. 화면 밖 무한 트윈을 `ScrollTrigger toggleActions`나 IO로 멈춥니다.
- `img/earth-u.gif` **2.86MB**: `?intro=gif` 변형 전용이라 기본 비용은 0입니다. 채택한다면 반드시 mp4/webm(약 300KB)로 바꿔야 합니다.
- `js/dev.js` 요청이 한 번 `ERR_SOCKET_NOT_CONNECTED`(SimpleHTTP 동시 연결 한계로 추정, 재현 안 됨)로 실패했습니다. 배포 서버에서는 무관합니다.

---

## Next.js 이식 시 성능 주의점
1. **이미지는 전부 `next/image`**(`sizes` 필수, 포스터·배너는 원본을 1000~1600px로 다시 뽑아 넣기)로 넣고, LCP 후보에만 `priority`를 줍니다. YouTube 썸네일은 `remotePatterns`에 i.ytimg.com을 등록하고 `mqdefault`/`sddefault`를 씁니다.
2. **폰트는 `next/font`**(Fredoka 서브셋, Pretendard local)로 self-host합니다. 서드파티 CSS 2곳의 렌더 차단과 FOUT로 인한 CLS가 사라집니다. `adjustFontFallback`으로 크기를 보정합니다.
3. **GSAP·three는 클라이언트 컴포넌트에서 `dynamic import`**(three는 지금처럼 idle 뒤에 로드), `gsap`은 한 모듈에서만 import(`lib/gsap.ts`)합니다. ScrollTrigger는 about에만 둡니다. `useGSAP`/cleanup으로 라우트 이동 시 무한 트윈과 rAF를 반드시 kill합니다(SPA에서는 페이지를 떠나도 계속 돕니다).
4. **페이지 전환**은 App Router에서 문서를 새로 로드하지 않으므로 지금의 sessionStorage + 숨김 방식은 버리고, `template.tsx` 진입 페이드(CSS/WAAPI) 또는 View Transitions로 바꿉니다. **본문을 opacity 0으로 SSR하지 않습니다**(LCP 지연).
5. JS로 채우는 영역(포트폴리오 릴, 수상 상세, 투표 목록)은 **서버 컴포넌트에서 마크업을 미리 렌더**해 CLS를 원천 차단합니다. `youtube-ads` 같은 큰 데이터는 서버에서 필요한 만큼만 잘라 넘깁니다.

---

## 수정 결과 (12/23 developer·perf-engineer)

측정 조건 동일(390×844 DPR3 iPhone UA, Slow-4G 1.6Mbps·RTT150, CPU 4x, 캐시 끔). '전' = 같은 머신에서 git HEAD 트리를 별도 포트로 띄워 같은 스크립트로 잰 값.

| 항목 | 결과 | 전 → 후 |
|---|---|---|
| P1-1 시상식 포스터 | ✅ | `apan`·`km-chart`를 긴 변 1000px(`-1000h.webp`, 45KB·44KB)과 1600px(`-1600h.webp`, 82KB·73KB) 새 파일로(원본 보존). 카드·다른 시상식 카드는 1000h, 상세 히어로는 `srcset`(708w/1132w, eager·fetchpriority 유지). projects 카드 img `loading=lazy` + `width/height`. **projects 전송 2,509KB → 1,200KB(이미지 1,651 → 366KB), load 12.8s → 6.4s** |
| P1-2 VOTE 배너 | ✅ | PNG 3장 → webp(`-900w.webp` 47KB·32KB, 2월 생일은 원본 751w라 확대 없이 `poll-february-birthday.webp` 41KB). 배너 img를 처음부터 DOM에 넣어 `loading=lazy`가 실제로 동작(3번째 카드부터, 첫 2장 eager) + `decoding=async` + `width/height`. **vote 전송 2,477KB → 774KB(이미지 1,853 → 147KB), load 12.4s → 4.0s** |
| P1-3 페이지 전환 | ✅ | GSAP 의존 제거 → WAAPI 페이드(들어오기 .4s, 나가기 .22s·최대 .3s 후 이동), 숨김 안전 해제 1.2s → .4s, modulepreload·로더 import 삭제. vote → portfolio(저속): **본문 숨김 1.08~1.21s → 0.28~0.41s, 본문 보이기 시작 2.94s → 2.16~2.23s, 텍스트 LCP 2.96s → 2.17s**. 클릭 → 다음 문서 요청(무스로틀) 311~407ms → 240~264ms. 동작 동일(네비 고정·본문만, reduced-motion 끔, bfcache 복구 확인). 진입 페이드 시작값은 .01(0에서 시작하는 합성 애니메이션은 Chrome이 LCP를 늦게 기록함) |
| P1-4 CLS | ✅ / 일부 보류 | portfolio `[data-page=portfolio] .sc-art{aspect-ratio:1}`(≤767, 390 실측 331×331): **0.23 → 0**. award-detail `main:has(>.award-detail){min-height:100svh}`: **0.22 → 0**(데스크톱도 0). about: 기본 변형 `data-v="F"`와 지구본 자리 `.world-art`를 HTML에 미리 둠: **0.29 → 0(모바일), 0.137 → 0(데스크톱)**, LCP 1.81 → 1.84s(서브카피 등장 keyframes 시작 opacity를 .01로 바꿔 LCP 오기록 3.4s 방지). **vote는 보류**: 원인 = 첫 페인트 뒤 JS가 단상(#podium, 폭×0.75+월 선택 56+안내 18px)을 그려 히어로가 25 → 540px로 커지고 #polls가 밀림(데스크톱 0.09, 모바일은 타이밍에 따라 0~0.157). 로딩 중 빈 상자를 키우는 건 화면 변화라 손대지 않음 |
| P2-1 원판 회전 | ✅ | GSAP 무한 트윈 → CSS `@keyframes`(`<svg>` 루트 `rotate`, 합성), 멈춤·화면 밖은 `animation-play-state`(각도 유지), reduced-motion은 `animation:none`. 감속 연출은 생략. 대기 3초 rAF **180 → 0**(portfolio·projects). aria-pressed·문구 토글 동일 |
| P2-2 피처 포스터 | ✅ | ≤767에서 YouTube `maxresdefault`(1280) → `sddefault`(640, 4:3 띠는 16:9 cover로 정확히 잘림): 피처 + 사례 카드. 데스크톱(피처 표시 1296px)은 maxres 유지. portfolio 이미지 834KB → 474KB, 전송 1,798 → 1,413KB |
| P2-7 preconnect | ✅ | index에 `fonts.googleapis.com` preconnect |
| P3 GSAP URL | ✅ | `gsap-load.js`에 `GSAP_VER`·`GSAP_URL`·`ST_URL` 단일 정의, main.js·about-motion.js가 import(동적 import 대상 URL 동일 → 같은 인스턴스). index.html의 modulepreload(HTML)는 주석으로 동기화 표시 |
| P3 컨페티 will-change | ✅ | `.wb-p` will-change 제거 |
| P2-3~6, P3 나머지 | 보류 | 범위 밖(이식 시·사용자 결정) |

남은 것: **portfolio LCP 수치가 1.94s(P) → 5.8~6.2s(릴 썸네일 IMG)로 바뀜.** 체감 퇴보가 아니라 CLS 수정의 부작용 — 히어로 아트 자리를 예약하자 큰 캡션 문단이 첫 화면 밖으로 나가고, 원래 6초쯤 도착하던 릴 썸네일(youtube-ads.js 160KB 파싱 뒤 28장 요청)이 가장 큰 요소가 됨. 다음 단계 후보: 첫 줄 썸네일 `fetchpriority=high` 또는 이식 시 서버에서 릴 마크업·썸네일 URL을 미리 렌더. 스크립트: `/private/tmp/claude-501/s/869466378638/scratchpad/fix/`(load.cjs·ptcmp.cjs·vh.cjs, 원자료 before.json·after.json·after2.json).
