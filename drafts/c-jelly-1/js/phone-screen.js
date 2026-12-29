// 폰 화면 목업: 첫 투표 화면에서만 반복 투표·득표수·순위 변경을 보여준다.

import { EASE } from './ease.js';
// 꾸밈 모듈(1위 '팡'·득표수 글자 롤링)은 못 받아도 화면 목업·투표 시연은 그대로 동작한다
const optional = (path) => import(path).catch(() => ({}));
const [{ mountWinnerBurst }, { rollText, microOn = () => false }] = await Promise.all([optional('./winner-burst.js'), optional('./micro.js')]);   // 득표수 롤링: ?micro=0·reduced-motion이면 텍스트만
const NO_BURST = { auto() {}, fire() {}, consumeAuto() {} };
const fmt = new Intl.NumberFormat('ko-KR');
const rankTimers = new WeakMap();
const COUNT_MS = 520;
const MORPH_MS = 680;   // 득표 카운트업(투표·1위 화면 공통, FLIP 620ms보다 조금 먼저 끝난다) · 1위 화면: 행 아바타 → 1위 사진 비행
const FLIP_MS = 620;
const VOTE_STEP = 250000;   // 데모 하트 1회 = 25만 표
// 하트 1회 → 새 득표수. 바로 위(prev)를 넘어 **정확히 한 칸** 오른다(투표·1위 화면 공통).
// prev + 25만이 그 위(above)와 같아지면 동표가 생기므로
// 그 위와 같아지거나 넘으면 prev와 above 사이 가운데로 — 다음 탭에서 above를 넘는다(1위면 그때 '팡')
// 전제: above − prev ≥ 2(사이에 정수 자리가 있다). 연타로 차이가 1까지 줄면 호출 측이 먼저 liftAbove로 위 행들을 올린다
const climbCount = (own, prev, above) => {
  const next = Math.max(own, prev) + VOTE_STEP;
  if (above == null || next < above) return next;
  return prev + Math.ceil((above - prev) / 2);
};
// 연타 한계: 가운데 끼우기를 반복하면 위쪽 표 차이가 반씩 줄어 1표까지 붙는다.
// 차이가 2 미만이면 prev보다 위의 행(above와 그 위 전부)이 같이 25만 표 오른다(다른 팬들도 투표 중인 것처럼) —
// 위쪽끼리 순서·간격은 그대로, prev와 above 사이에 다시 25만 자리가 생겨 이번 탭도 정확히 한 칸 · 동표 0
const liftAbove = (prev, above) => (above != null && above - prev < 2 ? VOTE_STEP : 0);

// 순위 FLIP: 위치는 레이아웃 좌표(offsetTop + 진행 중 FLIP의 translateY)로 잰다.
// getBoundingClientRect는 3D로 기운 폰의 투영 좌표라 rz·원근만큼 거리가 틀려 시작 프레임이 튄다.
// el의 root 기준 레이아웃 상자(offsetParent 사슬 합산, transform 무시). root는 position이 있는 .ps
function boxIn(el, root) {
  let x = 0, y = 0, n = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
  return n === root ? { x, y, w: el.offsetWidth, h: el.offsetHeight } : null;
}
const flipTop = (row) => {
  const tf = getComputedStyle(row).transform;
  return row.offsetTop + (tf && tf !== 'none' ? new DOMMatrixReadOnly(tf).m42 : 0);
};
// 오르는 행은 위(z 2)로 지나가고, 내려가는 행은 옅게 시작해 깊이 차이를 준다 → 스왑 중 이름·숫자가 같은 자리에서 포개져 보이지 않는다
function flip(rows, before) {
  for (const row of rows) {
    if (!before.has(row)) continue;
    const delta = before.get(row) - row.offsetTop;
    if (Math.abs(delta) < .5) continue;
    const up = delta > 0;
    const timing = { duration: FLIP_MS, easing: EASE.flow };
    row.animate([
      { transform: `translateY(${delta}px)`, zIndex: up ? 2 : 0 },
      { transform: 'translateY(0)', zIndex: up ? 2 : 0 },
    ], timing);
    // 옅음은 이동 거리의 70%(같은 곡선 기준)까지 유지 → 두 행이 엇갈리는 구간 내내 아래로 가는 행이 뒤로 물러나 보인다
    if (!up) row.animate([{ opacity: .3 }, { opacity: .3, offset: .7 }, { opacity: 1 }], timing);
  }
}

