import {EASE} from '../ease.js';   // 등장 이징 공용(EASE.out = CSS --ease-out)
import {thanksVideos} from './thanks-videos.js';
import {externalAwards} from './award-data.js';
import {enableHoverPreview} from './hover-preview.js';
import {youtubeAds} from './youtube-ads.js';
import {campaigns, awards, thanks, collaborations} from './data.js';
import {revealCards, revealGroup} from '../reveal.js';   // 섹션 머리·카드 등장 공용(M4)
import {markOffscreen} from '../inview.js';   // 화면 밖 무한 장식 정지(.is-offscreen)
import '../focus.js';   // Tab 중 포커스가 화면 밖에 머물지 않게(QA7 P2-3)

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

// REVIEW-PLAN A-D4: 아카이브 카드 제목은 표시용으로만 정리(데이터·검색·aria-label은 원문).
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
    image.src=featured.poster;
    image.onerror=()=>{image.onerror=null;image.src='https://i.ytimg.com/vi/dnXXkReib34/hqdefault.jpg'};
    image.alt=featured.artist;
    const frame=element('iframe');
    frame.title=featured.artist+' 대표 영상';
    frame.allow='autoplay; encrypted-media; fullscreen';
    frame.referrerPolicy='strict-origin-when-cross-origin';
    // QA6 P2-6: 음소거 자동 반복 = 장식 영상(볼 길은 아래 'YouTube에서 보기' 링크). Tab이 플레이어 안 컨트롤 수십 개를 돌지 않게 — Thanks 미리보기와 같이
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
  narrowPager.addEventListener('change',()=>filter(currentPage));
  function filter(page=1){
    currentPage=page;
    const term=search.value.trim().toLowerCase();
    const items=cases.filter(item=>(selected==='전체'||regionOf(item)===selected)
      && [item.title,item.artist,item.country,item.location].join(' ').toLowerCase().includes(term));
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.textContent===selected)));
    $('#count').textContent=items.length?'총 '+items.length+'건':'검색 결과가 없습니다. 다른 검색어나 분류를 선택해 주세요.';
    $('#count').classList.toggle('sr-only',!items.length);   // 결과 없음 = 아래 빈 상태 블록이 보이는 안내, 이 줄은 낭독(aria-live)만
    const start=(currentPage-1)*pageSize;
    if(!items.length){$('#cases').replaceChildren(emptyState(search.value.trim()));$('#case-pagination').hidden=true;return}
    $('#cases').replaceChildren(...items.slice(start,start+pageSize).map(item=>{
      const card=media(item,'sc-case',true);
      enableHoverPreview(card,item);
      const info=element('span','sc-info');
      const {artist,campaign}=caseTitle(item);
      info.append(element('strong',null,artist));
      if(campaign)info.append(element('span','sc-info__camp',campaign));
      info.append(element('span',null,item.country+' · '+item.location));
      if(item.title)card.title=item.title;   // 원문 제목은 툴팁으로 그대로(검색도 원문 기준)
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
  // D7(12/25) 검색 결과 없음 — 칩은 실제 동작(검색어 지우기 · 분류까지 전체로)만.
  // DETAIL-SWEEP CM-1: 빈 상태 한 벌 = 한 줄 문장 + 필요한 칩(vote .vote-empty · 시상식 상세 .ad-note와 같은 모양). 큰 그림·예약 높이 없음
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
  search.oninput=()=>filter();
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
  markOffscreen(document.querySelector('.project-mix'));   // 히어로 디스크 회전·티켓 둥실은 화면 밖이면 정지(모바일, css/showcase.css · MOBILE-OPT-MOTION #10)
  const awardGrid=$('#award-projects');
  const entries=[...externalAwards].sort((a,b)=>b.sortDate.localeCompare(a.sortDate));
  const awardPrev=$('[data-award-prev]'), awardNext=$('[data-award-next]');
  const awardViewport=awardGrid?.closest('.award-carousel__viewport');
  const awardMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  // 모바일(≤767, MOBILE-OPT-MOTION #4): 전체 목록을 네이티브 가로 스크롤(scroll-snap, 카드 72% · css/showcase.css)로 — 손가락으로 넘기고
  // 12/26 피드백("모바일도 롤링 느려"): 모바일도 자동 롤링 — 단 스와이프와 공존. 손가락이 닿아 있는 동안·스크롤 중엔 멈추고,
  // 손을 떼고 스크롤이 멎은 뒤 간격만큼 기다렸다 다음 카드로(scrollTo + snap). 넘칠 때만(가로폰처럼 전부 보이면 롤링·멈춤 버튼 없음)
  // 휴대폰 가로(터치·높이 ≤500 = js/nav.js와 같은 '모바일', QA4 P2-2)도 같은 스와이프 — 844×390에서 손가락으로 넘어가지 않던 것
  const awardSwipe=window.matchMedia('(max-width:767px), (pointer:coarse) and (max-height:500px)');
  const awardVisibleCount=()=>awardSwipe.matches?entries.length:window.matchMedia('(max-width:980px)').matches?2:4;
  let awardIndex=0;
  let awardVisible=awardVisibleCount(),awardBusy=false,awardRunId=0;
  // 12/26 "PC·모바일 다 롤링 느려": 4.5s 간격 + .9s 이동 → 3s + .65s(카드 4장 제목·기간 훑기엔 충분, 화살표 .56s와 결이 맞게)
  const AWARD_GAP_MS=3000,AWARD_AUTO_MS=650,AWARD_MOVE_MS=560;   // 자동 간격 · 자동 이동 · 화살표 이동(= css .award-catalogue)
  const awardRoot=awardViewport?.closest('.award-carousel'),awardToggle=$('[data-award-toggle]');
  let awardTimer=0,awardInView=false,awardHover=false,awardTouch=false;
  // 넘길 게 있나: 데스크톱 = 보이는 수보다 많음 · 모바일 = 가로로 넘침(카드 수·폭과 무관하게 실측)
  const awardOverflow=()=>awardSwipe.matches?!!awardViewport&&awardViewport.scrollWidth>awardViewport.clientWidth+2:entries.length>awardVisible;
  const awardQueue=[];
  // 추가로 붙여 둔 화면 밖 카드: 포커스는 막고(inert, 잘린 뷰포트가 밀리는 것 방지) 이미지는 미리 받는다(들어올 때 빈 포스터 방지)
  function prepSpareAward(){
    [...awardGrid.children].forEach((card,i)=>{
      card.inert=i>=awardVisible;
      if(card.inert&&awardInView)card.querySelector('img')?.setAttribute('loading','eager');
    });
  }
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
  if(!entries.length)hideEmptySection('awards');   // QA6 P2-7: Thanks와 같은 빈 상태 처리
  function fillAwards(){
    if(!awardGrid||!entries.length)return;
    awardGrid.style.transition='none';
    awardGrid.style.transform='translate3d(0,0,0)';
    awardGrid.replaceChildren();
    if(awardViewport&&awardViewport.scrollLeft)awardViewport.scrollLeft=0;   // 모바일 ↔ 데스크톱 폭 전환 시 스와이프 위치 초기화
    awardVisible=awardVisibleCount();
    for(let offset=0;offset<Math.min(awardVisible+1,entries.length);offset++){
      const index=(awardIndex+offset)%entries.length;
      awardGrid.append(createAwardCard(entries[index],index));
    }
    awardGrid.setAttribute('aria-label',`${awardVisible}개 시상식 투표 사례, 총 ${entries.length}개`);
    prepSpareAward();
    awardGrid.getBoundingClientRect();
    awardGrid.style.transition='';
  }
  function awardStep(){
    const card=awardGrid?.firstElementChild;
    if(!card)return 0;
    return card.getBoundingClientRect().width+parseFloat(getComputedStyle(awardGrid).columnGap||'0');
  }
  function moveAwards(direction,auto=false){
    if(!awardGrid||entries.length<=awardVisible)return;
    awardQueue.push({direction,auto});
    runAwardMove();
  }
  function runAwardMove(){
    if(awardBusy||!awardQueue.length)return;
    const {direction,auto}=awardQueue.shift();
    const duration=auto?AWARD_AUTO_MS:AWARD_MOVE_MS;
    awardBusy=true;
    const runId=++awardRunId;
    const step=awardStep();
    awardGrid.style.transition=auto?`transform ${duration}ms cubic-bezier(.45,0,.2,1)`:'';   // 자동은 더 느리고 부드럽게
    awardGrid.getBoundingClientRect();
    let finish;
    const done=()=>{
      if(!awardBusy||runId!==awardRunId)return;
      awardGrid.removeEventListener('transitionend',finish);
      if(direction>0){
        const leaving=awardGrid.firstElementChild;
        const hadFocus=!!leaving?.contains(document.activeElement);
        leaving?.remove();
        awardIndex=(awardIndex+1)%entries.length;
        const next=(awardIndex+awardVisible)%entries.length;
        awardGrid.append(createAwardCard(entries[next],next));
        if(hadFocus)awardGrid.firstElementChild?.focus({preventScroll:true});   // 이동 중 포커스한 카드가 빠지면 첫 카드로
      }else{
        awardIndex=(awardIndex+entries.length-1)%entries.length;
      }
      prepSpareAward();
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
    }else window.setTimeout(done,duration+140);
  }
  // 모바일 화살표 = 보조: 카드 한 장만큼 네이티브 스크롤(끝에서 누르면 반대쪽 끝으로)
  function nudgeAwards(direction){
    const v=awardViewport,max=v.scrollWidth-v.clientWidth;
    let left=v.scrollLeft+direction*awardStep();
    if(direction>0&&v.scrollLeft>=max-2)left=0;
    else if(direction<0&&v.scrollLeft<=2)left=max;
    v.scrollTo({left,behavior:awardMotion.matches?'auto':'smooth'});
  }
  awardPrev?.addEventListener('click',()=>{if(awardSwipe.matches&&awardViewport)return nudgeAwards(-1);moveAwards(-1);scheduleAwards()});
  awardNext?.addEventListener('click',()=>{if(awardSwipe.matches&&awardViewport)return nudgeAwards(1);moveAwards(1);scheduleAwards()});
  fillAwards();

  // ── 시상식 자동 롤링: AWARD_GAP_MS마다 한 칸. 타이머는 awardTimer 하나뿐 — 상태가 바뀔 때마다 scheduleAwards()가 지우고 다시 건다.
  // 화살표 위 호버·마우스 클릭은 멈춤 조건이 아니다(누른 뒤에도 간격만큼 뒤 이어서 흐름). 카드 위 호버·터치, 키보드 포커스는 멈춤.
  // 모바일: 데스크톱의 transform 이동 대신 네이티브 스크롤로 한 장(nudgeAwards) — 스와이프 위치와 어긋나지 않는다.
  const awardFocused=()=>{
    const el=document.activeElement;
    return !!el&&el!==awardToggle&&awardRoot.contains(el)&&el.matches(':focus-visible');
  };
  const awardCanRoll=()=>awardInView&&!awardHover&&!awardFocused()&&!document.hidden
    &&!awardTouch&&!autoplayPaused()&&!awardMotion.matches&&awardOverflow();
  function scheduleAwards(){
    window.clearTimeout(awardTimer);
    if(awardRoot&&awardCanRoll())awardTimer=window.setTimeout(()=>{
      if(awardSwipe.matches)nudgeAwards(1);   // 끝 카드면 처음으로(nudgeAwards 규칙) — 다음 예약은 스크롤이 멎은 뒤 아래 scroll 리스너가
      else{moveAwards(1,true);scheduleAwards()}
    },AWARD_GAP_MS);
  }
  let renderToggle=()=>{};
  if(awardRoot){
    awardViewport.addEventListener('pointerenter',()=>{awardHover=true;scheduleAwards()});
    awardViewport.addEventListener('pointerleave',()=>{awardHover=false;scheduleAwards()});   // 터치는 손을 떼거나 스크롤로 넘어가면 leave
    // 터치: 스와이프가 시작되면 pointercancel→leave가 손가락이 닿은 채로 와서, 손가락 자체는 touchstart/end로 따로 본다
    awardViewport.addEventListener('touchstart',()=>{awardTouch=true;scheduleAwards()},{passive:true});
    const awardRelease=()=>{awardTouch=false;scheduleAwards()};
    awardViewport.addEventListener('touchend',awardRelease,{passive:true});
    awardViewport.addEventListener('touchcancel',awardRelease,{passive:true});
    // 스크롤(손 스와이프·관성·자동 한 칸)이 이어지는 동안 계속 다시 걸어 → 멎은 순간부터 간격을 센다(손 뗀 직후 바로 넘어가지 않음)
    awardViewport.addEventListener('scroll',()=>{if(awardSwipe.matches)scheduleAwards()},{passive:true});
    awardRoot.addEventListener('focusin',scheduleAwards);
    awardRoot.addEventListener('focusout',()=>window.setTimeout(scheduleAwards));   // 다음 포커스가 정해진 뒤 판단
    document.addEventListener('visibilitychange',scheduleAwards);
    new IntersectionObserver(([entry])=>{
      awardInView=entry.isIntersecting;
      prepSpareAward();
      scheduleAwards();
    },{threshold:.35}).observe(awardViewport);
    // 멈춤 버튼: 상태는 자동 재생 원판과 같은 html[data-motion] + 'upick:autoplay'(이 페이지의 Thanks to·히어로 디스크도 함께 멈춤)
    renderToggle=()=>{
      const paused=autoplayPaused();
      awardToggle.hidden=awardMotion.matches||!awardOverflow();   // 저감 모드·넘길 게 없으면 자동 이동이 없으니 버튼도 없음
      if(awardPrev&&awardNext)awardPrev.hidden=awardNext.hidden=!awardOverflow();   // QA6 P2-2: 넘길 게 없으면(844×390 5장 한 줄 등) ←/→도 없음
      awardToggle.setAttribute('aria-pressed',String(paused));
      awardToggle.title=paused?'자동 재생 다시 시작':'자동으로 움직이는 요소 멈추기';
    };
    awardToggle.addEventListener('click',()=>{
      const paused=!autoplayPaused();
      document.documentElement.dataset.motion=paused?'paused':'playing';
      document.dispatchEvent(new CustomEvent('upick:autoplay',{detail:{paused}}));
    });
    document.addEventListener('upick:autoplay',()=>{renderToggle();scheduleAwards()});
    awardMotion.addEventListener('change',()=>{renderToggle();scheduleAwards()});
    renderToggle();
  }
  let awardResizeTimer=0;
  window.addEventListener('resize',()=>{
    window.clearTimeout(awardResizeTimer);
    awardResizeTimer=window.setTimeout(()=>{if(awardVisible!==awardVisibleCount()){awardRunId++;awardBusy=false;awardQueue.length=0;fillAwards()}renderToggle();scheduleAwards()},120);   // 넘침 여부는 폭마다 다르니 버튼·예약은 늘 다시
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
  // 데이터 개수에 맞춘 자리(12/25 Thanks 높이 점검): 3개 이상 = 이전·가운데·다음 / 2개 = 가운데·다음 / 1개 = 가운데만
  // (예전엔 [-1,0,1] 고정이라 1~2개일 때 같은 영상이 두세 번 그려졌다). 레이아웃은 data-count로 CSS가 받는다
  const thanksOffsets=total>=3?[-1,0,1]:total===2?[0,1]:total?[0]:[];   // 0개 = [] → data-count "0"(섹션은 아래에서 숨김)
  track.dataset.count=String(thanksOffsets.length);
  // 카드(링크)는 넘길 때만 새로 그리고, 화면 진입/이탈·자동재생 토글은 가운데 카드의 미리보기 iframe만 붙였다 뗀다
  // (DETAIL-SWEEP: 예전엔 IO 경계마다 카드를 통째로 다시 그려, 카드에 있던 키보드 포커스가 body로 빠졌다)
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

  if(!collaborations.length)hideEmptySection('collab');   // QA6 P2-7
  for(const item of collaborations){
    // 상세 페이지 없음(12/24): 이미지 + 제목·앨범·기간만, 링크 아님
    const row=element('article','sc-story sc-story--folder');
    const copy=element('div','sc-folder-copy');
    copy.append(element('small',null,'Collaboration Marketing'),element('h3',null,item.title));
    if(item.album)copy.append(element('p','sc-folder-album',item.album));
    if(item.period){const period=element('p','sc-folder-period');period.append(element('span',null,'기간'),' '+item.period);copy.append(period)}
    if(item.text)copy.append(element('p',null,item.text));
    const cover=element('div','sc-story-art sc-folder-cover');
    // D6(12/25) 이미지가 없을 때 = 데이터의 앨범명으로 조판한 '앨범 커버'(자리표시 칩·제목 반복 없음, 옆 글과 겹치니 낭독 제외)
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
  // 모바일(≤767, MOB-HERO-PLAN ⑦): 제목 벌어짐 끄고 스크롤 리스너도 걸지 않는다(15vw 제목이 옆으로 밀려 잘리던 것 + 스크롤마다 스타일 쓰기). 폭이 바뀌면 다시 판정
  const splitOff=matchMedia('(max-width: 767px)');
  const bindSplit=()=>{
    if(splitOff.matches){removeEventListener('scroll',split);hero.style.removeProperty('--split');}
    else{addEventListener('scroll',split,{passive:true});split();}
  };
  splitOff.addEventListener('change',bindSplit);
  bindSplit();
}
