
(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 document.querySelectorAll('[data-upf]').forEach((footer)=>{
  if(footer.dataset.motionReady) return;
  footer.dataset.motionReady='1';
  const detailsToggle=footer.querySelector('.upf-details-button');
  if(detailsToggle){
   footer.setAttribute('data-details-ready','');
   detailsToggle.addEventListener('click',()=>{
    const expanded=detailsToggle.getAttribute('aria-expanded')==='true';
    detailsToggle.setAttribute('aria-expanded',String(!expanded));
    footer.toggleAttribute('data-details-open',!expanded);
   });
  }

  const stage=footer.querySelector('.upf-stage');
  const toggle=footer.querySelector('.upf-toggle');
  let visible=false,paused=false;
  const board=footer.querySelector('.upf-board');
  let lampTimer;
  board.addEventListener('click',()=>{
   board.classList.add('is-lit');
   clearTimeout(lampTimer);
   lampTimer=setTimeout(()=>board.classList.remove('is-lit'),1050);
  });
  const car=footer.querySelector('.upf-car');
  let bump,bumpIdle=false,idleTimer,hasRun=false;
  const idleFirst=4200,idleInterval=12500;
  const canIdle=()=>visible&&!paused&&!document.hidden&&!motion.matches&&typeof car.animate==='function';
  const clearIdle=()=>{clearTimeout(idleTimer);idleTimer=undefined;};
  const bounce=(quiet)=>{
   if(motion.matches||typeof car.animate!=='function')return false;
   if(bump?.playState==='running'){
    if(quiet||!bumpIdle)return false;
    bump.cancel();
   }
   bumpIdle=quiet;
   const rise=quiet?Math.max(4,Math.min(9,car.clientWidth*.038)):Math.max(10,Math.min(23,car.clientWidth*.098));
   const squish=quiet?'scale(1.04,.95)':'scale(1.11,.86)';
   const stretch=quiet?'scale(.98,1.045)':'scale(.94,1.09)';
   bump=car.animate([
    {transform:'translateY(0) scale(1,1)',offset:0,easing:'ease-in'},
    {transform:'translateY('+(quiet?1:3)+'px) '+squish,offset:.14,easing:'cubic-bezier(.1,.6,.25,1)'},
    {transform:'translateY(-'+rise+'px) '+stretch,offset:.34,easing:'ease-in'},
    {transform:'translateY('+(quiet?1:3)+'px) '+squish,offset:.58,easing:'ease-out'},
    {transform:'translateY(-'+Math.round(rise*.40)+'px) scale(.975,1.045)',offset:.73,easing:'ease-in'},
    {transform:'translateY(1px) scale(1.046,.95)',offset:.88,easing:'ease-out'},
    {transform:'translateY(0) scale(1,1)',offset:1}
   ],{duration:quiet?630:680});
   return true;
  };
  const scheduleIdle=(delay)=>{
   clearIdle();
   if(!canIdle())return;
   idleTimer=setTimeout(()=>{
    idleTimer=undefined;
    if(!canIdle())return;
    if(!car.matches(':hover, :focus-visible'))bounce(true);
    scheduleIdle(idleInterval);
   },delay);
  };
  car.addEventListener('click',()=>{
   if(bounce(false))scheduleIdle(idleInterval);
  });
  const sync=()=>{
   const enabled=!motion.matches;
   const running=enabled&&visible&&!paused&&!document.hidden;
   stage.classList.toggle('is-in-view',visible||motion.matches);
   stage.classList.toggle('has-motion',enabled);
   stage.classList.toggle('is-playing',running);
   if(running&&!hasRun&&idleTimer===undefined)scheduleIdle(idleFirst);
   if(!running){clearIdle();if(bumpIdle)bump?.cancel();}
   hasRun=running;
   toggle.hidden=!enabled;
   toggle.setAttribute('aria-pressed',String(paused));
   toggle.title=paused?'푸터 모션 재생':'푸터 모션 일시정지';
  };
  toggle.addEventListener('click',()=>{paused=!paused;sync()});
  motion.addEventListener('change',()=>{if(motion.matches)bump?.cancel();sync()});
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window){
   const io=new IntersectionObserver(entries=>{visible=!!entries[0]?.isIntersecting;sync()},{threshold:0.2});
   io.observe(stage);
  } else visible=true;
  sync();
 });
})();

