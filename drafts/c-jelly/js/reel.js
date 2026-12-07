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
  const card = ([artist, place, file], duplicate) => `
    <li class="c-reel__slide"${duplicate ? ' aria-hidden="true" inert' : ''}>
      <button class="c-reel__tile" type="button" data-video="assets/reel/${file}.mp4" aria-label="${artist} · ${place} 영상 재생"${duplicate ? ' tabindex="-1"' : ''}>
        <img src="assets/reel/${file}.webp" width="400" height="225" loading="lazy" decoding="async" alt="">
        <span class="c-reel__tile-play" aria-hidden="true">▶</span>
        <span class="c-reel__tile-caption">${artist}<small>${place}</small></span>
      </button>
    </li>`;
  track.innerHTML = MEDIA.map((item) => card(item, false)).join('') + MEDIA.map((item) => card(item, true)).join('');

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
  track.addEventListener('click', (event) => {
    const tile = event.target.closest('.c-reel__tile');
    if (!tile || tile.closest('[inert]') || event.target.closest('video')) return;
    const old = root.querySelector('video');
    const previous = old?.closest('.c-reel__tile');
    if (old) {
      old.replaceWith(previous._poster);
      previous.classList.remove('is-playing');
    }
    if (previous === tile) { resume(); return; }
    pause();
    const img = tile.querySelector('img');
    const video = document.createElement('video');
    video.src = tile.dataset.video;
    video.poster = img.src;
    video.controls = true;
    video.playsInline = true;
    video.preload = 'metadata';
    video.setAttribute('aria-label', tile.getAttribute('aria-label'));
    tile._poster = img;
    img.replaceWith(video);
    tile.classList.add('is-playing');
    video.play().catch(() => {});
  });
}
