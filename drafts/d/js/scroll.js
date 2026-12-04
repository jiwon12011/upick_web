// 시안 D — 진행원 (단 하나). 네이티브 스크롤 → 진행값.
// 규칙
//   · 스크롤 핸들러는 '움직였다'만 알린다(레이아웃 읽기 없음). scrollY 읽기와 계산은 rAF 안 update()에서.
//   · 섹션 위치(top·height)는 measure()에서만 읽는다 — 리사이즈(디바운스)·ResizeObserver 때.
//   · 관성: 화면용 y(ys)가 실제 y를 프레임레이트 정규화 lerp로 따라간다  a' = 1 - (1 - a)^(dt·60)
//
// 상태 (state, 매 프레임 같은 객체를 갱신 — 할당 없음)
//   J         연속 구간 좌표 0..N-1. 정수 k = 섹션 k의 중앙이 화면 중앙에 온 순간(= 키프레임 k)
//   progress  J / (N-1) — 전체 0..1
//   seg       Math.round(J) — 현재 구간 번호
//   sec[k].p  섹션 k 진행값 0..1 = 화면 중앙선이 섹션 안을 지나는 비율 (Active Theory의 섹션 scrollProgress)
//   sec[k].presence  0..1 — 1 = 키프레임 k 정위치, 이웃 키프레임에서 0
//   settled   ys가 y에 도달했는지 (루프 저fps 전환·정지 판단용)
//   idleMs    마지막 스크롤 입력 이후 경과(ms)

const LERP = 0.1;   // 60fps 한 프레임당 따라가는 비율

export function createScroll(sectionEls, { reduced }) {
  const N = sectionEls.length;
  const tops = new Float64Array(N), hs = new Float64Array(N), mids = new Float64Array(N);
  const state = {
    J: 0, progress: 0, seg: 0, tail: 0, y: 0, ys: NaN, vh: 1, settled: true, idleMs: 0,
    sec: sectionEls.map((el, k) => ({ k, el, p: 0, presence: k === 0 ? 1 : 0 })),
  };
  let lastInput = performance.now();
  let onInput = null;

  function measure() {
    const sy = scrollY;
    state.vh = innerHeight;
    for (let k = 0; k < N; k++) {
      const r = sectionEls[k].getBoundingClientRect();
      tops[k] = r.top + sy; hs[k] = Math.max(1, r.height); mids[k] = tops[k] + hs[k] / 2;
    }
  }

  // 화면 중앙선 c(문서 좌표) → J (섹션 중앙들 사이 선형). 범위 밖은 0 / N-1로 고정
  function jAt(c) {
    if (c <= mids[0]) return 0;
    for (let k = 0; k < N - 1; k++) if (c < mids[k + 1]) return k + (c - mids[k]) / (mids[k + 1] - mids[k]);
    return N - 1;
  }

  /** rAF 안에서 1회. dt = 초 */
  function update(dt, now) {
    const y = scrollY;
    state.y = y;
    if (Number.isNaN(state.ys) || reduced()) state.ys = y;
    else {
      const a = 1 - Math.pow(1 - LERP, dt * 60);
      state.ys += (y - state.ys) * a;
      if (Math.abs(y - state.ys) < 0.5) state.ys = y;
    }
    state.settled = state.ys === y;
    state.idleMs = now - lastInput;
    const c = state.ys + state.vh / 2;
    state.J = jAt(c);
    state.progress = N > 1 ? state.J / (N - 1) : 0;
    state.seg = Math.round(state.J);
    state.tail = Math.min(1, Math.max(0, (c - mids[N - 1]) / Math.max(1, tops[N - 1] + hs[N - 1] - mids[N - 1])));   // 마지막 섹션 중앙 → 끝 진행값 (푸터 dolly-back 리빌용)
    for (let k = 0; k < N; k++) {
      const s = state.sec[k];
      s.p = Math.min(1, Math.max(0, (c - tops[k]) / hs[k]));
      s.presence = Math.max(0, 1 - Math.abs(state.J - k));
    }
    return state;
  }

  addEventListener('scroll', () => { lastInput = performance.now(); onInput?.(); }, { passive: true });

  let resizeT = 0;
  const remeasure = () => { measure(); onInput?.(); };
  addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(remeasure, 120); });
  // 폰트·이미지 로드로 문서 높이가 바뀌는 경우 (섹션 높이는 CSS 고정이지만 푸터·카피가 흔들 수 있다)
  new ResizeObserver(() => { clearTimeout(resizeT); resizeT = setTimeout(remeasure, 120); }).observe(document.body);

  measure();
  return {
    state, update, measure,
    /** 스크롤 입력·재측정 때 호출될 콜백 (루프 깨우기) */
    onInput(fn) { onInput = fn; },
  };
}
