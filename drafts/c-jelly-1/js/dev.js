// 디버그 파라미터는 로컬 개발(localhost/127.0.0.1/file://)에서만 읽는다. 배포 URL에서는 항상 빈 값이다.
// 사용: ?ribbon=full, ?vscroll=0.5&vh=900, ?hp=0.4(핀 진행), ?snap=1, ?gate=0, ?perf=1, ?gsapwait=ms, ?pose=wide(phone.js), ?jelly=1(window.__jelly), ?decor=0, ?scrollto=&scrolladd=, ?statsfinal=1(원판 지표 카운트 즉시 완료)
// (?intro=·?alert=1은 index.html head 인라인 스크립트가 읽는다 — 이 게이트 밖)
const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export const dev = new URLSearchParams(local ? location.search : '');
// [미리보기] ?upattern=0 → 플로 배경 U 사선 패턴 끔(기본 켬). CSS: style.css .c-flow --upattern-img
if (dev.get('upattern') === '0') document.documentElement.classList.add('no-upattern');
