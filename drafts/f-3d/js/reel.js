// 끊김 없이 이어지는 팬 광고 영상 스트립. 두 번째 묶음은 시각적인 루프용이다.
const MEDIA = [
  ['ZEROBASEONE KIM JIWOONG', 'Philippines GCC Billboard', 'ph-gcc'],
  ['ENHYPEN NI-KI', 'Shanghai Nanjing East Road', 'shanghai-nanjing'],
  ['CORTIS JAMES', 'Seoul Times Square Yeongdeungpo', 'seoul-yeongdeungpo'],
  ['ENHYPEN NI-KI', 'New York Times Square', 'nyc-times-square'],
  ['BTS JIMIN', 'Paris CITADIUM Beaubourg', 'paris-citadium'],
  ['ENHYPEN NI-KI', 'Jakarta META LED', 'jakarta-meta'],
  ['ENHYPEN NI-KI', 'Tokyo Yunika Vision', 'tokyo-unica'],
];

export function mountReel(root) {
  if (!root) return;
  const track = root.querySelector('[data-reel-track]');
  if (!track) return;
  mountTilt(root, track);   // 카드 틸트 + 탄성 복귀(맨 아래). 카드는 아래에서 만들어지지만 이벤트는 트랙에 위임
  // 버튼 이름 = 내용(영문 캡션은 lang="en"으로 영어 발음 + sr-only "영상 재생"). small 앞 공백은 낭독 때 두 줄이 붙지 않게(화면에선 블록 앞이라 안 보인다)
  const card = ([artist, place, file], duplicate) => `
    <li class="c-reel__slide"${duplicate ? ' aria-hidden="true" inert' : ''}>
      <button class="c-reel__tile" type="button" data-video="../f/assets/reel/${file}.mp4" data-title="${artist} · ${place}"${duplicate ? ' tabindex="-1"' : ''}>
        <img src="../f/assets/reel/${file}.webp" width="400" height="225" loading="lazy" decoding="async" alt="">
        <span class="c-reel__tile-play" aria-hidden="true">▶</span>
        <span class="c-reel__tile-caption" lang="en">${artist} <small>${place}</small></span>
        <span class="sr-only">영상 재생</span>
      </button>
    </li>`;
  track.innerHTML = MEDIA.map((item) => card(item, false)).join('') + MEDIA.map((item) => card(item, true)).join('');

  // 모바일(≤767): CSS가 마퀴를 끄고 스와이프 줄(스냅 가운데)로 바꾼다. 시작 위치 = 2번 카드 가운데 →
  // 양옆에 앞뒤 카드가 살짝 보여 넘길 수 있다는 게 읽히고, dock.js 도킹 칸(원본 2번 카드)과도 맞는다.
  const swipeMq = matchMedia('(max-width: 767px)');
  const stageEl = root.querySelector('[data-reel-stage]');
  // 시작 카드: 12-23 adout=c/d는 전광판 사진과 같은 장소(NYC) 카드. 그 외 분기는 기존 2번 카드(분기 확정 뒤 전체로 넓힐 때 이 줄만 고친다)
  const PHONE_START = /^[cd]$/.test(new URLSearchParams(location.search).get("adout") || "") ? Math.max(1, MEDIA.findIndex((x) => x[2] === "nyc-times-square")) : 1;
  const centerSecond = () => {
    const slide = track.children[PHONE_START];
    if (!swipeMq.matches || !stageEl || !slide) return;
    const s = stageEl.getBoundingClientRect(), b = slide.getBoundingClientRect();
    stageEl.scrollLeft += (b.left + b.width / 2) - (s.left + stageEl.clientWidth / 2);
  };
  centerSecond();
  swipeMq.addEventListener('change', (e) => { if (e.matches) requestAnimationFrame(centerSecond); else if (stageEl) stageEl.scrollLeft = 0; });

  // 일시정지 사유 3가지: 호버·포커스(일시) · 영상 재생 중 · 사용자 토글(지속, WCAG 2.2.2). 토글로 멈추면 다른 사유가 풀려도 다시 돌지 않는다.

  const pause = () => root.classList.add('is-paused');
  const resume = () => { if (!root.querySelector('video')) root.classList.remove('is-paused'); };
  root.addEventListener('mouseenter', pause);
  root.addEventListener('mouseleave', resume);

  // 키보드 포커스: 마퀴를 멈추고, 포커스된 카드가 화면 밖이면 루프 위치(CSS 애니메이션 currentTime)를 옮겨 보이게 한다.
  // 트랙은 translateX(0 → -(반 폭 + gap/2))를 도는 루프라, 카드를 원하는 x에 놓는 진행률은 하나로 정해진다.
  const stage = root.querySelector('[data-reel-stage]') || track.parentElement;
  const reveal = (tile) => {
    const anim = track.getAnimations().find((a) => a.animationName === 'c-reel-loop');
    if (!anim) return; // reduced-motion: 애니메이션 없음 → 스테이지 가로 스크롤이 기본 포커스 스크롤로 처리
    // overflow:hidden 컨테이너도 포커스 때 브라우저가 scrollLeft를 밀어 둔다 → 원위치(이동은 애니메이션이 맡는다)
    root.scrollLeft = 0;
    stage.scrollLeft = 0;
    const view = root.getBoundingClientRect();
    const box = tile.getBoundingClientRect();
    if (box.left >= view.left && box.right <= view.right) return;
    const slide = tile.closest('.c-reel__slide');
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const loop = track.scrollWidth / 2 + gap / 2;
    const target = (view.width - box.width) / 2; // 카드를 가운데로
    // 앞쪽 원본 카드는 음수 거리를 루프 끝으로 감으면 화면 밖으로 사라진다.
    const dist = Math.max(0, Math.min(slide.offsetLeft - target, loop - 1));
    anim.currentTime = (dist / loop) * anim.effect.getComputedTiming().duration;
  };
  root.addEventListener('focusin', (event) => {
    pause();
    const tile = event.target.closest?.('.c-reel__tile');
    // 다음 프레임에 판정: 같은 focusin에서 dock.js가 덱 연출을 정리(슬라이드 translate 해제)하고,
    // 브라우저가 overflow 컨테이너의 scrollLeft를 민 뒤여야 실제 위치를 읽는다.
    if (tile) requestAnimationFrame(() => { if (document.activeElement === tile) reveal(tile); });
  });
  root.addEventListener('focusout', () => { if (!root.contains(document.activeElement)) resume(); });
  // 재생: 썸네일 버튼을 플레이어(div.c-reel__tile.c-reel__player = video + 닫기 버튼)로 통째로 바꾼다.
  // 버튼 안에 video를 넣으면 대화형 요소 중첩이라 컨트롤 조작·낭독 이름이 깨진다. 같은 .c-reel__tile 클래스라 크기·모서리는 그대로.
  // 닫기(버튼·Esc) = 원래 버튼으로 되돌리고, 플레이어 안에 포커스가 있었으면 그 버튼으로 돌려준다.
  const openPlayer = (tile) => {
    const title = `${tile.dataset.title} 영상`;
    const player = document.createElement('div');
    player.className = 'c-reel__tile c-reel__player is-playing';
    player.setAttribute('role', 'group');
    player.setAttribute('aria-label', title);
    const video = document.createElement('video');
    video.src = tile.dataset.video;
    video.poster = tile.querySelector('img')?.src || '';
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.setAttribute('aria-label', title);
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'c-reel__close';
    close.setAttribute('aria-label', '영상 닫기');
    close.innerHTML = '<span aria-hidden="true">×</span>';
    player.append(video, close);
    player._tile = tile;
    tile.replaceWith(player);
    video.play().catch(() => {});
    return { player, video, close };
  };
  const closePlayer = (player, refocus) => {
    const video = player.querySelector('video');
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); }   // 내려받기까지 멈춘다
    const hadFocus = player.contains(document.activeElement);
    player.replaceWith(player._tile);
    if (refocus && hadFocus) player._tile.focus({ preventScroll: true });
  };
  track.addEventListener('click', (event) => {
    const closeBtn = event.target.closest('.c-reel__close');
    if (closeBtn) {
      closePlayer(closeBtn.closest('.c-reel__player'), true);
      if (!root.contains(document.activeElement) && !root.matches(':hover')) resume();
      return;
    }
    const tile = event.target.closest('button.c-reel__tile');   // 플레이어(div) 안 video 클릭은 여기서 걸러진다
    if (!tile || tile.closest('[inert]')) return;
    const hadFocus = document.activeElement === tile;
    root.querySelectorAll('.c-reel__player').forEach((p) => closePlayer(p, false));   // 한 번에 하나만 재생
    pause();
    const { video, close } = openPlayer(tile);
    // 키보드로 연 경우: 사라진 버튼 대신 플레이어로 포커스를 옮긴다(컨트롤 있는 video가 포커스를 못 받는 브라우저는 닫기 버튼)
    if (hadFocus) {
      video.focus({ preventScroll: true });
      if (document.activeElement !== video) close.focus({ preventScroll: true });
    }
  });
  track.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    const player = event.target.closest?.('.c-reel__player');
    if (!player) return;
    event.preventDefault();
    closePlayer(player, true);
  });
}

