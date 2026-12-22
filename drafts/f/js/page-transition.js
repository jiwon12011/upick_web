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
   - 안전장치: WAAPI 미지원·JS 에러여도 링크는 그대로 동작(이동은 타이머로 보장), 숨김은 늦어도 .4s 뒤 페이드 시작. */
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
  style.textContent = 'html.pt-enter main,html.pt-enter body>footer{opacity:0}';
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
    try { fade(0.01, 1, IN_MS, EASE_OUT); } catch (e) {}
    d.classList.remove('pt-enter');
  }
  if (entering) {
    d.classList.add('pt-enter');
    safeTimer = setTimeout(enter, SAFE_MS);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', enter, { once: true });
    else enter();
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

  // window 버블 단계 = 다른 핸들러(메뉴·드롭다운 등)가 preventDefault할 기회를 먼저 준다
  window.addEventListener('click', function (e) {
    if (leaving) return;
    var href;
    try { href = isTransitionLink(e); } catch (err) { return; }
    if (!href) return;
    e.preventDefault();
    leaving = true;
    var gone = false;
    function go() { if (gone) return; gone = true; location.href = href; }
    setTimeout(go, OUT_MAX);                   // 애니메이션이 늦거나 실패해도 .3s 안에 이동
    try { sessionStorage.setItem(KEY, String(Date.now())); } catch (err) {}
    var list = [];
    try { cancelAll(); list = fade(1, 0, OUT_MS, EASE_IN, 'forwards'); } catch (err) {}
    if (!list.length) return go();
    list[0].onfinish = go;
  });

  // ── bfcache 복귀: 나가던 상태(투명)로 남지 않게 ──
  window.addEventListener('pageshow', function (e) {
    if (!e.persisted) return;
    leaving = false;
    entered = true; clearTimeout(safeTimer);
    d.classList.remove('pt-enter');
    try { sessionStorage.removeItem(KEY); } catch (err) {}
    cancelAll();
    var els = document.querySelectorAll(TARGETS);
    for (var i = 0; i < els.length; i++) { els[i].style.opacity = ''; els[i].style.transform = ''; els[i].style.translate = ''; }
  });
})();
