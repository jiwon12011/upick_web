import {externalAwards} from './award-data.js';
import {collaborations} from './data.js';
const root=document.querySelector('#award-detail');
const id=new URLSearchParams(location.search).get('id');
const type=new URLSearchParams(location.search).get('type');
const award=externalAwards.find(item=>item.id===id);
const collaboration=collaborations.find(item=>item.id===id);
function node(tag,text){
 const el=document.createElement(tag);
 el.textContent=text;
 return el;
}
if(type==='collab'&&collaboration){
 const item=collaboration;
 const back=node('a','← 프로젝트 목록');back.href='projects.html#collab';back.className='ab-chip';
 const title=node('h1',item.title);
 const intro=item.text?node('p',item.text):null;
 const meta=[item.subtitle,item.period&&'기간 '+item.period].filter(Boolean).map(text=>node('p',text));
 const cover=document.createElement('div');cover.className='collab-detail-cover';cover.setAttribute('role','img');cover.setAttribute('aria-label',item.title+' 프로젝트 이미지 영역');
 if(item.poster){const image=document.createElement('img');image.src=item.poster;image.alt=item.title+' 프로젝트 이미지';cover.append(image)}
 else cover.append(node('span','PROJECT IMAGE'));
 root.append(back,title,...meta);
 if(intro)root.append(intro);
 root.append(cover);
 const detailSections=[['기획 의도',item.goal],['진행 과정',item.process],['프로젝트 결과',item.result]].filter(([,body])=>body);
 if(detailSections.length){
   const heading=node('h2','프로젝트 소개');
   const sections=document.createElement('div');sections.className='collab-detail-sections';
   for(const [label,body] of detailSections){
     const section=document.createElement('section');section.append(node('h3',label),node('p',body));sections.append(section);
   }
   root.append(heading,sections);
 }
}else if(!award){
 root.append(node('h1','시상식 정보를 찾을 수 없습니다.'));
}else{
 const back=node('a','← 프로젝트 목록');
 back.href='projects.html#awards';
 back.className='ab-chip';
 const title=node('h1',award.name);
 const period=node('p',award.year+'년 · 투표 기간 '+award.period);
 const image=document.createElement('div');
 image.className='award-poster detail-poster';
 if(award.poster){
   const photo=document.createElement('img');
   photo.src=award.poster;
   photo.alt=award.name+' 포스터';
   image.append(photo);
 }else{
   image.setAttribute('role','img');
   image.setAttribute('aria-label',award.name+' 포스터 이미지 자리');
 }
 const heading=node('h2','부문별 수상자');
 const list=document.createElement('div');
 list.className='award-winner-grid';
 if(award.winners.length){
   for(const [index,[category,winner]] of award.winners.entries()){
     const item=document.createElement('article');item.className='award-winner';
     const photo=document.createElement('div');photo.className='award-winner__photo';photo.setAttribute('role','img');photo.setAttribute('aria-label',winner+' 사진 영역');
     photo.append(node('span',winner.trim().slice(0,2)));
     item.append(photo,node('small',category),node('strong',winner));list.append(item);
   }
 }else{
   list.classList.add('award-winner-grid--pending');
   list.append(node('p','수상자 발표 대기 중입니다. 투표 부문과 결과가 공개되면 이곳에 업데이트됩니다.'));
 }
 const source=node('a','시상식 관련 정보 ↗');
 source.href=award.source;
 source.target='_blank';
 source.rel='noopener noreferrer';
 source.className='ab-chip';
 root.append(back,title,period,image,heading,list,source);
}
