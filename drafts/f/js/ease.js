// 시안 C — 이징 2종(사용자 확정). CSS 쪽 같은 값: style.css :root --ease-flow / --ease-jelly
// flow  = 흐름: expo.out 계열 부드러운 ease-out. 등장·리빌·페이드·스크럽 보간
// jelly = 젤리: 감쇠 스프링(ζ .55 · ω 11, 오버슈트 약 12.6%). U·블롭·X 알림 카드·덱 부채처럼 탄성 있는 것
// WAAPI(element.animate)는 flow/jelly 문자열, GSAP은 gsapFlow/gsapJelly를 쓴다.
// 예외(이 토큰으로 바꾸지 않음): 의도적 steps(색 순환·2D U 퇴장), 스크롤 진행 매핑 곡선(커튼 박자·U 경로 Hermite), 앰비언트 무한 루프(sine)

const SPRING = 'linear(0, .058, .2, .383, .572, .745, .889, .997, 1.07, 1.111, 1.126, 1.122, 1.106, 1.084, 1.06, 1.038, 1.018, 1.003, .993, .987, .984, .984, .986, .989, .992, .995, .997, .999, 1.001, 1.001, 1)';
const hasLinear = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');

export const EASE = Object.freeze({
  flow: 'cubic-bezier(.16, 1, .3, 1)',
  jelly: hasLinear ? SPRING : 'cubic-bezier(.34, 1.56, .64, 1)',
  out: 'cubic-bezier(.2, .8, .2, 1)',   // 등장(appear) 공용 — CSS --ease-out(css/tokens.css)과 같은 값. 서브페이지 리빌부터 적용
  gsapFlow: 'expo.out',
  gsapJelly: 'elastic.out(1, .55)',
});
