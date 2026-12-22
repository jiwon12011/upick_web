const enabled=matchMedia('(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)');
let active;
let timer;
let popup;

function clearPreview(){
  clearTimeout(timer);
  popup?.remove();
  popup=null;
  active=null;
}

function position(x,y){
  if(!popup)return;
  const width=popup.offsetWidth;
  const height=popup.offsetHeight;
  popup.style.left=Math.max(8,Math.min(x+22,innerWidth-width-8))+'px';
  popup.style.top=Math.max(8,Math.min(y+22,innerHeight-height-8))+'px';
}

export function enableHoverPreview(card,item){
  card.addEventListener('pointerenter',event=>{
    if(!enabled.matches||event.pointerType!=='mouse')return;
    clearPreview();
    active=card;
    let x=event.clientX,y=event.clientY;
    card.onpointermove=move=>{x=move.clientX;y=move.clientY;position(x,y)};
    timer=setTimeout(()=>{
      if(active!==card)return;
      popup=document.createElement('div');
      popup.className='sc-hover-preview';
      popup.setAttribute('aria-hidden','true');
      if(item.id&&item.watch){
        const frame=document.createElement('iframe');
        frame.title='영상 미리보기';
        frame.allow='autoplay; encrypted-media';
        frame.referrerPolicy='strict-origin-when-cross-origin';
        const fallback=document.createElement('img');
        fallback.src=item.poster;
        fallback.alt='';
        popup.append(fallback);
        frame.src='https://www.youtube.com/embed/'+encodeURIComponent(item.id)+
          '?autoplay=1&mute=1&controls=1&playsinline=1&enablejsapi=1&origin='+encodeURIComponent(location.origin);
        frame.addEventListener('load',()=>{
          frame.contentWindow?.postMessage(JSON.stringify({event:'listening'}),'https://www.youtube.com');
        });
        frame.className='preview-frame';
        popup.append(frame);
      }else if(item.video){
        const clip=document.createElement('video');
        clip.src=item.video;
        clip.muted=true;
        clip.autoplay=true;
        clip.playsInline=true;
        popup.append(clip);
      }
      if(!popup.childElementCount){clearPreview();return}
      document.body.append(popup);
      position(x,y);
    },400);
  });
  card.addEventListener('pointerleave',clearPreview);
  card.addEventListener('click',clearPreview);
}
window.addEventListener('scroll',clearPreview,{passive:true});
window.addEventListener('blur',clearPreview);
enabled.addEventListener('change',clearPreview);

window.addEventListener('message',event=>{
  if(event.origin!=='https://www.youtube.com'||!popup)return;
  const frame=popup.querySelector('iframe');
  if(!frame||event.source!==frame.contentWindow)return;
  let data;
  try{data=typeof event.data==='string'?JSON.parse(event.data):event.data}catch{return}
  if(data.event==='onReady'){
    frame.contentWindow.postMessage(JSON.stringify({event:'command',func:'mute',args:[]}),event.origin);
    frame.contentWindow.postMessage(JSON.stringify({event:'command',func:'playVideo',args:[]}),event.origin);
  }
  if(data.event==='infoDelivery'&&data.info?.playerState===1)frame.classList.add('is-playing');
});
