// GSAP 모션: X 카드 scrub + scroll.js가 부르는 효과 훅 + 단계 설명·리워드 진입.
// 히어로(젤리 U → 선)는 GSAP와 무관하게 js/jelly-hero.js가 소유한다(진행도 p는 scroll.js 하나뿐).
// 스크롤 진행원은 scroll.js 하나뿐이다. ScrollTrigger는 쓰지 않고, 엔진이 준 진행률을 타임라인에 꽂는다.
import { EASE } from './ease.js';
const $ = (sel) => document.querySelector(sel);

export function createFx(gsap) {
  // ---- X 카드: 엔진 진행률 p(0~1)로 되감기까지 되는 scrub 타임라인. 패널(프레임)도 함께 나타나고,
  // 스트립이 화면 오른쪽에 걸쳐 있으면 마지막에 왼쪽으로 밀어 OPEN·MID·FINAL이 모두 보이게 한다(D8).
  const strip = $('[data-cards]');
  const cards = strip ? Array.from(strip.querySelectorAll('[data-card]')) : [];
  let cardsTl = null;
  function cardsLayout() {
    if (!cards.length) return;
    cardsTl?.kill();
    gsap.set(strip, { x: 0 });
    gsap.set(cards, { clearProps: 'transform,opacity' });
    // 스트립 오른쪽 끝이 화면 안 여백(3%) 안에 들어오도록 필요한 이동량
    const over = Math.max(0, strip.getBoundingClientRect().right - (innerWidth - Math.max(16, innerWidth * 0.03)));
    cardsTl = gsap.timeline({ paused: true });
    cardsTl.fromTo(strip, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: 'none', immediateRender: true }, 0);
    cards.forEach((card, i) => {
      cardsTl.fromTo(card, { xPercent: 110, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.4, ease: EASE.gsapFlow, immediateRender: true }, i * 0.2);
    });
    if (over > 1) cardsTl.to(strip, { x: -over, duration: 0.25, ease: EASE.gsapFlow }, 0.75);
    cardsTl.to({}, { duration: 0.001 }, 0.999);   // 길이를 1로 맞춰 progress(p) = 엔진 p
    cardsTl.progress(0);
  }
  cardsLayout();

  function layout() { cardsLayout(); }

  return {
    layout,
    cards: (p) => cardsTl && cardsTl.progress(p),
    stop(node, hit, animate) {
      if (!hit || !animate) return;
      gsap.fromTo(node, { '--ps': 1 }, { '--ps': 1.5, duration: 0.18, ease: EASE.gsapFlow, yoyo: true, repeat: 1, overwrite: true });
    },
    glow(node, lit, animate) {
      gsap.to(node, { opacity: lit ? 1 : 0, duration: animate ? 0.9 : 0, ease: EASE.gsapFlow, overwrite: true });
    },
  };
}

// 히어로 다음 원판 회전 구간(.c-breath)은 js/breath.js(GSAP 불필요, scroll.onSection pin 하나)가 소유한다.

