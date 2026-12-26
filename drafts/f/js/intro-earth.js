// 인트로 "earth"(기본) — 지구U 영상(assets/video/intro-earth-u2.mp4 1080p HEVC 5.01s 기본 / intro-earth-u.mp4 720p H.264 5.03s 모바일·저속 폴백, 둘 다 U만 나오고 글자 없음·U 위치 동일) → 히어로.
// 영상 끝(U가 서울 구름 위에 앉는 순간)에서 U 자리에 빛 번짐 + 히어로색(라벤더→크림) 안개가 번지고,
// sky안과 같은 "UPICK 글자 팝 → PICK 흩어짐 → u 가운데로 → 3D 젤리 U 휘리릭(회전) 탁(elastic 착지)"로 히어로가 된다.
// 연출 값(poseAt·글자 팝·핸드오프)은 js/intro.js(sky안)에서 옮겨 왔다(원본은 건드리지 않는다). 장면 계약은 js/intro-variant.js 머리말.
//
// 시계: 영상이 주도한다. 영상 currentTime이 CUE(4.55s)에 닿으면(또는 폴백 시) 그 순간의 셸 시각 b를 기준으로 뒤 연출 전체를 예약한다(schedule(b)).
//   b + 0.00  안개(히어로색) 페이드 인 0.5s + 영상 U 쪽으로 살짝 당김(scale 1→1.07) + 빛 번짐 2겹(b+.12)
//   b + 0.30  흰 upick 글자 순차 젤리 팝(u→p→i→c→k, 간격 .03, 0.38s 스프링) · 로고 뒤 옅은 번짐
//   b + 1.15  [머묾 .35 뒤 핸드오프] PICK 위로 흩어짐, u 가운데로(0.18s) + 흰색→브랜드 그라데이션
//   b + 1.41  cover = Tc: 같은 자리·크기의 3D 젤리 U로 교체 → 회전·호버 → 착지(elastic, Tc+1.05 · 모바일 .93) + 안개 걷힘 0.22s(히어로 배경이 드러남)
//   Tc + 0.82 제목 글자 팝·오브·내비·스토어(셸 heroEnter, heroDelay로 착지에 맞춤) · Tc + 1.40 종료
// 폴백(영상을 못 쓰면): 시작 직후 b = 0.35 → 위 연출만(첫 프레임 색 배경). 조건: saveData·2g/3g(head가 video를 안 만든다), play() reject, error,
//   첫 프레임을 START_WAIT(4s) 넘게 못 받음, 장면 시계 6.2s 넘게 CUE 미도달(안전장치).
// 버퍼링 = 기다린다(12-26 피드백 "인트로 짧아지지 않게"): 영상 currentTime이 STALL_HOLD(0.2s) 넘게 안 움직이면 shell.hold(true)로
//   장면 시계를 멈추고, 다시 움직이면 푼다 → 영상이 중간에 잘리지 않고 4.55s 전부 + 연출이 끝까지 나온다(멈춘 시간은 셸 cap에서도 빠짐).
//   이전(R7)은 'waiting' 0.8s면 멈춘 프레임 위로 안개를 덮어 넘어갔는데(STALL_MS), 4Mbps급 회선에선 영상 0.4s에서 잘려 인트로가 3.9s로 줄었다.
//   상한: 누적 대기 HOLD_MAX(6s)를 넘기면 그때만 멈춘 프레임 위로 안개(느린 경로, 다운로드도 끊음). 데스크톱·빠른 회선은 대기 0 → 동작 동일.
import { dev } from './dev.js';

