import { coast } from './flight-coast.js';
import { seoul } from './flight-seoul.js';

const {sin,cos,PI}=Math;
const rad=PI/180;
// Unit sphere. Only the camera rotates per frame.
const rings=coast.map(points=>{
  const xyz=[];
  for(let i=0;i<points.length;i+=2){
    const a=points[i]*rad,b=points[i+1]*rad;
    xyz.push(cos(b)*sin(a),sin(b),cos(b)*cos(a));
  }
  return new Float32Array(xyz);
});

export function landscape(c){
  function disc(x,y,r,fill){
    c.beginPath(); c.arc(x,y,r,0,2*PI); c.fillStyle=fill; c.fill();
  }
  function earth(w,h,t){
    const m=Math.min(w,h),mobile=w<h;
    const push=t**4;
    const lon=(103+13*t+6*push)*rad,lat=(22+4*t+6*push)*rad;
    const a=sin(lon),b=cos(lon),f=sin(lat),g=cos(lat);
    const r=m*(mobile?.316:.365)*(1+.16*t);
    const x=w*(.5-.048*t),y=h*.505;
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,'#426cba');sky.addColorStop(.5,'#829cdf');sky.addColorStop(1,'#e4d2f2');
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const halo=c.createRadialGradient(x,y,r*.99,x,y,r*1.095);
    halo.addColorStop(0,'#fff9eaa8');halo.addColorStop(.26,'#e0faff30');halo.addColorStop(1,'#acecff00');
    disc(x,y,r*1.095,halo);
    const sea=c.createLinearGradient(x,y-r,x+r*.25,y+r);
    sea.addColorStop(0,'#729fe1');sea.addColorStop(.5,'#3867b0');sea.addColorStop(1,'#7899df');
    disc(x,y,r,sea);
    c.save();c.clip();
    const land=c.createLinearGradient(x,y-r,x,y+r);
    land.addColorStop(0,'#fffaf0');land.addColorStop(.68,'#ffe0cb');land.addColorStop(1,'#edafaa');
    c.beginPath();
    for(const ring of rings){
      for(let i=0;i<ring.length;i+=3){
        const X=ring[i],Y=ring[i+1],Z=ring[i+2];
        const depth=X*a+Z*b;
        let dx=X*b-Z*a,dy=depth*f-Y*g;
        if(depth*g+Y*f<0){
          const k=1.002/Math.hypot(dx,dy);dx*=k;dy*=k;
        }
        if(!i)c.moveTo(x+r*dx,y+r*dy);else c.lineTo(x+r*dx,y+r*dy);
      }
      c.closePath();
    }
    c.fillStyle=land;c.fill('evenodd');
    const rim=c.createRadialGradient(x,y,0,x,y,r);
    rim.addColorStop(0,'#fff0cc12');rim.addColorStop(.81,'#b5c9ff00');rim.addColorStop(.973,'#d5eaff40');rim.addColorStop(1,'#fffaf3ea');
    disc(x,y,r,rim);
    const dl=127*rad-lon,L=37.56*rad;
    const sx=x+r*sin(dl)*cos(L),sy=y-r*(sin(L)*g-cos(L)*cos(dl)*f);
    c.restore();
    return {x,y,r,sx,sy};
  }
  return {earth,city:seoul(c)};
}
