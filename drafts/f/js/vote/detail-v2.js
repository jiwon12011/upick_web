// 투표 상세 v2 (기본) — 데스크톱 2단 모달 · 모바일 바텀시트. 이전 팝업은 vote.html?detail=v1.
// 구조: 데스크톱 = 2단 모달(왼쪽 배너·제목·CTA / 오른쪽 현황), 모바일(≤767) = 바텀시트.
// 같은 #vote/<id> 해시 주소를 쓰고, 이전·다음은 replaceState로 넘겨 '뒤로'가 곧 닫기가 되게 한다.

import { node, mark, ring, stateMark } from './marks.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const sheet = matchMedia('(max-width: 767px)');


function iconButton(cls, label, glyph) {
  const b = node('button', 'vd2-icon ' + cls);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.innerHTML = glyph;
  return b;
}
const chevron = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** 남은 기간 표기: 진행 중이면 D-n / 오늘 마감, 종료면 '종료'. 남은 시간이 아니라 한국 날짜 차이로 센다 */
const koreaDay = time => Math.floor((+new Date(time) + 9 * 3600000) / 86400000);
function dday(poll) {
  if (poll.status !== 'open') return '종료';
  const left = koreaDay(poll.end) - koreaDay(Date.now());
  return left <= 0 ? '오늘 마감' : 'D-' + left;
}

