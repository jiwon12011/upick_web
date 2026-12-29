// 포트폴리오 히어로 아트
//   기본       : reel   — 광고 영상 썸네일 4줄(모바일 3줄)이 서로 반대 방향으로 흐르는 필름 릴. 호버하면 부드럽게 감속 정지.
// 썸네일은 youtube-ads.js 최신순 → 주간 영상 동기화가 들어오면 히어로도 자동으로 최신 광고를 보여준다.
import {youtubeAds} from './youtube-ads.js';

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE_FLOW='cubic-bezier(.16, 1, .3, 1)',EASE_OUT='cubic-bezier(.2, .8, .2, 1)';   // = js/ease.js EASE.flow / EASE.out
const thumb=(id,size='mqdefault')=>'https://i.ytimg.com/vi/'+id+'/'+size+'.jpg';

// 최신순으로, 같은 아티스트가 연달아 나오지 않게 고른다.
function pick(count){
  const seen=new Set(),out=[];
  for(const item of youtubeAds){
    const key=(item.artist||item.id).replace(/^.*?\]\s*/,'').toLowerCase().trim();
    if(seen.has(key))continue;
    seen.add(key);
    out.push(item);
    if(out.length>=count)break;
  }
  return out;
}

// load: 'now'(기본) · 'first'(첫 줄 = LCP 후보, fetchpriority high) · 'later'(src를 data-src에 두고 나중에 넣음)
function tile(item,cls,load='now'){
  const box=document.createElement('span');
  box.className=cls;
  const img=document.createElement('img');
  img.alt='';
  img.draggable=false;
  img.decoding='async';
  if(load==='first')img.fetchPriority='high';
  if(load==='later')img.dataset.src=thumb(item.id);
  else img.src=thumb(item.id);
  img.onerror=()=>img.remove(); // 썸네일이 없으면 파스텔 바탕만 남긴다
  // 줄이 다 들어온 뒤에 도착한 썸네일은 툭 뜨지 않고 .3s 페이드
  if(!reduced)img.addEventListener('load',()=>{if(box.closest('.is-shown'))img.animate([{opacity:0},{opacity:1}],{duration:300,easing:EASE_OUT})},{once:true});
  box.append(img);
  return box;
}

// 모바일 히어로: 첫 줄 말고는 페이지 load 뒤에 받는다 → 첫 줄 썸네일(LCP)이 폰트·나머지 썸네일과 대역폭을 나누지 않는다.
// 그동안 나머지 줄은 타일의 파스텔 바탕이 보인다(썸네일 실패 때와 같은 모습).
function fillLater(root){
  const fill=()=>root.querySelectorAll('img[data-src]').forEach(img=>{img.src=img.dataset.src;img.removeAttribute('data-src')});
  if(document.readyState==='complete')setTimeout(fill,0);
  else addEventListener('load',fill,{once:true});
}

// 화면 밖이거나 탭이 숨겨지거나 자동 재생 멈춤(js/autoplay-toggle.js · html[data-motion=paused])이면 멈춘다.
function whileVisible(el,onChange){
  let inView=false;
  const update=()=>onChange(inView&&!document.hidden&&document.documentElement.dataset.motion!=='paused');
  new IntersectionObserver(([entry])=>{inView=entry.isIntersecting;update()}).observe(el);
  document.addEventListener('visibilitychange',update);
  document.addEventListener('upick:autoplay',update);
}

