// 자동 재생 상태 (WCAG 2.2.2) — projects · portfolio 공용. 상태 단일 출처 = html[data-motion="playing"|"paused"].
// 바꾸는 쪽(지금은 UI 없음. 초기값은 아래 저감 모드 판정)이 속성을 바꾸고 document에 'upick:autoplay' 이벤트({detail:{paused}})를 보낸다.
//   구독: const paused=()=>document.documentElement.dataset.motion==='paused';
//         document.addEventListener('upick:autoplay',e=>e.detail.paused?stop():start());
//   CSS 무한 루프(@keyframes)는 css/autoplay-toggle.css가 html[data-motion=paused]에서 animation-play-state:paused.
// 초기 상태: 저감 모드면 정지, 아니면 재생(이 모듈 평가 시점 = 다른 모션 모듈의 mount보다 먼저 오도록 HTML에서 앞에 둔다).
// 페이지 간 저장(sessionStorage) 없음 — 토글 UI가 없어 저장된 'paused'를 풀 방법이 없다.
const root=document.documentElement;
if(!root.dataset.motion)root.dataset.motion=matchMedia('(prefers-reduced-motion: reduce)').matches?'paused':'playing';
