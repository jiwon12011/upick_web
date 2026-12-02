// 원본 벤토처럼 카드의 빈 영역을 직접 끌어 순서를 바꾼다.
export function mountBentoDrag(grid) {
  if (!grid) return;
  const cards = [...grid.querySelectorAll('[data-bento]')];
  const initial = cards.map((card) => card.dataset.bento);
  let order = [...initial];
  let positions = {};
  grid.classList.add('is-draggable');
  const spans = (id, cols) => id === 'hero' ? [2, 2] : id === 'x' ? [2, 1] : [1, 1];

  function layout(skipId = null) {
    const cols = matchMedia('(max-width: 767px)').matches ? 2 : 4;
    const gap = parseFloat(getComputedStyle(grid).gap) || 20;
    const unit = (grid.clientWidth - gap * (cols - 1)) / cols;
    const occupied = [];
    positions = {};
    let rows = 0;
    for (const id of order) {
      const [w, h] = spans(id, cols);
      let row = 0, col = 0, found = false;
      while (!found) {
        for (col = 0; col <= cols - w; col++) {
          let free = true;
          for (let y = row; y < row + h; y++) for (let x = col; x < col + w; x++) if (occupied[y]?.[x]) free = false;
          if (free) { found = true; break; }
        }
        if (!found) row++;
      }
      for (let y = row; y < row + h; y++) {
        occupied[y] ||= [];
        for (let x = col; x < col + w; x++) occupied[y][x] = true;
      }
      positions[id] = { x: col * (unit + gap), y: row * (unit + gap), width: w * unit + (w - 1) * gap, height: h * unit + (h - 1) * gap };
      rows = Math.max(rows, row + h);
    }
    grid.style.height = `${rows * unit + Math.max(0, rows - 1) * gap}px`;
    for (const card of cards) {
      const p = positions[card.dataset.bento];
      card.style.width = `${p.width}px`;
      card.style.height = `${p.height}px`;
      if (card.dataset.bento !== skipId) card.style.transform = `translate3d(${p.x}px, ${p.y}px, 0)`;
    }
  }

  cards.forEach((card) => {
    const handle = document.createElement('button');
    handle.className = 'c-bento__drag';
    handle.type = 'button';
    handle.setAttribute('aria-label', `${card.dataset.bento} 카드 이동`);
    handle.title = '드래그해서 카드 이동';
    handle.innerHTML = '<span aria-hidden="true">⠿</span>';
    card.append(handle);
    card.addEventListener('pointerdown', (e) => {
      if (e.target.closest('a, button:not(.c-bento__drag)')) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      card.setPointerCapture(e.pointerId);
      const id = card.dataset.bento;
      const base = positions[id];
      const startX = e.clientX, startY = e.clientY;
      let moved = false;
      const move = (ev) => {
        const dx = ev.clientX - startX, dy = ev.clientY - startY;
        if (!moved && Math.hypot(dx, dy) < 6) return;
        moved = true;
        card.classList.add('is-dragging');
        card.style.transform = `translate3d(${base.x + dx}px, ${base.y + dy}px, 0)`;
        const centerX = base.x + dx + base.width / 2;
        const centerY = base.y + dy + base.height / 2;
        let nearest = null, distance = Infinity;
        for (const other of cards) {
          if (other === card) continue;
          const p = positions[other.dataset.bento];
          const d = Math.hypot(centerX - p.x - p.width / 2, centerY - p.y - p.height / 2);
          if (d < Math.min(p.width, p.height) * .68 && d < distance) { nearest = other; distance = d; }
        }
        if (nearest) {
          order = order.filter((key) => key !== id);
          order.splice(order.indexOf(nearest.dataset.bento), 0, id);
          layout(id);
        }
      };
      const end = (ev) => {
        card.removeEventListener('pointermove', move);
        card.removeEventListener('pointerup', end);
        card.removeEventListener('pointercancel', end);
        card.classList.remove('is-dragging');
        layout();
      };
      card.addEventListener('pointermove', move);
      card.addEventListener('pointerup', end);
      card.addEventListener('pointercancel', end);
    });
    handle.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : 0;
      if (!step) return;
      e.preventDefault();
      const from = order.indexOf(card.dataset.bento), to = Math.max(0, Math.min(order.length - 1, from + step));
      order.splice(from, 1);
      order.splice(to, 0, card.dataset.bento);
      layout();
    });
  });
  grid.parentElement.querySelector('[data-bento-reset]')?.addEventListener('click', () => { order = [...initial]; layout(); });
  let lastWidth = 0;
  new ResizeObserver(() => { if (grid.clientWidth !== lastWidth) { lastWidth = grid.clientWidth; layout(); } }).observe(grid);
  layout();
}
