// 맨 위로 버튼(.to-top) — 오른쪽 아래 고정. 마크업은 여기서 한 번만 만든다. 스타일 css/to-top.css.
// 대상: css/to-top.css를 링크한 페이지만(404는 링크가 없어 js/subpage.js를 같이 써도 안 뜬다).
// 자체 scroll 리스너는 없다: onScroll(y)는 랜딩 = scroll.js 틱(main.js), 서브 = subpage.js 틱이 넘겨준다(레이아웃 읽기 없음).
//   보임 = 2화면 넘게 내려간 적이 있고, 위로 UP 화면만큼 올렸을 때 · 푸터가 보이는 동안은 늘
//   숨김 = DOWN px 넘게 내려갈 때 · 맨 위 1화면 안. 단 버튼에 키보드 포커스가 있으면 그대로 둔다
// 누르면: 서브 = 부드러운 스크롤 / 랜딩(cut) = 짧은 덮개 뒤 바로 맨 위(긴 핀 연출이 거꾸로 재생되지 않게) / reduced-motion = 즉시.

const ARM = 2, NEAR = 1;   // 화면 수: 이만큼 내려가면 무장 / 이 안쪽(맨 위 근처)은 숨김 + 무장 해제
const UP = 0.2;            // 화면 수: 가장 아래에서 이만큼 올라오면 보인다. 원판 스냅(js/breath.js, 최대 ±5% 구간)이 되돌리는 거리보다 크다
const DOWN = 24;           // px: 가장 위에서 이만큼 내려가면 숨긴다(js/nav.js TRAVEL과 같은 값)
// 덮개 = 페이지 전환(js/page-transition.js)과 같은 톤: 나가기 .22s · 들어오기 .4s. HOLD = 스크롤 엔진(리본·폰)이 맨 위 상태로 따라잡는 시간
const OUT_MS = 220, HOLD_MS = 160, IN_MS = 400;
const EASE_IN = 'cubic-bezier(.55,.055,.675,.19)', EASE_OUT = 'cubic-bezier(.215,.61,.355,1)';

const ICON = '<svg viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M10 15.5v-11m-4.5 4.5 4.5-4.5 4.5 4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const jump = (behavior) => window.scrollTo({ top: 0, behavior });

export function mountToTop({ cut = false } = {}) {
  if (!document.querySelector('link[href$="css/to-top.css"]')) return { onScroll() {} };

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'to-top';
  btn.setAttribute('aria-label', '맨 위로');
  btn.innerHTML = ICON;
  document.body.append(btn);

  let winH = innerHeight, y = 0, turn = 0;   // turn = 방향을 바꾼 자리(숨김 중엔 가장 아래, 보임 중엔 가장 위)
  let armed = false, up = false, atFooter = false;
  addEventListener('resize', () => { winH = innerHeight; }, { passive: true });

  const render = () => {
    const on = y > winH * NEAR && (atFooter || (armed && up));
    btn.classList.toggle('is-on', on || btn.matches(':focus-visible'));
  };
  function onScroll(next) {
    y = next;
    if (y >= winH * ARM) armed = true;
    else if (y <= winH * NEAR) { armed = false; up = false; turn = y; }
    if (up) {
      turn = Math.min(turn, y);
      if (y - turn > DOWN) { up = false; turn = y; }
    } else {
      turn = Math.max(turn, y);
      if (turn - y > winH * UP) { up = true; turn = y; }
    }
    render();
  }
  btn.addEventListener('blur', render);

  const footer = document.querySelector('[data-upf]');
  if (footer && 'IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => { atFooter = e.isIntersecting; render(); }).observe(footer);
    dodgeFooter(btn, footer);
  }

  const cover = cut ? createCover() : null;
  const goTop = () => {
    if (reduce.matches) jump('instant');
    else if (cover && window.scrollY > winH * NEAR) cover(() => jump('instant'));
    else jump('smooth');
  };
  btn.addEventListener('click', (e) => { goTop(); focusTop(e.detail === 0); });   // detail 0 = Enter/Space
  // 랜딩 로고(#top): 같은 곳으로 가는 같은 동작. 주소에 #top이 남지 않는다(남으면 새로고침 때 딥링크로 보고 인트로를 건너뛴다)
  if (cut) document.querySelector('.c-nav__home a[href="#top"]')?.addEventListener('click', (e) => {
    if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    goTop();
  });
  return { onScroll };
}

