// 시안 D — DOM 오버레이 동기화 (진행값 → 클래스·CSS 변수). 매 프레임 불리지만 값이 바뀔 때만 DOM에 쓴다.
//   · 패널 노출 창: 섹션 진행값 p가 [lo, hi] 안일 때만 .is-on (데스크톱 .05~.92 · 모바일 .1~.88)
//     → CSS가 퇴장 --swap(.22s) 뒤에 입장 .5s easeOutSine (패널끼리 시간 겹침 없음), 꺼진 패널은 visibility hidden(포커스 제외)·backdrop-filter 해제
//   · 섹션 CSS 변수 --sp: 섹션 진행값(0..1, 소수 3자리) — 모션 확장용 훅
//   · <html data-seg="k"> + 티커 [data-seg] 항목 .is-hot (현재 구간 문구만 밝게)
//   · [data-split] 제목: 글자 단위 마스크 리빌용 span 분해 (읽기용 원문은 sr-only로 유지)
//     어절 = 일반 공백 기준 → 원문에서 &nbsp;로 이은 어절("with&nbsp;U.")은 한 덩어리(nowrap)라 고아 단어가 안 생긴다

const WIN = { desk: [0.05, 0.92], mobile: [0.1, 0.88] };

export function splitChars(root = document) {
  for (const el of root.querySelectorAll('[data-split]')) {
    const text = el.textContent.trim();
    const vis = document.createElement('span');
    vis.setAttribute('aria-hidden', 'true');
    vis.className = 'ch-wrap';
    let i = 0;
    for (const word of text.split(' ')) {
      const w = document.createElement('span');
      w.className = 'ch-word';
      for (const c of word) {
        const o = document.createElement('span'); o.className = 'ch';
        const n = document.createElement('span'); n.className = 'ch__in'; n.textContent = c;
        n.style.setProperty('--i', i++);
        o.append(n); w.append(o);
      }
      vis.append(w, ' ');
    }
    const sr = document.createElement('span');
    sr.className = 'sr-only'; sr.textContent = text;
    el.replaceChildren(sr, vis);
  }
}

export function createUi(state, { mobile }) {
  const root = document.documentElement;
  const panels = state.sec.map((s) => s.el.querySelector('[data-panel]'));
  const on = panels.map((p) => !!p?.classList.contains('is-on'));
  const sp = state.sec.map(() => -1);
  // 티커 항목 → 밝아질 구간 번호들 (data-seg="0 5" 처럼 여러 개 가능)
  const hot = [...document.querySelectorAll('.d-ticker [data-seg]')].map((el) => ({ el, segs: el.dataset.seg.split(' ').map(Number) }));
  let seg = -1;

  return function sync() {
    const [lo, hi] = mobile() ? WIN.mobile : WIN.desk;
    for (const s of state.sec) {
      const k = s.k, want = s.p > lo && s.p < hi;
      if (panels[k] && want !== on[k]) { on[k] = want; panels[k].classList.toggle('is-on', want); }
      if (!s.el.hasAttribute('data-sp')) continue;   // 쓰는 섹션만 (섹션 커스텀 속성 변경 = 하위 글자 span 전부 스타일 무효화)
      const v = Math.round(s.p * 1000);
      if (v !== sp[k]) { sp[k] = v; s.el.style.setProperty('--sp', (v / 1000).toFixed(3)); }
    }
    if (state.seg !== seg) {
      seg = state.seg;
      root.dataset.seg = seg;
      for (const h of hot) h.el.classList.toggle('is-hot', h.segs.includes(seg));
    }
  };
}
