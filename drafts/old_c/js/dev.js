// 디버그 파라미터는 로컬 개발(localhost/127.0.0.1/file://)에서만 읽는다. 배포 URL에서는 항상 빈 값이다.
// 사용: ?ribbon=full, ?vscroll=0.5&vh=900, ?hp=0.4(핀 진행), ?intro=0, ?snap=1, ?gsapwait=ms, ?pose=wide(phone.js)
const local = location.protocol === 'file:' || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
export const dev = new URLSearchParams(local ? location.search : '');
