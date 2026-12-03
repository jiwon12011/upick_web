import { dev } from './dev.js';
// GSAP 모션: 히어로 인트로 + 스크롤 scrub(로고 -> 풀스크린 그라데이션 -> 새 섹션) + scroll.js가 부르는 효과 훅.
// 스크롤 진행원은 scroll.js 하나뿐이다. ScrollTrigger는 쓰지 않고, 엔진이 준 진행률을 타임라인에 꽂는다.
//
// 인트로(자동 재생)와 스크롤 scrub이 같은 속성을 동시에 건드리지 않도록 소유권을 나눈다.
//   인트로·hop·float : 글자 span(y/scale) · 칩(x/y/rotation/opacity) · 로고 h1(scaleY/y)
//   스크롤 scrub     : 글자 span 안의 svg(scale) · 칩 안쪽 .c-chip__fx(x/y/scale/opacity) · 로고 opacity/visibility · 전환 원판(.c-wipe__disc)
const hero = { tl: null, hop: null, letters: [], hopPaused: false };
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (sel) => document.querySelector(sel);

// 칩 안쪽 합성 래퍼: scrub(이동·scale·opacity)은 여기에만 준다. 칩 자체는 --r 회전 배치·인트로·float가 쓴다.
// 칩의 자식을 한 번만 감싼다(inset 0이라 기존 위치 규칙은 그대로, will-change는 motion.css).
function fxWrap(chip) {
  let w = chip.querySelector(':scope > .c-chip__fx');
  if (!w) {
    w = document.createElement('span');
    w.className = 'c-chip__fx';
    w.append(...chip.childNodes);
    chip.append(w);
  }
  return w;
}

// 로고 글자 span 5개를 감싸는 확대용 래퍼(한 번만 생성, 같은 박스라 레이아웃 변화 없음).
function zoomWrap(logo) {
  let z = logo.querySelector(':scope > .c-logo__zoom');
  if (!z) {
    z = document.createElement('span');
    z.className = 'c-logo__zoom';
    z.append(...Array.from(logo.querySelectorAll(':scope > [data-ch]')));
    logo.append(z);
  }
  return z;
}

