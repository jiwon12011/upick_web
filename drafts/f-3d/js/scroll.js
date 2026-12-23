// 시안 F-3D 투어 진행원 — 정거장 스페이서(.f3-st)의 위치로 진행값 J(0~9)를 만든다.
// 규칙: 레이아웃 읽기(getBoundingClientRect·offset*)는 measure()에서만. measure는 스페이서 ResizeObserver·창 크기 변경 때만 돈다.
//       매 프레임 progress(y)는 저장된 숫자만 쓴다(강제 Layout 없음).
//
// 한 정거장의 스크롤 구간(스페이서 i, 패널 높이 ph ≥ 100vh, 스페이서 높이 H = ph + 머묾):
//   [top_i,               top_i + ph - vh]   읽기(read): 패널이 화면보다 길면 내용이 올라간다. J = i
//   [top_i + ph - vh,     top_i + H - vh]    머묾(hold): 패널이 화면에 붙어 있다(sticky). J = i
//   [top_i + H - vh,      top_{i+1}]         이동(travel): 패널 i가 올라가고 i+1이 들어온다. J = i → i+1
// → J의 정수 = "그 정거장에 서 있음", 소수 = "다음 정거장으로 날아가는 중". 3D 카메라와 DOM 패널이 같은 J를 읽는다.

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/**
 * @param {{ spacers: HTMLElement[] }} opts
 * @returns 진행원 핸들: measure() · progress(y) · stationY(i) · indexOf(el) · onMeasure(fn) · spans
 */
export function createTour({ spacers }) {
  const n = spacers.length;
  const panels = spacers.map((s) => s.querySelector('[data-panel]'));
  /** 측정값(문서 좌표 px). top[i] = 스페이서 윗변, ph[i] = 패널 높이, H[i] = 스페이서 높이 */
  const top = new Float64Array(n), ph = new Float64Array(n), H = new Float64Array(n);
  // 화면 높이 기준 = 100svh 상자(CSS의 sticky top·패널 min-height와 같은 단위). innerHeight는 모바일 주소창에 따라 변해
  // 측정값과 CSS가 어긋났다. 상자는 레이아웃에 영향 없는 고정 투명 요소
  const probe = Object.assign(document.createElement('div'), { ariaHidden: 'true' });
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
  document.body.append(probe);
  let vh = innerHeight, max = 1;
  const listeners = new Set();
  const lastH = new Array(n).fill(-1);   // 패널에 마지막으로 쓴 --ph(px) — 바뀔 때만 쓴다

  function measure() {
    vh = probe.offsetHeight || innerHeight;
    const sy = scrollY;
    for (let i = 0; i < n; i++) {
      top[i] = spacers[i].getBoundingClientRect().top + sy;
      H[i] = spacers[i].offsetHeight;
      ph[i] = Math.max(vh, panels[i]?.offsetHeight || vh);
    }
    max = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    // 읽기 → 쓰기 분리: 위에서 전부 읽은 뒤 한 번에 쓴다(쓰기 사이에 읽기가 끼면 Layout이 반복된다)
    for (let i = 0; i < n; i++) {
      const h = Math.round(ph[i]);
      if (panels[i] && h !== lastH[i]) { lastH[i] = h; panels[i].style.setProperty('--ph', `${h}px`); }
    }
    listeners.forEach((fn) => fn());
  }

  // 스페이서 높이가 바뀌면(웹폰트·iframe 높이·반응형) 다시 잰다. 패널이 스페이서 흐름 안에 있어 패널 높이 변화도 여기로 온다
  let queued = 0;
  const remeasure = () => { if (!queued) queued = requestAnimationFrame(() => { queued = 0; measure(); }); };
  const ro = 'ResizeObserver' in window ? new ResizeObserver(remeasure) : null;
  spacers.forEach((s) => ro?.observe(s));

  /** 스크롤 위치 → 진행 상태(할당 없이 같은 객체를 갱신해 돌려준다) */
  const st = { J: 0, i: 0, travel: 0, read: 0, hold: 0, dwell: 0, vh: 0, y: 0, end: 0 };
  function progress(y) {
    let i = n - 1;
    for (let k = 1; k < n; k++) { if (y < top[k]) { i = k - 1; break; } }
    const holdA = top[i] + ph[i] - vh;          // 읽기 끝 = 머묾 시작
    const holdB = top[i] + H[i] - vh;           // 머묾 끝 = 이동 시작
    const next = i < n - 1 ? top[i + 1] : Infinity;
    st.i = i;
    st.y = y;
    st.vh = vh;
    st.read = ph[i] > vh + 1 ? clamp01((y - top[i]) / (ph[i] - vh)) : 1;
    st.hold = holdB > holdA ? clamp01((y - holdA) / (holdB - holdA)) : 1;
    st.dwell = clamp01((y - top[i]) / Math.max(1, holdB - top[i]));   // 읽기 + 머묾 전체에서의 위치
    st.travel = next === Infinity ? 0 : clamp01((y - holdB) / Math.max(1, next - holdB));
    st.J = Math.min(n - 1, i + st.travel);
    st.end = clamp01(y / max);
    return st;
  }

  /** 정거장 i의 "도착" 스크롤 위치: 패널 윗변이 화면 위에 닿은 곳(읽기 시작) */
  const stationY = (i) => top[Math.max(0, Math.min(n - 1, i))];
  /** 정거장 i의 머묾 시작(긴 패널은 끝까지 읽은 뒤) */
  const holdY = (i) => top[i] + ph[i] - vh;
  const indexOf = (el) => spacers.findIndex((s) => s.contains(el));

  return {
    n,
    spacers,
    panels,
    measure,
    progress,
    stationY,
    holdY,
    indexOf,
    onMeasure(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    dispose() { ro?.disconnect(); cancelAnimationFrame(queued); listeners.clear(); probe.remove(); },
  };
}
