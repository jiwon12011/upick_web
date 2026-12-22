// U play 화면 데모: [Join 탭 → 버튼 하트가 차오름 → 다음 화면(핑크잼 입력 시트) → Confirm → 그 화면의 게이지가 천천히 참].
// 12-23 피드백: 예전엔 숫자를 입력하는 동안 뒤(어두운 막 아래) 메인 게이지가 바로 올라가 안 보였다
// → 입력 중엔 게이지를 건드리지 않고, Confirm 뒤 '시트 안 게이지'가 보이는 자리에서 천천히 찬다.
// 시트 게이지·Join 하트는 데모 전용 장식이라 마크업 대신 여기서 붙인다(index.html 공용 파일 최소 수정).
const FILL_MS = 1800;      // 시트 게이지 채움 시간(천천히 보이게)
const HEART_MS = 720;      // Join 하트 차오름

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
  const BASE = 73;

  // ---- 데모 장식 주입: Join 하트 · 시트 상단 게이지 ----
  const label = join.textContent.trim() || 'Join';
  join.innerHTML = `<span class="updemo__join-heart" aria-hidden="true"><i></i></span><span>${label}</span>`;
  join.setAttribute('aria-expanded', 'false');
  const gauge = document.createElement('div');
  gauge.className = 'updemo__gauge';
  gauge.innerHTML = `
    <div class="updemo__gauge-head"><span>서포트 달성률</span><b data-gauge-pct>${BASE}%</b></div>
    <span class="updemo__gauge-bar"><i data-gauge-fill></i><span class="updemo__gauge-hearts" data-gauge-hearts></span></span>
    <p class="updemo__gauge-done" data-gauge-done>서포트 완료!</p>`;
  gauge.setAttribute('role', 'progressbar');
  gauge.setAttribute('aria-label', '참여 후 서포트 달성률');
  gauge.setAttribute('aria-valuemin', '0');
  gauge.setAttribute('aria-valuemax', '100');
  sheet.prepend(gauge);
  const gFill = gauge.querySelector('[data-gauge-fill]');
  const gPct = gauge.querySelector('[data-gauge-pct]');
  const gHearts = gauge.querySelector('[data-gauge-hearts]');

  let visible = false, manual = false, timer = 0, frame = 0, busy = false;
  let committed = BASE;
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const clearAll = () => { timers.forEach(clearTimeout); timers.clear(); cancelAnimationFrame(frame); frame = 0; };
  const announce = (text) => { if (status) status.textContent = text; };
  const sanitize = (v) => Math.min(balance, Math.max(0, Math.floor(Number(String(v).replace(/[^0-9]/g, '')) || 0)));
  const rateFor = (n) => Math.min(100, committed + (n / balance) * (100 - committed));

  // 메인 화면 게이지(시트 뒤). 입력 중엔 바꾸지 않는다
  function showMain(rate) {
    const safe = Math.min(100, Math.max(0, rate));
    root.style.setProperty('--progress', `${safe}%`);
    progress?.setAttribute('aria-valuenow', String(Math.round(safe)));
    if (percent) percent.textContent = `${Math.round(safe)}%`;
  }
  function showGauge(rate) {
    gFill.style.width = `${rate}%`;
    gPct.textContent = `${Math.round(rate)}%`;
    gauge.setAttribute('aria-valuenow', String(Math.round(rate)));
  }
  function update(value) {
    const n = sanitize(value);
    amount.value = String(n);
    total.textContent = n.toLocaleString('ko-KR');
    confirm.disabled = n === 0 || busy;
    return n;
  }

  // ① Join: 버튼 안 하트가 아래에서 위로 차오른 뒤 다음 화면(시트)으로
  function pressJoin(then) {
    if (busy) return;
    if (reduced.matches) { then(); return; }
    busy = true;
    join.classList.remove('is-filling');
    void join.offsetWidth;
    join.classList.add('is-filling');
    later(() => { busy = false; join.classList.remove('is-filling'); then(); }, HEART_MS + 120);
  }
  function open() {
    sheet.hidden = false;
    sheet.classList.remove('is-done');
    join.setAttribute('aria-expanded', 'true');
    root.classList.add('is-joining');
    showGauge(committed);
    update(0);
    announce('핑크잼 입력');
  }
  function close() {
    sheet.hidden = true;
    sheet.classList.remove('is-done');
    join.setAttribute('aria-expanded', 'false');
    root.classList.remove('is-joining');
    busy = false;
    update(0);
  }
  function burstHearts(count) {
    if (reduced.matches) return;
    for (let i = 0; i < count; i++) {
      const h = document.createElement('i');
      h.className = 'updemo__heart';
      h.textContent = '♥';
      h.style.setProperty('--heart-delay', `${i * 90}ms`);
      h.style.setProperty('--heart-dx', `${(Math.random() * 24 - 12).toFixed(0)}px`);
      gHearts.append(h);
      h.addEventListener('animationend', () => h.remove(), { once: true });
    }
  }
  // ② Confirm: 시트(지금 보이는 화면)에 머문 채 게이지가 천천히 참 → 잠시 보여 주고 닫는다
  function commit(value, done) {
    const n = sanitize(value);
    if (!n || busy) return false;
    busy = true;
    confirm.disabled = true;
    const from = committed, to = rateFor(n);
    committed = to >= 99.95 ? 100 : to;
    sheet.classList.add('is-filling');
    const finish = () => {
      sheet.classList.remove('is-filling');
      sheet.classList.add('is-done');
      announce(`서포트 완료, 달성률 ${Math.round(committed)}%`);
      showMain(committed);
      later(() => {
        close();
        done?.();
        if (committed >= 100) later(() => { committed = BASE; showMain(BASE); }, 1500);   // 데모 루프용 되돌림
      }, reduced.matches ? 900 : 1300);
    };
    if (reduced.matches) { showGauge(committed); finish(); return true; }
    const start = performance.now();
    let hearted = 0;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / FILL_MS);
      const e = 1 - (1 - p) ** 3;
      showGauge(from + (committed - from) * e);
      gHearts.style.left = `${from + (committed - from) * e}%`;
      const want = Math.floor(p * 5);   // 차오르는 동안 끝에서 하트 5번
      if (want > hearted) { burstHearts(1); hearted = want; }
      if (p < 1) frame = requestAnimationFrame(tick);
      else { frame = 0; burstHearts(3); finish(); }
    };
    gHearts.style.left = `${from}%`;
    frame = requestAnimationFrame(tick);
    return true;
  }

  // ---- 자동 시연(보일 때만, 사용자가 만지면 영구 중단) ----
  function stop() { clearAll(); busy = false; join.classList.remove('is-filling'); sheet.classList.remove('is-filling'); }
  function play() {
    stop();
    close();
    if (!visible || manual || reduced.matches || document.hidden) return;
    later(() => {
      pressJoin(() => {
        open();
        later(() => {
          const digits = String(balance);
          let i = 0;
          const type = () => {
            update(digits.slice(0, ++i));
            if (i < digits.length) later(type, 220);
            else later(() => {
              confirm.classList.add('is-pressed');
              later(() => { confirm.classList.remove('is-pressed'); commit(amount.value, () => later(play, 1800)); }, 220);
            }, 700);
          };
          type();
        }, 600);
      });
    }, 1400);
  }
  // 사용자가 만지면 시연을 멈추고 지금 화면 그대로 넘겨준다(시트가 열려 있으면 그대로 입력 가능)
  function takeOver() {
    if (manual) return;
    manual = true;
    stop();
    sheet.classList.remove('is-done');
    showGauge(committed);
    showMain(committed);
    update(amount.value);
  }

  root.addEventListener('pointerdown', takeOver, { capture: true });
  root.addEventListener('keydown', takeOver, { capture: true });
  join.addEventListener('click', () => {
    pressJoin(() => { open(); amount.focus({ preventScroll: true }); });
  });
  amount.addEventListener('input', () => update(amount.value));
  all.addEventListener('click', () => update(balance));
  cancel.addEventListener('click', () => { if (busy) return; close(); join.focus({ preventScroll: true }); announce('입력 취소'); });
  confirm.addEventListener('click', () => {
    if (!commit(amount.value, () => join.focus({ preventScroll: true }))) return;
  });
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !sheet.hidden && !busy) { close(); join.focus({ preventScroll: true }); }
  });

  close();
  showMain(committed);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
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
