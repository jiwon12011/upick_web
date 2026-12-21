import {thanksVideos} from './thanks-videos.js';
import {externalAwards} from './award-data.js';
import {enableHoverPreview} from './hover-preview.js';
import {youtubeAds} from './youtube-ads.js';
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
  const button=element(item.watch?'a':'button',cls);
  const photo=element('img');
  photo.alt='';
  if(item.watch){
    photo.onerror=()=>{
      photo.onerror=null;
      photo.src='https://i.ytimg.com/vi/'+item.id+'/hqdefault.jpg';
    };
  }
  photo.src=item.poster;
  photo.draggable=false;
  photo.loading='lazy';
  button.append(photo);
  button.setAttribute('aria-label',(item.title||item.artist)+(item.location?' · '+item.location:'')+' 영상 보기');
  if(item.watch){
    button.href=item.watch;
    button.target='_blank';
    button.rel='noopener noreferrer';
  }else button.onclick=()=>play(item);
  if(preview && !item.watch && item.video && matchMedia('(hover:hover)').matches && !motion.matches){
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

  const cases=youtubeAds;
  const featureTitle=document.querySelector("#feature-title");
  if(featureTitle && !motion.matches){
    const titleObserver=new IntersectionObserver(([entry])=>{
      if(!entry.isIntersecting)return;
      featureTitle.classList.add("is-revealed");
      titleObserver.disconnect();
    },{threshold:.5});
    titleObserver.observe(featureTitle);
  }
  const featured={id:'dnXXkReib34',artist:'유픽 대표 광고 영상',location:'',poster:'https://i.ytimg.com/vi/dnXXkReib34/maxresdefault.jpg'};
  if(featured){
    const screen=$('#feature-screen');
    const image=element('img');
    image.src=featured.poster;
    image.onerror=()=>{image.onerror=null;image.src='https://i.ytimg.com/vi/dnXXkReib34/hqdefault.jpg'};
    image.alt=featured.artist;
    const frame=element('iframe');
    frame.title=featured.artist+' 대표 영상';
    frame.allow='autoplay; encrypted-media; fullscreen';
    frame.referrerPolicy='strict-origin-when-cross-origin';
    const observer=new IntersectionObserver(([entry])=>{
      if(entry.isIntersecting){
        if(!frame.isConnected){
          frame.src='https://www.youtube.com/embed/'+encodeURIComponent(featured.id)+
            '?autoplay=1&mute=1&playsinline=1&loop=1&playlist='+encodeURIComponent(featured.id);
          screen.append(frame);
        }
      }else if(frame.isConnected){
        frame.remove();
        frame.removeAttribute('src');
      }
    },{threshold:.35});
    screen.append(image);
    const watch=element('a','feature-watch','YouTube에서 보기 ↗');
    watch.href='https://www.youtube.com/watch?v=dnXXkReib34';
    watch.target='_blank';watch.rel='noopener noreferrer';
    screen.after(watch);
    observer.observe(screen);
  }
  const countries=['전체',...new Set(cases.map(item=>item.country))];
  const search=$('.sc-search input');
  let selected='전체';
  const buttons=countries.map(country=>{
    const button=element('button',null,country);
    button.onclick=()=>{selected=country;filter()};
    return button;
  });
  $('#countries').append(...buttons);
  const pageSize=8;
  let currentPage=1;
  function filter(page=1){
    currentPage=page;
    const term=search.value.trim().toLowerCase();
    const items=cases.filter(item=>(selected==='전체'||item.country===selected)
      && [item.title,item.artist,item.country,item.location].join(' ').toLowerCase().includes(term));
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===selected)));
    $('#count').textContent=items.length?'총 '+items.length+'건':'검색 결과가 없습니다. 다른 검색어나 국가를 선택해 주세요.';
    const start=(currentPage-1)*pageSize;
    $('#cases').replaceChildren(...items.slice(start,start+pageSize).map(item=>{
      const card=media(item,'sc-case',true);
      enableHoverPreview(card,item);
      const info=element('span','sc-info');
      info.append(element('strong',null,item.title || item.artist),element('span',null,item.country+' · '+item.location));
      card.append(info);
      return card;
    }));
    const nav=$('#case-pagination');
    const pageCount=Math.ceil(items.length/pageSize);
    nav.replaceChildren();
    nav.hidden=pageCount<2;
    function go(nextPage){
      if(nextPage<1||nextPage>pageCount)return;
      filter(nextPage);
      $('#count').scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
      nav.querySelector('[aria-current="page"]')?.focus({preventScroll:true});
    }
    const prev=element('button',null,'‹');
    prev.setAttribute('aria-label','이전 페이지');
    prev.disabled=currentPage===1;
    prev.onclick=()=>go(currentPage-1);
    nav.append(prev);
    const visiblePages=new Set([1,pageCount,currentPage-1,currentPage,currentPage+1]);
    if(currentPage<=3)for(let n=2;n<=4;n++)visiblePages.add(n);
    if(currentPage>=pageCount-2)for(let n=pageCount-3;n<pageCount;n++)visiblePages.add(n);
    const pages=[...visiblePages].filter(n=>n>=1&&n<=pageCount).sort((a,b)=>a-b);
    let previous=0;
    for(const n of pages){
      if(previous&&n-previous>1){
        const gap=element('span','page-gap','…');
        gap.setAttribute('aria-hidden','true');
        nav.append(gap);
      }
      const button=element('button',null,String(n));
      button.setAttribute('aria-label',n+'페이지');
      if(n===currentPage)button.setAttribute('aria-current','page');
      if(Math.abs(n-currentPage)>1)button.classList.add('page-boundary');
      button.onclick=()=>go(n);
      nav.append(button);
      previous=n;
    }

    const next=element('button',null,'›');
    next.setAttribute('aria-label','다음 페이지');
    next.disabled=currentPage>=pageCount;
    next.onclick=()=>go(currentPage+1);
    nav.append(next);
  }
  search.oninput=()=>filter();
  filter();
}

