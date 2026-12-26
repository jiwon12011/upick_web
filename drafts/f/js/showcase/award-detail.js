import {externalAwards} from './award-data.js';
import '../focus.js';   // Tab 중 포커스가 화면 밖에 머물지 않게(QA7 P2-3)

/* award-detail.html
   ?id={시상식 id}               → 시상식 상세: 히어로(포스터·정보) → 수상 부문 → 관련 소식 → 다른 시상식
   ?type=collab                  → 콜라보 상세는 없앴다(12/24). award-detail.html <head>에서 projects.html#collab으로 보냄
   &demo=1                       → 관련 소식이 비어 있을 때 '예시' 카드로 레이아웃 미리보기 */
const root=document.querySelector('#award-detail');
const params=new URLSearchParams(location.search);
const id=params.get('id');
const type=params.get('type');
const demo=params.get('demo')==='1';

/* h('div',{class:'x'},child,'text') — 속성 + 자식(노드·문자열, 빈 값은 건너뜀) */
function h(tag,attrs,...children){
 const el=document.createElement(tag);
 for(const [key,value] of Object.entries(attrs||{})){
   if(value==null||value===false)continue;
   if(key==='class')el.className=value;else el.setAttribute(key,value===true?'':value);
 }
 for(const child of children.flat()){if(child!=null&&child!=='')el.append(child)}
 return el;
}


/* ───────── 시상식 상세 ───────── */
const dot=iso=>iso?iso.replaceAll('-','.'):'';
const dayCount=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;
function voteStatus(award){
 if(!award.voteStart||!award.voteEnd)return null;
 const today=new Date().toISOString().slice(0,10);
 if(today<award.voteStart)return ['soon','투표 예정'];
 if(today<=award.voteEnd)return ['live','투표 진행 중'];
 return ['done','투표 종료'];
}
const winnerLabel=w=>w.group?w.group+' '+w.name:w.name;
/* 플레이스홀더 이니셜: 이름 첫 글자(라틴 문자는 대문자) */
const initial=name=>(Array.from(name.trim())[0]||'').toUpperCase();

function renderAward(award){
 root.classList.add('ad');
 if(!award){
   root.append(h('div',{class:'ad-empty ad-empty--page'},
     h('h1',{},'시상식 정보를 찾을 수 없습니다.'),
     h('a',{class:'ab-chip',href:'projects.html#awards'},'← 시상식 목록으로')));
   return;
 }
 document.title=award.name+' | UPICK';
 // DETAIL-SWEEP AD-1: 수상자·소식이 둘 다 비면 정보 없는 상자 두 개 대신 한 블록(상자 하나)으로
 const body=!award.winners.length&&!(award.news||[]).length&&!demo?[pending()]:[winners(award),news(award)];
 root.append(hero(award),...body.filter(Boolean),others(award));   // news()는 소식이 없으면 null
}

/* 데이터 0일 때 쓰는 문장 = 기존 문구 그대로(새 콘텐츠 없음) */
const EMPTY_WINNERS='투표 부문과 결과가 공개되면 이곳에 업데이트됩니다.';
const EMPTY_NEWS='시상식 관련 기사와 소식이 정리되는 대로 이곳에 소개할게요.';
/* 한쪽만 비었을 때: 상자·점선 없이 머리 아래 한 줄(빈 상태 한 벌 — portfolio .sc-empty · vote .vote-empty와 같은 문법) */
const note=text=>h('p',{class:'ad-note'},text);

function pending(){
 const sec=h('section',{class:'ad-sec ad-sec--empty','aria-labelledby':'ad-pending-h'});
 const head=sectionHead('Winners · News','수상자 · 관련 소식');
 head.querySelector('h2').id='ad-pending-h';
 sec.append(head,h('div',{class:'ad-empty'},h('strong',{},'수상자 발표 대기 중'),h('p',{},EMPTY_WINNERS+' '+EMPTY_NEWS)));
 return sec;
}