function highlightRank(node, direction) {
  if (!node) return;
  clearTimeout(rankTimers.get(node));
  node.classList.remove('is-rank-changing', 'is-rank-rising', 'is-rank-falling');
  void node.offsetWidth;
  node.classList.add('is-rank-changing', direction === 'up' ? 'is-rank-rising' : 'is-rank-falling');
  rankTimers.set(node, setTimeout(() => {
    node.classList.remove('is-rank-changing', 'is-rank-rising', 'is-rank-falling');
    rankTimers.delete(node);
  }, 900));
}

function burst(anchor, gold = false) {
  if (!anchor || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // 5갈래(72도 간격, 위에서 시작), 퍼짐 24~30px. 색은 브랜드 톤(1위는 살구 쪽으로)
  const RAYS = 5;
  const colors = gold ? ['#FF9B63', '#FFB37E', '#FF6F8E'] : ['#FF9B63', '#FF6F8E', '#B99BF2'];
  for (let i = 0; i < RAYS; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / RAYS, r = 24 + (i % 2) * 6;
    const star = document.createElement('span');
    star.className = 'ps-spark';
    star.setAttribute('aria-hidden', 'true');
    star.style.setProperty('--dx', `${(Math.cos(a) * r).toFixed(1)}px`);
    star.style.setProperty('--dy', `${(Math.sin(a) * r).toFixed(1)}px`);
    star.style.setProperty('--spark-color', colors[i % colors.length]);
    star.style.setProperty('--spark-delay', `${i * 18}ms`);
    anchor.append(star);
    star.addEventListener('animationend', () => star.remove(), { once: true });
  }
}

// 순위 뱃지는 '사람'이 아니라 '자리'에 붙는다: 1~4위 행에만 이름 앞 뱃지. 순위가 바뀔 때마다 data-rank 기준으로 다시 단다
const BADGE_MAX_RANK = 4;
function applyBadges(root) {
  root.querySelectorAll('[data-row]').forEach((row) => {
    const name = row.querySelector('.ps-row__name');
    if (!name) return;
    const rank = Number(row.querySelector('[data-rank]')?.dataset.rank) || Infinity;
    const badge = name.querySelector('.ps-row__badge');
    if (rank <= BADGE_MAX_RANK && !badge) {
      const i = document.createElement('i');
      i.className = 'ps-row__badge';
      i.setAttribute('aria-hidden', 'true');
      name.prepend(i);
    } else if (rank > BADGE_MAX_RANK && badge) badge.remove();
  });
}

// 모바일 흐름 폰은 아래 20%가 마스크로 녹아 잘린다(style.css --phone-crop·--fade).
// 페이드 가운데(불투명도 50%)보다 아래에 놓인 행의 ♥는 Tab 순서에서 뺀다 — 행 자체는 스크린리더에 그대로 읽힌다.
// 위치는 레이아웃 좌표(boxIn)로 재서 폰 기울기와 무관. 순위가 바뀌면 행 순서가 바뀌므로 목록 변화마다 다시 계산
const CROP_MQ = matchMedia('(max-width: 767px)');
const FADE_MID = (106 - 20 - 6) / 106;   // .phone-wrap(위 6% 확장) 높이 대비 페이드 가운데 = (페이드 시작 74% + 끝 86%) / 2 ÷ 1.06
function cropFocus(root) {
  const wrap = root.closest('.c-flow .phone-wrap');
  const list = root.querySelector('.ps__list');
  if (!wrap || !list) return;
  const update = () => {
    const h = wrap.offsetHeight;
    list.querySelectorAll('[data-row] [data-vote]').forEach((btn) => {
      const b = CROP_MQ.matches && h ? boxIn(btn, wrap) : null;
      if (b && (b.y + b.h / 2) / h > FADE_MID) btn.tabIndex = -1;
      else btn.removeAttribute('tabindex');
    });
  };
  update();
  new MutationObserver(update).observe(list, { childList: true });
  new ResizeObserver(update).observe(wrap);
  CROP_MQ.addEventListener('change', update);
}

function mountScreen(root) {
  const rows = Array.from(root.querySelectorAll('[data-row]'));
  const countOf = (el) => Number(el?.dataset.count) || 0;
  const rowCount = (row) => countOf(row.querySelector('[data-count]'));

  // 링 기준 = 화면 안 득표수 최댓값(투표 화면은 1위 행, 1위 화면은 .ps-best의 1위)
  function sync() {
    const max = Math.max(1, ...Array.from(root.querySelectorAll('[data-count]'), countOf));
    root.querySelectorAll('[data-row]').forEach((row) => row.style.setProperty('--p', (rowCount(row) / max).toFixed(4)));
  }

  /** 득표수 갱신(텍스트 + data-count) 후 링 재계산. 카운트업 연출은 호출 측에서 n을 보간해 부르면 된다 */
  function setCount(row, n, { resync = true, text = true } = {}) {
    const el = row.querySelector('[data-count]');
    if (!el) return;
    el.dataset.count = String(Math.round(n));
    if (text) el.textContent = fmt.format(Math.round(n));   // text:false = 글자는 rollText가 맡고 값·링만 갱신
    if (resync) sync();
  }

  sync();
  applyBadges(root);
  cropFocus(root);
  if (root.matches('.ps--vote')) mountVoteDemo(root, { rows, sync, setCount, rowCount });
  if (root.matches('.ps--win')) mountWinnerDemo(root, { sync, rowCount });
  return { root, rows, sync, setCount };
}

function mountVoteDemo(root, api) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const list = root.querySelector('.ps__list');
  const targets = new Map(api.rows.map((row) => [row, api.rowCount(row)]));
  const countFrames = new Map();
  const initial = new Map(targets);
  const labels = new Map(api.rows.map((row) => [row, row.querySelector('[data-vote]')?.getAttribute('aria-label')]));

  const rankRows = ({ move = true } = {}) => {
    const before = new Map(api.rows.map((row) => [row, flipTop(row)]));
    const sorted = [...api.rows].sort((a, b) => targets.get(b) - targets.get(a));
    api.rows.forEach((row) => row.classList.remove('is-rank-up'));
    sorted.forEach((row, index) => {
      const rank = row.querySelector('[data-rank]');
      rank.dataset.rank = String(index + 1);
      const rankText = [...rank.childNodes].find((node) => node.nodeType === Node.TEXT_NODE);
      if (rankText) rankText.textContent = String(index + 1);
      if (index === 0 && !rank.querySelector('.ps-row__crown')) {
        const crown = document.createElement('i');
        crown.className = 'ps-row__crown';
        crown.setAttribute('aria-hidden', 'true');
        rank.prepend(crown);
      }
      list.append(row);
      if (index === 0) row.classList.add('is-rank-up');
    });
    applyBadges(root);
    if (move && !reduced.matches) flip(sorted, before);
    api.sync();
    return sorted;
  };

  const countTo = (row, to) => {
    const activeFrame = countFrames.get(row);
    if (activeFrame) cancelAnimationFrame(activeFrame);
    const from = api.rowCount(row);
    if (reduced.matches) { api.setCount(row, to); return; }
    // 숫자 글자는 바뀐 자리만 한 번 "촤르르"(micro.js rollText), 득표 링(--p)은 기존처럼 프레임마다 보간
    const roll = microOn();
    if (roll) rollText(row.querySelector('[data-count]'), fmt.format(Math.round(to)), { duration: 240, stagger: 24, maxTotal: 420 });
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / COUNT_MS);
      const eased = 1 - (1 - t) ** 3;
      api.setCount(row, from + (to - from) * eased, { text: !roll });
      if (t < 1) countFrames.set(row, requestAnimationFrame(tick));
      else countFrames.delete(row);
    };
    countFrames.set(row, requestAnimationFrame(tick));
  };

  // 하트 1회 투표(실제 탭·자동 시연 공용). auto=true면 스크린리더 알림은 생략한다(시연을 소리 내 읽지 않게)
  const vote = (button, { auto = false } = {}) => {
    autoDemo.count();
    const row = button.closest('[data-row]');
    const before = [...list.querySelectorAll('[data-row]')];
    const oldRank = before.indexOf(row) + 1;
    const previous = before[oldRank - 2];
    const countOf = (r) => targets.get(r) ?? api.rowCount(r);
    const above = before[oldRank - 3];
    const lift = previous && above ? liftAbove(countOf(previous), countOf(above)) : 0;
    if (lift) before.slice(0, oldRank - 2).forEach((r) => { const to = countOf(r) + lift; targets.set(r, to); countTo(r, to); });
    const next = climbCount(countOf(row), previous ? countOf(previous) : 0, above ? countOf(above) : null);
    targets.set(row, next);
    button.classList.add('is-voted');
    burst(button);
    const name = row.querySelector('.ps-row__name').textContent.trim();
    button.setAttribute('aria-label', `${name}에게 데모 투표, ${next.toLocaleString('ko-KR')}표`);
    if (!reduced.matches) button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.58)' }, { transform: 'scale(1)' }], { duration: 540, easing: EASE.flow });
    countTo(row, next);
    const sorted = rankRows();
    const newRank = sorted.indexOf(row) + 1;
    if (newRank < oldRank && !reduced.matches) {
      highlightRank(row, 'up');
      before.slice(newRank - 1, oldRank - 1).forEach((shifted) => highlightRank(shifted, 'down'));
    }
    const message = newRank < oldRank
      ? `${name} · ${oldRank}위 → ${newRank}위 상승!`
      : `${name} · ${newRank}위 득표 반영`;
    const live = root.querySelector('[data-vote-status]');
    if (live && !auto) live.textContent = message;
  };

  // 처음 상태로(득표수가 끝없이 커지지 않게). 목록이 가려진 동안 부른다
  const restore = () => {
    countFrames.forEach(cancelAnimationFrame);
    countFrames.clear();
    api.rows.forEach((row) => {
      targets.set(row, initial.get(row));
      api.setCount(row, initial.get(row), { resync: false });
      row.classList.remove('is-rank-changing', 'is-rank-rising', 'is-rank-falling');
      const button = row.querySelector('[data-vote]');
      button?.classList.remove('is-voted');
      if (labels.get(row)) button.setAttribute('aria-label', labels.get(row));
    });
    rankRows({ move: false });
  };

  // 4위(하위권 중 화면 위쪽이라 잘 보이는 행) → 3위로 한 칸 오르는 스왑. 8표마다 처음으로
  const autoDemo = mountAutoDemo(root, vote, reduced, 3, { limit: 8, restore, fade: [list] });
  root.querySelectorAll('[data-vote]').forEach((button) => {
    button.addEventListener('click', () => {
      autoDemo.pause();   // 사용자 조작 → 5초 뒤 시연 재개
      vote(button);
    });
  });
}

