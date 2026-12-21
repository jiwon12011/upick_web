import {externalAwards} from './award-data.js';
const root=document.querySelector('#award-detail');
const id=new URLSearchParams(location.search).get('id');
const award=externalAwards.find(item=>item.id===id);
function node(tag,text){
 const el=document.createElement(tag);
 el.textContent=text;
 return el;
}
if(!award){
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
 const list=document.createElement('dl');
 for(const [category,winner] of award.winners){
   list.append(node('dt',category),node('dd',winner));
 }
 const source=node('a','시상식 관련 정보 ↗');
 source.href=award.source;
 source.target='_blank';
 source.rel='noopener noreferrer';
 source.className='ab-chip';
 root.append(back,title,period,image,heading,list,source);
}
