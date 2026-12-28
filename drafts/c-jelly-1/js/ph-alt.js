/* Projects 히어로 오른쪽 아트 비교 — 비교 토글은 쿼리 없이도 항상 뜬다. ?ph=0|2|4는 처음 보여 줄 안만 고른다(확정 뒤 파일째 삭제).
   0 = 기본(LP·슬리브·티켓) + 비교 토글만
   2 = 목걸이 패스 : U(팬)가 목에 건 패스 3장 — AWARDS(최신 포스터) / THANKS TO(최신 감사 영상 + To. U) / COLLABORATION(커버 + with FANDOM)
   4 = 네컷 with U : 2×2 인화지 — AWARDS / To. U / with FANDOM / 마지막 칸 젤리 U('& U') + 뒤 1×4 감사 영상 스트립
   의미(공통): 팬의 선택(한 표·U)이 아티스트의 순간(트로피·감사 인사·앨범)이 된다.
   (번호 1·3은 비어 있다 — 비교 URL 유지를 위해 번호를 그대로 둔다)

   ── 업데이트 내구성 ──
   글자로는 낡는 값을 쓰지 않는다(시상식명·회차·연도·기간·이름·개수 없음). 문장형 카피도 히어로 아트에는 넣지 않는다.
   남기는 글자 = 축 라벨(AWARDS·THANKS TO·COLLABORATION) · 섹션 eyebrow · To. U · with FANDOM · TOGETHER WITH U · UPICK.
   이미지(포스터·썸네일·콜라보 커버)만 데이터에서 최신 항목을 자동으로 가져온다. 슬롯 수 고정(포스터 1 · 썸네일 1~4),
   데이터가 적으면 돌려 쓰고(i % n) 0개면 그라데이션 면 → 데이터 0·1·많음 어느 쪽에도 레이아웃이 같다.
   개발 확인용: &phn=0|1|many 로 데이터 개수를 흉내 낼 수 있다(이 비교 스크립트 안에서만).
   기본 .project-mix는 지우지 않고 숨긴다(page.js의 mountMix가 늦게 붙어도 안전). */

const params = new URLSearchParams(location.search);
const raw = params.get('ph');
const V = /^[024]$/.test(raw || '') ? +raw : 0; // 확정 전까지 쿼리 없이도 비교 토글 표시(기본 = 0)

if (V !== null) {
  Promise.all([
    import('./showcase/award-data.js'),
    import('./showcase/thanks-videos.js'),
    import('./showcase/data.js')
  ]).then(([{externalAwards}, {thanksVideos}, {collaborations}]) => {
    // 개발 확인용 데이터 개수 흉내(&phn=0|1|many). 실제 데이터 파일은 건드리지 않는다
    const n = params.get('phn');
    const fit = arr => n === '0' ? [] : n === '1' ? arr.slice(0, 1) : n === 'many' ? [...arr, ...arr, ...arr] : arr;
    mount(fit(externalAwards), fit(thanksVideos), fit(collaborations));
  });
}

function h(tag, cls, html) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
}
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const thumb = id => 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
// 바코드 = 장식(정보 아님). 막대 굵기만 고정 패턴
const BARS = '<i class="pha-bars" aria-hidden="true"></i>';
// 서명 획 = 장식(이름 대신 '사인한 자리'의 형태만). 120×40 좌표의 손글씨 곡선 6종
const SIGS = [
  'M4 28C14 6 22 6 20 24C18 38 30 12 40 14C48 16 42 30 52 26C62 22 66 10 76 18C84 24 92 20 116 16',
  'M6 22C16 10 26 34 34 20C40 10 48 8 50 22C52 34 62 28 70 18C76 10 84 12 86 24C88 32 100 26 114 22',
  'M4 30C10 12 18 8 26 16C32 22 24 32 34 30C46 28 50 8 58 10C66 12 60 32 72 30C86 28 96 14 116 20',
  'M8 24C20 4 30 40 42 18C50 4 58 30 66 22C74 14 80 30 90 22C98 16 106 24 114 18',
  'M4 18C12 34 24 34 30 18C36 4 44 30 54 28C64 26 70 6 80 12C90 18 86 30 98 28C106 26 110 20 116 20',
  'M6 26C18 26 22 6 32 10C42 14 30 32 44 30C56 28 60 14 70 16C80 18 76 30 88 28C100 26 108 14 116 12'
];
const sig = (i, cls = '') => `<svg class="pha-sig ${cls}" viewBox="0 0 120 40" aria-hidden="true" focusable="false"><path d="${SIGS[i % SIGS.length]}"/></svg>`;

