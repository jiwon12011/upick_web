// 메인 지표 칸3 '누적 광고 수' = 포트폴리오 아카이브(js/showcase/youtube-ads.js)와 같은 출처의 개수(REVIEW-PLAN A-D5, 예전 하드코딩 662).
// 이 모듈이 평가되는 순간(main.js 정적 import → 모듈 그래프 평가 중) 데이터 요청을 시작해, main.js가 원판(breath.js)을 붙이기 직전에 결과만 기다린다.
// breath.js는 마운트 때 [data-count-to]/[data-final]로 집계 롤을 만들므로 그 전에 숫자 칸을 넣어야 한다. 실패·지연이면 HTML의 숫자 없는 문장 그대로.
export const adTotal = import('./showcase/youtube-ads.js').then((m) => m.youtubeAds.length, () => 0);

export function applyAdTotal(n) {
  const card = document.querySelector('[data-ad-total]');
  if (!card || !(n > 0)) return;
  const txt = n.toLocaleString('en-US');
  const row = card.querySelector('.c-stat__row');
  const unit = row?.querySelector('.c-stat__unit');
  if (!unit) return;
  card.querySelector('.c-stat__sr').textContent = `누적 광고 수 ${txt}건`;
  card.querySelector('.c-stat__label').textContent = '누적 광고 수';
  const val = document.createElement('span');
  val.className = 'c-stat__val';
  val.dataset.countTo = String(n);
  val.dataset.final = txt;
  const out = document.createElement('span');
  out.dataset.countVal = '';
  out.textContent = txt;
  val.append(out);
  unit.textContent = '건';
  row.insertBefore(val, unit);
}
