// 자동 재생 상태 (WCAG 2.2.2) — projects · portfolio 공용. 상태 단일 출처 = html[data-motion="playing"|"paused"].
// 바꾸는 쪽(예: projects 시상식 줄 멈춤 버튼, js/showcase/page.js)이 속성을 바꾸고 document에 'upick:autoplay' 이벤트({detail:{paused}})를 보낸다.
//   구독: const paused=()=>document.documentElement.dataset.motion==='paused';
//         document.addEventListener('upick:autoplay',e=>e.detail.paused?stop():start());
//   CSS 무한 루프(@keyframes)는 css/autoplay-toggle.css가 html[data-motion=paused]에서 animation-play-state:paused.
// 초기 상태: 저감 모드면 정지, 아니면 재생(이 모듈 평가 시점 = 다른 모션 모듈의 mount보다 먼저 오도록 HTML에서 앞에 둔다).
// 12-23(projects)·12-24(portfolio) 원판 토글 버튼(ap-disc)을 뺐고, 12-25 그 UI 코드와 페이지 간 저장(sessionStorage)도 제거
//   — 원판이 없으면 저장된 'paused'를 풀 방법이 없어 원래도 무시하고 있었다.
const root=document.documentElement;
if(!root.dataset.motion)root.dataset.motion=matchMedia('(prefers-reduced-motion: reduce)').matches?'paused':'playing';