function mount(awardsRaw, thanks, collabs) {
  const hero = document.querySelector('.sc-hero');
  const art = hero?.querySelector('.sc-art');
  if (!art) return;

  // 최신순. 이미지는 '최신 항목부터' 슬롯 수만큼, 모자라면 돌려 쓰고 없으면 빈 면
  const posters = [...awardsRaw].filter(a => a.poster).sort((a, b) => String(b.sortDate).localeCompare(String(a.sortDate))).map(a => a.poster);
  const thumbs = thanks.filter(t => t.id).map(t => thumb(t.id));
  // 패스용 큰 썸네일: 데이터의 poster(maxres 1280 · sd 640) → 고해상도 화면에서 흐리지 않게
  const still = (thanks.find(t => t.id) || {}).poster || thumbs[0] || '';
  const pick = (arr, i = 0) => arr.length ? arr[i % arr.length] : '';
  const colPoster = (collabs.find(c => c.poster) || {}).poster || '';

  // 이미지 칸: src 없거나 실패하면 .is-noimg(그라데이션 면) — 깨진 아이콘·빈 액자 없음
  const img = src => src ? `<img src="${esc(src)}" alt="" decoding="async" onerror="this.parentNode.classList.add('is-noimg');this.remove()">` : '';
  const ph = (src, cls) => `<span class="${cls}${src ? '' : ' is-noimg'}">${img(src)}</span>`;
  // 콜라보 커버: 데이터에 커버 이미지가 생기면 그 이미지, 없으면 이름 없는 앨범 커버 그래픽(레코드 홈 + 축 라벨)
  const cover = (cls = '') => colPoster
    ? `<span class="pha-cover pha-cover--img ${cls}" aria-hidden="true">${img(colPoster)}</span>`
    : `<span class="pha-cover ${cls}" aria-hidden="true"><i class="pha-cover__disc"></i><small lang="en">COLLABORATION</small></span>`;

  const L = {
    awards: '시상식 투표 — Awards',
    thanks: '아티스트 감사 인사 — To. U',
    collab: '아티스트 콜라보 — with FANDOM'
  };

  const builders = {
    /* ── 2. 목걸이 패스: U(팬)가 목에 건 세 장. 세 장 모두 같은 틀(머리 · 4:5 사진 · 꼬리표) → 높이·리듬이 같다 ── */
    2: () => {
      const lan = `<span class="p2-lan" aria-hidden="true"><span class="p2-strap"><i>UPICK</i><i>UPICK</i><i>UPICK</i><i>UPICK</i><i>UPICK</i></span><span class="p2-hook"><i></i></span></span>`;
      const u = '<span class="p2-u" aria-hidden="true"><img src="assets/img/jelly-u-still.webp" alt="" decoding="async"><b lang="en">UPICK</b></span>';
      const pass = (k, axis, href, label, head, sub, visual, tag, tail) => `
      <a class="pha-obj p2-pass p2-pass--${k}" data-axis="${axis}" href="${href}" aria-label="${esc(label)}">
        ${lan}
        <span class="p2-holder"><span class="p2-card">
          <span class="p2-head"><b lang="en">${head}</b><small>${sub}</small></span>
          <span class="p2-vis">${visual}${tag ? `<i class="p2-tag" lang="en">${tag}</i>` : ''}</span>
          <span class="p2-foot">${u}${tail}</span>
        </span></span>
      </a>`;
      return pass('a', 'awards', '#awards', L.awards, 'AWARDS', '시상식 투표', ph(pick(posters), 'p2-ph p2-ph--poster'), '', BARS)
        + pass('t', 'thanks', '#thanks', L.thanks, 'THANKS TO', '아티스트 감사 인사', ph(still, 'p2-ph p2-ph--video' + (/\/(sd|hq)default/.test(still) ? ' is-43' : '')), 'To. U', sig(0, 'p2-sig'))
        + pass('c', 'collab', '#collab', L.collab, '<span class="p2-full">COLLABORATION</span><span class="p2-short">COLLAB</span>', '아티스트 콜라보', `<span class="p2-ph">${cover('p2-cover')}</span>`, 'with FANDOM', BARS);
    },

    /* ── 4. 네컷 with U: 함께 찍는 사진 — 마지막 칸은 U ── */
    4: () => `
      <div class="p4-strip" aria-hidden="true">
        <span class="p4-strip__frames">${[1, 2, 3, 4].map(i => ph(pick(thumbs, i), 'p4-sf')).join('')}</span>
        <span class="p4-strip__logo" lang="en"><b>UPICK</b><small>THANKS TO</small></span>
      </div>
      <div class="p4-print">
        <span class="p4-print__grid">
          <a class="pha-obj p4-f" data-axis="awards" href="#awards" aria-label="${esc(L.awards)}">${ph(pick(posters), 'p4-ph')}<i lang="en">AWARDS</i></a>
          <a class="pha-obj p4-f" data-axis="thanks" href="#thanks" aria-label="${esc(L.thanks)}">${ph(pick(thumbs), 'p4-ph')}<i lang="en">To. U</i></a>
          <a class="pha-obj p4-f" data-axis="collab" href="#collab" aria-label="${esc(L.collab)}"><span class="p4-ph">${cover('p4-cover')}</span><i lang="en">with FANDOM</i></a>
          <span class="p4-f p4-f--u" aria-hidden="true"><span class="p4-ph">${img('assets/img/jelly-u-still.webp')}</span><i lang="en">&amp; U</i></span>
        </span>
        <span class="p4-print__logo" aria-hidden="true"><b lang="en">TOGETHER WITH U</b><small lang="en">UPICK</small></span>
      </div>`
  };

  if (V > 0) {
    const stage = h('div', 'pha pha--' + V);
    stage.innerHTML = builders[V]();
    art.classList.add('sc-art--ph');
    art.querySelector('.project-mix')?.setAttribute('hidden', '');
    art.prepend(stage);
    // 이미지가 다 떠야 등장 시작(빈 액자가 먼저 들어오지 않게). 최대 1.2s
    const imgs = [...stage.querySelectorAll('img')];
    Promise.race([
      Promise.all(imgs.map(i => i.decode().catch(() => {}))),
      new Promise(r => setTimeout(r, 1200))
    ]).then(() => stage.classList.add('is-in'));

    // 세로 정렬: 아트 상자 중심 = 왼쪽 텍스트 블록(라벨 위 ~ 칩 아래)의 중심. .sc-art는 .ab-wrap 기준 50%에 놓이는데
    // .ab-wrap이 텍스트보다 길어지는 폭(1024 등)이 있어 그 차이만큼 --ph-y로 옮긴다(데스크톱·태블릿만, 모바일은 흐름 그대로)
    const wrap = art.parentElement;
    const textEls = ['#sc-title', '.sc-mark', '.sc-copy', '.sc-links'].map(q => hero.querySelector(q)).filter(Boolean);
    const align = () => {
      if (innerWidth < 768) { art.style.removeProperty('--ph-y'); return; }
      const w = wrap.getBoundingClientRect();
      const shown = textEls.filter(e => e.getClientRects().length);   // 휴대폰 가로에선 칩(.sc-links)이 display:none — 0,0 상자가 끼면 아트가 맨 위로 튄다
      const t = Math.min(...shown.map(e => e.getBoundingClientRect().top));
      const b = Math.max(...shown.map(e => e.getBoundingClientRect().bottom));
      art.style.setProperty('--ph-y', Math.round((t + b) / 2 - (w.top + w.height / 2)) + 'px');
    };
    align();
    new ResizeObserver(align).observe(wrap);

    // 칩 ↔ 오브젝트 연결: 칩(또는 오브젝트)에 올리거나 포커스하면 같은 축의 오브젝트가 반응.
    // 상태는 stage[data-hl] 하나 → CSS가 반응을 그린다. 포인터 호버는 (hover:hover) 기기에서만
    const canHover = matchMedia('(hover: hover)');
    const axisOf = el => el.dataset.axis || ({'#awards': 'awards', '#thanks': 'thanks', '#collab': 'collab'})[el.getAttribute('href')];
    const set = v => { if (v) stage.dataset.hl = v; else delete stage.dataset.hl; };
    for (const el of [...hero.querySelectorAll('.sc-links a'), ...stage.querySelectorAll('a[data-axis]')]) {
      const ax = axisOf(el);
      el.addEventListener('pointerenter', e => { if (canHover.matches && e.pointerType !== 'touch') set(ax); });
      el.addEventListener('pointerleave', () => set(null));
      el.addEventListener('focus', () => set(ax));
      el.addEventListener('blur', () => set(null));
    }
  }

  // 비교 토글(기존 · 패스 · 네컷) — 값은 ?ph=0|2|4
  const opts = [[0, '기존'], [2, '패스'], [4, '네컷']];
  const bar = h('div', 'phc');
  bar.setAttribute('role', 'group');
  bar.setAttribute('aria-label', 'Projects 히어로 시안 비교');
  bar.append(h('span', 'phc__label', '히어로 시안'));
  for (const [i, n] of opts) {
    const b = h('button', 'phc__btn', n);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(i === V));
    b.onclick = () => { if (i !== V) location.replace(location.pathname + '?ph=' + i); };
    bar.append(b);
  }
  document.body.append(bar);
}