// 레이아웃 transform을 무시하고 stage 기준 좌표를 읽는다(인트로 낙하 중에도 안정).
function rel(node, stage) {
  let x = 0, y = 0, n = node;
  while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  return { x, y, w: node.offsetWidth, h: node.offsetHeight };
}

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
      cardsTl.fromTo(card, { xPercent: 110, opacity: 0 }, { xPercent: 0, opacity: 1, duration: 0.4, ease: 'power2.inOut', immediateRender: true }, i * 0.2);
    });
    if (over > 1) cardsTl.to(strip, { x: -over, duration: 0.25, ease: 'power2.inOut' }, 0.75);
    cardsTl.to({}, { duration: 0.001 }, 0.999);   // 길이를 1로 맞춰 progress(p) = 엔진 p
    cardsTl.progress(0);
  }
  cardsLayout();
  const fill = $('[data-bookmark-fill]');
  if (fill) gsap.set(fill, { scaleY: 0, transformOrigin: '50% 0' });   // style.css 초기값(scaleY(0))과 같은 값으로 시작
  const setFill = fill ? gsap.quickSetter(fill, 'scaleY') : null;

  // ---- 히어로 scrub: p(핀 진행 0~1). 로고가 부풀며 번져 나가는 브랜드 그라데이션 원판이 화면을 꽉 채우고(장 전환 화면),
  // 그 상태를 잠시 머문 뒤 핀이 풀리며 다음(리본) 섹션이 올라온다. 리사이즈 때 레이아웃을 다시 읽어 재빌드한다.
  //   0.04~0.22  3D 아이콘이 로고 중심으로 빨려들며 사라진다
  //   0.10~0.30  로고가 살짝 부푼다(예비 동작)
  //   0.18~0.62  원판이 로고 중심에서 화면 전체로 번진다(scale s0 -> 1)
  //   0.30~0.58  로고가 2.6배까지 커지며 색에 녹아 사라진다
  //   0.62~1.00  꽉 찬 그라데이션 화면 유지(= 장 전환 화면) -> 핀 해제와 함께 스크롤로 밀려 올라가고 리본 섹션이 이어진다
  let ctx = null;
  function heroLayout() {
    ctx?.revert(); ctx = null; hero.tl = null;
    const wrap = $('[data-hero]'), stage = $('[data-hero-stage]'), logo = $('[data-logo]');
    // GSAP가 늦게 도착했고 이미 스크롤된 상태면 핀(문서 높이 증가)을 새로 붙이지 않는다(콘텐츠가 튀지 않게). 새로고침 시 정상 적용.
    if (!reducedQuery.matches && wrap && !wrap.classList.contains("is-pin") && window.scrollY > 8) return;
    // 핀 길이(.is-pin)는 모션이 켜질 때만 붙인다: reduced·GSAP 없음이면 정지 히어로
    wrap?.classList.toggle('is-pin', !reducedQuery.matches);
    if (reducedQuery.matches || !wrap || !stage || !logo) return;
    if (wrap.offsetHeight - stage.offsetHeight <= 8) return;   // 핀 없음(가로 낮은 화면 등)
    // 전환 원판은 JS가 만든다(로고 바로 뒤, 칩 위). 스타일은 motion.css(.c-wipe) + --brand-1/2/3 변수.
    let wipe = stage.querySelector(':scope > .c-wipe');
    if (!wipe) {
      wipe = document.createElement('div');
      wipe.className = 'c-wipe';
      wipe.setAttribute('aria-hidden', 'true');
      wipe.innerHTML = '<i class="c-wipe__disc"></i>';
      stage.insertBefore(wipe, logo);
    }
    const disc = wipe.firstElementChild;
    ctx = gsap.context(() => {
      const W = stage.offsetWidth, Hs = stage.offsetHeight;
      const L = rel(logo, stage);
      const cx = L.x + L.w / 2, cy = L.y + L.h / 2;
      const chips = Array.from(stage.querySelectorAll('[data-chip]'));
      const decor = logo.querySelectorAll('.c-logo__gloss, .c-logo__depth');
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });

      // 아이콘: 칩 래퍼는 배치(--r 회전)·인트로·float가 쓰므로, scrub은 안쪽 .c-chip__fx에 준다.
      // 이동량은 칩의 회전 좌표계로 환산한다(래퍼가 --r만큼 회전해 있음).
      chips.forEach((chip, i) => {
        const fxEl = fxWrap(chip);
        const r = rel(chip, stage);
        const th = (parseFloat(getComputedStyle(chip).getPropertyValue('--r')) || 0) * Math.PI / 180;
        const dx = cx - (r.x + r.w / 2), dy = cy - (r.y + r.h / 2);
        const at = 0.04 + i * 0.035;
        tl.to(fxEl, { x: dx * Math.cos(th) + dy * Math.sin(th), y: -dx * Math.sin(th) + dy * Math.cos(th), scale: 0.5, duration: 0.12, ease: 'power2.in' }, at)
          .to(fxEl, { opacity: 0, duration: 0.06 }, at + 0.06);
      });
      // 광택·압출은 먼저 사라지고, 투명해진 뒤에는 페인트 대상에서도 뺀다(되감으면 복원)
      if (decor.length) {
        tl.to(decor, { opacity: 0, duration: 0.07 }, 0.08);
        tl.set(decor, { visibility: 'hidden' }, 0.151);
      }
      // 로고: 글자 svg 5개가 같은 박스를 공유하므로 JS가 감싼 래퍼 하나(.c-logo__zoom)에 scale을 준다(h1은 인트로가 쓴다).
      // 래퍼는 확대 구간에서만 합성 레이어로 올린다(will-change). 확대 중 색에 녹아 사라지므로 약간의 번짐은 눈에 띄지 않는다.
      const zoom = zoomWrap(logo);
      gsap.set(zoom, { transformOrigin: '50% 50%' });
      tl.set(zoom, { willChange: 'transform' }, 0.09);
      tl.to(zoom, { scale: 1.18, duration: 0.2, ease: 'power2.inOut' }, 0.10);
      tl.to(zoom, { scale: 2.6, duration: 0.28, ease: 'power2.in' }, 0.30);
      tl.set(zoom, { willChange: 'auto' }, 0.60);
      tl.to(logo, { opacity: 0, duration: 0.18, ease: 'power1.in' }, 0.38);
      // 색면 원판: 로고 중심에서 가장 먼 모서리까지 덮는 지름 D. 작은 원(로고 높이쯤)에서 scale 1까지.
      // 전환이 시작되기 전(p<0.17)에는 완전히 숨긴다. will-change는 번지는 구간에서만 켠다. 회전은 없다.
      const R = Math.max(Math.hypot(cx, cy), Math.hypot(W - cx, cy), Math.hypot(cx, Hs - cy), Math.hypot(W - cx, Hs - cy));
      const D = Math.ceil(R * 2 * 1.04);
      const s0 = Math.min(1, (L.h * 0.5) / D);
      gsap.set(disc, { width: D, height: D, x: cx - D / 2, y: cy - D / 2, scale: s0, transformOrigin: '50% 50%', visibility: 'hidden' });
      tl.set(disc, { visibility: 'hidden' }, 0);
      tl.set(disc, { visibility: 'visible', willChange: 'transform' }, 0.17);
      tl.to(disc, { scale: 1, duration: 0.44, ease: 'power2.inOut' }, 0.18);
      tl.set(disc, { willChange: 'auto' }, 0.64);
      // 색면이 화면을 덮은 뒤에는 로고·칩을 페인트에서 뺀다(되감기에 안전: timeline set)
      tl.set([logo, ...chips], { visibility: 'hidden' }, 0.599);
      tl.to({}, { duration: 0.001 }, 0.999);   // 길이를 1로 맞춘다
      hero.tl = tl;
    });
  }

  function layout() { heroLayout(); cardsLayout(); }

  return {
    hero(p) {
      const tl = hero.tl;
      if (!tl) return;
      tl.progress(p, true);
      // 스크롤이 시작되면 글자 hop은 멈추고, 맨 위로 돌아오면 재개한다
      const stopHop = p > 0.02;
      if (hero.hop && stopHop !== hero.hopPaused) {
        hero.hopPaused = stopHop;
        if (stopHop) {
          hero.hop.paused(true);
          if (hero.hop.time() > 0) gsap.to(hero.letters, { y: 0, duration: 0.15, overwrite: false });
        } else hero.hop.paused(false);
      }
    },
    layout,
    cards: (p) => cardsTl && cardsTl.progress(p),
    bookmark: setFill,
    stop(node, hit, animate) {
      if (!hit || !animate) return;
      gsap.fromTo(node, { '--ps': 1 }, { '--ps': 1.5, duration: 0.18, ease: 'power2.out', yoyo: true, repeat: 1, overwrite: true });
    },
    glow(node, lit, animate) {
      gsap.to(node, { opacity: lit ? 1 : 0, duration: animate ? 0.9 : 0, ease: 'power2.out', overwrite: true });
    },
  };
}