export function setupDetailV2(dialog, { close, go }) {
  document.documentElement.classList.add('detail-v2');
  dialog.classList.add('vd2-on');
  const closeBtn = dialog.querySelector('.vote-close');
  closeBtn.removeAttribute('autofocus');
  closeBtn.innerHTML = chevron('M6 6l12 12M18 6 6 18');
  closeBtn.classList.add('vd2-icon');

  // 껍데기는 한 번만 만든다(이전·다음 때 포커스가 버튼에 그대로 남도록).
  const body = dialog.querySelector('#detail-body');
  const shell = node('div', 'vd2');
  const bar = node('div', 'vd2-bar');
  const grab = node('span', 'vd2-grab'); grab.setAttribute('aria-hidden', 'true');
  const count = node('span', 'vd2-count'); count.setAttribute('aria-hidden', 'true');
  const prev = iconButton('vd2-prev', '이전 투표', chevron('M15 5l-7 7 7 7'));
  const next = iconButton('vd2-next', '다음 투표', chevron('M9 5l7 7-7 7'));
  const nav = node('span', 'vd2-nav'); nav.append(prev, next);
  bar.append(grab, count, nav, closeBtn);
  const live = node('span', 'sr-only'); live.setAttribute('aria-live', 'polite');
  const scroll = node('div', 'vd2-scroll');
  const poster = node('section', 'vd2-poster');
  const board = node('section', 'vd2-board');
  board.setAttribute('aria-labelledby', 'vd2-board-title');
  scroll.append(poster, board);
  const actions = node('div', 'vd2-actions');
  shell.append(bar, scroll, actions, live);
  body.replaceChildren(shell);

  let order = [], index = -1;
  // 스크롤 초기화는 실제로 스크롤된 적이 있을 때만(RESP-PERF P2-1): scrollTop 쓰기는 그 자리에서 강제 레이아웃을 일으킨다.
  // scrollTop이 바뀌면(사용자·앵커링·초기화 모두) scroll 이벤트가 오므로 읽기 없이 표시만 해 둔다.
  let scrolled = false, focusRaf = 0;
  const markScrolled = () => { scrolled = true; };
  scroll.addEventListener('scroll', markScrolled, { passive: true });
  board.addEventListener('scroll', markScrolled, { passive: true });
  prev.onclick = () => index > 0 && go(order[index - 1], 'prev');
  next.onclick = () => index < order.length - 1 && go(order[index + 1], 'next');
  // keydown은 document에서 — 다시 그리는 중 포커스가 잠깐 BODY로 빠져도 ←/→가 계속 먹게(F-SUB-R1-QA #1).
  document.addEventListener('keydown', e => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    if (e.defaultPrevented || e.altKey || e.metaKey || e.ctrlKey || e.target.closest?.('input,textarea,[contenteditable]')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); prev.click(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); next.click(); }
  });

  // 모바일 바텀시트: 상단 바를 끌어내려 닫기. 스크롤 영역과 충돌하지 않게 바에서만 받는다.
  let drag = null;
  bar.addEventListener('pointerdown', e => {
    if (!sheet.matches || e.target.closest('button') || e.button > 0) return;
    drag = { y: e.clientY, t: performance.now(), dy: 0 };
    bar.setPointerCapture(e.pointerId);
    dialog.style.transition = 'none';
  });
  bar.addEventListener('pointermove', e => {
    if (!drag) return;
    drag.dy = Math.max(0, e.clientY - drag.y);
    dialog.style.translate = `0 ${drag.dy}px`;
  });
  const endDrag = () => {
    if (!drag) return;
    const { dy, t } = drag; drag = null;
    const speed = dy / Math.max(1, performance.now() - t);
    dialog.style.transition = '';
    if (dy > 110 || (dy > 40 && speed > .6)) close();
    else dialog.style.translate = '';
  };
  bar.addEventListener('pointerup', endDrag);
  bar.addEventListener('pointercancel', endDrag);

  return {
    /** 불러오는 동안: 처음 열 때만 스켈레톤, 이전·다음 중엔 기존 내용 유지 */
    loading(first) {
      shell.setAttribute('aria-busy', 'true');
      if (!first) return;
      count.textContent = '';
      nav.hidden = true;
      poster.replaceChildren(node('div', 'vd2-skel vd2-skel--banner'), node('div', 'vd2-skel'), node('div', 'vd2-skel vd2-skel--short'));
      const h = node('h2', 'sr-only', '투표 정보를 불러오는 중'); h.id = 'detail-title';
      poster.prepend(h);
      board.replaceChildren();
      actions.replaceChildren();
    },
    render(poll, ctx) {
      // 다시 그리기 전 포커스 위치 — 제목은 새로 만들고 끝 버튼은 disabled가 되니, 그린 뒤 되돌린다.
      const was = document.activeElement;
      const keep = !ctx.first && (was === document.body || was === prev || was === next || poster.contains(was));
      shell.removeAttribute('aria-busy');
      order = ctx.order; index = order.indexOf(poll.id);
      nav.hidden = index < 0 || order.length < 2;
      prev.disabled = index <= 0;
      next.disabled = index >= order.length - 1;
      count.textContent = index < 0 ? '' : `${index + 1} / ${order.length}`;
      dialog.dataset.pollId = poll.id;   // 닫을 때 포스터가 돌아갈 카드(이전·다음으로 바뀐 투표 기준) — relayClose

      // 왼쪽(모바일 위): 배너 → 상태·기간 → 제목 → 설명(서버가 줄 때만)
      const art = node('div', 'vd2-art');
      const banner = ctx.media('poll-banner', poll.banner, poll.color, poll.bannerText);
      art.append(banner);
      // ≥1024: 배너 칸이 남는 높이까지 늘고, 원본 비율 그대로(contain) 가운데 + 바탕은 같은 이미지를 크게 흐린 것(css/vote-detail-v2.css, F-R3 R3-4).
      // 절대 주소로: 사용자 속성 안 상대 url()은 var()를 쓰는 CSS 파일(css/) 기준으로 풀릴 수 있다
      if (poll.banner) art.style.setProperty('--vd2-art-img', `url(${JSON.stringify(new URL(poll.banner, location.href).href)})`);
      // 상태칩은 배너 밖(메타 줄 맨 앞) — 팝업 배너가 작아 칩이 그림 속 글자를 가리던 문제(REVIEW-DESIGN P2-8)
      const meta = node('p', 'vd2-meta');
      meta.append(stateMark(poll, dday(poll)), node('span', null, '투표 기간'), node('b', null, ctx.period(poll)));
      const title = node('h2', 'vd2-title', poll.title);
      title.id = 'detail-title';
      title.tabIndex = -1;
      poster.replaceChildren(art, meta, title, ...(poll.description ? [node('p', 'vd2-desc', poll.description)] : []));

      // 오른쪽(모바일 아래): 현황 — 앱 투표 화면과 같은 한 줄 목록(순위 · 링 사진 · 뱃지+이름+그룹 · 득표수)
      const head = node('div', 'vd2-board-head');
      const h3 = node('h3', null, poll.status === 'open' ? '투표 현황' : '최종 결과');
      h3.id = 'vd2-board-title';
      head.append(h3);
      if (ctx.asOf) head.append(node('span', 'vd2-asof', ctx.asOf));
      const ranking = poll.ranking || [];
      const best = Math.max(0, ...ranking.map(r => r.votes));
      const list = node('ol', 'vd2-list');
      for (const { rank, artist, votes } of ranking) {
        const li = node('li', 'vd2-row');
        if (rank <= 3) li.dataset.rank = rank;
        const place = node('span', 'vd2-rank');
        if (rank === 1) place.append(mark('crown'));
        const num = node('b', null, rank);
        num.append(node('span', 'sr-only', '위'));
        place.append(num);
        const who = node('span', 'vd2-who');
        if (artist.badge) who.append(mark('badge'), node('span', 'sr-only', '뱃지 보유 '));
        who.append(node('strong', null, artist.name));
        if (artist.group) who.append(node('span', 'vote-group', artist.group));
        const face = ctx.media('vote-face', artist.image, artist.color, artist.name.slice(-1));
        face.setAttribute('aria-hidden', 'true');
        li.append(place, ring(face, best ? votes / best : 0), who, node('span', 'vd2-votes', ctx.number.format(votes) + '표'));
        list.append(li);
      }
      const note = node('p', 'vd2-note', ctx.note);
      board.replaceChildren(head, ranking.length ? list : node('p', 'vd2-empty', '아직 집계된 결과가 없습니다.'), note);

      // CTA: 공유(보조) + 앱에서 투표하기(주) — 모바일은 하단 고정, 데스크톱은 왼쪽 단 하단
      const share = iconButton('vd2-share-btn', '이 투표 링크 공유',
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>');
      share.onclick = async () => {
        const url = location.href;
        try {
          if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: poll.title + ' | UPICK', url });
          else { await navigator.clipboard.writeText(url); toast(actions, '링크를 복사했어요'); }
        } catch { /* 공유 취소 */ }
      };
      const cta = ctx.appLink(poll);
      cta.classList.add('vd2-cta');
      actions.replaceChildren(share, cta);

      live.textContent = `${count.textContent ? count.textContent + ', ' : ''}${poll.title}`;
      if (scrolled) { scrolled = false; scroll.scrollTop = 0; board.scrollTop = 0; }
      if (ctx.dir && !reduce.matches) {
        shell.dataset.swap = '';
        void shell.offsetWidth;
        shell.dataset.swap = ctx.dir;
      }
      // 포커스 이동은 다음 프레임 시작(rAF)으로 미룬다: render 중간에 focus()를 부르면 그 자리에서 스타일·레이아웃을 한 번 더 강제했다.
      // rAF에서는 프레임 렌더링과 한 번에 계산된다. 그 사이 사용자가 포커스를 옮겼으면(Tab 등) 건드리지 않는다.
      // ←/→는 document keydown, Esc는 dialog 기본 동작이라 포커스가 한 프레임 늦어도 키보드 동작은 같다.
      let target = null;
      if (ctx.first) target = title;
      else if (keep) {
        // 누른 화살표 버튼이 살아 있으면 그대로, 끝에서 disabled가 되면 반대 버튼, 그 밖엔 새 제목.
        const t = (was === prev || was === next)
          ? (!was.disabled ? was : (was === next ? prev : next))
          : title;
        target = t.disabled ? title : t;
      }
      cancelAnimationFrame(focusRaf);
      if (target && target !== document.activeElement) {
        const from = document.activeElement;
        focusRaf = requestAnimationFrame(() => {
          focusRaf = 0;
          const now = document.activeElement;
          if (!dialog.open || !target.isConnected || (now !== from && now !== document.body)) return;
          target.focus({ preventScroll: true });
        });
      }
    }
  };
}

