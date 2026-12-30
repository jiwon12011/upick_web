// 메인 진입점 — 각 모듈을 마운트만 한다
// 스크롤 엔진·리본·섹션·히어로(젤리 U)는 즉시 시작하고, GSAP(CDN ESM)와 motion.js는 병렬로 받아 도착하면 주입한다(늦어도 적용).
// three(젤리 U의 WebGL)는 jelly-hero.js가 load/idle 뒤 따로 받는다. 실패해도 폴백 U + 완성된 선으로 정상 동작한다.
// 모듈은 정적 import 대신 각각 import()로 받는다: 하나가 실패해도(네트워크·404) 모듈 그래프 전체가 죽지 않고 그 기능만 빠진다.
//   요청은 index.html의 modulepreload가 HTML 파싱 중에 미리 건다(정적 import와 같은 시점 — 워터폴 없음).
//   모바일 메뉴·포커스 보정은 이 파일과 별개의 모듈 스크립트(index.html)라 여기 전부가 실패해도 동작한다.
const root = document.documentElement;
const load = (path) => import(path).catch((err) => { console.warn('[upick] 모듈을 받지 못해 건너뜀:', path, err?.message); return null; });
// 마운트 중 예외도 그 모듈만 잃는다(오류는 콘솔에 그대로 보고)
const run = (fn) => { try { return fn(); } catch (err) { reportError(err); return null; } };

const [
  ribbonM, phoneM, , scrollM, devM, sectionsM, dockM, jellyM, introM, breathM, adM, inviewM,
  diagM, decorM, getMotionM, cursorM, uplayM, , navM, gsapM, toTopM,
] = await Promise.all([
  './ribbon.js', './phone.js', './phone-screen.js', // 폰 화면 HTML 목업: 링 --p 계산 + 모션 핸들(screens) 노출
  './scroll.js', './dev.js', './sections.js', './dock.js', './jelly-hero.js', './intro.js', './breath.js',
  './ad-total.js',   // 칸3 광고 수(포트폴리오 데이터 개수) — 요청은 평가 즉시, 적용은 도착 때(원판은 기다리지 않음)
  './inview.js', './diagnostics.js',
  './decor.js',      // 플로 꾸밈: 왕관·소품(scroll.js 틱 훅)
  './get-motion.js', // 다운로드 U 마감: OS 버튼 순서(평가 시) + 진입 모션
  './cursor.js', './uplay-demo.js',
  './footer.js',     // 푸터 UPICK 더미(잼·아이템) 물리
  './nav.js',        // 모바일 내비: index.html이 먼저 붙인 같은 인스턴스(틱 훅은 아래 hero.onScroll)
  './gsap-load.js',  // GSAP URL 단일 출처(같은 모듈 캐시 인스턴스)
  './to-top.js',     // 맨 위로 버튼 + 로고(#top) 이동(틱 훅은 아래 hero.onScroll)
].map(load));

const dev = devM?.dev ?? new URLSearchParams();
const markOffscreen = inviewM?.markOffscreen ?? (() => {});
const GSAP_WAIT = 8000;       // GSAP 대기 상한(이후 포기). 그 전에는 늦게 도착해도 현재 스크롤 상태에 맞춰 주입한다.
const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
const kind = root.dataset.intro;
// 장면 인트로 모듈을 못 받으면 인트로 없이 바로 히어로(첫 페인트 가림 intro-quiet도 함께 푼다)
const IV = kind && await import('./intro-variant.js').then((m) => Promise.race([m.start(kind), timeout(400)]).then(() => m, () => m), () => { root.removeAttribute('data-intro'); root.classList.remove('intro-on', 'intro-quiet'); });

if (dev.get('cursor') !== '0') run(() => cursorM?.mountCursor());   // 커스텀 커서: 마우스 기기에서만 스스로 켠다(?cursor=0: 개발용 끄기). 인트로부터 보여야 해서 즉시
const ribbon = run(() => ribbonM?.mountRibbon(document.querySelector('[data-ribbon]')));
const phones = run(() => phoneM?.mountPhones(document.querySelectorAll('[data-phone]'))) ?? [];
const heroWrap = document.querySelector('[data-hero]');
const heroStage = document.querySelector('[data-hero-stage]');
const nav = run(() => navM?.mountNav());
const toTop = run(() => toTopM?.mountToTop({ cut: true }));   // cut: 핀 연출이 긴 랜딩은 부드러운 스크롤 대신 덮개 뒤 바로 이동
run(() => uplayM?.mountUplayDemo());