// 히어로 인트로: 글자 낙하 -> 칩 낙하(로고 눌림) -> hop·float 상시. reduced-motion이면 만들지 않는다(완성 자세).
// late: GSAP가 늦게 도착해 이미 완성 자세가 보이는 중이면 인트로를 건너뛰고 정지 자세에서 시작한다(되감기 팝 방지).
export function mountHero(gsap, { late = false } = {}) {
  const logo = $('[data-logo]') || $('[data-hero-logo]');
  const letters = logo ? Array.from(logo.querySelectorAll('[data-ch]')) : [];
  if (logo && !letters.length) letters.push(...logo.querySelectorAll(':scope > span'));
  const chips = Array.from(document.querySelectorAll('[data-chip]'));
  if (!letters.length) return;
  hero.letters = letters;
  const mm = gsap.matchMedia();
  // 767px 경계를 넘나들어도 인트로가 다시 재생되지 않도록 모바일 여부는 조건이 아니라 빌드 시점에 한 번만 읽는다
  const mobile = matchMedia('(max-width: 767px)').matches;
  mm.add({ ok: '(prefers-reduced-motion: no-preference)' }, (ctx) => {
    if (!ctx.conditions.ok) return;
    const tl = gsap.timeline();
    hero.intro = tl;
    gsap.set(letters, { transformOrigin: '50% 100%' });
    // 1) 글자 낙하 + 착지 squash (글자 span의 y/scale — scrub은 안쪽 svg를 쓴다)
    letters.forEach((s, i) => {
      const at = i * 0.07;
      tl.fromTo(s, { y: -48, opacity: 0 }, { y: 0, duration: 0.9, ease: 'bounce.out' }, at)
        .to(s, { opacity: 1, duration: 0.12, ease: 'none' }, at)
        .to(s, { scaleX: 1.08, scaleY: 0.86, duration: 0.08, ease: 'power2.out' }, at + 0.3)
        .to(s, { scaleX: 1, scaleY: 1, duration: 0.3, ease: 'back.out(2.5)' }, at + 0.38);
    });
    const landed = (letters.length - 1) * 0.07 + 0.9;
    // 2) 아이콘 낙하: 로고 착지 450ms 뒤 100ms 간격, 착지마다 로고가 살짝 눌렸다 튄다
    chips.forEach((chip, n) => {
      const at = landed + 0.45 + n * 0.1;
      const from = n % 2 ? -14 : 14;
      // 칩 래퍼는 transform: rotate(var(--r))로 배치돼 있어 GSAP가 회전을 넘겨받는다. 착지 회전은 --r로 맞춘다.
      const r0 = parseFloat(getComputedStyle(chip).getPropertyValue('--r')) || 0;
      tl.fromTo(chip,
        { y: -Math.round(innerHeight * 0.6), rotation: r0 + from, opacity: 0 },
        { y: 0, rotation: r0, duration: 1, ease: 'bounce.out' }, at)
        .to(chip, { opacity: 1, duration: 0.12, ease: 'none' }, at);
      if (logo) {
        const hit = at + 0.36;   // bounce.out 첫 접지 시점
        tl.to(logo, { scaleY: 0.97, y: 2, transformOrigin: '50% 100%', duration: 0.06, ease: 'power2.out' }, hit)
          .to(logo, { scaleY: 1, y: 0, duration: 0.3, ease: 'back.out(3)' }, hit + 0.06);
      }
    });
    // 3) 상시: 글자 hop 파동 (3.2s 주기)
    const hop = gsap.timeline({ repeat: -1 });
    letters.forEach((s, i) => {
      hop.to(s, { y: -8, duration: 0.26, ease: 'power2.out' }, i * 0.14)
        .to(s, { y: 0, duration: 0.26, ease: 'power2.in' }, i * 0.14 + 0.26);
    });
    hop.to({}, { duration: 0.001 }, 3.199);
    hero.hop = hop;
    tl.add(hop, landed + 0.2);
    const skipIntro = () => tl.seek(landed + 2.5);   // 디버그 ?intro=0: 인트로를 건너뛴 정지 자세에서 scrub만 캡처
    if (!mobile) {
      // 아이콘 float: 위상 분산 (모바일은 끔)
      chips.forEach((chip, n) => {
        const dir = n % 2 ? -1 : 1;
        tl.to(chip, { x: 4 * dir, y: -3 * dir, duration: 5 + n * 0.4, ease: 'sine.inOut', yoyo: true, repeat: -1 },
          landed + 0.45 + n * 0.1 + 1.1);
      });
    }
    if (late || dev.get('intro') === '0') skipIntro();
    return () => { hero.intro = null; hero.hop = null; };   // 조건이 바뀌면 matchMedia가 되돌린다 = 완성 자세
  });
}

