// 집계 롤(Tally Roll, css/tally.css) — 숫자를 통째로 다시 쓰는 카운트업 대신, 자릿수마다 세로 숫자 띠가 굴러 최종값에 안착한다(투표 집계판).
//   자리마다 0 → 그 자리 숫자로 한 방향만(바퀴 없음) → 도중 값이 최종값을 넘지 않는다. 낮은 자리가 먼저 서고 맨 앞자리가 마지막에 선다.
//   - 값은 마크업의 최종값 그대로(콤마 포함 문자열). 새 숫자를 만들지 않는다. 0 상태 = 마지막 자리 "0"만(앞자리·콤마는 숨김, css/tally.css).
//   - 일의 자리 말고는 띠의 출발 칸(0)이 빈칸(숫자 폭 공백) → 굴러가는 도중에도 "036"·"00" 같은 앞자리 0이 보이지 않는다.
//     높은 자리일수록 늦게 서므로(같은 곡선·긴 시간) 낮은 자리가 먼저 빈칸을 벗어나 가운데 빈칸이 생기지 않는다. 최종값이 0인 가운데 자리는 띠 없이 "0" 고정.
//   - 폭: 자리마다 tabular 숫자 한 칸 고정 → 굴러도 폭 0px 변화. 콤마·단위는 고정 글자.
//   - 접근성: 호출 측 요소가 aria-hidden(최종값은 별도 낭독 텍스트) 전제. 여기서도 띠는 aria-hidden.
//   - 움직임: transform(translateY %)만, WAAPI 1회. reduced-motion이면 호출 측이 setTally(…, 1)만 부른다(여기서도 막는다).
//   - 이징 = EASE.flow(js/ease.js).
import { EASE } from './ease.js';

const rmq = matchMedia('(prefers-reduced-motion: reduce)');
const el_ = (cls, text) => { const e = document.createElement('m-t'); e.className = cls; if (text != null) e.textContent = text; return e; };

/** out 안의 글자를 자릿수 띠로 바꾼다(1회). finalText = 보여 줄 최종 문자열(예 "12,093,953"). 반환값을 runTally/setTally에 넘긴다 */
export function mountTally(out, finalText) {
  if (!out || !out.animate) return null;
  const text = String(finalText ?? out.textContent).trim();
  const digits = [...text].filter((c) => c >= '0' && c <= '9').length;
  if (!digits) return null;
  const cols = [];
  let r = digits;   // 오른쪽에서 몇 번째 자리인가(1 = 일의 자리)
  const frag = document.createDocumentFragment();
  for (const ch of text) {
    if (ch < '0' || ch > '9') { frag.append(el_('tl-sep', ch)); continue; }
    r -= 1;
    const d = +ch;
    const steps = d;
    const lines = [];
    for (let k = 0; k <= steps; k++) lines.push(k === 0 && r > 0 ? '\u2007' : k);   // 일의 자리 말고는 출발 칸(0)이 숫자 폭 공백
    const strip = el_('tl-strip', lines.join('\n'));
    const col = el_('tl-col');
    col.append(strip);
    frag.append(col);
    cols.push({ col, strip, r, end: `translateY(${(-steps / (steps + 1)) * 100}%)`, anim: null });
  }
  out.classList.add('tl');
  out.setAttribute('aria-hidden', 'true');
  out.replaceChildren(frag);
  const t = { out, cols, digits, state: 1 };
  paintHost(t);
  setTally(t, 1);
  return t;
}

