/* 서브페이지 간 페이지 전환 (WAAPI, GSAP 불필요) — 모든 페이지 <head>에 한 줄: <script src="js/page-transition.js"></script>
   - 일반(classic) 스크립트로 head에서 동기 실행: 첫 페인트 전에 "들어오는 전환" 여부를 정해 본문을 숨겨 둔다(깜빡임 없음).
   - 나가기: 같은 사이트 .html 내부 링크 클릭 → 본문(main·푸터)만 페이드아웃(.22s) → 이동(늦어도 .3s). 상단 네비·스토어 버튼은 그대로.
   - 들어오기: 직전 페이지가 남긴 표시(sessionStorage, 3초 유효)가 있을 때만 본문 페이드인(.4s).
     opacity만 — 로드 직후 ScrollTrigger 핀 위치 계산을 흔들지 않기 위해.
   - opacity 페이드뿐이라 GSAP 대신 WAAPI(Element.animate) — CDN 도착을 기다리지 않는다(저속망 첫 방문 LCP 지연 제거).
     이식 시 template.tsx 진입 페이드(CSS/WAAPI)로 그대로 옮길 수 있는 수준.
   - 제외: 같은 페이지 해시 이동 · 새 창(target) · 외부 · 다운로드 · mailto/tel · 수정키/가운데 클릭 · 이미 preventDefault된 클릭 · data-no-transition.
   - 메인 index는 인트로가 재생되는 로드(html.intro-on)면 들어오는 전환 생략(인트로가 곧 등장 연출).
   - bfcache 복귀(pageshow persisted)면 숨김·애니메이션을 즉시 원상복구. reduced-motion이면 아무것도 하지 않는다(그냥 이동).
   - 안전장치: WAAPI 미지원·JS 에러여도 링크는 그대로 동작(이동은 타이머로 보장), 숨김은 늦어도 .4s 뒤 페이드 시작.
   - Pick Relay(12-24): 크로스 도큐먼트 View Transitions 지원 브라우저(Chrome·Edge 126+, Safari 18.2+)는 css/page-relay.css가 전환을 맡고
     이 파일은 밑줄 요소 주입·제목 이름 정리·인트로 로드 건너뛰기만 한다. 아래 WAAPI 페이드는 미지원 브라우저(Firefox 등) 폴백.
   - 비교안 ?pt=title(Title Relay, js/pt-title.js): h1 글자가 목적지 제목으로 굴러 바뀐 뒤 페이드·이동, 도착 페이지 h1은 굴러 들어온다.
     모드는 저장하지 않고 내부 이동 URL에 pt=title을 이어 붙여 유지한다. ?micro=0이면 꺼지고 기본 페이드. 쿼리가 없으면 기존과 동일. */
