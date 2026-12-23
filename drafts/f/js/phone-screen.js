// 폰 화면 목업: 첫 투표 화면에서만 반복 투표·득표수·순위 변경을 보여준다.

import { EASE } from './ease.js';
import { mountWinnerBurst } from './winner-burst.js';
import { rollText, microOn } from './micro.js';   // 득표수 글자 롤링(바뀐 자리만). ?micro=0·reduced-motion이면 텍스트만
const fmt = new Intl.NumberFormat('ko-KR');
const rankTimers = new WeakMap();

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
  // 5갈래(72도 간격, 위에서 시작), 퍼짐 24~30px(예전 평균 약 40px의 약 70%). 색은 브랜드 톤(1위는 살구 쪽으로)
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
  if (root.matches('.ps--vote')) mountVoteDemo(root, { rows, sync, setCount, rowCount });
  if (root.matches('.ps--win')) mountWinnerDemo(root, { sync, rowCount });
  return { root, rows, sync, setCount };
}

function mountVoteDemo(root, api) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const list = root.querySelector('.ps__list');
  const targets = new Map(api.rows.map((row) => [row, api.rowCount(row)]));
  const countFrames = new Map();

  const rankRows = () => {
    const before = new Map(api.rows.map((row) => [row, row.getBoundingClientRect().top]));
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
    if (!reduced.matches) sorted.forEach((row) => {
      const delta = before.get(row) - row.getBoundingClientRect().top;
      if (delta) row.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], { duration: 620, easing: EASE.flow });
    });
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
      const t = Math.min(1, (now - start) / 520);
      const eased = 1 - (1 - t) ** 3;
      api.setCount(row, from + (to - from) * eased, { text: !roll });
      if (t < 1) countFrames.set(row, requestAnimationFrame(tick));
      else countFrames.delete(row);
    };
    countFrames.set(row, requestAnimationFrame(tick));
  };

  // 하트 1회 투표(실제 탭·자동 시연 공용). auto=true면 스크린리더 알림은 생략한다(시연을 소리 내 읽지 않게)
  const vote = (button, { auto = false } = {}) => {
    const row = button.closest('[data-row]');
    const before = [...list.querySelectorAll('[data-row]')];
    const oldRank = before.indexOf(row) + 1;
    const previous = before[oldRank - 2];
    const previousCount = previous ? targets.get(previous) ?? api.rowCount(previous) : 0;
    const next = Math.max((targets.get(row) ?? api.rowCount(row)) + 250000, previousCount + 250000);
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

  // 4위(하위권 중 화면 위쪽이라 잘 보이는 행) → 3위로 한 칸 오르는 스왑
  const autoDemo = mountAutoDemo(root, vote, reduced, 3);
  root.querySelectorAll('[data-vote]').forEach((button) => {
    button.addEventListener('click', () => {
      autoDemo.cancel();   // 사용자가 먼저 눌렀다 → 자동 시연은 영영 안 한다
      vote(button);
    });
  });
}

