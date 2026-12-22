// 히어로 제목 "New world created by the choice U make" 등장 — 레퍼런스(sensei.tech) 방식의 랜덤 순서 글자 페이드인.
// 이미 마크업에서 글자 단위(.c-hero__ch)로 나뉘어 있다(라이브러리 없음). 글자마다 0.05s 페이드, 시작 시각은 0~0.35s 무작위(= 전체 0.4s 안에 퍼짐).
// - 제목 위쪽이 화면 90% 선에 들어오면 재생, 위로 스크롤해 제목이 화면 아래로 빠지면 리셋(다음 진입 때 다시) — 레퍼런스와 같은 규칙.
//   히어로는 맨 위라 실제로는 "로드 때 한 번"이다.
// - 인트로가 재생되는 로드(html.intro-on)에서는 인트로 핸드오프가 제목 글자 팝을 맡으므로 건드리지 않는다(이중 등장 방지).
// - reduced-motion이면 아무것도 하지 않는다(처음부터 그대로 보임). 스크린리더는 .sr-only 원문을 읽는다(글자 span은 aria-hidden 안).
const html = document.documentElement;
const title = document.querySelector('.c-hero__title > [aria-hidden="true"]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const EACH = 50, SPREAD = 350;   // ms: 글자당 페이드 / 시작 시각 분산(끝 = 350 + 50 = 0.4s)

if (title && !html.classList.contains('intro-on') && !reduce.matches && 'IntersectionObserver' in window && title.animate) {
  const chars = [...title.querySelectorAll('.c-hero__ch')];
  let anims = [];
  const hide = () => { anims.forEach((a) => a.cancel()); anims = []; chars.forEach((c) => { c.style.opacity = '0'; }); };
  const play = () => {
    anims.forEach((a) => a.cancel());
    anims = chars.map((c) => {
      c.style.opacity = '';
      return c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: EACH, delay: Math.random() * SPREAD, easing: 'linear', fill: 'backwards' });
    });
  };
  hide();   // 첫 판정 전 숨김(모듈은 파싱 직후 실행 → 첫 프레임과 거의 같은 시점)
  // 첫 재생은 제목 폰트(css/hero.css --tf/--tw, ?titlefont 비교안 포함)가 도착한 뒤에(최대 400ms 대기) — 나타나는 도중 폰트가 바뀌어 글자가 튀지 않게.
  // 폰트 이름은 계산된 스타일에서 읽는다 → 폰트를 바꿔도 이 파일은 그대로
  const cs = getComputedStyle(title.parentElement);
  const fontReady = Promise.race([document.fonts?.load(`${cs.fontWeight} 1em ${cs.fontFamily.split(',')[0]}`, title.textContent) ?? Promise.resolve(), new Promise((r) => setTimeout(r, 400))]).catch(() => {});
  let inView = false;
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (e.isIntersecting) fontReady.then(() => { if (inView) play(); });
    else if (e.boundingClientRect.top > (e.rootBounds?.bottom ?? innerHeight)) hide();   // 화면 아래로 빠졌을 때만 리셋(위로 지나간 건 그대로)
  }, { rootMargin: '0px 0px -10% 0px' });
  io.observe(title.parentElement);
  reduce.addEventListener?.('change', () => { if (reduce.matches) { io.disconnect(); anims.forEach((a) => a.cancel()); chars.forEach((c) => { c.style.opacity = ''; }); } });
}
