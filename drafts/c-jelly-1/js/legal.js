// 정책 문서(terms · privacy) 목차: 데스크톱(≥1024)은 늘 펼침 + 현재 조항 표시, 그 아래는 접힌 상자로 시작(항목을 누르면 닫힌다).
// scroll 리스너 없음(scrollend·wheel만, 목차 클릭 잠금 해제용) — 현재 조항 = IntersectionObserver 띠(화면 위 20%~30%)에 걸린 마지막 h2.
import('./focus.js').catch(() => {});   // Tab 이동 중엔 smooth 끔(html.is-keynav) + 포커스가 고정 내비 밑에 깔리지 않게 — 메인과 같은 모듈(보조 — 못 받아도 나머지는 동작)
// 조항 주소로 들어온 첫 로드의 즉시 점프(html.is-hash-load, head 인라인 스크립트) → 로드가 끝나면 떼서 목차 클릭은 다시 부드럽게
const endHashLoad = () => requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.remove('is-hash-load')));
if (document.readyState === 'complete') endHashLoad(); else addEventListener('load', endHashLoad, { once: true });

// “따옴표 단어” 바로 뒤 조사가 다음 줄 첫머리로 떨어지지 않게 묶는다(글자는 그대로, 감싸기만).
// 묶음 = 닫는 따옴표 앞 마지막 어절 + ” + 조사 → 긴 인용(“개인정보 보유 및 이용기간”에)도 끝 어절만 붙어 좁은 폭에서 넘치지 않는다
const QUOTED = /“?[^\s“”]{1,12}”[가-힣]{1,3}/g;
const doc = document.querySelector('.lg-doc');
if (doc) {
  const walker = document.createTreeWalker(doc, NodeFilter.SHOW_TEXT);
  const hits = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if (n.data.includes('”')) hits.push(n);
  for (const node of hits) {
    const text = node.data;
    const frag = document.createDocumentFragment();
    let last = 0;
    for (const m of text.matchAll(QUOTED)) {
      frag.append(text.slice(last, m.index));
      const span = document.createElement('span');
      span.className = 'lg-nb';
      span.textContent = m[0];
      frag.append(span);
      last = m.index + m[0].length;
    }
    if (!last) continue;
    frag.append(text.slice(last));
    node.replaceWith(frag);
  }
}

const box = document.querySelector('.lg-toc__box');
const links = [...document.querySelectorAll('.lg-toc__list a')];
const wide = matchMedia('(min-width: 1024px)');

if (box) {
  // 첫 상태는 HTML이 정한다(닫힘 + ≥1024면 </details> 바로 뒤 인라인 스크립트가 열어 둠) → 여기 sync()는 값이 같아 아무것도 안 움직인다. 이후 폭 변화만 담당
  const sync = () => { box.open = wide.matches; };
  sync();
  wide.addEventListener('change', sync);
  // 데스크톱에서는 목차 제목을 눌러도 접히지 않게
  box.querySelector('summary').addEventListener('click', (e) => { if (wide.matches) e.preventDefault(); });
  box.addEventListener('click', (e) => { if (!wide.matches && e.target.closest('.lg-toc__list a')) box.open = false; });
}

const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
let current = null;
const mark = (a) => {
  if (!a || a === current) return;
  current?.removeAttribute('aria-current');
  a.setAttribute('aria-current', 'true');
  current = a;
  // 긴 목차(데스크톱 sticky)에서 현재 항목이 목록 밖이면 목록만 살짝 굴린다(페이지 스크롤은 건드리지 않음)
  const list = a.closest('.lg-toc__list');
  if (wide.matches && list) {
    const top = a.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop, bottom = top + a.offsetHeight;
    if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) list.scrollTop = top - list.clientHeight / 3;
  }
};
if (links.length && 'IntersectionObserver' in window) {
  // 목차로 이동하면 띠 판정을 믿지 않는다 — 즉시 점프(reduced-motion)는 띠를 건너뛰고, 위로 가는 부드러운 스크롤은
  // 목표 h2가 띠(20%) 위 scroll-margin 자리에 멈춰 한 칸 아래 조항이 남는다. → 누른 항목을 바로 표시하고 스크롤이 끝날 때까지 IO를 잠근다.
  let pinned = null, pinTimer = 0;
  const unpin = () => {
    const was = pinned; clearTimeout(pinTimer);
    if (was) requestAnimationFrame(() => requestAnimationFrame(() => { if (pinned === was) pinned = null; }));  // 2프레임: 점프 직후 IO 항목이 먼저 처리되게
  };
  // 목표 h2가 scroll-margin 자리에 섰거나(±2) 페이지 끝이라 더 못 내려가면 '도착'. Chrome은 부드러운 스크롤 시작 직후에도 scrollend를 한 번 보낸다 → 도착 확인 필요
  const arrived = () => {
    const h = pinned && document.getElementById(pinned.hash.slice(1));
    if (!h) return true;
    const d = h.getBoundingClientRect().top - parseFloat(getComputedStyle(h).scrollMarginTop || 0);
    return Math.abs(d) < 2 || (d > 0 && innerHeight + scrollY >= document.documentElement.scrollHeight - 2);
  };
  const pin = (a) => {
    mark(a); pinned = a;
    clearTimeout(pinTimer); pinTimer = setTimeout(unpin, 3000);   // 안전망: scrollend 미지원 브라우저 · 도착 판정이 어긋난 경우
  };
  const io = new IntersectionObserver((entries) => {
    if (pinned) return;
    for (const e of entries) if (e.isIntersecting) mark(byId.get(e.target.id));
  }, { rootMargin: '-20% 0px -70% 0px' });
  byId.forEach((_, id) => { const h = document.getElementById(id); if (h) io.observe(h); });
  mark(links[0]);
  links.forEach((a) => a.addEventListener('click', () => pin(a)));
  addEventListener('scrollend', () => { if (pinned && arrived()) unpin(); });
  // 사용자가 직접 굴리기 시작하면 잠금 해제(부드러운 스크롤 도중 가로챈 경우)
  for (const t of ['wheel', 'touchstart']) addEventListener(t, unpin, { passive: true });
  // 조항 주소로 바로 들어온 경우(terms.html#art-5)도 같은 처리
  if (byId.has(location.hash.slice(1))) pin(byId.get(location.hash.slice(1)));
}
