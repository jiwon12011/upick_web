// 활성 알약 이동(FLIP, REVIEW-PLAN A-M5 · 12-25): 선택이 어디서 어디로 옮겨 갔는지 보이게 —
// 탭·필터·페이지 번호를 바꾸면 활성 배경 하나가 이전 자리에서 새 자리로 .35s 미끄러진다(곡선은 아래 EASE_PILL).
// - 대상 컨테이너의 마크업·렌더 코드는 건드리지 않는다: 상태 속성(aria-selected·aria-pressed·aria-current)과 자식 교체를 MutationObserver로만 본다
//   (vote/page.js·showcase/page.js·about-press-pagination.js가 다시 그려도 그대로 동작).
// - 알약은 컨테이너의 ::before 하나(css/press.css .pill-host). 자식 요소를 끼우지 않아 :nth-child 규칙(페이지네이션 축약)이 그대로다.
// - 움직임은 transform만(translate + scaleX). 날아가는 동안만 새 활성 버튼의 자기 배경을 끄고(.is-pill-flying), 끝나면 원래 스타일로.
// - 줄이 바뀌는 이동(줄바꿈된 필터·2열 탭)·첫 렌더·reduced-motion·?micro=0은 즉시 전환(움직임 없음).

const GROUPS = [
  ['#result-tabs', '[aria-selected="true"]'],            // Vote 부문 탭
  ['#countries', '[aria-pressed="true"]'],               // Portfolio 지역 필터
  ['#case-pagination', '[aria-current="page"]'],         // Portfolio 페이지네이션
  ['#about-press-pagination', '[aria-current="page"]'],  // About 언론 보도 페이지네이션
];
const MS = 350;
// v2: --ease-flow(expo-out)는 ~100ms에 거의 도착해 남은 시간 동안 새 활성 버튼의 흰 글자가 밝은 칸 위에서 흐렸다 →
// 끝만 부드러운 in-out 곡선 + 글자색은 비활성 잉크로 있다가 알약이 거의 닿는 65% 시점에 흰색으로(.12s)
const EASE_PILL = 'cubic-bezier(.45, 0, .2, 1)', LAND = .65;

export function mountPillFlip() {
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  GROUPS.forEach(([sel, act]) => {
    const box = document.querySelector(sel);
    if (!box || box.dataset.pill) return;
    box.dataset.pill = '1';
    const read = () => {
      const el = box.querySelector(act);
      if (!el || box.hidden) return null;
      const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (!r.width) return null;
      return { el, key: el.textContent, x: r.left - b.left - box.clientLeft + box.scrollLeft, y: r.top - b.top - box.clientTop + box.scrollTop, w: r.width, h: r.height };   // ::before 기준 = 패딩 상자(테두리 안쪽)
    };
    let last = read(), anim = null, landT = 0;
    const mo = new MutationObserver(() => {
      const now = read(), prev = last;
      last = now;
      if (!prev || !now || rm.matches || document.documentElement.dataset.micro === 'off') return;
      if (prev.key === now.key && Math.abs(prev.x - now.x) < 1) return;   // 같은 자리 다시 그리기(필터 재렌더 등)
      if (Math.abs(prev.y - now.y) > 4) return;                          // 다른 줄로 이동 = 즉시
      fly(prev, now);
    });
    mo.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-pressed', 'aria-current'] });

    function fly(prev, now) {
      anim?.cancel(); clearTimeout(landT); box.classList.remove('is-pill-land');
      box.classList.add('pill-host', 'is-pill-measure');   // 배경·글자 전환(vote 탭 .25s) 없이 최종 색을 읽는다(첫 비행에도 .pill-host가 있어야 규칙이 걸린다)
      const cs = getComputedStyle(now.el);
      const s = box.style;
      s.setProperty('--pill-x', `${now.x}px`); s.setProperty('--pill-y', `${now.y}px`);
      s.setProperty('--pill-w', `${now.w}px`); s.setProperty('--pill-h', `${now.h}px`);
      s.setProperty('--pill-bg', cs.backgroundColor); s.setProperty('--pill-r', cs.borderTopLeftRadius);
      const idle = [...box.querySelectorAll('button')].find((b) => b !== now.el && !b.disabled && b.offsetParent);
      s.setProperty('--pill-ink', idle ? getComputedStyle(idle).color : cs.color);   // 날아오는 동안 새 활성 글자 = 비활성 글자색
      box.classList.add('pill-host', 'is-pill-flying');
      box.classList.remove('is-pill-measure');
      const k = prev.w / now.w;
      anim = box.animate([
        { transform: `translate(${(prev.x - now.x).toFixed(1)}px, ${(prev.y - now.y).toFixed(1)}px) scaleX(${k.toFixed(4)})` },
        { transform: 'none' },
      ], { duration: MS, easing: EASE_PILL, pseudoElement: '::before' });
      landT = setTimeout(() => box.classList.add('is-pill-land'), MS * LAND);
      // 끝: 버튼 자기 배경을 전환 없이 즉시 되돌린 뒤(.is-pill-measure) 알약을 뗀다 → 이음새 깜빡임 없음
      const done = () => { box.classList.add('is-pill-measure'); box.classList.remove('is-pill-flying', 'is-pill-land'); anim = null; requestAnimationFrame(() => box.classList.remove('is-pill-measure')); };
      anim.finished.then(done, () => {});
    }
  });
}
