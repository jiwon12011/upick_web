// WINNER 1위 '팡'. 1위가 확정되는 순간 폰 안 1위 사진에서 플래시·빛살·충격파·컨페티가 터지고,
// 왕관 뱃지(.c-crown, js/decor.js)가 그 사진 자리에서 작게 나타나 폰 화면 밖으로 튀어나온 뒤(3D 팝아웃: 커지며 앞으로·기울며)
// 폰 옆 제자리로 날아가 눌리며 안착 — 안착 순간 뱃지 뒤에서 컨페티가 한 번 더 터진다. 상단 문구는 줄 마스크로 다시 올라온다.
// 뱃지는 복제하지 않고 실제 .c-crown 하나를 사진 좌표에서 출발시킨다(.c-crown은 폰(z2)보다 위 z3이고 폰 화면 overflow 바깥 층 →
// 클리핑 없음, 비행 중 제자리에 두 개로 보일 일 없음). 출발 좌표는 매번 getBoundingClientRect로 잰다(3D 폰·모바일 배치 그대로).
// 팝아웃(여러 단계 연출)은 GSAP 타임라인(기술 스택 규칙: 여러 단계 = GSAP 우선). 파티클·플래시는 기존 WAAPI/CSS 그대로.
// 규칙: 자동으로는 1번만(섹션에 들어와 자동 시연이 처음 1위를 만드는 순간).
//   이후엔 사용자가 왕관 뱃지(또는 1위 사진)를 누르거나, 직접 하트로 1위를 만들었을 때만 터진다 — 클릭 재생도 같은 팝아웃.
// 파티클은 transform/opacity만. 폰 안 파티클은 .ps(overflow hidden) 안이라 3D 폰과 함께 움직인다.
// 문구 리빌은 줄 마스크(아래 102% → 0, power3.out 0.8s, 줄마다 0.1s) — css/winner-burst.css.
// reduced-motion: 팝아웃·파티클 없이 왕관·사진만 잠깐 밝아진다. GSAP을 못 받으면 팝아웃 없이 제자리에서 팡.
import { loadGsap } from './gsap-load.js';
import { EASE } from './ease.js';

const COLORS = ['#FF9B63', '#FF6F8E', '#FF5CB1', '#B99BF2', '#9A63E8', '#00F0FF', '#FFC35C'];

// 원점(host 안 0,0) 기준으로 n개 조각을 뿌린다. unit = 거리 단위(px)
function confetti(host, n, unit, { up = .75, reach = [120, 310], fall = [160, 380] } = {}) {
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.className = `wb-p wb-p--${i % 3}`;   // 0 리본 조각 · 1 동그라미 · 2 별
    p.style.background = COLORS[i % COLORS.length];
    host.append(p);
    const deg = i < n * up ? (-170 + Math.random() * 160) : Math.random() * 360;   // 대부분 위쪽 반원
    const a = deg * Math.PI / 180;
    const d = (reach[0] + Math.random() * (reach[1] - reach[0])) * unit;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
    const g = (fall[0] + Math.random() * (fall[1] - fall[0])) * unit;
    const rot = (Math.random() * 2 - 1) * 540, sc = .7 + Math.random() * .7;
    p.animate([
      { transform: `translate(-50%,-50%) scale(${(sc * .3).toFixed(2)})`, opacity: 1 },
      { transform: `translate(-50%,-50%) translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) rotate(${(rot / 2).toFixed(0)}deg) scale(${sc.toFixed(2)})`, opacity: 1, offset: .32 },
      { transform: `translate(-50%,-50%) translate(${(dx * 1.25).toFixed(1)}px,${(dy + g).toFixed(1)}px) rotate(${rot.toFixed(0)}deg) scale(${(sc * .8).toFixed(2)})`, opacity: 0 },
    ], { duration: 1100 + Math.random() * 700, delay: Math.random() * 90, easing: 'cubic-bezier(.12,.75,.3,1)', fill: 'both' })
      .finished.catch(() => {}).then(() => p.remove());
  }
}
// 플래시·빛살·충격파 2겹(CSS 애니메이션 1회)
function shock(host) {
  const parts = ['wb-flash', 'wb-rays', 'wb-ring', 'wb-ring wb-ring--late'].map((c) => {
    const el = document.createElement('i'); el.className = c; host.append(el); return el;
  });
  setTimeout(() => parts.forEach((el) => el.remove()), 1600);
}

