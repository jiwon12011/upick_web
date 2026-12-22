// 다운로드 섹션 우측 — 12-23 2차 비교 후보(사용자 고민 중 → 기본값은 그대로 A, 쿼리로만 켠다). 스타일 css/get-art-x.css.
//   ?getart=c    젤리 U 오브제 + 앱 핵심 3가지 유리 칩
//   ?getart=d    QR 유리 티켓(데스크톱: 폰 카메라로 바로 설치 / 모바일: QR 대신 '이 폰에서 바로 설치' 카드)
//   ?getart=e    앱 화면을 추상화한 UI 조각(투표 게이지·하트·순위 칩) + 타이포
//   ?getart=feed UPICK 알림 피드(liora 히어로 방식): 글래스 알림이 아래서 흐림→선명하게 올라와 3장까지 쌓이고, 맨 위는 흐려지며 빠짐 → 요약 카드
// 아티스트 얼굴 없음(초상권). 떠다니는 장식·점선·궤도선 없음. c/d/e는 들어올 때 한 번만 움직인다.
// 모션은 GSAP(여러 단계 = GSAP 우선, CLAUDE.md 기술 스택 규칙). reduced-motion(gsap.matchMedia)·GSAP 실패면 처음부터 최종 모습.
// feed만 순환: 화면 밖·탭 숨김이면 멈춘다. reduced-motion이면 정적 3장.
import { loadGsap } from './gsap-load.js';

const ICON = '../../images/upick-app-icon.webp';
const JELLY = 'assets/img/jelly-u-still.webp';   // 히어로 젤리 U(three.js) 정지 렌더, 투명 배경
const svg = {
  heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z"/></svg>',
  crown: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5l4.2 3.3L12 5.5l3.8 6.3L20 8.5l-1.6 9H5.6z"/></svg>',
  screen: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 5.5h17v11h-17zM9 19.5h6"/></svg>',
  up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l6 7h-4v7h-4v-7H6z"/></svg>',
};

// 후보별 마크업(장식 층: 부모 figure가 aria-hidden)
const VIEWS = {
  c: () => `
    <div class="gx-c">
      <span class="gx-c__floor"></span>
      <img class="gx-c__u" src="${JELLY}" width="523" height="640" alt="" decoding="async">
      <span class="gx-chip gx-c__chip gx-c__chip--1"><span class="gx-chip__ico is-pink">${svg.heart}</span><span><b>매일 무료 투표</b><small>하트로 최애에게 한 표</small></span></span>
      <span class="gx-chip gx-c__chip gx-c__chip--2"><span class="gx-chip__ico is-violet">${svg.crown}</span><span><b>실시간 1위</b><small>순위가 바로 바뀌어요</small></span></span>
      <span class="gx-chip gx-c__chip gx-c__chip--3"><span class="gx-chip__ico is-apricot">${svg.screen}</span><span><b>전광판 광고</b><small>1위에게 세계 무대를</small></span></span>
    </div>`,
  d: () => `
    <div class="gx-d">
      <img class="gx-d__u" src="${JELLY}" width="523" height="640" alt="" decoding="async">
      <div class="gx-d__ticket">
        <div class="gx-d__head"><img src="${ICON}" width="240" height="240" alt=""><span><b>UPICK</b><small>글로벌 팬덤 투표 앱</small></span></div>
        <div class="gx-d__qr"><img src="assets/img/get-qr-play.svg" width="37" height="37" alt=""></div>
        <p class="gx-d__hint gx-d__hint--desk">폰 카메라로 스캔하면<br><b>바로 설치</b>돼요</p>
        <p class="gx-d__hint gx-d__hint--mob">이 폰에서<br><b>바로 설치</b>하세요</p>
        <div class="gx-d__stub"><span>Google Play</span><span class="gx-i"></span><span>App Store</span></div>
      </div>
    </div>`,
  e: () => `
    <div class="gx-e">
      <p class="gx-e__type"><span>Pick.</span><span>Vote.</span><span>Win.</span></p>
      <div class="gx-e__card gx-e__gauge">
        <span class="gx-e__row"><span class="gx-e__av is-a"></span><span class="gx-e__name"><b>나의 최애</b><small>투표 게이지</small></span><em>78%</em></span>
        <span class="gx-e__bar"><span class="gx-i"></span></span>
      </div>
      <span class="gx-e__card gx-e__heart"><span class="gx-i">${svg.heart}</span><b>+1</b></span>
      <span class="gx-e__card gx-e__rank"><b>#1</b><span class="gx-e__up"><span class="gx-i">${svg.up}</span>2계단 상승</span></span>
      <div class="gx-e__card gx-e__list">
        <span class="gx-e__li"><em>1</em><span class="gx-e__av is-a"></span><span class="gx-e__line"></span></span>
        <span class="gx-e__li"><em>2</em><span class="gx-e__av is-b"></span><span class="gx-e__line is-short"></span></span>
        <span class="gx-e__li"><em>3</em><span class="gx-e__av is-c"></span><span class="gx-e__line is-shorter"></span></span>
      </div>
    </div>`,
  feed: () => `<div class="gx-f"><div class="gx-f__stack"></div></div>`,
};