// ---------- 카드 틸트 + 탄성 복귀 (마이크로 모션) ----------
// 마우스(hover:hover · pointer:fine)가 올라간 카드 하나만 X/Y 위치를 따라 기울고(rotateY ±6° · rotateX ±3°, 약 .5s 감속),
// 떠나면 언더댐프 스프링으로 철렁이며 ~1.3s에 0으로 돌아온다(GSAP elastic.out(1,.75) 느낌, GSAP 의존 없이 rAF 스프링).
// - 걸리는 곳은 카드 버튼(.c-reel__tile) 자신의 `transform`(perspective() 함수 포함 → 부모에 둘 필요 없음). 마퀴/덱 이동은 li(translate·scale)·트랙에 있어 충돌하지 않고,
//   dock.js의 위치 측정(offsetLeft/offsetWidth)은 transform 무관이라 어긋나지 않는다. 도킹 연출 중(.is-deck/.is-fanning/.is-intro)엔 끈다.
// - 터치(포인터 coarse)는 탭 때 scale 1→1.04→1 바운스 1회(WAAPI). 이동이 있으면(스와이프) 건너뛰고 스크롤은 건드리지 않는다(passive 리스너만).
// - 끄는 조건: prefers-reduced-motion, html[data-micro="off"]. will-change는 움직이는 동안만.
function mountTilt(root, track) {
  const hoverMq = matchMedia('(hover: hover) and (pointer: fine)');
  const reduceMq = matchMedia('(prefers-reduced-motion: reduce)');
  const section = root.closest('.c-reel') || root;
  const off = () => reduceMq.matches || document.documentElement.dataset.micro === 'off';
  const busy = () => section.classList.contains('is-deck') || section.classList.contains('is-fanning') || root.classList.contains('is-intro');
  const MAX_Y = 6, MAX_X = 3, PERSP = 900;
  const DEP_X = 6, DEP_Y = 4, OVER = .05;   // 안쪽 미디어 역이동 최대(px) · 가장자리 여유 확대(정지 때 1.0 = 크롭 변화 0, 기울수록 최대 5%)
  const states = new Map();   // tile -> { rx, ry, vx, vy, tx, ty, follow }
  let active = null, ptr = null, raf = 0, prev = 0;

  const rest = (s) => Math.abs(s.rx) < .01 && Math.abs(s.ry) < .01 && Math.abs(s.vx) < .02 && Math.abs(s.vy) < .02;
  function step(ts) {
    raf = 0;
    const dt = Math.min(.034, prev ? (ts - prev) / 1000 : .016); prev = ts;
    if (active && ptr) {   // 포인터 -> 목표 각도(카드 박스 기준 -1..1). 박스는 활성 카드 하나만 읽는다
      const r = active.getBoundingClientRect(), s = states.get(active);
      const nx = Math.max(-1, Math.min(1, (ptr.x - r.left) / r.width * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (ptr.y - r.top) / r.height * 2 - 1));
      s.ty = nx * MAX_Y; s.tx = -ny * MAX_X;
    }
    for (const [tile, s] of states) {
      // 따라갈 땐 임계 감쇠(약 .5s), 놓으면 언더댐프(철렁). 반고정 스텝 2회로 안정
      const follow = tile === active, k = follow ? 110 : 85, c = follow ? 2 * Math.sqrt(110) * 1.05 : 2 * Math.sqrt(85) * .27;
      const tx = follow ? s.tx : 0, ty = follow ? s.ty : 0;
      for (let i = 0; i < 2; i++) {
        const h = dt / 2;
        s.vx += (-k * (s.rx - tx) - c * s.vx) * h; s.rx += s.vx * h;
        s.vy += (-k * (s.ry - ty) - c * s.vy) * h; s.ry += s.vy * h;
      }
      if (!follow && rest(s)) { tile.style.transform = ''; tile.style.willChange = ''; if (s.media) { s.media.style.translate = ''; s.media.style.scale = ''; s.media.style.willChange = ''; } states.delete(tile); continue; }
      tile.style.transform = `perspective(${PERSP}px) rotateX(${s.rx.toFixed(2)}deg) rotateY(${s.ry.toFixed(2)}deg)`;
      if (s.media) {   // 기울기와 반대로 안쪽 미디어를 밀어 깊이를 만든다(캡션은 그대로). 스프링 값을 그대로 쓰므로 탄성 복귀 때도 같이 철렁인다
        const ax = s.ry / MAX_Y, ay = s.rx / MAX_X;
        s.media.style.translate = `${(-ax * DEP_X).toFixed(2)}px ${(ay * DEP_Y).toFixed(2)}px`;
        s.media.style.scale = (1 + OVER * Math.min(1.2, Math.max(Math.abs(ax), Math.abs(ay)))).toFixed(4);
      }
    }
    if (states.size) raf = requestAnimationFrame(step); else prev = 0;
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(step); };
  function release() { active = null; ptr = null; kick(); }
  function engage(tile) {
    if (active === tile) return;
    if (active) release();
    active = tile;
    if (!states.has(tile)) { const media = tile.querySelector('img, video');
      states.set(tile, { rx: 0, ry: 0, vx: 0, vy: 0, tx: 0, ty: 0, media }); tile.style.willChange = 'transform'; if (media) media.style.willChange = 'translate, scale'; }
    kick();
  }
  const pickTile = (e) => { const t = e.target.closest?.('button.c-reel__tile'); return t && !t.closest('[inert]') ? t : null; };

  track.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !hoverMq.matches || off() || busy()) { if (active) release(); return; }
    const tile = pickTile(e);
    if (!tile) { if (active) release(); return; }
    ptr = { x: e.clientX, y: e.clientY };
    engage(tile);
  }, { passive: true });
  track.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && active) release(); }, { passive: true });
  // 재생 시작 등으로 카드가 교체되면 상태 정리
  track.addEventListener('click', () => { if (active) release(); }, { passive: true });

  // 터치: 탭 바운스 1회(이동 8px 이상이면 스와이프로 보고 건너뜀 · pointercancel = 브라우저가 스크롤을 가져감)
  let down = null;
  track.addEventListener('pointerdown', (e) => {
    down = e.pointerType === 'touch' || e.pointerType === 'pen' ? { x: e.clientX, y: e.clientY, tile: pickTile(e), t: performance.now() } : null;
  }, { passive: true });
  track.addEventListener('pointerup', (e) => {
    const d = down; down = null;
    if (!d || !d.tile || off() || busy()) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8 || performance.now() - d.t > 600) return;
    d.tile.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.04)', offset: .4 }, { transform: 'scale(1)' }], { duration: 360, easing: 'cubic-bezier(.34,1.56,.64,1)' });
  }, { passive: true });
  track.addEventListener('pointercancel', () => { down = null; }, { passive: true });
}
