// 시안 C 하단 섹션 — 영상 캐러셀 · 벤토 blob · X 알림 · 다운로드(U 드로잉 + 스토어 숨김 신호)
// 주입식: mountSections({ scroll })로 즉시 마운트하고, GSAP는 도착하면 setGsap(gsap)으로 넣는다.
// GSAP가 없으면 blob 모프·U 드로잉 없이, onSection이 없으면 알림이 전부 보인 정지 화면으로 동작한다.
// 자체 scroll 리스너는 쓰지 않는다(진행원은 scroll.js 하나).
import { mountPhones } from './phone.js';

const YT_CHANNEL = 'https://www.youtube.com/channel/UCHYS3hBmHNv_-Dj4f_m-nDA';
const reducedQuery = matchMedia('(prefers-reduced-motion: reduce)');
const NO_MOTION = '(prefers-reduced-motion: no-preference)';

/* =================== 1. 영상 캐러셀 =================== */
// 슬라이드 데이터. 포스터는 임시 이미지.
// video(mp4 URL)를 넣으면 가운데 카드에 재생 버튼이 생기고 인라인 재생된다. youtube를 넣으면 버튼이 그 영상으로 간다.
// fit: 'contain' = 세로형 앱 화면. 16:9 카드에서 cover로 자르면 얼굴만 남으므로 브랜드 그라데이션 위에 통째로 세운다
const POSTER_WIDE = { src: 'assets/img/billboard.webp', srcset: 'assets/img/billboard-900.webp 900w, assets/img/billboard.webp 1600w', w: 1600, h: 770 };
const POSTER_WIN = { src: 'assets/img/screen-win.webp', srcset: 'assets/img/screen-win-360.webp 360w, assets/img/screen-win.webp 600w', w: 600, h: 1300, fit: 'contain' };
const POSTER_VOTE = { src: 'assets/img/screen-vote.webp', srcset: 'assets/img/screen-vote-360.webp 360w, assets/img/screen-vote.webp 600w', w: 600, h: 1300, fit: 'contain' };

export const SLIDES = [
  { artist: 'ZEROBASEONE KIM JIWOONG', campaign: '2024 Best Position Awards', place: 'GCC Billboard', city: 'Philippines', date: '', poster: POSTER_WIDE },
  { artist: 'ENHYPEN NI-KI', campaign: 'Best Pick Special Badge', place: 'Nanjing East Road Century Plaza', city: 'Shanghai, China', date: '', poster: POSTER_WIN },
  { artist: 'CORTIS JAMES', campaign: 'Best Position Match Final', place: 'Times Square Yeongdeungpo', city: 'Seoul, Korea', date: '', poster: POSTER_WIDE },
  { artist: 'ENHYPEN NI-KI', campaign: 'October Monthly Best Pick', place: 'Times Square', city: 'New York, USA', date: '', poster: POSTER_VOTE },
  { artist: 'BTS JIMIN', campaign: 'Best Pick Special Badge', place: 'CITADIUM Beaubourg', city: 'Paris, France', date: '', badge: 'x5', poster: POSTER_WIDE },
  { artist: 'ENHYPEN NI-KI', campaign: 'Best Pick Special Badge', place: 'META LED', city: 'Jakarta, Indonesia', date: '', poster: POSTER_WIN },
  { artist: 'ENHYPEN NI-KI', campaign: 'Best Pick Special Badge', place: 'Yunika Vision', city: 'Tokyo, Japan', date: '', poster: POSTER_WIDE },
  // 영상 예: { ..., video: 'https://.../niki-tokyo.mp4', youtube: 'https://youtu.be/...' }
];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L7.5 3.64A1 1 0 0 0 6 4.5Z"/></svg>';