function toast(host, text) {
  host.querySelector('.vd2-toast')?.remove();
  const t = node('span', 'vd2-toast', text);
  t.setAttribute('role', 'status');
  host.append(t);
  setTimeout(() => t.remove(), 1800);
}

/** 닫기 모션 후 dialog.close(). 모션 끔이면 즉시 */
export function closeAnimated(dialog) {
  if (!dialog.open || dialog.classList.contains('is-closing')) return;
  // 닫히는 중에 다시 열리면(page.js가 is-closing을 떼면) 닫지 않는다.
  const done = () => {
    if (!dialog.classList.contains('is-closing')) return;
    dialog.classList.remove('is-closing', 'pv-relayed', 'pv-origin');
    dialog.style.translate = '';
    dialog.close();
  };
  dialog.classList.add('is-closing');
  if (reduce.matches) return done();
  if (relayClose(dialog, done)) return;   // Poster Relay: 포스터가 카드 자리로 돌아가며 닫힘(지원 브라우저)
  let fired = false;
  const once = () => { if (!fired) { fired = true; done(); } };
  dialog.addEventListener('animationend', e => e.target === dialog && once(), { once: true });
  setTimeout(once, 400);
}

/* ── Poster Relay (M2, css/poster-relay.css) ──
   열기: 누른 카드 배너 → 상세 배너로 커지며 이어짐 / 닫기(× · Esc · 뒤로 · 끌어내리기): 같은 카드 자리로 돌아감.
   같은 문서 View Transition. 포스터 하나에만 이름(.pv-poster → poll-poster), 그동안 다른 이름(내비·제목)은 html.pv-on이 끈다.
   미지원 브라우저는 카드 중심을 transform-origin으로 삼아 그 자리에서 커지는 팝업(.pv-origin). reduced-motion은 둘 다 없음 */
const POSTER = 'pv-poster';
const html = document.documentElement;
const wide = matchMedia('(min-width: 1024px)');
let relaying = null;
const wait = ms => new Promise(r => setTimeout(r, ms));
const canRelay = () => typeof document.startViewTransition === 'function' && !reduce.matches
  && document.visibilityState === 'visible' && !html.classList.contains('intro-on');
