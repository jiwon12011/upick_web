const tracks=[
  {label:'시상식',section:'#awards',color:'AWARDS'},
  {label:'아티스트 감사 인사',section:'#thanks',color:'THANKS TO'},
  {label:'아티스트 콜라보',section:'#collab',color:'COLLABORATION'}
];

export function mountMix(){
  const root=document.querySelector('.project-mix');
  if(!root)return;
  const mix=root.querySelector('.sc-mix');
  const cover=root.querySelector('.sleeve');
  const ticket=root.querySelector('.mix-ticket');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let current=0;
  function select(index){
    current=(index+tracks.length)%tracks.length;
    const track=tracks[current];
    mix.dataset.track=String(current);
    cover.querySelector('.mix-volume').textContent='VOL. 0'+(current+1);
    cover.setAttribute('aria-label','현재 '+track.label+'. 다음 앨범 보기');
    ticket.href=track.section;
    ticket.querySelector('.ticket-name').textContent=track.color;
    ticket.setAttribute('aria-label',track.label+' 섹션 보기');
    if(!reduced.matches){
      cover.getAnimations().forEach(animation=>animation.cancel());
      cover.animate(
        [{opacity:.75,transform:'translateY(7px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:450,easing:'cubic-bezier(.16,1,.3,1)'}
      );
    }
  }
  cover.addEventListener('click',()=>select(current+1));
  select(0);
}