function mountReel(root) {
  if (!root) return;
  const track = root.querySelector('[data-reel-track]');
  const dotsBox = root.querySelector('[data-reel-dots]');
  const title = root.querySelector('[data-reel-title]');
  const meta = root.querySelector('[data-reel-meta]');
  const yt = root.querySelector('[data-reel-yt]');
  const prev = root.querySelector('[data-reel-prev]');
  const next = root.querySelector('[data-reel-next]');
  const n = SLIDES.length;
  if (!track || !n) return;

  track.innerHTML = SLIDES.map((s, i) => {
    const alt = `${s.artist} ${s.campaign} 광고, ${s.place} (${s.city}) — 임시 이미지`;
    const play = s.video ? `<button class="c-reel__play" type="button" data-reel-play aria-label="${esc(s.artist)} 영상 재생">${PLAY_SVG}</button>` : '';
    return `<li class="c-reel__slide" data-pos="9" role="group" aria-roledescription="slide" aria-label="${i + 1} / ${n}: ${esc(s.artist)}">
      <div class="c-reel__media${s.poster.fit === 'contain' ? ' is-contain' : ''}">
        <img src="${s.poster.src}" srcset="${s.poster.srcset}" sizes="${s.poster.fit === 'contain' ? '(max-width: 767px) 20vw, 180px' : '(max-width: 767px) 78vw, min(720px, 62vw)'}"
             width="${s.poster.w}" height="${s.poster.h}" loading="lazy" decoding="async" alt="${esc(alt)}">
        ${s.badge ? `<span class="c-reel__badge">${esc(s.badge)}</span>` : ''}
        ${play}
      </div>
    </li>`;
  }).join('');
  const slides = [...track.children];

  dotsBox.innerHTML = SLIDES.map((s, i) => `<button class="c-reel__dot" type="button" aria-controls="${track.id}" aria-label="${i + 1}번 슬라이드: ${esc(s.artist)}"></button>`).join('');
  const dots = [...dotsBox.children];
  if (n < 2) { prev.hidden = next.hidden = dotsBox.hidden = true; }

  let current = -1;
  function go(index) {
    const to = ((index % n) + n) % n;
    if (to === current) return;
    current = to;
    slides.forEach((slide, k) => {
      // 원형 거리: -n/2 ~ n/2. ±2 밖은 숨김 위치(9)
      let rel = k - to;
      if (rel > n / 2) rel -= n;
      if (rel < -n / 2) rel += n;
      slide.dataset.pos = Math.abs(rel) <= 2 ? rel : 9;
      const active = rel === 0;
      slide.setAttribute('aria-hidden', String(!active));
      slide.inert = !active;
      if (!active) slide.querySelector('video')?.pause();
    });
    dots.forEach((dot, k) => dot.setAttribute('aria-current', String(k === to)));
    const s = SLIDES[to];
    title.innerHTML = `${esc(s.artist)} <span>· ${esc(s.campaign)}</span>`;
    meta.textContent = [s.place, s.city, s.date].filter(Boolean).join(' · ');
    if (yt) yt.href = s.youtube || YT_CHANNEL;
  }

  prev.addEventListener('click', () => go(current - 1));
  next.addEventListener('click', () => go(current + 1));
  dots.forEach((dot, k) => dot.addEventListener('click', () => go(k)));
  // 좌우 화살표 키: 캐러셀 안에 포커스가 있을 때
  root.addEventListener('keydown', (e) => {
    if (e.target.closest('video')) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(current - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); go(current + 1); }
  });

  const stage = root.querySelector('[data-reel-stage]');
  // 옆 카드 클릭 → 그 슬라이드로 (inert라 이벤트를 받지 않으므로 스테이지에서 좌표로 판정)
  stage.addEventListener('click', (e) => {
    if (e.target.closest('button, a, video')) return;
    const center = slides[current].getBoundingClientRect();
    if (e.clientX < center.left) go(current - 1);
    else if (e.clientX > center.right) go(current + 1);
  });
  // 터치 스와이프(가로 48px 이상). 세로 스크롤은 touch-action: pan-y로 브라우저가 맡는다
  let startX = null, startY = 0;
  stage.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { startX = e.clientX; startY = e.clientY; } });
  stage.addEventListener('pointerup', (e) => {
    if (startX === null) return;
    const dx = e.clientX - startX, dy = e.clientY - startY;
    startX = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) go(current + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener('pointercancel', () => { startX = null; });

  // video가 있는 슬라이드: 재생 버튼 → 포스터를 video로 교체(사용자 동작이라 소리 있는 재생 허용)
  track.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-reel-play]');
    if (!btn) return;
    const s = SLIDES[slides.indexOf(btn.closest('.c-reel__slide'))];
    const media = btn.parentElement;
    const video = Object.assign(document.createElement('video'), { src: s.video, controls: true, playsInline: true, poster: s.poster.src });
    video.setAttribute('aria-label', `${s.artist} ${s.campaign} 영상`);
    media.querySelector('img').replaceWith(video);
    btn.remove();
    video.play().catch(() => {});
    video.focus();
  });

  go(0);
}