// 화면 안에서만 시연한다. 사용자가 투표하면 이 폰의 시연은 종료한다.
function mountAutoDemo(root, vote, reduced, rowIndex) {
  if (!('IntersectionObserver' in window)) return { cancel() {} };
  let seen=false, stopped=false, timer=0, cue=null, turn=0;
  const steps=rowIndex===0 ? [0,1,0,2,1,0] : [3,2,1,4,3,2,1,5];
  function clear(){
    clearTimeout(timer);
    cue?.remove();
    cue=null;
  }
  const active=()=>!stopped && seen && !document.hidden && !reduced.matches;
  function play(){
    if(!active())return;
    const rows=root.querySelectorAll('.ps__list [data-row]');
    const row=rows[Math.min(rows.length-1,steps[turn%steps.length])];
    const button=row?.querySelector('[data-vote]:not(:disabled):not([inert])');
    if(!button){timer=setTimeout(play,1500);return}
    cue=document.createElement('span');
    cue.className='ps-tapcue';
    cue.setAttribute('aria-hidden','true');
    button.append(cue);
    timer=setTimeout(()=>{
      clear();
      if(!active())return;
      if(root.contains(button)){
        vote(button,{auto:true});
        turn++;
      }
      timer=setTimeout(play,2200);
    },1100);
  }
  function sync(){
    clear();
    if(active())timer=setTimeout(play,700);
  }
  const io=new IntersectionObserver(entries=>{
    seen=entries.at(-1).intersectionRatio>=.55;
    sync();
  },{threshold:.55});
  io.observe(root);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  return {cancel(){
    stopped=true;
    clear();
    io.disconnect();
    document.removeEventListener('visibilitychange',sync);
    reduced.removeEventListener('change',sync);
  }};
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
  const crown = mountWinnerBurst(root);   // 12-23 1위 '팡'(js/winner-burst.js): 자동 1회 + 이후 사용자 탭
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
      const p = Math.min(1, (now - start) / 420);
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
    const previous = items[oldRank - 2];
    const oldCount = Number(row.querySelector('[data-count]')?.dataset.count) || item.count;
    item.count = Math.max(item.count + 250000, previous.count + 250000);
    const avatarFrom = item.count > items[0].count
      ? row.querySelector('.ps-av')?.getBoundingClientRect()
      : null;
    const avatarTo = avatarFrom ? heroPhoto.getBoundingClientRect() : null;
    item.node.querySelector('[data-vote]')?.classList.add('is-voted');
    burst(item.node.querySelector('[data-vote]'));
    const before = new Map([...list.querySelectorAll('[data-row]')].map((node) => [node, node.getBoundingClientRect().top]));
    items.sort((a, b) => b.count - a.count);
    render();
    if (!reduced.matches) {
      for (const node of list.querySelectorAll('[data-row]')) {
        const delta = before.has(node) ? before.get(node) - node.getBoundingClientRect().top : 0;
        if (delta) node.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], { duration: 620, easing: EASE.flow });
      }
    }
    animateCount(item, oldCount, item.count);
    const morphing = Boolean(avatarFrom && avatarTo && !reduced.matches);
    if (morphing) {
      root.classList.add('is-morphing');
      const avatar = document.createElement('span');
      avatar.className = 'ps-avatar-morph';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.style.cssText = `left:${avatarFrom.left}px;top:${avatarFrom.top}px;width:${avatarFrom.width}px;height:${avatarFrom.height}px;background:${item.tone}`;
      document.body.append(avatar);
      const motion = avatar.animate([
        { transform: 'translate(0,0) scale(1,1)' },
        { transform: `translate(${avatarTo.left - avatarFrom.left}px,${avatarTo.top - avatarFrom.top}px) scale(${avatarTo.width / avatarFrom.width},${avatarTo.height / avatarFrom.height})` },
      ], { duration: 680, easing: EASE.flow, fill: 'both' });
      motion.finished.catch(() => {}).then(() => {
        avatar.remove();
        root.classList.remove('is-morphing');
      });
    }
    root.classList.remove('is-celebrating');
    void hero.offsetWidth;
    root.classList.add('is-celebrating');
    burst(root.querySelector('.ps-best__photo'), true);
    setTimeout(() => root.classList.remove('is-celebrating'), morphing ? 1400 : reduced.matches ? 0 : 760);
    const newRank = items.indexOf(item) + 1;
    // 1위 등극 '팡': 자동 시연은 처음 한 번만, 사용자가 직접 1위를 만들면 매번
    // 아바타가 1위 자리로 날아가는 중이면 착지(≈.6s)에 맞춰 터진다
    if (newRank === 1 && oldRank > 1) setTimeout(() => (auto ? crown.auto() : crown.fire()), morphing ? 600 : 0);
    if (!reduced.matches && newRank < oldRank) {
      if (newRank === 1) {
        highlightRank(hero, 'up');
        highlightRank(items[1]?.node, 'down');
      } else {
        highlightRank(item.node, 'up');
        highlightRank(items[newRank]?.node, 'down');
      }
    }
    const status = root.querySelector('[data-vote-status]');
    if (status && !auto) status.textContent = `${item.name} · ${oldRank}위 → ${newRank}위${newRank < oldRank ? ' 상승' : ''}`;
  };

  // 자동 시연: 첫 회는 2위 행 하트 → 1위 등극(투표 폰과 같은 탭 큐·타이밍). 사용자가 먼저 누르면 취소
  const autoDemo = mountAutoDemo(root, vote, reduced, 0);
  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-vote]');
    if (!button || !list.contains(button)) return;
    autoDemo.cancel();
    crown.consumeAuto();
    vote(button);
  });
}

/** @type {{root: Element, rows: Element[], sync: () => void, setCount: (row: Element, n: number, o?: {resync?: boolean}) => void}[]} */
export const screens = Array.from(document.querySelectorAll('[data-ps]'), mountScreen);
