// Keep the original GIF clock in sync with the intro shell, stopping before it loops.
export const DURATION=3.52;
const src=new URL('../img/earth-u.gif',import.meta.url);
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
const focus=[.43,.53,.62,.69,.74,.78,.8,.81,.81,.80,.78,.75,.72,.69,.665,.635,.61,.58,.56,.54,.52,.51,.5,.5,.5,.5,.5,.5,.5,.5];

export function run(shell){
  const el=shell.root;
  const canvas=document.createElement('canvas');
  canvas.width=640;canvas.height=360;
  const ctx=canvas.getContext('2d');
  el.append(canvas);
  let decoder,native,frame=-1,pending=false;
  function fallback(){
    if(shell.ended||native)return;
    native=new Image();
    native.alt='';
    native.src=src;
    canvas.replaceWith(native);
  }
  async function decode(t){
    const index=Math.min(29,Math.max(0,Math.floor(t*10)));
    if(!decoder||pending||frame===index||native)return;
    pending=true;
    try{
      const {image}=await decoder.decode({frameIndex:index});
      ctx.drawImage(image,0,0);image.close();frame=index;
    }catch{fallback()}finally{pending=false}
  }
  if('ImageDecoder' in window){
    fetch(src,{signal:shell.signal}).then(res=>{
      if(!res.ok)throw Error();
      if(shell.ended)return;
      decoder=new ImageDecoder({data:res.body,type:'image/gif'});
      decode(shell.now());
    }).catch(fallback);
  }else fallback();

  shell.onFrame(t=>{
    decode(t);
    const n=Math.min(29,Math.max(0,t*10)),i=Math.floor(n);
    const f=focus[i]+(focus[Math.min(i+1,29)]-focus[i])*(n-i);
    const obj=native||canvas;
    const dx=Math.max(0,640-360*innerWidth/innerHeight);
    const left=dx?Math.max(0,Math.min(1,.5+(f-.5)*640/dx)):0.5;
    obj.style.objectPosition=(100*left)+'% 50%';
    const rise=smooth((t-2.88)/.48);
    obj.style.transform='translateY('+(-rise*5)+'%) scale('+(1+.11*rise)+')';
    el.style.setProperty('--mist',smooth((t-2.65)/.57));
    if(native&&t>2.87)shell.overlay.style.visibility="hidden";
  });
  shell.handoff(2.68,{quiet:true,uAt:2.79,uDur:.87,poseAt(now,J){
    const {gx,gy,k}=J.home();
    const t=shell.now(),p=smooth((t-2.9)/.59);
    const height=Math.max(innerHeight,innerWidth*360/640);
    const bottom=innerHeight*.5+height*.30;
    const target=height*.40/(k*J.metrics().Ubase/.93);
    const fit=target+(1-target)*p;
    const settle=Math.sin(p*Math.PI)*Math.sin(5*p);
    return {gx,gy:gy+(bottom-gy)*(1-p),k:k*fit,
      sx:1+.17*(1-p),sy:.92+.08*p+.055*settle,rot:0,tiltZ:-.12*p,idleW:p,shadow:.9*p};
  }});
  shell.animate(shell.overlay,[{opacity:1},{opacity:0}],{at:'ImageDecoder' in window?2.92:2.62,dur:.36,easing:'ease-in-out'});
  shell.at(DURATION,shell.end);
  return ()=>{decoder?.close()};
}
