import {youtubeAds} from './youtube-ads.js';

const TILE_COUNTS=[3,7,10,12,12,10,7,3];
const TILE_TOTAL=TILE_COUNTS.reduce((sum,n)=>sum+n,0);

// Prefer different artists and locations across neighboring tiles.
function selectThumbnails(){
  const ids=new Set(),artists=new Map(),locations=new Map(),countries=new Map();
  const pool=youtubeAds.filter(item=>{
    if(ids.has(item.id))return false;
    ids.add(item.id);
    return true;
  }).map((item,index)=>({
    item,index,
    artist:(item.artist||item.id).replace(/^.*?\]\s*/,'').toLowerCase().trim(),
    location:(item.location||'').toLowerCase().trim()
  }));
  const selected=[];
  let lastLocation='';
  while(pool.length&&selected.length<TILE_TOTAL+24){
    let best=0,bestScore=Infinity;
    for(let i=0;i<pool.length;i++){
      const p=pool[i];
      const score=p.index*.015+(artists.get(p.artist)||0)*300+
        (locations.get(p.location)||0)*18+(countries.get(p.item.country)||0)*2+
        (p.location===lastLocation?90:0);
      if(score<bestScore){best=i;bestScore=score}
    }
    const p=pool.splice(best,1)[0];
    selected.push(p.item);
    artists.set(p.artist,(artists.get(p.artist)||0)+1);
    locations.set(p.location,(locations.get(p.location)||0)+1);
    countries.set(p.item.country,(countries.get(p.item.country)||0)+1);
    lastLocation=p.location;
  }
  return selected;
}

async function loadThumbnails(){
  const candidates=selectThumbnails(),images=[];
  async function load(item){
    for(const size of ['mqdefault','hqdefault']){
      const image=new Image();
      image.crossOrigin='anonymous';
      image.src='https://i.ytimg.com/vi/'+item.id+'/'+size+'.jpg';
      let timer;
      try{
        await Promise.race([image.decode(),new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error('Thumbnail timeout')),5000);
        })]);
        return image;
      }catch{}finally{clearTimeout(timer)}
    }
    return null;
  }
  for(let i=0;i<candidates.length&&images.length<TILE_TOTAL;i+=16){
    const batch=await Promise.all(candidates.slice(i,i+16).map(load));
    images.push(...batch.filter(Boolean));
  }
  return images.slice(0,TILE_TOTAL);
}


// Bake latitude bands once. Each band wraps at its own circumference.
function makeBands(images){
  let imageIndex=0;
  return TILE_COUNTS.map((count,row)=>{
    const strip=document.createElement('canvas');
    const w=320,h=216;
    strip.width=count*w;
    strip.height=h;
    const ctx=strip.getContext('2d');
    ctx.fillStyle='#fff4f6';
    ctx.fillRect(0,0,strip.width,h);
    for(let i=0;i<count;i++){
      const image=images[imageIndex++];
      if(!image)continue;
      const scale=Math.max(w/image.width,h/image.height);
      const dw=image.width*scale, dh=image.height*scale;
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(i*w+3,3,w-6,h-6,14);
      ctx.clip();
      ctx.drawImage(image,i*w+(w-dw)/2,(h-dh)/2,dw,dh);
      ctx.restore();
    }
    return {width:strip.width,height:h,pixels:new Uint32Array(ctx.getImageData(0,0,strip.width,h).data.buffer)};
  });
}

export async function mountArt(){
  const stage=document.querySelector('#constellation');
  const images=await loadThumbnails();
  if(!images.length)return;
  const bands=makeBands(images);
  const canvas=document.createElement('canvas');
  stage.append(canvas);
  const ctx=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let frame,pixels,lines,visible=false,raf,last=0,phase=0,velocity=0,drag=null;

  // Project onto a single sphere. Rotation only shifts each scanline's texture.
  function resize(){
    const size=Math.min(920,Math.ceil(canvas.clientWidth*devicePixelRatio));
    if(!size)return;
    canvas.width=canvas.height=size;
    frame=ctx.createImageData(size,size);
    pixels=new Uint32Array(frame.data.buffer);
    lines=[];
    for(let y=0;y<size;y++){
      const v=(2*y+1)/size-1;
      const latitude=(Math.asin(v)/Math.PI+.5)*bands.length;
      const band=bands[Math.floor(latitude)];
      const r=Math.sqrt(1-v*v)*size/2;
      const start=Math.ceil(size/2-r-.5);
      const u=new Uint16Array(size-2*start);
      for(let x=0;x<u.length;x++){
        const longitude=Math.asin((x+start+.5-size/2)/r);
        u[x]=(.5+longitude/(2*Math.PI))*band.width;
      }
      lines.push({band,u,index:y*size+start,base:Math.floor(latitude%1*band.height)*band.width});
    }
    paint();
  }
  function paint(){
    for(const {band,u,index,base} of lines){
      const shift=Math.floor((phase+1)%1*band.width);
      for(let x=0;x<u.length;x++){
        const col=u[x]+shift;
        pixels[index+x]=band.pixels[base+(col>=band.width?col-band.width:col)];
      }
    }
    ctx.putImageData(frame,0,0);
  }
  function tick(now){
    if(!visible||reduced)return;
    raf=requestAnimationFrame(tick);
    if(now-last<30||!frame)return;
    const dt=Math.min(now-last,80);
    last=now;
    if(drag)return;
    velocity+=(1/46000-velocity)*(1-Math.exp(-dt/340));
    phase=(phase+velocity*dt)%1;
    paint();
  }
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    cancelAnimationFrame(raf);
    if(visible)raf=requestAnimationFrame(tick);
  }).observe(stage);

  stage.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    stage.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,time:e.timeStamp};
    velocity=0;
  };
  stage.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const delta=(drag.x-e.clientX)/(stage.clientWidth*Math.PI);
    phase=(phase+delta)%1;
    velocity=Math.max(-.00065,Math.min(.00065,delta/Math.max(8,e.timeStamp-drag.time)));
    drag.x=e.clientX;
    drag.time=e.timeStamp;
    if(frame)paint();
  };
  stage.onlostpointercapture=e=>{
    if(drag?.id!==e.pointerId)return;
    if(e.timeStamp-drag.time>90)velocity=0;
    drag=null;
  };
  stage.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    phase=(phase+(e.key==='ArrowLeft'?1:-1)/12)%1;
    velocity=0;
    if(frame)paint();
  };
}