// 히어로는 핀 없이 일반 스크롤. 젤리 U는 fixed 캔버스가 실제 scrollY를 따라 내려온다(scroll.js의 onScroll 훅, 새 scroll 리스너 없음).
const jelly = heroStage ? run(() => jellyM?.mountJellyHero({ stage: heroStage, ribbon })) : null;
if (heroStage && !jelly) root.classList.add('no-jelly');   // 정지 폴백 U(css/hero.css)
// 인트로(sky안): html.intro-on일 때만 재생, 스킵 없음. 끝나면 done이 풀린다. 스크롤바 드래그로 y가 바뀌어도 인트로는 계속(젤리 U 포즈는 인트로가 소유)
const intro = run(() => (IV ? IV.mountIntroVariant({ jelly, kind }) : introM?.mountIntro({ jelly }))) ?? skipIntro();
let flushOnScroll = null;   // 지연 마운트 훅(아래). mountScroll의 첫 render가 부를 때는 아직 null
const onHeroScroll = (y) => { if (y > 0) flushOnScroll?.(); jelly?.setScroll(y); nav?.onScroll(y); toTop?.onScroll(y); };
const scroll = run(() => scrollM?.mountScroll({
  flow: document.querySelector('.c-flow'), ribbon, phones,
  // onScroll = scroll.js 틱(실제 scrollY). 첫 스크롤이면 지연 마운트를 이 프레임 안에서 먼저 끝낸다(새 scroll 리스너 없음)
  hero: heroWrap && heroStage ? { wrap: heroWrap, stage: heroStage, onScroll: onHeroScroll, onMeasure: () => jelly?.relayout() } : null,
})) ?? fallbackScroll();
run(() => breathM?.mountBreath({ scroll, jelly }));   // 원판 회전 구간(.c-breath pin, GSAP 불필요). U 물들임은 jelly.tint — 히어로 바로 아래라 즉시
// 칸3 광고 수: 기다리지 않는다(원판 마운트가 밀리지 않게). 도착하면 칸을 넣고, breath.js가 굴리기·접기 직전에 다시 읽어 롤에 넣는다.
// 롤이 이미 지났으면 넣은 최종값이 그대로 보인다. 실패 = 숫자 없는 문장
adM?.adTotal.then(adM.applyAdTotal, () => {});
markOffscreen(heroWrap);                    // 화면 밖이면 .is-offscreen: 히어로 무한 CSS 애니메이션 정지
markOffscreen(document.querySelector('[data-upf]'));   // 푸터 빛줄기: 모바일은 진입 때 1회(css/footer-b.css)

// 인트로 모듈이 없을 때: 오버레이를 걷고 히어로를 바로 보인다(intro.js의 재생 안 함 경로와 같음)
function skipIntro() {
  document.querySelector('.c-intro')?.remove();
  root.classList.remove('intro-on', 'intro-quiet');
  run(() => jelly?.intro?.end());
  return { active: false, done: Promise.resolve() };
}
// scroll.js가 없을 때: 젤리 U·내비 숨김만 실제 scrollY로 따라가게 하는 최소 틱(측정·리본·핀 없음)
function fallbackScroll() {
  let raf = 0;
  const tick = () => { raf = 0; onHeroScroll(scrollY); };
  addEventListener('scroll', () => { raf ||= requestAnimationFrame(tick); }, { passive: true });
  addEventListener('resize', () => run(() => jelly?.relayout()), { passive: true });
  tick();
  return { fallback: true };
}

