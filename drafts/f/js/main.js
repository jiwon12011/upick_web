// 시안 C 진입점 — 각 모듈을 마운트만 한다
// 스크롤 엔진·리본·섹션·히어로(젤리 U)는 즉시 시작하고, GSAP(CDN ESM)와 motion.js는 병렬로 받아 도착하면 주입한다(늦어도 적용).
// three(젤리 U의 WebGL)는 jelly-hero.js가 load/idle 뒤 따로 받는다. 실패해도 폴백 U + 완성된 선으로 정상 동작한다.
import { mountRibbon } from './ribbon.js';
import { mountPhones } from './phone.js';
import './phone-screen.js'; // 폰 화면 HTML 목업: 링 --p 계산 + 모션 핸들(screens) 노출
import { mountScroll } from './scroll.js';
import { dev } from './dev.js';
import { mountSections } from './sections.js';
import { mountAlert } from './alert.js';
import { mountDock } from './dock.js';
import { mountJellyHero } from './jelly-hero.js';
import { mountIntro } from './intro.js';
import { mountBreath } from './breath.js';
import { adTotal, applyAdTotal } from './ad-total.js';   // 칸3 광고 수(포트폴리오 데이터 개수) — 요청은 평가 즉시, 적용은 도착 때(원판은 기다리지 않음)
import { markOffscreen } from './inview.js';
import { mountDiagnostics } from './diagnostics.js';
import { mountDecor } from './decor.js'; // 플로 꾸밈: 왕관·소품(scroll.js 틱 훅)
import { mountGetMotion } from './get-motion.js';   // 다운로드 U 마감: OS 버튼 순서(평가 시) + 진입 모션
import { mountCursor } from './cursor.js';
import { mountUplayDemo } from './uplay-demo.js';
import './footer.js'; // 푸터 UPICK 더미(잼·아이템) 물리
import './focus.js'; // 키보드 포커스가 화면 밖으로 나가지 않게(Tab 중 즉시 스크롤 + 보정)
import { mountNav } from './nav.js';   // 모바일 내비 메뉴 시트·스크롤 숨김(틱 훅은 아래 hero.onScroll)
import { mountMobileCta } from './mcta.js';   // 모바일 하단 다운로드 CTA(IntersectionObserver)

import { GSAP_URL } from './gsap-load.js';   // URL 단일 출처(같은 모듈 캐시 인스턴스)
const GSAP_WAIT = 8000;       // GSAP 대기 상한(이후 포기). 그 전에는 늦게 도착해도 현재 스크롤 상태에 맞춰 주입한다.
const root = document.documentElement;
const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
const kind = root.dataset.intro;
const IV = kind && await import('./intro-variant.js').then((m) => Promise.race([m.start(kind), timeout(400)]).then(() => m, () => m), () => root.removeAttribute('data-intro') || root.classList.remove('intro-on'));

if (dev.get('cursor') !== '0') mountCursor();   // 커스텀 커서: 마우스 기기에서만 스스로 켠다(?cursor=0: 개발용 끄기). 인트로부터 보여야 해서 즉시
const ribbon = mountRibbon(document.querySelector('[data-ribbon]'));
const phones = mountPhones(document.querySelectorAll('[data-phone]'));
const heroWrap = document.querySelector('[data-hero]');
const heroStage = document.querySelector('[data-hero-stage]');
const nav = mountNav();
mountMobileCta();
mountUplayDemo();

