// 히어로 제목 "New world created by the choice U make" 등장 — 랜덤 순서 글자 페이드인.
// 이미 마크업에서 글자 단위(.c-hero__ch)로 나뉘어 있다(라이브러리 없음). 글자마다 0.22s 공용 ease-out 페이드, 시작 시각은 0~0.45s 무작위(전체 ≈0.67s).
// 첫 페인트 전 숨김은 CSS(index.html head가 html.hero-tr → css/hero.css). 여기서 인라인 숨김으로 넘겨받고 클래스를 뗀다.
// - 제목 위쪽이 화면 90% 선에 처음 들어올 때 한 번만 재생(shown). 스크롤로 떠났다 돌아와도 다시 지우지 않는다. 다시 트는 길은 hide() 뒤뿐.
//   중간 위치에서 새로고침하면 숨긴 채 기다렸다가 처음 맨 위로 올라올 때 재생한다.
// - 인트로가 재생되는 로드(html.intro-on)에서는 인트로 핸드오프가 제목 글자 팝을 맡으므로 건드리지 않는다(이중 등장 방지).
// - 모바일(≤767): 무작위 순서 대신 읽는 순서 물결 — 글자가 젤리 U 그라데이션 자리 색으로 나타나 잉크로 식는다(인트로 뒤 등장과 같은 언어, js/hero-title-tint.js).
//   두 줄에 33글자라 무작위면 "by t e cho"처럼 이가 빠져 보였다.
// - reduced-motion이면 아무것도 하지 않는다(처음부터 그대로 보임). 스크린리더는 .sr-only 원문을 읽는다(글자 span은 aria-hidden 안).
import { INK, titleTint } from './hero-title-tint.js';

const html = document.documentElement;
const title = document.querySelector('.c-hero__title > [aria-hidden="true"]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const EACH = 220, SPREAD = 450;   // ms: 글자당 페이드 / 시작 시각 분산
const EASE_OUT = 'cubic-bezier(.2, .8, .2, 1)';   // = js/ease.js EASE.out
const handoff = () => html.classList.remove('hero-tr');
const mobileMq = matchMedia('(max-width: 767px)');
const M_SPREAD = 520, M_FADE = 300, M_TINT = 1000;   // ms: 모바일 물결 길이 / 글자 페이드 / 색이 잉크로 식는 길이(앞 38%는 자리 색 유지)

if (title && !html.classList.contains('intro-on') && !reduce.matches && 'IntersectionObserver' in window && title.animate) {
  const chars = [...title.querySelectorAll('.c-hero__ch')];
  let anims = [], shown = false;   // shown = 이번 숨김 뒤로 이미 재생함
  const hide = () => { shown = false; anims.forEach((a) => a.cancel()); anims = []; chars.forEach((c) => { c.style.opacity = '0'; }); };
  const play = () => {
    if (shown) return;
    shown = true;
    anims.forEach((a) => a.cancel());
    chars.forEach((c) => { c.style.opacity = ''; });
    if (mobileMq.matches) {
      anims = titleTint(chars, title).flatMap(({ el, color, p }) => {
        const delay = p * M_SPREAD;
        return [
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: M_FADE, delay, easing: EASE_OUT, fill: 'backwards' }),
          el.animate([{ color }, { color, offset: 0.38, easing: 'cubic-bezier(.45,0,.25,1)' }, { color: INK }], { duration: M_TINT, delay, fill: 'backwards' }),
        ];
      });
      return;
    }
    anims = chars.map((c) => c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: EACH, delay: Math.random() * SPREAD, easing: EASE_OUT, fill: 'backwards' }));
  };
  hide();   // CSS 숨김(html.hero-tr)을 인라인 숨김으로 넘겨받는다
  handoff();
  // 첫 재생은 제목 폰트(css/hero.css --tf/--tw, ?titlefont 비교안 포함)가 도착한 뒤에(최대 400ms 대기) — 나타나는 도중 폰트가 바뀌어 글자가 튀지 않게.
  // 폰트 이름은 계산된 스타일에서 읽는다 → 폰트를 바꿔도 이 파일은 그대로
  const cs = getComputedStyle(title.parentElement);
  const fontReady = Promise.race([document.fonts?.load(`${cs.fontWeight} 1em ${cs.fontFamily.split(',')[0]}`, title.textContent) ?? Promise.resolve(), new Promise((r) => setTimeout(r, 400))]).catch(() => {});
  let inView = false;
  const io = new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (e.isIntersecting) fontReady.then(() => { if (inView) play(); });
  }, { rootMargin: '0px 0px -10% 0px' });
  io.observe(title.parentElement);
  reduce.addEventListener?.('change', () => { if (reduce.matches) { io.disconnect(); anims.forEach((a) => a.cancel()); chars.forEach((c) => { c.style.opacity = ''; }); } });
}
// 조건이 안 맞아 등장을 안 트는 경우에도 CSS 숨김은 바로 푼다(이미 뗐으면 무해)
handoff();
