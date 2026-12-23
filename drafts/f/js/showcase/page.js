import {EASE} from '../ease.js';   // 등장 이징 공용(EASE.out = CSS --ease-out)
import {thanksVideos} from './thanks-videos.js';
import {externalAwards} from './award-data.js';
import {enableHoverPreview} from './hover-preview.js';
import {youtubeAds} from './youtube-ads.js';
import {campaigns, awards, thanks, collaborations} from './data.js';

const $ = selector => document.querySelector(selector);
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const narrowPager = matchMedia('(max-width: 480px)');
const hero = $('.sc-hero');
const player = $('#sc-player');
const video = player.querySelector('video');
const isProject = $('main').dataset.page==='projects';
// 자동 재생 정지 상태(js/autoplay-toggle.js · WCAG 2.2.2): html[data-motion=paused] + 'upick:autoplay' 이벤트
const autoplayPaused=()=>document.documentElement.dataset.motion==='paused';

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

// YouTube 썸네일: 모바일(≤767px, 표시 폭 약 350px)은 1280px maxres 대신 640px sddefault.
// sddefault는 4:3(위아래 검은 띠)이지만 16:9 상자에 object-fit:cover면 띠가 정확히 잘려 나간다.
const ytSmall=matchMedia('(max-width:767px)').matches;
function ytPoster(url){return ytSmall&&url?url.replace('/maxresdefault.jpg','/sddefault.jpg'):url}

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
  photo.src=ytPoster(item.poster);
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
  import('./portfolio-hero.js').then(m=>m.mountPortfolioHero());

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
  const featured={id:'dnXXkReib34',artist:'유픽 대표 광고 영상',location:'',poster:ytPoster('https://i.ytimg.com/vi/dnXXkReib34/maxresdefault.jpg')};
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
    let featureInView=false;
    const observer=new IntersectionObserver(([entry])=>{
      featureInView=entry.isIntersecting;
      if(entry.isIntersecting&&!autoplayPaused()){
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
    // 자동 재생 멈춤이면 자동 재생 영상(iframe)을 내리고 포스터만, 재생이면 화면 안일 때 다시 붙인다
    document.addEventListener('upick:autoplay',()=>{
      if(autoplayPaused()&&frame.isConnected){frame.remove();frame.removeAttribute('src')}
      else if(!autoplayPaused()&&featureInView&&!frame.isConnected){
        frame.src='https://www.youtube.com/embed/'+encodeURIComponent(featured.id)+
          '?autoplay=1&mute=1&playsinline=1&loop=1&playlist='+encodeURIComponent(featured.id);
        screen.append(frame);
      }
    });
  }
  // 분류는 전체·한국·글로벌 3개. 데이터의 country가 '한국'이면 한국, 그 외 국가(미국·일본 등)는 모두 글로벌.
  const regionOf=item=>item.country==='한국'?'한국':'글로벌';
  const countries=['전체','한국','글로벌'];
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
  narrowPager.addEventListener('change',()=>filter(currentPage));
  function filter(page=1){
    currentPage=page;
    const term=search.value.trim().toLowerCase();
    const items=cases.filter(item=>(selected==='전체'||regionOf(item)===selected)
      && [item.title,item.artist,item.country,item.location].join(' ').toLowerCase().includes(term));
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===selected)));
    $('#count').textContent=items.length?'총 '+items.length+'건':'검색 결과가 없습니다. 다른 검색어나 분류를 선택해 주세요.';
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
      ($('.sc-tools')||$('#count')).scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
      nav.querySelector('[aria-current="page"]')?.focus({preventScroll:true});
    }
    const prev=element('button',null,'‹');
    prev.setAttribute('aria-label','이전 페이지');
    prev.disabled=currentPage===1;
    prev.onclick=()=>go(currentPage-1);
    nav.append(prev);
    // ≤480: 한 줄 유지 — 처음·현재·끝(+맨 앞/뒤 쪽에선 바로 옆 1개)만
    const visiblePages=narrowPager.matches
      ? new Set([1,currentPage,pageCount,...(currentPage<=2?[2]:[]),...(currentPage>=pageCount-1?[pageCount-1]:[])])
      : new Set([1,pageCount,currentPage-1,currentPage,currentPage+1]);
    if(!narrowPager.matches&&currentPage<=3)for(let n=2;n<=4;n++)visiblePages.add(n);
    if(!narrowPager.matches&&currentPage>=pageCount-2)for(let n=pageCount-3;n<pageCount;n++)visiblePages.add(n);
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
  const entries=[...externalAwards].sort((a,b)=>b.sortDate.localeCompare(a.sortDate));
  const awardPrev=$('[data-award-prev]'), awardNext=$('[data-award-next]');
  const awardViewport=awardGrid?.closest('.award-carousel__viewport');
  const awardMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const awardVisibleCount=()=>window.matchMedia('(max-width:980px)').matches?2:4;
  let awardIndex=0;
  let awardVisible=awardVisibleCount(),awardBusy=false,awardRunId=0;
  const awardQueue=[];
  function createAwardCard(award,index){
    const card=element('a','award-card');
    card.href='award-detail.html?id='+encodeURIComponent(award.id);
    card.setAttribute('aria-label',award.name+' 상세 정보 보기');
    const poster=element('span','award-card__poster');
    if(award.poster){
      // lazy: 첫 화면 아래 섹션이라 화면 근처에 올 때 받는다(가까우면 브라우저가 미리 받음). width/height = 2:3 상자 비율 예약
      const image=element('img');image.src=award.poster;image.alt='';image.width=400;image.height=600;
      image.loading='lazy';image.decoding='async';poster.append(image);
    }else{
      poster.append(element('span','award-card__placeholder','POSTER'));
      poster.dataset.tone=String(index%3+1);
    }
    poster.append(element('span','award-card__arrow','→'));   // 화살표 규칙(F-R3 R3-3): → 사이트 안 / ↗ 새 탭 외부 / ↓ 같은 페이지 아래
    const info=element('span','award-card__info');
    info.append(element('strong',null,award.name),
      element('span','award-card__label','투표 기간'),element('span','award-card__period',award.year+'년 · '+award.period.replace(/(\d+월) (\d+일)/g,'$1\u00a0$2'))   /* 날짜 덩어리(11월 19일) 안에서는 줄바꿈 금지 — 좁은 폭에서 '일'만 떨어지던 것 */);
    card.append(poster,info);
    return card;
  }
  function fillAwards(){
    if(!awardGrid||!entries.length)return;
    awardGrid.style.transition='none';
    awardGrid.style.transform='translate3d(0,0,0)';
    awardGrid.replaceChildren();
    awardVisible=awardVisibleCount();
    for(let offset=0;offset<Math.min(awardVisible+1,entries.length);offset++){
      const index=(awardIndex+offset)%entries.length;
      awardGrid.append(createAwardCard(entries[index],index));
    }
    awardGrid.setAttribute('aria-label',`${awardVisible}개 시상식 투표 사례, 총 ${entries.length}개`);
    awardGrid.getBoundingClientRect();
    awardGrid.style.transition='';
  }
  function awardStep(){
    const card=awardGrid?.firstElementChild;
    if(!card)return 0;
    return card.getBoundingClientRect().width+parseFloat(getComputedStyle(awardGrid).columnGap||'0');
  }
  function moveAwards(direction){
    if(!awardGrid||entries.length<=awardVisible)return;
    awardQueue.push(direction);
    runAwardMove();
  }
  function runAwardMove(){
    if(awardBusy||!awardQueue.length)return;
    const direction=awardQueue.shift();
    awardBusy=true;
    const runId=++awardRunId;
    const step=awardStep();
    awardGrid.style.transition='';
    awardGrid.getBoundingClientRect();
    let finish;
    const done=()=>{
      if(!awardBusy||runId!==awardRunId)return;
      awardGrid.removeEventListener('transitionend',finish);
      if(direction>0){
        awardGrid.firstElementChild?.remove();
        awardIndex=(awardIndex+1)%entries.length;
        const next=(awardIndex+awardVisible)%entries.length;
        awardGrid.append(createAwardCard(entries[next],next));
      }else{
        awardIndex=(awardIndex+entries.length-1)%entries.length;
      }
      awardGrid.style.transition='none';
      awardGrid.style.transform='translate3d(0,0,0)';
      awardGrid.setAttribute('aria-label',`${awardVisible}개 시상식 투표 사례, 총 ${entries.length}개`);
      awardGrid.getBoundingClientRect();
      awardGrid.style.transition='';
      awardBusy=false;
      if(awardQueue.length)window.requestAnimationFrame(runAwardMove);
    };
    if(direction>0){
      finish=(event)=>{if(event.target===awardGrid&&event.propertyName==='transform')done()};
      awardGrid.addEventListener('transitionend',finish);
      awardGrid.style.transform=`translate3d(${-step}px,0,0)`;
    }else{
      const previous=(awardIndex+entries.length-1)%entries.length;
      awardGrid.firstElementChild?.before(createAwardCard(entries[previous],previous));
      awardGrid.lastElementChild?.remove();
      awardGrid.style.transform=`translate3d(${-step}px,0,0)`;
      awardGrid.getBoundingClientRect();
      finish=(event)=>{if(event.target===awardGrid&&event.propertyName==='transform')done()};
      awardGrid.addEventListener('transitionend',finish);
      awardGrid.style.transform='translate3d(0,0,0)';
    }
    if(awardMotion.matches){
      finish?.({target:awardGrid,propertyName:'transform'});
      if(!finish)done();
    }else window.setTimeout(done,700);
  }
  awardPrev?.addEventListener('click',()=>moveAwards(-1));
  awardNext?.addEventListener('click',()=>moveAwards(1));
  fillAwards();
  let awardResizeTimer=0;
  window.addEventListener('resize',()=>{
    window.clearTimeout(awardResizeTimer);
    awardResizeTimer=window.setTimeout(()=>{if(awardVisible!==awardVisibleCount()){awardRunId++;awardBusy=false;awardQueue.length=0;fillAwards()}},120);
  },{passive:true});
  const track=$('#messages');
  const reduced=motion.matches;
  let active=0,autoTimer,inView=false,hovering=false,focused=false;
  const total=thanksVideos.length;
  // Thanks to 미리보기 페이드 인(F-R3 QA P3-3): 로드 중 검은 상자 대신 카드 썸네일이 먼저 보이고, iframe은 재생이 시작된 뒤에야 나타난다.
  // 재생 시작(첫 프레임)에 페이드 — 상태는 IFrame API 메시지(enablejsapi)로 받고, 메시지가 안 오면(차단 등) 로드 + 2.5s에 그냥 보인다.
  // (재생 + 3s까지 기다리면 시작 때 뜨는 제목 줄·로고도 피하지만, 7s 자동 넘김 안에서 영상이 1~2초만 보여 미리보기 의미가 없어져 택하지 않음)
  const PREVIEW_SHOW_AFTER_PLAY=150,PREVIEW_FALLBACK=2500;
  const previewShow=frame=>{clearTimeout(frame._showTimer);frame.classList.add('is-ready')};
  function watchPreview(frame){
    frame.addEventListener('load',()=>{
      frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id:1,channel:'widget'}),'https://www.youtube.com');
      frame._showTimer=setTimeout(()=>previewShow(frame),PREVIEW_FALLBACK);
    },{once:true});
  }
  window.addEventListener('message',event=>{
    if(event.origin!=='https://www.youtube.com')return;
    const frame=[...track.querySelectorAll('iframe.thanks-preview:not(.is-ready)')].find(f=>f.contentWindow===event.source);
    if(!frame||frame._playing)return;
    let data;try{data=typeof event.data==='string'?JSON.parse(event.data):event.data}catch{return}
    if(data?.info?.playerState===1){frame._playing=true;clearTimeout(frame._showTimer);frame._showTimer=setTimeout(()=>previewShow(frame),PREVIEW_SHOW_AFTER_PLAY)}
  });
  function renderThanks(animate=false){
    const cards=[-1,0,1].map(offset=>{
      const item=thanksVideos[(active+offset+total)%total];
      const card=media(item,'sc-message');
      card.append(element('strong',null,item.title));
      if(offset===0){
        card.classList.add('is-center');
        if(inView&&!reduced&&!autoplayPaused()){
          const preview=element('iframe','thanks-preview');
          preview.title=item.title+' 미리보기';
          // 장식용 미리보기 — 키보드·보조기기에서 빼서 링크 안 인터랙티브 중첩을 없앤다(F-SUB-R1-QA #2)
          preview.tabIndex=-1;
          preview.setAttribute('aria-hidden','true');
          preview.inert=true; // tabindex=-1만으론 플레이어 내부 버튼까지 막지 못하는 브라우저가 있어 함께
          preview.allow='autoplay; encrypted-media';
          preview.referrerPolicy='strict-origin-when-cross-origin';
          // 플레이어 UI 최소화(F-R3 QA P3-3): 관련 영상 같은 채널만(rel=0)·주석 끔·전체화면 버튼 끔·한 곡 반복(끝 화면 추천 썸네일 방지)
          const params=new URLSearchParams({autoplay:1,mute:1,controls:0,playsinline:1,disablekb:1,rel:0,iv_load_policy:3,modestbranding:1,fs:0,loop:1,playlist:item.id,enablejsapi:1,origin:location.origin});
          preview.src='https://www.youtube.com/embed/'+item.id+'?'+params;
          watchPreview(preview);
          card.append(preview);
        }
      }
      if(animate&&!reduced){
        card.animate([{opacity:.55,translate:'10px 0'},{opacity:offset===0?1:.75,translate:'0 0'}],
          {duration:480,delay:(offset+1)*45,fill:'backwards',easing:'cubic-bezier(.16,1,.3,1)'});
      }
      return card;
    });
    track.replaceChildren(...cards);
  }
  function move(dir){
    if(!total)return;
    active=(active+dir+total)%total;
    renderThanks(true);
  }
  arrows($('#thanks-nav'),'감사 인사',move);
  track.addEventListener('pointerenter',()=>{hovering=true});
  track.addEventListener('pointerleave',()=>{hovering=false});
  track.addEventListener('focusin',()=>{focused=true});
  track.addEventListener('focusout',event=>{focused=track.contains(event.relatedTarget)});
  const visibility=new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    clearInterval(autoTimer);
    renderThanks();
    if(inView&&!reduced)autoTimer=setInterval(()=>{
      if(!hovering&&!focused&&!document.hidden&&!autoplayPaused())move(1);
    },7000);
  },{threshold:.25});
  if(total){renderThanks();visibility.observe(track)}
  document.addEventListener('upick:autoplay',()=>{if(total&&inView)renderThanks()});   // 미리보기 영상 내리기/다시 붙이기

  for(const item of collaborations){
    const row=element('a','sc-story sc-story--folder');
    row.href='award-detail.html?type=collab&id='+encodeURIComponent(item.id);
    row.setAttribute('aria-label',item.title+' 프로젝트 상세 페이지 보기');
    const copy=element('div','sc-folder-copy');
    copy.append(element('small',null,'Collaboration Marketing'),element('h3',null,item.title));
    if(item.album)copy.append(element('p','sc-folder-album',item.album));
    if(item.period){const period=element('p','sc-folder-period');period.append(element('span',null,'기간'),' '+item.period);copy.append(period)}
    if(item.text)copy.append(element('p',null,item.text));
    copy.append(element('span','ab-chip','프로젝트 자세히 보기 →'));
    const cover=element('div','sc-story-art sc-folder-cover');
    if(item.poster){const image=element('img');image.src=item.poster;image.alt='';cover.append(image)}
    cover.append(element('span','sc-folder-mark','PROJECT IMAGE'),element('strong',null,item.title),element('span',null,'UPICK PROJECT ARCHIVE'));
    row.append(cover,copy);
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
      // 필터·검색·페이지 이동으로 이미 DOM에서 빠진 카드의 늦은 콜백은 건너뜀(parentElement null 방지)
      if(!node.isConnected)continue;
      // el이 없을 수 있음(폴더형 카드 등) → null-safe
      const reveal=(el,from,delay=0)=>el?.animate([from,{opacity:1,transform:'none',clipPath:'inset(0%)'}],
        {duration:900,delay,fill:'backwards',easing:EASE.out});
      if(node.matches('.sc-case')){
        const delay=matchMedia('(min-width:768px)').matches
          ? ([...node.parentElement.children].indexOf(node)%2)*90 : 0;
        node.animate([{opacity:0,transform:'translateY(8px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:620,delay,fill:'backwards',easing:EASE.out});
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
        // 폴더형 카드(Heart of Woman)는 <img> 대신 커버 div — 같은 clip 리빌을 준다
        reveal(node.querySelector('img, .sc-folder-cover'),{clipPath:'inset(12% 0 88%)',transform:'scale(.96)'});
        reveal(node.children[1],{opacity:0,transform:'translateY(24px)'},130);
      }else if(node.matches('.sc-message')){
        const track=node.parentElement;
        const x=node.getBoundingClientRect().left-track.getBoundingClientRect().left;
        const delay=Math.min(120,Math.max(0,Math.round(x/Math.max(1,node.offsetWidth))*55));
        node.animate([{translate:'18px 0'},{translate:'0 0'}],
          {duration:650,delay,fill:'backwards',easing:EASE.out});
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
  document.querySelectorAll('.sc-story,.sc-feature,.ab-head,.sc-case').forEach(el=>observer.observe(el));
  if(!isProject)new MutationObserver(records=>{
    for(const record of records){
      record.removedNodes.forEach(el=>el.nodeType===1&&observer.unobserve(el));   // 다시 그리기 전 카드 관찰 해제
      record.addedNodes.forEach(el=>el.nodeType===1&&observer.observe(el));
    }
  }).observe($('#cases'),{childList:true});
  function split(){
    const p=Math.min(1,scrollY/hero.offsetHeight);
    hero.style.setProperty('--split',Math.min(155,innerWidth*.08)*p+'px');
  }
  addEventListener('scroll',split,{passive:true});
  split();
}