// 히어로는 핀 없이 일반 스크롤. 젤리 U는 fixed 캔버스가 실제 scrollY를 따라 내려온다(scroll.js의 onScroll 훅, 새 scroll 리스너 없음).
const jelly = heroStage ? mountJellyHero({ stage: heroStage, ribbon }) : null;
// 인트로(sky안): html.intro-on일 때만 재생, 스킵 없음. 끝나면 done이 풀린다. 스크롤바 드래그로 y가 바뀌어도 인트로는 계속(젤리 U 포즈는 인트로가 소유)
const intro = IV ? IV.mountIntroVariant({ jelly, kind }) : mountIntro({ jelly });
let flushOnScroll = null;   // 지연 마운트 훅(아래). mountScroll의 첫 render가 부를 때는 아직 null
const scroll = mountScroll({
  flow: document.querySelector('.c-flow'), ribbon, phones,
  // onScroll = scroll.js 틱(실제 scrollY). 첫 스크롤이면 지연 마운트를 이 프레임 안에서 먼저 끝낸다(새 scroll 리스너 없음)
  hero: heroWrap && heroStage ? { wrap: heroWrap, stage: heroStage, onScroll: (y) => { if (y > 0) flushOnScroll?.(); jelly?.setScroll(y); nav.onScroll(y); }, onMeasure: () => jelly?.relayout() } : null,
});
mountBreath({ scroll, jelly });             // 원판 회전 구간(.c-breath pin, GSAP 불필요). U 물들임은 jelly.tint — 히어로 바로 아래라 즉시
// 칸3 광고 수: 기다리지 않는다(4G·4x에서 원판 마운트가 +0.4s 밀렸다). 도착하면 칸을 넣고, breath.js가 굴리기·접기 직전에 다시 읽어 롤에 넣는다.
// 롤이 이미 지났으면 넣은 최종값이 그대로 보인다. 실패 = 숫자 없는 문장
adTotal.then(applyAdTotal, () => {});
markOffscreen(heroWrap);                    // 화면 밖이면 .is-offscreen: 히어로 무한 CSS 애니메이션 정지
markOffscreen(document.querySelector('[data-upf]'));   // 푸터 빛줄기: 모바일은 진입 때 1회(css/footer-b.css, MOBILE-OPT-MOTION #10)

// ---- 지연 마운트(perf): 첫 화면(히어로·원판) 아래 모듈은 유휴 시간에 붙인다 ----
// 로드 직후 메인 스레드 평가가 짧아지고(390@4x 약 -40ms), 측정 읽기도 유휴 시점의 깨끗한 레이아웃에서 한다.
// 모두 scroll.js 구독형(onSection/onMeasure/setDecor는 등록 즉시 현재 상태로 1회 적용)이라 늦게 붙여도 같은 화면이 나온다.
// 도달 전 보장: ① 유휴(최대 1.5s) ② 스크롤이 0을 벗어나는 첫 틱(앵커 점프·키보드·스크롤바 포함, 그 프레임 렌더 전에)
//   ③ 포커스 이동·해시 변경·앵커 클릭 ④ 딥링크(#download 등)로 시작하면 즉시.
//   가장 가까운 지연 모듈(왕관·소품, .c-flow)도 히어로 + 원판 pin(약 3~4 화면) 아래다.
const deferred = [
  () => (dev.get('decor') === '0' ? document.querySelector('[data-decor]')?.remove() : mountDecor({ scroll, ribbon })),   // 왕관·소품(?decor=0: 개발용 끄기)
  () => mountSections(),                    // 하단 섹션(영상 마퀴·스토어 숨김 신호). 도킹보다 먼저: mountDock이 마퀴 카드(reel.js가 채움)를 센다
  () => mountDock({ scroll, ribbon }),    // 후반부 전환: 리워드 블롭 줌아웃 도킹 -> 영상 카드 부채 (GSAP 불필요). 카드가 없으면 연출 없이 끝나므로 순서 중요
  // X 알림 카드 등장(진행률은 scroll.js pin 모드). 메인에서 제외(2026-12-08): ?alert=1(html.alert-on)일 때만 마운트 → 꺼지면 측정·pin 등록 없음
  () => root.classList.contains('alert-on') && mountAlert(document.querySelector('[data-alert]'), scroll),
  () => markOffscreen(document.querySelector('[data-reel]')),   // 릴 마퀴 정지
  () => mountGetMotion(),                   // 다운로드 U 마감 진입(젤리 안착 · 제목 마스크 상승 · 버튼 순차)
  () => mountDiagnostics(),
];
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
  // 유휴 콜백 하나에 모듈 하나: 한꺼번에 붙이면 390@4x에서 62ms(긴 작업)였다 → 모듈별로 끊어 각 50ms 아래로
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
  try {
    const [gsapMod, motion] = await Promise.race([
      Promise.all([import(GSAP_URL), import('./motion.js')]),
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
// 숫자가 아니면 선택자: ?scrollto=%23alerts&scrolladd=50 -> #alerts 윗변 + 50vh
if (dev.get('scrollto')) addEventListener('load', () => setTimeout(() => {
  const v = dev.get('scrollto'), el = isNaN(+v) ? document.querySelector(v) : null;
  const y = el ? el.getBoundingClientRect().top + scrollY + (+dev.get('scrolladd') || 0) * innerHeight / 100 : +v;
  scrollTo(0, y);
}, 600));