export function mountWinnerBurst(root) {
  const hero = root.querySelector('.ps-best');
  const photo = hero?.querySelector('.ps-best__photo');
  if (!hero || !photo) return { fire() {}, auto() {}, consumeAuto() {} };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const badge = document.querySelector('[data-crown]');   // 폰 옆 왕관 뱃지(없으면 폰 안만)
  // 왕관 뱃지는 처음엔 없다가, 첫 '팡'(자동 시연 1회 또는 사용자가 만든 1위) 때 사진에서 튀어나와 그 뒤로 자리에 남는다
  badge?.classList.add('is-held');
  const wrap = root.closest('.c-phone')?.querySelector('.phone-wrap');   // 반동 '쿵'을 거는 원근 상자(.phone에 걸면 3D가 깨진다)

  // 폰 안 발사 자리: 1위 사진 중심
  const inner = document.createElement('span');
  inner.className = 'wb-host wb-host--screen';
  inner.setAttribute('aria-hidden', 'true');
  hero.append(inner);
  // 왕관 발사 자리: 뱃지 중심
  let outer = null;
  if (badge) {
    outer = document.createElement('span');
    outer.className = 'wb-host wb-host--crown';
    outer.setAttribute('aria-hidden', 'true');
    badge.append(outer);
    badge.classList.add('is-tappable');
  }

  // 상단 두 줄(이달의 베스트 픽 / CONGRATULATIONS)을 마스크 줄로 감싼다(텍스트 노드는 그대로 → 낭독 변화 없음)
  [hero.querySelector('.ps-best__eyebrow'), hero.querySelector('.ps-best__title')].filter(Boolean).forEach((line, i) => {
    const span = document.createElement('span');
    span.className = 'ps-mask__in';
    span.style.setProperty('--i', String(i));
    span.append(...line.childNodes);
    line.classList.add('ps-mask');
    line.append(span);
  });

  // 1위 사진 = 키보드로도 다시 터뜨릴 수 있는 버튼(왕관 뱃지는 장식 층(aria-hidden)이라 포인터 전용)
  photo.setAttribute('role', 'button');
  photo.setAttribute('tabindex', '0');
  photo.setAttribute('aria-label', '1위 축하 효과 다시 보기');
  photo.removeAttribute('aria-hidden');

  let gsap = null;
  loadGsap().then((g) => { gsap = g; });

  // 왕관 팝아웃: 폰 화면 안 1위 사진 중심 → 화면 밖(앞으로 튀어나옴) → 제자리 안착. 안착까지 ms를 돌려준다(-1 = 비행 생략)
  let flight = null;
  function popOut() {
    flight?.progress(1).kill(); flight = null;   // 연타: 진행 중 비행을 끝내고 제자리 기준으로 다시 잰다
    if (!badge || !gsap) return -1;
    const b = badge.getBoundingClientRect(), s = photo.getBoundingClientRect();
    if (!b.width || !s.width || b.bottom < 0 || b.top > innerHeight) return -1;   // 안 보이면 비행 없이 바로 팡
    const dx = s.left + s.width / 2 - (b.left + b.width / 2);
    const dy = s.top + s.height / 2 - (b.top + b.height / 2);
    const k0 = Math.min(.9, (s.width / b.width) * .6);   // 출발 크기: 사진 안에 들어가는 정도
    const u = (wrap?.offsetWidth || 340) / 340;          // 폰 340px 기준 1px
    // 비행은 안쪽 층(.c-crown__fly)에만 건다 — 바깥 .c-crown의 translate는 폰 자세 따라가기(js/decor.js) 몫이라 GSAP이 건드리면 안 된다
    const fly = badge.querySelector('.c-crown__fly') || badge;
    flight = gsap.timeline({ onComplete: () => { gsap.set(fly, { clearProps: 'all' }); if (wrap) gsap.set(wrap, { clearProps: 'transform' }); flight = null; } })
      .set(fly, { transformPerspective: 700, transformOrigin: '50% 60%' })
      // ① 사진 위로 쏙(화면 안) — 폰 안 플래시와 같은 순간
      .fromTo(fly, { x: dx, y: dy, z: 0, scale: k0 * .35, rotation: -24, rotationY: 0, opacity: 0 },
        { y: dy - s.height * .12, scale: k0, rotation: -8, opacity: 1, duration: .2, ease: 'back.out(2.2)' }, .04)
      // ② 폰 경계를 넘어 앞으로 튀어나옴: 사진과 제자리 사이, 뱃지 한 개 높이만큼 위 · 커지며(z) 기울어
      .to(fly, { x: dx * .42, y: dy * .42 - b.height * .95, z: 160, scale: 1.18, rotation: 14, rotationY: -22, duration: .34, ease: 'power2.out' })
      // ③ 제자리로 떨어져 눌림
      .to(fly, { x: 0, y: 0, z: 0, scaleX: 1.16, scaleY: .82, rotation: -3, rotationY: 0, duration: .28, ease: 'power2.in' })
      .addLabel('land')
      // ④ 젤리 반동 → 정지
      .to(fly, { y: -b.height * .1, rotation: 3, scaleX: .95, scaleY: 1.07, duration: .16, ease: 'power2.out' })
      .to(fly, { y: 0, rotation: 0, scaleX: 1, scaleY: 1, duration: .4, ease: 'elastic.out(1, .5)' });
    // 반동 '쿵': 왕관이 폰 경계를 넘어 튀어나가는 순간(②) 폰이 반대쪽(아래·시계 방향)으로 살짝 눌렸다가 젤리로 복귀 → 비행과 폰이 한 사건으로 묶인다.
    // .phone-wrap(원근 상자)에만 건다 — scroll.js 자세(.phone의 --prx…)와 속성이 겹치지 않는다
    if (wrap) {
      flight
        // 폰 340 기준 8px(6~10px) · 1.6° · 살짝 눌림. 더 작으면 안 보이고, 10px 넘으면 흔들림으로 읽힌다
        .to(wrap, { y: Math.min(10, Math.max(6, 8 * u)), rotation: 1.6, scale: .985, duration: .12, ease: 'power2.out' }, .24)
        .to(wrap, { y: 0, rotation: 0, scale: 1, duration: .5, ease: EASE.gsapJelly }, .36);
    }
    return flight.labels.land * 1000;
  }

  let endTimer = 0, landTimer = 0;
  function fire() {
    badge?.classList.remove('is-held');
    if (reduced.matches) {
      // 모션 축소: 파티클·팝아웃 없이 왕관·사진만 잠깐 밝아진다
      [hero, badge].forEach((el) => { if (!el) return; el.classList.remove('is-pang-lite'); void el.offsetWidth; el.classList.add('is-pang-lite'); });
      return;
    }
    clearTimeout(endTimer); clearTimeout(landTimer);
    inner.replaceChildren();
    outer?.replaceChildren();
    hero.classList.remove('is-pang');
    void hero.offsetWidth;
    hero.classList.add('is-pang');
    // ① 폰 안 1위 사진에서 먼저 팡(왕관이 여기서 튀어나온다) ② 왕관이 제자리에 눌리며 안착하는 순간 뱃지 뒤에서 팡
    setTimeout(() => {
      shock(inner);
      confetti(inner, 40, (root.clientWidth || 300) / 600);   // clientWidth는 3D 변형 영향 없음 → --s와 같은 단위
    }, 60);
    const land = popOut();
    landTimer = setTimeout(() => {
      if (!outer) return;
      // 빠르게 스크롤해 안착 자리가 내비 바로 밑이면 위로 튀는 몫을 줄여 옆·아래로 퍼뜨린다(내비·화면 위에 잘리지 않게)
      const navB = document.querySelector('.c-nav')?.getBoundingClientRect().bottom || 0;
      const r = badge.getBoundingClientRect();
      const nearTop = r.top + r.height / 2 < Math.max(0, navB) + 150;
      shock(outer); confetti(outer, 34, (badge.offsetWidth || 120) / 120, { reach: [70, 170], fall: [80, 200], up: nearTop ? .2 : .75 });
    }, land >= 0 ? land : 220);
    endTimer = setTimeout(() => hero.classList.remove('is-pang'), 2000);
    hero.classList.add('is-crowned'); badge?.classList.add('is-crowned');   // 첫 팡 뒤부터 '눌러 보세요' 은은한 어포던스
  }

  badge?.addEventListener('click', fire);
  photo.addEventListener('click', fire);
  photo.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fire(); } });

  let autoUsed = false;
  return {
    fire,
    /** 자동 시연이 1위를 바꿨을 때: 처음 한 번만 터진다 */
    auto() { if (!autoUsed) { autoUsed = true; gsap ? fire() : loadGsap().then(fire); } },   // GSAP이 아직이면 받은 뒤(팝아웃 포함)
    /** 사용자가 먼저 만졌다 → 자동 기회는 쓰지 않는다 */
    consumeAuto() { autoUsed = true; },
  };
}
