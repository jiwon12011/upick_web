// 폰 화면 목업: 첫 투표 화면에서만 반복 투표·득표수·순위 변경을 보여준다.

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
  const rays = [[-1,-1], [0,-1], [1,-1], [1,0], [1,1], [0,1], [-1,1], [-1,0]];
  const colors = gold ? ['#ffe4a0', '#fff4d2', '#ffcc70'] : ['#ffb5e0', '#fff1c1', '#c9b5ff'];
  rays.forEach(([x, y], i) => {
    const star = document.createElement('span');
    star.className = 'ps-spark';
    star.setAttribute('aria-hidden', 'true');
    star.style.setProperty('--dx', `${x * (28 + (i % 3) * 7)}px`);
    star.style.setProperty('--dy', `${y * (28 + (i % 2) * 8)}px`);
    star.style.setProperty('--spark-color', colors[i % colors.length]);
    star.style.setProperty('--spark-delay', `${i * 18}ms`);
    anchor.append(star);
    star.addEventListener('animationend', () => star.remove(), { once: true });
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
    if (!reduced.matches) sorted.forEach((row) => {
      const delta = before.get(row) - row.getBoundingClientRect().top;
      if (delta) row.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' });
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

  root.querySelectorAll('[data-vote]').forEach((button) => {
    button.addEventListener('click', () => {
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
      if (!reduced.matches) button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.58)' }, { transform: 'scale(1)' }], { duration: 540, easing: 'cubic-bezier(.2,.8,.2,1)' });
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
      if (live) live.textContent = message;
    });
  });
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

  list.addEventListener('click', (event) => {
    const button = event.target.closest('[data-vote]');
    if (!button || !list.contains(button)) return;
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
        if (delta) node.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }], { duration: 620, easing: 'cubic-bezier(.2,.8,.2,1)' });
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
      ], { duration: 680, easing: 'cubic-bezier(.22,.8,.25,1)', fill: 'both' });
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
    if (status) status.textContent = `${item.name} · ${oldRank}위 → ${newRank}위${newRank < oldRank ? ' 상승' : ''}`;
  });
}

/** @type {{root: Element, rows: Element[], sync: () => void, setCount: (row: Element, n: number, o?: {resync?: boolean}) => void}[]} */
export const screens = Array.from(document.querySelectorAll('[data-ps]'), mountScreen);
