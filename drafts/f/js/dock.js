// 후반부 전환 ① 리워드 블롭 -> #fans 줌아웃 도킹(스크럽)  ② 영상 카드 덱 -> 부채 펼침 -> 마퀴 이어짐
// - 진행원은 scroll.js 하나(onSection 콜백의 actualY = 실제 scrollY). 새 scroll 리스너·pin 없음. 문서 좌표는 onMeasure에서만 읽어 캐시한다.
// - ①은 원본 [data-reward-frame]에 개별 `transform`/`opacity`만 쓴다(리본이 측정하는 씬 박스·scale/translate 속성은 건드리지 않음).
//   블롭 -> 사각 타일 변환은 path morph 대신 마지막 구간의 크로스페이드(프레임 opacity 1->0, 도킹 타일 opacity 0->1).
// - ②는 도킹이 끝날 때 1회: 슬라이드의 개별 translate/rotate/scale/opacity를 WAAPI로(마퀴 트랙 transform과 분리).
// - 마퀴는 펼침이 끝날 때까지 paused(.is-intro). 시작 위상은 도킹 칸이 가운데 오도록 애니메이션 currentTime으로 맞춘다
//   (keyframes를 바꾸지 않아 루프 이음새가 생기지 않고, reel.js의 포커스 이동 계산도 그대로 유효).
// - 한 번 끝나면(마퀴 시작) 소비된다: 이후엔 리워드가 원래 자리에서 보통 스크롤. 새로고침 전 재생 없음.
// - reduced-motion·영상 재생 중·포커스 진입·오류: 연출 없이 최종(정적) 상태.
import { TIP } from './scroll.js';
import { EASE } from './ease.js';

const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, f) => a + (b - a) * f;

// cubic-bezier(x1,y1,x2,y2) -> x(0..1)에 대한 y. 이분 탐색(단조 곡선이라 안전)
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0, hi = 1, s = x;
    for (let i = 0; i < 18; i++) {
      s = (lo + hi) / 2;
      if (((ax * s + bx) * s + cx) * s < x) lo = s; else hi = s;
    }
    return ((ay * s + by) * s + cy) * s;
  };
}
const easeInOut = bezier(.65, 0, .35, 1);   // 줌아웃 이동(old)
// 12-23 광고 퇴장 모션(팀 추천). ?adout=b(아이리스) · ?adout=old(이전 버전)로 비교. 배포 URL에서도 읽힌다(비교용 쿼리)
//  A(기본) 핀-축소 도킹: 꽉 찬 광고를 잡아 둔 채 '같은 장소(뉴욕 타임스퀘어)' 영상 카드로 줄여 안착. 착지는 길게 감속, 모서리는 카드 반경으로 둥글게
//  B 아이리스: 사진은 제자리에 둔 채 창(clip)만 카드 크기로 닫혀 같은 카드에 안착
const AD_OUT = (() => { const v = new URLSearchParams(location.search).get('adout'); return v === 'b' || v === 'old' ? v : 'a'; })();
const easeLand = bezier(.33, 0, .2, 1);    // A·B: 부드럽게 출발해 오래 감속하며 카드에 닿는다(power2.out 계열, 출발 튐 없음)
const DOCK_MEDIA = 'nyc-times-square';     // A·B 도킹 칸: 전광판 사진과 같은 장소의 영상 카드
// 풀블리드로 부풀기: 흐름 토큰 EASE.flow 문자열(cubic-bezier)에서 숫자를 읽어 같은 곡선을 JS로 쓴다(값 중복 없음)
const easeOut = bezier(...EASE.flow.match(/-?[\d.]+/g).map(Number));

// 진행 구간(스크롤 t 0..1): 부풀기 -> 홀드 -> 줌아웃·이동 -> 크로스페이드
const T_INFLATE = .15, T_HOLD = .30, T_MOVE = .86;
const FAN_MS = 650, FAN_STAGGER = 55, FAN_BACK = .6;

