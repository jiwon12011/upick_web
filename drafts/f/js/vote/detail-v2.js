// 투표 상세 v2 (기본) — 데스크톱 2단 모달 · 모바일 바텀시트. 이전 팝업은 vote.html?detail=v1.
// 구조: 데스크톱 = 2단 모달(왼쪽 배너·제목·CTA / 오른쪽 현황), 모바일(≤767) = 바텀시트.
// 같은 #vote/<id> 해시 주소를 쓰고, 이전·다음은 replaceState로 넘겨 '뒤로'가 곧 닫기가 되게 한다.

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const sheet = matchMedia('(max-width: 767px)');

function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

function iconButton(cls, label, glyph) {
  const b = node('button', 'vd2-icon ' + cls);
  b.type = 'button';
  b.setAttribute('aria-label', label);
  b.innerHTML = glyph;
  return b;
}
const chevron = d => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

/** 남은 기간 표기: 진행 중이면 D-n / 오늘 마감, 종료면 null */
function dday(poll) {
  if (poll.status !== 'open') return null;
  const left = Math.ceil((new Date(poll.end) - Date.now()) / 86400000);
  return left <= 1 ? (left <= 0 ? '오늘 마감' : 'D-1') : 'D-' + left;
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

      // 왼쪽(모바일 위): 배너 → 상태·기간 → 제목 → 설명
      const art = node('div', 'vd2-art');
      const banner = ctx.media('poll-banner', poll.banner, poll.color, poll.bannerText);
      const state = node('span', 'poll-state');
      state.dataset.status = poll.status;
      const left = dday(poll);
      state.textContent = ctx.statusLabel(poll) + (left ? ' · ' + left : '');
      art.append(banner);
      // ≥1024: 배너 칸이 남는 높이까지 늘고, 원본 비율 그대로(contain) 가운데 + 바탕은 같은 이미지를 크게 흐린 것(css/vote-detail-v2.css, F-R3 R3-4).
      // 절대 주소로: 사용자 속성 안 상대 url()은 var()를 쓰는 CSS 파일(css/) 기준으로 풀릴 수 있다
      if (poll.banner) art.style.setProperty('--vd2-art-img', `url(${JSON.stringify(new URL(poll.banner, location.href).href)})`);
      // 상태칩은 배너 밖(메타 줄 맨 앞) — 팝업 배너가 작아 칩이 그림 속 글자를 가리던 문제(REVIEW-DESIGN P2-8)
      const meta = node('p', 'vd2-meta');
      meta.append(state, node('span', null, '투표 기간'), node('b', null, ctx.period(poll)));
      const title = node('h2', 'vd2-title', poll.title);
      title.id = 'detail-title';
      title.tabIndex = -1;
      poster.replaceChildren(art, meta, title, node('p', 'vd2-desc', poll.description));

      // 오른쪽(모바일 아래): 현황 — 1~3위 카드 + 나머지 막대 목록
      const head = node('div', 'vd2-board-head');
      const h3 = node('h3', null, poll.status === 'open' ? '실시간 현황' : '최종 결과');
      h3.id = 'vd2-board-title';
      head.append(h3);
      if (poll.status === 'open') head.append(node('span', 'vd2-live', '앱 집계 기준'));
      const ranking = poll.ranking || [];
      const total = ranking.reduce((s, r) => s + r.votes, 0);
      const pct = v => total ? (v / total * 100).toFixed(1) + '%' : '';
      const top = node('ol', 'vd2-top');
      top.setAttribute('aria-label', '1위부터 3위');
      for (const { rank, artist, votes } of ranking.slice(0, 3)) {
        const li = node('li', 'vd2-top__item vd2-top__item--' + rank);
        const face = ctx.media('vd2-face', artist.image, artist.color, artist.name.slice(-1));
        li.append(face, node('span', 'vd2-rank', rank + '위'), node('strong', null, artist.name),
          node('span', 'vd2-votes', ctx.number.format(votes) + '표'), node('span', 'vd2-share', pct(votes)));
        top.append(li);
      }
      const rest = node('ol', 'vd2-rest');
      rest.start = 4;
      for (const { rank, artist, votes } of ranking.slice(3)) {
        const li = node('li');
        const bar = node('span', 'vote-bar');
        bar.style.setProperty('--share', (total ? votes / total * 100 : 0) + '%');
        li.append(node('span', 'vd2-rank', rank + '위'), ctx.media('vd2-face vd2-face--sm', artist.image, artist.color),
          node('b', null, artist.name), node('span', 'vd2-votes', ctx.number.format(votes) + '표'), bar);
        rest.append(li);
      }
      const note = node('p', 'vd2-note', ctx.note);
      board.replaceChildren(head, ranking.length ? top : node('p', 'vd2-empty', '아직 집계된 결과가 없습니다.'), ...(ranking.length > 3 ? [rest] : []), note);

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
      scroll.scrollTop = 0;
      board.scrollTop = 0;
      if (ctx.dir && !reduce.matches) {
        shell.dataset.swap = '';
        void shell.offsetWidth;
        shell.dataset.swap = ctx.dir;
      }
      if (ctx.first) title.focus({ preventScroll: true });
      else if (keep) {
        // 누른 화살표 버튼이 살아 있으면 그대로, 끝에서 disabled가 되면 반대 버튼, 그 밖엔 새 제목.
        const target = (was === prev || was === next)
          ? (!was.disabled ? was : (was === next ? prev : next))
          : title;
        (target.disabled ? title : target).focus({ preventScroll: true });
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
    dialog.classList.remove('is-closing');
    dialog.style.translate = '';
    dialog.close();
  };
  dialog.classList.add('is-closing');
  if (reduce.matches) return done();
  let fired = false;
  const once = () => { if (!fired) { fired = true; done(); } };
  dialog.addEventListener('animationend', e => e.target === dialog && once(), { once: true });
  setTimeout(once, 400);
}
