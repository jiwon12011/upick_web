// 자동 재생 멈춤/재생 원판 버튼 (WCAG 2.2.2) — projects 히어로(Fan Mix 디스크 위) · portfolio 히어로(필름릴 모서리) 공용.
// 상태 단일 출처 = html[data-motion="playing"|"paused"]. 바뀔 때 document에 'upick:autoplay' 이벤트({detail:{paused}}).
//   구독 방법(각 모듈은 이 파일을 import하지 않아도 된다 — 속성+이벤트만 본다):
//     const paused=()=>document.documentElement.dataset.motion==='paused';
//     document.addEventListener('upick:autoplay',e=>e.detail.paused?stop():start());
//   CSS 무한 루프(@keyframes)는 css/autoplay-toggle.css가 html[data-motion=paused]에서 animation-play-state:paused.
// 상태는 sessionStorage로 페이지 간 유지. 저장값이 없고 reduced-motion이면 처음부터 정지.
// 원판 회전(원형 텍스트)은 CSS @keyframes(css/autoplay-toggle.css) — <svg> 루트를 돌려 합성 스레드에서 돈다(메인 스레드 rAF 0).
//   멈춤 = html[data-motion=paused] · 화면 밖 = .is-offscreen → animation-play-state:paused. 저감 모드는 CSS에서 animation:none.

const KEY='upick:autoplay';
const root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

function stored(){try{return sessionStorage.getItem(KEY)}catch{return null}}
export const isAutoplayPaused=()=>root.dataset.motion==='paused';

function setState(paused,{persist=true}={}){
  root.dataset.motion=paused?'paused':'playing';
  if(persist)try{sessionStorage.setItem(KEY,paused?'paused':'playing')}catch{}
  document.dispatchEvent(new CustomEvent('upick:autoplay',{detail:{paused}}));
}

// 초기 상태(이 모듈 평가 시점 = 다른 모션 모듈의 mount보다 먼저 오도록 HTML에서 앞에 둔다)
// projects(12/23)·portfolio(12/24)는 원판을 뺐다 → 여기서 저장된 'paused'를 물려받으면 풀 방법이 없으니 저장값은 무시하고 저감 모드만 따른다. (projects는 시상식 줄에 별도 멈춤 버튼)
const noDisc=!!document.querySelector('[data-page=projects],[data-page=portfolio]');
if(!root.dataset.motion){
  const s=noDisc?null:stored();
  root.dataset.motion=(s?s==='paused':reduced)?'paused':'playing';
}

const RING_R=38;
// 원판 둘레 문구: 투표가 주인공인 PROJECTS(Fan Mix)는 NOW VOTING, 영상 아카이브인 PORTFOLIO(필름릴)는 NOW PLAYING
const RING_TEXT={mix:'NOW VOTING · NOW VOTING · ',reel:'NOW PLAYING · NOW PLAYING · '};   // viewBox 100 기준 원형 텍스트 반지름
let uid=0;

function build(variant){
  const id='ap-ring-'+(++uid);
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='ap-disc ap-disc--'+variant;
  btn.dataset.variant=variant;
  // 토글 버튼 패턴: 이름은 고정('자동 재생 멈춤'), 눌림 상태는 aria-pressed=true(=멈춤)로 전달 — 이름까지 바꾸면 "재생, 눌림"처럼 이중 의미가 된다
  btn.setAttribute('aria-label','자동 재생 멈춤');
  btn.innerHTML=
    `<svg class="ap-disc__svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
       <defs><path id="${id}" d="M50,50 m-${RING_R},0 a${RING_R},${RING_R} 0 1,1 ${RING_R*2},0 a${RING_R},${RING_R} 0 1,1 -${RING_R*2},0"/></defs>
       <g class="ap-disc__ring"><text><textPath href="#${id}" textLength="${(2*Math.PI*RING_R).toFixed(1)}" lengthAdjust="spacing"></textPath></text></g>
     </svg>
     <span class="ap-disc__hub" aria-hidden="true"><i class="ap-disc__icon"></i></span>`;
  return btn;
}

function render(btn){
  const paused=isAutoplayPaused();
  btn.setAttribute('aria-pressed',String(paused));
  btn.title=paused?'자동 재생 다시 시작':'자동으로 움직이는 요소 멈추기';
  btn.querySelector('textPath').textContent=paused?'PAUSED · PAUSED · PAUSED · ':(RING_TEXT[btn.dataset.variant]||RING_TEXT.mix);
}

export function mountAutoplayToggle(host,variant='mix'){
  if(!host||host.querySelector('.ap-disc'))return;
  const btn=build(variant);
  host.append(btn);
  render(btn);
  btn.addEventListener('click',()=>setState(!isAutoplayPaused()));   // <button> → Enter·Space 기본 지원
  document.addEventListener('upick:autoplay',()=>render(btn));

  // 화면 밖이면 회전 자체를 쉰다(상태는 그대로) — 탭 숨김은 브라우저가 CSS 애니메이션을 알아서 멈춘다
  new IntersectionObserver(([e])=>btn.classList.toggle('is-offscreen',!e.isIntersecting)).observe(btn);
}

// 페이지별 자동 마운트
// projects(Fan Mix) 원판은 12/23 요청으로 뺌. 되살리려면: mountAutoplayToggle(document.querySelector('[data-page=projects] .sc-mix'),'mix')
// portfolio(필름릴) 원판은 12/24 요청으로 뺌. 되살리려면: mountAutoplayToggle(document.querySelector('[data-page=portfolio] [data-hero-art]'),'reel')