/* =================== 2. 벤토 blob =================== */
// 레퍼런스(유픽 벤토그리드.html)의 둥근 사각 ↔ 유기적 실루엣. 두 path는 명령 수(큐빅 12개)가 같아 GSAP attr 트윈으로 숫자만 보간된다.
function blobPaths(W, H, variant = 0) {
  const m = Math.min(W, H);
  const k = 0.5522847498;
  const r = Math.min(28, m * 0.18);
  const c = Math.min(42, m * 0.15);
  const e = 1.5;
  const shapes = [
    { top: .145, right: .047, bottom: .057, left: .076, tx: .50, ry: .53, bx: .52, ly: .48 },
    { top: .105, right: .064, bottom: .110, left: .048, tx: .43, ry: .43, bx: .58, ly: .57 },
    { top: .125, right: .083, bottom: .060, left: .051, tx: .57, ry: .56, bx: .44, ly: .42 },
    { top: .080, right: .056, bottom: .125, left: .075, tx: .46, ry: .46, bx: .56, ly: .53 },
  ];
  const q = shapes[variant % shapes.length];
  const make = (hover) => {
    const R = hover ? c : r;
    const I = hover ? e : 0;
    // 안쪽으로 파고드는 깊이를 px로도 제한 → 큰 카드에서도 pill·텍스트를 삼키지 않는다
    const topDepth = Math.min(15, q.top * m * 0.58);
    const sideDepth = Math.min(11, m * 0.047);
    const bottomDepth = Math.min(13, q.bottom * m * 0.55);
    const T = I + (hover ? topDepth : 0);
    const L = I + (hover ? Math.min(sideDepth, q.left * m * 0.65) : 0);
    const B = H - I - (hover ? bottomDepth : 0);
    const A = W - I - (hover ? Math.min(sideDepth, q.right * m * 0.65) : 0);
    const tx = W * (hover ? q.tx : .5);
    const ry = H * (hover ? q.ry : .5);
    const bx = W * (hover ? q.bx : .5);
    const ly = H * (hover ? q.ly : .5);
    const l = I, t = I, rr = W - I, bb = H - I;
    const x0 = l + R, x1 = rr - R, y0 = t + R, y1 = bb - R;
    const lerp = (a, b, f) => a + (b - a) * f;
    const nf = (v) => +v.toFixed(3);
    const seg = (...v) => 'C ' + v.map(nf).join(' ');
    return [
      `M ${nf(x0)} ${nf(t)}`,
      seg(lerp(x0, tx, .40), t, lerp(x0, tx, .62), T, tx, T),
      seg(lerp(tx, x1, .38), T, lerp(tx, x1, .62), t, x1, t),
      seg(x1 + R * k, t, rr, y0 - R * k, rr, y0),
      seg(rr, lerp(y0, ry, .38), A, lerp(y0, ry, .62), A, ry),
      seg(A, lerp(ry, y1, .38), rr, lerp(ry, y1, .62), rr, y1),
      seg(rr, y1 + R * k, x1 + R * k, bb, x1, bb),
      seg(lerp(x1, bx, .38), bb, lerp(x1, bx, .62), B, bx, B),
      seg(lerp(bx, x0, .38), B, lerp(bx, x0, .62), bb, x0, bb),
      seg(x0 - R * k, bb, l, y1 + R * k, l, y1),
      seg(l, lerp(y1, ly, .38), L, lerp(y1, ly, .62), L, ly),
      seg(L, lerp(ly, y0, .38), l, lerp(ly, y0, .62), l, y0),
      seg(l, y0 - R * k, x0 - R * k, t, x0, t),
      'Z',
    ].join(' ');
  };
  return { rest: make(false), hover: make(true) };
}

