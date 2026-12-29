import {thanksVideos} from './thanks-videos.js';
import {externalAwards} from './award-data.js';
import {youtubeAds} from './youtube-ads.js';
import {campaigns, awards, thanks, collaborations} from './data.js';
// 꾸밈 모듈(이징·호버 미리보기·목록 전환·등장·화면 밖 정지·포커스 보정)은 각각 import(): 하나를 못 받아도(네트워크·404) 목록은 그대로 그린다
const optional=path=>import(path).catch(()=>({}));
const [
  {EASE={}},   // 등장 이징 공용(EASE.out = CSS --ease-out)
  {enableHoverPreview=()=>{}},
  {swapList=(box,key,render)=>{const after=render();if(typeof after==='function')after();}},   // 필터·검색·페이지 넘김의 목록 교체 전환(vote와 공용). 없으면 바로 교체
  {revealCards=()=>{},revealGroup=()=>{}},   // 섹션 머리·카드 등장 공용
  {markOffscreen=()=>{}},   // 화면 밖 무한 장식 정지(.is-offscreen)
]=await Promise.all(['../ease.js','./hover-preview.js','../list-swap.js','../reveal.js','../inview.js','../focus.js'].map(optional));   // focus.js: Tab 중 포커스가 화면 밖에 머물지 않게

// 카드 투표 기간 = 상세와 같은 표기 "2025.12.26 – 2026.01.29"(해를 넘겨도 시작 연도가 분명하다). 줄바꿈은 – 뒤에서만
const votePeriod=award=>award.voteStart
  ?[award.voteStart,award.voteEnd].map(day=>day.replaceAll('-','.')).join('\u00a0– ')
  :award.year+'년 · '+award.period;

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
  video.play().catch(()=>{ /* 기본 컨트롤 유지 */ });
}
$('.sc-close').onclick=()=>player.close();
player.onclose=()=>{video.pause();video.removeAttribute('src');video.load()};
player.onclick=e=>{if(e.target===player)player.close()};

// YouTube 썸네일: 모바일(≤767px, 표시 폭 약 350px)은 1280px maxres 대신 640px sddefault.
// sddefault는 4:3(위아래 검은 띠)이지만 16:9 상자에 object-fit:cover면 띠가 정확히 잘려 나간다.
const ytSmall=matchMedia('(max-width:767px)').matches;
function ytPoster(url){return ytSmall&&url?url.replace('/maxresdefault.jpg','/sddefault.jpg'):url}

