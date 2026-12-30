// 인트로 "earth"(기본) — 지구U 영상(assets/video/intro-earth-u5*.mp4(PC)·u4*.mp4(모바일·느린 회선), H.264 4.00s, U만 나오고 글자 없음) → 히어로.
// 영상 끝(U가 서울 구름 위에 앉는 순간)에서 U 자리에 빛 번짐 + 안개가 번지고(안개 = 영상 노을 → 히어로 배경색),
// sky안과 같은 "UPICK 글자 팝 → PICK 흩어짐 → u 가운데로 → 3D 젤리 U 휘리릭(회전) 탁(elastic 착지)"로 히어로가 된다.
// 연출 값(poseAt·글자 팝·핸드오프)은 js/intro.js(sky안)와 같다. 장면 계약은 js/intro-variant.js 머리말.
//
// 시계: 영상이 주도한다. 영상 currentTime이 CUE(3.72s)에 닿으면(또는 폴백 시) 그 순간의 셸 시각 b를 기준으로 뒤 연출 전체를 예약한다(schedule(b)).
//   b + 0.00  안개 페이드 인 0.42s + 영상 U 쪽으로 살짝 당김(scale 1→1.07) + 빛 번짐 2겹(b+.10)
//   b + 0.40  흰 upick 글자 순차 젤리 팝(u→p→i→c→k, 간격 .03, 0.38s 스프링) · 로고 뒤 옅은 번짐
//   b + 1.25  [머묾 .35 뒤 핸드오프] PICK 위로 흩어짐, u 가운데로(0.18s) + 흰색→브랜드 그라데이션
//   b + 1.51  cover = Tc: 같은 자리·크기의 3D 젤리 U로 교체 → 회전·호버 → 착지(elastic, Tc+1.05 · 모바일 .93) + 안개 걷힘 0.22s(히어로 배경이 드러남)
//   Tc + 0.82 제목 글자 팝·오브·내비·스토어(셸 heroEnter, heroDelay로 착지에 맞춤) · Tc + 1.40 종료
// 세로 화면: 16:9를 cover로 자르면 U가 지구를 도는 동안 화면 밖으로 나간다 → 카메라(덜 확대 + 좌우 이동)를 영상에 구워 넣은 세로 파일을 쓴다
//   (head가 고르고 html[data-intro-cut] = v(휴대폰)·t(태블릿)). JS는 영상을 움직이지 않으므로 메인 스레드가 막혀도 화면이 튀지 않는다.
// 기본 = 휘리릭: 안개 시작에서 영상 U가 빛나는 U가 되어 휘리릭 → 점 → 글자(js/intro-earth-spin.js, 글자 팝 b+0.84 = 아래 시각표보다 +0.44s). 영상이 CUE까지 못 오거나 비교용 ?intro=plain이면 아래 시각표 그대로.
// 비교용 예전 인트로(?intro=1&introv=1|2 → html[data-intro-old]): 예전 영상 u(720p)·u2(1080p HEVC) 5.0s, CUE 4.55s, 글자 팝 b+0.30(Tc = b+1.41), 안개 0.5s·히어로색 단색.
// 재생이 막히면(iOS 저전력 모드 등 자동재생 차단: play() reject, 또는 play() 뒤 600ms에도 paused) = '정지 화면' 경로: 영상을 지우지 않고
//   포스터(첫 프레임 = 지구 + U)를 그대로 둔 채 바로(다음 프레임) 그 위로 안개·빛 번짐·당김 → 글자. 포스터가 뚝 끊기고 빈 그라데이션이 비치던 것 대신.
//   번짐 중심은 첫 프레임의 U 자리(VID_U0). 다운로드는 영상을 숨길 때(b+0.6) 끊는다.
// 폴백(영상을 못 쓰면): 시작 직후 b = 0.35 → 위 연출만(첫 프레임 색 배경). 조건: saveData·2g(head가 video를 안 만든다), error,
//   source 전부 실패(404 등, networkState=NO_SOURCE), 첫 프레임을 START_WAIT(4s) 넘게 못 받음, 장면 시계가 HARD_CUE(5.4s · 예전 6.2s)를 넘도록 CUE 미도달(안전장치).
// PC용 큰 파일(u5*)은 재생 직전에 실측 속도로 한 번 거른다: 멈출 것 같으면 가벼운 파일로 바꿔 재생한다(fitSpeed).
// 버퍼링 = 기다린다(인트로가 짧아지지 않게): 영상 currentTime이 STALL_HOLD(0.2s) 넘게 안 움직이면 shell.hold(true)로
//   장면 시계를 멈추고, 다시 움직이면 푼다 → 영상이 중간에 잘리지 않고 CUE까지 전부 + 연출이 끝까지 나온다(멈춘 시간은 셸 cap에서도 빠짐).
//   상한: 누적 대기 HOLD_MAX(6s)를 넘기면 그때만 멈춘 프레임 위로 안개(느린 경로, 다운로드도 끊음). 데스크톱·빠른 회선은 대기 0 → 동작 동일.
import { dev } from './dev.js';