// 히어로가 화면 밖이거나 탭이 숨겨지면 인트로·hop·float를 멈춘다 (timeScale)
export function setHeroPaused(paused) {
  hero.intro?.timeScale(paused ? 0 : 1);
}

// 단계 설명: 글자 opacity만 바꿔 완성 문장의 줄바꿈·높이를 처음부터 유지한다.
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
    title: split(step.querySelector('.c-step__title')), desc: split(step.querySelector('.c-step__desc')) }));
  gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
    const cleanups = prepared.map(({ step, badge, title, desc }) => {
      const letters = [...title, ...desc];
      const tl = gsap.timeline({ paused: true });
      if (badge) tl.fromTo(badge, { opacity: 0, scale: .85 }, { opacity: 1, scale: 1, duration: .28, ease: 'back.out(1.7)' }, 0);
      tl.fromTo(title, { opacity: 0 }, { opacity: 1, duration: .04, stagger: .04, ease: 'none' });
      tl.fromTo(desc, { opacity: 0 }, { opacity: 1, duration: .022, stagger: .022, ease: 'none' });
      let entered = false;
      const off = scroll.onSection(step, (p) => {
        if (p <= 0) { entered = false; tl.pause(0); }
        else if (!entered && p >= .2) { entered = true; tl.play(); }
      });
      return () => { off(); tl.progress(1).kill(); gsap.set([badge, ...letters].filter(Boolean), { clearProps: 'opacity,transform' }); };
    });
    return () => cleanups.forEach((clean) => clean());
  });
}

