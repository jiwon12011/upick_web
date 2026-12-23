import {globe} from './about-globe.js';
const hero=document.querySelector('.ab-hero');
const inner=hero.querySelector('.ab-hero__inner');
  inner.insertAdjacentHTML('afterbegin',`<svg class="signature" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true">
    <defs><linearGradient id="ribbon"><stop stop-color="#ff995f"/><stop offset=".48" stop-color="#ff6393"/><stop offset="1" stop-color="#9167ef"/></linearGradient></defs>
    <path d="M-260 310 C-80 482 180 496 300 393 C410 302 231 286 206 388 C178 530 514 215 865 190 C1085 175 1120 32 1004 57 C852 90 1038 354 1470 143" pathLength="1" fill="none" stroke="url(#ribbon)" stroke-width="9" stroke-linecap="round"/>
  </svg>`);
// 지구본 자리(.world-art)는 about.html에 미리 있다(CLS 방지). 없을 때만 만든다.
let world=inner.querySelector(':scope > .world-art');
if(!world){
  world=document.createElement('div');
  world.className='preview-art world-art';
  world.setAttribute('aria-hidden','true');
  inner.append(world);
}
// 12-24 사용자: About 히어로는 지구본으로 확정 — 라인/지구본 비교 토글 제거. 라인 안은 개발용 ?v=E 로만
const lineMode=new URLSearchParams(location.search).get('v')==='E';
hero.dataset.v=lineMode?'E':'F';
if(!lineMode)globe(world);
