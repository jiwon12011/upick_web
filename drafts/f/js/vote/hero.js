const $ = selector => document.querySelector(selector);

export function monthPicker(keys, onChange) {
  const group = $('.vote-month');
  const trigger = $('#months');
  const panel = $('#month-panel');
  const options = $('#month-options');
  const years = [...new Set(keys.map(key => key.slice(0,4)))];
  let index = 0;
  let yearIndex = 0;

  function select(i) {
    if (i < 0 || i >= keys.length) return;
    index = i;
    const [year,month] = keys[i].split('-');
    trigger.textContent = year + '년 ' + Number(month) + '월';
    $('#older').disabled = index === keys.length-1;
    $('#newer').disabled = index === 0;
    onChange(i);
  }

  function renderYear(i) {
    yearIndex = i;
    const year = years[i];
    $('#result-year').textContent = year + '년';
    $('#past-year').disabled = i === years.length-1;
    $('#next-year').disabled = i === 0;
    options.replaceChildren();
    for (let month=1; month<=12; month++) {
      const key = year+'-'+String(month).padStart(2,'0');
      const target = keys.indexOf(key);
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = month+'월';
      button.disabled = target < 0;
      button.setAttribute('aria-pressed',String(target === index));
      button.onclick = () => {
        close(true);
        if (target !== index) select(target);
      };
      options.append(button);
    }
  }

  function close(restore = false) {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded','false');
    if (restore) trigger.focus({preventScroll:true});
  }
  trigger.onclick = () => {
    if (!panel.hidden) return close();
    renderYear(years.indexOf(keys[index].slice(0,4)));
    panel.hidden = false;
    trigger.setAttribute('aria-expanded','true');
    options.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    // RESP-QA2 Q2-01: 낮은 화면(모바일 가로 375~390)에서 패널이 화면 밖으로 열리면 보이는 데까지만 스크롤(이미 보이면 그대로)
    const box = panel.getBoundingClientRect();
    if (box.bottom > innerHeight || box.top < 0)
      panel.scrollIntoView({block:'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
  };
  $('#past-year').onclick = () => renderYear(yearIndex+1);
  $('#next-year').onclick = () => renderYear(yearIndex-1);
  $('#older').onclick = () => { close(); select(index+1); };
  $('#newer').onclick = () => { close(); select(index-1); };
  document.addEventListener('pointerdown',event=>{
    if (!panel.hidden && !group.contains(event.target)) close();
  });
  group.addEventListener('focusout',event=>{
    if (event.relatedTarget && !group.contains(event.relatedTarget)) close();
  });
  group.addEventListener('keydown',event=>{
    if (panel.hidden) return;
    if (event.key==='Escape') close(true);
    const step={ArrowLeft:-1,ArrowRight:1,ArrowDown:4,ArrowUp:-4}[event.key];
    if (!step || !options.contains(event.target)) return;
    event.preventDefault();
    const buttons = [...options.children];
    let n = buttons.indexOf(event.target)+step;
    while(buttons[n]?.disabled) n+=step;
    buttons[n]?.focus();
  });
  group.hidden = false;
  select(0);
}

export function mountHero() {
  const hero = $('.vote-hero');
  const title = $('#monthly-title');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const line of title.children) {
    const word = document.createElement('b');
    word.textContent = line.textContent;
    line.replaceChildren(word);
  }
  let scheduled=false;
  function update() {
    scheduled=false;
    const box=hero.getBoundingClientRect();
    const p=reduced.matches ? 0 : Math.min(1,Math.max(0,-box.top/box.height));
    const shift=Math.min(innerWidth*.081,156)*p;
    title.style.setProperty('--split',shift+'px');
    title.style.setProperty('--sweep',(p*100)+'%');
  }
  function schedule() {
    if (!scheduled) requestAnimationFrame(update);
    scheduled=true;
  }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule);
  reduced.addEventListener('change',schedule);
  update();
}

// Match the six-degree Values tilt. Measure the fixed slot, not the rotating face.
export function glassTilt(photo) {
  const enabled = matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
  let frame=0;
  photo.addEventListener('pointermove',event=>{
    if (!enabled.matches || event.pointerType==='touch') return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      const box=photo.parentElement?.getBoundingClientRect();
      if (!box) return;
      const clamp=n=>Math.max(0,Math.min(1,n));
      const x=clamp((event.clientX-box.left)/box.width);
      const y=clamp((event.clientY-box.top)/photo.offsetHeight);
      photo.style.setProperty('--mx',x*100+'%');
      photo.style.setProperty('--my',y*100+'%');
      photo.style.setProperty('--rx',(0.5-y)*12+'deg');
      photo.style.setProperty('--ry',(x-0.5)*12+'deg');
    });
  });
  photo.addEventListener('pointerleave',()=>{
    cancelAnimationFrame(frame);
    photo.style.removeProperty('--rx');
    photo.style.removeProperty('--ry');
  });
}