const OLD = !!document.documentElement.dataset.introOld;
// dur = 정상 경로 길이(shell cap = dur + 0.6) · cue = 연출이 시작되는 영상 시각 · hard = 안전장치 · lead = 안개 시작 → 글자 팝 · fog = 안개 길이
// u = 영상 마지막 프레임 U 중심(영상 비율)
const V = OLD
  ? { dur: 7.8, cue: 4.55, hard: 6.2, lead: 0.3, fog: 0.5, u: { x: 0.495, y: 0.61 } }
  : { dur: 8.4, cue: 3.72, hard: 5.4, lead: 0.4, fog: 0.42, u: { x: 0.497, y: 0.622 } };
// 세로 파일(head가 골랐을 때만): 화면비와 U 중심이 가로 영상과 다르다
const CUT = { v: { ar: 886 / 1920, x: 0.494 }, t: { ar: 1248 / 1664, x: 0.494 } }[document.documentElement.dataset.introCut];
const SPIN = !OLD && !['plain', 'new'].includes(new URLSearchParams(location.search).get('intro'));
export const DURATION = V.dur + (SPIN ? 0.46 : 0);   // 휘리릭은 글자 팝이 0.44s 늦다
const CUE = V.cue, START_WAIT = 4, HARD_CUE = V.hard, FALLBACK_B = 0.35, STALL_HOLD = 0.2, HOLD_MAX = 6;   // 초. HARD_CUE는 hold로 멈춘 시간을 뺀 장면 시계
const LOGO = { x: 11, w: 626, y: 5 };
const U_GLYPH = { cx: 76.85, bottom: 220.05, h: 165.65 };
const U_FIT = { k: 0.93, x: -0.009 };
const VID_U = CUT ? { x: CUT.x, y: V.u.y } : V.u, VID_AR = CUT ? CUT.ar : 16 / 9;
// 첫 프레임(포스터)의 U 중심(영상 비율) — 재생이 막혀 포스터 위로 연출할 때의 번짐 중심
const VID_U0 = { v: { x: 0.477, y: 0.51 }, t: { x: 0.47, y: 0.5 } }[document.documentElement.dataset.introCut] || { x: 0.47, y: 0.47 };
const ORG = ['10.4% 70%', '34.2% 70%', '51.4% 70%', '71.2% 70%', '91.2% 70%'];
const PRE = 0.3, XFADE = 0.09, SPIN_K = 0.8, KICK = 0.55, HOLD = 0.35;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const elasticOut = (a, p) => { const s = p / (2 * Math.PI) * Math.asin(1 / a); return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : a * 2 ** (-10 * t) * Math.sin((t - s) * 2 * Math.PI / p) + 1); };
const linearOK = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
const E_POP = linearOK ? `linear(${Array.from({ length: 41 }, (_, i) => +elasticOut(1, 0.5)(i / 40).toFixed(3)).join(', ')})` : 'cubic-bezier(.34,1.56,.64,1)';
const el7 = elasticOut(1, 0.7);
const P2IO = 'cubic-bezier(.65,0,.35,1)';
// U 회전 ≈0.7s(더 짧으면 1바퀴가 읽히지 않는다). 횟수·튐 세기는 그대로
const DESK = { land: 1.05, hover: 0.10, spin: 1.35, kick: 1.05, h1: 0.52, lag: 0.7 };
const MOB = { land: 0.93, hover: 0.08, spin: 1.22, kick: 0.93, h1: 0.48, lag: 0.63 };

