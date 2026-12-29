// 목록 교체 전환(vote · portfolio 공용): 기존 내용이 0.12s 동안 흐려지며 6px 올라간 뒤 교체한다.
// 교체 뒤 새 내용은 첫 카드부터 바로 떠오른다(카드 = css/reveal.css .rv-quick, 시상대 = css/vote.css .is-swap). 첫 로드의 등장은 건드리지 않는다.
//  - swapList(box, key, render, {wait, instant}): key = 화면에 그릴 내용의 식별자. 지금 보이는 것과 같으면 다시 그리지 않는다(깜빡임 없음).
//  - 그 상자의 첫 호출 = 퇴장 없이 바로 그린다.
//  - 연타: 흐려지는 중이면 그릴 내용만 마지막 선택으로 바꾼다(애니메이션은 처음부터 다시 하지 않음).
//  - wait(ms): 검색처럼 연달아 들어오는 입력은 잠잠해진 뒤에 전환한다.
//  - instant: 전환 없이 그린다(빈 결과 → 빈 결과처럼 흐려질 이유가 없을 때).
//  - 줄어드는 높이는 새 카드가 보인 뒤에 한 번만 정리한다(그동안 이전 높이를 min-height로 잡아 둔다).
//    render가 함수를 돌려주면 그 함수도 높이를 놓는 순간에 부른다(번호 줄 감추기처럼 자리가 줄어드는 정리). 빈 결과는 잡지 않고 한 번에.
//  - 교체는 타이머가 맡는다(animation finish에 기대지 않음). 탭 숨김·동작 줄이기는 즉시 교체.
import { flushCards } from './reveal.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const OUT_MS = 120;
const HOLD_MS = 260;   // 새 카드가 눈에 들어온 뒤 높이를 놓는 시점
const states = new WeakMap();
const pending = new Set();

function reset(s) {
  clearTimeout(s.timer);
  s.timer = 0;
  s.fade?.cancel();
  s.fade = null;
  s.job = null;
  pending.delete(s);
}

function release(s) {
  clearTimeout(s.hold);
  s.box.style.minHeight = '';
  s.box.style.alignContent = '';
  const after = s.after;
  s.after = null;
  after?.();
}

function commit(s, animated) {
  const job = s.job;
  const height = animated ? s.box.offsetHeight : 0;
  reset(s);
  if (!job) return;
  s.shown = job.key;
  release(s);
  if (height) {
    s.box.classList.add('rv-quick');
    s.box.style.minHeight = height + 'px';
    s.box.style.alignContent = 'start';   // 잡아 둔 높이만큼 grid 줄이 늘어나지 않게
  }
  const after = job.render();
  s.after = typeof after === 'function' ? after : null;
  // 전환 없이 그렸거나 빈 결과면 바로 정리(나눠서 줄어들면 두 번 들썩인다)
  if (height && !s.box.querySelector('.sc-empty, .vote-empty, .podium-empty')) s.hold = setTimeout(release, HOLD_MS, s);
  else release(s);
  // 화면 안 카드는 IO를 한 프레임 기다리지 않고 바로 시작(포트폴리오는 MutationObserver가 카드를 등록한 뒤라야 해서 한 박자 미룸)
  if (height) queueMicrotask(() => flushCards(s.box));
}

function start(s) {
  s.fade = s.box.animate([{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 -6px' }],
    { duration: OUT_MS, easing: 'ease-in', fill: 'forwards' });
  clearTimeout(s.timer);
  s.timer = setTimeout(commit, OUT_MS, s, true);
}

export function swapList(box, key, render, { wait = 0, instant = false } = {}) {
  let s = states.get(box);
  if (!s) {
    states.set(box, { box, shown: key, job: null, timer: 0, fade: null, hold: 0, after: null });
    render()?.();
    return;
  }
  // 고르다가 지금 보이는 것으로 되돌아옴 → 그리지 않고 흐려진 만큼만 되살린다
  if (key === s.shown) {
    if (s.fade) {
      const { opacity, translate } = getComputedStyle(box);
      reset(s);
      box.animate([{ opacity, translate, offset: 0 }], { duration: OUT_MS, easing: 'ease-out' });
    } else reset(s);
    return;
  }
  s.job = { key, render };
  pending.add(s);
  if (instant || reduced.matches || document.hidden || !box.animate) { commit(s, false); return; }
  if (s.fade) return;
  clearTimeout(s.timer);
  if (wait) s.timer = setTimeout(start, wait, s);
  else start(s);
}

document.addEventListener('visibilitychange', () => { if (document.hidden) [...pending].forEach((s) => commit(s, false)); });