// 큰 원본을 줄인 포스터(-1000h: 카드용)는 상세 히어로에서 -1600h도 후보로(레티나 데스크톱 464px 표시 → 약 930px 필요)
// posterLarge: [경로, 폭] — -1600h가 없는 포스터(원본이 그보다 작음)는 데이터에서 큰 후보를 직접 준다
function posterSrcset(award){
 const src=award.poster;
 if(!/-1000h\.webp$/.test(src))return {};
 const [big,bigW]=award.posterLarge||[src.replace('-1000h.webp','-1600h.webp'),1132];
 return {srcset:src+' 708w, '+big+' '+bigW+'w',sizes:'(max-width:767px) 90vw, 33vw'};
}

function hero(award){
 const status=voteStatus(award);
 const poster=h('figure',{class:'ad-poster'},
   award.poster
     ?h('img',{src:award.poster,alt:award.posterAlt||award.name+' 포스터',width:600,height:800,decoding:'async',fetchpriority:'high',...posterSrcset(award)})
     :h('span',{class:'ad-poster__empty','aria-hidden':'true'},'POSTER'));
 const period=award.voteStart
   ?h('span',{},
       h('time',{datetime:award.voteStart},dot(award.voteStart)),' – ',
       h('time',{datetime:award.voteEnd},dot(award.voteEnd)),
       h('small',{},' · '+dayCount(award.voteStart,award.voteEnd)+'일간'))
   :award.year+'년 '+award.period;
 const facts=[
   ['시상식',[award.nameKo||award.name,award.edition&&award.nameKo?' '+award.edition:''].join('')],
   ['투표 기간',period],
   ['투표 플랫폼','UPICK 앱'],
   ['수상 부문',award.winners.length?award.winners.length+'개 부문':'발표 예정']
 ];
 const info=h('div',{class:'ad-hero__info'},
   h('a',{class:'ab-chip ad-back',href:'projects.html#awards'},'← 시상식 목록'),
   h('p',{class:'ad-eyebrow',lang:'en'},'UPICK × AWARDS · '+award.year),
   h('h1',{class:'ad-title'},award.name),
   award.nameKo?h('p',{class:'ad-sub'},[award.year+' '+award.nameKo,award.edition].filter(Boolean).join(' · ')):null,
   status?h('p',{class:'ad-status ad-status--'+status[0]},status[1]):null,
   h('dl',{class:'ad-facts'},facts.map(([k,v])=>h('div',{},h('dt',{},k),h('dd',{},v)))),
   award.source?h('a',{class:'ab-chip ad-source',href:award.source,target:'_blank',rel:'noopener noreferrer'},'시상식 정보 ↗'):null);
 return h('header',{class:'ad-hero'},poster,info);
}

function sectionHead(eyebrow,title,meta){
 return h('div',{class:'ad-head'},
   h('div',{},h('p',{class:'ad-head__eyebrow',lang:'en'},eyebrow),h('h2',{class:'ad-head__title'},title)),
   meta?h('p',{class:'ad-head__meta'},meta):null);
}

function winners(award){
 const sec=h('section',{class:'ad-sec','aria-labelledby':'ad-winners-h'});
 const head=sectionHead('Winners','부문별 수상자',award.winners.length?'총 '+award.winners.length+'개 부문':null);
 head.querySelector('h2').id='ad-winners-h';
 sec.append(head);
 if(!award.winners.length){
   sec.classList.add('ad-sec--empty');
   sec.append(note(EMPTY_WINNERS));
   return sec;
 }
 const list=h('ol',{class:'ad-winners'});
 award.winners.forEach((w,i)=>{
   const photo=h('div',{class:'ad-winner__photo','data-tone':String(i%4+1)});
   const ph=h('span',{class:'ad-winner__ph','aria-hidden':'true'},h('b',{},initial(w.name)));
   photo.append(ph);
   if(w.photo){
     const img=h('img',{src:w.photo,alt:winnerLabel(w)+' 사진',loading:'lazy',decoding:'async',width:400,height:500});
     img.addEventListener('error',()=>img.remove(),{once:true}); // 경로가 틀리면 플레이스홀더로
     photo.append(img);
   }
   list.append(h('li',{class:'ad-winner'},
     photo,
     h('div',{class:'ad-winner__text'},
       h('p',{class:'ad-winner__cat'},w.category),
       h('p',{class:'ad-winner__name'},w.group?h('span',{class:'ad-winner__group'},w.group):null,h('strong',{},w.name)))));
 });
 sec.append(list);
 return sec;
}

