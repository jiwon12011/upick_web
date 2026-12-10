// 폰 화면 목업: 첫 투표 화면에서만 반복 투표·득표수·순위 변경을 보여준다.

import { EASE } from './ease.js';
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
  function setCount(row, n, { resync = true } = {}) {
    const el = row.querySelector('[data-count]');
    if (!el) return;
    el.dataset.count = String(Math.round(n));
    el.textContent = fmt.format(Math.round(n));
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
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / 520);
      const eased = 1 - (1 - t) ** 3;
      api.setCount(row, from + (to - from) * eased);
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

// 자동 시연(페이지당 1회): 투표 폰이 충분히 보이고 사용자가 아직 안 눌렀으면, 하위권 하트에 '탭' 큐를 보여 준 뒤
// 실제 탭과 똑같은 vote()를 한 번 실행한다 → 카운트업·순위 스왑이 그대로 재생돼 '눌러 볼 수 있다'는 걸 알려 준다.
// · 관찰은 IO 하나(스크롤 리스너 없음). 큐 도중 화면을 벗어나면 큐만 걷고 다음 진입 때 다시 시도한다(아직 아무 상태도 안 바뀜).
//   투표가 실행된 뒤엔 되돌리지 않고 진행 중인 애니메이션이 자연스럽게 끝나게 둔다(상태 일관).
// · phone.js 프리웜(3프레임 동안 화면 안으로 옮김)에 속지 않게 진입 후 지연을 두고, 그 사이 이탈하면 취소된다.
// · 동작 줄이기 사용자는 시연 자체를 건너뛴다(모션 없이 숫자만 바뀌면 오히려 혼란).
const DEMO_DELAY = 700;    // 화면에 자리 잡은 뒤 큐 시작까지
const DEMO_CUE = 1100;     // 탭 큐(링 두 번) 길이 → 끝에 투표 실행
// rowIndex = 시연할 행(.ps__list 안 순서). 투표 폰은 4위 행, 결과 폰은 2위 행(→ 1위 등극·아바타 이동·축하까지 보인다)
function mountAutoDemo(root, vote, reduced, rowIndex) {
  let done = false, timer = 0, cue = null;
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(onSeen, { threshold: 0.7 }) : null;
  const clear = () => {
    clearTimeout(timer); timer = 0;
    cue?.remove(); cue = null;
  };
  const finish = () => { done = true; clear(); io?.disconnect(); };
  const pickTarget = () => root.querySelectorAll('.ps__list [data-row]')[rowIndex]?.querySelector('[data-vote]:not(:disabled):not([inert])');
  function play() {
    const button = pickTarget();
    if (!button) return finish();
    cue = document.createElement('span');
    cue.className = 'ps-tapcue';
    cue.setAttribute('aria-hidden', 'true');
    button.append(cue);
    timer = setTimeout(() => {
      if (done) return;
      finish();
      vote(button, { auto: true });
    }, DEMO_CUE);
  }
  function onSeen(entries) {
    const entry = entries[entries.length - 1];   // 한 번에 여러 건이 오면 최신 상태만
    if (done) return;
    if (entry.isIntersecting && !reduced.matches) {
      if (!timer) timer = setTimeout(play, DEMO_DELAY);
    } else clear();   // 큐 도중 이탈: 상태는 그대로라 걷기만 한다
  }
  if (io && !reduced.matches) io.observe(root);
  else done = true;
  return { cancel: finish };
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

  // 자동 시연 1회: 2위 행 하트 → 1위 등극(투표 폰과 같은 탭 큐·타이밍). 사용자가 먼저 누르면 취소
  const autoDemo = mountAutoDemo(root, vote, reduced, 0);
  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-vote]');
    if (!button || !list.contains(button)) return;
    autoDemo.cancel();
    vote(button);
  });
}

/** @type {{root: Element, rows: Element[], sync: () => void, setCount: (row: Element, n: number, o?: {resync?: boolean}) => void}[]} */
export const screens = Array.from(document.querySelectorAll('[data-ps]'), mountScreen);
