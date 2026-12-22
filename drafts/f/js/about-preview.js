import {globe} from './about-globe.js';
const hero=document.querySelector('.ab-hero');
const inner=hero.querySelector('.ab-hero__inner');
  inner.insertAdjacentHTML('afterbegin',`<svg class="signature" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="ribbon"><stop stop-color="#ff995f"/><stop offset=".48" stop-color="#ff6393"/><stop offset="1" stop-color="#9167ef"/></linearGradient></defs>
    <path d="M-260 310 C-80 482 180 496 300 393 C410 302 231 286 206 388 C178 530 514 215 865 190 C1085 175 1120 32 1004 57 C852 90 1038 354 1470 143" pathLength="1" fill="none" stroke="url(#ribbon)" stroke-width="9" stroke-linecap="round"/>
  </svg>`);
// 지구본 자리(.world-art)는 about.html에 미리 있다(CLS 방지). 없을 때만 만든다.
let world=inner.querySelector(':scope > .world-art');
if(!world){
  world=document.createElement('div');
  world.className='preview-art world-art';
  world.setAttribute('aria-hidden','true');
  inner.append(world);
}
const nav=document.createElement('nav');
nav.className='preview-switch';
nav.setAttribute('aria-label','히어로 시안 비교');
nav.innerHTML='<button data-choice="E">라인</button><button data-choice="F">지구본</button><button aria-label="모션 다시 보기" title="다시 보기">↻</button>';
document.body.append(nav);
let ready=false;
function show(v,initial=false){
  hero.dataset.v=v;
  nav.querySelectorAll('[data-choice]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.choice===v)));
  if(v==='F'&&!ready){globe(world);ready=true}
  const url=new URL(location.href);
  url.searchParams.set('v',v);
  history.replaceState(null,'',url);
  hero.getAnimations({subtree:true}).forEach(a=>{if(a instanceof CSSAnimation)a.currentTime=0});
  if(!initial && window.scrollY) window.scrollTo({top:0,behavior:'instant'});
  window.dispatchEvent(new Event('resize'));
}
nav.addEventListener('click',e=>{
  if(e.target.matches('button')) show(e.target.dataset.choice||hero.dataset.v);
});
show(new URLSearchParams(location.search).get('v')==='E'?'E':'F',true);
