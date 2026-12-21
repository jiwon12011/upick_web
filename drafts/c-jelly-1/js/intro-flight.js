import { landscape } from './flight-landscape.js';
// Flight — shell clock drives the camera, character, clouds and wipes.
export const DURATION = 5.75;
const clamp = x=>Math.min(1,Math.max(0,x));
const ease = x=>clamp(x)**2*(3-2*clamp(x));
const PI = Math.PI, tau = PI*2;
const logo = new Path2D('M116 111.4c-13.6 0-24.6 10.2-24.6 22.9V160c0 7.9-6.9 14.3-15.4 14.3s-15.4-6.4-15.4-14.3v-48.6c0-12.6-11-22.9-24.6-22.9s-24.6 10.3-24.6 22.9V160c0 33.1 29 60 64.6 60s64.6-26.9 64.6-60v-25.7c0-12.7-11-22.9-24.6-22.9Z');
const star = new Path2D('M0 -1 Q.06 -.06 .8 0 Q.06 .06 0 1 Q-.06 .06 -.8 0 Q-.06 -.06 0 -1');
export function run(shell){
  const mode = new URLSearchParams(location.search).get('cut');
  const fast = mode==='pop', iris = mode==='iris';
  const canvas=document.createElement('canvas'), c=canvas.getContext('2d',{alpha:false});
  shell.root.append(canvas);
  const paint=landscape(c);

  let w,h,m;
  function size(){
    w=innerWidth;h=innerHeight;m=Math.min(w,h);
    const d=Math.min(shell.dpr||1,1920/Math.max(w,h));
    canvas.width=w*d;canvas.height=h*d;
    c.setTransform(d,0,0,d,0,0);
    c.lineCap='round';
  }
  size();
  window.addEventListener('resize',size,{signal:shell.signal});
  function sky(){
    const g=c.createLinearGradient(0,0,0,h);
    ['#7796dc','#c1c1f2','#f6def2'].forEach((s,i)=>g.addColorStop(i/2,s));
    c.fillStyle=g;c.fillRect(0,0,w,h);
  }
  function cloud(x,y,r){
    c.save();c.translate(x,y);c.scale(r,r);
    for(let j=0;j<2;j++){
      const g=c.createLinearGradient(0,-.8,0,.65);
      g.addColorStop(0,j?'#fffdf8':'#e2ddfa');g.addColorStop(1,j?'#ffe8ef':'#c8c5eb');
      c.fillStyle=g;c.beginPath();
      for(const [a,b,s] of [[-1,.26,.62],[-.5,.04,.72],[.08,0,.87],[.82,.2,.63],[1.3,.38,.4]]){
        c.moveTo(a+s,b);c.arc(a,b,s,0,tau);
      }
      c.fill();c.translate(-.05,-.24);
    }
    c.restore();
  }
  function sparkle(x,y,r){
    c.save();c.translate(x,y);c.scale(r,r);c.fillStyle='#fff9ee';c.fill(star);c.restore();
  }
  function jelly(x,y,s,angle,squash=1,fit=0){
    // Ease into the narrower silhouette of the tilted 3D hero before dissolving.
    c.save();c.translate(x-s*.013*fit,y+s*.026*fit);c.rotate(angle);c.scale(s/166/squash*(1-.098*fit),s/166*squash*(1-.05*fit));c.translate(-76,-137);
    const g=c.createLinearGradient(33,63,128,224);
    ['#ffa979','#ff809a','#f26bb0','#b678d7'].forEach((v,i)=>g.addColorStop(i/3,v));
    c.fillStyle=g;c.lineWidth=2;c.strokeStyle='#fff4e8';c.stroke(logo);c.fill(logo);
    c.beginPath();c.arc(118-2*fit,78.8+1.4*fit,24.38*(1-.15*fit),0,tau);c.stroke();c.fill();
    if(closePass){
      // The soft rim and moving highlights stay clipped to the jelly surface.
      c.save();c.clip(logo);
      c.strokeStyle="#fff3e84a";c.lineWidth=8;c.stroke(logo);
      const shine=(cx,cy,r,shade)=>{
        const l=c.createRadialGradient(cx,cy,0,cx,cy,r);
        l.addColorStop(0,shade);l.addColorStop(1,"#ffffff00");
        c.fillStyle=l;c.fillRect(cx-r,cy-r,2*r,2*r);
      };
      shine(30-angle*6,105,24,"#fffcdfba");
      shine(109-angle*7,125,22,"#fff2f0b5");
      shine(67,180,34,"#ffe7ffbf");
      c.restore();
      c.save();c.beginPath();c.arc(118,78.8,24.3,0,tau);c.clip();
      shine(109,68,23,"#fff9e9df");c.restore();
      c.strokeStyle="#fffaf2";c.lineWidth=3.3;
      c.beginPath();c.arc(116,135,16,3.6,4.36);c.stroke();
    }
    c.lineWidth=5;c.beginPath();c.arc(36,113,17,3.35,4.42);c.stroke();
    c.lineWidth=3;c.beginPath();c.arc(118-2*fit,79+1.4*fit,17*(1-.15*fit),3.6,4.55);c.stroke();c.restore();
  }
  // One inclined orbit. Depth changes both apparent size and occlusion.
  function orbit(t){
    const g=paint.earth(w,h,clamp(t/2.94));
    const {x,y,r,sx,sy}=g;
    const zoom=1+14*clamp((t-2.88)/.55)**3;
    if(zoom>1){
      c.save();c.translate(sx,sy);c.scale(zoom,zoom);c.translate(-sx,-sy);
      paint.earth(w,h,clamp(t/2.94));c.restore();
    }
    if(t>3.04){
      const burst=clamp((t-3.04)/.27);
      const glow=c.createRadialGradient(sx,sy,0,sx,sy,m*(.14+burst*1.4));
      glow.addColorStop(0,"#fffef4");glow.addColorStop(1,"#fff5df00");
      c.fillStyle=glow;c.fillRect(0,0,w,h);
      sparkle(sx,sy,m*.136*(1-burst));return;
    }
    const dive=clamp((t-2.44)/.60);
    function pose(time){
      const p=clamp(time/2.18);
      const a=-.36+7.53*(p<.8?p/.90:(.8+(p-.8)*(1-(p-.8)*2.5))/.90);
      const z=Math.cos(a),dx=1.32*r*Math.sin(a),dy=.49*r*z;
      const d=clamp((time-2.44)/.60),q=d*d;
      const X=x+.961*dx+.276*dy,Y=y-.276*dx+.961*dy;
      return [X+(sx-X)*q,Y+(sy-Y)*q-r*.25*Math.sin(Math.PI*d),z];
    }
    const [X,Y,Z]=pose(t);
    const width=m*(.133+.055*Z+.077*ease((t-1.65)/.54))*(1-dive**1.7);
    // Clip the far half of the orbit against the globe, including its trail.
    function layer(back){
      c.save();
      if(back){
        c.beginPath();c.rect(0,0,w,h);c.moveTo(x+r,y);c.arc(x,y,r,0,tau);c.clip('evenodd');
      }
      const tail=[];
      const duration=.39-.19*ease((t-1.82)/.33);
      for(let i=0;i<=44;i++)tail.push(pose(t-duration*i/44));
      const end=tail.at(-1);
      const light=c.createLinearGradient(end[0],end[1],X+.01,Y);
      light.addColorStop(0,'#fff3f900');light.addColorStop(.6,'#ffe6fa98');light.addColorStop(1,'#fff5d9');
      c.globalAlpha=(1-ease((t-1.93)/.24)+ease((t-2.48)/.27))*(back?.66:1);
      for(const [scale,color] of [[1,light],[.26,light]]){
        const top=[],bottom=[];
        for(let i=0;i<tail.length;i++){
          const [a,b,z]=tail[i];
          if((z<0)!==back)continue;
          const prev=tail[Math.max(0,i-1)],next=tail[Math.min(44,i+1)];
          const angle=Math.atan2(next[1]-prev[1],next[0]-prev[0]);
          const k=(1-i/44)*(.74+.26*z);
          const radius=m*.019*k*(1-.78*dive)*scale;
          const dx=Math.sin(angle)*radius,dy=-Math.cos(angle)*radius;
          top.push([a+dx,b+dy]);bottom.push([a-dx,b-dy]);
        }
        c.beginPath();
        for(const [a,b] of top.concat(bottom.reverse()))c.lineTo(a,b);
        c.fillStyle=color;c.fill();
      }
      c.globalAlpha=1;
      if((Z<0)===back && width>0){
        const shine=Math.sin(Math.PI*clamp((t-2.03)/.56));
        if(shine>0){
          const glow=c.createRadialGradient(X,Y,0,X,Y,m*.32);
          glow.addColorStop(0,'#fffff4');glow.addColorStop(.36,'#ffdfa4bb');glow.addColorStop(1,'#ffe6d000');
          c.globalAlpha=shine;c.fillStyle=glow;c.fillRect(0,0,w,h);c.globalAlpha=1;
        }
        jelly(X,Y,width*(1+.12*shine),.46*Z-.31*ease((t-1.8)/.38)-.9*dive,1+.13*dive);
        if(shine>0){
          sparkle(X+width*.35,Y-width*.33,m*.115*shine);
          for(let i=0;i<7;i++){
            const a=i*tau/7,dist=m*(.13+.23*ease((t-2.03)/.58));
            sparkle(X+dist*Math.cos(a),Y+dist*Math.sin(a),m*.033*shine);
          }
        }
      }
      c.restore();
    }
    layer(true);layer(false);
    if(t>2.42){
      c.save();c.globalAlpha=ease((t-2.42)/.25);
      c.strokeStyle='#fffbe5';c.lineWidth=m*.003;
      c.beginPath();c.arc(sx,sy,m*(.037-.03*dive),0,tau);c.stroke();
      sparkle(sx,sy,m*(.016+.12*dive**9));c.restore();
    }
    cloud(w*(.02-.15*dive),h*1.02,m*.24);
    cloud(w*(.98+.18*dive),h*1.04,m*.29);
  }
  // Reuse the same letter outlines and brand gradient as the original intro.
  const letters=['p','i','c','k'].map(ch=>{
    const path=new Path2D();
    if(ch==='i'){
      path.arc(332.81,55.04,21.96,0,tau);
      path.roundRect(310.85,88.53,43.92,131.76,21.96);
    }else path.addPath(new Path2D(document.getElementById('lg-'+ch).getAttribute('d')));
    return path;
  });
  function glow(x,y,r,alpha){
    c.save();c.globalAlpha=alpha;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#fffef7');g.addColorStop(.38,'#ffedf5ec');g.addColorStop(1,'#fff4ff00');
    c.fillStyle=g;c.fillRect(0,0,w,h);c.restore();
  }
  function follow(t,lettersOnly=false){
    const u=clamp((t-3.32)/1.58),p=ease((t-4.54)/.81);
    const k=Math.min(w*.73,h*.91)/626;
    const x=w*(.49+.12*Math.sin(Math.PI*u))*(1-p)+(w/2-248*k)*p;
    const y=h*(.38+.23*Math.sin(u*2.45))*(1-p)+(h/2-22*k)*p;
    const size=(.09+.18*u)*m*ease((t-3.3)/.35)*(1-p)+166*k*p;
    const age=Math.max(0,t-5.35);
    if(size>0&&!lettersOnly){
      glow(x,y,size*.9,.36*(1-p));
      jelly(x,y,size,.45*Math.cos(u*PI)*(1-p),1-.11*Math.sin(age*21)*Math.exp(-age*9));
    }
    if(t<4.93)return;
    c.save();c.translate(w*.5-324*k,h*.5-159*k);c.scale(k,k);
    const g=c.createLinearGradient(20,40,630,290);
    ['#ff9b63','#ff6f8e','#e96ab4','#a482ef'].forEach((s,i)=>g.addColorStop(i/3,s));
    letters.forEach((path,i)=>{
      const a=clamp((t-4.95-i*.061)/.36);
      if(!a)return;
      const s=1-(1-a)**3+2.15*a*(1-a)**2;
      const cx=[225,333,432,565][i];
      c.save();c.translate(cx,155);c.scale(s,s);c.translate(-cx,-155);
      c.fillStyle=g;c.fill(path);c.restore();
    });
    c.restore();
    const flash=ease((t-5.84)/.42);
    if(flash){
      glow(w*.5,h*.5,Math.hypot(w,h)*flash*1.42,flash);
      sparkle(w*.5,h*.5,m*.12*Math.sin(PI*flash));
    }
  }
  function scene(i,t){
    sky();
    if(i===0){
      orbit(t);
    }else if(i<3){
      const u=clamp((t-(i===1?3.0:3.89))/1.48);
      for(let j=0;j<5;j++){
        const drift=(i===1?1:-1)*u*(.12+j*.025);
        c.save();
        c.translate(w*(-.12+j*.32+drift*.65),h*(.095+.075*Math.sin(j*5)));
        c.scale(1.85,.36+.14*Math.cos(j*4));
        cloud(0,0,m*(.083+.012*j));c.restore();
      }
      paint.city(w,h,u,i===1,cloud);
      if(i===1 && t<3.64){
        c.save();c.globalAlpha=1-ease((t-3.17)/.47);c.fillStyle="#fff9ed";c.fillRect(0,0,w,h);c.restore();
      }
      const side=i===1?.235:.17;
      for(const edge of [0,1]){
        const x=edge*w+(edge?1:-1)*u*m*.14;
        cloud(x,h*.94,m*side);
        cloud(x+(edge?-1:1)*m*.25,h*1.09,m*.205);
        if(i===1)cloud(x,h*.05,m*.21);
      }
    }else{
      const bg=c.createLinearGradient(0,0,0,h);
      bg.addColorStop(0,"#fff8ed");bg.addColorStop(1,"#ffe8f5");
      c.fillStyle=bg;c.fillRect(0,0,w,h);
      for(let j=0;j<6;j++)cloud(w*(j/5-.032*(t-4.74)),h*(1.04-.08*Math.cos(j*tau/5)),Math.max(w*.14,m*.28));
    }
  }
  const cuts=[3.27,4.12,4.91];
  function backdrop(t){
    const d=fast?.125:.235, n=cuts.findIndex(a=>Math.abs(a-t)<d);
    if(n<0){scene(cuts.filter(a=>a<=t).length,t);return}
    const p=ease((t-cuts[n]+d)/(2*d));
    scene(n,t);
    c.save();c.beginPath();
    if(iris){
      c.arc(w*.52,h*.46,Math.hypot(w,h)*.8*p,0,tau);
    }else if(fast){
      const x=(w+h*.42)*p;
      c.moveTo(0,0);c.lineTo(x,0);c.lineTo(x-h*.42,h);c.lineTo(0,h);
    }else{
      // A moving bank of clouds masks the diagonal boundary between skies.
      const y=h*(2.2*p-.60), tilt=(n===1?1:-1)*.22*h;
      c.moveTo(0,-h);c.lineTo(w,-h);c.lineTo(w,y+tilt);c.lineTo(0,y-tilt);
    }
    c.clip();scene(n+1,t);c.restore();
    if(!iris&&!fast){
      const r=Math.max(m*.14,w*.073),count=Math.ceil(w/(r*1.65));
      for(let j=0;j<=count;j++){
        const x=j/count+.06*(p-.5);
        const y=h*(2.2*p-.60+(n===1?1:-1)*.22*(2*x-1));
        cloud(x*w,y+r*.18*Math.sin(j*4),r*(1.24+.29*Math.cos(j*3)));
        cloud(x*w+r*.6,y+r*(.62+.17*Math.cos(j*4)),r*(.68+.22*Math.sin(j*2)));
      }
    }
  }
  // Optional close fly-by. The trail and U use the same time-indexed trajectory.
  const closePass=mode==='comet';
  const knots=[
    [-1.05,.30,.49,.09,-.3],[-.81,.14,.58,.12,-.15],[-.56,.095,.68,.22,.1],
    [0,.43,.56,.72,.36],[.36,.715,.435,.47,.04],[.79,.836,.319,.26,-.7],
    [1.06,.776,.246,.16,-1.14],[1.36,.68,.30,.16,-.73],
    [1.93,.555,.55,.224,-.32],[2.42,.50,.616,.28,.034],
    [2.88,.50,.523,.36,0],[3.16,.50,.50,.34,0],[3.76,.5,.5,.23,0]
  ];
  function cometPose(t){
    let i=0;
    while(i<knots.length-2 && t>knots[i+1][0])i++;
    const a=knots[i],b=knots[i+1],l=knots[i-1]||a,r=knots[i+2]||b;
    const dt=b[0]-a[0],p=clamp((t-a[0])/dt);
    const value=k=>a[k]+(b[k]-a[k])*ease(p)+dt*p*(1-p)*(
      (1-p)*(b[k]-l[k])/(b[0]-l[0])-p*(r[k]-a[k])/(r[0]-a[0]));
    const k=Math.min(w*.73,h*.91)/626,lock=ease((t-3.08)/.68);
    const u=value(1),v=value(2),mobile=w<h;
    const x=w*(mobile?.5+(u-.5)*.85:u);
    const y=h*(mobile?.5+(v-.5)*.72:v);
    return [x+(w*.5-248*k-x)*lock,y+(h*.5-22*k-y)*lock,
      value(3)*m*(1-lock)+166*k*lock,value(4)-.27*Math.sin(PI*lock)];
  }
  function cometTrail(t){
    const fade=1-ease((t-2.14)/.72);
    if(!fade)return;
    const pts=[];
    for(let i=0;i<=58;i++)pts.push(cometPose(t-i*.0175));
    const edge=pts.map(([x,y],i)=>{
      const [a,b]=pts[Math.max(0,i-1)],[d,e]=pts[Math.min(58,i+1)];
      const theta=Math.atan2(e-b,d-a);
      const r=m*.038*(1-i/58)**.82*fade;
      return [x,y,-r*Math.sin(theta),r*Math.cos(theta)];
    });
    c.save();c.globalAlpha=fade;
    for(const [offset,width,color] of [[0,2.25,'#ffe6ff19'],[0,1.55,'#ffe6ff33'],[0,1,'#efc6ffb3'],[-.46,.29,'#fff7ef'],[.52,.12,'#fffeffbd']]){
      c.beginPath();
      for(const side of [1,-1])for(let j=0;j<=58;j++){
        const [x,y,dx,dy]=edge[side===1?j:58-j],a=side*width+offset;
        c.lineTo(x+a*dx,y+a*dy);
      }
      c.fillStyle=color;c.fill();
    }
    for(let i=0;i<24;i++){
      const age=(i*.618+t*1.16)%1;
      const [x,y]=cometPose(t-age/1.16);
      sparkle(x+m*.035*sinSeed(i),y+m*(.065*sinSeed(i+31)+.11*age*age),
        m*(.004+.011*Math.abs(sinSeed(i+4)))*Math.sin(PI*age));
    }
    c.restore();
  }
  function sinSeed(i){return Math.sin(71.31*i+1.7)}
  function comet(t){
    const enter=ease((t-1.04)/.73);
    if(enter<1){
      c.save();c.translate(w*.46,h*.55);
      const k=(w<h?1.35:1.57)+.75*enter;
      c.scale(k,k);c.translate(-w*.5,-h*.387);
      paint.earth(w,h,.32+.3*t);c.restore();
    }
    if(enter>0){
      c.save();
      if(enter<1){
        c.beginPath();c.arc(.51*w,.43*h,Math.hypot(w,h)*.73*enter,0,tau);c.clip();
      }
      sky();
      const u=ease((t-1.08)/2.45);
      c.translate(w*.5,h*.43);c.scale(1+.18*u,1+.18*u);c.translate(-w*.5,-h*.43);
      paint.city(w,h,u,false,cloud);c.restore();
    }
    if(enter>0&&enter<1){
      const r=Math.hypot(w,h)*.73*enter;
      c.save();c.globalAlpha=ease(enter*6)*ease((1-enter)*4);
      for(let i=0;i<20;i++){
        const a=tau*i/20;
        cloud(.51*w+r*Math.cos(a),.43*h+r*Math.sin(a),Math.min(m*.17,r*.55)*(1+.2*sinSeed(i)));
      }
      c.restore();
    }
    for(let i=0;i<7;i++){
      const x=i/6*w,y=h*(.99-.10*Math.cos(i*PI/3)+.022*sinSeed(i));
      cloud(x,y+(1-enter)*h*.088,Math.max(m*.25,w*.128));
    }
    for(const side of [-1,1]){
      c.save();c.translate(w*(.5+side*(.48+.13*enter)),h*.11);
      c.scale(1.56,.68);cloud(0,0,m*.116);cloud(-side*m*.083,m*.06,m*.09);c.restore();
    }
    const wash=ease((t-2.94)/.58);
    if(wash){
      c.save();c.globalAlpha=wash;scene(3,5.35+t-3.76);c.restore();
    }
    if(t<1.22){
      const a=Math.sin(PI*clamp((t-.09)/1.12));
      sparkle(w*.89,h*.32,m*.05*a);
      sparkle(w*.17,h*.23,m*.021*a);
    }
    cometTrail(t);
    const [x,y,s,angle]=cometPose(t);
    const flash=Math.sin(PI*clamp((t-.89)/.48));
    if(flash>0)glow(x,y,m*.32,flash*.86);
    jelly(x,y,s,angle,1+.045*Math.sin(PI*enter));
    sparkle(x+s*.37,y-s*.34,m*.093*flash);
    if(t>3.34)follow(t+1.59,true);
  }
  function draw(t){
    if(closePass){comet(t);return}
    // Shorter orbital pass; keep the flare and the descent at their own pace.
    const sceneTime=t+0.83*clamp(t/1.35);
    backdrop(sceneTime);
    if(sceneTime>3.3)follow(sceneTime);
  }
  shell.onFrame(draw);
  const shift=closePass?.76:0;
  shell.handoff(5.07-shift);
  shell.animate(shell.overlay,[{opacity:1},{opacity:0}],{at:5.42-shift,dur:.33,easing:'ease-in-out'});
  shell.at(DURATION-shift,shell.end);
}