// 그라데이션 글자(조상이 background-clip:text) 안의 숫자: Chrome은 그 마스크를 자손 transform 없이(레이아웃 자리) 그려서
// 굴러도 마스크는 "0"에 멈춘다(실측). → 조상 그라데이션을 끄고 같은 그림을 각 글자 조각에 그 자리만큼 밀어서 직접 칠한다.
// 각도(100deg 등)는 한 줄 높이 타일로 반복 → 띠가 세로로 굴러도 자리 색이 그대로. 레이아웃 좌표(offsetLeft)만 쓰므로 원판 회전과 무관
function paintHost(t) {
  let host = t.out.parentElement;
  for (let i = 0; host && i < 3; i++, host = host.parentElement) {
    const cs = getComputedStyle(host);
    if (cs.webkitBackgroundClip === 'text' || cs.backgroundClip === 'text') break;
  }
  if (!host || !(getComputedStyle(host).webkitBackgroundClip === 'text' || getComputedStyle(host).backgroundClip === 'text')) return;
  const img = getComputedStyle(host).backgroundImage;
  if (!img || img === 'none') return;
  host.classList.add('tl-host');
  const parts = [...t.out.querySelectorAll('.tl-strip, .tl-sep'),
    ...[...host.children].filter((c) => !c.contains(t.out) && c.tagName !== 'IMG' && c.textContent.trim())];
  let last = '';
  const lay = () => {
    // 읽기 먼저 다 하고(offsetLeft) 쓰기는 한 번에 — 요소마다 읽기·쓰기를 번갈아 하면 강제 레이아웃이 반복된다
    const w = host.offsetWidth, lh = parseFloat(getComputedStyle(host).lineHeight) || host.offsetHeight;
    const xs = parts.map((el) => {
      let x = 0, n = el;
      while (n && n !== host) { x += n.offsetLeft; n = n.offsetParent; }   // host(.c-stat__row)는 position:relative = 자손의 offsetParent
      return x;
    });
    // 폭·줄 높이·글자 자리가 그대로면(RO가 높이만 바뀌어 부른 경우 등) 쓰지 않는다. 폭만 보면 웹폰트 교체로 자리만 바뀐 경우를 놓쳐서 자리까지 비교
    const key = w + '|' + lh + '|' + xs.join();
    if (key === last) return;
    last = key;
    parts.forEach((el, i) => {
      el.style.backgroundImage = img;
      el.style.backgroundSize = `${w}px ${el.classList.contains('tl-strip') ? lh + 'px' : '100%'}`;
      el.style.backgroundPosition = `${-xs[i]}px 0`;
    });
  };
  lay();
  if ('ResizeObserver' in window) new ResizeObserver(lay).observe(host);
}

/** 즉시 0(state 0) 또는 최종값(state 1)으로. 진행 중 롤은 끊는다 */
export function setTally(t, state) {
  if (!t) return;
  clearTimeout(t.rollT); t.out.classList.remove('is-rolling');
  t.state = state;
  t.cols.forEach((c) => { c.anim?.cancel(); c.anim = null; c.strip.style.transform = state ? c.end : ''; });
  t.out.classList.toggle('is-zero', !state);
}

/** 0 → 최종값으로 굴린다. duration = 맨 앞자리(가장 늦게 서는 자리) 기준 ms(기본 1100 — 판이 정면에 올 때 최종값이 서게). delay ms */
export function runTally(t, { duration = 1100, delay = 0 } = {}) {
  if (!t) return;
  if (rmq.matches) { setTally(t, 1); return; }
  setTally(t, 0);
  t.state = 1;
  t.out.classList.remove('is-zero');
  const top = Math.max(1, t.digits - 1);
  t.cols.forEach((c) => {
    c.strip.style.transform = c.end;
    // 일의 자리 = 70% 길이로 먼저, 맨 앞자리 = 100%
    const dur = duration * (0.7 + 0.3 * (c.r / top));
    c.anim = c.strip.animate([{ transform: 'translateY(0)' }, { transform: c.end }], { duration: dur, delay, easing: EASE.flow, fill: 'backwards' });
  });
  // 가장자리 페이드(css/tally.css)는 도는 동안만. 맨 앞자리가 거의 선 80% 시점에 빼서 최종값은 또렷하게 머문다
  t.out.classList.add('is-rolling');
  t.rollT = setTimeout(() => t.out.classList.remove('is-rolling'), delay + duration * 0.8);
}