// 단계 설명 본문은 항상 완성 상태로 읽힌다. 배지·제목도 처음부터 보이고(옅게) 진입 때 짧게 또렷해진다.
// 스크린리더에는 원문을 한 번만 제공하고, 시각용 글자들은 접근성 트리에서 제외한다.
export function mountSteps(gsap, scroll) {
  const steps = [...document.querySelectorAll('[data-step]')];
  if (!steps.length || !scroll?.onSection) return;
  const box = $('.c-flow__box'), strip = $('[data-cards]');
  if (box && strip) {
    const resize = new ResizeObserver(([entry]) => {
      box.style.setProperty('--step-cards-half', `${entry.borderBoxSize?.[0]?.blockSize / 2 || strip.offsetHeight / 2}px`);
    });
    resize.observe(strip);
  }
  const split = (node) => {
    const text = node.textContent;
    const accessible = document.createElement('span');
    accessible.className = 'sr-only';
    accessible.textContent = text;
    const visual = document.createElement('span');
    visual.setAttribute('aria-hidden', 'true');
    const letters = [];
    for (const word of text.split(/(\s+)/)) {
      if (/^\s+$/.test(word)) { visual.append(document.createTextNode(word)); continue; }
      const wrap = document.createElement('span');
      wrap.className = 'c-step__w';
      for (const letter of Array.from(word)) {
        const span = document.createElement('span');
        span.textContent = letter;
        letters.push(span);
        wrap.append(span);
      }
      visual.append(wrap);
    }
    node.replaceChildren(accessible, visual);
    return letters;
  };
  const prepared = steps.map((step) => ({ step, badge: step.querySelector('.c-step__badge'),
    title: split(step.querySelector('.c-step__title')) }));
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const cleanups = prepared.map(({ step, badge, title }) => {
      // 배지·제목은 처음부터 읽히는 상태(옅게)로 있고, 정거장에 들어오는 순간 짧은 하이라이트 스윕으로 또렷해진다.
      // 본문만 보이고 제목 자리가 비어 '제목 누락'처럼 보이던 문제 방지(opacity 0 시작 금지).
      const tl = gsap.timeline({ paused: true });
      if (badge) tl.fromTo(badge, { opacity: .55, scale: .9 }, { opacity: 1, scale: 1, duration: .2, ease: EASE.gsapFlow }, 0);
      tl.fromTo(title, { opacity: .4 }, { opacity: 1, duration: .12, stagger: { amount: .22 }, ease: 'none' }, 0);
      let entered = false;
      const off = scroll.onSection(step, (p, { actualY, top, height, vh }) => {
        // 진입 판정은 추종(lerp) 진행률 p가 아니라 실제 scrollY 기준: 카드 윗변이 화면 아래 10% 안으로 들어오면 바로 시작,
        // 카드 중심이 화면 중앙을 지나면 완성 상태로 고정.
        const rel = top - actualY;
        if (top + height / 2 - actualY <= vh / 2) { entered = true; tl.progress(1).pause(); }
        else if (rel >= vh) { entered = false; tl.pause(0); }
        else if (!entered && rel <= vh * .9) { entered = true; tl.play(); }
      });
      return () => { off(); tl.progress(1).kill(); gsap.set([badge, ...title].filter(Boolean), { clearProps: 'opacity,transform' }); };
    });
    return () => cleanups.forEach((clean) => clean());
  });
}

// 리워드 진입(designer v3 §6): 프레임 scale .94·y 30 -> 1, 폰 y 60 -> 0. 트리거는 scroll.onSection(진행원 단일).
// 마크업 계약: [data-reward](씬) > [data-reward-frame](빌보드 프레임) · [data-reward-phone](폰). 없으면 건너뛴다.
// 배치 transform과 충돌하지 않게 CSS 변수(--rs/--ry/--py)만 애니메이션하고 motion.css가 scale/translate로 읽는다.
export function mountReward(gsap, scroll) {
  const scene = $('[data-reward]'), frame = $('[data-reward-frame]'), phone = $('[data-reward-phone]');
  if (!scene || !scroll?.onSection || !(frame || phone)) return;
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const tl = gsap.timeline({ paused: true });
    if (frame) tl.fromTo(frame, { '--rs': 0.94, '--ry': '30px' }, { '--rs': 1, '--ry': '0px', duration: 1, ease: EASE.gsapFlow }, 0);
    if (phone) tl.fromTo(phone, { '--py': '60px' }, { '--py': '0px', duration: 1, ease: EASE.gsapFlow }, 0.15);
    // 씬이 화면 아래에서 올라와 p 0.12 -> 0.52 사이에 진입을 마친다
    const off = scroll.onSection(scene, (p) => tl.progress(Math.min(1, Math.max(0, (p - 0.12) / 0.4))));
    return () => { off(); tl.progress(1); };   // reduced로 바뀌면 완성 자세
  });
}
