// 서브페이지(vote · portfolio · projects · about) 진입점 — 랜딩의 main.js(인트로·GSAP·리본·폰 등)는 싣지 않는다.
// 필요한 것만: 모바일 내비(메뉴 시트·스크롤 숨김) + 푸터(모션 — 화면 근처에서 지연 로드). 언어 선택은 js/lang.js를 따로 싣는다.
// 정적 의존은 내비 하나뿐: 아래 꾸밈 모듈이 실패해도(네트워크·404) 메뉴 시트는 동작한다
import { mountNav } from './nav.js';
const optional = (path) => import(path).catch(() => ({}));
optional('./card-light.js');   // 카드 등장 빛 쓸기 — 호버가 아니라 화면 진입 효과라 터치에서도 쓴다
optional('./subnav.js');       // 오른쪽 사이드 레일([data-subnav] 대상 2개 이상일 때만 생성)

const nav = mountNav();
let toTop = null;   // 맨 위로 버튼(css/to-top.css를 링크한 페이지만)
optional('./to-top.js').then((m) => { toTop = m.mountToTop?.(); toTop?.onScroll(window.scrollY); });

// nav.js는 자체 scroll 리스너가 없다(랜딩은 scroll.js 틱이 y를 넘김) → 여기서 rAF로 한 프레임에 한 번만 넘긴다
let raf = 0;
const tick = () => { raf = 0; const y = window.scrollY; nav.onScroll(y); toTop?.onScroll(y); };
window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
tick();

// iOS Safari는 문서에 touchstart 리스너가 하나도 없으면 :active를 적용하지 않는다 → 버튼·카드 누름 피드백(:active scale 등)이 안 보임.
// 빈 passive 리스너 하나로 켠다(스크롤 성능 영향 없음)
document.addEventListener('touchstart', () => {}, { passive: true });

// 필요할 때만 불러오기: 아래 둘은 첫 화면에 필요 없어서 이 진입점의 정적 의존에서 뺐다
// → nav 등 첫 화면 모듈이 37KB 푸터 물리보다 먼저 받아지고 먼저 돈다.

// 푸터 물리(footer.js): 푸터가 화면 아래 1.5화면 거리까지 오면 import(). 푸터 자체 IO(threshold .2)가 그 뒤에 떨어뜨리기를 시작하므로
// 보통 스크롤에서는 도착 전에 이미 준비돼 있다. 푸터 글자·링크는 HTML에 있어 JS 전에도 그대로 보인다.
const [{ dev }, { markOffscreen = () => {} }] = await Promise.all([optional('./dev.js'), optional('./inview.js')]);
const footer = document.querySelector('[data-upf]');
markOffscreen(footer);   // .is-offscreen → 모바일 빛줄기는 푸터에 들어올 때마다 한 번
if (footer) {
  const load = () => optional('./footer.js');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      load();
    }, { rootMargin: '0px 0px 150% 0px' });
    // 감시는 페이지 load 뒤(또는 첫 스크롤)부터 — JS가 본문을 채우기 전엔 푸터가 화면 근처라 바로 받아 버려 첫 화면 자원과 대역폭을 나눈다
    let armed = false;
    const arm = () => { if (armed) return; armed = true; removeEventListener('scroll', arm); io.observe(footer); };
    if (document.readyState === 'complete') arm();
    else { addEventListener('load', arm, { once: true }); addEventListener('scroll', arm, { passive: true }); }
  } else load();
}

// 커스텀 커서: 랜딩(main.js)과 같은 모듈. 마우스 기기에서만 받는다(?cursor=0: 개발용 끄기).
// 터치 기기는 모듈 자체를 안 받는다 — 나중에 마우스가 붙어 조건이 바뀌면 그때 받는다(mountCursor가 이후 변화를 스스로 따라감)
const FINE = matchMedia('(hover: hover) and (pointer: fine)');
if (dev?.get('cursor') !== '0') {
  const mount = () => optional('./cursor.js').then((m) => m.mountCursor?.());
  if (FINE.matches) mount();
  else FINE.addEventListener('change', function once() { if (!FINE.matches) return; FINE.removeEventListener('change', once); mount(); });
}
