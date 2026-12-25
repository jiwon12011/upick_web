// 전광판 끝 장면 비교 시안(12-24): '확대해서 화면을 꽉 채우기'를 걷어 낸 세 안. ?adout=relay | iris | cols 일 때만 동작(기본값은 그대로).
//  relay(안 A) 「갈라진 제목 사이로 떠오르는 전광판」: #fans 실제 제목이 두 덩어리로 서 있다가, 그 사이 선에서 사진이 열리며 좌상·우하로 갈라진다.
//        창은 1배, 창 안 사진만 1.35 → 1로 물러난다(카메라가 뒤로 빠지는 느낌). 축소·하강에서 두 덩어리가 다시 붙어 카드 위 제목 자리에 앉는다.
//        제목 조작은 js/dock.js(헤더 소유자), 사진 열림·물러남은 js/scroll.js renderDock(리본 스크럽).
//  iris(안 B)  「리본 끝에서 열리는 원형 창」: 리본이 프레임에 닿은 점을 중심으로 clip-path circle()이 열리고, 리본 색 링 하나가 한 박자 앞서 퍼진다.
//  cols(안 C)  「3열 속도차 와이프」: 사진이 불균등 3열(35·25·40)로 아래에서 올라와 맞춰진다(가운데 먼저, 바깥 늦게). 모바일 2열.
// 공통: 프레임 배율 ≤ 1(scroll.js pop 구간 없음 · dock.js 2차 부풀기 sFull = 1). 축소·도킹(T_HOLD~T_MOVE)·모바일 크로스페이드는 기본과 같다.
// 진행값은 전부 밖(scroll.js)에서 받는다. 자체 scroll 리스너·rAF 없음. 프레임마다 쓰는 값은 transform · clip-path · opacity · circle r 뿐.
const MODE = new URLSearchParams(location.search).get('adout');
export const AD_ALT = MODE === 'relay' || MODE === 'iris' || MODE === 'cols' ? MODE : null;

// scroll.js renderDock → dock.js(제목 갈라짐) 공유 상태. 같은 tick에서 renderDock이 먼저 돈다(render: renderRibbon → sections)
export const revealState = { on: false, rv: 0, ox: .5, oy: .5 };

const clamp = (v) => Math.min(1, Math.max(0, v));
const easeOut = (x) => 1 - (1 - x) ** 3;
const easeInOut = (x) => (x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
const mobileMq = matchMedia('(max-width: 767px)');

// ---------- B 원형 창 ----------
const RING_W = 4, RING_WM = 3;              // 링 두께(px)
let ring = null;                            // { svg, c }
function ensureRing(frame) {
  if (ring && ring.svg.isConnected) return ring;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'c-alt-ring');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  // viewBox 없음(픽셀 좌표 그대로) → 크기 계산이 어긋나도 음수 viewBox가 생길 일이 없다
  svg.innerHTML = '<defs><linearGradient id="c-alt-ring-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9b63"/><stop offset=".48" stop-color="#ed4f94"/><stop offset="1" stop-color="#9b70d6"/></linearGradient></defs><circle fill="none" stroke="url(#c-alt-ring-g)"/>';
  frame.appendChild(svg);
  ring = { svg, c: svg.lastChild, k: '' };
  return ring;
}

/** g 0..1(리본 선단이 접점에 닿은 뒤 끝까지). W·H = 프레임 크기(px), ox·oy = 접점 비율 */
function iris(frame, vec, g, W, H, ox, oy) {
  const cx = ox * W, cy = oy * H;
  const R = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy)) + 2;   // 가장 먼 모서리까지
  const e = easeInOut(g);
  const r = e * R;
  vec.style.setProperty('--ir', `${r.toFixed(1)}px`);
  const rg = ensureRing(frame);
  const px = Math.max(1, innerWidth / 1920);   // 1920 초과 비례(css --px 규칙)
  const lead = Math.max(18 * px, R * .07);                       // 링은 창 가장자리보다 이만큼 앞서 간다
  const rr = Math.min(R, r + lead * clamp(g / .06));
  const op = g <= 0 || g >= 1 ? 0 : clamp(g / .04) * (1 - clamp((rr / R - .78) / .22));   // 닿는 순간 켜지고, 바깥 모서리에 닿기 전에 사라진다
  const sw = (mobileMq.matches ? RING_WM : RING_W) * px;
  const k = `${cx.toFixed(1)}|${cy.toFixed(1)}|${rr.toFixed(1)}|${op.toFixed(3)}|${sw}`;
  if (k === rg.k) return;
  rg.k = k;
  rg.c.setAttribute('cx', cx.toFixed(1)); rg.c.setAttribute('cy', cy.toFixed(1));
  rg.c.setAttribute('r', Math.max(0, rr).toFixed(1)); rg.c.setAttribute('stroke-width', sw);
  rg.svg.style.opacity = op.toFixed(3);
}

