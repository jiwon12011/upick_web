/* Poster Relay ② (M2, 12/25) — projects 시상식 카드 포스터 ↔ award-detail 히어로 포스터(교차 문서 View Transitions)
   css/poster-relay.css 와 짝. projects.html · award-detail.html <head>에 일반 스크립트로(pagereveal은 첫 렌더 전에 등록돼야 함).
   - 떠날 때(pageswap): 목적지 주소로 '누른 그 포스터'를 찾아 그 요소에만 view-transition-name: award-poster, 어떤 시상식인지 sessionStorage에 남김.
   - 도착(pagereveal): 남긴 id와 맞는 포스터(상세 = 히어로 포스터, 목록 = 같은 id 카드)에 같은 이름 → 카드 자리에서 상세 자리로 커지며 착지.
     뒤로가기(상세 → 목록)도 같은 길로 카드 자리로 돌아간다. 상세의 '다른 시상식' 포스터 → 다음 상세도 같은 규칙.
   - 화면 밖 포스터엔 이름을 주지 않는다(멀리서 날아오지 않게). 짝이 없으면 css가 제자리 페이드로 처리.
   - 전환이 끝나면(또는 bfcache 복귀 시) 이름을 뗀다 → 다음 전환에서 중복 이름으로 전환이 취소되는 일 없음.
   - 내비·제목 이름은 css/page-relay.css · js/page-transition.js 소관 — 여기선 건드리지 않는다. 인트로 로드(html.intro-on)면 아무것도 안 함.
   - reduced-motion·미지원 브라우저: 바로 빠진다(기존 페이드/즉시 이동 그대로). */
(function () {
  'use strict';
  var d = document.documentElement;
  try {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('onpagereveal' in window) || !('CSSViewTransitionRule' in window)) return;
  } catch (e) { return; }
  var KEY = 'upick:poster', NAME = 'award-poster', TTL = 4000;
  var HERO = '#award-detail .ad-poster';
  var named = [];
  // 모바일(≤767, MOBILE-OPT-MOTION #7): 포스터 이름 없이 화면 전체 크로스페이드 .24s(css/poster-relay.css html.pv-fade).
  // 작은 화면은 이동 거리가 짧아 얻는 게 적고, 도착 포스터가 디코드 전이면 빈 상자·흰 프레임이 비행 내내 보였다
  var mob = function () { try { return matchMedia('(max-width: 767px)').matches; } catch (e) { return false; } };

  function idOf(href) {
    try {
      var u = new URL(href, location.href);
      return /award-detail\.html$/.test(u.pathname) && u.searchParams.get('type') !== 'collab' ? u.searchParams.get('id') : null;
    } catch (e) { return null; }
  }
  function pageIs(href, file) { try { return new URL(href, location.href).pathname.slice(-file.length) === file; } catch (e) { return false; } }
  function onScreen(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  }
  function clear() {
    for (var i = 0; i < named.length; i++) { named[i].style.viewTransitionName = ''; named[i].classList.remove('pv-lift'); }
    named = [];
  }
  function name(el) { el.style.viewTransitionName = NAME; el.classList.add('pv-lift'); named.push(el); }
  function heroFor(id) { return idOf(location.href) === id ? document.querySelector(HERO) : null; }
  // 이 문서에서 그 시상식으로 가는 카드의 포스터(목록 카드 · 상세의 '다른 시상식'). 화면에 보이는 것 하나만
  function cardFor(id) {
    var links = document.querySelectorAll('a.award-card[href], a.ad-other[href]');
    for (var i = 0; i < links.length; i++) {
      if (idOf(links[i].href) !== id) continue;
      var p = links[i].querySelector('.award-card__poster, .ad-other__poster');
      if (onScreen(p)) return p;
    }
    return null;
  }

  window.addEventListener('pageswap', function (e) {
    clear();
    try { sessionStorage.removeItem(KEY); } catch (err) {}
    if (!e.viewTransition || d.classList.contains('intro-on')) return;
    var dest = e.activation && e.activation.entry && e.activation.entry.url;
    if (!dest) return;
    var id = idOf(dest), el = null;
    if (id) el = id === idOf(location.href) ? null : cardFor(id);          // 카드 → 상세
    else if (pageIs(dest, 'projects.html')) { id = idOf(location.href); el = id && document.querySelector(HERO); if (!onScreen(el)) el = null; }   // 상세 → 목록(뒤로·목록 칩)
    if (!el) return;
    if (!mob()) name(el);
    try { sessionStorage.setItem(KEY, JSON.stringify({ id: id, t: Date.now() })); } catch (err) {}
  });

  window.addEventListener('pagereveal', function (e) {
    clear();
    var s = null;
    try { s = JSON.parse(sessionStorage.getItem(KEY)); sessionStorage.removeItem(KEY); } catch (err) {}
    if (!e.viewTransition || !s || !s.id || Date.now() - s.t > TTL || d.classList.contains('intro-on')) return;
    if (mob()) {
      d.classList.add('pv-fade');
      var off = function () { d.classList.remove('pv-fade'); };
      e.viewTransition.finished.then(off, off);
      return;
    }
    var el = heroFor(s.id) || cardFor(s.id);
    if (!onScreen(el)) return;
    name(el);
    e.viewTransition.finished.then(clear, clear);
  });

  window.addEventListener('pageshow', function (e) { if (e.persisted) { clear(); d.classList.remove('pv-fade'); } });
})();
