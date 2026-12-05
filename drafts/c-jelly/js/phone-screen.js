// 폰 화면(HTML 목업) — 득표수(data-count)로 진행 링 비율(--p)을 계산하고, 모션용 핸들을 노출한다.
// 데이터는 index.html의 .ps 안 마크업(텍스트 · data-count · --tone)에 있다. 이 모듈은 그것을 '읽기만' 한다.
// 훅: 행 [data-row]의 --p(0~1, phone-screen.css @property라 GSAP/트랜지션으로 보간 가능)
//     득표수 [data-count] · 하트 버튼 [data-vote]
// 모션은 아직 없다(motion-engineer 단계). 하트 탭·링 차오름·순위 교체는 아래 핸들로 붙인다.

const fmt = new Intl.NumberFormat('ko-KR');

function mountScreen(root) {
  const rows = Array.from(root.querySelectorAll('[data-row]'));
  const countOf = (el) => Number(el?.dataset.count) || 0;
  const rowCount = (row) => countOf(row.querySelector('[data-count]'));

  // 링 기준 = 화면 안 득표수 최댓값(투표 화면은 1위 행, 1위 화면은 .ps-best의 1위)
  function sync() {
    const max = Math.max(1, ...Array.from(root.querySelectorAll('[data-count]'), countOf));
    rows.forEach((row) => row.style.setProperty('--p', (rowCount(row) / max).toFixed(4)));
  }

  /** 득표수 갱신(텍스트 + data-count) 후 링 재계산. 카운트업 연출은 호출 측에서 n을 보간해 부르면 된다 */
  function setCount(row, n, { resync = true } = {}) {
    const el = row.querySelector('[data-count]');
    if (!el) return;
    el.dataset.count = String(Math.round(n));
    el.textContent = fmt.format(Math.round(n));
    if (resync) sync();
  }

  sync();
  return { root, rows, sync, setCount };
}

/** @type {{root: Element, rows: Element[], sync: () => void, setCount: (row: Element, n: number, o?: {resync?: boolean}) => void}[]} */
export const screens = Array.from(document.querySelectorAll('[data-ps]'), mountScreen);