// ---------- C 3열 와이프 ----------
const COLS = [{ w: 35, d: .09 }, { w: 25, d: 0 }, { w: 40, d: .18 }];   // 폭(%) · 출발 지연(진행 비율). 가운데가 먼저
const COLS_M = [{ w: 45, d: 0 }, { w: 55, d: .14 }];
let cols = null;   // { box, items:[{el, d}], key, last }
function ensureCols(frame, vec) {
  const set = mobileMq.matches ? COLS_M : COLS;
  const img = vec.querySelector('image');
  const src = img?.getAttribute('href') || '';
  const key = `${set.length}|${src}`;
  if (cols && cols.key === key && cols.box.isConnected) return cols;
  if (!src) return null;   // 사진을 아직 안 받았다(리워드 근처에서 받는다) → 다음 틱에
  // 사진 상자(viewBox 기준 비율): 모바일은 CSS가 image x·y·width·height를 바꾼다 → getBBox가 계산된 값을 준다(값 중복 없음)
  const vb = vec.viewBox.baseVal, bb = img.getBBox();
  const bx = bb.x / vb.width, by = bb.y / vb.height, bw = bb.width / vb.width, bh = bb.height / vb.height;
  const box = cols?.box || document.createElement('div');
  box.className = 'c-alt-cols';
  box.setAttribute('aria-hidden', 'true');
  let left = 0;
  const items = set.map(({ w, d }) => {
    const el = document.createElement('i');
    const L = left / 100, Wf = w / 100;
    el.style.left = `${left}%`; el.style.width = left + w < 100 ? `calc(${w}% + 1px)` : `${w}%`;   // 열 경계 서브픽셀 틈(세로 실선) 방지: 오른쪽 열 밑으로 1px 겹친다
    const b = document.createElement('b');
    Object.assign(b.style, {
      left: `${((bx - L) / Wf * 100).toFixed(3)}%`, width: `${(bw / Wf * 100).toFixed(3)}%`,
      top: `${(by * 100).toFixed(3)}%`, height: `${(bh * 100).toFixed(3)}%`,
      backgroundImage: `url("${src}")`,
    });
    el.appendChild(b);
    left += w;
    return { el, d, tf: '' };
  });
  box.replaceChildren(...items.map((it) => it.el));
  if (!box.isConnected) frame.appendChild(box);
  cols = { box, items, key };
  return cols;
}

function columns(frame, vec, g) {
  const c = ensureCols(frame, vec);
  if (!c) { frame.classList.add('is-cols-live'); return; }
  const dMax = Math.max(...c.items.map((it) => it.d));
  c.items.forEach((it) => {
    const p = easeOut(clamp((g - it.d) / (1 - dMax)));
    const tf = p >= 1 ? '' : `translate3d(0,${((1 - p) * 100).toFixed(2)}%,0)`;
    if (tf !== it.tf) { it.el.style.transform = tf; it.tf = tf; }
  });
  // 다 맞춰지면 원본 벡터 한 장으로 교체(같은 픽셀) → 축소·도킹은 기본과 같은 원본 위에서
  frame.classList.toggle('is-cols-live', g < 1);
}

export const altFx = {
  /** scroll.js renderDock: 무장 상태에서 매 프레임 */
  render(frame, vec, g, W, H, ox, oy) {
    if (AD_ALT === 'iris') iris(frame, vec, g, W, H, ox, oy);
    else if (AD_ALT === 'cols') columns(frame, vec, g);
  },
  /** 무장 해제(reduced-motion·리본 없음): 만든 것을 걷고 원본 정적 상태로 */
  off(frame) {
    if (ring) { ring.svg.remove(); ring = null; }
    if (cols) { cols.box.remove(); cols = null; }
    frame?.classList.remove('is-cols-live');
    revealState.on = false;
  },
};

// ---------- 개발용 비교 토글(?adout=가 있을 때만, 화면 왼쪽 아래 구석) ----------
// 누르면 같은 페이지를 다른 adout으로 다시 연다(location.replace: 기록 안 쌓임). 인트로는 건너뛰고(intro=0) 전광판 조금 앞에서 시작한다.
const CHOICES = [['a', '기존'], ['relay', 'A 갈라진 제목'], ['iris', 'B 원형 창'], ['cols', 'C 3열']];
const JUMP_KEY = 'adalt-jump';
export function mountAltCompare() {
  if (MODE === null || document.querySelector('.adc')) return;
  const cur = AD_ALT || (MODE === 'a' ? 'a' : '');
  const box = document.createElement('div');
  box.className = 'adc';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', '전광판 장면 시안 비교(개발용)');
  box.innerHTML = '<span class="adc__label">전광판</span>' + CHOICES.map(([v, n]) => `<button class="adc__btn" type="button" data-v="${v}" aria-pressed="${v === cur}">${n}</button>`).join('');
  document.body.appendChild(box);
  box.addEventListener('click', (e) => {
    const v = e.target.closest('.adc__btn')?.dataset.v;
    if (!v || v === cur) return;
    const url = new URL(location.href);
    url.searchParams.set('adout', v);
    url.searchParams.set('intro', '0');
    url.hash = '';
    try { sessionStorage.setItem(JUMP_KEY, '1'); } catch {}
    location.replace(url);
  });
  // 토글로 열렸으면 전광판이 열리기 조금 전 자리로(리워드 씬 윗변 - 1.5화면)
  let jump = false;
  try { jump = sessionStorage.getItem(JUMP_KEY) === '1'; sessionStorage.removeItem(JUMP_KEY); } catch {}
  const scene = document.querySelector('[data-reward]');
  if (jump && scene) {
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    requestAnimationFrame(() => {
      const y = scene.getBoundingClientRect().top + scrollY - innerHeight * 1.5;
      window.scrollTo({ top: Math.max(0, y), behavior: 'instant' });
    });
  }
}
