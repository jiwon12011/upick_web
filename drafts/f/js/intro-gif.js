// Keep the original GIF clock in sync with the intro shell, stopping before it loops.
export const DURATION=3.7;   // 착지(LAND≈3.61) 출렁임 이벤트까지. 오버레이는 3.28에 이미 다 걷힘(GIF 프레임은 29에서 멈춤)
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
  // 마지막 전환 = 기본 인트로(sky, js/intro.js cover()·poseAt·heroIn)와 같은 착지:
  // GIF 속 U 자리에서 3D 젤리 U로 교체 → 한 바퀴 돌며 세로로 늘어나 홈으로 → 호버 → elastic 착지(스쿼시·그림자 눌림·출렁임 kick)
  // + 제목 글자 젤리 팝(브랜드 4색 계단 → 잉크)·오브 스프링·내비 낙하(셸 기본 heroEnter, quiet 없음). 시간 비율은 sky DESK/MOB 그대로
  const mob=shell.mobile;
  const MV=mob?.45:.51,HV=mob?.08:.10,EL=mob?.25:.26;   // 이동(회전) / 호버 / elastic 착지(s). sky: (land-hover-XFADE) / hover / spin-land
  const U_AT=2.79,M0=3.0,LAND=M0+MV+HV;                   // M0 = 회전 시작(오버레이가 걷히기 시작한 뒤라 회전이 보인다)
  const EP=.94,EH=.97,SPIN_K=.65;
  const eio=u=>u<.5?4*u**3:1-(-2*u+2)**3/2;
  const el7=(()=>{const a=1,p=.7,s=p/(2*Math.PI)*Math.asin(1/a);return t=>t<=0?0:t>=1?1:a*2**(-10*t)*Math.sin((t-s)*2*Math.PI/p)+1})();
  const lerp=(a,b,t)=>a+(b-a)*t, cl=x=>Math.max(0,Math.min(1,x));
  shell.handoff(2.68,{uAt:U_AT,uDur:LAND+EL-U_AT,heroDelay:Math.max(0,LAND-.18-2.68-.22),poseAt(now,J){
    const {gx,gy,k}=J.home();
    const ts=shell.now()-M0;
    // 시작 포즈 = GIF U(화면 아래, 크게, 살짝 눌림)
    const height=Math.max(innerHeight,innerWidth*360/640);
    const bottom=innerHeight*.5+height*.30;
    const k0=k*height*.40/(k*J.metrics().Ubase/.93);
    const u1=cl(ts/MV),ul=cl((ts-MV-HV)/EL),landed=ts>=MV+HV;
    const e=landed?lerp(EH,1,1-(1-ul)**3):ts>=MV?lerp(EP,EH,cl((ts-MV)/HV)):EP*eio(u1);
    const el=el7(ul),es=eio(cl(ts/(MV*SPIN_K)));
    const A=landed?.46*(1-el):.46*u1*u1;                 // 늘어남 → 착지 때 elastic으로 스쿼시까지
    const g=1-eio(u1);                                    // GIF 눌림(가로 1.17·세로 .92)이 이동하며 풀린다
    const press=landed?.1*Math.sin(Math.PI*cl(ul/.6)):0;
    return {gx,gy:landed?lerp(lerp(bottom,gy,EH),gy,el):lerp(bottom,gy,e),k:lerp(k0,k,e),
      sx:(1-A*.09)*(1+.17*g),sy:(1+A*.22)*(1-.08*g),rot:Math.PI*2*(1-es),tiltZ:-.12*e,idleW:e,shadow:.9*e+press};
  }});
  shell.at(LAND,()=>shell.heroU()?.kick?.(.55));          // 착지 출렁임(sky KICK과 같은 세기)
  shell.animate(shell.overlay,[{opacity:1},{opacity:0}],{at:'ImageDecoder' in window?2.92:2.62,dur:.36,easing:'ease-in-out'});
  shell.at(DURATION,shell.end);
  return ()=>{decoder?.close()};
}