function projects(){
  import('./project-mix.js').then(({mountMix})=>mountMix());
  const awardGrid=$('#award-projects');
  const feature=element('div','award-feature');
  const choices=element('div','award-choices');
  choices.setAttribute('role','group');
  choices.setAttribute('aria-label','시상식 선택');
  awardGrid.append(feature,choices);
  const buttons=externalAwards.map(award=>{
    const button=element('button','award-choice');
    button.type='button';
    button.append(element('small',null,award.year+'년 · '+award.period),element('strong',null,award.name));
    button.onclick=()=>selectAward(award);
    const row=element('div','award-choice-row');
    const detail=element('a','ab-chip award-detail-link','프로젝트 자세히 보기 ↗');
    detail.href='award-detail.html?id='+encodeURIComponent(award.id);
    row.append(button,detail);
    choices.append(row);
    return button;
  });
  function selectAward(award){
    const rows=[...choices.children];
    const previous=rows.map(row=>row.getBoundingClientRect());
    const previousPoster=feature.firstElementChild;
    rows.forEach(row=>row.getAnimations().forEach(animation=>animation.cancel()));
    buttons.forEach((button,index)=>button.setAttribute('aria-pressed',String(externalAwards[index]===award)));
    const poster=element('div','award-poster');
    if(award.poster){
      const image=element('img');
      image.src=award.poster;
      image.alt=award.name+' 포스터';
      poster.append(image);
    }else{
      poster.setAttribute('aria-label',award.name+' 포스터 이미지 자리');
      poster.setAttribute('role','img');
    }
    feature.replaceChildren(poster);
    if(motion.matches)return;
    rows.forEach((row,index)=>{
      const delta=previous[index].top-row.getBoundingClientRect().top;
      if(Math.abs(delta)>1)row.animate(
        [{transform:'translateY('+delta+'px)'},{transform:'translateY(0)'}],
        {duration:520,easing:'cubic-bezier(.22,.8,.22,1)'}
      );
    });
    if(previousPoster)poster.animate(
      [{opacity:.25,transform:'translateY(10px) scale(.98)'},{opacity:1,transform:'none'}],
      {duration:600,easing:'cubic-bezier(.16,1,.3,1)'}
    );
    const activeLink=buttons[externalAwards.indexOf(award)]?.parentElement.querySelector('.award-detail-link');
    activeLink?.animate([{opacity:0,translate:'0 8px'},{opacity:1,translate:'0 0'}],
      {duration:420,delay:120,fill:'backwards',easing:'ease-out'});
  }
  selectAward(externalAwards[0]);
  const track=$('#messages');
  const cards=[];
  let active=thanksVideos.length;
  let scrollTimer;
  let autoTimer;
  let preview;
  let inView=false;
  let hovering=false;
  let focused=false;
  const reduced=motion.matches;
  for(let copy=0;copy<3;copy++){
    for(const item of thanksVideos){
      const card=media(item,'sc-message');
      card.append(element('strong',null,item.title));
      if(copy!==1)card.tabIndex=-1;
      track.append(card);
      cards.push(card);
    }
  }
  function centerLeft(index){
    const card=cards[index];
    return card.offsetLeft+card.offsetWidth/2-track.offsetWidth/2;
  }
  function update(){
    const midpoint=track.scrollLeft+track.clientWidth/2;
    let nearest=0;
    let distance=Infinity;
    cards.forEach((card,i)=>{
      const d=Math.abs(card.offsetLeft+card.offsetWidth/2-midpoint);
      if(d<distance){distance=d;nearest=i}
    });
    if(nearest!==active){
      active=nearest;
      preview?.remove();
      preview=null;
    }
    cards.forEach((card,i)=>card.classList.toggle('is-center',i===active));
  }
  function settle(){
    update();
    const n=thanksVideos.length;
    if(active<n||active>=2*n){
      active=n+(active%n);
      track.scrollTo({left:centerLeft(active),behavior:'instant'});
      update();
    }
    if(!reduced&&inView&&!preview){
      const item=thanksVideos[active%n];
      preview=element('iframe','thanks-preview');
      preview.title=item.title+' 미리보기';
      preview.allow='autoplay; encrypted-media';
      preview.referrerPolicy='strict-origin-when-cross-origin';
      preview.src='https://www.youtube.com/embed/'+item.id+'?autoplay=1&mute=1&controls=0&playsinline=1&disablekb=1';
      cards[active].append(preview);
    }
  }
  function move(dir){
    update();
    track.scrollTo({left:centerLeft(active+dir),behavior:reduced?'instant':'smooth'});
  }
  const [prev,next]=arrows($('#thanks-nav'),'감사 인사',move);
  track.onscroll=()=>{
    update();
    clearTimeout(scrollTimer);
    scrollTimer=setTimeout(settle,180);
  };
  track.addEventListener('pointerenter',()=>{hovering=true});
  track.addEventListener('pointerleave',()=>{hovering=false});
  track.addEventListener('focusin',()=>{focused=true});
  track.addEventListener('focusout',event=>{focused=track.contains(event.relatedTarget)});
  const visibility=new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    clearInterval(autoTimer);
    if(inView){
      settle();
      if(!reduced)autoTimer=setInterval(()=>{
        if(!hovering&&!focused&&!document.hidden)move(1);
      },7000);
    }else{
      preview?.remove();
      preview=null;
    }
  },{threshold:.25});
  track.scrollLeft=centerLeft(active);
  update();
  visibility.observe(track);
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
      if(node.matches('.sc-case')){
        const delay=matchMedia('(min-width:768px)').matches
          ? ([...node.parentElement.children].indexOf(node)%2)*90 : 0;
        node.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:620,delay,fill:'backwards',easing:'cubic-bezier(.16,1,.3,1)'});
        node.querySelector('img')?.animate(
          [{opacity:.72,transform:'scale(.99)'},{opacity:1,transform:'scale(1)'}],
          {duration:650,delay,fill:'backwards',easing:'ease-out'}
        );
        const glint=element('span','case-light');
        glint.setAttribute('aria-hidden','true');
        const sweep=element('span','case-light-sweep');
        glint.append(sweep);
        node.append(glint);
        const flash=sweep.animate(
          [{transform:'translateX(-180%) rotate(-16deg)',opacity:0},
           {opacity:.55,offset:.35},
           {transform:'translateX(230%) rotate(-16deg)',opacity:0}],
          {duration:850,delay:delay+90,easing:'cubic-bezier(.25,.65,.3,1)'}
        );
        flash.onfinish=()=>glint.remove();
      }else if(node.matches('.sc-story')){
        reveal(node.querySelector('img'),{clipPath:'inset(12% 0 88%)',transform:'scale(.96)'});
        reveal(node.children[1],{opacity:0,transform:'translateY(24px)'},130);
      }else if(node.matches('.sc-message')){
        const track=node.parentElement;
        const x=node.getBoundingClientRect().left-track.getBoundingClientRect().left;
        const delay=Math.min(120,Math.max(0,Math.round(x/Math.max(1,node.offsetWidth))*55));
        node.animate([{translate:'18px 0'},{translate:'0 0'}],
          {duration:650,delay,fill:'backwards',easing:'cubic-bezier(.16,1,.3,1)'});
        node.querySelector('img')?.animate([{opacity:.7},{opacity:1}],
          {duration:540,delay,fill:'backwards',easing:'ease-out'});
        node.querySelector('strong')?.animate([{opacity:0,translate:'8px 0'},{opacity:1,translate:'0 0'}],
          {duration:450,delay:delay+100,fill:'backwards',easing:'ease-out'});

      }else if(node.matches('.sc-feature')){
        node.querySelectorAll('#award-nav button').forEach((card,i)=>
          reveal(card,{opacity:0,transform:'translate(36px,22px) rotate(4deg)'},i*85));
      }else reveal(node,{opacity:0,transform:'translateY(32px)'});
    }
  },{threshold:.07});
  document.querySelectorAll('.sc-story,.sc-feature,.sc-message,.ab-head,.sc-case').forEach(el=>observer.observe(el));
  if(!isProject)new MutationObserver(records=>{
    for(const record of records)record.addedNodes.forEach(el=>observer.observe(el));
  }).observe($('#cases'),{childList:true});
  function split(){
    const p=Math.min(1,scrollY/hero.offsetHeight);
    hero.style.setProperty('--split',Math.min(155,innerWidth*.08)*p+'px');
  }
  addEventListener('scroll',split,{passive:true});
  split();
}
