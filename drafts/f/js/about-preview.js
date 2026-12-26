import {globe} from './about-globe.js';
const hero=document.querySelector('.ab-hero');
const inner=hero.querySelector('.ab-hero__inner');
// 지구본 자리(.world-art)는 about.html에 미리 있다(CLS 방지). 없을 때만 만든다.
let world=inner.querySelector(':scope > .world-art');
if(!world){
  world=document.createElement('div');
  world.className='preview-art world-art';
  world.setAttribute('aria-hidden','true');
  inner.append(world);
}
// 12-24 사용자: About 히어로는 지구본으로 확정(data-v="F"는 about.html 마크업). 라인 안(?v=E·리본 signature 주입)은 12-25 제거
globe(world);