// 알림 피드 내용(예시 문구·숫자 — 실제 앱 알림 문구 확인 필요)
const FEED = [
  { tag: '투표 완료', msg: '내 한 표가 반영됐어요', tone: 'pink', ico: svg.heart },
  { tag: '순위 상승', msg: '2위 → 1위로 올라섰어요!', tone: 'violet', ico: svg.crown },
  { tag: '광고 확정', msg: '생일 광고 · 뉴욕 타임스퀘어', tone: 'apricot', ico: svg.screen },
  { tag: '함께 투표 중', msg: '팬 12,480명이 함께 응원 중', tone: 'pink', ico: svg.heart },
];
const card = (n, time) => `
  <div class="gx-f__card"><img class="gx-f__app" src="${ICON}" width="240" height="240" alt="">
    <span class="gx-f__txt"><span class="gx-f__top"><b>UPICK</b><small>${time}</small></span><span class="gx-f__msg"><em class="is-${n.tone}">${n.tag}</em> ${n.msg}</span></span></div>`;
const SUMMARY = `
  <div class="gx-f__card gx-f__sum"><img class="gx-f__app" src="${ICON}" width="240" height="240" alt="">
    <span class="gx-f__txt"><span class="gx-f__top"><b>이번 달 나의 한 표</b><small>요약</small></span>
    <span class="gx-f__sumrow"><span><strong>1위</strong><small>최애 순위</small></span><span><strong>32표</strong><small>내 투표</small></span><span><strong>NY</strong><small>광고 무대</small></span></span></span></div>`;

export function mountGetArtX(sec, variant) {
  const art = sec.querySelector('.get-art');
  if (!art || !VIEWS[variant]) return;
  const host = document.createElement('div');
  host.className = 'gx';
  host.innerHTML = VIEWS[variant]();
  art.append(host);

  loadGsap().then((gsap) => {
    if (!gsap) { if (variant === 'feed') staticFeed(host); return; }
    gsap.matchMedia().add({ reduce: '(prefers-reduced-motion: reduce)', ok: '(prefers-reduced-motion: no-preference)' }, (ctx) => {   // 객체 조건은 하나라도 맞아야 실행 → 두 상태 모두 적는다
      if (ctx.conditions.reduce) { if (variant === 'feed') staticFeed(host); return; }
      return variant === 'feed' ? runFeed(gsap, host) : enterOnce(gsap, host, variant);
    });
  });
}

// 화면에 들어오면 1회 콜백(이미 보이면 바로)
function onEnter(el, cb, margin = '0px 0px -15% 0px') {
  if (!('IntersectionObserver' in window)) { cb(); return () => {}; }
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); cb(); } }, { rootMargin: margin });
  io.observe(el);
  return () => io.disconnect();
}

// c·d·e: 들어올 때 한 번만
function enterOnce(gsap, host, v) {
  const q = (s) => host.querySelectorAll(s);
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'expo.out' } });
  if (v === 'c') {
    tl.from(q('.gx-c__floor'), { scale: .4, opacity: 0, duration: .9 }, 0)
      .from(q('.gx-c__u'), { y: '-18%', scale: .72, opacity: 0, duration: 1.1, ease: 'elastic.out(1, .55)' }, .05)
      .from(q('.gx-c__chip'), { opacity: 0, scale: .6, x: (i) => [60, -60, 50][i], y: (i) => [40, 30, -40][i], duration: .8, stagger: .1 }, .45);
  } else if (v === 'd') {
    tl.from(q('.gx-d__u'), { y: '30%', rotation: 8, opacity: 0, duration: 1.1 }, 0)
      .from(q('.gx-d__ticket'), { y: 70, rotation: 4, opacity: 0, duration: 1 }, .15)
      .from(q('.gx-d__qr'), { scale: .8, opacity: 0, duration: .7, ease: 'back.out(2)' }, .55)
      .from(q('.gx-d__head, .gx-d__hint, .gx-d__stub'), { y: 14, opacity: 0, duration: .6, stagger: .08 }, .6);
  } else if (v === 'e') {
    const bar = host.querySelector('.gx-e__bar .gx-i');
    tl.from(q('.gx-e__type span'), { yPercent: 110, opacity: 0, duration: .9, stagger: .09 }, 0)
      .from(q('.gx-e__card'), { y: 50, opacity: 0, scale: .92, duration: .9, stagger: .09 }, .2)
      .from(bar, { scaleX: 0, duration: 1.2, ease: 'power3.inOut' }, .75)
      .from(q('.gx-e__heart'), { scale: .5, duration: .7, ease: 'elastic.out(1, .5)' }, 1.05)
      .from(q('.gx-e__rank b'), { yPercent: 60, opacity: 0, duration: .6 }, 1.25);
  }
  const off = onEnter(host, () => tl.play());
  return () => { off(); tl.progress(1).kill(); };
}

