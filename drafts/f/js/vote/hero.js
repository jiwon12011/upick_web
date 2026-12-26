const $ = selector => document.querySelector(selector);

export function mountHero() {
  const hero = $('.vote-hero');
  const title = $('#monthly-title');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  for (const line of title.children) {
    if (line.firstElementChild?.tagName === 'B') continue;   // 마크업에 이미 <b>(vote.html) — 첫 프레임부터 상승
    const word = document.createElement('b');
    word.textContent = line.textContent;
    line.replaceChildren(word);
  }
  // 모바일(≤767, MOB-HERO-PLAN ⑦): 두 줄 벌어짐(--split)은 끈다 — 15vw 제목이 화면 밖으로 밀려 잘렸다. 글자 그라데이션 흐름(--sweep)은 그대로
  const narrow = matchMedia('(max-width: 767px)');
  let scheduled=false;
  function update() {
    scheduled=false;
    const box=hero.getBoundingClientRect();
    const p=reduced.matches ? 0 : Math.min(1,Math.max(0,-box.top/box.height));
    const shift=narrow.matches ? 0 : Math.min(innerWidth*.081,156)*p;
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
  narrow.addEventListener('change',schedule);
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