// 아카이브 카드 제목은 표시용으로만 정리(데이터·검색·aria-label은 원문).
//   원문 3형태 — 'UPICK 캠페인 │ 아티스트 │ 장소' · '[ UPICK 캠페인 ] 아티스트 │ 장소' · '[ … ] 아티스트ㅣ장소'(한글 모음 ㅣ를 구분자로 씀).
//   → 아티스트(굵게) + 캠페인 한 줄. 장소는 아래 메타 줄(country · location)에 이미 있어 뺀다. 구분자 없는 제목은 앞 'UPICK'만 떼고 그대로
const TITLE_SEP=/\s*[|│｜ㅣ]\s*/;
function caseTitle(item){
  const raw=(item.title||item.artist||'').trim();
  const clean=t=>t.replace(/^UPICK\b\s*/i,'').replace(/["“”]/g,'').replace(/\s+/g,' ').trim();
  let campaign='',rest=raw;
  const br=raw.match(/^\[\s*([^\]]*?)\s*\]\s*(.*)$/);
  if(br){campaign=clean(br[1]);rest=br[2]}
  const segs=rest.split(TITLE_SEP).filter(Boolean);
  let artist='';
  if(br)artist=segs[0]||'';
  else if(segs.length>=3){campaign=clean(segs[0]);artist=segs[1]}
  else if(segs.length===2){campaign=clean(segs[0]);artist=segs[1]}
  // 데이터의 artist가 깨끗하면(대괄호 없음) 그 값을 우선 — 제목 안 표기 흔들림(공백·대소문자)을 피한다
  if(item.artist&&!item.artist.includes('['))artist=item.artist;
  if(!artist)return{artist:clean(raw)||raw,campaign:''};
  return{artist:artist.trim(),campaign};
}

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
    image.loading='lazy';image.decoding='async';   // 히어로 아래 — 첫 화면 릴 썸네일(LCP)과 대역폭을 나누지 않게
    image.src=featured.poster;
    image.onerror=()=>{image.onerror=null;image.src='https://i.ytimg.com/vi/dnXXkReib34/hqdefault.jpg'};
    image.alt=featured.artist;
    const frame=element('iframe');
    frame.title=featured.artist+' 대표 영상';
    frame.allow='autoplay; encrypted-media; fullscreen';
    frame.referrerPolicy='strict-origin-when-cross-origin';
    // 음소거 자동 반복 = 장식 영상(볼 길은 아래 'YouTube에서 보기' 링크). Tab이 플레이어 안 컨트롤을 돌지 않게 — Thanks 미리보기와 같이
    frame.tabIndex=-1;frame.setAttribute('aria-hidden','true');frame.inert=true;
    let featureInView=false;
    // 재생이 시작돼야 영상을 보인다(그 전엔 유튜브의 검은 로딩 화면 대신 광고 이미지). 신호가 안 오면 로드 + 2.5s에 보인다
    let readyTimer=0;
    frame.addEventListener('load',()=>{
      if(!frame.isConnected)return;
      frame.contentWindow?.postMessage(JSON.stringify({event:'listening',id:1,channel:'widget'}),'https://www.youtube.com');
      clearTimeout(readyTimer);
      readyTimer=setTimeout(()=>frame.classList.add('is-ready'),2500);
    });
    window.addEventListener('message',event=>{
      if(event.origin!=='https://www.youtube.com'||!frame.isConnected||event.source!==frame.contentWindow)return;
      let data;try{data=typeof event.data==='string'?JSON.parse(event.data):event.data}catch{return}
      if(data?.info?.playerState===1){clearTimeout(readyTimer);frame.classList.add('is-ready')}
    });
    const resetFrame=()=>{clearTimeout(readyTimer);frame.classList.remove('is-ready');frame.remove();frame.removeAttribute('src')};
    const observer=new IntersectionObserver(([entry])=>{
      featureInView=entry.isIntersecting;
      if(entry.isIntersecting&&!autoplayPaused()){
        if(!frame.isConnected){
          frame.src='https://www.youtube.com/embed/'+encodeURIComponent(featured.id)+
            '?autoplay=1&mute=1&playsinline=1&loop=1&playlist='+encodeURIComponent(featured.id)+'&enablejsapi=1&origin='+encodeURIComponent(location.origin);
          screen.append(frame);
        }
      }else if(frame.isConnected){
        resetFrame();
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
      if(autoplayPaused()&&frame.isConnected)resetFrame();
      else if(!autoplayPaused()&&featureInView&&!frame.isConnected){
        frame.src='https://www.youtube.com/embed/'+encodeURIComponent(featured.id)+
          '?autoplay=1&mute=1&playsinline=1&loop=1&playlist='+encodeURIComponent(featured.id)+'&enablejsapi=1&origin='+encodeURIComponent(location.origin);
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
  let navSeq=0;   // 뒤늦게 도는 번호 줄 정리가 새 선택의 번호 줄을 지우지 않게
  narrowPager.addEventListener('change',()=>filter(currentPage));
  function filter(page=1,wait=0){
    currentPage=page;
    const term=search.value.trim().toLowerCase();
    const items=cases.filter(item=>(selected==='전체'||regionOf(item)===selected)
      && [item.title,item.artist,item.country,item.location].join(' ').toLowerCase().includes(term));
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===selected)));
    const countText=items.length?'총 '+items.length+'건':'검색 결과가 없습니다. 다른 검색어나 분류를 선택해 주세요.';
    const count=$('#count'),nav=$('#case-pagination'),grid=$('#cases');
    const start=(currentPage-1)*pageSize;
    const pageItems=items.slice(start,start+pageSize);
    const pageCount=Math.ceil(items.length/pageSize);
    // 건수·선택 표시·쪽 번호는 바로 바꾼다. 자리를 차지하는 것(결과 없음의 건수 줄 접기·번호 줄 감추기)은 카드와 같은 순간에
    // → 건수 줄만 먼저 사라지거나 아래가 두 번 들썩이지 않게(번호 줄은 그 사이 투명하게만)
    if(items.length)count.textContent=countText;
    nav.style.visibility=pageCount<2?'hidden':'';
    const seq=++navSeq;
    const caseCard=item=>{
      const card=media(item,'sc-case',true);
      if(grid.classList.contains('rv-quick'))card.querySelector('img').loading='eager';   // 갈아 끼울 땐 바로 받는다
      enableHoverPreview(card,item);
      const info=element('span','sc-info');
      const {artist,campaign}=caseTitle(item);
      info.append(element('strong',null,artist));
      if(campaign)info.append(element('span','sc-info__camp',campaign));
      info.append(element('span',null,item.country+' · '+item.location));
      if(item.title)card.title=item.title;   // 원문 제목은 툴팁으로 그대로(검색도 원문 기준)
      card.append(info);
      return card;
    };
    const query=search.value.trim();
    const key=items.length?'c:'+pageItems.map(item=>cases.indexOf(item)).join():'e:'+selected+':'+query;
    // 옛 카드가 흐려지는 동안 새 사진을 미리 받아 둔다(교체 순간 빈 칸이 덜 보이게)
    // 첫 그리기(seq 1)는 카드 img가 lazy로 알아서 받는다 — 여기서 미리 받으면 화면 밖 9장(모바일 sddefault ≈ 600KB)이 히어로 썸네일(LCP)과 겹쳤다
    if(items.length&&seq>1)pageItems.forEach(item=>{new Image().src=ytPoster(item.poster)});
    swapList(grid,key,()=>{
      grid.replaceChildren(...(items.length?pageItems.map(caseCard):[emptyState(query)]));
      count.classList.toggle('sr-only',!items.length);   // 결과 없음 = 아래 빈 상태 블록이 보이는 안내, 이 줄은 낭독(aria-live)만
      count.textContent=countText;
      if(pageCount>1){nav.hidden=false;return}
      return ()=>{   // 번호 줄 접기는 높이를 놓는 순간에 함께(두 번 들썩이지 않게)
        if(seq!==navSeq)return;
        nav.replaceChildren();nav.hidden=true;nav.style.visibility='';
      };
    },{wait,instant:!items.length&&!!grid.querySelector('.sc-empty')});   // 빈 결과 → 빈 결과는 문장만 바꾼다
    if(pageCount<2)return;
    nav.replaceChildren();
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
  // 검색 결과 없음 — 칩은 실제 동작(검색어 지우기 · 분류까지 전체로)만.
  // 빈 상태 한 벌 = 한 줄 문장 + 필요한 칩(vote .vote-empty · 시상식 상세 .ad-note와 같은 모양). 큰 그림·예약 높이 없음
  function emptyState(term){
    const box=element('div','sc-empty');
    const actions=element('div','sc-empty__actions');
    const chip=(label,run)=>{const b=element('button','ab-chip',label);b.type='button';b.onclick=run;return b};
    if(term)actions.append(chip('검색어 지우기',()=>{search.value='';filter();search.focus()}));
    if(selected!=='전체')actions.append(chip('전체 보기',()=>{selected='전체';search.value='';filter();buttons[0].focus()}));
    box.append(
      element('p','sc-empty__title',(term?'“'+term+'” 검색 결과가 없어요.':'이 분류에는 아직 사례가 없어요.')+' 다른 아티스트 이름이나 분류로 찾아보세요.'),
      actions);
    return box;
  }
  search.oninput=()=>filter(1,220);   // 글자마다 깜빡이지 않게: 입력이 잠잠해진 뒤 한 번 전환(건수는 바로)
  filter();
}

// 데이터 0건인 섹션: 제목만 남은 띠 대신 섹션째 숨기고, 이 섹션을 가리키는 바로가기 칩·사이드 레일 항목도 뺀다
// (레일은 subpage.js가 먼저 그림 — 남은 항목이 1개 이하면 레일째 뺀다. 히어로 티켓은 project-mix.js가 숨은 섹션을 건너뜀)
function hideEmptySection(id){
  const section=document.getElementById(id);
  if(!section)return;
  section.hidden=true;
  document.querySelectorAll(`a[href="#${id}"]:not(.mix-ticket)`).forEach(link=>(link.closest('li')||link).remove());
  const rail=document.querySelector('.sub-rail');
  if(rail&&rail.querySelectorAll('li').length<2)rail.remove();
}

function projects(){
  import('./project-mix.js').then(({mountMix})=>mountMix());
  markOffscreen(document.querySelector('.project-mix'));   // 히어로 디스크 회전·티켓 둥실은 화면 밖이면 정지(모바일, css/showcase.css)
  const awardGrid=$('#award-projects');
  const entries=[...externalAwards].sort((a,b)=>b.sortDate.localeCompare(a.sortDate));
  const awardViewport=awardGrid?.closest('.award-carousel__viewport');
  const awardRoot=awardViewport?.closest('.award-carousel');
  const awardMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  // ── 시상식 줄 = 메인 광고 릴(.c-reel, js/reel.js)과 같은 연속 마퀴(멈춤 버튼 없음)
  // 원본 한 벌 + 복제 한 벌(aria-hidden · tabindex -1 — c-reel과 달리 inert는 안 씀: 화면에 반쯤은 복제 카드라 눌러서 상세로 가야 한다).
  // 넘칠 때만 흐른다(한 벌이 뷰포트 안에 다 들어가면 복제 없이 정적). 저감 모드 = 복제 없이 정적 가로 스크롤 목록.
  // 데스크톱: CSS 애니메이션(award-loop) — 호버·키보드 포커스·화면 밖·html[data-motion=paused]에서 멈춤(c-reel과 같은 조건)
  // 모바일(≤767 · 휴대폰 가로): 네이티브 가로 스크롤 위에서 scrollLeft를
  //   rAF로 조금씩 민다 — 손가락이 닿으면 즉시 멈추고, 손을 떼고 스크롤(관성)이 멎은 뒤 그 자리부터 이어 흐른다(스와이프와 충돌 없음)
  const awardSwipe=window.matchMedia('(max-width:767px), (pointer:coarse) and (max-height:500px)');
  // 속도 = c-reel 체감(55s에 7장 루프 → 1440 ≈ 51px/s · 1920 ≈ 68px/s, 폭에 비례) · 좁은 폭은 하한 40px/s(390에서 카드 한 장 ≈ 4초)
  const awardSpeed=()=>Math.max(40,window.innerWidth*.0353);
  const AWARD_HOLD_MS=900;   // 모바일: 손 뗀 뒤·사용자 스크롤이 멎은 뒤 다시 흐르기까지
  let awardLoop=0,awardInView=false,awardHover=false,awardTouch=false,awardHoldUntil=0;
  let awardRaf=0,awardLast=0,awardPos=0,awardSet=-1;
  function createAwardCard(award,index,duplicate=false){
    const card=element('a','award-card');
    card.href='award-detail.html?id='+encodeURIComponent(award.id);
    if(duplicate){card.setAttribute('aria-hidden','true');card.tabIndex=-1}   // 루프용 복제: 낭독·Tab에서 빠지고 클릭은 된다
    else card.setAttribute('aria-label',award.name+' 상세 정보 보기');
    const poster=element('span','award-card__poster');
    if(award.poster){
      // lazy: 첫 화면 아래 섹션이라 화면 근처에 올 때 받는다(가까우면 브라우저가 미리 받음). width/height = 2:3 상자 비율 예약
      const image=element('img');image.src=award.poster;image.alt='';image.width=400;image.height=600;
      image.loading='lazy';image.decoding='async';poster.append(image);
    }else{
      poster.append(element('span','award-card__placeholder','POSTER'));
      poster.dataset.tone=String(index%3+1);
    }
    poster.append(element('span','award-card__arrow','→'));   // 화살표 규칙: → 사이트 안 / ↗ 새 탭 외부 / ↓ 같은 페이지 아래
    const info=element('span','award-card__info');
    info.append(element('strong',null,award.name),
      element('span','award-card__label','투표 기간'),element('span','award-card__period',votePeriod(award)));
    card.append(poster,info);
    return card;
  }
  if(!entries.length)hideEmptySection('awards');   // Thanks와 같은 빈 상태 처리
  // 한 벌을 그리고 실측해 넘칠 때만 복제를 붙인다(카드 수·폭·가로폰 높이 상한과 무관하게 같은 판단)
  function fillAwards(){
    if(!awardGrid||!entries.length)return;
    awardRoot.classList.remove('is-rolling');
    awardGrid.replaceChildren(...entries.map((award,index)=>createAwardCard(award,index)));
    awardViewport.scrollLeft=0;awardPos=0;awardSet=-1;awardLoop=0;
    const last=awardGrid.lastElementChild.getBoundingClientRect(),view=awardViewport.getBoundingClientRect();
    const padR=parseFloat(getComputedStyle(awardViewport).paddingRight)||0;
    const overflow=last.right>view.right-padR+1;
    awardGrid.setAttribute('aria-label',`시상식 투표 사례 ${entries.length}개`);
    if(overflow&&!awardMotion.matches){
      const addSet=()=>awardGrid.append(...entries.map((award,index)=>createAwardCard(award,index,true)));
      addSet();
      // 루프 거리 = 복제 첫 카드까지(= 한 벌 폭 + gap). CSS award-loop가 이 값만큼 민다
      awardLoop=awardGrid.children[entries.length].offsetLeft-awardGrid.firstElementChild.offsetLeft;
      // 흐르는 줄은 본문보다 넓게 펼쳐진다 → 한 벌이 화면보다 짧은 넓은 모니터에서도 빈칸이 없게 벌을 더 붙인다
      for(let sets=2;(sets-1)*awardLoop<document.documentElement.clientWidth;sets++)addSet();
      awardGrid.style.setProperty('--award-loop',awardLoop+'px');
      awardGrid.style.setProperty('--award-dur',(awardLoop/awardSpeed()).toFixed(2)+'s');
      awardRoot.classList.add('is-rolling');
    }
    syncAwards();
  }
  const awardFocused=()=>{
    const el=document.activeElement;
    return !!el&&awardRoot.contains(el)&&el.matches(':focus-visible');
  };
  // 모바일 흐름: 매 프레임 scrollLeft += 속도×dt. 남이(손가락·관성·포커스 스크롤) 움직였으면 그 자리부터 잇고, 한 루프를 지나면 같은 그림 자리로 되감는다
  function awardTick(now){
    awardRaf=requestAnimationFrame(awardTick);
    const dt=Math.min(.05,(now-(awardLast||now))/1000);awardLast=now;
    const v=awardViewport,cur=v.scrollLeft;
    if(awardSet>=0&&Math.abs(cur-awardSet)>1.5){awardPos=cur;awardHoldUntil=now+AWARD_HOLD_MS}
    if(awardTouch||now<awardHoldUntil||awardHover||awardFocused()){awardPos=cur;awardSet=cur;return}
    awardPos+=awardSpeed()*dt;
    if(awardPos>=awardLoop)awardPos-=awardLoop;
    v.scrollLeft=awardPos;awardSet=v.scrollLeft;   // iOS는 정수로 반올림 — 누적은 awardPos(실수)로
  }
  function syncAwards(){
    if(!awardRoot)return;
    const rolling=awardRoot.classList.contains('is-rolling');
    awardRoot.classList.toggle('is-paused',awardHover||awardFocused()||document.hidden);   // 데스크톱 CSS 애니메이션 정지(호버·포커스·탭 숨김 — 화면 밖은 .is-offscreen)
    const drift=rolling&&awardSwipe.matches&&awardInView&&!document.hidden&&!autoplayPaused()&&!awardMotion.matches;
    if(drift&&!awardRaf){awardLast=0;awardSet=-1;awardRaf=requestAnimationFrame(awardTick)}
    else if(!drift&&awardRaf){cancelAnimationFrame(awardRaf);awardRaf=0}
  }
  // 키보드 포커스(데스크톱): c-reel reveal과 같은 방식 — 마퀴를 멈추고, 포커스 카드가 잘려 있으면 애니메이션 진행 위치를 옮겨 보이게
  function revealAward(card){
    const anim=awardGrid.getAnimations().find(a=>a.animationName==='award-loop');
    if(!anim||!awardLoop)return;   // 정적·모바일 = 기본 포커스 스크롤
    awardViewport.scrollLeft=0;   // overflow:hidden도 포커스 때 브라우저가 밀어 둔다 → 원위치(이동은 애니메이션이 맡음)
    const view=awardViewport.getBoundingClientRect(),box=card.getBoundingClientRect();
    if(box.left>=view.left&&box.right<=view.right)return;
    const target=(view.width-box.width)/2;
    const dist=Math.max(0,Math.min(card.offsetLeft-awardGrid.firstElementChild.offsetLeft-target,awardLoop-1));
    anim.currentTime=(dist/awardLoop)*anim.effect.getComputedTiming().duration;
  }
  if(awardRoot&&entries.length){
    fillAwards();
    awardViewport.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){awardHover=true;syncAwards()}});
    awardViewport.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){awardHover=false;syncAwards()}});
    awardViewport.addEventListener('touchstart',()=>{awardTouch=true},{passive:true});
    const awardRelease=()=>{awardTouch=false;awardHoldUntil=performance.now()+AWARD_HOLD_MS};
    awardViewport.addEventListener('touchend',awardRelease,{passive:true});
    awardViewport.addEventListener('touchcancel',awardRelease,{passive:true});
    awardRoot.addEventListener('focusin',e=>{
      syncAwards();
      const card=e.target.closest?.('.award-card');
      if(card)requestAnimationFrame(()=>{if(document.activeElement===card&&!awardSwipe.matches)revealAward(card)});
    });
    awardRoot.addEventListener('focusout',()=>window.setTimeout(syncAwards));   // 다음 포커스가 정해진 뒤 판단
    document.addEventListener('visibilitychange',syncAwards);
    document.addEventListener('upick:autoplay',syncAwards);
    new IntersectionObserver(([entry])=>{
      awardInView=entry.isIntersecting;
      awardRoot.classList.toggle('is-offscreen',!awardInView);   // 화면 밖 = CSS 애니메이션 정지(inview.js markOffscreen과 같은 여유 100px)
      syncAwards();
    },{rootMargin:'100px 0px'}).observe(awardViewport);
    let awardResizeTimer=0,awardWidth=window.innerWidth;
    window.addEventListener('resize',()=>{
      window.clearTimeout(awardResizeTimer);
      awardResizeTimer=window.setTimeout(()=>{if(window.innerWidth!==awardWidth){awardWidth=window.innerWidth;fillAwards()}},150);   // 폭이 바뀔 때만(모바일 주소창 높이 변화는 무시) 넘침·루프 거리·속도 다시
    },{passive:true});
    awardMotion.addEventListener('change',fillAwards);
    awardSwipe.addEventListener('change',fillAwards);
  }
  const track=$('#messages');
  const reduced=motion.matches;
  let active=0,autoTimer,inView=false,hovering=false,focused=false;
  const total=thanksVideos.length;
  // Thanks to 미리보기 페이드 인: 로드 중 검은 상자 대신 카드 썸네일이 먼저 보이고, iframe은 재생이 시작된 뒤에야 나타난다.
  // 재생 시작(첫 프레임)에 페이드 — 상태는 IFrame API 메시지(enablejsapi)로 받고, 메시지가 안 오면(차단 등) 로드 + 2.5s에 그냥 보인다.
  // (더 늦추면 시작 화면의 제목 줄·로고는 피하지만 7s 자동 넘김 안에서 영상이 거의 안 보인다)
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
  // 데이터 개수에 맞춘 자리: 3개 이상 = 이전·가운데·다음 / 2개 = 가운데·다음 / 1개 = 가운데만
  // (같은 영상이 여러 번 그려지지 않게). 레이아웃은 data-count로 CSS가 받는다
  const thanksOffsets=total>=3?[-1,0,1]:total===2?[0,1]:total?[0]:[];   // 0개 = [] → data-count "0"(섹션은 아래에서 숨김)
  track.dataset.count=String(thanksOffsets.length);
  // 카드(링크)는 넘길 때만 새로 그리고, 화면 진입/이탈·자동재생 토글은 가운데 카드의 미리보기 iframe만 붙였다 뗀다
  // (카드를 다시 그리면 카드에 있던 키보드 포커스가 body로 빠진다)
  function syncPreview(){
    const center=track.querySelector('.sc-message.is-center');
    if(!center)return;
    const current=center.querySelector('iframe.thanks-preview');
    const want=inView&&!reduced&&!autoplayPaused();
    if(!want){if(current){clearTimeout(current._showTimer);current.remove()}return}
    if(current)return;
    const item=thanksVideos[active];
    const preview=element('iframe','thanks-preview');
    preview.title=item.title+' 미리보기';
    // 장식용 미리보기 — 키보드·보조기기에서 빼서 링크 안 인터랙티브 중첩을 없앤다
    preview.tabIndex=-1;
    preview.setAttribute('aria-hidden','true');
    preview.inert=true; // tabindex=-1만으론 플레이어 내부 버튼까지 막지 못하는 브라우저가 있어 함께
    preview.allow='autoplay; encrypted-media';
    preview.referrerPolicy='strict-origin-when-cross-origin';
    // 플레이어 UI 최소화: 관련 영상 같은 채널만(rel=0)·주석 끔·전체화면 버튼 끔·한 곡 반복(끝 화면 추천 썸네일 방지)
    const params=new URLSearchParams({autoplay:1,mute:1,controls:0,playsinline:1,disablekb:1,rel:0,iv_load_policy:3,modestbranding:1,fs:0,loop:1,playlist:item.id,enablejsapi:1,origin:location.origin});
    preview.src='https://www.youtube.com/embed/'+item.id+'?'+params;
    watchPreview(preview);
    center.append(preview);
  }
  function renderThanks(animate=false){
    const cards=thanksOffsets.map(offset=>{
      const item=thanksVideos[(active+offset+total)%total];
      const card=media(item,'sc-message');
      card.append(element('strong',null,item.title));
      if(offset===0)card.classList.add('is-center');
      if(animate&&!reduced){
        card.animate([{opacity:.55,translate:'10px 0'},{opacity:offset===0?1:.75,translate:'0 0'}],
          {duration:480,delay:(offset+1)*45,fill:'backwards',easing:'cubic-bezier(.16,1,.3,1)'});
      }
      return card;
    });
    const hadFocus=track.contains(document.activeElement);
    track.replaceChildren(...cards);
    if(hadFocus)track.querySelector('.is-center')?.focus({preventScroll:true});   // 넘김 중에도 포커스가 body로 빠지지 않게
    syncPreview();
  }
  function move(dir){
    if(total<2)return;
    active=(active+dir+total)%total;
    renderThanks(true);
  }
  if(total>1)arrows($('#thanks-nav'),'감사 인사',move);   // 넘길 게 없으면 화살표 줄을 만들지 않음(빈 칸이 :empty로 접힘)
  else if(!total)hideEmptySection('thanks');
  track.addEventListener('pointerenter',()=>{hovering=true});
  track.addEventListener('pointerleave',()=>{hovering=false});
  track.addEventListener('focusin',()=>{focused=true});
  track.addEventListener('focusout',event=>{focused=track.contains(event.relatedTarget)});
  const visibility=new IntersectionObserver(([entry])=>{
    inView=entry.isIntersecting;
    clearInterval(autoTimer);
    syncPreview();   // 카드는 그대로(포커스 유지) — 미리보기만
    if(inView&&!reduced&&total>1)autoTimer=setInterval(()=>{
      if(!hovering&&!focused&&!document.hidden&&!autoplayPaused())move(1);
    },7000);
  },{threshold:.25});
  if(total){renderThanks();visibility.observe(track)}
  document.addEventListener('upick:autoplay',()=>{if(total)syncPreview()});   // 미리보기 영상 내리기/다시 붙이기

  if(!collaborations.length)hideEmptySection('collab');   // 빈 상태 처리
  for(const item of collaborations){
    // 상세 페이지 없음: 이미지 + 제목·앨범·기간만, 링크 아님
    const row=element('article','sc-story sc-story--folder');
    const copy=element('div','sc-folder-copy');
    copy.append(element('small',null,'Collaboration Marketing'),element('h3',null,item.title));
    if(item.album)copy.append(element('p','sc-folder-album',item.album));
    if(item.period){const period=element('p','sc-folder-period');period.append(element('span',null,'기간'),' '+item.period);copy.append(period)}
    if(item.text)copy.append(element('p',null,item.text));
    const cover=element('div','sc-story-art sc-folder-cover');
    // 이미지가 없을 때 = 데이터의 앨범명으로 조판한 '앨범 커버'(옆 글과 겹치니 낭독 제외)
    // 'THE 1st MINI ALBUM ETERNAL FADE' → 큰 글자 'ETERNAL FADE' + 작은 줄 'THE 1st MINI ALBUM'. 형식이 다르면 앨범명 통째로, 앨범이 없으면 그라데이션만
    const placeholder=()=>{
      cover.classList.remove('has-image');
      cover.setAttribute('aria-hidden','true');
      const [,edition,name]=(item.album||'').match(/^(.*\bALBUM)\s+(.+)$/i)||[,'',item.album||''];
      cover.replaceChildren(...[name&&element('strong',null,name),edition&&element('span',null,edition)].filter(Boolean));
    };
    if(item.poster){
      const image=element('img');
      image.alt=item.title+' 프로젝트 이미지';image.width=1600;image.height=900;image.loading='lazy';image.decoding='async';
      image.onerror=placeholder;   // 경로가 틀리면 그라데이션 커버로
      image.src=item.poster;
      cover.classList.add('has-image');
      cover.append(image);
    }else placeholder();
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
        // 카드 자체(16px .6s · 60ms 간격)는 공용 css/reveal.css가 — 여기선 같은 박자에 사진 밝아짐·빛 한 줄만
        const delay=(+node.style.getPropertyValue('--rv-i')||0)*60;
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

      }
    }
  },{threshold:.07});
  // 섹션 머리(.ab-head)·광고 사례 카드·시상식 카드 = 공용 js/reveal.js(IO -15%, 16px .6s, 60ms 간격). 사례 카드의 사진·빛은 그 순간 위 observer 분기로
  const caseIn=node=>{if(node.isConnected)observer.observe(node)};   // 카드가 등장하는 순간 등록 → 이미 화면 안이라 바로 사진·빛
  document.querySelectorAll('.sc-story').forEach(el=>observer.observe(el));
  revealCards(document.querySelectorAll('.sc-case'),caseIn);
  if(!isProject)new MutationObserver(records=>{
    for(const record of records){
      record.removedNodes.forEach(el=>el.nodeType===1&&observer.unobserve(el));   // 다시 그리기 전 카드 관찰 해제
      revealCards([...record.addedNodes].filter(el=>el.nodeType===1&&el.matches('.sc-case')),caseIn);
    }
  }).observe($('#cases'),{childList:true});
  if(isProject)revealGroup($('.award-carousel__viewport'),()=>[...($('#award-projects')?.children||[])].filter(c=>!c.inert));
  function split(){
    const p=Math.min(1,scrollY/hero.offsetHeight);
    hero.style.setProperty('--split',Math.min(155,innerWidth*.08)*p+'px');
  }
  // 모바일(≤767): 제목 벌어짐 끄고 스크롤 리스너도 걸지 않는다(15vw 제목이 옆으로 밀려 잘리고 스크롤마다 스타일을 쓰게 된다). 폭이 바뀌면 다시 판정
  const splitOff=matchMedia('(max-width: 767px)');
  const bindSplit=()=>{
    if(splitOff.matches){removeEventListener('scroll',split);hero.style.removeProperty('--split');}
    else{addEventListener('scroll',split,{passive:true});split();}
  };
  splitOff.addEventListener('change',bindSplit);
  bindSplit();
}