/* ── A. 필름 릴 마퀴 ───────────────────────────────────────── */
function mountReel(art){
  // 모바일(≤767): 화면 폭 릴(showcase.css) · 큰 타일(41vw) 3줄 × 4장 = 12장. 한 벌(≈176vw)이 릴 폭(120vw) + 짝수 줄 어긋남(22vw)을 덮는다.
  // 타일이 커진 만큼 길이를 늘여 화면 위 흐름 속도(px/s)는 데스크톱 쪽과 비슷하게. 데스크톱은 그대로 7장 × 4줄 · 즉시 로드.
  const mobile=matchMedia('(max-width: 767px)').matches;
  const ROWS=mobile?3:4,PER_ROW=mobile?4:7,SLOW=mobile?1.3:1;
  const items=pick(ROWS*PER_ROW);
  // portfolio.html head의 첫 줄 썸네일 preload(LCP)가 데이터와 어긋났는지 — 어긋나면 헛받기만 하고 LCP가 다시 늦어진다(로컬에서만 알림)
  if(/^(localhost|127\.)/.test(location.hostname)){
    const want=items.slice(0,4).map(item=>thumb(item.id));
    const have=[...document.querySelectorAll('link[data-reel-preload]')].map(l=>l.href);
    if(want.join()!==have.join())console.warn('[portfolio-hero] portfolio.html preload 썸네일을 이 id로 바꾸세요:',items.slice(0,4).map(item=>item.id));
  }
  const reel=document.createElement('div');
  reel.className='sc-reel';
  reel.setAttribute('aria-hidden','true');
  const anims=[],reveals=[];
  for(let r=0;r<ROWS;r++){
    const row=document.createElement('div');
    row.className='sc-reel__row';
    const track=document.createElement('div');
    track.className='sc-reel__track';
    // 줄마다 시작점을 어긋나게 + 같은 묶음을 한 번 더 붙여 -50%에서 끊김 없이 이어진다.
    const set=items.slice(r*PER_ROW,(r+1)*PER_ROW);
    const load=r===0?'first':mobile?'later':'now';
    for(const item of [...set,...set])track.append(tile(item,'sc-reel__tile',load));
    row.append(track);
    reel.append(row);
    if(!reduced){
      anims.push(track.animate([{transform:'translate3d(0,0,0)'},{transform:'translate3d(-50%,0,0)'}],
        {duration:[52000,44000,58000,48000][r]*SLOW,iterations:Infinity,direction:r%2?'reverse':'normal'}));
      // 등장: 줄 단위 마스크 리빌(아래→위, stagger). 첫 줄 썸네일이 준비될 때까지 멈춰 둔다(아래 ready)
      const a=row.animate([{clipPath:'inset(100% 0 0 0)',transform:'translateY(30%)'},{clipPath:'inset(0 0 0 0)',transform:'none'}],
        {duration:900,delay:150+r*100,easing:EASE_FLOW,fill:'backwards'});
      a.pause();
      reveals.push(a);
    }
  }
  art.append(reel);
  // 첫 줄 썸네일 decode(최대 1.2s)를 기다렸다가 줄 등장 시작 → 빈 파스텔 블록이 먼저 미끄러져 들어오지 않는다.
  // 기다린 시간만큼 시작 지연(150ms)에서 빼서 빠른 망에선 지금과 같은 시각에 시작한다
  if(reveals.length){
    const t0=performance.now();
    const first=[...reel.querySelector('.sc-reel__row').querySelectorAll('img')];
    Promise.race([Promise.all(first.map(img=>img.decode().catch(()=>{}))),new Promise(r=>setTimeout(r,1200))]).then(()=>{
      const skip=Math.min(performance.now()-t0,150);
      reveals.forEach(a=>{a.currentTime=skip;a.play()});
      reel.classList.add('is-shown');
    });
  }
  if(mobile)fillLater(reel);
  if(reduced||!anims.length)return;

  // 호버 시 감속 정지 / 벗어나면 다시 가속 (playbackRate를 rAF로 보간)
  let rate=1,target=1,raf=0,running=true;
  function ease(){
    rate+=(target-rate)*.08;
    if(Math.abs(target-rate)<.002)rate=target;
    anims.forEach(a=>{a.playbackRate=rate});
    raf=rate===target?0:requestAnimationFrame(ease);
  }
  const to=value=>{target=value;if(!raf)raf=requestAnimationFrame(ease)};
  if(matchMedia('(hover:hover)').matches){
    reel.addEventListener('pointerenter',()=>to(0));
    reel.addEventListener('pointerleave',()=>to(1));
  }
  whileVisible(reel,visible=>{
    if(visible===running)return;
    running=visible;
    anims.forEach(a=>visible?a.play():a.pause());
  });
}

export function mountPortfolioHero(){
  const art=document.querySelector('[data-hero-art]');
  if(!art)return;
  mountReel(art);
}