export const DURATION = 7.8;   // 정상 경로(영상 4.55 + 연출 ≈2.8). shell cap = DURATION + 0.6
const CUE = 4.55, START_WAIT = 4, HARD_CUE = 6.2, FALLBACK_B = 0.35, STALL_HOLD = 0.2, HOLD_MAX = 6;   // 초. HARD_CUE는 hold로 멈춘 시간을 뺀 장면 시계
const LOGO = { x: 11, w: 626, y: 5 };
const U_GLYPH = { cx: 76.85, bottom: 220.05, h: 165.65 };
const U_FIT = { k: 0.93, x: -0.009 };
const VID_U = { x: 0.495, y: 0.61 };   // 영상 마지막 프레임 U 중심(영상 비율). u/u2 두 영상 모두 같은 구도(U bbox x .39~.60, 하단 .80)
const ORG = ['10.4% 70%', '34.2% 70%', '51.4% 70%', '71.2% 70%', '91.2% 70%'];
const PRE = 0.3, XFADE = 0.09, SPIN_K = 0.8, KICK = 0.55, HOLD = 0.35;
const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a, b, t) => a + (b - a) * t;
const elasticOut = (a, p) => { const s = p / (2 * Math.PI) * Math.asin(1 / a); return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : a * 2 ** (-10 * t) * Math.sin((t - s) * 2 * Math.PI / p) + 1); };
const linearOK = typeof CSS !== 'undefined' && CSS.supports?.('animation-timing-function', 'linear(0, 1)');
const E_POP = linearOK ? `linear(${Array.from({ length: 41 }, (_, i) => +elasticOut(1, 0.5)(i / 40).toFixed(3)).join(', ')})` : 'cubic-bezier(.34,1.56,.64,1)';
const el7 = elasticOut(1, 0.7);
const P2IO = 'cubic-bezier(.65,0,.35,1)';
// 12-24 피드백: U 1바퀴(≈0.33s)가 안 읽혀 ≈0.7s로. 횟수·튐 세기는 그대로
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
  const logo = root.querySelector('.c-intro__logo');
  const chars = [...logo.querySelectorAll('.c-intro__ch')];
  const uCh = chars[0], uGrad = uCh.querySelector('.c-intro__ugrad'), pick = chars.slice(1);
  const glow = logo.querySelector('.c-intro__lg-glow');

  // ---------- 영상(head가 미리 만들어 받기 시작한 것을 인수. 없으면 = 데이터 절약·느린 망·실패 → 폴백) ----------
  const vid = window.__upickIntroVideo || null;
  let novid = !vid, b = null, uCx = 0.5, uCy = 0.6, killVid = null, slow = false;
  let lastCT = -1, lastProg = performance.now(), prevNow = 0, waited = 0;   // 진행 감시: 마지막으로 currentTime이 움직인 시각(performance.now) · 누적 대기(s)
  if (vid) {
    vid.className = 'c-ev__video';
    vid.setAttribute('aria-hidden', 'true');
    bg.append(vid);
    // 폴백으로 넘어갈 때 다운로드까지 끊는다: DOM에서 떼기만 하면 미디어 요청(Range)이 계속돼 저속 모바일에서 수 MB를 버렸다(F-R1-PERF P1-2).
    // source 제거 + src 속성 제거 + load() = 빈 소스로 다시 로드 → 진행 중인 요청 중단(표준 방법)
    const kill = killVid = () => { try { vid.pause(); } catch {} vid.querySelectorAll('source').forEach((s) => s.remove()); vid.removeAttribute('src'); try { vid.load(); } catch {} vid.remove(); };
    const abandon = () => { if (novid) return; novid = true; kill(); };
    vid.addEventListener('error', () => { if (b === null) abandon(); });
    vid.addEventListener('stalled', () => { if (vid.currentTime < 0.1 && b === null) abandon(); });
    const p = vid.play();
    p?.catch?.(() => { if (b === null) abandon(); });
    const onVis = () => { lastProg = prevNow = 0; if (novid || b !== null && vid.ended) return; document.hidden ? vid.pause() : vid.play()?.catch?.(() => {}); };
    document.addEventListener('visibilitychange', onVis, { signal: shell.signal });
    shell.signal.addEventListener('abort', () => { try { vid.pause(); } catch {} });
  }
  // 영상 U의 화면 위치(object-fit: cover 계산). 안개·번짐의 중심
  function placeU() {
    const W = innerWidth, H = innerHeight, sc = Math.max(W / 16, H / 9), vw = 16 * sc, vh = 9 * sc;
    uCx = (W - vw) / 2 + VID_U.x * vw; uCy = (H - vh) / 2 + VID_U.y * vh;
    burst.style.left = uCx + 'px'; burst.style.top = uCy + 'px';
    bg.style.setProperty('--ox', uCx + 'px'); bg.style.setProperty('--oy', uCy + 'px');
  }
  placeU();
  addEventListener('resize', placeU, { signal: shell.signal });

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
    const L = base + 0.3, hand = L + 4 * 0.03 + 0.38 + HOLD, move = hand + 0.08;
    Tc = hand + 0.26;
    // 안개: 히어로 배경색으로 영상을 덮는다. 영상은 U 쪽으로 살짝 당겨진다(transform만)
    shell.animate(wash, [{ opacity: 0 }, { opacity: 1 }], { at: base, dur: 0.5, easing: 'cubic-bezier(.4,0,.3,1)' });
    shell.animate(bg, [{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }], { at: base, dur: 0.6, easing: 'cubic-bezier(.3,.1,.5,1)' });
    shell.at(base + 0.55, () => { shell.overlay.style.background = 'none'; });
    // 빛 번짐(U 자리): 라벤더-화이트 빛무리가 훅 퍼졌다 사라진다
    burst.querySelectorAll('.c-intro__bloom').forEach((el, i) => shell.animate(el,
      [{ opacity: 0, transform: 'scale(.2)' }, { opacity: i ? 0.8 : 0.95, transform: 'scale(.85)', offset: 0.32 }, { opacity: 0, transform: 'scale(1.5)' }],
      { at: base + 0.1 + i * 0.05, dur: 0.68 + i * 0.12, easing: 'cubic-bezier(.2,.7,.3,1)' }));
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
    shell.at(base + 0.6, () => { bg.style.visibility = 'hidden'; try { vid?.pause(); } catch {} if (slow) killVid?.(); });   // 느린 경로(끊김·6.2s)는 숨긴 뒤 남은 다운로드도 끊는다
    shell.animate(wash, [{ opacity: 1 }, { opacity: 0 }], { at: Tc, dur: 0.22, easing: 'ease-out', fill: 'forwards' });
    // 2D u는 3D 첫 프레임이 뜬 뒤(uBlend>0 = 실제 U 등장 이후)에 빠진다. opacity는 팝 애니메이션(fill both)이 잡고 있어 visibility로 숨긴다
    const offU = shell.onFrame((t) => { if (t >= Tc + XFADE && shell.uBlend(t, XFADE) > 0) { uCh.style.visibility = 'hidden'; offU(); } });
    shell.at(Tc + Math.max(T.kick, XFADE + 0.1), () => shell.heroU()?.kick?.(KICK));
    shell.at(Tc + T.spin + 0.05, shell.end);
  }

  // ---------- 영상 → 연출 전환 시점 ----------
  const ft = dev.get('introt'), frozen = ft !== null && ft !== '' && isFinite(+ft);
  const off = shell.onFrame((t) => {
    if (b !== null) { off(); return; }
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
    else if (vid.currentTime >= CUE || vid.ended) b = t;
    else if (lastCT < 0.1 && waited > START_WAIT) { novid = true; killVid?.(); b = t; }   // 첫 프레임을 끝내 못 받음 → 영상 없는 연출
    else if (t > HARD_CUE || waited > HOLD_MAX) { slow = true; b = t; }   // 대기 예산 초과 → 멈춘 프레임 위로 안개
    if (b !== null) { shell.hold(false); schedule(b); }
  });
  if (frozen) { b = CUE; schedule(b); }   // 개발용 ?introt: 영상 없이 고정 시각 검수
}
