// 포트폴리오 히어로 아트 (1223 피드백: 구체 대신 다른 모션)
//   기본       : reel   — 광고 영상 썸네일 4줄이 서로 반대 방향으로 흐르는 필름 릴. 호버하면 부드럽게 감속 정지.
//   ?hero=b    : wall   — 전광판 스크린 월. 타일이 하나씩 다음 광고로 "채널 전환".
//   ?hero=sphere: 기존 썸네일 구체(project-art.js) 그대로.
// 썸네일은 youtube-ads.js 최신순 → 주간 영상 동기화가 들어오면 히어로도 자동으로 최신 광고를 보여준다.
import {youtubeAds} from './youtube-ads.js';

const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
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

// load: 'now'(기본) · 'first'(가장 먼저 = LCP 후보, fetchpriority high) · 'later'(src를 data-src에 두고 나중에 넣음)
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
  box.append(img);
  return box;
}

// 모바일 히어로(MOBILE-OPT-PERF P0-3): 첫 줄 말고는 페이지 load 뒤에 받는다 → 첫 줄 썸네일(LCP)이 폰트·나머지 썸네일과 대역폭을 나누지 않는다.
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
  // 모바일(≤767): 타일 36cqw × 4장 한 벌(≈154cqw)이면 상자 폭(100cqw) + 짝수 줄 어긋남(19cqw)을 덮어 화면은 그대로 → 28장 대신 16장만 받는다.
  // 데스크톱은 그대로 7장 × 4줄 · 즉시 로드.
  const mobile=matchMedia('(max-width: 767px)').matches;
  const ROWS=4,PER_ROW=mobile?4:7;
  const items=pick(ROWS*PER_ROW);
  const reel=document.createElement('div');
  reel.className='sc-reel';
  reel.setAttribute('aria-hidden','true');
  const anims=[];
  for(let r=0;r<ROWS;r++){
    const row=document.createElement('div');
    row.className='sc-reel__row';
    const track=document.createElement('div');
    track.className='sc-reel__track';
    // 줄마다 시작점을 어긋나게 + 같은 묶음을 한 번 더 붙여 -50%에서 끊김 없이 이어진다.
    const set=items.slice(r*PER_ROW,(r+1)*PER_ROW);
    const load=!mobile?'now':r===0?'first':'later';
    for(const item of [...set,...set])track.append(tile(item,'sc-reel__tile',load));
    row.append(track);
    reel.append(row);
    if(!reduced){
      anims.push(track.animate([{transform:'translate3d(0,0,0)'},{transform:'translate3d(-50%,0,0)'}],
        {duration:[52000,44000,58000,48000][r],iterations:Infinity,direction:r%2?'reverse':'normal'}));
      // 등장: 줄 단위 마스크 리빌(아래→위, stagger)
      row.animate([{clipPath:'inset(100% 0 0 0)',transform:'translateY(30%)'},{clipPath:'inset(0 0 0 0)',transform:'none'}],
        {duration:900,delay:150+r*100,easing:'cubic-bezier(.215,.61,.355,1)',fill:'backwards'});
    }
  }
  art.append(reel);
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

/* ── B. 전광판 스크린 월 ───────────────────────────────────── */
function mountWall(art){
  const COLS=3,ROWS=4,SLOTS=COLS*ROWS;
  const items=pick(SLOTS*3);
  const wall=document.createElement('div');
  wall.className='sc-wall';
  wall.setAttribute('aria-hidden','true');
  const slots=[];
  for(let c=0;c<COLS;c++){
    const col=document.createElement('div');
    col.className='sc-wall__col';
    for(let r=0;r<ROWS;r++){
      const screen=tile(items[c*ROWS+r],'sc-wall__screen');
      col.append(screen);
      slots.push(screen);
      if(!reduced)screen.animate([{opacity:0,transform:'scale(.86)'},{opacity:1,transform:'none'}],
        {duration:700,delay:120+(c*ROWS+r)*45,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
    }
    wall.append(col);
  }
  art.append(wall);
  if(reduced)return;

  let next=SLOTS,last=-1,timer=0;
  async function swap(){
    let i;
    do i=Math.floor(Math.random()*SLOTS);while(i===last);
    last=i;
    const item=items[next++%items.length];
    const img=new Image();
    img.alt='';
    img.src=thumb(item.id);
    try{await img.decode()}catch{return}
    const screen=slots[i];
    img.className='is-next';
    screen.append(img);
    // 다음 광고로 "채널 전환": 위에서 아래로 닦아내듯 덮고, 빛 한 줄이 지나간다.
    const wipe=img.animate([{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)'}],
      {duration:720,easing:'cubic-bezier(.65,0,.35,1)'});
    screen.animate([{filter:'brightness(1.35)'},{filter:'brightness(1)'}],{duration:720,easing:'ease-out'});
    wipe.onfinish=()=>{
      img.classList.remove('is-next');
      [...screen.querySelectorAll('img')].slice(0,-1).forEach(old=>old.remove());
    };
  }
  whileVisible(wall,visible=>{
    clearInterval(timer);
    if(visible)timer=setInterval(swap,1700);
  });
}

/* ── 기존 구체 ─────────────────────────────────────────────── */
function mountSphere(art){
  const stage=document.createElement('div');
  stage.id='constellation';
  stage.dataset.cursor='grab';
  stage.setAttribute('role','group');
  stage.tabIndex=0;
  stage.setAttribute('aria-label','광고 사진 구체, 좌우로 드래그하거나 방향키로 회전');
  art.append(stage);
  import('./project-art.js').then(m=>m.mountArt());
}

export function mountPortfolioHero(){
  const art=document.querySelector('[data-hero-art]');
  if(!art)return;
  const q=new URLSearchParams(location.search).get('hero');
  const variant=q==='sphere'?'sphere':(q==='b'||q==='wall')?'wall':'reel';
  art.closest('.sc-hero')?.setAttribute('data-hero',variant);
  ({reel:mountReel,wall:mountWall,sphere:mountSphere})[variant](art);
}
