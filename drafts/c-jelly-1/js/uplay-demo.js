// U play 화면에서 JOIN과 코인 입력을 순서대로 보여 주는 데모.
export function mountUplayDemo() {
  const root = document.querySelector('[data-updemo]');
  if (!root) return;
  const join = root.querySelector('[data-updemo-join]');
  const sheet = root.querySelector('.updemo__sheet');
  const amount = root.querySelector('[data-updemo-amount]');
  const all = root.querySelector('[data-updemo-all]');
  const cancel = root.querySelector('[data-updemo-cancel]');
  const confirm = root.querySelector('[data-updemo-confirm]');
  const total = root.querySelector('[data-updemo-total]');
  const status = root.querySelector('[data-updemo-status]');
  const progress = root.querySelector('[data-updemo-progress]');
  const percent = root.querySelector('[data-updemo-percent]');
  if (!join || !sheet || !amount || !all || !cancel || !confirm || !total) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const balance = Number(root.dataset.balance) || 1200;
  let visible = false, manual = false, timer = 0, saved = 0;
  const stop = () => { clearTimeout(timer); timer = 0; root.classList.remove('is-joining'); };
  const schedule = (fn, delay) => { timer = setTimeout(fn, delay); };
  const announce = text => { if (status) status.textContent = text; };
  const sanitize = value => Math.min(balance, Math.max(0, Math.floor(Number(String(value).replace(/[^0-9]/g, '')) || 0)));
  function update(value) {
    const n = sanitize(value);
    amount.value = String(n);
    total.textContent = n.toLocaleString('ko-KR');
    const rate = Math.min(100, (7300 + saved + n) / 100);
    root.style.setProperty('--progress', `${rate}%`);
    progress?.setAttribute('aria-valuenow', String(Math.round(rate)));
    if (percent) percent.textContent = `${Math.round(rate)}%`;
    confirm.disabled = n === 0;
    return n;
  }
  function open() {
    sheet.hidden = false;
    join.setAttribute('aria-expanded', 'true');
    root.classList.add('is-joining');
    update(0);
    announce('코인 입력');
  }
  function close() {
    sheet.hidden = true;
    join.setAttribute('aria-expanded', 'false');
    root.classList.remove('is-joining');
    update(0);
  }
  function play() {
    stop();
    close();
    if (!visible || manual || reduced.matches || document.hidden) return;
    schedule(() => {
      open();
      schedule(() => {
        const digits = '500';
        let i = 0;
        const type = () => {
          update(digits.slice(0, ++i));
          if (i < digits.length) schedule(type, 260);
          else schedule(() => { saved = 500; close(); burst(); schedule(() => { saved = 250; update(0); schedule(play, 2200); }, 3000); }, 900);
        };
        type();
      }, 650);
    }, 1700);
  }
  function burst() {
    announce('데모 입력 완료');
    if (reduced.matches) return;
    const effect = document.createElement('span');
    effect.className = 'updemo__burst';
    effect.setAttribute('aria-hidden', 'true');
    for (let i=0; i<7; i++) {
      const heart = document.createElement('i');
      heart.textContent = '♥';
      heart.style.setProperty('--dx', `${(i-3)*13}px`);
      heart.style.setProperty('--delay', `${i*45}ms`);
      effect.append(heart);
    }
    root.append(effect);
    setTimeout(() => effect.remove(), 1500);
  }
  function takeOver() { manual = true; stop(); }
  root.addEventListener('pointerdown', takeOver);
  root.addEventListener('keydown', takeOver);
  join.addEventListener('click', () => { takeOver(); open(); amount.focus({ preventScroll: true }); });
  amount.addEventListener('input', () => { takeOver(); update(amount.value); });
  all.addEventListener('click', () => { takeOver(); update(balance); });
  cancel.addEventListener('click', () => { takeOver(); close(); join.focus({ preventScroll: true }); announce('입력 취소'); });
  confirm.addEventListener('click', () => {
    takeOver();
    if (!update(amount.value)) return;
    saved = Math.min(2700, saved + Number(amount.value));
    close();
    burst();
    join.focus({ preventScroll: true });
    announce('데모 입력 완료');
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !sheet.hidden) {
      takeOver(); close(); join.focus({ preventScroll: true });
    }
  });
  close();
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      const next = entries[entries.length - 1].isIntersecting;
      if (next === visible) return;
      visible = next;
      if (visible) play();
      else { stop(); if (!manual) close(); }
    }, { threshold: 0.35 });
    observer.observe(root);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stop(); if (!manual) close(); }
    else if (visible && !manual) play();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) { stop(); if (!manual) close(); }
    else if (visible && !manual) play();
  });
}