// 레퍼런스 motionArt 그대로(그라데이션 id만 cb- 접두로 충돌 방지). 각 <g class="piece">가 hover 때 독립 이동한다(CSS).
function motionArt(id) {
  const P = (style, content) => `<g class="piece" style="${style}">${content}</g>`;
  const rect = (x, y, w, h, r, fill, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`;
  const text = (x, y, t, size = 10, fill = '#26222d', weight = 800, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" ${extra}>${t}</text>`;
  const heart = (x, y, fill) => `<path d="M0 4 C-12 -5 -9 -14 0 -8 C9 -14 12 -5 0 4Z" transform="translate(${x} ${y})" fill="${fill}"/>`;
  const star = (x, y, fill) => `<path d="M0 -13 Q2 -2 13 0 Q2 2 0 13 Q-2 2 -13 0 Q-2 -2 0 -13Z" transform="translate(${x} ${y})" fill="${fill}"/>`;
  const poster = (x, y, w, h, c1, c2, label) => `<g transform="translate(${x} ${y})">${rect(0, 0, w, h, 5, '#fff', 'stroke="#fff" stroke-width="1"')}${rect(4, 4, w - 8, h - 15, 3, c1)}<path d="M4 ${h - 15} Q${w * .2} ${h * .25} ${w * .55} ${h * .47} T${w - 4} ${h * .24} V${h - 15}Z" fill="${c2}"/>${star(w * .68, h * .22, '#fff')}${text(w / 2, h - 5, label, 6, '#333', 800, 'text-anchor="middle"')}</g>`;
  const line = (x, y, w, c = '#dbd7e4') => rect(x, y, w, 3, 1.5, c);
  const note = (x, y, w, h, fill, heading, ink) => `<g transform="translate(${x} ${y})">${rect(0, 0, w, h, 8, fill)}<circle cx="13" cy="13" r="5" fill="${ink}" opacity=".65"/>${text(23, 15, heading, 7, ink)}${line(8, 24, w - 16, ink)}${line(8, 31, w - 28, ink)}</g>`;
  let art = '', view = '0 0 200 110';
  switch (id) {
    case 'hero':
      view = '0 0 220 300';
      art = `<defs><radialGradient id="cb-jam-p" cx="28%" cy="23%" r="85%"><stop stop-color="#ffe9f9"/><stop offset=".36" stop-color="#ffa9d8"/><stop offset="1" stop-color="#ee5299"/></radialGradient><radialGradient id="cb-jam-b" cx="28%" cy="23%" r="85%"><stop stop-color="#eaf9ff"/><stop offset=".38" stop-color="#9dc8ff"/><stop offset="1" stop-color="#5c82e7"/></radialGradient><linearGradient id="cb-phone-v" x2="1" y2="1"><stop stop-color="#fff7fa"/><stop offset="1" stop-color="#f3edff"/></linearGradient></defs>` +
        P('--x:10px;--y:5px;--r:-10deg;--hx:13px;--hy:-5px;--hr:-5deg', `<g transform="translate(55 48)">${rect(0, 0, 125, 232, 23, '#272331')}${rect(5, 5, 115, 222, 19, 'url(#cb-phone-v)')}${rect(43, 10, 39, 8, 4, '#272331')}${text(15, 38, 'UPICK', 13)}${rect(14, 48, 96, 61, 9, '#e3dcfa')}${text(22, 64, 'YOUR PICK', 8, '#54488a')}${text(22, 80, 'Monthly Pick', 11)}${rect(22, 90, 78, 5, 2.5, '#c9b9f6')}${rect(22, 90, 56, 5, 2.5, '#8e78da')}${rect(14, 117, 96, 40, 8, '#fff')}${rect(20, 123, 24, 28, 4, '#f5bbd2')}${line(50, 130, 46)}${line(50, 139, 33)}${rect(14, 165, 96, 40, 8, '#fff')}${rect(20, 171, 24, 28, 4, '#c6d8fc')}${line(50, 178, 44)}${line(50, 187, 32)}</g>`) +
        P('--x:3px;--y:8px;--hx:-10px;--hy:-8px;--hs:1.08', `<circle cx="38" cy="186" r="27" fill="url(#cb-jam-p)"/><path d="M38 199 C35 196 23 188 23 181 C23 173 33 170 38 177 C43 170 53 173 53 181 C53 188 41 196 38 199 Z" fill="#fff"/>`) +
        P('--x:-4px;--y:8px;--hx:8px;--hy:-13px;--hs:1.08', `<circle cx="176" cy="48" r="22" fill="url(#cb-jam-b)"/><path d="M176 58 C173 55 164 49 164 43 C164 37 172 35 176 40 C180 35 188 37 188 43 C188 49 179 55 176 58 Z" fill="#fff"/>`) +
        P('--y:4px;--hy:-7px;--hr:15deg;--hs:1.12', star(36, 81, '#fff7c5'));
      break;
    case 'x':
      art = P('--x:1px;--y:-3px;--r:-8deg;--hx:-9px;--hy:-13px;--hr:-12deg', note(27, 20, 122, 58, '#555561', 'UPICK  /  NEWS', '#dcdce4')) +
        P('--x:0px;--y:2px;--r:7deg;--hx:7px;--hy:8px;--hr:3deg', note(55, 40, 119, 58, '#fff', 'UPICK  /  VOTE', '#b6a9cc')) +
        P('--x:-3px;--hx:10px;--hy:-10px;--hr:8deg', `<g transform="translate(146 12)">${rect(0, 0, 42, 25, 12, '#f9a6c9')}${heart(12, 17, '#fff')}${text(24, 16, '+', 11, '#fff')}</g>`);
      break;
    case 'ig':
      art = P('--x:8px;--r:-9deg;--hx:-8px;--hy:0px;--hr:-16deg', poster(51, 12, 66, 88, '#ad9be8', '#7f6cce', 'FANDOM PICK')) +
        P('--x:-7px;--y:2px;--r:10deg;--hx:10px;--hy:-4px;--hr:13deg', poster(88, 11, 65, 89, '#f6b7d7', '#db78ac', 'YOUR STAR')) +
        P('--x:-4px;--y:5px;--hx:7px;--hy:-5px;--hr:12deg', star(161, 25, '#fff'));
      break;
    case 'yt':
      art = P('--x:0px;--y:4px;--r:-5deg;--hx:-5px;--hy:-4px;--hr:-8deg', `<g transform="translate(24 21)">${rect(0, 0, 143, 73, 9, '#342b3e')}${rect(5, 5, 133, 58, 5, '#645176')}<path d="M5 63 V45 L45 19 L75 45 L102 14 L138 39 V63Z" fill="#d7a9c7"/><path d="M5 63 V54 L47 34 L84 56 L138 31 V63Z" fill="#f3d1cf"/>${line(8, 67, 110, '#ff5c75')}${line(120, 67, 13, '#fff')}</g>`) +
        P('--x:0px;--y:0px;--hx:3px;--hy:-6px;--hs:1.16', `<circle cx="99" cy="52" r="19" fill="#ff465b"/><path d="M94 42 L109 52 L94 62Z" fill="white"/>`) +
        P('--x:-3px;--hx:7px;--hy:-8px;--hr:10deg', `<g transform="translate(145 12)">${rect(0, 0, 35, 17, 8, '#fff')}${text(17.5, 11.5, 'PLAY', 7, '#db4356', 800, 'text-anchor="middle"')}</g>`);
      break;
    case 'tt': {
      const phone = (x, y, bg, c) => `<g transform="translate(${x} ${y})">${rect(0, 0, 46, 83, 9, '#22242c')}${rect(3, 4, 40, 75, 6, bg)}<path d="M3 65 Q18 28 43 45 V79 H3Z" fill="${c}"/>${rect(15, 6, 16, 3, 1.5, '#22242c')}${heart(35, 46, 'white')}${line(8, 70, 19, 'white')}${line(8, 74, 12, 'white')}</g>`;
      art = P('--x:7px;--y:4px;--r:-12deg;--hx:-9px;--hy:2px;--hr:-17deg', phone(55, 14, '#a1dcd6', '#4eaaa9')) + P('--x:-5px;--r:9deg;--hx:10px;--hy:-5px;--hr:14deg', phone(94, 12, '#ecc0da', '#ce729f')) + P('--y:5px;--hx:7px;--hy:-8px;--hr:12deg', `<g transform="translate(146 26)"><circle r="14" fill="#fff"/>${text(0, 6, '♫', 18, '#21232a', 800, 'text-anchor="middle"')}</g>`);
      break;
    }
    case 'blog': {
      const paper = (x, y, fill) => `<g transform="translate(${x} ${y})">${rect(0, 0, 75, 86, 5, fill)}${text(8, 15, 'UPICK', 10, '#397553')}${line(8, 20, 58, '#a9bdb0')}${rect(8, 27, 59, 28, 3, '#a9d8b7')}<path d="M8 55 L30 36 L47 49 L67 31 V55Z" fill="#6aab88"/>${line(8, 62, 58, '#bcc8c0')}${line(8, 69, 48, '#bcc8c0')}${line(8, 76, 53, '#bcc8c0')}</g>`;
      art = P('--r:8deg;--hx:12px;--hy:5px;--hr:13deg', paper(78, 12, '#cce6cf')) + P('--r:-8deg;--hx:-6px;--hy:-5px;--hr:-13deg', paper(49, 9, '#fffdf5')) + P('--y:6px;--hx:7px;--hy:-4px;--hr:10deg', `<g transform="translate(137 63)">${rect(0, 0, 36, 29, 7, '#24a964')}${text(18, 19, 'N', 17, 'white', 900, 'text-anchor="middle"')}</g>`);
      break;
    }
    case 'wb':
      art = P('--x:5px;--y:5px;--r:-5deg;--hx:-5px;--hy:-5px;--hr:-8deg', `<g transform="translate(31 17)">${rect(0, 0, 99, 43, 18, '#fffdf5')}<path d="M16 36 V52 L34 40" fill="#fffdf5"/>${text(49, 26, '加油!', 19, '#c96b36', 800, 'text-anchor="middle"')}</g>`) + P('--x:-4px;--y:1px;--r:5deg;--hx:7px;--hy:7px;--hr:9deg', `<g transform="translate(85 53)">${rect(0, 0, 83, 38, 17, '#f27e68')}<path d="M66 32 V47 L51 36" fill="#f27e68"/>${heart(41, 23, '#fff')}</g>`) + P('--x:-4px;--y:4px;--hx:6px;--hy:-7px;--hr:18deg', star(153, 23, '#f3b94d'));
      break;
    case 'xhs':
      art = P('--x:6px;--r:-8deg;--hx:-8px;--hy:-4px;--hr:-15deg', poster(40, 13, 73, 85, '#edafbc', '#d37a91', 'FAN LOG')) + P('--x:-6px;--r:8deg;--hx:9px;--hy:4px;--hr:13deg', `<g transform="translate(100 34)">${rect(0, 0, 59, 59, 3, '#fff7d6')}${text(8, 16, 'MY PICK', 8, '#ad645e')}${line(8, 25, 42, '#dec3a7')}${line(8, 33, 35, '#dec3a7')}${line(8, 41, 39, '#dec3a7')}${heart(47, 52, '#e98698')}</g>`) + P('--x:0px;--r:-8deg;--hx:-8px;--hy:-5px;--hr:-15deg', rect(57, 9, 35, 11, 1, '#f191a6', 'opacity=".85"'));
      break;
    default:
      return '';
  }
  return `<svg viewBox="${view}" xmlns="http://www.w3.org/2000/svg" focusable="false">${art}</svg>`;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
function mountBento(root) {
  if (!root) return { setGsap() {} };
  let gsap = null;
  let morph = false; // GSAP 있고 reduced가 아닐 때만 true (gsap.matchMedia가 관리)

  const items = [...root.querySelectorAll('[data-bento]')].map((card) => {
    const id = card.dataset.bento;
    const art = card.querySelector('[data-art]');
    if (art) art.innerHTML = motionArt(id);

    // blob 배경: 그라데이션 정지색은 CSS 변수(--b1/--bm/--b2)를 그대로 읽는다 → 색의 출처는 sections.css 하나
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'c-bento__blob');
    svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = `<defs><linearGradient id="cb-g-${id}" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" style="stop-color:var(--b1)"/><stop offset=".48" style="stop-color:var(--bm)"/><stop offset="1" style="stop-color:var(--b2)"/>
      </linearGradient></defs><path fill="url(#cb-g-${id})"/>`;
    card.prepend(svg);
    card.classList.add('has-blob');
    return { card, svg, path: svg.querySelector('path'), variant: +card.dataset.variant || 0, w: 0, h: 0, paths: null, hover: false };
  });

  function apply(item, animate) {
    if (!item.paths) return;
    const d = item.hover ? item.paths.hover : item.paths.rest;
    if (animate && morph && gsap) {
      gsap.to(item.path, { attr: { d }, duration: item.hover ? .38 : .3, ease: 'power3.out', overwrite: true });
    } else {
      gsap?.killTweensOf(item.path);
      item.path.setAttribute('d', d);
    }
  }

  // 카드 픽셀 크기가 바뀔 때만 path를 다시 만든다(viewBox = 실제 px → 모서리 반경이 늘어나지 않음)
  const ro = new ResizeObserver((entries) => {
    entries.forEach((entry) => {
      const item = items.find((it) => it.card === entry.target);
      const w = Math.round(entry.contentRect.width), h = Math.round(entry.contentRect.height);
      if (!item || !w || !h || (w === item.w && h === item.h)) return;
      item.w = w; item.h = h;
      item.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      item.paths = blobPaths(w, h, item.variant);
      apply(item, false);
    });
  });

  items.forEach((item) => {
    ro.observe(item.card);
    const set = (on) => { if (on !== item.hover) { item.hover = on; apply(item, true); } };
    item.card.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') set(true); });
    item.card.addEventListener('pointerleave', () => set(item.card.contains(document.activeElement)));
    item.card.addEventListener('focusin', () => set(true));
    item.card.addEventListener('focusout', (e) => { if (!item.card.contains(e.relatedTarget)) set(item.card.matches(':hover')); });
  });

  return {
    setGsap(g) {
      gsap = g;
      gsap.matchMedia().add(NO_MOTION, () => {
        morph = true;
        return () => { morph = false; items.forEach((it) => apply(it, false)); };
      });
    },
  };
}

/* =================== 3. X 알림 =================== */
const ALERT_STEPS = [.12, .38, .64];
const ALERT_GAP = 450; // 빠르게 스크롤해도 한 장씩 차례로(ms)

function mountAlert(root, scroll) {
  if (!root) return;
  const cards = [...root.querySelectorAll('[data-alert-card]')];
  // 3D 폰 슬래브 주입은 phone.js를 그대로 쓴다. [data-phone]이 아닌 별도 속성이라 scroll.js 폰 자세 엔진과 섞이지 않는다
  const [phone] = mountPhones(root.querySelectorAll('[data-alert-phone]'));
  if (typeof scroll?.onSection !== 'function') return; // 훅 없음 → CSS 정지 화면(전부 보임)

  // 런웨이(높이)를 먼저 만들고 구독해야 측정이 맞다
  root.classList.add('is-live');
  let active = 0, target = 0, timer = 0, last = -Infinity;
  function step() {
    clearTimeout(timer); timer = 0;
    if (active > target) {
      while (active > target) cards[--active].classList.remove('is-shown');
      if (!active) last = -Infinity;
      return;
    }
    if (active === target) return;
    const wait = ALERT_GAP - (performance.now() - last);
    if (wait > 0) { timer = setTimeout(step, wait); return; }
    cards[active++].classList.add('is-shown');
    last = performance.now();
    if (active < target) timer = setTimeout(step, ALERT_GAP);
  }

  scroll.onSection(root, (p, info) => {
    if (info.reduced) {
      clearTimeout(timer); timer = 0;
      cards.forEach((c) => c.classList.add('is-shown'));
      active = target = cards.length;
      phone?.setPose({ ry: -16, rz: 5 });
      return;
    }
    const next = ALERT_STEPS.filter((t) => p >= t).length;
    if (next !== target || active > next) { target = next; step(); }
    // 폰이 살짝 돌아서며 정면에 가까워진다(측면 두께가 보이는 범위 안)
    if (info.visible) phone?.setPose({ ry: +(-22 + p * 10).toFixed(2), rz: +(6 - p * 2).toFixed(2), gx: +(20 + p * 30).toFixed(1) });
  }, { mode: 'pin' });
}

/* =================== 4. 다운로드: 스토어 숨김 신호 + U 드로잉 =================== */
// 다운로드 섹션(또는 그 아래 푸터)이 보이는 동안 html.is-download-visible → style.css가 고정 .c-store를 숨긴다
function mountStoreSignal(targets) {
  const shown = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? shown.add(e.target) : shown.delete(e.target)));
    document.documentElement.classList.toggle('is-download-visible', shown.size > 0);
  }, { threshold: 0.15 });
  targets.filter(Boolean).forEach((t) => io.observe(t));
}