// 화면 안에서만 시연한다. 사용자가 만지면 멈추고, 마지막 조작 5초 뒤에 다시 돈다.
// limit표가 쌓이면 fade 대상을 잠깐 흐렸다가 restore()로 처음 값부터 다시(숫자 튐이 안 보이게).
const RESUME_MS = 5000;
// first = 처음 보이자마자 한 번만 빠르게(탭 큐 ≤120ms · 첫 표 ≤350ms). io = 보임 판정(기본 .55)
function mountAutoDemo(root, vote, reduced, rowIndex, { limit, restore, fade, first = null, io = { threshold: .55 } }) {
  if (!('IntersectionObserver' in window)) return { pause() {}, count() {} };
  let seen=false, holdUntil=0, timer=0, cue=null, turn=0, votes=0, primed=!first;
  const steps=rowIndex===0 ? [0,1,0,2,1,0] : [3,2,1,4,3,2,1,5];
  // 타이머는 언제나 하나(timer): 새로 걸기 전에 clear
  function clear(){
    clearTimeout(timer);
    cue?.remove();
    cue=null;
  }
  const active=()=>seen && !document.hidden && !reduced.matches;
  function play(){
    if(!active())return;
    // 키보드 포커스가 화면 안에 있으면 대기(행 재배치로 포커스가 사라지지 않게)
    if(root.querySelector(':focus-visible')){timer=setTimeout(play,1000);return}
    if(votes>=limit){reset();timer=setTimeout(play,1600);return}
    const rows=root.querySelectorAll('.ps__list [data-row]');
    const row=rows[Math.min(rows.length-1,steps[turn%steps.length])];
    const button=row?.querySelector('[data-vote]:not(:disabled):not([inert])');
    if(!button){timer=setTimeout(play,1500);return}
    cue=document.createElement('span');
    cue.className='ps-tapcue';
    cue.setAttribute('aria-hidden','true');
    button.append(cue);
    const cueMs=primed ? 1100 : first.cue;
    primed=true;
    timer=setTimeout(()=>{
      clear();
      if(!active())return;
      if(root.contains(button)){
        vote(button,{auto:true});
        turn++;
      }
      timer=setTimeout(play,2200);
    },cueMs);
  }
  function reset(){
    votes=0;
    turn=0;
    const out=fade.map(el=>el.animate([{opacity:1},{opacity:0}],{duration:320,easing:'ease-in',fill:'forwards'}));
    out[0].finished.then(()=>{
      restore();
      out.forEach(a=>a.cancel());
      fade.forEach(el=>el.animate([{opacity:0},{opacity:1}],{duration:420,easing:'ease-out'}));
    },()=>{});
  }
  function sync(){
    clear();
    if(active())timer=setTimeout(play,Math.max(primed ? 700 : first.delay,holdUntil-performance.now()));
  }
  function pause(){
    holdUntil=performance.now()+RESUME_MS;
    sync();
  }
  new IntersectionObserver(entries=>{
    seen=entries.at(-1).isIntersecting&&entries.at(-1).intersectionRatio>=io.threshold;
    sync();
  },io).observe(root);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  root.addEventListener('pointerdown',pause);
  root.addEventListener('keydown',pause);
  return { pause, count(){ votes++; } };
}
// 결과 화면도 미리보기처럼 독립적으로 작동한다. 현재 1위와 순위 행을 재배치하지만,
// 다른 폰이나 별도 축하 화면으로 전환하지 않는다.
function mountWinnerDemo(root, api) {
  const hero = root.querySelector('.ps-best');
  const list = root.querySelector('.ps__list');
  const template = list?.querySelector('[data-row]');
  if (!hero || !list || !template) return;
  const heroName = hero.querySelector('.ps-best__name').textContent.replace(/^\s*1위\s*/, '').trim().split(/\s+/);
  const heroCount = hero.querySelector('[data-count]');
  const heroPhoto = hero.querySelector('.ps-best__photo');
  const winner = {
    name: heroName[0], group: heroName.slice(1).join(' '),
    count: Number(heroCount.dataset.count) || 0,
    tone: heroPhoto.style.getPropertyValue('--tone'), node: null,
  };
  const items = [winner, ...[...list.querySelectorAll('[data-row]')].map((node) => {
    const name = node.querySelector('.ps-row__name');
    const nameText = [...name.childNodes].find((child) => child.nodeType === Node.TEXT_NODE)?.textContent.trim() || '';
    return {
      name: nameText,
      group: name.querySelector('.ps-row__group')?.textContent.trim() || '',
      count: Number(node.querySelector('[data-count]')?.dataset.count) || 0,
      tone: node.querySelector('.ps-av__photo')?.style.getPropertyValue('--tone') || '#E96AB4',
      node,
    };
  })];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const crown = mountWinnerBurst?.(root) ?? NO_BURST;   // 1위 '팡'(js/winner-burst.js): 자동 1회 + 이후 사용자 탭
  const countFrames = new Map();
  const fmtCount = (el, value) => {
    if (!el) return;
    const rounded = Math.round(value);
    el.dataset.count = String(rounded);
    el.textContent = fmt.format(rounded);
  };
  const updateRow = (item, rankValue) => {
    if (!item.node) item.node = template.cloneNode(true);
    const row = item.node;
    const rank = row.querySelector('[data-rank]');
    rank.dataset.rank = String(rankValue);
    const rankText = [...rank.childNodes].find((child) => child.nodeType === Node.TEXT_NODE);
    if (rankText) rankText.textContent = String(rankValue);
    const name = row.querySelector('.ps-row__name');
    const badge = name.querySelector('.ps-row__badge');
    const group = name.querySelector('.ps-row__group');
    name.replaceChildren();
    if (badge) name.append(badge);
    name.append(document.createTextNode(item.name));
    if (item.group) {
      const groupNode = group || document.createElement('span');
      groupNode.className = 'ps-row__group';
      groupNode.textContent = item.group;
      name.append(' ', groupNode);
    }
    row.querySelector('.ps-av__photo').style.setProperty('--tone', item.tone);
    fmtCount(row.querySelector('[data-count]'), item.count);
    const button = row.querySelector('[data-vote]');
    button.disabled = false;
    button.setAttribute('aria-label', `${item.name}에게 데모 투표`);
    return row;
  };
  const render = () => {
    const current = items[0];
    heroPhoto.style.setProperty('--tone', current.tone);
    const accessibleRank = document.createElement('span');
    accessibleRank.className = 'sr-only';
    accessibleRank.textContent = '1위 ';
    hero.querySelector('.ps-best__name').replaceChildren(accessibleRank,
      document.createTextNode(`${current.name}${current.group ? ` ${current.group}` : ''}`));
    fmtCount(heroCount, current.count);
    list.replaceChildren(...items.slice(1).map((item, index) => updateRow(item, index + 2)));
    list.setAttribute('aria-label', '2위부터 순위');
    applyBadges(root);
    api.sync();
  };
  const setItemCount = (item, value) => {
    const el = items[0] === item ? heroCount : item.node?.querySelector('[data-count]');
    fmtCount(el, value);
    api.sync();
  };
  const animateCount = (item, from, to) => {
    const activeFrame = countFrames.get(item);
    if (activeFrame) cancelAnimationFrame(activeFrame);
    if (reduced.matches) { setItemCount(item, to); return; }
    const start = performance.now();
    const tick = (now) => {
      const p = Math.min(1, (now - start) / COUNT_MS);
      setItemCount(item, from + (to - from) * (1 - (1 - p) ** 3));
      if (p < 1) countFrames.set(item, requestAnimationFrame(tick));
      else countFrames.delete(item);
    };
    countFrames.set(item, requestAnimationFrame(tick));
  };

  // 하트 1회 투표(실제 탭·자동 시연 공용). auto=true면 스크린리더 알림은 생략한다(투표 폰 vote()와 같은 규칙)
  const vote = (button, { auto = false } = {}) => {
    const row = button.closest('[data-row]');
    const item = items.find((entry) => entry.node === row);
    const oldRank = items.indexOf(item) + 1;
    if (!item || oldRank < 2) return;
    autoDemo.count();
    const previous = items[oldRank - 2];
    const oldCount = Number(row.querySelector('[data-count]')?.dataset.count) || item.count;
    const lift = liftAbove(previous.count, items[oldRank - 3]?.count);
    const lifted = lift ? items.slice(0, oldRank - 2).map((other) => [other, other.count, (other.count += lift)]) : [];
    item.count = climbCount(item.count, previous.count, items[oldRank - 3]?.count);
    // 1위로 올라서면 행 아바타가 1위 사진 자리로 날아간다. 좌표는 .ps 안 레이아웃 좌표(offset) → 원이 폰과 같이 기울고 화면 밖은 잘린다
    const crowning = item.count > items[0].count;
    const avatarEl = crowning ? row.querySelector('.ps-av') : null;
    const avatarFrom = avatarEl ? boxIn(avatarEl, root) : null;
    const avatarTo = avatarFrom ? boxIn(heroPhoto, root) : null;
    const prevTone = items[0].tone;
    item.node.querySelector('[data-vote]')?.classList.add('is-voted');
    burst(item.node.querySelector('[data-vote]'));
    const before = new Map([...list.querySelectorAll('[data-row]')].map((node) => [node, flipTop(node)]));
    items.sort((a, b) => b.count - a.count);
    render();
    if (!reduced.matches) flip(list.querySelectorAll('[data-row]'), before);
    animateCount(item, oldCount, item.count);
    lifted.forEach(([other, from, to]) => animateCount(other, from, to));   // 같이 오른 위 행들도 카운트업(render가 이미 최종값을 썼으니 from부터 다시)
    const morphing = Boolean(avatarFrom && avatarTo && avatarFrom.w && avatarTo.w && !reduced.matches);
    if (morphing) {
      // 날아가는 동안 1위 사진은 이전 1위 색을 유지하고(숨기지 않음 → 뒤 대각 띠 SVG가 드러나지 않는다), 착지 순간 새 색으로 바뀐다
      heroPhoto.style.setProperty('--tone', prevTone);
      const avatar = document.createElement('span');
      avatar.className = 'ps-avatar-morph';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.style.cssText = `left:${avatarFrom.x}px;top:${avatarFrom.y}px;width:${avatarFrom.w}px;height:${avatarFrom.h}px;background:${item.tone}`;
      root.append(avatar);
      const motion = avatar.animate([
        { transform: 'translate(0,0) scale(1)' },
        { transform: `translate(${avatarTo.x - avatarFrom.x}px,${avatarTo.y - avatarFrom.y}px) scale(${avatarTo.w / avatarFrom.w})` },
      ], { duration: MORPH_MS, easing: EASE.flow, fill: 'both' });
      motion.finished.catch(() => {}).then(() => {
        if (items[0] === item) heroPhoto.style.setProperty('--tone', item.tone);
        avatar.remove();
      });
    }
    const newRank = items.indexOf(item) + 1;
    if (newRank === 1 && oldRank > 1) {
      // 1위 등극: 축하는 '팡'(winner-burst.js .is-pang) 하나로만 — 사진 팝·순위 펄스·문구 마스크가 한 박자.
      // 자동 시연은 처음 한 번만, 사용자가 직접 1위를 만들면 매번. 아바타가 날아가는 중이면 착지에 맞춰 터진다
      setTimeout(() => (auto ? crown.auto() : crown.fire()), morphing ? MORPH_MS - 80 : 0);
      if (!reduced.matches) highlightRank(items[1]?.node, 'down');
    } else {
      // 2·3위 교체: 1위는 그대로라 가볍게 — 링 플래시만(.is-celebrating), 행 하이라이트
      root.classList.remove('is-celebrating');
      void hero.offsetWidth;
      root.classList.add('is-celebrating');
      setTimeout(() => root.classList.remove('is-celebrating'), reduced.matches ? 0 : 1100);
      if (!reduced.matches && newRank < oldRank) {
        highlightRank(item.node, 'up');
        highlightRank(items[newRank]?.node, 'down');
      }
    }
    const status = root.querySelector('[data-vote-status]');
    if (status && !auto) status.textContent = `${item.name} · ${oldRank}위 → ${newRank}위${newRank < oldRank ? ' 상승' : ''}`;
    return newRank;
  };

  const initial = items.map((item) => [item, item.count]);
  const restore = () => {
    countFrames.forEach(cancelAnimationFrame);
    countFrames.clear();
    initial.forEach(([item, count], i) => { items[i] = item; item.count = count; });
    render();
    root.querySelectorAll('[data-row]').forEach((row) => {
      row.classList.remove('is-rank-changing', 'is-rank-rising', 'is-rank-falling');
      row.querySelector('[data-vote]')?.classList.remove('is-voted');
    });
  };

  // 자동 시연: 2·3위 행 하트로 순위 바꾸기를 반복(투표 폰과 같은 탭 큐·타이밍). '팡'은 crown.auto()가 처음 한 번만
  // 1440×900에선 폰 아래가 접힘선 밑이라 보임 판정은 .3 + 아래 8% 여유, 첫 탭은 바로(왕관은 첫 팡 뒤)
  const autoDemo = mountAutoDemo(root, vote, reduced, 0, { limit: 6, restore, fade: [list, heroPhoto, hero.querySelector('.ps-best__name'), heroCount],
    first: { delay: 120, cue: 230 }, io: { threshold: .3, rootMargin: '0px 0px -8% 0px' } });
  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-vote]');
    if (!button || !list.contains(button)) return;
    autoDemo.pause();
    if (vote(button) === 1) crown.consumeAuto();   // 직접 1위를 만들어 팡을 봤으면 자동 팡은 생략
  });
  heroPhoto.addEventListener('click', () => crown.consumeAuto());   // 사진으로 팡을 본 경우도 동일
}

/** @type {{root: Element, rows: Element[], sync: () => void, setCount: (row: Element, n: number, o?: {resync?: boolean}) => void}[]} */
export const screens = Array.from(document.querySelectorAll('[data-ps]'), mountScreen);
