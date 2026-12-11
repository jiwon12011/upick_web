// 다운로드 티켓 모션(mix) — 티켓 출력 진입 1회 + 절제된 스크롤 찢기. 스타일은 sections.css 4-3([data-get-fx="mix"]).
// 진행원은 scroll.js(onSection) + IntersectionObserver, 자체 scroll 리스너 없음.
// reduced-motion: 마운트하지 않는다 → data-get-fx가 없어 CSS 모션 규칙이 전부 꺼진 최종 상태.
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// 방문자 OS: 'android' | 'ios'(iPadOS 데스크톱 UA 포함) | ''. 벤토 iframe(assets/bento-reference.html head)과 같은 판정 — 고칠 때 둘 다
export function detectOS() {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return '';
}

// 티켓 스토어 버튼 순서 = OS 스토어 먼저(iOS → App Store가 위/왼쪽). 모르면·Android는 마크업 순서(Google 먼저) 그대로.
// CSS order 대신 DOM을 옮긴다 → 탭 순서·낭독 순서도 같이 맞는다. 모듈 평가 시 1회(모션 마운트·reduced와 무관, li 참조 전)
(() => {
  if (detectOS() !== 'ios') return;
  const list = document.querySelector('[data-get] .c-get__stores');
  const apple = list?.querySelector('a[href*="apps.apple.com"]')?.closest('li');
  if (apple && apple !== list.firstElementChild) list.prepend(apple);
})();

// 진입: 섹션이 보이면 is-pre → is-play(get-print·get-pop 키프레임) → 끝나면 is-done.
function mountIssue(sec, inner) {
  let doneTimer = 0, io = null;
  const finish = () => { inner.classList.remove('is-pre', 'is-play'); inner.classList.add('is-done'); };

  // 지연 마운트 시점에 이미 화면 안(또는 위)이면 연출을 건너뛰고 최종 상태 — is-pre로 깜빡이지 않게
  if (inner.getBoundingClientRect().top < innerHeight * 0.85) {
    finish();
  } else {
    inner.classList.add('is-pre');
    io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      inner.classList.remove('is-pre');
      inner.classList.add('is-play');
      doneTimer = setTimeout(finish, 2400);   // will-change 반납
    }, { threshold: 0, rootMargin: '0px 0px -15% 0px' });
    // 관찰 대상은 섹션: is-pre의 티켓은 transform으로 섹션 밖(overflow로 잘림)에 있어 티켓을 보면 영영 교차하지 않는다
    io.observe(sec);
  }
  return () => {
    clearTimeout(doneTimer);
    io?.disconnect();
    inner.classList.remove('is-pre', 'is-play', 'is-done');
  };
}

// 스크롤 찢기: 진행도 p(0~1)로 필요한 값을 JS가 계산해 대상에 직접 쓴다(상속 변수는 pseudo용 --bt, --q 둘뿐).
// 진입이 쓰는 `transform`과 겹치지 않게 개별 속성 `translate`/`rotate`만 쓴다 → 소유권 분리, 충돌 없음.
function mountTear(sec, inner, scroll) {
  const stores = inner.querySelector('.c-get__stores');
  const [li1, li2] = inner.querySelectorAll('.c-get__stores li');
  const mq = matchMedia('(max-width: 767px)');
  const unsub = scroll?.onSection?.(sec, (p, { visible }) => {
    const q = clamp01((p - 0.18) / 0.2);   // 찢어짐 0~1
    stores?.style.setProperty('--q', q.toFixed(3));
    inner.classList.toggle('is-live', visible);   // 보일 때만 will-change
    const [dx, dy] = mq.matches ? [0, 1] : [0.7, 0.5];   // 모바일은 버튼이 세로로 쌓여 좌우로 벌리면 정렬 오류처럼 보인다 → 위아래만
    const k = mq.matches ? 1.4 : 1;
    inner.style.translate = `0 ${((0.5 - p) * 1.4).toFixed(3)}vw`;
    inner.style.rotate = `${((0.5 - p) * 1.4).toFixed(3)}deg`;
    inner.style.setProperty('--bt', `translate3d(${((p - 0.5) * -2.2).toFixed(3)}vw,var(--tk-off),0) rotate(${((p - 0.5) * -3).toFixed(3)}deg)`);
    if (li1) { li1.style.translate = `${(-q * dx * 0.4 * k).toFixed(3)}vw ${(q * dy * 0.4 * k).toFixed(3)}vw`; li1.style.rotate = `${(mq.matches ? 0 : -q * 0.5).toFixed(3)}deg`; }
    if (li2) { li2.style.translate = `${(q * dx * 0.4 * k).toFixed(3)}vw ${(q * dy * 0.4 * k).toFixed(3)}vw`; li2.style.rotate = `${(mq.matches ? 0 : q * 0.5).toFixed(3)}deg`; }
  });
  return () => {
    unsub?.();
    inner.classList.remove('is-live');
    ['translate', 'rotate', '--bt'].forEach((k) => inner.style.removeProperty(k));
    stores?.style.removeProperty('--q');
    [li1, li2].forEach((li) => ['translate', 'rotate'].forEach((k) => li?.style.removeProperty(k)));
  };
}

export function mountGetMotion({ scroll } = {}) {
  const sec = document.querySelector('[data-get]');
  const inner = sec?.querySelector('.c-get__inner');
  if (!inner || reduced || !('IntersectionObserver' in window)) return () => {};
  sec.dataset.getFx = 'mix';   // CSS 4-3 모션 규칙의 스위치
  const offs = [mountIssue(sec, inner), mountTear(sec, inner, scroll)];
  return () => { offs.forEach((off) => off()); delete sec.dataset.getFx; };
}
