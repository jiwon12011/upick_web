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
import { markOffscreen } from './inview.js';
import './hero-theme.js'; // 히어로 테마 장면(아이스블루) 로드·비교 토글
import { mountDiagnostics } from './diagnostics.js';
import { mountDecor } from './decor.js'; // 플로 꾸밈: 왕관·소품(scroll.js 틱 훅)
import './finale.js'; // 피날레: 다운로드 제목 흐림→선명
import './footer.js'; // 클라우드 푸터 모션·모바일 사업자 정보 토글
import './focus.js'; // 키보드 포커스가 화면 밖으로 나가지 않게(Tab 중 즉시 스크롤 + 보정)

const GSAP_URL = 'https://cdn.jsdelivr.net/npm/gsap@3.12.7/+esm';
const GSAP_WAIT = 8000;       // GSAP 대기 상한(이후 포기). 그 전에는 늦게 도착해도 현재 스크롤 상태에 맞춰 주입한다.
const root = document.documentElement;
const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));

const ribbon = mountRibbon(document.querySelector('[data-ribbon]'));
const phones = mountPhones(document.querySelectorAll('[data-phone]'));
const heroWrap = document.querySelector('[data-hero]');
const heroStage = document.querySelector('[data-hero-stage]');

// 히어로는 핀 없이 일반 스크롤. 젤리 U는 fixed 캔버스가 실제 scrollY를 따라 내려온다(scroll.js의 onScroll 훅, 새 scroll 리스너 없음).
const jelly = heroStage ? mountJellyHero({ stage: heroStage, ribbon }) : null;
// 인트로(B안): html.intro-on일 때만 재생, 스킵 없음. 끝나면 done이 풀린다. 스크롤바 드래그로 y가 바뀌어도 인트로는 계속(젤리 U 포즈는 인트로가 소유)
const intro = mountIntro({ jelly });
const scroll = mountScroll({
  flow: document.querySelector('.c-flow'), ribbon, phones,
  hero: heroWrap && heroStage ? { wrap: heroWrap, stage: heroStage, onScroll: (y) => jelly?.setScroll(y), onMeasure: () => jelly?.relayout() } : null,
});
mountBreath({ scroll, jelly });             // 원판 회전 구간(.c-breath pin, GSAP 불필요). U 물들임은 jelly.tint
mountSections();                            // 하단 섹션(영상 마퀴·스토어 숨김 신호): GSAP 불필요
mountDock({ scroll, ribbon });              // 후반부 전환: 리워드 블롭 줌아웃 도킹 -> 영상 카드 부채 (GSAP 불필요)
// 개발용(localhost) ?decor=0: 왕관·소품을 통째로 끄고 스크롤 부드러움 비교(?perf=1 패널과 함께)
if (dev.get('decor') === '0') document.querySelector('[data-decor]')?.remove();
else mountDecor({ scroll, ribbon });   // 왕관·소품: drawn/scrollY의 순수 함수(왕관만 히스테리시스)
mountAlert(document.querySelector('[data-alert]'), scroll); // X 알림 카드 등장(진행률은 scroll.js pin 모드)

// 화면 밖이면 .is-offscreen: 무한 CSS 애니메이션 정지(릴·다운로드 둥실)
markOffscreen(heroWrap, document.querySelector('[data-reel]'), ...document.querySelectorAll('.c-get__float'));

async function mountMotion() {
  try {
    const [gsapMod, motion] = await Promise.race([
      Promise.all([import(GSAP_URL), import('./motion.js')]),
      timeout(+dev.get('gsapwait') || GSAP_WAIT),
    ]);
    const gsap = gsapMod.gsap || gsapMod.default;
    root.classList.add('has-gsap');
    scroll.setFx?.(motion.createFx(gsap));     // 현재 스크롤 상태를 그대로 다시 적용한다
    motion.mountReward?.(gsap, scroll);
    motion.mountSteps?.(gsap, scroll);
  } catch {
    // CDN 실패/타임아웃: 정지 레이아웃 유지(히어로는 GSAP와 무관하게 동작)
    scroll.refresh?.();
  }
}
// 인트로 동안은 GSAP 주입(setFx·mountReward·mountSteps)을 미룬다(인트로 프레임과 경합 방지)
intro.done.then(mountMotion);
mountDiagnostics();

export { ribbon, phones, scroll, jelly };

// 디버그(헤드리스 캡처용): ?scrollto=1500 -> 로드 후 해당 위치로 실제 스크롤.
// 숫자가 아니면 선택자: ?scrollto=%23alerts&scrolladd=50 -> #alerts 윗변 + 50vh
if (dev.get('scrollto')) addEventListener('load', () => setTimeout(() => {
  const v = dev.get('scrollto'), el = isNaN(+v) ? document.querySelector(v) : null;
  const y = el ? el.getBoundingClientRect().top + scrollY + (+dev.get('scrolladd') || 0) * innerHeight / 100 : +v;
  scrollTo(0, y);
}, 600));