function news(award){
 const sec=h('section',{class:'ad-sec','aria-labelledby':'ad-news-h'});
 const head=sectionHead('News','관련 소식');
 head.querySelector('h2').id='ad-news-h';
 sec.append(head);
 let items=award.news||[];
 const isDemo=!items.length&&demo;
 if(isDemo)items=[1,2,3].map(n=>({title:'예시 기사 제목 '+n+' — 실제 기사로 교체될 자리입니다',source:'언론사명',date:award.voteEnd||'',url:'',thumb:''}));
 if(!items.length)return null;   // REVIEW-PLAN A-D1: 소식이 없으면 섹션 자체를 그리지 않는다(빈 머리 + 안내문만 남던 것). 수상자·소식 둘 다 없으면 위 pending() 상자
 const list=h('ul',{class:'ad-news'});
 items.forEach((item,i)=>{
   const inner=[
     h('span',{class:'ad-news__thumb','data-tone':String(i%4+1)},item.thumb?h('img',{src:item.thumb,alt:'',loading:'lazy',decoding:'async'}):null,isDemo?h('em',{},'예시'):null),
     h('span',{class:'ad-news__body'},
       h('span',{class:'ad-news__meta'},[item.source,dot(item.date)].filter(Boolean).join(' · ')),
       h('strong',{class:'ad-news__title'},item.title),
       item.url?h('span',{class:'ad-news__more','aria-hidden':'true'},'기사 보기 ↗'):null)
   ];
   const card=item.url
     ?h('a',{class:'ad-news__card',href:item.url,target:'_blank',rel:'noopener noreferrer'},inner)
     :h('div',{class:'ad-news__card'},inner);
   list.append(h('li',{},card));
 });
 sec.append(list);
 return sec;
}

function others(award){
 const rest=[...externalAwards].filter(a=>a.id!==award.id).sort((a,b)=>b.sortDate.localeCompare(a.sortDate));
 const sec=h('section',{class:'ad-sec ad-sec--others','aria-labelledby':'ad-others-h'});
 const head=sectionHead('More Awards','다른 시상식');
 head.querySelector('h2').id='ad-others-h';
 head.append(h('a',{class:'ab-chip',href:'projects.html#awards'},'전체 목록'));
 sec.append(head);
 const list=h('ul',{class:'ad-others'});
 for(const a of rest){
   list.append(h('li',{},h('a',{class:'ad-other',href:'award-detail.html?id='+encodeURIComponent(a.id)},
     h('span',{class:'ad-other__poster'},a.poster?h('img',{src:a.poster,alt:'',loading:'lazy',decoding:'async'}):null),
     h('span',{class:'ad-other__year',lang:'en'},'Awards · '+a.year),   // 메타 한 형식(콜라보 상세 '다른 프로젝트'와 같게, F-R3 R3-6)
     h('strong',{class:'ad-other__name'},a.name))));
 }
 sec.append(list);
 return sec;
}

/* 실행(상수 선언 뒤에 둬야 TDZ 없음) */
if(type!=='collab')renderAward(externalAwards.find(item=>item.id===id));   // collab은 이동 중이라 그리지 않음

// R6(F-R5-QA P3-1): 가로 스크롤 '다른 시상식'에서 반쯤 걸친 카드에 Tab하면 그 카드가 보이도록 줄을 넘김(scroll-snap mandatory가 기본 스크롤을 붙잡음)
document.addEventListener('focusin', e => {
  const li = e.target.closest?.('.ad-others li');
  const row = li?.parentElement;
  if (!row || row.scrollWidth <= row.clientWidth) return;
  const r = li.getBoundingClientRect(), v = row.getBoundingClientRect();
  if (r.left >= v.left && r.right <= v.right) return;
  const pad = parseFloat(getComputedStyle(row).scrollPaddingInlineStart) || 0;
  row.scrollTo({ left: row.scrollLeft + r.left - v.left - pad, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
});
