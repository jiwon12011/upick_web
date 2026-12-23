// 다운로드 우측 시안 비교 토글 — 기본(점묘 지구)·?getart=coin 일 때 get-motion.js가 붙인다. 스타일 css/get-art-compare.css.
// 두 시안 모듈(three 코인 · canvas 지구)은 언마운트가 없다 → 동적 교체 대신 쿼리만 바꿔 새로 연다(location.replace: 뒤로가기 기록 안 쌓임).
//   · ?intro=0 보장(인트로 재생 안 함) · 다른 쿼리는 보존 · #download 해시 → scroll.js 딥링크 정착이 섹션으로 바로 데려간다
//   · WebGL 컨텍스트가 동시에 둘 생기지 않는다(메모리 부담 0)
const CHOICES = [['stipple', '지구'], ['coin', '뱃지']];

export function mountCompare(sec, current) {
  const inner = sec.querySelector('.c-get__inner');
  if (!inner || inner.querySelector('.gac')) return;
  const box = document.createElement('div');
  box.className = 'gac';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-labelledby', 'gac-label');
  box.innerHTML = `<span class="gac__label" id="gac-label">시안 비교</span>` +
    CHOICES.map(([v, name]) => `<button class="gac__btn" type="button" data-art="${v}" aria-pressed="${v === current}">${name}</button>`).join('');
  inner.append(box);   // 데스크톱은 아트 칸 오른쪽 위 모서리(absolute), 모바일(column-reverse 흐름 안)은 아트 위 가운데 — css/get-art-compare.css
  sec.classList.add('has-art-compare');

  box.addEventListener('click', (e) => {
    const v = e.target.closest('.gac__btn')?.dataset.art;
    if (!v || v === current) return;
    const url = new URL(location.href);
    url.searchParams.set('getart', v);
    url.searchParams.set('intro', '0');
    url.hash = 'download';
    location.replace(url);
  });
}