// 리워드 진입(designer v3 §6): 프레임 scale .94·y 30 -> 1, 폰 y 60 -> 0. 트리거는 scroll.onSection(진행원 단일).
// 마크업 계약: [data-reward](씬) > [data-reward-frame](빌보드 프레임) · [data-reward-phone](폰). 없으면 건너뛴다.
// 배치 transform과 충돌하지 않게 CSS 변수(--rs/--ry/--py)만 애니메이션하고 motion.css가 scale/translate로 읽는다.
export function mountReward(gsap, scroll) {
  mountSteps(gsap, scroll);   // main.js를 건드리지 않고 같은 진입점에서 단계 타이핑도 건다
  const scene = $('[data-reward]'), frame = $('[data-reward-frame]'), phone = $('[data-reward-phone]');
  if (!scene || !scroll?.onSection || !(frame || phone)) return;
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const tl = gsap.timeline({ paused: true });
    if (frame) tl.fromTo(frame, { '--rs': 0.94, '--ry': '30px' }, { '--rs': 1, '--ry': '0px', duration: 1, ease: 'power3.out' }, 0);
    if (phone) tl.fromTo(phone, { '--py': '60px' }, { '--py': '0px', duration: 1, ease: 'power3.out' }, 0.15);
    // 씬이 화면 아래에서 올라와 p 0.12 -> 0.52 사이에 진입을 마친다
    const off = scroll.onSection(scene, (p) => tl.progress(Math.min(1, Math.max(0, (p - 0.12) / 0.4))));
    return () => { off(); tl.progress(1); };   // reduced로 바뀌면 완성 자세
  });
}

// 단계 설명 타이핑(01/02/03): 목록 도달 시 배지 톡 -> 제목 글자(~40ms) -> 설명 글자(~22ms). opacity만 쓰고 레이아웃은 처음부터 확정.
// 글자는 span, 어절은 inline-block 래퍼(줄바꿈 어절 단위 유지). 스크린리더는 sr-only 원문 1회 + 글자 aria-hidden.
// 진행원은 scroll.onSection(단일). 아래로 지나간 뒤엔 유지, 화면 아래로 다시 벗어나면(다음 진입 때) 리셋해 재생. reduced/GSAP 없음: 건드리지 않아 즉시 전체 표시.
function mountSteps(gsap, scroll) {
  const steps = [...document.querySelectorAll('.c-step[data-step]')];
  if (!steps.length || !scroll?.onSection) return;
  const mm = gsap.matchMedia();
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const undo = [];
    const split = (node) => {
      const text = node.textContent.trim();
      const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = text;
      const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
      const chars = [];
      text.split(/(\s+)/).forEach((tok) => {
        if (!tok) return;
        if (/^\s+$/.test(tok)) { vis.append(' '); return; }
        const w = document.createElement('span'); w.className = 'c-step__w';
        for (const ch of tok) { const c = document.createElement('span'); c.textContent = ch; w.append(c); chars.push(c); }
        vis.append(w);
      });
      const before = node.innerHTML;
      node.replaceChildren(sr, vis);
      undo.push(() => { node.innerHTML = before; });
      return chars;
    };
    steps.forEach((step) => {
      const badge = step.querySelector('.c-step__badge');
      const title = step.querySelector('.c-step__title');
      const desc = step.querySelector('.c-step__desc');
      const tc = title ? split(title) : [], dc = desc ? split(desc) : [];
      const tl = gsap.timeline({ paused: true });
      if (badge) tl.fromTo(badge, { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.45, ease: 'back.out(2)' }, 0);
      if (tc.length) tl.fromTo(tc, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: 'none', stagger: 0.04 }, 0.2);
      if (dc.length) tl.fromTo(dc, { opacity: 0 }, { opacity: 1, duration: 0.01, ease: 'none', stagger: 0.022 }, '>0.12');
      let played = false;
      const off = scroll.onSection(step, (p, info) => {
        // 'view' 진행률: 상단이 화면 ~72%에 오면 재생. 화면 아래로 완전히 벗어나면(p 0) 리셋
        if (!played && p >= 0.2 && info.visible) { played = true; tl.play(0); }
        else if (played && p <= 0) { played = false; tl.pause(0); }
      });
      undo.push(() => { off(); tl.kill(); });
    });
    return () => { undo.reverse().forEach((fn) => fn()); };   // reduced로 바뀌면 원문 복원
  });
}
