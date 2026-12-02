// ui.js — 캔버스 밖 DOM: 하단 마퀴 릴, 카운터, 마커 히트버튼(+병합/도시코드), 영상 카드, 접근성 목록.
// 캔버스는 aria-hidden 이므로 의미 정보는 여기 DOM 이 대신 전달한다. 데이터는 전부 SITES 파생(CITIES/MARQUEE/STATS).
// 상단 네비·패널·서울 시계는 site-nav.js (시안 A 이식). 여기서는 Esc 우선순위와 카드 배치 회피만 맞춘다.

const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

export function initUI({ CONFIG, ORIGIN, DOMESTIC, DOMESTIC_SITES, CITIES, MARQUEE, STATS, siteNav, onFocus, onCitySelect = () => {}, onVideo = () => {}, onSheetOpen = () => {}, onPlayer = () => {}, isMobile }) {
  let playerOpen = false; // 마퀴 플레이어(라이트박스)가 열려 있는 동안 마퀴 썸네일 재생 정지
  const NC = CITIES.length;

  // ---------------------------------------------------------------- 마퀴 릴 (SITES 자동 생성)
  // 기본은 poster 이미지만. video 는 "화면에 보이는/호버한 항목"에만 붙이고 동시 재생 최대 2개.
  // 모바일·saveData·reduced-motion 에서는 poster 만. 복제본도 같은 규칙(항목마다 독립 처리).
  const track = $('#track');
  const items = [...MARQUEE, ...MARQUEE];
  const reelVideoOK = !matchMedia('(pointer: coarse)').matches && !matchMedia('(max-width: 700px)').matches
    && !matchMedia('(prefers-reduced-motion: reduce)').matches && !(navigator.connection && navigator.connection.saveData);
  const reelRecs = [], playing = new Set();
  items.forEach((it, i) => {
    const li = el('button', 'it'); li.type = 'button'; li.style.setProperty('--i', Math.min(i, 5)); // 입장 stagger 최대 0.5s + base
    li.setAttribute('aria-label', `${it.l1}. ${it.l2}. ${it.l3}. Open video`); li.title = `${it.l1} · ${it.l2} · ${it.l3}`;
    const th = el('div', 'th'); th.style.setProperty('--i', i % 5);
    if (it.poster) { const img = el('img', 'poster'); img.src = it.poster; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; th.append(img); }
    const tx = el('div', 'tx'), l2 = el('b', '', it.l2), l3 = el('span', '', it.l3);
    if (it.ko) l2.lang = 'ko';
    tx.append(el('em', '', it.l1), l2, l3);
    li.append(th, tx); track.append(li);
    if (i >= MARQUEE.length) { li.tabIndex = -1; li.setAttribute('aria-hidden', 'true'); } // 마퀴 복제본은 보조기기/탭 순서에서 제외
    li.addEventListener('click', () => openPlayer(it, li));
    if (it.thumb && reelVideoOK) { // 마퀴는 가벼운 6초 루프(thumb) 사용
      const rec = { th, src: it.thumb, vid: null, visible: false, hovered: false, at: 0 };
      reelRecs.push(rec); th.__rec = rec;
      li.addEventListener('pointerenter', () => { rec.hovered = true; syncReel(); });
      li.addEventListener('pointerleave', () => { rec.hovered = false; syncReel(); });
    }
  });
  function detach(r) { if (!r.vid) return; r.vid.pause(); r.vid.removeAttribute('src'); r.vid.load(); r.vid.remove(); r.vid = null; playing.delete(r); }
  function attach(r) {
    const v = el('video', 'rv'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
    v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.src = r.src;
    r.th.append(v); r.vid = v; r.at = performance.now(); playing.add(r); v.play().catch(() => {});
  }
  function syncReel() {
    if (!reelRecs.length) return;
    reelRecs.forEach((r) => { if (r.vid && (!(r.visible || r.hovered) || document.hidden || playerOpen)) detach(r); });
    if (playerOpen) return;
    if (document.hidden) return;
    const want = reelRecs.filter((r) => !r.vid && (r.hovered || r.visible)).sort((a, b) => b.hovered - a.hovered);
    for (const r of want) {
      if (playing.size >= 2) {
        if (!r.hovered) break;
        const old = [...playing].filter((p) => !p.hovered).sort((a, b) => a.at - b.at)[0];
        if (!old) break; detach(old);
      }
      attach(r);
    }
  }
  if (reelRecs.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => { es.forEach((e) => { e.target.__rec.visible = e.isIntersecting; }); syncReel(); }, { threshold: 0.4 });
    reelRecs.forEach((r) => io.observe(r.th));
  }
  document.addEventListener('visibilitychange', syncReel);
  /** 항목 수와 무관하게 px/s 일정: 반 폭(복제본 1벌) / 속도 */
  function relayout() { const half = track.scrollWidth / 2; if (half > 0) track.style.animationDuration = (half / CONFIG.marquee.pxPerSec).toFixed(1) + 's'; }
  // ---------------------------------------------------------------- 마퀴 플레이어(라이트박스)
  // 항목 썸네일이 FLIP(transform/opacity 만, 블러 없음)으로 화면 중앙의 큰 플레이어로 커진다. 스크림 .72, backdrop-filter 없음.
  const reelEl = $('#reel');
  const player = el('div', 'player'); player.hidden = true; player.setAttribute('role', 'dialog'); player.setAttribute('aria-modal', 'true');
  const pscrim = el('div', 'pscrim'), pbox = el('div', 'pbox'), pmedia = el('div', 'pmedia'), pinfo = el('div', 'pinfo');
  const pph = el('div', 'ph'); pph.append(el('i', 'g'), el('i', 'g g2'));
  const pv = el('video', 'pv'); pv.muted = true; pv.loop = true; pv.playsInline = true; pv.autoplay = true; pv.preload = 'none'; pv.controls = true; pv.hidden = true;
  pv.setAttribute('muted', ''); pv.setAttribute('playsinline', ''); pv.setAttribute('controlslist', 'nodownload');
  pv.addEventListener('playing', () => onVideo(true)); pv.addEventListener('pause', () => onVideo(false));
  const pclose = el('button', 'pclose', '×'); pclose.type = 'button'; pclose.setAttribute('aria-label', 'Close video');
  pmedia.append(pph, pv, pclose);
  const ptag = el('span', 'ptag'), pname = el('b', 'pname'), partist = el('span', 'partist'), pnote = el('span', 'pnote', '영상 연결 대기'); pnote.lang = 'ko';
  const pfull = el('a', 'pfull', '전체 영상 보기 ↗'); pfull.lang = 'ko'; pfull.target = '_blank'; pfull.rel = 'noopener noreferrer'; pfull.hidden = true;
  pinfo.append(ptag, pname, partist, pnote, pfull);
  pbox.append(pmedia, pinfo); player.append(pscrim, pbox); document.body.append(player);

  let playerFrom = null, playerAnim = null;
  const reducedNow = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const EASE = 'cubic-bezier(.16, 1, .3, 1)';
  const flipFrom = (r, to) => `translate(${(r.left - to.left).toFixed(1)}px, ${(r.top - to.top).toFixed(1)}px) scale(${(r.width / to.width).toFixed(4)}, ${(r.height / to.height).toFixed(4)})`;

  function openPlayer(it, btn) {
    if (playerOpen) return;
    playerOpen = true; playerFrom = btn; close(); siteNav.close(); // 열려 있던 호버 카드·메뉴 시트는 닫는다(키보드로 열 때 대비)
    ptag.textContent = it.l1; pname.textContent = it.l2; pname.lang = it.ko ? 'ko' : 'en'; partist.textContent = it.l3; partist.hidden = !it.l3;
    player.setAttribute('aria-label', `${it.l1} — ${it.l2}`);
    pfull.hidden = !it.fullUrl; if (it.fullUrl) pfull.href = it.fullUrl;
    if (it.video) { pv.poster = it.poster || ''; pv.src = it.video; pv.hidden = false; pph.hidden = true; pnote.hidden = true; }
    else { pv.hidden = true; pph.hidden = false; pnote.hidden = false; }
    player.hidden = false; reelEl.classList.add('paused'); syncReel(); // 마퀴 일시정지 + 마퀴 썸네일 재생 중지
    const th = btn.querySelector('.th') || btn, from = th.getBoundingClientRect(), to = pmedia.getBoundingClientRect();
    const rm = reducedNow(), dur = rm ? 160 : 460;
    if (rm) pmedia.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, fill: 'both' });
    else pmedia.animate([{ transformOrigin: '0 0', transform: flipFrom(from, to) }, { transformOrigin: '0 0', transform: 'none' }], { duration: dur, easing: EASE, fill: 'both' });
    pscrim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, fill: 'both' });
    pinfo.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, delay: rm ? 0 : 160, fill: 'both' });
    if (it.video) pv.play().catch(() => {});
    pclose.focus({ preventScroll: true });
    onPlayer(true); onFocus(it); // 지구본은 배경에서 그 도시로 회전(줌 유지)
  }
  function closePlayer() {
    if (!playerOpen || playerAnim) return;
    const th = playerFrom && (playerFrom.querySelector('.th') || playerFrom), to = pmedia.getBoundingClientRect();
    const rm = reducedNow(), dur = rm ? 140 : 360;
    const a = rm ? pmedia.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, fill: 'both' })
      : pmedia.animate([{ transformOrigin: '0 0', transform: 'none' }, { transformOrigin: '0 0', transform: th ? flipFrom(th.getBoundingClientRect(), to) : 'scale(.6)' }], { duration: dur, easing: EASE, fill: 'both' });
    pscrim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, fill: 'both' });
    pinfo.animate([{ opacity: 1 }, { opacity: 0 }], { duration: Math.min(dur, 160), fill: 'both' });
    playerAnim = a;
    a.onfinish = () => {
      playerAnim = null; playerOpen = false; player.hidden = true;
      pv.pause(); if (pv.getAttribute('src')) { pv.removeAttribute('src'); pv.load(); } pv.hidden = true; onVideo(false); // 닫으면 pause + src 해제
      reelEl.classList.remove('paused'); syncReel(); onPlayer(false);
      pmedia.getAnimations().forEach((x) => x.cancel()); pscrim.getAnimations().forEach((x) => x.cancel()); pinfo.getAnimations().forEach((x) => x.cancel());
      if (playerFrom) playerFrom.focus({ preventScroll: true }); // 원래 항목 버튼으로 포커스 복귀(마퀴 항목은 카드를 여는 포커스 핸들러가 없음)
    };
  }
  pclose.addEventListener('click', closePlayer);
  pscrim.addEventListener('click', closePlayer);
  player.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePlayer(); return; }
    if (e.key !== 'Tab') return;
    const f = [pclose, !pv.hidden && pv, !pfull.hidden && pfull].filter(Boolean); // 포커스 트랩
    const i = f.indexOf(document.activeElement), n = f.length;
    if (i < 0) { e.preventDefault(); f[0].focus(); return; }
    if (e.shiftKey && i === 0) { e.preventDefault(); f[n - 1].focus(); } else if (!e.shiftKey && i === n - 1) { e.preventDefault(); f[0].focus(); }
  });


  // ---------------------------------------------------------------- 카운터 / 헤드라인 (서울 시계는 패널 안 — site-nav.js)
  if (CONFIG.headline.enabled) { const h = $('#headline'); h.textContent = CONFIG.headline.text; h.hidden = false; }
  const hideHint = () => document.body.classList.add('moved');

  // ---------------------------------------------------------------- 영상 카드 (하나를 재사용)
  const mkRoot = $('#markers');
  const coarse = matchMedia('(pointer: coarse)');
  const setHit = () => mkRoot.style.setProperty('--hit', (coarse.matches ? CONFIG.hit.touch : CONFIG.hit.mouse) * 2 + 'px');
  setHit(); coarse.addEventListener?.('change', setHit);

  const video = el('video', 'vv'); video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'none'; video.hidden = true;
  video.setAttribute('muted', ''); video.setAttribute('playsinline', ''); video.setAttribute('aria-label', 'Media preview');
  video.addEventListener('playing', () => onVideo(true));
  video.addEventListener('pause', () => onVideo(false));

  const card = el('div', 'card'); card.id = 'card'; card.setAttribute('role', 'dialog');
  const vid = el('div', 'vid'), ph = el('div', 'ph'); ph.append(el('i', 'g'), el('i', 'g g2'));
  const vtag = el('span', 'vtag');
  const cap = el('div', 'vcap'), phname = el('b', 'phname'), artistEl = el('span', 'artist'), phnote = el('span', 'phnote', '영상 연결 대기'); phnote.lang = 'ko';
  cap.append(phname, artistEl, phnote);
  const full = el('a', 'full', '전체 영상 보기 ↗'); full.lang = 'ko'; full.target = '_blank'; full.rel = 'noopener noreferrer'; full.hidden = true;
  const xBtn = el('button', 'x', '×'); xBtn.type = 'button'; xBtn.setAttribute('aria-label', 'Close');
  vid.append(ph, vtag, xBtn, cap, full);
  const tabs = el('div', 'tabs'); tabs.setAttribute('role', 'tablist');
  card.append(vid, tabs); mkRoot.append(card);

  let entries = [], sel = 0, tabEls = [];
  function show(j) {
    const e = entries[j]; sel = j;
    tabEls.forEach((t, k) => t.setAttribute('aria-selected', k === j ? 'true' : 'false'));
    vtag.textContent = e.tag; card.setAttribute('aria-label', e.tag + ' — ' + e.venue);
    phname.textContent = e.venue; phname.lang = e.ko ? 'ko' : 'en';
    artistEl.textContent = e.artist; artistEl.hidden = !e.artist;
    full.hidden = !e.fullUrl; if (e.fullUrl) full.href = e.fullUrl;
    phnote.textContent = e.note || '영상 연결 대기'; phnote.hidden = !!e.video;
    if (e.video) { video.poster = e.poster || ''; video.src = e.video; vid.prepend(video); video.hidden = false; ph.hidden = true; video.play().catch(() => {}); }
    else { stopVideo(); ph.hidden = false; }
  }
  function stopVideo() {
    video.pause();
    if (video.getAttribute('src')) { video.removeAttribute('src'); video.load(); }
    video.hidden = true; onVideo(false);
  }
  function setEntries(list) {
    entries = list; tabs.textContent = ''; tabEls = [];
    tabs.hidden = list.length < 2; tabs.style.setProperty('--cols', Math.min(3, list.length)); tabs.dataset.n = list.length;
    list.forEach((e, j) => {
      const t = el('button', 'tab'); t.type = 'button';
      t.append(el('span', 't1', e.tab)); if (list.length >= 3 && e.member) t.append(el('span', 't2', e.member)); // 3개: 두 줄(짧은 이름 / 멤버) t.setAttribute('role', 'tab'); t.setAttribute('aria-label', e.venue);
      t.addEventListener('click', () => show(j)); tabs.append(t); tabEls.push(t);
    });
  }
  const siteEntry = (c, s) => ({ tag: `${c.country} · ${c.city}`, venue: s.venue, tab: s.tab, artist: s.artist.group ? `${s.artist.group} · ${s.artist.member}` : '', member: s.artist.member, video: s.video, poster: s.poster, fullUrl: s.fullUrl, siteId: s.id, ko: false, note: '' });
  const seoulEntry = { tag: `${ORIGIN.country} · ${ORIGIN.city}`, venue: DOMESTIC.venue, tab: 'More', artist: '', video: '', poster: '', fullUrl: '', siteId: '', ko: true, note: DOMESTIC.note };

  // ---------------------------------------------------------------- 마커(서울 + 도시) : 히트버튼, 배지, 도시코드, 병합
  const ms = [];  // ms[0] = 서울, ms[1+k] = CITIES[k]
  const merged = new Uint8Array(NC * NC); // 이전 프레임의 병합 쌍(해제 히스테리시스용)
  const parent = new Int16Array(NC), lead = new Int16Array(NC), gsize = new Uint8Array(NC), gsites = new Uint8Array(NC);
  const labX0 = new Float32Array(NC + 1), labX1 = new Float32Array(NC + 1), labY0 = new Float32Array(NC + 1), labY1 = new Float32Array(NC + 1);
  let lastW = 0, lastFree = 0, sx0 = 0, sy0 = 0;
  let openIdx = -1, openBy = '', hoverT = 0, closeT = 0, lastMotion = 0, dragging = false, cw = 0, ch = 0;

  function makeMarker(idx, name, count, isSeoul) {
    const wrap = el('div', 'mk off' + (isSeoul ? ' seoul' : ''));
    const btn = el('button', 'hit'); btn.type = 'button';
    btn.setAttribute('aria-label', isSeoul ? `${ORIGIN.city} — domestic placements. Open details` : `${name} — ${count} media screens. Open preview`);
    btn.setAttribute('aria-expanded', 'false'); btn.setAttribute('aria-controls', 'card');
    btn.append(el('span', 'tip', isSeoul ? `${ORIGIN.city} · KOREA` : `${name} · ${count} SCREENS`));
    const badge = el('span', 'badge'); badge.setAttribute('aria-hidden', 'true'); badge.hidden = true;
    const code = el('span', 'code', isSeoul ? '' : CITIES[idx - 1].code); code.setAttribute('aria-hidden', 'true'); code.hidden = true;
    wrap.append(btn, badge, code);
    if (isSeoul) { const sl = el('div', 'slabel'); sl.setAttribute('aria-hidden', 'true'); sl.append(el('b', '', ORIGIN.city), el('span', '', `${ORIGIN.lat}°N ${ORIGIN.lng}°E`)); wrap.append(sl); }
    mkRoot.append(wrap);
    const m = { wrap, btn, badge, code, x: -1e4, y: -1e4, on: false, label: false, badgeTxt: '', hs: 0, far: false };
    btn.addEventListener('pointerenter', (e) => { if (e.pointerType === 'touch') return; clearTimeout(closeT); armHover(idx); });
    btn.addEventListener('pointerleave', () => { clearTimeout(hoverT); if (openIdx === idx && openBy === 'hover') armClose(); });
    btn.addEventListener('click', () => { if (openIdx === idx && openBy !== 'hover') close(); else openAt(idx, '', 'click'); });
    btn.addEventListener('focus', () => { if (!noFocusOpen && btn.matches(':focus-visible')) openAt(idx, '', 'focus'); });
    wrap.addEventListener('focusout', (e) => { if (openIdx === idx && openBy === 'focus' && !wrap.contains(e.relatedTarget) && !card.contains(e.relatedTarget)) close(); });
    return m;
  }
  ms.push(makeMarker(0, ORIGIN.city, 0, true));
  CITIES.forEach((c, k) => ms.push(makeMarker(k + 1, c.city, c.sites.length, false)));

  card.addEventListener('pointerenter', () => clearTimeout(closeT));
  card.addEventListener('pointerleave', () => { if (openIdx >= 0 && openBy === 'hover') armClose(); });
  xBtn.addEventListener('click', () => { const b = ms[openIdx] && ms[openIdx].btn; close(); if (b) refocus(b); });

  function armHover(i) {
    if (playerOpen) return;
    clearTimeout(hoverT);
    if (dragging) return;
    hoverT = setTimeout(function tryOpen() {
      if (dragging || playerOpen) return;
      const wait = CONFIG.hit.scrollQuietMs - (performance.now() - lastMotion); // 회전 직후엔 마커가 포인터 밑을 지나가므로 잠잠해질 때까지 대기
      if (wait > 0) { hoverT = setTimeout(tryOpen, wait); return; }
      if (ms[i].btn.matches(':hover') && ms[i].on) openAt(i, '', 'hover');
    }, CONFIG.hit.hoverDelay);
  }
  function armClose() { clearTimeout(closeT); closeT = setTimeout(() => { if (openBy === 'hover') close(); }, CONFIG.hit.closeDelay); }

  /** 마커 i 의 카드 열기. 병합 그룹이면 구성원 전체 매체가 탭. siteId 가 있으면 그 탭 선택. */
  function openAt(i, siteId, by) {
    clearTimeout(closeT);
    if (openIdx === i && !siteId) { if (by === 'click') openBy = 'click'; return; }
    if (openIdx >= 0 && openIdx !== i) close();
    let list;
    if (i === 0) list = [...DOMESTIC_SITES.map((s) => siteEntry(ORIGIN, s)), seoulEntry]; // 국내: 영등포 타임스퀘어 + 플레이스홀더(국내 다수 집행)
    else {
      const root = find(i - 1); list = [];
      for (let k = 0; k < NC; k++) if (find(k) === root) CITIES[k].sites.forEach((s) => list.push(siteEntry(CITIES[k], s)));
    }
    openIdx = i; openBy = by;
    if (by === 'click' || by === 'focus') onCitySelect(i === 0 ? ORIGIN.country : CITIES[i - 1].country);
    setEntries(list);
    const j = siteId ? Math.max(0, list.findIndex((e) => e.siteId === siteId)) : 0;
    show(j);
    cw = card.offsetWidth; ch = card.offsetHeight;
    card.classList.add('open'); ms[i].wrap.classList.add('open'); ms[i].btn.setAttribute('aria-expanded', 'true');
    place(ms[i].x, ms[i].y);
    if (sheetMQ.matches && by !== 'hover') { const c = i === 0 ? ORIGIN : CITIES[i - 1]; onSheetOpen(c.lat, c.lng, ch); } // 모바일 시트가 마커를 가리지 않게 도시를 시트 위 영역으로 회전
  }
  function close() {
    clearTimeout(hoverT); clearTimeout(closeT);
    if (openIdx < 0) return;
    card.classList.remove('open'); ms[openIdx].wrap.classList.remove('open'); ms[openIdx].btn.setAttribute('aria-expanded', 'false'); openIdx = -1; openBy = '';
    stopVideo();
  }
  // 포커스 복귀(접근성)는 하되, 그 focus 가 :focus-visible 로 카드를 다시 열지 않게 억제한다
  let noFocusOpen = false;
  const refocus = (b) => { noFocusOpen = true; b.focus({ preventScroll: true }); noFocusOpen = false; };
  // Esc 우선순위 = 화면 위에 있는 순서: 마퀴 플레이어(z20) > 메뉴 시트(z11) > 영상 카드(z5). 한 번에 하나만 닫는다.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (playerOpen) { closePlayer(); return; }
    if (siteNav.isOpen()) { siteNav.closeByKey(); return; }
    if (openIdx >= 0) { const b = ms[openIdx].btn; close(); refocus(b); }
  });
  document.addEventListener('pointerdown', (e) => { if (openIdx >= 0 && !e.target.closest('.mk, .card')) close(); });

  function find(k) { while (parent[k] !== k) { parent[k] = parent[parent[k]]; k = parent[k]; } return k; }

  // ---- 서울 라벨 배치: 후보 6개 중 보이는 마커 원/배지/도시코드 박스와 겹침 면적이 가장 작은 곳.
  // 마커 위치·배지·코드가 바뀔 때만 계산(slDirty), 현재 후보가 겹침 0이면 유지(히스테리시스). 모두 겹치면 좌표 줄을 숨기고 SEOUL 만.
  const slEl = ms[0].wrap.querySelector('.slabel');
  let slDirty = true, slCur = -1, slCompact = false, slFullW = 200, slFullH = 54;
  const OCC = new Float32Array(NC * 12);
  const ORD_D = [0, 1, 2, 3, 4, 5], ORD_M = [2, 3, 1, 0, 5, 4]; // 0 좌,1 우,2 아래,3 위,4 좌하,5 우하
  let slCW = 104, slCH = 34, slMeasured = false, _rx = 0, _ry = 0;
  // 후보 상대 위치(박스 좌상단). 박스에는 padding(16/10px)이 포함 → 마커에서 글자까지 약 20~26px
  function slRel(c, w, h) {
    if (c === 0) { _rx = -4 - w; _ry = -h / 2; } else if (c === 1) { _rx = 4; _ry = -h / 2; }
    else if (c === 2) { _rx = -w / 2; _ry = 10; } else if (c === 3) { _rx = -w / 2; _ry = -10 - h; }
    else if (c === 4) { _rx = -4 - w; _ry = 12; } else { _rx = 4; _ry = 12; }
  }
  function slArea(c, w, h, sx, sy, W, freeH, nOcc) {
    slRel(c, w, h); const x0 = sx + _rx, y0 = sy + _ry;
    if (x0 < 4 || x0 + w > W - 4 || y0 < 56 || y0 + h > freeH - 4) return -1; // 화면 밖 후보 제외
    let a = 0;
    for (let q = 0; q < nOcc; q++) {
      const ox = Math.min(x0 + w, OCC[q * 4 + 2]) - Math.max(x0, OCC[q * 4]), oy = Math.min(y0 + h, OCC[q * 4 + 3]) - Math.max(y0, OCC[q * 4 + 1]);
      if (ox > 0 && oy > 0) a += ox * oy;
    }
    return a < 60 ? 0 : a; // 60px² 미만의 스침은 겹침 없음으로 간주
  }
  function measureSl() { // 레이아웃 읽기는 폰트/리사이즈 때만(회전 중 매 프레임 강제 리플로우 방지)
    const was = slEl.classList.contains('compact'); slEl.classList.remove('compact');
    const w = slEl.offsetWidth, h = slEl.offsetHeight, bw = slEl.firstChild.offsetWidth;
    if (w > 0) { slFullW = w; slFullH = h; slCW = bw + 32; slCH = Math.round(h * 0.63); }
    if (was) slEl.classList.add('compact');
    slMeasured = true;
  }
  function pickSeoulLabel(W, freeH, mob) {
    const m0 = ms[0]; if (!m0.on) return;
    if (!slMeasured) measureSl();
    let nOcc = 0;
    for (let i = 1; i <= NC; i++) {
      const m = ms[i]; if (!m.on) continue;
      OCC[nOcc * 4] = m.x - 15; OCC[nOcc * 4 + 1] = m.y - 15; OCC[nOcc * 4 + 2] = m.x + 15; OCC[nOcc * 4 + 3] = m.y + 15; nOcc++;       // 마커 원(링+히트)
      if (m.badgeTxt) { OCC[nOcc * 4] = m.x + 8; OCC[nOcc * 4 + 1] = m.y - 34; OCC[nOcc * 4 + 2] = m.x + 36; OCC[nOcc * 4 + 3] = m.y - 8; nOcc++; } // 배지
      if (m.label) { OCC[nOcc * 4] = m.x + 10; OCC[nOcc * 4 + 1] = m.y - 9; OCC[nOcc * 4 + 2] = m.x + 54; OCC[nOcc * 4 + 3] = m.y + 9; nOcc++; }   // 도시코드
    }
    const sx = m0.x, sy = m0.y, ord = mob ? ORD_M : ORD_D;
    if (!slCompact && slCur >= 0 && slArea(slCur, slFullW, slFullH, sx, sy, W, freeH, nOcc) === 0) return; // 히스테리시스
    let best = -1, bestA = 1e12, compact = false;
    for (let q = 0; q < 6; q++) { const c = ord[q], a = slArea(c, slFullW, slFullH, sx, sy, W, freeH, nOcc); if (a >= 0 && a < bestA) { bestA = a; best = c; if (a === 0) break; } }
    if (best < 0 || bestA > 0) { // 전부 겹침 → 좌표 줄 숨김(SEOUL 만)
      let b2 = -1, a2 = 1e12;
      if (slCompact && slCur >= 0 && slArea(slCur, slCW, slCH, sx, sy, W, freeH, nOcc) === 0) { b2 = slCur; a2 = 0; }
      else for (let q = 0; q < 6; q++) { const c = ord[q], a = slArea(c, slCW, slCH, sx, sy, W, freeH, nOcc); if (a >= 0 && a < a2) { a2 = a; b2 = c; if (a === 0) break; } }
      if (b2 >= 0 && (best < 0 || a2 < bestA)) { best = b2; compact = true; }
    }
    if (best < 0) return;
    if (best !== slCur || compact !== slCompact) {
      slCur = best; slCompact = compact;
      slRel(best, compact ? slCW : slFullW, compact ? slCH : slFullH);
      slEl.style.setProperty('--lx', _rx.toFixed(0) + 'px'); slEl.style.setProperty('--ly', _ry.toFixed(0) + 'px');
      slEl.dataset.al = best === 0 || best === 4 ? 'e' : best === 1 || best === 5 ? 's' : 'c';
      slEl.classList.toggle('compact', compact);
    }
  }

  /** mk = renderer.mk([0]=서울,[1+k]=도시). 화면 거리 병합 → flags[k] (0 단일, 1 병합 멤버=숨김, 2 병합 대표). 변화 있을 때만 DOM 갱신. */
  function updateMarkers(mk, W, freeH, introDone, flags) {
    lastW = W; lastFree = freeH;
    const mob = isMobile(), thr = mob ? CONFIG.marker.mergePx.mobile : CONFIG.marker.mergePx.desktop, vz = CONFIG.marker.visibleZ;
    // 가시성 + 병합(Union-Find, N≈9 라 O(N²) 무시 가능)
    for (let k = 0; k < NC; k++) { parent[k] = k; gsize[k] = 0; gsites[k] = 0; lead[k] = -1; }
    for (let a = 0; a < NC; a++) {
      const za = mk[(a + 1) * 3 + 2]; if (!(introDone && za > vz)) continue;
      for (let b = a + 1; b < NC; b++) {
        if (!(mk[(b + 1) * 3 + 2] > vz)) continue;
        const dx = mk[(a + 1) * 3] - mk[(b + 1) * 3], dy = mk[(a + 1) * 3 + 1] - mk[(b + 1) * 3 + 1];
        const t = merged[a * NC + b] ? thr * 1.15 : thr; // 이전 프레임에 병합됐던 쌍은 해제 임계를 1.15배로(깜빡임 방지)
        if (dx * dx + dy * dy < t * t) { const ra = find(a), rb = find(b); if (ra !== rb) parent[rb] = ra; }
      }
    }
    merged.fill(0); // 이번 프레임의 병합 쌍 기록
    for (let a = 0; a < NC; a++) { if (!(introDone && mk[(a + 1) * 3 + 2] > vz)) continue; for (let b = a + 1; b < NC; b++) if (mk[(b + 1) * 3 + 2] > vz && find(a) === find(b)) merged[a * NC + b] = 1; }
    for (let k = 0; k < NC; k++) {
      if (!(introDone && mk[(k + 1) * 3 + 2] > vz)) continue;
      const r = find(k); gsize[r]++; gsites[r] += CITIES[k].sites.length;
      if (lead[r] < 0 || mk[(k + 1) * 3 + 2] > mk[(lead[r] + 1) * 3 + 2]) lead[r] = k;
    }
    let nLab = 0;
    for (let i = 0; i <= NC; i++) {
      const m = ms[i], x = mk[i * 3], y = mk[i * 3 + 1], z = mk[i * 3 + 2];
      let on = introDone && z > vz && x > -40 && x < W + 40, flag = 0, label = false, badge = '';
      if (i > 0) {
        const k = i - 1;
        if (on) {
          const r = find(k);
          if (lead[r] !== k) { flag = 1; on = false; }       // 병합 멤버: 대표만 남김
          else {
            flag = gsize[r] > 1 ? 2 : 0;
            if (gsize[r] > 1 || CITIES[k].sites.length > 1) badge = String(gsites[r]);
            if (z > CONFIG.marker.labelZ) {                  // 앞면 중앙 쪽만 도시코드, 겹치면 우선순위(서울에서 가까운 순) 낮은 쪽 숨김
              const x0 = x + 12, y0 = y - 7, x1 = x0 + 36, y1 = y0 + 14; let hit = false;
              for (let q = 0; q < nLab; q++) if (x0 < labX1[q] && x1 > labX0[q] && y0 < labY1[q] && y1 > labY0[q]) { hit = true; break; }
              if (!hit) { labX0[nLab] = x0; labX1[nLab] = x1; labY0[nLab] = y0; labY1[nLab] = y1; nLab++; label = true; }
            }
          }
        }
        flags[k] = flag;
      }
      if (on !== m.on) {
        slDirty = true; m.on = on; m.wrap.classList.toggle('off', !on);
        m.btn.tabIndex = on ? 0 : -1; m.btn.setAttribute('aria-hidden', on ? 'false' : 'true');
        if (!on && openIdx === i) close();                   // 뒷면/병합으로 사라지면 카드 닫기
      }
      if (!on) continue;
      if (label !== m.label) { m.label = label; m.code.hidden = !label; slDirty = true; }
      if (badge !== m.badgeTxt) { m.badgeTxt = badge; m.badge.hidden = !badge; m.badge.textContent = badge; slDirty = true; }
      if (i === 0) { sx0 = x; sy0 = y; const far = z < 0.5; if (far !== m.far) { m.far = far; m.wrap.classList.toggle('far', far); } }
      if (Math.abs(x - m.x) >= 0.25 || Math.abs(y - m.y) >= 0.25) {
        slDirty = true; m.x = x; m.y = y; m.wrap.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
        m.wrap.classList.toggle('left', x > W - 300);
        if (openIdx === i) place(x, y);                      // 회전하면 카드가 마커를 따라감
      }
    }
    // 마커끼리 겹치면 히트 반경 = 이웃 중심 거리의 절반(최소 hitMin, 최대 기본 반경)
    const hmax = (coarse.matches ? CONFIG.hit.touch : CONFIG.hit.mouse);
    for (let i = 0; i <= NC; i++) {
      const m = ms[i]; if (!m.on) continue;
      let nd = 1e9;
      for (let j = 0; j <= NC; j++) { if (j === i || !ms[j].on) continue; const dx = m.x - ms[j].x, dy = m.y - ms[j].y, d = Math.sqrt(dx * dx + dy * dy); if (d < nd) nd = d; }
      const hs = Math.round(Math.max(CONFIG.marker.hitMin, Math.min(hmax, nd / 2)) * 2 / 4) * 4; // 4px 단위 양자화(미세 변화는 DOM 안 씀)
      if (hs !== m.hs) { m.hs = hs; m.wrap.style.setProperty('--hs', hs + 'px'); }
    }
    if (slDirty) { slDirty = false; pickSeoulLabel(W, freeH, mob); }
  }

  /** 카드 위치. 데스크톱: 마커 옆(오른쪽→왼쪽→아래→위)에서 헤더/릴/서울/마커를 피하는 첫 후보, 화면 안 클램프. 700px 이하는 CSS 바텀시트. */
  const sheetMQ = matchMedia('(max-width: 700px)');
  // 카드 배치: 할당 없이(배열/클로저 X) 후보 4개를 차례로 검사
  let _bx = 0, _by = 0;
  const ov = (ax, ay, w, h, x0, y0, x1, y1) => ax < x1 && ax + w > x0 && ay < y1 && ay + h > y0;
  function cardHits(ax, ay, x, y) { // 열린 마커 자신, 서울 비컨/라벨, 다른 마커 원/배지/도시코드와 겹치는가
    if (ov(ax, ay, cw, ch, x - 34, y - 40, x + 34, y + 34)) return true;
    if (openIdx !== 0 && ov(ax, ay, cw, ch, sx0 - 230, sy0 - 40, sx0 + 50, sy0 + 40)) return true;
    for (let i = 1; i <= NC; i++) {
      const m = ms[i]; if (!m.on || i === openIdx) continue;
      if (ov(ax, ay, cw, ch, m.x - 15, m.y - 15, m.x + 15, m.y + 15)) return true;
      if (m.label && ov(ax, ay, cw, ch, m.x + 10, m.y - 9, m.x + 54, m.y + 9)) return true;
      if (m.badgeTxt && ov(ax, ay, cw, ch, m.x + 8, m.y - 34, m.x + 36, m.y - 8)) return true;
    }
    return false;
  }
  // 상단 UI(네비 · 패널) 사각형 [l,t,r,b] — 카드가 그 밑으로 들어가지 않게 배치 후보에서 제외한다.
  // 레이아웃 읽기는 relayout(리사이즈·폰트 로드) 때만, 배치 계산은 이 캐시만 쓴다(회전 중 강제 리플로우 없음).
  const uiEls = [$('.topbar'), $('#site-panel')];
  const UIR = new Float32Array(uiEls.length * 4);
  let nUI = 0, uiBottom = 64;
  function measureUI() {
    nUI = 0; uiBottom = 0;
    for (const e of uiEls) {
      if (!e) continue;
      const r = e.getBoundingClientRect();
      if (r.width < 1 || getComputedStyle(e).visibility === 'hidden') continue; // 닫힌 모바일 시트
      UIR[nUI * 4] = r.left - 8; UIR[nUI * 4 + 1] = r.top - 8; UIR[nUI * 4 + 2] = r.right + 8; UIR[nUI * 4 + 3] = r.bottom + 8; nUI++;
      if (e !== uiEls[1]) uiBottom = Math.max(uiBottom, r.bottom); // 왼쪽 위 네비의 아래 끝
    }
    uiBottom += 8;
  }
  function hitsUI(ax, ay) {
    for (let q = 0; q < nUI; q++) if (ov(ax, ay, cw, ch, UIR[q * 4], UIR[q * 4 + 1], UIR[q * 4 + 2], UIR[q * 4 + 3])) return true;
    return false;
  }
  // 후보가 UI 사각형에 걸리면 버리기 전에 가장 짧은 거리(왼/오른/아래)로 밀어내 본다 → 결과는 _nx/_ny (할당 없음)
  let _nx = 0, _ny = 0;
  function nudgeUI(ax, ay, W, pad, bot) {
    _nx = ax; _ny = ay;
    for (let q = 0; q < nUI; q++) {
      const l = UIR[q * 4], t = UIR[q * 4 + 1], r = UIR[q * 4 + 2], b = UIR[q * 4 + 3];
      if (!ov(_nx, _ny, cw, ch, l, t, r, b)) continue;
      const toL = l - cw, toR = r, toB = b;
      let best = 1e9, bx = _nx, by = _ny;
      if (toL >= pad && _nx - toL < best) { best = _nx - toL; bx = toL; by = _ny; }
      if (toR + cw <= W - pad && toR - _nx < best) { best = toR - _nx; bx = toR; by = _ny; }
      if (toB + ch <= bot && toB - _ny < best) { best = toB - _ny; bx = _nx; by = toB; }
      if (best === 1e9) return false;
      _nx = bx; _ny = by;
    }
    return !hitsUI(_nx, _ny);
  }
  function place(x, y) {
    if (!card.classList.contains('open') || sheetMQ.matches) return;
    const W = lastW, gap = 30, pad = 12, top = pad, bot = lastFree - pad;
    let fx = -1, fy = 0, found = false;
    for (let c = 0; c < 4 && !found; c++) {
      let ax, ay, ok;
      if (c === 0) { ax = x + gap; ay = Math.max(top, Math.min(bot - ch, y - 24)); ok = ax + cw <= W - pad; }
      else if (c === 1) { ax = x - gap - cw; ay = Math.max(top, Math.min(bot - ch, y - 24)); ok = ax >= pad; }
      else if (c === 2) { ax = Math.max(pad, Math.min(W - cw - pad, x - cw / 2)); ay = y + gap + 14; ok = ay + ch <= bot + pad; }
      else { ax = Math.max(pad, Math.min(W - cw - pad, x - cw / 2)); ay = y - gap - 14 - ch; ok = ay >= top; }
      if (!ok) continue;
      if (hitsUI(ax, ay)) { if (!nudgeUI(ax, ay, W, pad, bot)) continue; ax = _nx; ay = _ny; } // 네비·카운터·패널 밑은 피한다
      if (fx < 0) { fx = ax; fy = ay; }                        // 겹쳐도 쓸 첫 유효 후보(폴백)
      if (!cardHits(ax, ay, x, y)) { _bx = ax; _by = ay; found = true; }
    }
    if (!found) {
      if (fx < 0) { // 모든 후보가 화면 밖/UI 밑: 오른쪽 클램프 + 한 번 더 밀어내기(마커가 패널 밑에 숨은 극단적인 경우만)
        fx = Math.max(pad, Math.min(W - cw - pad, x + gap)); fy = Math.max(uiBottom, Math.min(bot - ch, y - 24));
        if (hitsUI(fx, fy) && nudgeUI(fx, fy, W, pad, bot)) { fx = _nx; fy = _ny; }
      }
      _bx = fx; _by = fy;
    }
    card.style.setProperty('--ax', _bx.toFixed(1) + 'px'); card.style.setProperty('--ay', _by.toFixed(1) + 'px');
  }


  // ---------------------------------------------------------------- 접근성: 숨김 목록 (캔버스 정보 대체)
  const sr = $('#sr-list');
  const mkLi = (title, sub) => { const li = el('li'); li.append(el('strong', '', title), document.createTextNode(sub ? ' — ' + sub : '')); return li; };
  sr.append(mkLi(`${ORIGIN.city}, ${ORIGIN.countryName}`, `${ORIGIN.tag}. ${ORIGIN.lat}°N ${ORIGIN.lng}°E. Domestic placements, count to be confirmed`));
  CITIES.forEach((c) => sr.append(mkLi(`${c.city}, ${c.countryName}`, c.sites.map((s) => `${s.venue} (${s.artist.group} ${s.artist.member})`).join('; ') + ' (locations and artists are placeholders)')));

  /** 회전/드래그 중에는 호버 카드를 새로 열지 않는다(마커가 포인터 밑을 지나가므로). */
  const noteMotion = () => { lastMotion = performance.now(); };
  function setDragging(on) { dragging = on; if (on) { clearTimeout(hoverT); if (openBy === 'hover') close(); } noteMotion(); }
  /** 마퀴 포커스 도착: 도시(또는 서울)의 대표 마커 카드를 연다. */
  function openCity(cityIdx, siteId) {
    if (cityIdx < 0) { openAt(0, siteId, 'click'); return; }
    const l = lead[find(cityIdx)]; openAt((l >= 0 ? l : cityIdx) + 1, siteId, 'click');
  }

  return { updateMarkers, noteMotion, setDragging, closeCard: close, openCity, hideHint, relayout: () => { relayout(); measureUI(); slMeasured = false; slDirty = true; }, topSafe: () => uiBottom };
}