const LOGO_HTML = `
  <div class="c-intro__lock"><div class="c-intro__logo">
    <i class="c-intro__lg-glow"></i>
    <span class="c-intro__ch c-intro__ch--u">
      <svg class="c-intro__solid" viewBox="11 5 626 308" focusable="false"><use href="#lg-u" fill="url(#brandFace)"/></svg>
      <svg class="c-intro__ugrad" viewBox="11 5 626 308" focusable="false"><defs><linearGradient id="c-ev-ufill" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9B63"/><stop offset=".30" stop-color="#FF6F8E"/><stop offset=".65" stop-color="#E96AB4"/><stop offset="1" stop-color="#B99BF2"/></linearGradient></defs><use href="#lg-u" fill="url(#c-ev-ufill)"/></svg>
    </span>
    ${['p', 'i', 'c', 'k'].map((c) => `<span class="c-intro__ch c-intro__ch--${c}"><svg viewBox="11 5 626 308" focusable="false"><use href="#lg-${c}" fill="url(#brandFace)"/></svg></span>`).join('')}
  </div></div>`;

export function run(shell) {
  const root = shell.root, mob = shell.mobile, T = mob ? MOB : DESK;
  root.insertAdjacentHTML('beforeend', `<div class="c-ev__bg"></div><div class="c-ev__wash"></div><div class="c-intro__burst c-ev__burst"><i class="c-intro__bloom"></i><i class="c-intro__bloom c-intro__bloom--s"></i></div>${LOGO_HTML}`);
  const bg = root.querySelector('.c-ev__bg'), wash = root.querySelector('.c-ev__wash'), burst = root.querySelector('.c-ev__burst');
  // 안개: 최종색 = 히어로 배경과 같은 변수 → 걷힐 때 색이 튀지 않는다. 그 안의 dusk 층이 영상 노을을 이어받은 뒤 먼저 빠진다(예전 영상은 단색 안개)
  let dusk = null;
  if (!OLD) {
    wash.classList.add('c-ev__wash--hero');
    wash.innerHTML = '<i class="c-ev__dusk"></i>';
    dusk = wash.firstChild;
  } else document.addEventListener('upick:intro-end', () => { delete document.documentElement.dataset.introOld; }, { once: true });
  const logo = root.querySelector('.c-intro__logo');
  const chars = [...logo.querySelectorAll('.c-intro__ch')];
  const uCh = chars[0], uGrad = uCh.querySelector('.c-intro__ugrad'), pick = chars.slice(1);
  const glow = logo.querySelector('.c-intro__lg-glow');

  // ---------- 영상(head가 미리 만들어 받기 시작한 것을 인수. 없으면 = 데이터 절약·느린 망·실패 → 폴백) ----------
  const vid = window.__upickIntroVideo || null;
  let novid = !vid, b = null, uCx = 0.5, uCy = 0.6, killVid = null, slow = false, onPoster = false, vu = VID_U;
  // 프레임이 연달아 12번 40ms 안에 오고(최소 0.5s) DOMContentLoaded가 지나면(= 무거운 초기화·래스터가 끝남) resolve. cap(ms)은 상한
  let warming = false, warmed = !SPIN;   // warmed: 휘리릭 그림까지 미리 그렸는가
  const settle = (cap) => new Promise((res) => {
    const t0 = performance.now(); let prev = t0, ok = 0;
    const step = (now) => {
      ok = now - prev < 40 && performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd !== 0 ? ok + 1 : 0;
      prev = now;
      if ((ok >= 12 && now - t0 > 500 && warmed) || now - t0 > cap || shell.ended) res(); else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  let lastCT = -1, lastProg = performance.now(), prevNow = 0, waited = 0;   // 진행 감시: 마지막으로 currentTime이 움직인 시각(performance.now) · 누적 대기(s)
  if (vid) {
    vid.className = 'c-ev__video';
    vid.setAttribute('aria-hidden', 'true');
    bg.append(vid);
    // 폴백으로 넘어갈 때 다운로드까지 끊는다: DOM에서 떼기만 하면 미디어 요청(Range)이 계속돼 저속 모바일에서 수 MB를 버린다.
    // source 제거 + src 속성 제거 + load() = 빈 소스로 다시 로드 → 진행 중인 요청 중단(표준 방법)
    const kill = killVid = () => { try { vid.pause(); } catch {} vid.querySelectorAll('source').forEach((s) => s.remove()); vid.removeAttribute('src'); try { vid.load(); } catch {} vid.remove(); };
    const abandon = () => { if (novid) return; novid = true; kill(); };
    vid.addEventListener('error', () => { if (b === null) abandon(); });
    // 재생 차단(저전력 모드 등): 포스터 위로 바로 연출(위 머리말 '정지 화면'). 아직 첫 프레임 전이면 이것, 재생 중 막힘은 hold/HOLD_MAX가 맡는다
    const blocked = () => { if (novid || b !== null || vid.currentTime > 0.05) return; onPoster = slow = true; vu = VID_U0; };
    // 재생 전 한 번: 지금 속도로 CUE까지 끊김 없이 못 틀면 가벼운 파일로 바꾼다. play() 뒤에 바꾸면 AbortError로 폴백에 빠진다.
    // 속도 = 페이지가 지금까지 받은 양 전부 ÷ 걸린 시간(초반엔 CSS·JS와 회선을 나눠 써서 영상 몫만 재면 실제보다 느리게 나온다)
    const fitSpeed = () => {
      const src = vid.querySelector('source'), mbps = { 'u5-4k': 25.8, u5: 16.3 }[src?.src.match(/intro-earth-([\w-]+)\.mp4/)?.[1]];
      if (!mbps || vid.networkState !== HTMLMediaElement.NETWORK_LOADING) return;   // 다 받았거나 브라우저가 충분하다고 멈춘 상태(Safari)면 그대로
      const got = vid.buffered.length ? vid.buffered.end(0) : 0;
      const bytes = performance.getEntries().reduce((n, e) => n + (/\.mp4/.test(e.name) ? 0 : e.transferSize || 0), 0);
      const sec = (performance.now() - (performance.getEntriesByType('navigation')[0]?.responseStart || 0)) / 1000;
      const speed = (bytes * 8e-6 + got * mbps) / sec;   // Mbps
      if ((CUE - got) * mbps <= speed * CUE) return;
      // u4 = 7.5Mbps, u4-m = 2.7Mbps. connection이 없는 브라우저(Safari·Firefox)는 버퍼 보고가 달라 u4 아래로는 내리지 않는다
      const name = speed >= 18 ? 'u5' : speed >= 6 || !navigator.connection ? 'u4' : 'u4-m';
      src.src = `assets/video/intro-earth-${name}.mp4`;
      vid.load();   // 받던 큰 파일의 요청도 여기서 끊긴다. 포스터는 그대로(화면이 같다)
    };
    // 첫 화면 준비(가벼워진 main.js 마운트 + 장면 층의 첫 래스터)가 끝난 뒤 재생한다 → 영상이 0초부터 끊김 없이. 그동안은 포스터(첫 프레임), 상한 2s.
    // 안개·빛·글자 층은 1% 불투명으로 미리 한 번 그려 둔다(CUE 순간의 첫 래스터·셰이더 컴파일이 안개 시작을 멈추지 않게)
    const still = [wash, ...chars, glow];
    still.forEach((el) => { el.style.opacity = '0.012'; });
    // 큰 radial-gradient 번짐은 실제 연출처럼 합성 층(WAAPI 투명도)으로 그려야 같은 셰이더가 데워진다. 확대까지 걸면 늦은 래스터가 재생 직후로 밀린다
    const warm = [...burst.children].map((el) => el.animate([{ opacity: 0.012 }, { opacity: 0.012 }], { duration: 600, fill: 'both' }));
    warming = true;
    shell.hold(true);
    settle(2000).then(() => {
      warm.forEach((a) => a.cancel());
      still.forEach((el) => { el.style.opacity = ''; });
      warming = false;
      if (shell.ended) return;
      shell.hold(false);
      if (novid || b !== null) return;
      fitSpeed();
      lastProg = performance.now();
      const pr = vid.play();
      pr?.catch?.((e) => { if (b === null) (e?.name === 'NotAllowedError' ? blocked() : abandon()); });
      // reject 없이 조용히 멈춰 있는 경우(일부 저전력·절전 브라우저): 버퍼링이면 paused=false라 구분된다
      setTimeout(() => { if (b === null && !shell.ended && !document.hidden && vid.paused) blocked(); }, 600);
    });
    const onVis = () => { lastProg = prevNow = 0; if (warming || novid || b !== null && vid.ended) return; document.hidden ? vid.pause() : vid.play()?.catch?.(() => {}); };
    document.addEventListener('visibilitychange', onVis, { signal: shell.signal });
    shell.signal.addEventListener('abort', () => { try { vid.pause(); } catch {} });
  }
  // 영상 U의 화면 위치(object-fit: cover 계산). 안개·번짐의 중심
  function placeU() {
    const W = root.clientWidth || innerWidth, H = root.clientHeight || innerHeight, vw = Math.max(W, H * VID_AR), vh = vw / VID_AR;
    // 인트로 도중 가로로 돌리면 세로 영상은 위아래가 크게 잘린다 → U가 남도록 아래쪽을 보여 준다
    const py = CUT && W > H ? 0.65 : 0.5;
    if (vid && CUT) vid.style.objectPosition = `50% ${py * 100}%`;
    uCx = (W - vw) / 2 + vu.x * vw; uCy = (H - vh) * py + vu.y * vh;
    burst.style.left = uCx + 'px'; burst.style.top = uCy + 'px';
    bg.style.setProperty('--ox', uCx + 'px'); bg.style.setProperty('--oy', uCy + 'px');
  }
  placeU();
  addEventListener('resize', placeU, { signal: shell.signal });

  // 휘리릭: 영상 원본(16:9) 비율 상자 → 화면 px. 세로 파일도 마지막 장면은 원본 가운데를 그대로 자른 것이라 같은 식
  const screenBox = (box) => {
    const W = root.clientWidth || innerWidth, H = root.clientHeight || innerHeight, vh = Math.max(H, W / VID_AR), sw = vh * 16 / 9, py = CUT && W > H ? 0.65 : 0.5;
    return { cx: (W - sw) / 2 + (box.x + box.w / 2) * sw, cy: (H - vh) * py + (box.y + box.h / 2) * vh, w: box.w * sw, h: box.h * vh };
  };
  // 모듈은 휘리릭일 때만 받는다(재생 전 준비에 끼워 넣고, 늦으면 CUE까지만 도착하면 된다. 못 받으면 기본 연출)
  let spinMod = null, spin = null;
  if (SPIN && vid) import('./intro-earth-spin.js').then((m) => {
    if (shell.ended || b !== null) return;
    spinMod = m;
    spin = m.createSpin({ root, before: burst, sky: dusk, video: vid, screenBox, mobile: mob, dpr: shell.dpr });
    return spin.warm();
  }).catch(() => {}).then(() => { warmed = true; });

  // ---------- 3D U 포즈(js/intro.js poseAt 이식): 2D u 자리·크기 → 홈으로 회전·이동 → 호버 → elastic 착지 ----------
  let G = null, Tc = 0;
  function measure() {
    const J = shell.heroU(); if (!J) return;
    const r = logo.getBoundingClientRect(), s = r.width / LOGO.w, m = J.metrics();
    const w = m.W || innerWidth, ux = r.left + (U_GLYPH.cx - LOGO.x) * s, uh = U_GLYPH.h * s;
    G = { dx: w / 2 - ux, gx: w / 2 + U_FIT.x * uh, gy: r.top + (U_GLYPH.bottom - LOGO.y) * s, k: (uh / (m.Ubase || 1)) * U_FIT.k };
  }
  const poseAt = (now, J) => {
    if (!G) measure();
    const home = J.home(), g0 = G || { gx: home.gx, gy: home.gy, k: home.k }, ts = shell.now() - Tc;
    const Th = T.land - T.hover, EP = 0.94, EH = 0.97;
    const u1 = clamp((ts - XFADE) / (Th - XFADE));
    const eio = u1 < 0.5 ? 4 * u1 ** 3 : 1 - (-2 * u1 + 2) ** 3 / 2;
    const ul = clamp((ts - T.land) / (T.spin - T.land)), landed = ts >= T.land;
    const e = landed ? lerp(EH, 1, 1 - (1 - ul) ** 3) : ts >= Th ? lerp(EP, EH, clamp((ts - Th) / T.hover)) : EP * eio;
    const el = el7(ul);
    const us = clamp((ts - XFADE) / ((Th - XFADE) * SPIN_K)), es = us < 0.5 ? 4 * us ** 3 : 1 - (-2 * us + 2) ** 3 / 2;
    const A = landed ? 0.46 * (1 - el) : 0.46 * u1 * u1;
    const gyE = lerp(g0.gy, home.gy, EH), press = landed ? 0.1 * Math.sin(Math.PI * clamp(ul / 0.6)) : 0;
    return { gx: lerp(g0.gx, home.gx, e), gy: landed ? lerp(gyE, home.gy, el) : lerp(g0.gy, home.gy, e), k: lerp(g0.k, home.k, e),
      sx: 1 - A * 0.09, sy: 1 + A * 0.22, rot: Math.PI * 2 * (1 - es), tiltZ: -0.12 * e, idleW: e, shadow: 0.9 * e + press };
  };

  // ---------- 영상 이후 연출 예약(기준 b) ----------
  function schedule(base) {
    shell.steady();   // 여기부터는 영상이 아니라 장면 시계가 주인: 화면이 멈춘 만큼 되돌린다(건너뜀 없음)
    placeU();   // 안개·번짐·당김 중심 = 지금 화면에 보이는 U
    // 빛나는 U 휘리릭: 영상이 U가 앉는 장면까지 온 정상 경로에서만
    const sp = spin && !novid && !slow && spin.ready() && vid.currentTime >= CUE - 0.15 ? spinMod : null;
    if (sp) {
      spin.play(shell, base);
      burst.style.left = burst.style.top = '50%';
    } else spin?.remove();
    const fog = sp ? sp.SPIN_FOG : V.fog, bloomAt = base + (sp ? sp.SPIN_BURST : 0.1);
    // 새 영상은 안개가 거의 다 덮인 뒤(.40) 글자를 띄운다: 더 일찍 띄우면 안개 속 분홍 U와 로고 u가 겹쳐 U가 둘로 보인다
    const L = base + (sp ? sp.SPIN_LOGO : V.lead), hand = L + 4 * 0.03 + 0.38 + HOLD, move = hand + 0.08;
    Tc = hand + 0.26;
    // 안개: 영상을 덮는다. 영상은 U 쪽으로 살짝 당겨진다(transform만)
    // 휘리릭: 영상 U만 가릴 만큼 먼저 덮고 서울 풍경·구름은 천천히 가라앉는다(풍경이 뚝 끊기지 않게). 휴대폰은 영상 U가 화면만 해서 더 빨리 덮는다
    shell.animate(wash, sp ? [{ opacity: 0 }, { opacity: mob ? 0.82 : 0.66, offset: 0.3 }, { opacity: mob ? 0.93 : 0.85, offset: 0.62 }, { opacity: 1 }] : [{ opacity: 0 }, { opacity: 1 }], { at: base, dur: fog, easing: sp ? 'linear' : 'cubic-bezier(.4,0,.3,1)' });
    if (!sp) shell.animate(bg, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }], { at: base, dur: 0.6, easing: 'cubic-bezier(.3,.1,.5,1)' });
    shell.at(base + 0.55, () => { shell.overlay.style.background = 'none'; });
    // 휘리릭: 점이 터지면서부터 히어로 배경까지 천천히 밝아진다(한 방향)
    const duskAt = sp ? bloomAt - 0.05 : Tc - 0.45;
    if (dusk) shell.animate(dusk, [{ opacity: 1 }, { opacity: 0 }], { at: duskAt, dur: sp ? Tc - 0.05 - duskAt : 0.4, easing: 'ease-in-out' });
    // 빛 번짐(U 자리): 라벤더-화이트 빛무리가 훅 퍼졌다 사라진다
    burst.querySelectorAll('.c-intro__bloom').forEach((el, i) => shell.animate(el,
      [{ opacity: 0, transform: 'scale(.2)' }, { opacity: i ? 0.8 : 0.95, transform: 'scale(.85)', offset: 0.32 }, { opacity: 0, transform: 'scale(1.5)' }],
      { at: bloomAt + i * 0.05, dur: 0.68 + i * 0.12, easing: 'cubic-bezier(.2,.7,.3,1)' }));
    // 로고: 글자 순차 젤리 팝
    chars.forEach((c, i) => {
      c.style.transformOrigin = ORG[i];
      const d = L + i * 0.03;
      shell.animate(c, [{ opacity: 0 }, { opacity: 1 }], { at: d, dur: 0.16, easing: 'ease-out' });
      shell.animate(c, [{ transform: 'translate3d(0, calc(var(--vw) * 2.2), 0) scale(.4, .55)' }, { transform: 'translate3d(0, 0, 0) scale(1, 1)' }], { at: d, dur: 0.38, easing: E_POP });
    });
    shell.animate(glow, [{ opacity: 0 }, { opacity: 1 }], { at: L, dur: 0.42, easing: 'ease-out' });
    shell.animate(glow, [{ opacity: 1 }, { opacity: 0 }], { at: hand, dur: 0.3, fill: 'forwards' });   // 뒤 애니메이션은 forwards(backwards 채움이 앞 페이드인을 덮지 않게)
    // 핸드오프: PICK 흩어짐, u 가운데로 + 그라데이션
    shell.at(hand, () => {
      measure();
      pick.forEach((c, i) => shell.animate(c, [
        { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(1)', opacity: 1 },
        { transform: `translate3d(0, calc(var(--vw) * -1.6), 0) rotate(${i % 2 ? 5 : -5}deg) scale(1.14)`, opacity: 0 },
      ], { at: hand + i * 0.025, dur: 0.26 * (i ? 0.75 : 0.5), easing: 'cubic-bezier(.3,0,.5,1)' }));
      shell.animate(uCh, [{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${(G?.dx || 0).toFixed(1)}px, 0, 0)` }], { at: move, dur: Tc - move, easing: P2IO });
      shell.animate(uGrad, [{ opacity: 0 }, { opacity: 1 }], { at: hand, dur: 0.22 });
    });
    // 3D 교체(shell.handoff: uAt에 3D U 등장 + 제목·오브·내비 등장 예약) + 안개 걷힘
    // 3D U는 PRE초 일찍(안개 아래, 시작 포즈 그대로) 마운트해 첫 렌더 비용을 불투명 구간에서 흡수한다. 포즈 시계·2D 퇴장은 Tc 기준 그대로
    shell.handoff(Tc - 0.1, { uAt: Tc - PRE, uDur: T.spin + PRE, heroDelay: T.lag, poseAt });
    // 영상·bg는 안개가 완전 불투명한 구간(b+0.6)에 통째로 숨긴다(pause + visibility). Tc에는 안개만 걷혀 실제 히어로만 보인다(영상이 같이 비치지 않게)
    shell.at(base + (sp ? 0.7 : 0.6), () => { bg.style.visibility = 'hidden'; try { vid?.pause(); } catch {} if (slow) killVid?.(); });   // 느린 경로(끊김·HARD_CUE)는 숨긴 뒤 남은 다운로드도 끊는다
    shell.animate(wash, [{ opacity: 1 }, { opacity: 0 }], { at: Tc, dur: 0.22, easing: 'ease-out', fill: 'forwards' });
    // 2D u는 3D 첫 프레임이 뜬 뒤(uBlend>0 = 실제 U 등장 이후)에 빠진다. opacity는 팝 애니메이션(fill both)이 잡고 있어 visibility로 숨긴다
    const offU = shell.onFrame((t) => { if (t >= Tc + XFADE && shell.uBlend(t, XFADE) > 0) { uCh.style.visibility = 'hidden'; offU(); } });
    shell.at(Tc + Math.max(T.kick, XFADE + 0.1), () => shell.heroU()?.kick?.(KICK));
    shell.at(Tc + T.spin + 0.05, shell.end);
    // 가려 둔 페이지(html.intro-quiet)는 로고가 다 서서 가만히 있는 순간에 그린다. 그때의 멈춤은 shell.steady()가 시계를 되돌려 3D U 착지로 넘어가지 않는다
    shell.at(L + 0.52, () => document.documentElement.classList.remove('intro-quiet'));
  }

  // ---------- 영상 → 연출 전환 시점 ----------
  const ft = dev.get('introt'), frozen = ft !== null && ft !== '' && isFinite(+ft);
  const off = shell.onFrame((t) => {
    if (b !== null) { off(); return; }
    if (warming) return;
    // source가 404 등으로 전부 실패하면 video에는 error가 안 온다(source에서만 난다) → 상태로 보고 바로 폴백(포스터에 멈춰 있지 않게)
    if (!novid && t > 0.15 && vid.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) { novid = true; killVid(); }
    if (!novid) {
      // 진행 감시(이벤트보다 확실: iOS는 waiting/stalled가 늦거나 안 온다). 숨김에서 돌아온 첫 프레임은 기준만 다시 잡는다
      const now = performance.now(), ct = vid.currentTime;
      if (!lastProg) lastProg = now;
      if (ct > lastCT + 1e-3 || vid.ended) { lastCT = ct; lastProg = now; shell.hold(false); }
      else if (now - lastProg > STALL_HOLD * 1000) shell.hold(true);
      if (shell.held && prevNow) waited += (now - prevNow) / 1000;
      prevNow = now;
    }
    if (novid) { b = Math.max(t, FALLBACK_B); }
    else if (onPoster) b = t;   // 재생 차단 → 포스터 위로 바로
    else if (vid.currentTime >= CUE || vid.ended) b = t;
    else if (lastCT < 0.1 && waited > START_WAIT) { novid = true; killVid?.(); b = t; }   // 첫 프레임을 끝내 못 받음 → 영상 없는 연출
    else if (t > HARD_CUE || waited > HOLD_MAX) { slow = true; b = t; }   // 대기 예산 초과 → 멈춘 프레임 위로 안개
    if (b !== null) { shell.hold(false); schedule(b); }
  });
  if (frozen) { b = CUE; schedule(b); }   // 개발용 ?introt: 영상 없이 고정 시각 검수
}
