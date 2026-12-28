// 서브페이지(vote · portfolio · projects · about) 진입점 — 랜딩의 main.js(인트로·GSAP·리본·폰 등)는 싣지 않는다.
// 필요한 것만: 모바일 내비(메뉴 시트·스크롤 숨김) + 푸터(모션·사업자 정보 토글). 언어 선택은 js/lang.js를 따로 싣는다.
import { mountNav } from './nav.js';
import './footer.js';
import './card-light.js';
import './subnav.js';   // 오른쪽 사이드 레일([data-subnav] 대상 2개 이상일 때만 생성)
import { mountCursor } from './cursor.js';
import { dev } from './dev.js';

// 커스텀 커서: 랜딩(main.js)과 같은 모듈. 마우스 기기에서만 스스로 켠다(?cursor=0: 개발용 끄기)
if (dev.get('cursor') !== '0') mountCursor();

const nav = mountNav();

// nav.js는 자체 scroll 리스너가 없다(랜딩은 scroll.js 틱이 y를 넘김) → 여기서 rAF로 한 프레임에 한 번만 넘긴다
let raf = 0;
const tick = () => { raf = 0; nav.onScroll(window.scrollY); };
window.addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
tick();
