// 02 CHECK 5칸 미터 — 02 구간 스크롤 진행률(scroll.js onSection)로 칸이 1칸씩 차오른다. 새 scroll 리스너 없음.
// 되감으면 같은 자리에서 다시 비워진다(진행률의 순수 함수). 전환은 CSS(--ease-jelly), 여기선 .is-on만 토글.
// reduced-motion·JS 없음: 마크업 그대로 = 5칸 채운 최종 상태(마운트하지 않는다).
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FULL = 5;               // 최종 채움 칸 수: 5칸 꽉(12-10 사용자: 하나 비워두지 말 것)
const START = 0.40, STEP = 0.04;   // 구간 진행률 p(.c-step--check 기준 0~1): .40부터 .04마다 1칸

export function mountMeter({ scroll } = {}) {
  const meter = document.querySelector('[data-meter]');
  const host = meter?.closest('.c-step');
  if (!meter || !host || reduced || !scroll?.onSection) return () => {};
  const segs = [...meter.querySelectorAll('.c-meter__segs i')];
  let armed = false;
  const unsub = scroll.onSection(host, (p) => {
    const n = p < START ? 0 : Math.min(FULL, 1 + Math.floor((p - START) / STEP));
    segs.forEach((s, i) => s.classList.toggle('is-on', i < n));
    if (!armed) { armed = true; requestAnimationFrame(() => meter.classList.add('is-armed')); }   // 첫 적용(전환 없이 현재값 세팅) 뒤부터 전환 켬
  });
  return () => { unsub?.(); meter.classList.remove('is-armed'); segs.forEach((s, i) => s.classList.toggle('is-on', i < FULL)); };
}