// feed: 정적(모션 축소·GSAP 실패) = 최근 3장이 쌓인 모습
function staticFeed(host) {
  const stack = host.querySelector('.gx-f__stack');
  stack.classList.add('is-static');
  stack.innerHTML = FEED.slice(0, 3).map((n, i) => card(n, ['3분 전', '1분 전', '방금'][i])).join('');
}

// feed 순환: 알림 4개가 차례로(3장까지 보이고 맨 위는 흐려지며 빠짐) → 요약 카드 → 잠깐 머문 뒤 처음부터.
// 모든 트윈은 한 바퀴 타임라인(tl) 안에 붙인다 → 화면 밖·탭 숨김이면 tl 하나만 멈추면 된다.
// blur는 작은 카드 3~4장에만, 진입·퇴장 순간에만(정지 중엔 filter 없음).
function runFeed(gsap, host) {
  const stack = host.querySelector('.gx-f__stack');
  const GAP = 14, MAX = 3, STEP = 1.6, EASE = 'power3.out';   // 레퍼런스 cubic-bezier(.2,.8,.2,1) ≈ power3.out (CustomEase 없이)
  const IN = { y: 0, opacity: 1, filter: 'blur(0px)', scale: 1, duration: .9, ease: EASE, clearProps: 'filter' };
  let live = [], tl = null, visible = false, killed = false;

  const make = (html) => { const t = document.createElement('div'); t.innerHTML = html.trim(); const el = t.firstChild; stack.append(el); return el; };
  // 아래(최신)부터 위로 쌓인 자리: i번째(0 = 맨 아래)의 y
  const yOf = (i) => live.slice(0, i).reduce((s, el) => s - el.offsetHeight - GAP, 0);
  const now = (t) => tl.add(t, tl.time());   // 지금 시각에 하위 타임라인 붙이기

  function push(el) {
    live.unshift(el);
    const t = gsap.timeline();
    t.fromTo(el, { y: 60, opacity: 0, filter: 'blur(10px)', scale: .96 }, IN, 0);
    live.slice(1).forEach((old, k) => {
      const i = k + 1;
      if (i >= MAX) t.to(old, { y: yOf(i) - 30, opacity: 0, filter: 'blur(8px)', scale: .94, duration: .8, ease: EASE, onComplete: () => old.remove() }, 0);
      else t.to(old, { y: yOf(i), scale: 1 - i * .03, opacity: 1 - i * .2, duration: .9, ease: EASE }, 0);
    });
    live = live.slice(0, MAX);
    now(t);
  }
  function summary() {
    const t = gsap.timeline();
    live.forEach((old, i) => t.to(old, { y: yOf(i) - 40, opacity: 0, filter: 'blur(8px)', duration: .7, ease: EASE, onComplete: () => old.remove() }, i * .05));
    live = [];
    const sum = make(SUMMARY);
    t.fromTo(sum, { y: 60, opacity: 0, filter: 'blur(10px)', scale: .94 }, { ...IN, duration: 1 }, .25)
      .to(sum, { y: -40, opacity: 0, filter: 'blur(8px)', duration: .7, ease: 'power2.in', onComplete: () => sum.remove() }, 4.4);   // 요약이 머문 뒤 처음부터
    now(t);
  }
  function build() {
    stack.replaceChildren(); live = [];
    tl = gsap.timeline({ onComplete: () => { if (!killed) build(); } });   // 카드 높이를 재야 하므로 DOM은 콜백 시점에 만든다
    FEED.forEach((n, i) => tl.call(() => push(make(card(n, '방금'))), null, .2 + i * STEP));
    tl.call(summary, null, .4 + FEED.length * STEP);
    tl.to({}, { duration: 5.4 });   // 요약 길이만큼 자리 확보(하위 타임라인이 늘려도 무방)
    sync();
  }
  const sync = () => tl?.paused(!visible || document.hidden);
  const io = 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!tl && visible) build(); else sync(); }, { rootMargin: '0px 0px -10% 0px' }) : null;
  if (io) io.observe(host); else { visible = true; build(); }
  document.addEventListener('visibilitychange', sync);
  return () => { killed = true; io?.disconnect(); document.removeEventListener('visibilitychange', sync); tl?.kill(); stack.replaceChildren(); };
}
