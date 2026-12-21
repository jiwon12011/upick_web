import {campaigns, awards, thanks, collaborations} from './data.js';

const $ = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = $('.sc-hero');
const player = $('#sc-player');
const video = player.querySelector('video');
const isProject = $('main').dataset.page==='projects';

function element(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className=cls;
  if (text) node.textContent=text;
  return node;
}

function play(item){
  video.poster=item.poster;
  video.src=item.video;
  const caption=$('#sc-caption');
  caption.replaceChildren(element('strong',null,item.title || item.artist),
    element('span',null,isProject?'시안용 임시 영상 · '+item.artist:item.country+' · '+item.location));
  player.showModal();
  video.play().catch(()=>{ /* native controls remain available */ });
}
$('.sc-close').onclick=()=>player.close();
player.onclose=()=>{video.pause();video.removeAttribute('src');video.load()};
player.onclick=e=>{if(e.target===player)player.close()};

function media(item,cls,preview=false){
  const button=element('button',cls);
  const photo=element('img');
  photo.alt='';
  photo.src=item.poster;
  photo.draggable=false;
  photo.loading='lazy';
  button.append(photo);
  button.setAttribute('aria-label',(item.title||item.artist)+' · '+item.location+' 영상 보기');
  button.onclick=()=>play(item);
  if(preview && matchMedia('(hover:hover)').matches && !motion.matches){
    const clip=element('video');
    clip.muted=true;
    clip.loop=true;
    clip.playsInline=true;
    button.onpointerenter=()=>{
      clip.src=item.video;
      button.append(clip);
      clip.play().catch(()=>clip.remove());
    };
    button.onpointerleave=()=>{
      clip.pause();
      clip.removeAttribute('src');
      clip.load();
      clip.remove();
    };
  }
  return button;
}

function arrows(root,label,step) {
  const pair=[-1,1].map(dir=>{
    const button=element('button',null,dir<0?'←':'→');
    button.setAttribute('aria-label',(dir<0?'이전 ':'다음 ')+label);
    button.onclick=()=>step(dir);
    root.append(button);
    return button;
  });
  return pair;
}

function portfolio(){
  import('./project-art.js').then(m=>m.mountArt());
  const countries=['전체',...new Set(campaigns.map(item=>item.country))];
  const search=$('.sc-search input');
  let selected='전체';
  const buttons=countries.map(country=>{
    const button=element('button',null,country);
    button.onclick=()=>{selected=country;filter()};
    return button;
  });
  $('#countries').append(...buttons);
  function filter(){
    const term=search.value.trim().toLowerCase();
    const items=campaigns.filter(item=>(selected==='전체'||item.country===selected)
      && [item.artist,item.country,item.location].join(' ').toLowerCase().includes(term));
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===selected)));
    $('#count').textContent=items.length?'총 '+items.length+'건':'검색 결과가 없습니다. 다른 검색어나 국가를 선택해 주세요.';
    $('#cases').replaceChildren(...items.map(item=>{
      const card=media(item,'sc-case',true);
      const info=element('span','sc-info');
      info.append(element('strong',null,item.artist),element('span',null,item.country+' · '+item.location));
      card.append(info);
      return card;
    }));
  }
  search.oninput=filter;
  filter();
}

