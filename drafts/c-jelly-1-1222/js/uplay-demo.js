// U play 화면에서 JOIN과 핑크잼 입력을 순서대로 보여 주는 데모.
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
  const hearts = root.querySelector('[data-updemo-hearts]');
  const percent = root.querySelector('[data-updemo-percent]');
  if (!join || !sheet || !amount || !all || !cancel || !confirm || !total) return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const balance = Number(root.dataset.balance) || 1200;
  let visible = false, manual = false, timer = 0, resetTimer = 0;
  let committedProgress = 73, previousAmount = 0;
  const stop = () => { clearTimeout(timer); timer = 0; root.classList.remove('is-joining'); };
  const schedule = (fn, delay) => { timer = setTimeout(fn, delay); };
  const announce = text => { if (status) status.textContent = text; };
  const sanitize = value => Math.min(balance, Math.max(0, Math.floor(Number(String(value).replace(/[^0-9]/g, '')) || 0)));
  function showProgress(rate) {
    const safe = Math.min(100, Math.max(0, rate));
    root.style.setProperty('--progress', `${safe}%`);
    progress?.setAttribute('aria-valuenow', String(Math.round(safe)));
    if (percent) percent.textContent = `${Math.round(safe)}%`;
  }
  function burstHearts(value) {
    const delta = value - previousAmount;
    previousAmount = value;
    if (!hearts || delta <= 0 || reduced.matches) return;
    const count = Math.min(5, Math.max(2, Math.ceil(delta / Math.max(1, balance / 5))));
    for (let i = 0; i < count; i++) {
      const heart = document.createElement('i');
      heart.className = 'updemo__heart';
      heart.textContent = '♥';
      heart.style.setProperty('--heart-x', `${18 + Math.random() * 64}%`);
      heart.style.setProperty('--heart-delay', `${i * 55}ms`);
      hearts.append(heart);
      heart.addEventListener('animationend', () => heart.remove(), { once: true });
    }
  }
  function update(value) {
    const n = sanitize(value);
    burstHearts(n);
    amount.value = String(n);
    total.textContent = n.toLocaleString('ko-KR');
    const rate = Math.min(100, committedProgress + (n / balance) * (100 - committedProgress));
    showProgress(rate);
    confirm.disabled = n === 0;
    return n;
  }
  function open() {
    sheet.hidden = false;
    join.setAttribute('aria-expanded', 'true');
    root.classList.add('is-joining');
    previousAmount = 0;
    update(0);
    announce('핑크잼 입력');
  }
  function close() {
    sheet.hidden = true;
    join.setAttribute('aria-expanded', 'false');
    root.classList.remove('is-joining');
    previousAmount = 0;
    update(0);
  }
  function commit(value) {
    const n = sanitize(value);
    if (!n) return false;
    committedProgress = Math.min(100, committedProgress + (n / balance) * (100 - committedProgress));
    close();
    if (committedProgress >= 99.95) {
      committedProgress = 100;
      showProgress(100);
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        committedProgress = 73;
        showProgress(committedProgress);
        resetTimer = 0;
      }, 1500);
    }
    return true;
  }
  function play() {
    stop();
    close();
    if (!visible || manual || reduced.matches || document.hidden) return;
    schedule(() => {
      open();
      schedule(() => {
        const digits = String(balance);
        let i = 0;
        const type = () => {
          update(digits.slice(0, ++i));
          if (i < digits.length) schedule(type, 260);
          else schedule(() => {
            commit(amount.value);
            announce('데모 입력 완료');
            schedule(play, 2300);
          }, 1200);
        };
        type();
      }, 650);
    }, 1700);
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
    if (!commit(amount.value)) return;
    join.focus({ preventScroll: true });
    announce('핑크잼 입력 완료');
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
