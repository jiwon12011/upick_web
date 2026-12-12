
// 푸터: 모바일·태블릿 사업자 정보 토글 + 하늘 모션(응원봉 객석 → 불꽃, 캔버스 하나) + 티켓 스텁 반응
//  화면 밖(IO)·탭 숨김·재생/정지 토글·동작 줄이기에서 멈춤(동작 줄이기 = 정지 한 장면)
(()=>{
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 // 고정 시드 난수(객석·별 배치가 새로고침마다 같게)
 const rng=(seed)=>()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646;};
 // 카드 자리(무대 기준). 카드가 폭 대부분을 차지하면(태블릿·모바일) 하늘 연출은 카드 아래 띠에만, 아니면(데스크톱) 카드 오른쪽에만
 const cardBox=(footer,stage)=>{
  const c=footer.querySelector('.upf-content').getBoundingClientRect(),s=stage.getBoundingClientRect();
  const right=s.width?(c.right-s.left)/s.width:0;
  return {bottom:c.bottom-s.top,right,wide:right>.6};
 };

 document.querySelectorAll('[data-upf]').forEach((footer)=>{
  if(footer.dataset.motionReady) return;
  footer.dataset.motionReady='1';
  const detailsToggle=footer.querySelector('.upf-details-button');
  if(detailsToggle){
   footer.setAttribute('data-details-ready','');
   detailsToggle.addEventListener('click',()=>{
    const expanded=detailsToggle.getAttribute('aria-expanded')==='true';
    detailsToggle.setAttribute('aria-expanded',String(!expanded));
    footer.toggleAttribute('data-details-open',!expanded);
   });
  }

  const stage=footer.querySelector('.upf-stage');
  const toggle=footer.querySelector('.upf-toggle');
  let visible=false,paused=false;
  const scene=lightsScene(footer,stage);
  ticketLink(footer,stage);

  const sync=()=>{
   const enabled=!motion.matches;
   const running=enabled&&visible&&!paused&&!document.hidden;
   stage.classList.toggle('is-in-view',visible||motion.matches);
   stage.classList.toggle('is-playing',running);
   scene.run(running,enabled);
   toggle.hidden=!enabled;
   toggle.setAttribute('aria-pressed',String(paused));
   toggle.title=paused?'푸터 모션 재생':'푸터 모션 일시정지';
  };
  toggle.addEventListener('click',()=>{paused=!paused;sync()});
  motion.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window){
   const io=new IntersectionObserver(entries=>{visible=!!entries[0]?.isIntersecting;sync()},{threshold:0.2});
   io.observe(stage);
  } else visible=true;
  sync();
 });

 // 티켓 스텁 ↔ 불꽃: 스텁 가장자리 → 불꽃 하늘 점선 궤적. 터질 때마다(upf:burst) 빛 점이 궤적을 타고 스텁으로 와서 ★이 그 색으로 0.6s.
 //  동작 줄이기·정지면 불꽃이 안 터지므로 궤적만 고정으로 남음
 function ticketLink(footer,stage){
  const path=footer.querySelector('.upf-trail-path'),dot=footer.querySelector('.upf-trail-dot'),star=footer.querySelector('.upf-stub-star');
  if(!path||!dot||!star)return;
  let P=null;
  const layout=()=>{
   const s=stage.getBoundingClientRect(),c=footer.querySelector('.upf-content').getBoundingClientRect();
   const W=s.width,H=s.height,L=c.left-s.left,T=c.top-s.top,R=c.right-s.left,B=c.bottom-s.top;
   if(!W)return;
   const cb=cardBox(footer,stage),mob=W<601;
   // P0 = 하늘 끝(불꽃 쪽), P2 = 스텁 가장자리. 무대 빔(가운데)을 피해 바깥쪽으로 휨
   if(!cb.wide)P=[R+(W-R)*.13,T+(B-T)*.02,R+(W-R)*.02,T+(B-T)*.2,R+1,T+(B-T)*.42];
   else if(mob)P=[L+(R-L)*.07,B+(H-B)*.3,L+(R-L)*.1,B+(H-B)*.08,L+(R-L)*.2,B+1];
   else P=[Math.min(W-14,R+(W-R)*.55),B+(H-B)*.3,R-6,B+(H-B)*.08,R-32,B+1];
   const g=footer.querySelector('#upf-trail-g');   // 하늘 쪽 끝은 옅게 사라지게
   if(g){g.setAttribute('x1',P[0]);g.setAttribute('y1',P[1]);g.setAttribute('x2',P[4]);g.setAttribute('y2',P[5]);}
   path.setAttribute('d',`M${P[0].toFixed(1)} ${P[1].toFixed(1)}Q${P[2].toFixed(1)} ${P[3].toFixed(1)} ${P[4].toFixed(1)} ${P[5].toFixed(1)}`);
  };
  layout();
  if('ResizeObserver' in window){const ro=new ResizeObserver(layout);ro.observe(stage);ro.observe(footer.querySelector('.upf-content'));}
  if(document.fonts)document.fonts.ready.then(layout);
  const at=(u)=>{const v=1-u;return [v*v*P[0]+2*v*u*P[2]+u*u*P[4],v*v*P[1]+2*v*u*P[3]+u*u*P[5]];};
  footer.addEventListener('upf:burst',(e)=>{
   layout();
   if(!P||!dot.animate)return;
   const col=e.detail.color,frames=[];
   for(let i=0;i<=12;i++){const u=i/12,e2=u<.5?2*u*u:1-Math.pow(-2*u+2,2)/2,[x,y]=at(e2);frames.push({transform:`translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`,opacity:i===0?0:i===1?.9:i>=11?.4:.9});}
   dot.style.setProperty('--c',col);
   dot.animate(frames,{duration:900,delay:120,easing:'linear',fill:'none'});
   star.animate([{color:'var(--ink)',textShadow:'none'},{color:col,textShadow:`0 0 6px ${col}`,offset:.2},{color:col,textShadow:`0 0 6px ${col}`,offset:.8},{color:'var(--ink)',textShadow:'none'}],{duration:750,delay:1000,easing:'ease-out'});
  });
 }

 function lightsScene(footer,stage){
  const sky=footer.querySelector('.upf-sky');
  const cv=footer.querySelector('.upf-sky-crowd');
  const ctx=cv.getContext('2d');
  if(!ctx)return {run(){}};
  const TAU=Math.PI*2,DEG=Math.PI/180;
  const PAL=[[255,155,99],[255,111,142],[233,106,180],[185,155,242],[143,178,255]];   // #FF9B63 #FF6F8E #E96AB4 #B99BF2 #8FB2FF
  const GOLD=[255,180,104];   // 버드나무 금빛-피치
  const mk=(w,h,fn)=>{const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);return c;};
  const rgba=([r,g,b],a)=>`rgba(${r},${g},${b},${a})`;
  const mix=([r,g,b],k)=>[r+(255-r)*k|0,g+(255-g)*k|0,b+(255-b)*k|0];
  const COLS=[...PAL,GOLD];   // 스프라이트 색 인덱스(5 = 금빛)
  // 스프라이트(4배 해상도로 한 번만 그림)
  const glow=COLS.map(c=>mk(64,64,(x,w)=>{const g=x.createRadialGradient(32,32,0,32,32,32);
   g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.1,rgba(mix(c,.55),1));g.addColorStop(.3,rgba(c,.42));g.addColorStop(.62,rgba(c,.1));g.addColorStop(1,rgba(c,0));x.fillStyle=g;x.fillRect(0,0,w,w);}));
  const haze=COLS.map(c=>mk(64,64,(x,w)=>{const g=x.createRadialGradient(32,32,0,32,32,32);   // 잔광·연기: 아주 옅고 넓게
   g.addColorStop(0,rgba(mix(c,.5),.9));g.addColorStop(.45,rgba(mix(c,.3),.35));g.addColorStop(1,rgba(c,0));x.fillStyle=g;x.fillRect(0,0,w,w);}));
  const dot=PAL.map(c=>mk(16,16,(x,w)=>{const g=x.createRadialGradient(8,8,0,8,8,8);
   g.addColorStop(0,rgba(mix(c,.6),1));g.addColorStop(.45,rgba(c,.75));g.addColorStop(1,rgba(c,0));x.fillStyle=g;x.fillRect(0,0,w,w);}));
  const stick=PAL.map(c=>mk(12,48,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);   // 막대: 위 밝음 → 아래로 흐려짐, 둥근 머리
   g.addColorStop(0,rgba(mix(c,.6),1));g.addColorStop(.4,rgba(c,.95));g.addColorStop(1,rgba(c,.05));
   x.fillStyle=g;x.beginPath();x.moveTo(0,6);x.arc(6,6,6,Math.PI,0);x.lineTo(12,h);x.lineTo(0,h);x.closePath();x.fill();}));
  const beam=mk(64,256,(x,w,h)=>{const g=x.createLinearGradient(0,h,0,0);   // 무대 빔: 아래(광원) 좁고 진함 → 위로 퍼지며 0
   g.addColorStop(0,'rgba(255,240,248,1)');g.addColorStop(.55,'rgba(255,236,246,.45)');g.addColorStop(1,'rgba(255,236,246,0)');
   x.fillStyle=g;const t0=Math.tan(1*DEG)*h,t1=Math.tan(7*DEG)*h,s=w/2/t1;x.beginPath();x.moveTo(w/2-t0*s,h);x.lineTo(w/2+t0*s,h);x.lineTo(w,0);x.lineTo(0,0);x.closePath();x.fill();});
  // cubic-bezier(.16,.84,.3,1)
  const bez=(p1x,p1y,p2x,p2y)=>(u)=>{let t=u;for(let i=0;i<6;i++){const x=3*(1-t)*(1-t)*t*p1x+3*(1-t)*t*t*p2x+t*t*t-u,dx=3*(1-t)*(1-t)*p1x+6*(1-t)*t*(p2x-p1x)+3*t*t*(1-p2x);if(Math.abs(x)<1e-4||!dx)break;t-=x/dx;}t=Math.min(1,Math.max(0,t));return 3*(1-t)*(1-t)*t*p1y+3*(1-t)*t*t*p2y+t*t*t;};
  const rise=bez(.16,.84,.3,1);
  const eio=(u)=>.5-.5*Math.cos(Math.PI*u);   // easeInOutSine
  let R=Math.random,quiet=false;   // 동작 줄이기 정지 화면에서는 고정 시드 + 반응 이벤트 없음

  let W=0,H=0,dpr=1,hz=0,sx=0,mobile=false,wide=true,people=[],bg=[],tail=140,skyT=0,xMin=0,sc=1;
  const layout=()=>{
   const sr=stage.getBoundingClientRect(),cr=footer.querySelector('.upf-content').getBoundingClientRect();
   const cardB=cr.bottom-sr.top,cardR=(cr.right-sr.left)/W;
   wide=cardR<.6;   // 카드가 왼쪽(데스크톱·1024)
   mobile=W<601;
   hz=Math.round(mobile?H-Math.max(140,H*.18):H*.8);
   sx=wide?W*.62:W*.5;
   tail=mobile?90:140;
   sc=Math.min(1.15,Math.max(.62,W/1440));   // 불꽃 크기 배율
   skyT=wide?0:cardB+8;                       // 하늘 영역 위끝(카드 아래 띠면 카드 바닥)
   xMin=wide?cardR+.05:.08;
   // 배경 별(아주 옅게): 하늘에서 카드 피해서
   const r=rng(19),n=mobile?10:20;bg=[];
   for(let i=0;i<400&&bg.length<n;i++){
    const x=r()*W,y=hz*(.08+r()*.84);
    if(x>cr.left-sr.left-12&&x<cr.right-sr.left+12&&y>cr.top-sr.top-12&&y<cardB+12)continue;
    bg.push({x,y,s:.6+r()*.8,a:.2+r()*.3,ph:r()*TAU,f:.5+r()*.6});
   }
   // 객석: 원근 6줄(모바일 4). 개수 1440 420 · 1024 320 · 768 240 · 390 140
   const total=Math.round(W>=1024?320+(Math.min(W,1440)-1024)*100/416:W>=768?240+(W-768)*80/256:W>=390?140+(W-390)*100/378:Math.max(110,140*W/390));
   const rows=mobile?4:6,band=H-hz,nb=W>=1200?6:W>=900?5:4;
   const order=[0,1,2,3,4,1].slice(0,nb);   // 팬덤 블록 주색(복숭아 · 핑크 · 마젠타 · 라벤더 · 블루 · 핑크)
   const rp=rng(7);people=[];
   const weights=Array.from({length:rows},(_,i)=>1.5-i/(rows-1)*.8),ws=weights.reduce((a,b)=>a+b,0);
   for(let i=0;i<rows;i++){
    const d=i/(rows-1),front=i>=rows/2,n=Math.round(total*weights[i]/ws);
    const y=hz+band*(.07+.86*Math.pow(d,1.25));
    for(let j=0;j<n;j++){
     const x=(j+.15+rp()*.7)/n*W;
     const blk=Math.min(nb-1,Math.floor(x/W*nb)),col=rp()<.75?order[blk]:order[(blk+1)%nb];
     const jy=(rp()-.5)*band/rows*.9;
     people.push(front?{x,y:y+jy,d,front:1,c:col,w:2+rp(),h:(7+rp()*5)*(mobile?.85:1)*(.85+d*.25),tilt:(rp()-.5)*16*DEG,br:(6+rp()*3)*(.8+d*.3),ph:rp()*TAU,a:.55+d*.3,off:0}
                      :{x,y:y+jy*.7,d,front:0,c:col,r:1+rp()*(.6+d),ph:rp()*TAU,a:.35+d*.5+rp()*.1,off:0});
    }
   }
   people.sort((a,b)=>a.y-b.y);
   sky.style.setProperty('--hz',hz+'px');sky.style.setProperty('--sx',(sx/W*100).toFixed(1)+'%');
  };

  // ── 불꽃 상태 ──
  const HN=16;   // 버드나무 꼬리: 지난 위치 12개(2프레임마다 기록 ≈ .8s)
  // 객석은 버퍼 3장에 ⅓씩 번갈아 그림 → 각 ⅓은 10fps 갱신(흔들림 ±4°·파도 6px라 계단 안 보임), 프레임당 객석 비용 ⅓
  const NB=3,half=Array.from({length:NB},()=>document.createElement('canvas')),hctx=half.map(c=>c.getContext('2d'));
  let oy=0,par=0;
  const POOL=Array.from({length:240},()=>({on:0,hx:new Float32Array(HN),hy:new Float32Array(HN),hn:0,hk:0}));   // 입자 풀(재사용)
  let risers=[],shells=[],tints=[],nLive=0;
  const take=()=>{for(const p of POOL)if(!p.on){p.on=1;nLive++;return p;}return null;};
  const resize=()=>{
   const w=stage.clientWidth,h=stage.clientHeight;
   if(!w||!h||(w===W&&h===H))return false;
   W=w;H=h;dpr=Math.min(2,devicePixelRatio||1);
   cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr);
   layout();
   oy=Math.max(0,hz-40);for(const c of half){c.width=cv.width;c.height=Math.round((H-oy)*dpr);}
   risers.length=0;shells.length=0;tints.length=0;POOL.forEach(p=>p.on=0);nLive=0;
   return true;
  };

  // 파도 마루: 6.5s 주기, 왼(-.08W) → 오(1.08W) easeInOutSine. 가우시안 폭 W×.18
  const crestX=(t)=>{const u=(t%6500)/6500;return -W*.08+W*1.16*eio(u);};
  const crestG=(x,cx)=>{const s=W*.09,d=(x-cx)/s;return Math.exp(-.5*d*d);};

  // 쏘아 올림: 마루 위치 앞줄 막대에서 출발(120ms 반짝 → 소등 → 2.4s 뒤 재점등)
  const launch=(t,cx,kind)=>{
   if(risers.length+shells.length>=3)return false;
   if(cx<W*.04||cx>W*.96)return false;
   let best=null,bd=1e9;
   for(const p of people){if(!p.front||p.d<.4||p.off)continue;const dd=Math.abs(p.x-cx);if(dd<bd){bd=dd;best=p;}}
   if(!best)return false;
   const x0=best.x,y0=best.y-best.h-8;
   // 정점: 하늘 영역 25–45% 높이, x = 출발점 ±12%(카드 쪽은 피함)
   const pad=150*sc,x1=Math.min(W-pad,Math.max(W*xMin+pad,x0+(R()*2-1)*W*.12));   // 쉘 반지름만큼 카드·가장자리에서 띄움
   const y1=skyT+(hz-skyT)*(.25+R()*.2);
   best.off=t;
   const L=Math.hypot(x1-x0,y1-y0)||1;
   const k=kind||(R()<.62?'peony':R()<.7?'willow':'ring');
   risers.push({x0,y0,x1,y1,nx:-(y1-y0)/L,ny:(x1-x0)/L,c:best.c,t0:t+120,dur:2400,kind:k,sw:(R()<.5?-1:1)*(10+R()*8)});
   return true;
  };
  const posAt=(rz,u)=>{const e=rise(u),s=rz.sw*Math.sin(TAU*e)*(1-e*.4);return [rz.x0+(rz.x1-rz.x0)*e+rz.nx*s,rz.y0+(rz.y1-rz.y0)*e+rz.ny*s];};

  // 터짐: 쉘 3종. 속도·저항·중력은 px/s 단위(sc 배율)
  const burst=(t,x,y,c,kind)=>{
   const busy=shells.filter(q=>t-q.t0<2200).length;   // 피날레처럼 겹치면 입자 수를 줄여 프레임 예산 유지
   const n=Math.round((mobile?24+R()*8:36+R()*20)*(kind==='ring'?.8:1)*(busy>=2?.6:busy?.8:1));
   const col=kind==='willow'?5:c;
   const sh={x,y,c:col,t0:t,kind,ps:[]};
   shells.push(sh);
   const v0=(kind==='willow'?180:kind==='ring'?185:205)*sc;
   const tilt=R()*Math.PI,squash=.45+R()*.35;   // 링: 기울어진 타원
   for(let i=0;i<n;i++){
    const p=take();if(!p)break;
    p.sh=sh;sh.ps.push(p);
    const a=i/n*TAU+(R()-.5)*.18;
    let vx,vy;
    if(kind==='ring'){const ex=Math.cos(a),ey=Math.sin(a)*squash;vx=(ex*Math.cos(tilt)-ey*Math.sin(tilt))*v0;vy=(ex*Math.sin(tilt)+ey*Math.cos(tilt))*v0;}
    else{const sp=v0*(kind==='willow'?.75+R()*.35:.35+Math.pow(R(),.6)*.7);vx=Math.cos(a)*sp;vy=Math.sin(a)*sp;}
    p.x=x;p.y=y;p.vx=vx;p.vy=vy-14*sc;p.age=0;p.ph=R()*TAU;p.hn=0;p.hk=0;p.wil=kind==='willow';
    p.c=kind==='willow'?5:(R()<.8?c:(c+1)%5);
    p.life=kind==='willow'?3+R()*.6:1.6+R()*.6;
    p.drag=kind==='willow'?2.2:1.5;
    p.g=(kind==='willow'?74:46)*sc;
    p.tr=kind==='willow'?(18+R()*12)*sc:(6+R()*4)*Math.max(.8,sc);
    p.r=(kind==='willow'?2.2:2.9)*Math.max(.8,sc)*(.85+R()*.3);
   }
   tints.push({x,c:col===5?0:c,t0:t});
   if(!quiet)footer.dispatchEvent(new CustomEvent('upf:burst',{detail:{x,y,color:rgba(COLS[col],1),t}}));
  };

  const step=(dt)=>{   // 입자 물리(지수 공기저항 + 중력)
   for(const p of POOL){
    if(!p.on)continue;
    p.age+=dt;
    if(p.age>=p.life){p.on=0;nLive--;continue;}
    const k=Math.exp(-p.drag*dt);p.vx*=k;p.vy=p.vy*k+p.g*dt;
    p.x+=p.vx*dt;p.y+=p.vy*dt;
    if(p.wil&&(p.hk++&1)===0){p.hx.copyWithin(1,0);p.hy.copyWithin(1,0);p.hx[0]=p.x;p.hy[0]=p.y;if(p.hn<HN)p.hn++;}
   }
  };

  const drawCrowd=(c2,t,ts,cx,still,parity)=>{
   c2.setTransform(dpr,0,0,dpr,0,-dpr*oy);
   c2.clearRect(0,oy,W,H-oy);
   for(let i=parity;i<people.length;i+=NB){
    const p=people[i],g=crestG(p.x,cx);
    let lit=1;
    if(p.off){const o=t-p.off;if(o<120)lit=1.6;else if(o<2520)lit=0;else if(o<2900)lit=(o-2520)/380;else p.off=0;}
    if(!lit)continue;
    const a=Math.min(.85,p.a*(1+.35*g)*(.82+.18*Math.sin(ts*1.3+p.ph)))*Math.min(lit,1)+(lit>1?.15:0);
    if(p.front){
     const lift=6*g,ang=p.tilt+(still?0:4*DEG*Math.sin(TAU*ts/1.6+p.ph)),c=Math.cos(ang),s=Math.sin(ang);
     const hx=p.x+s*p.h,hy=p.y-lift-c*p.h;
     c2.globalAlpha=a;
     c2.setTransform(dpr*c,dpr*s,-dpr*s,dpr*c,dpr*p.x,dpr*(p.y-lift-oy));
     c2.drawImage(stick[p.c],-p.w/2,-p.h,p.w,p.h);
     c2.setTransform(dpr,0,0,dpr,0,-dpr*oy);
     const Rr=p.br*(1+.15*g)*(lit>1?1.4:1);
     c2.drawImage(glow[p.c],hx-Rr,hy-Rr,Rr*2,Rr*2);
    }else{
     const Rr=p.r*2.2,y=p.y-6*g*(.35+p.d*.5);
     c2.globalAlpha=a;c2.drawImage(dot[p.c],p.x-Rr,y-Rr,Rr*2,Rr*2);
    }
   }
   c2.globalAlpha=1;
  };
  const pts=[];   // 꼬리 점 재사용 버퍼

  const draw=(t,still)=>{
   const ts=t/1000,cx=still?W*.62:crestX(t);
   if(still){for(let k=0;k<NB;k++)drawCrowd(hctx[k],t,ts,cx,true,k);}
   else{drawCrowd(hctx[par],t,ts,cx,false,par);par=(par+1)%NB;}
   ctx.setTransform(dpr,0,0,dpr,0,0);
   ctx.clearRect(0,0,W,H);
   ctx.globalAlpha=1;
   for(const c of half)ctx.drawImage(c,0,oy,W,H-oy);
   // 터질 때 객석이 그 색으로 아주 살짝 물듦(.15, 0.6s): 그려진 객석 픽셀 위에만(source-atop)
   if(tints.length){
    ctx.globalCompositeOperation='source-atop';
    for(let i=tints.length-1;i>=0;i--){
     const k=(t-tints[i].t0)/600;
     if(k>=1||k<0){tints.splice(i,1);continue;}
     const env=k<.15?k/.15:1-(k-.15)/.85;
     ctx.globalAlpha=.15*env;ctx.fillStyle=rgba(mix(PAL[tints[i].c],.15),1);
     ctx.fillRect(0,hz-30,W,H-hz+30);
    }
    ctx.globalCompositeOperation='source-over';
   }
   // 무대 빔 3개: 지평선 무대 중심에서 위로, ±6° 9s sine
   const bl=hz*.92;
   for(let k=-1;k<=1;k++){
    const ang=(k*20+(still?0:6*Math.sin(TAU*ts/9+k*1.3)))*DEG,c=Math.cos(ang),s=Math.sin(ang),bs=bl/256;
    ctx.globalAlpha=.1;
    ctx.setTransform(dpr*c*bs,dpr*s*bs,-dpr*s*bs,dpr*c*bs,dpr*sx,dpr*hz);
    ctx.drawImage(beam,-32,-256);
   }
   ctx.setTransform(dpr,0,0,dpr,0,0);
   // 배경 별(흐림)
   for(const b of bg){const rr=b.s*2.4;ctx.globalAlpha=b.a*(.65+.35*Math.sin(ts*b.f+b.ph));ctx.drawImage(dot[4],b.x-rr,b.y-rr,rr*2,rr*2);}
   // 쉘: 잔광(1.5s) + 중심 섬광(80ms) + 입자.
   //  입자 꼬리는 쉘 하나당 선 두 번(길고 옅게 + 짧고 진하게)으로 묶어 그림 → 머리 쪽으로 밝아지는 잔상.
   //  머리는 부드러운 빛 스프라이트(끝 28%에서 반짝이며 사라짐), 가산은 은은히. 알파 상한 .9
   ctx.lineCap='round';
   for(let i=shells.length-1;i>=0;i--){
    const sh=shells[i],k=(t-sh.t0)/1000;
    if(k>4.2){shells.splice(i,1);continue;}
    if(k<1.5){const a=.14*Math.sin(Math.PI*Math.min(1,k/1.5))*(1-k/1.5*.4),rr=(70+40*k)*sc;ctx.globalAlpha=a;ctx.drawImage(haze[sh.c],sh.x-rr,sh.y+k*10*sc-rr,rr*2,rr*2);}
    if(k<.08&&k>=0){const a=.6*(1-k/.08),rr=22*sc;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=a;ctx.drawImage(glow[sh.c],sh.x-rr,sh.y-rr,rr*2,rr*2);ctx.globalCompositeOperation='source-over';}   // 섬광만 은은한 가산
    // 쉘 공통 알파(꼬리용): 가장 오래 사는 입자 기준이 아니라 평균 수명 기준
    let live=0,ua=0;
    for(const p of sh.ps){if(p.on&&p.sh===sh){live++;ua+=p.age/p.life;}}
    if(!live)continue;
    const u=ua/live,sa=Math.min(.9,(u<.05?u/.05:1)*(u>.72?1-(u-.72)/.28:1));
    ctx.strokeStyle=rgba(COLS[sh.c],1);
    const r0=sh.ps[0].r;
    if(sh.kind==='willow'){
     ctx.globalAlpha=sa*.3;ctx.lineWidth=r0*.55;ctx.beginPath();
     for(const p of sh.ps){if(!p.on||p.sh!==sh||p.hn<2)continue;ctx.moveTo(p.x,p.y);for(let k2=0;k2<p.hn;k2++)ctx.lineTo(p.hx[k2],p.hy[k2]);}
     ctx.stroke();
     ctx.globalAlpha=sa*.75;ctx.lineWidth=r0*.7;ctx.beginPath();
     for(const p of sh.ps){if(!p.on||p.sh!==sh||p.hn<2)continue;ctx.moveTo(p.x,p.y);for(let k2=0;k2<Math.min(3,p.hn);k2++)ctx.lineTo(p.hx[k2],p.hy[k2]);}
     ctx.stroke();
    }else{
     for(const pass of [0,1]){
      ctx.globalAlpha=sa*(pass?.8:.32);ctx.lineWidth=r0*(pass?.75:.6);ctx.beginPath();
      for(const p of sh.ps){
       if(!p.on||p.sh!==sh)continue;
       const sp=Math.hypot(p.vx,p.vy)||1,L=Math.min(p.tr,p.tr*.35+sp*.09)*(pass?.4:1);
       ctx.moveTo(p.x,p.y);ctx.lineTo(p.x-p.vx/sp*L,p.y-p.vy/sp*L);
      }
      ctx.stroke();
     }
    }
    for(const p of sh.ps){
     if(!p.on||p.sh!==sh)continue;
     const pu=p.age/p.life;
     let a=pu<.05?pu/.05:1;
     if(pu>.72){const f=(pu-.72)/.28;a*=(1-f)*(.55+.45*Math.sin(p.age*38+p.ph));}
     a=Math.min(.9,a);if(a<.02)continue;
     const rr=p.r*(p.wil?2.2:2.6*(1.1-pu*.4));
     ctx.globalAlpha=a*.55;ctx.drawImage(glow[p.c],p.x-rr,p.y-rr,rr*2,rr*2);
    }
   }
   // 쏘아 올리는 빛: 머리(흰 심 + 색 halo) + 꼬리(경로를 거슬러 점을 모아 4토막으로 → 폭 3→0, α .8→0). 정점에서 감속 → 0.15s 멈칫 → 터짐
   for(let i=risers.length-1;i>=0;i--){
    const rz=risers[i],el=t-rz.t0,u=el/rz.dur;
    if(u<0)continue;
    if(el>=rz.dur+150){burst(t,rz.x1,rz.y1,rz.c,rz.kind);risers.splice(i,1);continue;}
    const uc=Math.min(1,u),[hx,hy]=posAt(rz,uc),fade=u>1?1-(el-rz.dur)/150*.5:1;
    const tl=tail*(u>.85?Math.max(.25,1-(u-.85)/.15*.75):1);   // 정점 근처에선 꼬리가 줄어듦(감속)
    pts.length=0;pts.push(hx,hy,0);
    let px=hx,py=hy,acc=0,uu=uc;
    while(acc<tl&&uu>0){
     uu=Math.max(0,uu-.012);
     const [qx,qy]=posAt(rz,uu),seg=Math.hypot(qx-px,qy-py);
     if(seg<3&&uu>0)continue;
     acc+=seg;px=qx;py=qy;pts.push(qx,qy,acc);
    }
    ctx.strokeStyle=rgba(mix(PAL[rz.c],.45),1);
    const n=pts.length/3;
    for(let q=0;q<4;q++){
     const a0=Math.floor(q*(n-1)/4),a1=Math.floor((q+1)*(n-1)/4);if(a1<=a0)continue;
     const f=1-Math.min(1,pts[((a0+a1)>>1)*3+2]/tl);
     ctx.globalAlpha=.8*f*fade;ctx.lineWidth=Math.max(.3,3*f);
     ctx.beginPath();ctx.moveTo(pts[a0*3],pts[a0*3+1]);for(let j=a0+1;j<=a1;j++)ctx.lineTo(pts[j*3],pts[j*3+1]);ctx.stroke();
    }
    ctx.globalAlpha=fade;ctx.drawImage(glow[rz.c],hx-12,hy-12,24,24);
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(hx,hy,1.8,0,TAU);ctx.fill();
   }
   ctx.globalAlpha=1;
  };

  // 동작 줄이기·정지 화면: 쉘 2개가 터진 순간(0.55s · 0.3s 뒤) 고정, 객석·빔 정지
  const frozen=()=>{
   R=rng(5);quiet=true;
   POOL.forEach(p=>p.on=0);nLive=0;risers=[];shells=[];tints=[];
   const xa=wide?W*.72:W*.34,xb=wide?W*.88:W*.7,ya=skyT+(hz-skyT)*.3,yb=skyT+(hz-skyT)*.42;
   burst(0,xa,ya,1,'peony');for(let i=0;i<5;i++)step(.05);
   burst(250,xb,yb,3,'willow');for(let i=0;i<6;i++)step(.05);
   shells.forEach(s=>s.t0=-400);tints.length=0;
   R=Math.random;quiet=false;
   draw(0,true);
   POOL.forEach(p=>p.on=0);nLive=0;shells=[];
  };

  let raf=0,running=false,next=0,finale=0,queue=[],t0=0,last=0,lastDraw=-1e9,enabledNow=true;
  const frame=(now)=>{
   raf=requestAnimationFrame(frame);
   const t=now-t0;
   if(t-lastDraw<32)return;   // 30fps 상한
   const dt=Math.min(.08,(t-lastDraw)/1000);
   lastDraw=t;
   const cx=crestX(t);
   // 리듬: 3–5s마다 1발. 20–30s마다 피날레(2–3발을 0.35–0.6s 간격으로, 마루 부근에서 조금씩 옆으로)
   if(!finale)finale=t+20000+R()*10000;
   if(t>=finale&&!queue.length){const n=2+(R()<.5?1:0);for(let i=0;i<n;i++)queue.push({at:t+i*(350+R()*250),dx:(i-(n-1)/2)*W*.07});finale=t+20000+R()*10000;next=Math.max(next,t+3500);}
   if(queue.length&&t>=queue[0].at){if(launch(t,cx+queue[0].dx,queue.length===1?'peony':undefined)||t-queue[0].at>1500)queue.shift();}
   else if(!queue.length&&t>=next){const ok=launch(t,cx);next=t+(ok?3000+R()*2000:200);}
   if(dt>0)step(dt);
   draw(t,false);last=t;
  };
  const still=()=>{if(!enabledNow)frozen();else draw(last,false);};
  resize();
  if('ResizeObserver' in window)new ResizeObserver(()=>{if(resize()&&!running)still();}).observe(stage);
  return {run(r,enabled){
   enabledNow=enabled;
   if(r===running){if(!r)still();return;}
   running=r;
   if(running){t0=performance.now()-last;lastDraw=last-32;if(!next)next=last+1200;raf=requestAnimationFrame(frame);}
   else{cancelAnimationFrame(raf);raf=0;still();}
  }};
 }
})();