(function () {
  'use strict';
  var KEY = 'upick:pt';
  var OUT_MS = 220, OUT_MAX = 300, IN_MS = 400, SAFE_MS = 400;
  var EASE_IN = 'cubic-bezier(.55,.055,.675,.19)';   // ≈ power2.in
  var EASE_OUT = 'cubic-bezier(.215,.61,.355,1)';    // ≈ power3.out
  var TARGETS = 'main, body > footer';
  var d = document.documentElement;
  var reduced = false;
  try { reduced = matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  if (reduced) { try { sessionStorage.removeItem(KEY); } catch (e) {} return; }
  var TITLE = false;   // ?pt=title 비교안. 모듈은 이 모드일 때만 주입
  try { TITLE = new URLSearchParams(location.search).get('pt') === 'title' && d.getAttribute('data-micro') !== 'off'; } catch (e) {}
  // [비교용] ?abch=1 → About 히어로 AHEAD/KOREA를 예전처럼 글자마다 35ms 간격으로(css/reveal.css). 기본 = 한 줄이 함께(줄 마스크, 다른 서브와 같은 문법)
  try { if (new URLSearchParams(location.search).get('abch') === '1') d.classList.add('rv-ch'); } catch (e) {}

  // ── Pick Relay(css/page-relay.css): 크로스 도큐먼트 View Transitions 지원 브라우저면 이 파일의 JS 페이드는 쓰지 않는다(소유자 하나).
  //    여기서는 ① 현재 탭 밑줄 요소 주입 ② 화면 밖 제목은 이름 빼기 ③ 인트로 재생 로드·title 비교안이면 전환 건너뛰기만 한다.
  //    pagereveal은 첫 렌더 전에 등록돼야 해서 head의 일반 스크립트(이 파일)에 둔다.
  var VT = false;
  try { VT = 'CSSViewTransitionRule' in window && 'onpagereveal' in window; } catch (e) {}
  if (VT && !TITLE) {
    try { sessionStorage.removeItem(KEY); } catch (e) {}
    var PICK = '.c-nav__list > li:not(.c-nav__home) > a[aria-current="page"]';
    var H1S = 'h1.ab-hero__eyebrow, h1.lg-title';
    var ensurePick = function () {
      var a = document.querySelector(PICK);
      if (!a || a.querySelector('.c-nav__pick')) return;
      var i = document.createElement('i');
      i.className = 'c-nav__pick'; i.setAttribute('aria-hidden', 'true');
      a.appendChild(i); a.classList.add('has-pick');
    };
    // 제목이 화면에 (조금이라도) 보일 때만 릴레이 — 스크롤해 내려간 페이지에서 떠나면 제목이 화면 밖에서 날아오지 않게
    var fitTitle = function () {
      var h = document.querySelector(H1S);
      if (!h) return;
      h.classList.remove('pr-off');
      var r = h.getBoundingClientRect();
      if (!r.height || r.bottom <= 0 || r.top >= innerHeight) h.classList.add('pr-off');
    };
    // 큰 디스플레이 제목(MONTHLY PICK · ON THE SCREEN · AHEAD KOREA · 시상식 이름): 떠날 때 화면에 보이면 옛 화면(root)에서 떼어
    // 따로 빨리 걷는다(page-relay.css page-mark, .18s) → 새 제목이 오를 때 옛 큰 제목 잔상과 겹치지 않는다(QA Q2-05)
    var MARKS = '#monthly-title, .sc-mark, .ab-hero__mark, .ad .ad-title';
    var markOut = function () {
      var m = document.querySelector(MARKS);
      if (!m) return;
      var r = m.getBoundingClientRect();
      if (r.height && r.bottom > 0 && r.top < innerHeight) m.classList.add('pr-mark-out');
    };
    var veil = function (e) {   // 메인 인트로가 재생되는 로드: 인트로가 곧 등장 연출 → 전환 없이 바로
      if (!e.viewTransition) return;
      if (d.classList.contains('intro-on')) { e.viewTransition.ready.catch(function () {}); e.viewTransition.skipTransition(); return; }   // ready 거부(AbortError)는 의도된 것 — 콘솔 에러로 남지 않게
      ensurePick(); fitTitle();
      // 도착 동기화(css/reveal.css): 히어로 제목·리드·칩 시작을 +.14s → 옛 화면이 반쯤 걷힌 뒤에 오른다.
      // 클래스는 떼지 않는다 — 진행 중인 등장의 delay가 바뀌면 그 자리에서 튄다(첫 렌더 전이라 지금 붙이는 건 안전)
      d.classList.add('pr-arrive');
    };
    window.addEventListener('pagereveal', veil);
    // 모바일 메뉴 시트에서 누른 이동: 시트를 .1s 안에 걷고(nav.js가 닫기 전 캡처 단계에서 빠른 닫힘을 건다),
    // 옛 화면 스냅샷 직전(pageswap)엔 시트·스크림을 확실히 지운다 → 전환은 페이지끼리만 교차(시트가 반투명으로 같이 남지 않게)
    window.addEventListener('click', function (e) {
      if (e.target && e.target.closest && e.target.closest('.c-nav__sheet a[href]')) d.classList.add('pr-snap');
    }, true);
    window.addEventListener('pageswap', function (e) {
      if (!e.viewTransition) return;
      ensurePick(); fitTitle(); markOut();
      if (d.classList.contains('pr-snap')) d.classList.add('pr-gone');
    });
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensurePick, { once: true });
    else ensurePick();
    window.addEventListener('pageshow', function (e) {   // bfcache 복귀: 떠날 때 뺀 제목 이름 원복
      if (!e.persisted) return;
      var h = document.querySelector(H1S); if (h) h.classList.remove('pr-off');
      var m = document.querySelector('.pr-mark-out'); if (m) m.classList.remove('pr-mark-out');
      d.classList.remove('pr-snap', 'pr-gone');
    });
    return;
  }
  // ?pt=title 비교안은 기존 JS 릴레이를 쓰므로 브라우저 전환은 건너뛴다
  if (VT && TITLE) {
    var skip = function (e) { if (e.viewTransition) { e.viewTransition.ready.catch(function () {}); e.viewTransition.skipTransition(); } };
    window.addEventListener('pageswap', skip);
    window.addEventListener('pagereveal', skip);
  }
  var REL_OUT_MS = 150, TITLE_IN_MS = 250;

  var anims = [];
  function fade(from, to, ms, ease, fill) {
    var els = document.querySelectorAll(TARGETS), list = [];
    if (!els.length || !els[0].animate) return list;
    for (var i = 0; i < els.length; i++) {
      list.push(els[i].animate([{ opacity: from }, { opacity: to }], { duration: ms, easing: ease, fill: fill || 'none' }));
    }
    anims = anims.concat(list);
    return list;
  }
  function cancelAll() { for (var i = 0; i < anims.length; i++) { try { anims[i].cancel(); } catch (e) {} } anims = []; }

  // ── 들어오기 판정(첫 페인트 전) ──
  var entering = false;
  try {
    var t = +sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    entering = t > 0 && Date.now() - t < 3000 && !d.classList.contains('intro-on');
  } catch (e) {}

  var style = document.createElement('style');
  style.textContent = 'html.pt-enter main,html.pt-enter body>footer{opacity:0}' +
    'html.pt-title-enter :is(h1.ab-hero__eyebrow,h1.lg-title){visibility:hidden}' +   // title 모드 도착: h1은 굴러 들어올 때까지 자리만 지킨다
    'html.pt-snap .c-nav__sheet,html.pt-snap .c-nav__scrim{transition:opacity .1s ease,visibility 0s linear .1s!important}';   // 시트에서 누른 릴레이: 시트를 .1s 안에 걷어 h1 롤링이 가려지지 않게
  document.head.appendChild(style);

  var entered = false, safeTimer = 0;
  // DOMContentLoaded(모듈 스크립트까지 실행된 뒤) 또는 안전 타이머(.4s) 중 먼저 오는 쪽에서 1회.
  // 첫 프레임부터 opacity 0에서 시작하는 애니메이션을 건 뒤 숨김 클래스를 떼므로 깜빡임이 없다.
  function enter() {
    if (entered) return; entered = true;
    clearTimeout(safeTimer);
    if (!d.classList.contains('pt-enter')) return;
    // 시작값 .01(눈엔 0과 같음): 0에서 시작하는 합성 애니메이션이면 Chrome LCP가 본문 글자를 후보로 못 잡아
    // 나중에 그려진 썸네일이 LCP로 기록된다(실제 체감과 다른 수치). .01이면 페이드 시작 프레임에 정상 기록.
    try { fade(0.01, 1, TITLE ? TITLE_IN_MS : IN_MS, EASE_OUT); } catch (e) {}
    d.classList.remove('pt-enter');
  }
  if (entering) {
    d.classList.add('pt-enter');
    safeTimer = setTimeout(enter, SAFE_MS);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enter, { once: true });
    else enter();
    if (TITLE) {   // 모듈이 늦거나 실패해도 h1이 숨은 채 남지 않게
      d.classList.add('pt-title-enter');
      setTimeout(function () { d.classList.remove('pt-title-enter'); }, 900);
    }
  }
  if (TITLE) {
    try {
      var me = document.currentScript, js = document.createElement('script');
      js.type = 'module';
      js.src = new URL('pt-title.js', me ? me.src : location.href).href;
      js.onerror = function () { d.classList.remove('pt-title-enter'); };
      document.head.appendChild(js);
    } catch (e) { d.classList.remove('pt-title-enter'); }
  }

  // ── 나가기 ──
  var leaving = false;
  function isTransitionLink(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a || a.hasAttribute('download') || a.hasAttribute('data-no-transition')) return null;
    var tgt = (a.getAttribute('target') || '').toLowerCase();
    if (tgt && tgt !== '_self') return null;
    var url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return null;
    if (!/(\.html|\/)$/.test(url.pathname)) return null;
    // 같은 문서 안 해시 이동은 제외
    if (url.pathname === location.pathname && url.search === location.search && url.hash) return null;
    return url.href;
  }

  // title 모드: 모바일 메뉴 시트 안 링크는 nav.js가 시트를 닫기 "전에"(캡처 단계) 빠른 닫힘(.1s)을 걸어 둔다.
  // 실행 중인 전환은 길이를 바꿀 수 없어서 버블 단계에선 늦다. 이동 시간은 그대로
  if (TITLE) window.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('.c-nav__sheet a[href]')) d.classList.add('pt-snap');
  }, true);

  // window 버블 단계 = 다른 핸들러(메뉴·드롭다운 등)가 preventDefault할 기회를 먼저 준다
  window.addEventListener('click', function (e) {
    if (leaving) return;
    var href;
    try { href = isTransitionLink(e); } catch (err) { return; }
    if (!href) return;
    e.preventDefault();
    leaving = true;
    var gone = false, relay = 0;
    if (TITLE) {
      try { var u = new URL(href); u.searchParams.set('pt', 'title'); href = u.href; } catch (err) {}   // 비교 모드를 다음 페이지로 이어 간다
      try { relay = typeof window.upickPtRelay === 'function' ? +window.upickPtRelay(href) || 0 : 0; } catch (err) { relay = 0; }
    }
    function go() { if (gone) return; gone = true; location.href = href; }
    setTimeout(go, relay ? relay + REL_OUT_MS + 120 : OUT_MAX);   // 애니메이션이 늦거나 실패해도: 기본 .3s · 릴레이 .59s 안에 이동
    try { sessionStorage.setItem(KEY, String(Date.now())); } catch (err) {}
    function out(ms) {
      var list = [];
      try { cancelAll(); list = fade(1, 0, ms, EASE_IN, 'forwards'); } catch (err) {}
      if (!list.length) return go();
      list[0].onfinish = go;
    }
    if (relay) setTimeout(function () { out(REL_OUT_MS); }, relay);   // 제목이 다 바뀐 뒤 본문만 짧게 페이드
    else out(OUT_MS);
  });

  // ── bfcache 복귀: 나가던 상태(투명)로 남지 않게 ──
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    leaving = false;
    entered = true; clearTimeout(safeTimer);
    d.classList.remove('pt-enter', 'pt-title-enter', 'pt-snap');
    try { sessionStorage.removeItem(KEY); } catch (err) {}
    cancelAll();
    var els = document.querySelectorAll(TARGETS);
    for (var i = 0; i < els.length; i++) { els[i].style.opacity = ''; els[i].style.transform = ''; els[i].style.translate = ''; }
  });
})();
