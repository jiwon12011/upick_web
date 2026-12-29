// 다운로드 "It starts with U" 마감 — OS별 스토어 버튼 순서 + 진입 모션 1회. 스타일은 sections.css 4(레이아웃)·4-1(모션).
// 진입: 섹션이 보이면 .is-armed → .is-in(제목 마스크 상승 → 버튼 순차). 자체 scroll 리스너 없음(IntersectionObserver 1회).
// reduced-motion·IO 없음: .is-armed를 달지 않는다 → 처음부터 최종 모습(정지).
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// 방문자 OS: 'android' | 'ios'(iPadOS 데스크톱 UA 포함) | ''. 벤토 iframe(assets/bento-reference.html head)과 같은 판정 — 고칠 때 둘 다
export function detectOS() {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua)) return 'android';
  if (/iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
  return '';
}

// 우측 이미지 변형(css/get-art.css): ?getart=phone = 투표→1위 폰 두 대 · ?getart=b = 1위 폰 1대 · ?getart=old = 리본+아이콘. 모듈 평가 시 1회
// 대안 아트(js/get-art-x.js · css/get-art-x.css): ?getart=c | d | e | feed — 쿼리일 때만 CSS·모듈을 받는다(기본 로드 비용 0)
// 기본 = 점묘 지구(stipple), 토글로 코인(뱃지)과 비교. 폰 두 대는 ?getart=phone 으로만
(() => {
  const q = new URLSearchParams(location.search).get('getart');
  const v = q === 'phone' ? '' : (q || 'stipple');
  if (q === 'phone') document.querySelector('[data-get]')?.classList.add('is-art-phone');
  const sec = document.querySelector('[data-get]');
  if (!sec) return;
  if (v === 'b' || v === 'old') sec.classList.add(`is-art-${v}`);
  if (v === 'c' || v === 'd' || v === 'e' || v === 'feed') {
    sec.classList.add('is-art-x', `is-art-${v}`);
    const css = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/get-art-x.css' });
    document.head.append(css);
    import('./get-art-x.js').then((m) => m.mountGetArtX(sec, v));
  }
  // ?getart=coin = 젤리 U 트로피 코인(three) · ?getart=stipple = U 점묘 지구(canvas)
  //   각자 css/get-art-<v>.css + js/get-art-<v>.js(export mount(sec)) — 쿼리일 때만 받는다
  if (v === 'coin' || v === 'stipple') {
    sec.classList.add('is-art-x', `is-art-${v}`);
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `css/get-art-${v}.css` }));
    // 점묘 지구·코인 생성은 메인 스레드를 길게 잡는다(휴대폰 첫 로드 0.6s+). 인트로가 재생되는 로드면 인트로가 끝난 뒤 섹션이 가까워질 때 만든다.
    // 인트로가 없으면(#download 직접 진입 포함) 지금처럼 바로
    const mountArt = () => import(`./get-art-${v}.js`).then((m) => m.mount(sec));
    if (!document.documentElement.classList.contains('intro-on') || !('IntersectionObserver' in window)) mountArt();
    else document.addEventListener('upick:intro-end', () => {
      const near = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        near.disconnect();
        mountArt();
      }, { rootMargin: '150% 0px' });
      near.observe(sec);
    }, { once: true });
    // 두 아트를 화면에서 바로 바꿔 보는 비교 토글(개발용) — 쿼리만 바꿔 #download로 다시 연다(js/get-art-compare.js)
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'css/get-art-compare.css' }));
    import('./get-art-compare.js').then((m) => m.mountCompare(sec, v));
  }
})();

// 스토어 버튼 순서 = OS 스토어 먼저(iOS → App Store가 왼쪽/위). 모르면·Android는 마크업 순서(Google 먼저) 그대로.
// CSS order 대신 DOM을 옮긴다 → 탭 순서·낭독 순서도 같이 맞는다. 모듈 평가 시 1회(모션·reduced와 무관)
(() => {
  if (detectOS() !== 'ios') return;
  const list = document.querySelector('[data-get] .c-get__stores');
  const apple = list?.querySelector('a[href*="apps.apple.com"]')?.closest('li');
  if (apple && apple !== list.firstElementChild) list.prepend(apple);
})();

export function mountGetMotion() {
  const sec = document.querySelector('[data-get]');
  if (!sec || reduced || !('IntersectionObserver' in window)) return () => {};
  // 앱 아이콘이 화면 안에 들어오면 선을 그리고 완전히 벗어난 뒤에만 재설정한다.
  const art = sec.querySelector(".get-art");
  const trail = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) sec.classList.remove("trail-visible");
    else if (entry.intersectionRatio >= 0.28) sec.classList.add("trail-visible");
  }, { threshold: [0, 0.28] });
  if (art) {
    sec.classList.add("trail-ready");
    trail.observe(art);
  }
  const clearTrail = () => {
    trail.disconnect();
    sec.classList.remove("trail-ready", "trail-visible");
  };
  // 지연 마운트 시점에 이미 화면 안(또는 위: 딥링크·복원 스크롤)이면 연출 없이 최종 상태 — 숨겼다 다시 보이는 깜빡임 방지
  if (sec.getBoundingClientRect().top < innerHeight * 0.8) return clearTrail;
  sec.classList.add('is-armed');
  const io = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    sec.classList.add('is-in');
  }, { rootMargin: '0px 0px -20% 0px' });
  io.observe(sec);
  // 등장 전에 Tab으로 스토어 버튼에 먼저 닿으면 그 자리에서 등장 완료(보임은 css :focus-within이 즉시)
  const onFocus = () => { io.disconnect(); sec.classList.add('is-in'); sec.removeEventListener('focusin', onFocus); };
  sec.addEventListener('focusin', onFocus);
  return () => { clearTrail(); io.disconnect(); sec.removeEventListener('focusin', onFocus); sec.classList.remove('is-armed', 'is-in'); };
}
