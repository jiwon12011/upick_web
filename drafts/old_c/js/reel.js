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
  root.addEventListener('focusin', pause);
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