function projects(){
  const choices=awards.map((item,i)=>{
    const button=element('button');
    button.append(element('small',null,String(i+1).padStart(2,'0')+'  /  '+item.text),
      element('strong',null,item.title));
    button.onclick=()=>selectAward(i);
    return button;
  });
  function selectAward(i){
    choices.forEach((button,j)=>button.setAttribute('aria-pressed',String(j===i)));
    const slide=media(awards[i],'sc-slide');
    slide.append(element('span','award-caption',awards[i].title));
    $('#feature').replaceChildren(slide);
  }
  $('#award-nav').append(...choices);
  selectAward(0);
  const track=$('#messages');
  for(const item of thanks){
    const card=media(item,'sc-message');
    card.append(element('strong',null,item.artist));
    track.append(card);
  }
  const [prev,next]=arrows($('#thanks-nav'),'감사 인사',dir=>{
    const gap=track.children[1].offsetLeft-track.children[0].offsetLeft;
    track.scrollBy({left:dir*gap,behavior:motion.matches?'instant':'smooth'});
  });
  function sync(){
    prev.disabled=track.scrollLeft<2;
    next.disabled=track.scrollLeft+track.clientWidth>=track.scrollWidth-2;
  }
  track.onscroll=sync;
  new ResizeObserver(sync).observe(track);
  for(const item of collaborations){
    const row=element('article','sc-story');
    const copy=element('div');
    const more=element('button','ab-chip','프로젝트 자세히 보기  +');
    const detail=element('section','sc-project');
    detail.id='story-'+item.id;
    detail.hidden=true;
    detail.setAttribute('aria-label',item.title+' 상세 정보');
    more.setAttribute('aria-controls',detail.id);
    more.setAttribute('aria-expanded','false');
    for(const [label,body] of [['01 기획 의도',item.goal],['02 진행 과정',item.process],['03 결과물',item.result]]){
      const block=element('div');
      block.append(element('h4',null,label),element('p',null,body));
      detail.append(block);
    }
    more.onclick=()=>{
      detail.hidden=!detail.hidden;
      more.setAttribute('aria-expanded',String(!detail.hidden));
      more.textContent=detail.hidden?'프로젝트 자세히 보기  +':'상세 내용 접기  −';
      if(!detail.hidden){
        if(!motion.matches)detail.animate([{opacity:0,translate:'0 -12px'},{opacity:1,translate:'0 0'}],{duration:400});
        detail.scrollIntoView({block:'nearest',behavior:motion.matches?'instant':'smooth'});
      }
    };
    copy.append(element('small',null,'UPICK × '+item.artist),element('h3',null,item.title),element('p',null,item.text),more);
    row.append(media(item,'sc-story-art'),copy,detail);
    $('#collaborations').append(row);
  }
  const mix=$('.sc-mix');
  const links=$('.sc-links');
  function theme(index){
    mix.dataset.track=index;
    mix.querySelector('.sleeve span').textContent='VOL. 0'+(index+1);
    mix.querySelector('strong').textContent=index<0?'ALL ACCESS':links.children[index].textContent;
    if(index<0)mix.querySelector('.sleeve span').textContent='VOL. 01';
  }
  [...links.children].forEach((link,i)=>{
    link.onpointerenter=link.onfocus=()=>theme(i);
    link.onpointerleave=link.onblur=()=>theme(-1);
  });

}

if(isProject)projects();else portfolio();

if(!motion.matches){
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.isIntersecting)continue;
      observer.unobserve(entry.target);
      const node=entry.target;
      const reveal=(el,from,delay=0)=>el.animate([from,{opacity:1,transform:'none',clipPath:'inset(0%)'}],
        {duration:900,delay,fill:'backwards',easing:'cubic-bezier(.18,.8,.2,1)'});
      if(node.matches('.sc-case,.sc-story')){
        reveal(node.querySelector('img'),{clipPath:'inset(12% 0 88%)',transform:'scale(.96)'});
        reveal(node.children[1],{opacity:0,transform:'translateY(24px)'},130);
      }else if(node.matches('#messages')){
        node.querySelectorAll('.sc-message').forEach((card,i)=>{
          reveal(card,{clipPath:'inset(49% 0 49% 0)'},i*95);
          card.querySelector('img').animate([{transform:'scale(1.22)'},{transform:'scale(1)'}],
            {duration:1250,delay:i*95,easing:'ease-out',fill:'backwards'});
        });
      }else if(node.matches('.sc-feature')){
        node.querySelectorAll('#award-nav button').forEach((card,i)=>
          reveal(card,{opacity:0,transform:'translate(36px,22px) rotate(4deg)'},i*85));
      }else reveal(node,{opacity:0,transform:'translateY(32px)'});
    }
  },{threshold:.07});
  document.querySelectorAll('.sc-story,.sc-feature,#messages,.ab-head,.sc-case').forEach(el=>observer.observe(el));
  if(!isProject)new MutationObserver(records=>{
    for(const record of records)record.addedNodes.forEach(el=>observer.observe(el));
  }).observe($('#cases'),{childList:true});
  function split(){
    const p=Math.min(1,scrollY/hero.offsetHeight);
    if(isProject)hero.style.setProperty('--open',Math.min(1,p*2.2));
    hero.style.setProperty('--split',Math.min(155,innerWidth*.08)*p+'px');
  }
  addEventListener('scroll',split,{passive:true});
  split();
}