export function mountDock({ scroll, ribbon } = {}) {
  const root = document.documentElement;
  // 첫 페인트 가림(index.html의 html.dock-pending)은 어떤 경로로 끝나든 반드시 푼다
  const reveal = () => root.classList.remove('dock-pending');
  const scene = document.querySelector('[data-reward]');
  const frame = document.querySelector('[data-reward-frame]');
  const section = document.getElementById('fans');
  const carousel = section?.querySelector('[data-reel]');
  const stage = carousel?.querySelector('[data-reel-stage]');
  const track = carousel?.querySelector('[data-reel-track]');
  const head = section?.querySelector('.c-sec__head');
  const main = document.getElementById('main');
  if (!scene || !frame || !section || !carousel || !stage || !track || !main) { reveal(); return; }
  if (typeof scroll?.onSection !== 'function' || typeof scroll?.onMeasure !== 'function') { reveal(); return; }
  const slides = [...track.children];
  if (slides.length < 4) { reveal(); return; }

  const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
  const compactMq = matchMedia('(pointer: coarse), (max-width: 767px)');
  // 폰 폭: 영상 섹션 헤더를 숨기지 않는다(숨기면 자리만 남아 블롭 아래가 빈 띠가 됐다). 크로스페이드라 헤더와 겹치지 않는다
  const phoneMq = matchMedia('(max-width: 767px)');
  if (reduceMq.matches) { reveal(); return; }   // 정적 최종 상태(CSS 기본값)

  let m = null;               // 측정 캐시(문서 좌표)
  let dockSlide = null;
  let inited = false, primed = false, consumed = false;
  let fanned = false, fanDone = false, token = 0, anims = [];
  let lastT = 0;
  const last = { tf: null, op: null, zoom: null, will: null, tile: null, tileTf: null, wait: null, clip: null };

  // ---------- 측정(onMeasure에서만) ----------
  function layout() {
    if (consumed) return;
    try {
      // 읽기 먼저(애니메이션 타이밍·레이아웃), 쓰기(--dx 등)는 뒤에 몰아서 강제 레이아웃을 한 번으로
      const anim = track.getAnimations().find((a) => a.animationName === 'c-reel-loop');
      const loopMs = anim ? anim.effect.getComputedTiming().duration : 0;
      const cw = document.documentElement.clientWidth, vh = scroll?.viewportHeight || innerHeight, sy = window.scrollY;
      const sr = scene.getBoundingClientRect();     // 씬은 변형이 없다(변형은 프레임에만)
      const st = stage.getBoundingClientRect();
      const hr = head ? head.getBoundingClientRect() : null;
      const tw = slides[0].offsetWidth, th = slides[0].offsetHeight;
      if (!sr.width || !sr.height || !tw || !th) return;
      const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
      const padTop = parseFloat(getComputedStyle(stage).paddingTop) || 0;
      const pitch = tw + gap, half = slides.length / 2, loop = half * pitch;
      const lefts = slides.map((s) => s.offsetLeft);   // 변형 무관 레이아웃 위치

      // 도킹 칸: 원본 1번 카드가 가운데 오도록 트랙을 밀면 왼쪽이 빈다(폭이 좁은 모바일 제외) -> 루프 한 바퀴 뒤 복제본을 쓴다.
      // 같은 모양이 반복되는 루프라 위상만 다를 뿐 이음새가 없고, 왼쪽도 앞 카드들로 채워진다.
      const center = (cw - tw) / 2;
      let k = 1, x = center - lefts[1];
      if (x > 0 && slides.length > half + 1) { k = half + 1; x = center - lefts[k]; }
      // A·B(폰 제외 — 폰은 스와이프 시작 칸=2번 카드와 맞춘다): 같은 장소 카드로 도킹. 왼쪽이 비지 않는 첫 복제본
      if (AD_OUT !== 'old' && !phoneMq.matches) {
        const same = slides.map((s, i) => (s.querySelector('[data-video*="' + DOCK_MEDIA + '"]') ? i : -1)).filter((i) => i >= 0);
        const pick = same.find((i) => center - lefts[i] <= 0) ?? same[same.length - 1];
        if (pick !== undefined) { k = pick; x = center - lefts[k]; }
      }
      const phase = clamp(-x / loop, 0, .9999);

      const compact = compactMq.matches;
      const W = sr.width, H = sr.height;
      const cx = sr.left + W / 2, cy = sr.top + sy + H / 2;
      const tileCx = st.left + st.width / 2, tileCy = st.top + sy + padTop + th / 2;
      const stageMid = st.top + sy + st.height / 2;
      // 헤더 아래 끝(문서). 숨김 상태면 translate 16px만큼 아래로 잡혀 여유가 된다
      const headBottom = hr ? hr.bottom + sy : -Infinity;
      const sFull = Math.max(1, Math.min(1.12, cw * .92 / W, vh * .92 / H));   // 살짝만 부풀기(최대 1.12배, 화면 92% 안). 풀블리드는 너무 커서 제한
      const sEnd = tw / W;
      const tileR = parseFloat(getComputedStyle(slides[0].firstElementChild || slides[0]).borderTopLeftRadius) || 0;   // 카드 모서리 반경(착지 때 맞춘다)

      // 시작: 씬 중앙이 화면 중앙이고, 리본이 윤곽을 다 그린(도킹) 뒤. 끝: 도킹 타일 중심이 화면 56% 높이.
      const tip = ribbon?.total && typeof ribbon.tipPoint === 'function' ? ribbon.tipPoint(ribbon.total) : null;
      const dockY = tip ? tip.y - TIP * vh + vh * .04 : -Infinity;
      const yS = Math.max(cy - vh / 2, dockY);
      const yE = Math.max(tileCy - vh * .56, yS + vh * .5);

      // 덱: 가운데 칸으로 모이는 오프셋(화면에 보일 수 있는 범위만)
      const maxD = Math.min(slides.length, Math.ceil(cw / 2 / pitch) + 1);
      const items = [];
      let aMax = 1;
      slides.forEach((s, i) => {
        const d = i - k, a = Math.abs(d);
        if (a <= maxD) {
          const dx = lefts[k] - lefts[i];
          s.style.setProperty('--dx', `${dx}px`);
          s.style.setProperty('--ds', a === 0 ? '1' : a === 1 ? '.96' : '.92');
          s.style.setProperty('--z', String(10 - Math.min(a, 9)));
          if (a) { items.push({ el: s, d, dx }); aMax = Math.max(aMax, a); }
        } else {
          s.style.removeProperty('--dx'); s.style.removeProperty('--ds'); s.style.removeProperty('--z');
        }
      });
      if (dockSlide && dockSlide !== slides[k]) {
        dockSlide.classList.remove('is-dock');
        dockSlide.style.opacity = ''; dockSlide.style.translate = '';
        last.tile = last.tileTf = null;
      }
      dockSlide = slides[k];
      dockSlide.classList.add('is-dock');

      m = { cw, vh, W, H, cx, cy, tileCx, tileCy, tw, th, tileR, stageMid, headBottom, sFull, sEnd, yS, yE, R: Math.max(1, yE - yS), compact, k, phase, items, aMax, padTop, pitch };
      last.wait = null;   // 좌표가 바뀌었으니 헤더 판정 다시

      // 마퀴 시작 위상(아직 안 돌고 있을 때만). 일시정지 중에도 currentTime 설정은 유지된다.
      if (anim && loopMs) anim.currentTime = phase * loopMs;

      if (!inited) {
        inited = true;
        section.classList.add('is-deck');
        if (!phoneMq.matches) section.classList.add('is-dock-wait');
        carousel.classList.add('is-intro');
        frame.classList.add('is-dock-live');   // 연출 동안 그림자 filter 전환(0.5s blur 애니메이션) 끔
      }
    } catch {
      finish();
    }
  }

  // ---------- 상태 정리(최종/정적 상태) ----------
  function finish() {
    consumed = true;
    token++;
    anims.forEach((a) => a.cancel());
    anims = [];
    frame.style.transform = ''; frame.style.opacity = ''; frame.style.willChange = ''; frame.style.clipPath = '';
    // 그림자 복귀는 즉시: is-zooming을 먼저 떼고(전환 없음 상태에서 filter 복귀) 스타일이 반영된 다음 프레임에 전환 차단을 푼다
    frame.classList.remove('is-zooming');
    requestAnimationFrame(() => requestAnimationFrame(() => frame.classList.remove('is-dock-live')));
    section.classList.remove('is-deck', 'is-dock-wait', 'is-fanning');
    carousel.classList.remove('is-intro');
    slides.forEach((s) => {
      s.classList.remove('is-dock');
      s.style.removeProperty('--dx'); s.style.removeProperty('--ds'); s.style.removeProperty('--z');
    });
    if (dockSlide) { dockSlide.style.opacity = ''; dockSlide.style.translate = ''; }
    reveal();
  }

  // ---------- ① 프레임·도킹 타일 ----------
  // y = 실제 scrollY. 진행 t와 화면 고정 항을 같은 값으로 계산해야 빠른 스크롤에서도 프레임이 화면에 붙어 있다
  function apply(t, y) {
    let tf = '', op = '', tile = '0', tileTf = '', wait = t < 1, clip = '';
    if (t > 0) {
      if (m.compact) {
        // 모바일: 줌 없이 opacity + 소량 translateY 크로스페이드. 빌보드가 다 사라지기 전에 타일이 나타나 빈 화면이 없게 겹친다
        const u = easeInOut(clamp((t - .2) / .7));
        const f = clamp((t - .15) / .6);
        tf = `translate3d(0,${(-u * Math.min(24, m.cw * .05)).toFixed(1)}px,0)`;
        op = u > 0 ? (1 - u).toFixed(3) : '';
        tile = f.toFixed(3);
        tileTf = `0 ${((1 - f) * 16).toFixed(1)}px`;
        wait = !phoneMq.matches && t < .3;   // 헤더는 타일과 함께(세로 블롭이 길어져 .45까지 기다리면 블롭 아래가 오래 비었다)
      } else if (AD_OUT === 'b') {
        // B 아이리스: 프레임은 끝까지 화면에 고정(사진이 움직이지 않음), 창만 도킹 칸(문서에 붙어 올라옴) 사각으로 닫힌다
        const s = t < T_INFLATE ? lerp(1, m.sFull, easeOut(t / T_INFLATE)) : m.sFull;
        const u = t < T_HOLD ? 0 : easeLand(clamp((t - T_HOLD) / (T_MOVE - T_HOLD)));
        // 프레임(사진)은 크기 그대로 뒤늦게(p²) 칸 쪽으로 내려앉는다 → 창이 프레임 밖으로 잘리지 않고, 끝엔 사진 한가운데가 카드가 된다
        const p = clamp((t - T_HOLD) / (T_MOVE - T_HOLD)), w = p * p;
        const tx = w * (m.tileCx - m.cx);
        const ty = (1 - w) * (y - m.yS) + w * (m.tileCy - m.cy);
        // 프레임 로컬 좌표(스케일 전)의 도킹 칸 사각
        const lx = (m.tileCx - (m.cx + tx)) / s, ly = (m.tileCy - (m.cy + ty)) / s;
        const hw = m.tw / 2 / s, hh = m.th / 2 / s;
        // 창은 항상 프레임 안(칸이 아직 아래에 있어도 프레임 가장자리에 붙어 기다린다) → 잘림·사라짐 없음
        const cly = clamp(ly, hh - m.H / 2, m.H / 2 - hh), clx = clamp(lx, hw - m.W / 2, m.W / 2 - hw);
        const ins = [m.H / 2 + cly - hh, m.W / 2 - clx - hw, m.H / 2 - cly - hh, m.W / 2 + clx - hw].map((v) => (u * v).toFixed(1));
        const f = clamp((t - T_MOVE) / (1 - T_MOVE));
        tf = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        clip = u > 0 ? `inset(${ins[0]}px ${ins[1]}px ${ins[2]}px ${ins[3]}px round ${(u * m.tileR / s).toFixed(1)}px)` : '';
        op = f > 0 ? (1 - f).toFixed(3) : '';
        tile = f.toFixed(3);
        // 창 윗변(문서 좌표)이 헤더 아래로 내려오면 헤더 페이드인
        if (u > 0 && m.cy + ty - s * (m.H / 2 - u * (m.H / 2 + cly - hh)) >= m.headBottom + 8) wait = false;
      } else {
        let s, u = 0;
        const land = AD_OUT === 'old' ? easeInOut : easeLand;
        if (t < T_INFLATE) s = lerp(1, m.sFull, easeOut(t / T_INFLATE));
        else if (t < T_HOLD) s = m.sFull;
        else { u = land(clamp((t - T_HOLD) / (T_MOVE - T_HOLD))); s = lerp(m.sFull, m.sEnd, u); }
        // A: 줄어드는 동안 모서리를 카드 반경으로(스케일 전 좌표라 /s). 착지 순간 카드와 같은 모양 → 크로스페이드 이음새가 안 보인다
        if (AD_OUT === 'a' && u > 0) clip = `inset(0 round ${(u * m.tileR / s).toFixed(1)}px)`;
        // 화면에 고정(홀드) -> 도킹 타일(문서에 붙음)로 이동
        // 위치 가중치: old = 크기와 같은 u. A = 크기는 먼저 줄고(easeLand) 자리 이동은 뒤에 몰아(p²) → 아직 아래에 있는 칸을 향해
        // 프레임이 먼저 툭 떨어져 위가 비던 것 방지(제자리에서 줄다가 마지막에 칸으로 내려앉는다 = sensei식 '그 자리에서 카드가 됨')
        const p = clamp((t - T_HOLD) / (T_MOVE - T_HOLD));
        const w = AD_OUT === 'old' ? u : p * p;
        const tx = w * (m.tileCx - m.cx);
        const ty = (1 - w) * (y - m.yS) + w * (m.tileCy - m.cy);
        const f = clamp((t - T_MOVE) / (1 - T_MOVE));
        tf = `translate3d(${tx.toFixed(1)}px,${ty.toFixed(1)}px,0) scale(${s.toFixed(4)})`;
        op = f > 0 ? (1 - f).toFixed(3) : '';
        tile = f.toFixed(3);
        // 헤더: 줄어드는 프레임의 윗변이 헤더 아래로 내려간 순간부터 페이드인(줌 후반). 이동 구간에서 윗변은 단조 증가라 다시 겹치지 않는다
        // A: 헤더는 프레임 윗변이 헤더 끝에 닿기 직전부터 미리 페이드인(400ms 전환이 끝날 즈음 겹침이 풀린다) → 줄어드는 동안 위가 비어 보이던 것 방지
        if (u > 0 && m.cy + ty - s * m.H / 2 >= m.headBottom + (AD_OUT === 'old' ? 8 : -m.vh * .12)) wait = false;
      }
    }
    const zoom = t > 0;
    const will = t < 1 && y > m.yS - m.vh * .3;
    if (tf !== last.tf) { frame.style.transform = tf; last.tf = tf; }
    if (op !== last.op) { frame.style.opacity = op; last.op = op; }
    if (clip !== last.clip) { frame.style.clipPath = clip; last.clip = clip; }
    if (zoom !== last.zoom) { frame.classList.toggle('is-zooming', zoom); last.zoom = zoom; }
    if (will !== last.will) { frame.style.willChange = will ? 'transform, opacity' : ''; last.will = will; }
    if (tile !== last.tile) { dockSlide.style.opacity = tile; last.tile = tile; }
    if (tileTf !== last.tileTf) { dockSlide.style.translate = tileTf; last.tileTf = tileTf; }
    if (wait !== last.wait) { section.classList.toggle('is-dock-wait', wait); last.wait = wait; }
  }

  // ---------- ② 덱 -> 부채 ----------
  // 펼침 동안 스테이지·캐러셀은 세로 overflow를 연다(.is-fanning, css/dock.css) → 기울어 올라간 모서리가 잘리지 않는다
  function fan() {
    if (carousel.querySelector('video')) { finish(); return; }   // 재생 중 영상이 있으면 연출 건너뜀
    fanned = true; fanDone = false;
    const mine = ++token;
    const narrow = m.compact;
    const rotMax = narrow ? 3 : 4;   // 바깥 카드 최대 기울기(가운데에서 멀수록 비례)
    section.classList.add('is-fanning');
    section.classList.remove('is-deck');          // 아래 애니메이션이 fill: backwards로 첫 프레임(덱)을 잡고 있다
    anims = m.items.map(({ el, d, dx }) => {
      const a = Math.abs(d);
      const rot = Math.sign(d) * rotMax * a / m.aMax;
      const arc = Math.min(narrow ? 4 : m.cw * .024, a * a * m.cw * .004);   // (|d|²) × 0.4vw 만큼 위로
      const ds = a === 1 ? .96 : .92;
      return el.animate([
        { translate: `${dx}px 0px`, rotate: '0deg', scale: ds, opacity: 1, offset: 0, easing: EASE.flow },
        { translate: `${(dx * .3).toFixed(1)}px ${(-arc).toFixed(1)}px`, rotate: `${rot.toFixed(2)}deg`, scale: 1.02, opacity: 1, offset: FAN_BACK, easing: EASE.jelly },
        { translate: '0px 0px', rotate: '0deg', scale: 1, opacity: 1, offset: 1 },
      ], { duration: FAN_MS, delay: a * FAN_STAGGER, fill: 'backwards' });
    });
    Promise.allSettled(anims.map((a) => a.finished)).then(() => {
      if (mine !== token || !fanned || consumed) return;
      fanDone = true;
      section.classList.remove('is-fanning');   // 캡션 페이드인
      settle();
    });
  }

  // 펼침이 끝나면서 도킹이 완료된(t>=1) 상태: 마퀴를 풀고 연출을 소비한다.
  // 소비하면 프레임 transform이 풀려 원래 자리로 돌아간다 → 그 자리가 아직 화면 위 가장자리에 걸쳐 있으면
  // 빌보드가 툭 나타나므로, 씬이 화면에서 벗어날 때(또는 되감아 절반 이상 다시 보일 때 페이드로) 복구한다.
  function settle() {
    if (consumed || !fanned || !fanDone || lastT < 1) return;
    finish();
    hideUntilAway();
  }
  function hideUntilAway() {
    if (typeof IntersectionObserver !== 'function') return;
    frame.style.opacity = '0';
    const io = new IntersectionObserver(([e]) => {
      if (!e) return;
      if (!e.isIntersecting) { frame.style.opacity = ''; io.disconnect(); }
      else if (e.intersectionRatio >= .5) {
        frame.style.transition = 'opacity .4s ease-out';
        frame.style.opacity = '';
        frame.addEventListener('transitionend', () => { frame.style.transition = ''; }, { once: true });
        io.disconnect();
      }
    }, { threshold: [0, .5] });
    io.observe(scene);
  }

  // 펼침 도중/직후 되감김(소비 전): 덱으로 즉시 되돌려 역방향도 같은 장면이 된다
  function unfan() {
    fanned = false; fanDone = false;
    token++;
    anims.forEach((a) => a.cancel());
    anims = [];
    section.classList.add('is-deck');
    section.classList.remove('is-fanning');
  }

  // 리본 끝 걷어 들이기: 홀드 동안 빌보드는 화면에 고정인데 리본(문서)은 올라가서, 빌보드 밑에 숨어 있던 끝(round cap)이
  // 빌보드가 떠날 때 '띡 끊긴 선'으로 드러난다. 끝을 빌보드 이동 구간 동안 길이로 되감아 화면 위 밖(-0.6 x 굵기)까지 걷어 들인다.
  // y·t만의 순수 함수(되감으면 그대로 되돌아온다). 새 레이어·장식 없음 — ribbon.setCap(상한)만 쓰므로 타일 flush 경로 그대로.
  function trimRibbon(t, y, consumedNow) {
    if (!ribbon || typeof ribbon.setCap !== 'function') return;
    const a = m.compact ? .2 : T_HOLD, b = m.compact ? .7 : T_MOVE;
    // 소비(펼침 끝) 뒤 되감기: 프레임이 제자리라 끝은 다시 가려진다 -> 도킹이 완전히 끝난 구간(t>=1)에서만 유지
    const q = consumedNow && t < 1 ? 0 : easeInOut(clamp((t - a) / (b - a)));
    if (q <= 0) { ribbon.setCap(Infinity, 0); return; }
    const top = Math.min(ribbon.total, ribbon.lengthAtY(y - ribbon.stroke * .6));
    // 둥근 끝이 보이지 않게 끝점 둘레를 알파로 녹인다(굵기 유지, 투명도만). 빌보드에 가려진 초반엔 q가 작아 거의 0
    ribbon.setCap(lerp(ribbon.total, top, q), Math.min(1, q * 5));
  }

  function update(_p, info) {
    if (!m) return;
    try {
      // 실제 scrollY 기준(보간값 아님): 프레임이 문서와 함께 네이티브로 움직이므로 같은 값이어야 화면 고정이 밀리지 않는다
      const y = Number.isFinite(info.actualY) ? info.actualY : info.y;
      const t = clamp((y - m.yS) / m.R);
      trimRibbon(t, y, consumed);
      if (consumed) return;
      if (!primed) {
        primed = true;
        if (t >= 1) { finish(); return; }   // 이미 지나간 위치로 복원/진입: 연출 없이 최종 상태
      }
      lastT = t;
      apply(t, y);
      reveal();   // 첫 적용이 끝난 뒤에 프레임을 보인다(줌 구간에서 새로고침하면 원본이 잠깐 보였다 바뀌던 것 방지)
      if (t >= 1 && !fanned) {
        // 빠른 스크롤·점프로 스테이지 절반 이상이 이미 화면 위로 지나갔으면 펼침은 아무도 못 본다 → 최종 상태
        if (y > m.stageMid) { finish(); return; }
        fan();
      } else if (fanned && !fanDone && y > m.stageMid + m.vh * .5) { finish(); return; }   // 펼치는 중 스테이지를 지나쳐 버림
      else if (fanned && t < T_MOVE) unfan();   // 프레임이 다시 타일 위를 완전히 덮는 지점까지 되감으면 덱으로
      settle();
    } catch {
      finish();
    }
  }

  scroll.onMeasure(layout);
  if (consumed || !m) { finish(); return; }
  scroll.onSection(main, update);

  // 키보드 포커스가 카드로 들어오면(reel.js가 마퀴 위치를 옮긴다) 연출은 끝낸다
  carousel.addEventListener('focusin', () => finish());
  reduceMq.addEventListener('change', (e) => { if (e.matches) finish(); });
}
