// Scene units use a 740-unit horizon-to-frame scale. Deterministic lots keep
// architecture fixed as the camera moves between blocks.
export function seoul(c) {
  const {sin,cos,PI,exp}=Math;
  const noise=i=>{const n=sin(i*71.938+3)*19238.73;return n-Math.floor(n)};
  const rect=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
  function poly(color,...p){
    c.beginPath();
    for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    c.closePath();c.fillStyle=color;c.fill();
  }
  function oval(color,x,y,w,h){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,PI*2);c.fill();
  }
  function tower(x,y,s){
    c.save();c.translate(x,y);c.scale(s,s);
    poly('#faf1e6',-9,0,-4,-113,4,-113,9,0);
    poly('#9396cb',1,0,1,-113,5,-113,9,0);
    rect('#fcf1ed',-2,-215,4,89);
    for(let i=0;i<5;i++)rect('#f66582',-2,-215+i*13,4,7);
    rect('#8d86bc',-6,-161,12,24);
    for(let i=0;i<3;i++)rect('#fff4e8',-9,-158+i*7,18,3);
    poly('#fff8ec',-24,-128,-8,-140,8,-140,24,-128,18,-108,-18,-108);
    rect('#656897',-22,-127,44,10);
    for(let i=-19;i<22;i+=5)rect('#b5cae8',i,-126,3,7);
    rect('#ff7992',-24,-117,48,5);
    rect('#fff6e9',-19,-107,38,5);
    oval('#ff748a',0,-215,3,3);
    c.restore();
  }
  const walls=['#ffe2c7','#e3e1fd','#fff3dc','#bddbf1','#ffd2d9','#c9d5ee'];
  const shade=['#c998a5','#a7a6d6','#c8b5c9','#80a3d1','#c794b8','#96a0cf'];
  function block(x,y,w,h,id,dx,dy){
    const t=Math.floor(noise(id)*6),kind=id%4;
    const top=y-h,edge=x+w;
    const side=dx>0?edge:x;
    poly(shade[t],side,y,side+dx,y-dy,side+dx,top-dy,side,top);
    rect(walls[t],x,top,w,h);
    poly('#fff6ea',x,top,edge,top,edge+dx,top-dy,x+dx,top-dy);
    if(t%2===0)rect(shade[t],x+w*.32+dx*.45,top-dy*.6-w*.09,w*.36,w*.1);
    const floor=Math.max(4,w*.18);
    if(kind===1){
      for(let j=1;j<6;j++)rect(shade[t],x+j*w/6,top+2,w*.085,h-2);
    }else{
      const cols=kind===0?1:4;
      for(let a=top+floor*.55;a<y-floor*.5;a+=floor){
        for(let b=0;b<cols;b++){
          rect(shade[t],x+w*(.07+.9*b/cols),a,w*(.9/cols-.04),floor*.49);
        }
        if(kind===2)rect('#fff9e9',x,a+floor*.49,w,floor*.18);
      }
    }
    if(kind===3 && w>32)rect('#fc8e98',x,top+w*.08,w*.12,h*.45);
  }
  return function city(w,h,u,aerial,cloud){
    c.save();
    const unit=Math.min(w,h)/740,W=w/unit,H=h/unit;
    c.scale(unit,unit);
    const x0=W*(aerial?.49+.025*u:.66-.08*u);
    const y0=H*(aerial?.285:.448);
    for(let i=0;i<3;i++){
      const points=[-10,H];
      const shift=(aerial?1:-1)*u*(12+12*i);
      for(let j=-90;j<W+90;j+=7){
        const x=j+shift,z=x-x0;
        const y=y0+(i-2)*.066*H+H*(.14+.018*sin(j*.02+i)+.019*cos(j*.031-i)
          -(i===2?.151:.055)*exp(-z*z/70000))+noise(j)*6;
        points.push(x,y);
      }
      poly(['#b4b5df','#94a4ca','#7199ae'][i],...points,W+90,H,-90,H);
    }
    tower(x0,y0+14,aerial?.83:1.16);
    for(let i=0;i<155;i++){
      const x=(noise(i)-.5)*720;
      const y=y0+H*(.15*(1-exp(-x*x/65000)))+noise(500+i)*65;
      oval(['#6b95a5','#85b1b3','#739fa5'][i%3],x0+x,y,16,11);
    }
    const base=H*(aerial?.425:.69);
    rect('#b6c6d1',0,base,W,H-base);
    for(let i=-2;i<W/17+2;i++){
      const x=i*17+(aerial?1:-1)*u*24;
      rect(i%3?'#ccd2e4':'#d9d8e8',x,base-64*noise(i),16,64*noise(i)+1);
    }
    if(aerial){
      // The avenue, lane markers and intersections share a vanishing point.
      const vx=W*.52,vy=base-H*.065;
      const project=(z,x)=>vx+(x-.09)*z;
      const strip=(color,a,b,start,end)=>poly(color,project(start,a),vy+start,
        project(start,b),vy+start,project(end,b),vy+end,project(end,a),vy+end);
      const near=base-vy;
      strip('#f8e5cf',-.32,.32,near,H);
      strip('#9799be',-.265,.265,near,H);
      strip('#fbeabb',-.005,.005,near,H);
      for(let j=0;j<26;j++){
        const z=near*1.112**(j+u*4);
        for(const lane of [-.13,.13])strip('#fff3e8',lane,lane+.008,z,z*1.044);
      }
      for(let j=-1;j<10;j++){
        const z=near*1.32**(j+u*1.3);
        if(z>H-vy+190)break;
        const y=vy+z;
        rect('#edd7cc',0,y-z*.05,W,z*.05);
        rect('#b7afc7',0,y-z*.04,W,z*.027);
        for(const sign of [-1,1]){
          for(let i=Math.ceil(W/z*3);i>=0;i--){
            const id=1200+j*131+i*3+sign;
            const p=.36+i*.225;
            const x=project(z,sign*p),bw=z*(.125+.065*noise(id+33));
            if(x<-bw || x>W+bw)continue;
            const bh=Math.min(260,z*(.12+.36*noise(id+11)));
            block(sign>0?x:x-bw,y,bw,bh,id,(vx-x)*.071,z*.071);
            if(i===0)oval('#75ae9e',project(z,.295*sign),y,z*.032,z*.043);
          }
        }
      }
    }else{
      // The Han river separates the mountain from the near skyline.
      rect('#a3cfe4',0,base,W,H*.16);
      for(let j=0;j<76;j++)rect('#d9e7f7',noise(j)*W,base+noise(j+12)*H*.14,12+noise(j+9)*49,2);
      for(let j=-1;j<W/76+1;j++)rect('#a598b8',j*76-u*56,base+19,7,34);
      rect('#ef9e9f',0,base+16,W,7);
      rect('#fff0db',0,base+14,W,3);
      for(let row=0;row<3;row++){
        const pitch=40+row*33,offset=u*[79,172,330][row];
        for(let i=-1;i<(W+offset)/pitch+1;i++){
          const id=330+row*79+i;
          const x=i*pitch-offset,bw=pitch*(.75+.23*noise(id+11));
          const bh=(.15+.21*noise(id+23))*H*(.78+row*.12);
          block(x,H*(.922+row*.098),bw,bh,id,bw*.31,bw*.085);
        }
      }
    }
    c.restore();
  };
}