function onScreen(el) {
  const r = el?.getBoundingClientRect();
  return !!r && r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
}
function clearPosters() { document.querySelectorAll('.' + POSTER).forEach(el => el.classList.remove(POSTER)); }
/** 상세 쪽 포스터: ≥1024는 흐린 바탕 위에 '놓인' 이미지 자체, 그 밖(또는 이미지 없음·로드 실패)은 배너 상자. 불러오는 중이면 스켈레톤 */
function detailPoster(dialog) {
  const box = dialog.querySelector('.vd2-art .poll-banner') || dialog.querySelector('.vd2-skel--banner');
  const img = box?.querySelector(':scope > img');
  return wide.matches && img ? img : box;
}
function cardPoster(id) {
  if (!id) return null;
  const href = '#vote/' + encodeURIComponent(id);
  for (const a of document.querySelectorAll('#poll-list a.poll-card')) if (a.getAttribute('href') === href) return a.querySelector('.poll-banner');
  return null;
}
function start(cls, from, update) {
  relaying?.skipTransition();
  clearPosters();
  html.classList.remove('pv-open', 'pv-close');
  html.classList.add('pv-on', cls);
  from.classList.add(POSTER);
  const vt = document.startViewTransition(async () => { from.classList.remove(POSTER); await update(); });
  relaying = vt;
  vt.ready.catch(() => {});
  vt.updateCallbackDone.catch(() => {});
  vt.finished.catch(() => {}).then(() => {
    if (relaying !== vt) return;   // 다음 전환이 이미 시작됨 — 그쪽이 정리한다
    relaying = null;
    html.classList.remove('pv-on', 'pv-open', 'pv-close');
    clearPosters();
  });
  return vt;
}

/** 카드 클릭으로 열기. update = 팝업을 열고 내용을 그린 뒤 끝나는 Promise(page.js route) */
export function relayOpen(dialog, card, update) {
  const from = card?.querySelector('.poll-banner');
  if (!from || !canRelay() || !onScreen(from)) {
    const done = update();
    // 폴백(S11): 카드 중심에서 커지게. update가 동기 구간에서 showModal까지 했으므로 지금 팝업 자리를 잴 수 있다
    if (from && !reduce.matches && dialog.open && dialog.classList.contains('vd2-on')) {
      const c = from.getBoundingClientRect(), b = dialog.getBoundingClientRect();
      dialog.style.transformOrigin = `${c.left + c.width / 2 - b.left}px ${c.top + c.height / 2 - b.top}px`;
      dialog.classList.add('pv-origin');
    }
    return done;
  }
  dialog.style.transformOrigin = '';
  dialog.classList.remove('pv-origin');
  const vt = start('pv-open', from, async () => {
    dialog.classList.add('pv-relayed');
    from.classList.add('pv-src');   // 배경막 아래 남은 원래 카드 배너를 잠깐 비운다 — 날아가는 포스터와 두 장으로 겹쳐 보이지 않게
    // 데이터가 늦으면(실서버) 화면을 오래 붙잡지 않는다: 350ms 뒤엔 스켈레톤 배너로 착지하고 내용은 그 뒤 채워진다
    await Promise.race([update(), wait(350)]);
    const to = detailPoster(dialog);
    if (!to) return;
    to.classList.add(POSTER);
    const img = to.tagName === 'IMG' ? to : to.querySelector('img');
    if (img?.decode) await Promise.race([img.decode().catch(() => {}), wait(200)]);   // 빈 상자로 착지하지 않게(같은 주소라 보통 즉시)
  });
  vt.finished.catch(() => {}).then(() => {   // 착지 뒤 카드 배너는 배경막 아래에서 조용히 돌아온다
    if (!from.classList.contains('pv-src')) return;
    from.classList.remove('pv-src');
    from.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
  });
  return vt.updateCallbackDone.catch(() => {});
}

/** 닫기: 포스터가 지금 보고 있는 투표의 카드 자리로. 전환을 시작했으면 true(done은 전환 안에서 부름) */
function relayClose(dialog, done) {
  const from = detailPoster(dialog);
  if (!from || !canRelay() || !onScreen(from)) return false;
  const to = cardPoster(dialog.dataset.pollId);
  document.querySelectorAll('.pv-src').forEach(el => el.classList.remove('pv-src'));
  start('pv-close', from, () => {
    done();   // 그사이 다시 열렸으면(is-closing 해제) done이 아무것도 하지 않는다
    if (!dialog.open && to && onScreen(to)) to.classList.add(POSTER);   // 돌아갈 카드가 화면 밖이면 포스터는 제자리에서 사라진다
  });
  return true;
}