function mountGet(root, scroll) {
  if (!root) return { setGsap() {} };
  const u = root.querySelector('[data-get-u]');
  const dot = root.querySelector('[data-get-dot]');
  let p = 0;
  // 진입 판단은 scroll.js 진행률로(자체 리스너 없음). 없으면 드로잉 없음
  const listeners = new Set();
  scroll?.onSection?.(root, (v) => { p = v; listeners.forEach((fn) => fn(v)); });

  return {
    setGsap(gsap) {
      if (!u || !scroll?.onSection) return;
      const stroke = u.querySelector('[data-get-stroke]');
      const uDot = u.querySelector('[data-get-udot]');
      gsap.matchMedia().add(NO_MOTION, () => {
        if (p >= .5) return; // 이미 지나간 섹션이면 정적 유지
        const len = stroke.getTotalLength();
        // 한 획: 외곽선을 그린 뒤 면을 채우고, u점과 마침표(노란 원)를 톡
        const tl = gsap.timeline({ paused: true })
          .fromTo(stroke, { strokeDasharray: len, strokeDashoffset: len, fillOpacity: 0, strokeOpacity: 1 },
            { strokeDashoffset: 0, duration: .9, ease: 'power2.inOut' })
          .to(stroke, { fillOpacity: 1, strokeOpacity: 0, duration: .3, ease: 'power1.out' }, '-=.12')
          .fromTo(uDot, { scale: 0, transformOrigin: '50% 50%' }, { scale: 1, duration: .45, ease: 'back.out(3)' }, '-=.2')
          .fromTo(dot, { scale: 0 }, { scale: 1, duration: .4, ease: 'back.out(4)' }, '-=.25');
        tl.progress(0).pause();
        const onP = (v) => { if (v >= .25) { tl.play(); listeners.delete(onP); } };
        listeners.add(onP);
        onP(p);
        return () => { listeners.delete(onP); tl.progress(1).kill(); gsap.set([stroke, uDot, dot], { clearProps: 'all' }); };
      });
    },
  };
}

/* =================== 마운트 =================== */
export function mountSections({ scroll } = {}) {
  mountReel(document.querySelector('[data-reel]'));
  const bento = mountBento(document.querySelector('[data-bento-grid]'));
  mountAlert(document.querySelector('[data-alert]'), scroll);
  const get = mountGet(document.querySelector('[data-get]'), scroll);
  mountStoreSignal([document.querySelector('[data-get]'), document.querySelector('.c-foot')]);
  return {
    setGsap(gsap) {
      if (!gsap) return;
      bento.setGsap(gsap);
      get.setGsap(gsap);
    },
  };
}
