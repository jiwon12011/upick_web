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
  // 버튼 이름 = 내용(영문 캡션은 lang="en"으로 영어 발음 + sr-only "영상 재생"). small 앞 공백은 낭독 때 두 줄이 붙지 않게(화면에선 블록 앞이라 안 보인다)
  const card = ([artist, place, file], duplicate) => `
    <li class="c-reel__slide"${duplicate ? ' aria-hidden="true" inert' : ''}>
      <button class="c-reel__tile" type="button" data-video="assets/reel/${file}.mp4" data-title="${artist} · ${place}"${duplicate ? ' tabindex="-1"' : ''}>
        <img src="assets/reel/${file}.webp" width="400" height="225" loading="lazy" decoding="async" alt="">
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
  const centerSecond = () => {
    const slide = track.children[1];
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
