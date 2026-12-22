// 서브페이지 공통 사이드 레일(.sub-rail) — 오른쪽 세로 가운데 도트로 "지금 어느 섹션인지" 표시 + 앵커 이동.
// 대상: [data-subnav][data-subnav-label="이름"]. 보이는(display:none 아닌) 대상이 2개 미만이면 아무것도 만들지 않는다(빈 서브페이지 자동 제외).
// 현재 위치 = IntersectionObserver 띠(화면 45–50%)에 걸린 섹션 → 링크 aria-current="true". scroll 리스너 없음(스크롤 리스너는 subpage.js 하나).
// 스타일 css/subnav.css. js/subpage.js가 import하면 바로 실행된다.

const targets = [...document.querySelectorAll('[data-subnav][data-subnav-label]')]
  .filter((el) => el.getClientRects().length > 0);

if (targets.length >= 2 && 'IntersectionObserver' in window) mount(targets);

function mount(list) {
  const nav = document.createElement('nav');
  nav.className = 'sub-rail';
  nav.setAttribute('aria-label', '페이지 내 위치');
  const ol = document.createElement('ol');
  const links = new Map();

  list.forEach((el, i) => {
    if (!el.id) el.id = `sub-sec-${i + 1}`;
    const a = document.createElement('a');
    a.href = `#${el.id}`;
    a.className = 'sub-rail__link';
    const dot = document.createElement('span');
    dot.className = 'sub-rail__dot';
    dot.setAttribute('aria-hidden', 'true');
    const label = document.createElement('span');
    label.className = 'sub-rail__label';
    label.textContent = el.dataset.subnavLabel;
    a.append(dot, label);
    const li = document.createElement('li');
    li.append(a);
    ol.append(li);
    links.set(el, a);
  });
  nav.append(ol);
  document.body.append(nav);

  let current = null;
  const activate = (a) => {
    if (!a || a === current) return;
    current?.removeAttribute('aria-current');
    a.setAttribute('aria-current', 'true');
    current = a;
  };
  activate(links.get(list[0]));

  // 띠(화면 위 45% ~ 아래 50% 사이 5%)에 걸린 섹션이 현재 위치. 섹션 사이 빈틈·푸터 위에선 마지막 값을 유지한다
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) if (entry.isIntersecting) activate(links.get(entry.target));
  }, { rootMargin: '-45% 0px -50% 0px' });
  list.forEach((el) => io.observe(el));

  // 푸터([data-upf])가 한 픽셀이라도 보이면 레일을 감춘다(푸터 카드·SNS 위에 겹치지 않게). visibility로 숨겨 탭 순서에서도 빠진다
  const footer = document.querySelector('[data-upf]');   // 푸터(.upf2) 훅
  if (footer) {
    new IntersectionObserver(([entry]) => nav.classList.toggle('is-away', entry.isIntersecting)).observe(footer);
  }
}