// 포커스도 맨 위로. 키보드 = 내비 첫 링크(링 보임) / 마우스·터치 = 내비 자체(링 없음, 다음 Tab이 첫 링크)
function focusTop(viaKey) {
  const nav = document.querySelector('.c-nav');
  if (!nav) return;
  if (!viaKey && !nav.hasAttribute('tabindex')) nav.setAttribute('tabindex', '-1');
  (viaKey ? nav.querySelector('.c-nav__home a') ?? nav : nav).focus({ preventScroll: true });
}

// 좁은 폰: 푸터를 지나는 동안 버튼 자리에 글자가 걸리는 건 둘뿐(SNS 마지막 원 · 주소 줄 — 480부터는 둘 다 왼쪽에서 끝난다).
// 그 둘이 버튼 자리에 들어와 있는 동안만 위로 비켜선다(--dodge, css/to-top.css). 다 내려온 자리는 글자 없는 더미 띠(.upf2-pit) 위
function dodgeFooter(btn, footer) {
  // [대상, 버튼 높이 중 감시할 비율, 비켜설 px]. 주소 줄은 살짝 늦게·덜 비켜서야 바로 위 SNS 원에 닿지 않는다(원형 버튼이라 아래 모서리는 비어 있다)
  const spots = [
    [footer.querySelector('.upf2-sns li:last-child'), 1, 96],
    [footer.querySelector('.upf2-biz dd'), 0.75, 86],
  ].filter(([el]) => el);
  const narrow = matchMedia('(max-width: 479px)');
  let ios = [];
  const build = () => {
    ios.forEach((io) => io.disconnect());
    btn.style.removeProperty('--dodge');
    if (!narrow.matches) { ios = []; return; }
    // offset이라 비켜선 상태(translate)와 무관한 원래 자리. 창 크기가 바뀔 때만 읽는다
    const top = btn.offsetTop, left = btn.offsetLeft, h = btn.offsetHeight, H = innerHeight;
    const lifts = spots.map(() => 0);
    ios = spots.map(([el, part, lift], i) => {
      const io = new IntersectionObserver((entries) => {
        lifts[i] = entries.at(-1).isIntersecting ? lift : 0;
        btn.style.setProperty('--dodge', `${-Math.max(...lifts)}px`);
      }, { rootMargin: `${-top}px 0px ${-Math.max(0, H - top - h * part)}px ${-left}px` });
      io.observe(el);
      return io;
    });
  };
  build();
  addEventListener('resize', build, { passive: true });
}

// 덮개(내비 아래, css/to-top.css .to-top-cover): 덮인 순간 move()를 부르고 걷는다. 애니메이션이 멈추거나 실패해도 타이머로 끝까지 간다
function createCover() {
  let el = null;
  const clear = () => { el?.remove(); el = null; };
  addEventListener('pageshow', (e) => { if (e.persisted) clear(); });   // bfcache 복귀: 덮인 채 남지 않게
  return (move) => {
    if (el) return;
    const mine = el = document.createElement('div');
    mine.className = 'to-top-cover';
    document.body.append(mine);
    mine.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: OUT_MS, easing: EASE_IN });
    setTimeout(() => {
      move();
      setTimeout(() => {
        mine.animate?.([{ opacity: 1 }, { opacity: 0 }], { duration: IN_MS, easing: EASE_OUT, fill: 'forwards' });
        setTimeout(() => { if (el === mine) clear(); }, IN_MS);
      }, HOLD_MS);
    }, OUT_MS);
  };
}
