// 시안 C 진입점 — 각 모듈을 마운트만 한다
// 스크롤 엔진·리본·섹션은 즉시 시작하고, GSAP(CDN ESM)와 motion.js는 병렬로 받아 도착하면 주입한다(늦어도 적용).
// 실패해도 페이지는 정지 레이아웃(완성 자세)으로 정상 동작한다.
import { mountRibbon } from './ribbon.js';
import { mountPhones } from './phone.js';
import { mountScroll } from './scroll.js';
import { dev } from './dev.js';
import { mountSections } from './sections.js';
import { mountAlert } from './alert.js';
import { mountHeroPhysics } from './hero-physics.js';
import { markOffscreen } from './inview.js';
import { mountDiagnostics } from './diagnostics.js';

const GSAP_URL = 'https://cdn.jsdelivr.net/npm/gsap@3.12.7/+esm';
const GSAP_WAIT = 8000;       // GSAP 대기 상한(이후 포기). 그 전에는 늦게 도착해도 현재 스크롤 상태에 맞춰 주입한다.
const PENDING_MS = 600;       // 히어로 진입 요소를 숨겨 두는 시간(이후에는 완성 자세로 보인다)
const root = document.documentElement;
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');

// GSAP 도착 전 히어로가 완성 자세로 번쩍이지 않게 칩·글자를 잠깐 숨긴다(글자는 LCP에서 빠지지 않게 opacity .01).
// 약 600ms 뒤에는 GSAP가 없어도 해제한다(= LCP·체감 로딩 보호). reduced-motion이면 숨기지 않는다.
if (!reducedQuery.matches) root.classList.add('motion-pending');
const pendingTimer = setTimeout(() => root.classList.remove('motion-pending'), PENDING_MS);
const timeout = (ms) => new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));

const ribbon = mountRibbon(document.querySelector('[data-ribbon]'));
const phones = mountPhones(document.querySelectorAll('[data-phone]'));
const heroWrap = document.querySelector('[data-hero]');
const heroStage = document.querySelector('[data-hero-stage]');
// 핀 길이(.is-pin)를 GSAP 도착 전에 미리 잡아 둔다(CLS 방지): 늦게 붙이면 문서가 ~1.2화면 늘며
// 히어로 아래(리본 첫 타일 등)가 밀린다. 모션이 꺼지면(reduced) hero.css가 높이를 auto로 되돌리고,
// GSAP 실패 시엔 아래 catch에서 뗀다. 이후 토글은 motion.js heroLayout()이 소유한다.
if (!reducedQuery.matches) heroWrap?.classList.add('is-pin');
const scroll = mountScroll({
  flow: document.querySelector('.c-flow'), ribbon, phones,
  hero: heroWrap && heroStage ? { wrap: heroWrap, stage: heroStage } : null,
});
const sections = mountSections({ scroll }); // 하단 섹션: 즉시 마운트, GSAP는 아래에서 주입
mountAlert(document.querySelector('[data-alert]'), scroll); // X 알림 카드 등장(진행률은 scroll.js pin 모드)

mountHeroPhysics(); // 히어로 칩 충돌 바운스 + 글자 통-팅(GSAP와 독립, 안쪽 요소의 개별 transform 속성만 사용)
// 화면 밖이면 .is-offscreen: 무한 CSS 애니메이션 정지(릴·다운로드 둥실), 히어로 칩 레이어 반납(css/motion.css)
markOffscreen(heroWrap, document.querySelector('[data-reel]'), ...document.querySelectorAll('.c-get__float'));

async function mountMotion() {
  try {
    const [gsapMod, motion] = await Promise.race([
      Promise.all([import(GSAP_URL), import('./motion.js')]),
      timeout(+dev.get('gsapwait') || GSAP_WAIT),
    ]);
    const gsap = gsapMod.gsap || gsapMod.default;
    // 숨김이 이미 풀렸다면 완성 자세가 보이는 중이다 -> 인트로는 건너뛰고 정지 자세에서 시작한다
    const late = !root.classList.contains('motion-pending');
    clearTimeout(pendingTimer);
    root.classList.add('has-gsap');
    scroll.setFx?.(motion.createFx(gsap));     // 현재 스크롤 상태를 그대로 다시 적용한다
    motion.mountHero(gsap, { late });
    motion.mountReward?.(gsap, scroll);
    motion.mountSteps?.(gsap, scroll);
    sections.setGsap(gsap);
    // 히어로 화면 밖 / 탭 숨김이면 인트로 정지
    const hero = heroWrap || document.querySelector('.c-hero');
    let offscreen = false;
    const sync = () => motion.setHeroPaused(offscreen || document.hidden);
    if (hero) new IntersectionObserver(([entry]) => { offscreen = !entry.isIntersecting; sync(); }).observe(hero);
    document.addEventListener('visibilitychange', sync);
  } catch {
    // CDN 실패/타임아웃: 정지 레이아웃 유지(미리 잡아 둔 핀 길이도 해제)
    heroWrap?.classList.remove('is-pin');
    scroll.refresh?.();
  } finally {
    clearTimeout(pendingTimer);
    root.classList.remove('motion-pending');
  }
}
mountMotion();
mountDiagnostics();

export { ribbon, phones, scroll };

// 디버그(헤드리스 캡처용): ?scrollto=1500 -> 로드 후 해당 위치로 실제 스크롤
if (dev.get('scrollto')) addEventListener('load', () => setTimeout(() => scrollTo(0, +dev.get('scrollto')), 600));