// ---- 지연 마운트(perf): 첫 화면(히어로·원판) 아래 모듈은 유휴 시간에 붙인다 ----
// 로드 직후 메인 스레드 평가가 짧아지고, 측정 읽기도 유휴 시점의 깨끗한 레이아웃에서 한다.
// 모두 scroll.js 구독형(onSection/onMeasure/setDecor는 등록 즉시 현재 상태로 1회 적용)이라 늦게 붙여도 같은 화면이 나온다.
// 도달 전 보장: ① 유휴(최대 1.5s) ② 스크롤이 0을 벗어나는 첫 틱(앵커 점프·키보드·스크롤바 포함, 그 프레임 렌더 전에)
//   ③ 포커스 이동·해시 변경·앵커 클릭 ④ 딥링크(#download 등)로 시작하면 즉시.
//   가장 가까운 지연 모듈(왕관·소품, .c-flow)도 히어로 + 원판 pin(약 3~4 화면) 아래다.
const deferred = [
  () => (dev.get('decor') === '0' ? document.querySelector('[data-decor]')?.remove() : decorM?.mountDecor({ scroll, ribbon })),   // 왕관·소품(?decor=0: 개발용 끄기)
  () => sectionsM?.mountSections(),         // 하단 섹션(영상 마퀴·스토어 숨김 신호). 도킹보다 먼저: mountDock이 마퀴 카드(reel.js가 채움)를 센다
  // 후반부 전환: 리워드 블롭 줌아웃 도킹 → 영상 카드 부채(GSAP 불필요). 카드가 없으면 연출 없이 끝나므로 순서 중요.
  // dock.js가 없거나 마운트가 실패하면 첫 페인트 가림(html.dock-pending)을 여기서 푼다
  () => { if (!dockM || scroll.fallback || !run(() => (dockM.mountDock({ scroll, ribbon }), true))) root.classList.remove('dock-pending'); },
  () => markOffscreen(document.querySelector('[data-reel]')),   // 릴 마퀴 정지
  () => getMotionM?.mountGetMotion(),       // 다운로드 U 마감 진입(젤리 안착 · 제목 마스크 상승 · 버튼 순차)
  () => diagM?.mountDiagnostics(),
].map((fn) => () => run(fn));
const FLUSH_ON = ['focusin', 'hashchange'];
function flushDeferred() {
  flushOnScroll = null;
  if (!deferred.length) return;
  FLUSH_ON.forEach((t) => removeEventListener(t, flushDeferred, true));
  document.removeEventListener('click', onAnchorClick, true);
  while (deferred.length) deferred.shift()();
}
function onAnchorClick(e) { if (e.target instanceof Element && e.target.closest('a[href*="#"]')) flushDeferred(); }
function idleMount() {
  // 유휴 콜백 하나에 모듈 하나: 한꺼번에 붙이면 저사양 모바일에서 긴 작업이 된다 → 모듈별로 끊어 각 50ms 아래로
  if (deferred.length) deferred.shift()();
  if (deferred.length) requestIdleCallback(idleMount, { timeout: 500 });
}
// 복원된 스크롤(새로고침·뒤로)은 로드 뒤에 적용되므로 ②가 잡는다. 여기서 scrollY를 읽으면 강제 레이아웃이 한 번 더 돈다
if (location.hash || !heroWrap || !heroStage) flushDeferred();
else {
  flushOnScroll = flushDeferred;
  FLUSH_ON.forEach((t) => addEventListener(t, flushDeferred, true));
  document.addEventListener('click', onAnchorClick, true);
  if ('requestIdleCallback' in window) requestIdleCallback(idleMount, { timeout: 1500 });
  else setTimeout(flushDeferred, 300);
}

async function mountMotion() {
  if (scroll.fallback) return;
  try {
    const [gsapMod, motion] = await Promise.race([
      Promise.all([import(gsapM.GSAP_URL), import('./motion.js')]),
      timeout(+dev.get('gsapwait') || GSAP_WAIT),
    ]);
    const gsap = gsapMod.gsap || gsapMod.default;
    root.classList.add('has-gsap');
    scroll.refresh?.();                        // has-gsap 뒤 상태로 다시 측정·적용
    motion.mountSteps?.(gsap, scroll);
  } catch {
    // CDN 실패/타임아웃: 정지 레이아웃 유지(히어로는 GSAP와 무관하게 동작)
    scroll.refresh?.();
  }
}
// 인트로 동안은 GSAP 주입(mountSteps)을 미룬다(인트로 프레임과 경합 방지)
intro.done.then(mountMotion);

export { ribbon, phones, scroll, jelly };

// 디버그(헤드리스 캡처용): ?scrollto=1500 -> 로드 후 해당 위치로 실제 스크롤.
// 숫자가 아니면 선택자: ?scrollto=%23download&scrolladd=50 -> #download 윗변 + 50vh
if (dev.get('scrollto')) addEventListener('load', () => setTimeout(() => {
  const v = dev.get('scrollto'), el = isNaN(+v) ? document.querySelector(v) : null;
  const y = el ? el.getBoundingClientRect().top + scrollY + (+dev.get('scrolladd') || 0) * innerHeight / 100 : +v;
  scrollTo(0, y);
}, 600));
