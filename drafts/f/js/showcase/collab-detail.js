import {collaborations} from './data.js';
import {externalAwards} from './award-data.js';

/* 콜라보 프로젝트 상세 — award-detail.html?type=collab&id={id}
   award-detail.js가 type==='collab'일 때 renderCollabDetail을 부른다(현재 award-detail.html head가 이 주소를 projects.html#collab으로 보낸다).
   구조·카드는 시상식 상세(.ad, css/award-detail.css)와 같은 문법, 콜라보 전용 칸만 .cd-*(css/collab-detail.css).
   히어로(커버·정보) → 다른 프로젝트만. 캠페인 내용 섹션은 실제 내용이 정해지면 새로 만든다. */

function h(tag,attrs,...children){
 const el=document.createElement(tag);
 for(const [key,value] of Object.entries(attrs||{})){
   if(value==null||value===false)continue;
   if(key==='class')el.className=value;else el.setAttribute(key,value===true?'':value);
 }
 for(const child of children.flat()){if(child!=null&&child!=='')el.append(child)}
 return el;
}
const dot=iso=>iso?iso.replaceAll('-','.'):'';
const dayCount=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5)+1;

function status(item){
 if(!item.start||!item.end)return null;
 const today=new Date().toISOString().slice(0,10);
 if(today<item.start)return ['soon','진행 예정'];
 if(today<=item.end)return ['live','진행 중'];
 return ['done','진행 종료'];
}

function sectionHead(key,eyebrow,title,meta){
 return h('div',{class:'ad-head'},
   h('div',{},h('p',{class:'ad-head__eyebrow',lang:'en'},eyebrow),h('h2',{class:'ad-head__title',id:'cd-'+key+'-h'},title)),
   meta?h('p',{class:'ad-head__meta'},meta):null);
}
const section=(key,...kids)=>h('section',{class:'ad-sec cd-sec','aria-labelledby':'cd-'+key+'-h'},...kids);

/* ───────── 히어로 ───────── */
function hero(item){
 const st=status(item);
 const cover=h('figure',{class:'cd-cover'});
 if(item.cover){
   cover.append(h('img',{src:item.cover,alt:item.title+' 앨범 커버',width:800,height:800,decoding:'async',fetchpriority:'high'}));
 }else{
   cover.classList.add('cd-cover--empty');
   cover.setAttribute('aria-hidden','true');
   cover.append(
     h('span',{class:'cd-cover__mark',lang:'en'},'KEY VISUAL'),
     h('strong',{class:'cd-cover__title',lang:'en'},item.title),
     item.album?h('span',{class:'cd-cover__album',lang:'en'},item.album):null);
 }
 const period=item.start&&item.end
   ?h('span',{},
       h('time',{datetime:item.start},dot(item.start)),' – ',
       h('time',{datetime:item.end},dot(item.end)),
       h('small',{},' · '+dayCount(item.start,item.end)+'일간'))
   :item.period||'준비 중';
 // 확인된 정보만 표에 넣는다(추측해서 채우지 않음). 아티스트는 데이터가 있을 때만.
 const facts=[
   item.artistName?['아티스트',item.artistName]:null,
   ['진행 기간',period]
 ].filter(Boolean);
 const info=h('div',{class:'ad-hero__info'},
   h('a',{class:'ab-chip ad-back',href:'projects.html#collab'},'← 프로젝트 목록'),
   h('p',{class:'ad-eyebrow',lang:'en'},'UPICK × COLLABORATION'),
   h('h1',{class:'ad-title',lang:'en'},item.title),
   item.album?h('p',{class:'ad-sub',lang:'en'},item.album):null,
   st?h('p',{class:'ad-status ad-status--'+st[0]},st[1]):null,
   h('dl',{class:'ad-facts'},facts.map(([k,v])=>h('div',{},h('dt',{},k),h('dd',{},v)))));
 return h('header',{class:'ad-hero cd-hero'},cover,info);
}

/* ───────── 다른 프로젝트: 다른 콜라보 + 최근 시상식 ───────── */
function others(item){
 const collabs=collaborations.filter(c=>c.id!==item.id).map(c=>({
   href:'award-detail.html?type=collab&id='+encodeURIComponent(c.id),kind:'Collaboration',title:c.title,poster:c.cover||c.poster,collab:true}));
 const awards=[...externalAwards].sort((a,b)=>b.sortDate.localeCompare(a.sortDate)).slice(0,4-Math.min(collabs.length,2)).map(a=>({
   href:'award-detail.html?id='+encodeURIComponent(a.id),kind:'Awards · '+a.year,title:a.name,poster:a.poster}));
 const rest=[...collabs.slice(0,2),...awards];
 const sec=section('others',sectionHead('others','More Projects','다른 프로젝트'));
 sec.classList.add('ad-sec--others');
 sec.querySelector('.ad-head').append(h('a',{class:'ab-chip',href:'projects.html'},'전체 목록'));
 sec.append(h('ul',{class:'ad-others'},rest.map(p=>h('li',{},h('a',{class:'ad-other',href:p.href},
   h('span',{class:'ad-other__poster'+(p.collab&&!p.poster?' cd-other__ph':'')},
     p.poster?h('img',{src:p.poster,alt:'',loading:'lazy',decoding:'async'}):p.collab?h('b',{lang:'en','aria-hidden':'true'},p.title):null),
   h('span',{class:'ad-other__year',lang:'en'},p.kind),
   h('strong',{class:'ad-other__name'},p.title))))));
 return sec;
}

/* ───────── 등장 모션: 히어로는 바로, 섹션은 화면에 들어올 때 한 번(WAAPI · reduced-motion이면 없음) ───────── */
const EASE='cubic-bezier(.2,.8,.2,1)';
function reveal(root){
 if(matchMedia('(prefers-reduced-motion: reduce)').matches||!Element.prototype.animate)return;
 const rise=(el,delay=0)=>el.animate([{opacity:0,transform:'translateY(24px)'},{opacity:1,transform:'none'}],{duration:800,delay,easing:EASE,fill:'backwards'});
 const heroBits=root.querySelectorAll('.cd-cover,.ad-hero__info>*');
 heroBits.forEach((el,i)=>rise(el,i*60));
 if(!('IntersectionObserver' in window))return;
 const secs=[...root.querySelectorAll('.cd-sec')].filter(s=>s.getBoundingClientRect().top>innerHeight);
 secs.forEach(s=>s.classList.add('cd-pre'));
 const io=new IntersectionObserver(entries=>{
   for(const e of entries){
     if(!e.isIntersecting)continue;
     io.unobserve(e.target);
     e.target.classList.remove('cd-pre');
     rise(e.target);
   }
 },{rootMargin:'0px 0px -12% 0px'});
 secs.forEach(s=>io.observe(s));
}

export function renderCollabDetail(root,id){
 root.classList.add('ad','cd');
 const item=collaborations.find(c=>c.id===id);
 if(!item){
   root.append(h('div',{class:'ad-empty ad-empty--page'},
     h('h1',{},'프로젝트 정보를 찾을 수 없습니다.'),
     h('a',{class:'ab-chip',href:'projects.html#collab'},'← 프로젝트 목록으로')));
   return;
 }
 document.title=item.title+' | UPICK';
 root.append(hero(item),others(item));
 reveal(root);
}
