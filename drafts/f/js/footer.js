// 푸터: "UPICK 더미" 물리 세계(마크업·스타일은 각 페이지 HTML의 <footer data-upf class="upf2"> + css/footer-b.css).
//  핑크잼·블루잼(주인공) + 왕관 토큰·투표권·응원봉·트로피·앱 아이콘·미니 전광판·별 + 로고 글자 몇 개 · 투표 칩이 떨어져 봉긋하게 쌓인다.
//  물리 세계 = 푸터 전체(캔버스가 푸터를 덮고 pointer-events 없음 → 글자 선택·링크 그대로). 포인터로 휘저으면 속도만큼 튀어 올라 글씨 영역까지 날아갔다가 떨어진다.
// 모션 소유: 물리·그리기 = 이 파일(rAF는 보이는 동안 + 움직이는 동안만, 다 멈추면 잠듦 · 화면 밖/탭 숨김 정지). 워드마크 점 통통·빛줄기 = CSS.
// 동작 줄이기: 떨어지는 과정 없이 다 쌓인 한 장면만 한 번 그린다(밀기·잡기 없음). JS 없이도 푸터 내용은 HTML에 그대로 있다.

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
// 메인페이지 색(style.css · sections.css와 같은 값): 브랜드 그라데이션 4색 + 잉크 + 흰색
const C = { peach: '#FF9B63', rose: '#FF6F8E', magenta: '#E96AB4', violet: '#B99BF2', ink: '#1B1030', white: '#FFFFFF' };

document.querySelectorAll('[data-upf]').forEach((footer) => {
  const logo = footer.querySelector('.upf2-logo');
  if (footer.dataset.motionReady || !logo || !footer.querySelector('.upf2-world')) return;
  footer.dataset.motionReady = '1';
  mountWorld(footer, logo);
});

/* ---------- 물리 세계: 원 묶음(compound circle) 강체 + 충격량 풀이 ----------
   몸 = 위치·각도·속도·각속도 + 로컬 원 몇 개(글자 모양 근사). 충돌 = 원-원 / 원-벽, 마찰·반발 포함 → 글자가 구르고 넘어진다 */
function mountWorld(footer, logo) {
  const canvas = footer.querySelector('.upf2-world');
  const ctx = canvas.getContext('2d');
  // 워드마크 글자 모양(HTML에 박힌 로고 그대로): g[fill] 안 순서 = path(u) · rect(i) · path(k) · path(p) · path(c)
  const [eu, ei, ek, ep, ec] = logo.querySelectorAll(':scope > g[fill] > *');
  const shapeOf = (n) => {
    if (n.tagName === 'rect') { const p = new Path2D(); const x = +n.getAttribute('x'), y = +n.getAttribute('y'), w = +n.getAttribute('width'), h = +n.getAttribute('height'); p.roundRect(x, y, w, h, w / 2); return p; }
    return new Path2D(n.getAttribute('d'));
  };
  const arc = (cx, cy, R, r, degs) => degs.map((d) => [cx + Math.cos(d * Math.PI / 180) * R, cy + Math.sin(d * Math.PI / 180) * R, r]);
  // 글자: 로고 좌표의 bbox 가운데(c) + 모양 근사 원들(같은 좌표계)
  const LETTERS = {
    u: { el: eu, c: [64.7, 148.7], parts: [[24.6, 107, 24.6], [24.6, 147, 24.6], [38, 182, 24], [64.7, 190, 24.5], [91, 182, 24], [104.7, 147, 24.6], [104.7, 107, 24.6]] },
    p: { el: ep, c: [214.2, 195.2], parts: [[214.1, 148.9, 64], [170.2, 214, 22], [170.2, 252, 22], [170.2, 285.5, 22]] },
    i: { el: ei, c: [321.5, 148.9], parts: [[321.5, 105, 22], [321.5, 149, 22], [321.5, 192.7, 22]] },
    c: { el: ec, c: [419.6, 148.8], parts: arc(424, 148.9, 45, 21, [-50, -95, -140, 175, 130, 85, 42]) },
    k: { el: ek, c: [560.1, 107.5], parts: [[516.6, 22, 22], [516.6, 62, 22], [516.6, 102, 22], [516.6, 142, 22], [516.6, 192.8, 22], [558, 122, 20], [594, 102, 20], [568, 170, 20], [603, 193, 22]] },
  };
  const CHIPS = [
    { t: 'VOTE', bg: C.rose, fg: C.white }, { t: '#1', bg: C.ink, fg: C.white },
    { t: '♥ +1', bg: C.white, fg: C.ink, line: true }, { t: 'PICK', bg: C.violet, fg: C.ink },
  ];
  const LETTER_FILL = [C.rose, C.violet, C.ink, C.peach, C.magenta];
  // 핑크잼·블루잼(앱 투표 재화): bento-reference의 jam-p · jam-b 그라데이션 + 흰 하트(같은 패스)
  const JAM = {
    p: ['#ffe9f9', .36, '#ffa9d8', '#ee5299'],
    b: ['#eaf9ff', .38, '#9dc8ff', '#5c82e7'],
  };
  const HEART = new Path2D('M0 8C-3 5.5-10 1.5-10-3.5C-10-7.5-7-9.5-4.8-9.5C-2.6-9.5-.8-8.2 0-6.4C.8-8.2 2.6-9.5 4.8-9.5C7-9.5 10-7.5 10-3.5C10 1.5 3 5.5 0 8Z');

  let W = 0, H = 0, dpr = 1, scale = 1, unit = 1, bodies = [], built = false;
  let raf = 0, visible = false, calm = 0, dropping = 0, last = 0;
  const G = 2600;                                        // 중력(px/s², 1440 기준 · 폭에 비례)
  const WALL_X = .43, WALL_H = .14;                      // 칸막이 위치·높이(폭 비율)
  let awake = 0, acc = 0;                                // 깨어 있은 시간(s) · 남은 시간
  const FLOOR_GAP = 3;                                   // 바닥선(푸터 아래끝에서 살짝 위) → 아래로 잘리는 조각 없음
  const ptr = { x: 0, y: 0, vx: 0, vy: 0, t: 0, grab: null, lx: 0, ly: 0 };
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  /* 몸 만들기 */
  const body = (parts, sprite, cx = 0, cy = 0) => {
    let m = 0, I = 0, R = 0;
    for (const [x, y, r] of parts) { const a = r * r; m += a; }
    for (const [x, y, r] of parts) { const a = r * r; I += a * (r * r / 2 + (x - cx) ** 2 + (y - cy) ** 2); R = Math.max(R, Math.hypot(x - cx, y - cy) + r); }
    return { parts: parts.map(([x, y, r]) => ({ lx: x - cx, ly: y - cy, r, wx: 0, wy: 0 })), im: 1 / m, iI: 1 / I, R, x: 0, y: 0, a: 0, vx: 0, vy: 0, w: 0, sprite };
  };
  const spriteOf = (w, h, draw) => {
    const c = document.createElement('canvas');
    c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
    const g = c.getContext('2d');
    g.scale(dpr, dpr);
    draw(g);
    return { img: c, w, h };
  };
  // 가운데 기준으로 그리는 스프라이트(부품 좌표도 같은 가운데 기준)
  const centered = (w, h, draw) => spriteOf(w, h, (g) => { g.translate(w / 2, h / 2); draw(g); });
  const heart = (g, x, y, size, rot, fill) => {          // size = 하트 폭(px)
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(size / 20, size / 20); g.fillStyle = fill; g.fill(HEART); g.restore();
  };
  const gloss = (g, r, k = .5) => {                       // 왼쪽 위 은은한 하이라이트
    g.save(); g.globalAlpha = k; g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(-r * .4, -r * .5, r * .24, r * .12, -.62, 0, Math.PI * 2); g.fill(); g.restore();
  };

  const letterBody = (key, fill) => {
    const L = LETTERS[key], s = scale, [cx, cy] = L.c;
    const path = shapeOf(L.el);
    const pad = 4, bw = (L.parts.reduce((m, [x, y, r]) => Math.max(m, Math.abs(x - cx) + r), 0)) * 2 * s + pad * 2;
    const bh = (L.parts.reduce((m, [x, y, r]) => Math.max(m, Math.abs(y - cy) + r), 0)) * 2 * s + pad * 2;
    const spr = spriteOf(bw, bh, (g) => {
      g.translate(bw / 2, bh / 2); g.scale(s, s); g.translate(-cx, -cy);
      g.fillStyle = fill; g.fill(path);
    });
    return Object.assign(body(L.parts.map(([x, y, r]) => [x * s, y * s, r * s]), spr, cx * s, cy * s), { letter: true });
  };
  // 잼: 부드러운 방사 그라데이션 구 + 살짝 기운 흰 하트 + 은은한 광
  const jamBody = (kind, r) => {
    const [c0, o, c1, c2] = JAM[kind];
    const spr = centered(r * 2 + 4, r * 2 + 4, (g) => {
      const gr = g.createRadialGradient(-r * .44, -r * .54, 0, -r * .44, -r * .54, r * 1.7);
      gr.addColorStop(0, c0); gr.addColorStop(o, c1); gr.addColorStop(1, c2);
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      heart(g, -r * .05, r * .02, r * 1.12, kind === 'p' ? -.2 : .16, 'rgba(255,255,255,.97)');
      gloss(g, r, .42);
    });
    return body([[0, 0, r]], spr);
  };
  // 왕관 토큰(decor/crown-apricot 육각 배지): 살구 육각 + 플럼 왕관
  const crownBody = (R) => {
    const spr = centered(R * 2.1, R * 2.1, (g) => {
      const hex = (rr, k) => {
        g.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a0 = (i - .5) * Math.PI / 3 - Math.PI / 2, a1 = (i + .5) * Math.PI / 3 - Math.PI / 2;
          const x0 = Math.cos(a0) * rr, y0 = Math.sin(a0) * rr, x1 = Math.cos(a1) * rr, y1 = Math.sin(a1) * rr;
          if (i === 0) g.moveTo((x0 + x1) / 2, (y0 + y1) / 2); else g.arcTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2, rr * k);
        }
        g.closePath();
      };
      const gr = g.createLinearGradient(0, -R, 0, R);
      gr.addColorStop(0, '#F9D9AC'); gr.addColorStop(1, '#F0A27A');
      hex(R, .22); g.fillStyle = gr; g.fill();
      hex(R * .8, .2); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = Math.max(1.2, R * .05); g.stroke();
      g.save(); g.rotate(-.12); g.scale(R * .95, R * .95); g.fillStyle = '#5B1F4A';
      g.beginPath(); g.moveTo(-.36, .3); g.lineTo(-.46, -.16); g.lineTo(-.2, .04); g.lineTo(0, -.3); g.lineTo(.2, .04); g.lineTo(.46, -.16); g.lineTo(.38, .3); g.closePath(); g.fill();
      for (const [x, y] of [[-.46, -.18], [0, -.33], [.46, -.18]]) { g.beginPath(); g.arc(x, y, .065, 0, Math.PI * 2); g.fill(); }
      g.restore();
      gloss(g, R, .35);
    });
    return body([[0, 0, R * .93]], spr);
  };
  // 투표권: 파스텔 티켓 + 절취선 + 하트 · VOTE
  const ticketBody = (h, bg, fg) => {
    const w = h * 2.15, fs = h * .36;
    const spr = centered(w + 4, h + 4, (g) => {
      g.translate(-w / 2, -h / 2);
      g.beginPath(); g.roundRect(0, 0, w, h, h * .24); g.fillStyle = bg; g.fill();
      g.globalCompositeOperation = 'destination-out';
      for (const y of [0, h]) { g.beginPath(); g.arc(w * .32, y, h * .15, 0, Math.PI * 2); g.fill(); }
      g.globalCompositeOperation = 'source-over';
      g.setLineDash([h * .07, h * .07]); g.lineWidth = Math.max(1.5, h * .045); g.strokeStyle = 'rgba(255,255,255,.85)';
      g.beginPath(); g.moveTo(w * .32, h * .22); g.lineTo(w * .32, h * .78); g.stroke(); g.setLineDash([]);
      heart(g, w * .16, h * .52, h * .42, -.18, '#fff');
      g.fillStyle = fg; g.font = `800 ${fs}px Pretendard, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('VOTE', w * .66, h * .52);
    });
    const parts = [];
    for (let i = 0; i < 4; i++) parts.push([-(w - h) / 2 + (w - h) * i / 3, 0, h / 2]);
    return Object.assign(body(parts, spr), { flip: true });
  };
  // 응원봉: 라벤더 구슬 머리(UPICK u 로고) + 잉크 손잡이
  const U_SHAPE = shapeOf(LETTERS.u.el);
  const stickBody = (r) => {
    const spr = centered(r * 2.2, r * 3.9, (g) => {
      g.fillStyle = '#2B2140'; g.beginPath(); g.roundRect(-r * .3, -r * .05, r * .6, r * 1.85, r * .3); g.fill();
      g.fillStyle = '#8E78DA'; g.beginPath(); g.roundRect(-r * .44, -r * .16, r * .88, r * .26, r * .1); g.fill();
      g.fillStyle = C.rose; g.beginPath(); g.roundRect(-r * .3, r * .55, r * .6, r * .12, r * .05); g.fill();
      g.save(); g.translate(0, -r * .9);
      const gr = g.createRadialGradient(-r * .4, -r * .5, 0, -r * .4, -r * .5, r * 1.7);
      gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(.4, '#E6DCFF'); gr.addColorStop(1, '#A98BEB');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      // 구슬 안 UPICK 'u' 로고(로고 패스 그대로) + 젤리 점. u+점 bbox ≈ x 0~131, y 49~214
      g.save();
      const us = (r * 1.12) / 165;
      g.scale(us, us); g.translate(-65.5, -131.4);
      const ug = g.createLinearGradient(0, 0, 131, 214);   // 워드마크와 같은 브랜드 그라데이션 결
      ug.addColorStop(0, C.peach); ug.addColorStop(.55, C.rose); ug.addColorStop(1, C.magenta);
      g.fillStyle = ug; g.fill(U_SHAPE);
      g.fillStyle = C.rose; g.beginPath(); g.arc(106.68, 73.22, 24.38, 0, Math.PI * 2); g.fill();
      g.restore();
      gloss(g, r, .55);
      g.restore();
    });
    return body([[0, -r * .9, r], [0, r * .35, r * .3], [0, r * .95, r * .3], [0, r * 1.5, r * .3]], spr);
  };
  // 트로피: 금빛 컵 + 별
  const trophyBody = (s) => {
    const spr = centered(s * 1.5, s * 1.2, (g) => {
      g.translate(0, s * .02);
      g.strokeStyle = '#E9A93A'; g.lineWidth = s * .09;
      for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * .5 * s, -.3 * s, .16 * s, .17 * s, 0, 0, Math.PI * 2); g.stroke(); }
      const gr = g.createLinearGradient(-s * .5, -s * .5, s * .5, s * .2);
      gr.addColorStop(0, '#FFE59A'); gr.addColorStop(1, '#F4B13F');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-.5 * s, -.55 * s); g.lineTo(.5 * s, -.55 * s); g.quadraticCurveTo(.5 * s, .12 * s, 0, .16 * s); g.quadraticCurveTo(-.5 * s, .12 * s, -.5 * s, -.55 * s); g.fill();
      g.fillStyle = '#F0A93A'; g.fillRect(-.08 * s, .12 * s, .16 * s, .22 * s);
      g.fillStyle = C.ink; g.beginPath(); g.roundRect(-.32 * s, .32 * s, .64 * s, .16 * s, .05 * s); g.fill();
      g.fillStyle = '#fff'; g.save(); g.translate(0, -.26 * s); g.scale(s / 52, s / 52);
      g.beginPath(); g.moveTo(0, -13); g.quadraticCurveTo(2, -2, 13, 0); g.quadraticCurveTo(2, 2, 0, 13); g.quadraticCurveTo(-2, 2, -13, 0); g.quadraticCurveTo(-2, -2, 0, -13); g.fill(); g.restore();
    });
    return body([[0, -.24 * s, .5 * s], [-.2 * s, .36 * s, .14 * s], [.2 * s, .36 * s, .14 * s]], spr);
  };
  // 앱 아이콘 타일: 브랜드 그라데이션 둥근 사각 + 흰 'u'(로고 패스 그대로)
  const appBody = (s) => {
    const spr = centered(s + 4, s + 4, (g) => {
      const gr = g.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
      gr.addColorStop(0, C.peach); gr.addColorStop(.45, C.rose); gr.addColorStop(1, C.magenta);
      g.beginPath(); g.roundRect(-s / 2, -s / 2, s, s, s * .26); g.fillStyle = gr; g.fill();
      g.save();
      g.scale(s * .62 / 165, s * .62 / 165); g.translate(-65.5, -131.4);
      g.fillStyle = '#fff'; g.fill(U_SHAPE);
      g.beginPath(); g.arc(106.68, 73.22, 24.38, 0, Math.PI * 2); g.fill();
      g.restore();
      gloss(g, s / 2, .4);
    });
    const k = s * .3;
    return body([[0, 0, s * .5], [-k, -k, s * .2], [k, -k, s * .2], [-k, k, s * .2], [k, k, s * .2]], spr);
  };
  // 미니 전광판: 잉크 테두리 + 그라데이션 화면 + 전구 점
  const boardBody = (h) => {
    const w = h * 1.9;
    const spr = centered(w + 4, h + 4, (g) => {
      g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, h * .2); g.fillStyle = C.ink; g.fill();
      const sw = w - h * .3, sh = h * .7;
      const gr = g.createLinearGradient(-sw / 2, 0, sw / 2, 0);
      gr.addColorStop(0, C.rose); gr.addColorStop(.55, C.magenta); gr.addColorStop(1, C.violet);
      g.beginPath(); g.roundRect(-sw / 2, -sh / 2, sw, sh, h * .1); g.fillStyle = gr; g.fill();
      g.fillStyle = '#fff'; g.font = `800 ${h * .34}px Pretendard, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('UPICK', 0, h * .02);
      g.fillStyle = '#FFE59A';
      for (let i = 0; i < 9; i++) for (const y of [-h * .425, h * .425]) { g.beginPath(); g.arc(-w * .4 + w * .1 * i, y, h * .03, 0, Math.PI * 2); g.fill(); }
    });
    const parts = [];
    for (let i = 0; i < 4; i++) parts.push([-(w - h) / 2 + (w - h) * i / 3, 0, h / 2]);
    return Object.assign(body(parts, spr), { flip: true });
  };
  // 별: 둥근 모서리 다섯 갈래(트로피와 같은 금빛)
  const starBody = (r) => {
    const spr = centered(r * 2 + 6, r * 2 + 6, (g) => {
      const gr = g.createLinearGradient(-r, -r, r, r);
      gr.addColorStop(0, '#FFE59A'); gr.addColorStop(1, '#F4B13F');
      g.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * .52 : r * .9; g.lineTo(Math.cos(a) * d, Math.sin(a) * d); }
      g.closePath();
      g.fillStyle = gr; g.fill(); g.lineJoin = 'round'; g.lineWidth = r * .2; g.strokeStyle = gr; g.stroke();
      gloss(g, r * .7, .5);
    });
    const parts = [[0, 0, r * .56]];
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * .4; parts.push([Math.cos(a) * r * .74, Math.sin(a) * r * .74, r * .22]); }
    return body(parts, spr);
  };
  // ---- 12-24 추가 소품: 하트 풍선 · 말풍선 · 확성기 · 코인 · 카메라 · 음표 · 선물(기존 팔레트만) ----
  const grad = (g, x0, y0, x1, y1, a, b) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, a); gr.addColorStop(1, b); return gr; };
  const rrect = (g, x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  const balloonBody = (r, a, b) => {
    const spr = centered(r * 2.4, r * 2.6, (g) => {
      heart(g, 0, -r * .08, r * 2.2, 0, grad(g, -r, -r, r, r, a, b));
      g.fillStyle = b; g.beginPath(); g.moveTo(0, r * .72); g.lineTo(-r * .2, r * 1.08); g.lineTo(r * .2, r * 1.08); g.closePath(); g.fill();
      gloss(g, r * .9, .55);
    });
    return body([[-r * .48, -r * .42, r * .58], [r * .48, -r * .42, r * .58], [0, r * .12, r * .6], [0, r * .72, r * .24]], spr);
  };
  const bubbleBody = (h, bg, fg) => {
    const w = h * 1.5;
    const spr = centered(w + 4, h * 1.3, (g) => {
      rrect(g, -w / 2, -h / 2, w, h * .9, h * .42, bg);
      g.beginPath(); g.moveTo(-w * .24, h * .32); g.lineTo(-w * .34, h * .58); g.lineTo(-w * .06, h * .38); g.closePath(); g.fill();
      for (const k of [-1, 0, 1]) heart(g, k * w * .24, -h * .04, h * .28, 0, fg);
    });
    return Object.assign(body([[-w * .27, -h * .05, h * .45], [0, -h * .05, h * .45], [w * .27, -h * .05, h * .45]], spr), { flip: true });
  };
  const megaBody = (s) => {
    const spr = centered(s * 1.6, s * 1.3, (g) => {
      rrect(g, -s * .24, s * .1, s * .18, s * .42, s * .08, '#2B2140');
      g.fillStyle = grad(g, -s * .5, -s * .4, s * .5, s * .4, C.peach, C.rose);
      g.beginPath(); g.moveTo(-s * .5, -s * .17); g.lineTo(s * .42, -s * .46); g.lineTo(s * .42, s * .46); g.lineTo(-s * .5, s * .17); g.closePath(); g.fill();
      rrect(g, -s * .66, -s * .2, s * .22, s * .4, s * .08, C.violet);
      rrect(g, s * .36, -s * .52, s * .18, s * 1.04, s * .09, '#E6DCFF');
    });
    return body([[s * .3, 0, s * .46], [-s * .1, 0, s * .28], [-s * .47, 0, s * .2], [-s * .15, s * .36, s * .13]], spr);
  };
  const coinBody = (r) => {
    const spr = centered(r * 2 + 4, r * 2 + 4, (g) => {
      g.fillStyle = grad(g, -r, -r, r, r, '#FFE59A', '#F4B13F'); g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = r * .1; g.beginPath(); g.arc(0, 0, r * .72, 0, Math.PI * 2); g.stroke();
      heart(g, 0, r * .04, r * .9, -.12, '#fff');
    });
    return body([[0, 0, r]], spr);
  };
  const cameraBody = (h) => {
    const w = h * 1.4;
    const spr = centered(w + 4, h * 1.25, (g) => {
      rrect(g, -w * .22, -h * .56, w * .34, h * .24, h * .08, '#8E78DA');
      rrect(g, -w / 2, -h * .4, w, h * .88, h * .2, grad(g, 0, -h * .4, 0, h * .48, '#C9B9F6', C.violet));
      g.fillStyle = '#2B2140'; g.beginPath(); g.arc(0, h * .04, h * .3, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#E6DCFF'; g.beginPath(); g.arc(0, h * .04, h * .17, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-h * .05, -h * .02, h * .05, 0, Math.PI * 2); g.fill();
      g.fillStyle = C.rose; g.beginPath(); g.arc(w * .32, -h * .2, h * .07, 0, Math.PI * 2); g.fill();
    });
    return body([[-w * .24, h * .04, h * .46], [w * .24, h * .04, h * .46], [0, h * .04, h * .46]], spr);
  };
  const noteBody = (s, fill) => {
    const spr = centered(s * 1.2, s * 1.25, (g) => {
      g.fillStyle = fill;
      for (const [x, y] of [[-s * .27, s * .34], [s * .29, s * .24]]) { g.beginPath(); g.ellipse(x, y, s * .2, s * .16, -.35, 0, Math.PI * 2); g.fill(); }
      rrect(g, -s * .17, -s * .4, s * .1, s * .76, s * .05, fill); rrect(g, s * .39, -s * .5, s * .1, s * .76, s * .05, fill);
      g.beginPath(); g.moveTo(-s * .17, -s * .4); g.lineTo(s * .49, -s * .52); g.lineTo(s * .49, -s * .32); g.lineTo(-s * .17, -s * .2); g.closePath(); g.fill();
    });
    return body([[-s * .27, s * .34, s * .2], [s * .29, s * .24, s * .2], [-s * .12, -s * .05, s * .14], [s * .42, -s * .15, s * .14], [-s * .02, -s * .34, s * .15], [s * .28, -s * .4, s * .15]], spr);
  };
  const giftBody = (s) => {
    const spr = centered(s + 8, s * 1.4, (g) => {
      rrect(g, -s * .44, -s * .2, s * .88, s * .68, s * .1, grad(g, -s / 2, 0, s / 2, s / 2, C.rose, C.magenta));
      rrect(g, -s * .5, -s * .34, s, s * .22, s * .08, '#F9A6C9');
      g.fillStyle = '#FFE59A'; g.fillRect(-s * .08, -s * .34, s * .16, s * .82);
      g.strokeStyle = '#FFE59A'; g.lineWidth = s * .09;
      for (const k of [-1, 1]) { g.beginPath(); g.ellipse(k * s * .15, -s * .44, s * .15, s * .09, k * .45, 0, Math.PI * 2); g.stroke(); }
    });
    const k = s * .26;
    return body([[0, s * .06, s * .42], [-k, -k * .6, s * .24], [k, -k * .6, s * .24], [-k, k, s * .22], [k, k, s * .22], [0, -s * .42, s * .14]], spr);
  };
  const chipBody = (ch) => {
    const h = Math.max(28, 54 * scale), fs = h * .46;
    ctx.font = `800 ${fs}px Pretendard, system-ui, sans-serif`;
    const w = Math.max(h * 1.6, ctx.measureText(ch.t).width + h * .9);
    const spr = spriteOf(w + 4, h + 4, (g) => {
      g.translate(2, 2);
      g.beginPath(); g.roundRect(0, 0, w, h, h / 2);
      g.fillStyle = ch.bg; g.fill();
      if (ch.line) { g.lineWidth = 2; g.strokeStyle = C.ink; g.stroke(); }
      g.fillStyle = ch.fg; g.font = `800 ${fs}px Pretendard, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(ch.t, w / 2, h / 2 + fs * .04);
    });
    const parts = [], n = Math.max(2, Math.ceil((w - h) / (h * .45)) + 1);
    for (let i = 0; i < n; i++) parts.push([-(w - h) / 2 + (w - h) * i / (n - 1), 0, h / 2]);
    return Object.assign(body(parts, spr), { flip: true });
  };

  // 더미 구성: 잼(크기 3종) + 유픽 아이템(왕관·투표권·응원봉·트로피·앱 아이콘·전광판·별·풍선·말풍선·확성기·코인·카메라·음표·선물) + 로고 글자 몇 개 + 칩 조금
  const make = () => {
    seed = 20221004;
    scale = Math.max(.3, Math.min(.62 * 1.25, W / 1440 * .62));
    unit = Math.max(.5, Math.min(1.25, W / 1440));
    const u = unit, wide = W >= 1024, mid = W >= 600;
    const nJam = wide ? 16 : mid ? 8 : 6;
    const letters = wide ? 'upick' : 'upk';
    const items = wide ? ['crown', 'ticket', 'stick', 'trophy', 'crown', 'ticket', 'stick', 'app', 'board', 'star', 'app', 'star', 'star',
        'balloon', 'bubble', 'mega', 'coin', 'camera', 'note', 'gift', 'coin', 'balloon', 'bubble', 'coin', 'note', 'gift', 'coin']
      : mid ? ['crown', 'ticket', 'stick', 'trophy', 'app', 'board', 'star', 'balloon', 'bubble', 'coin', 'gift', 'note'] : ['crown', 'ticket', 'stick', 'app', 'star', 'coin', 'note', 'bubble'];
    const chips = wide ? 4 : mid ? 2 : 1;
    const list = [];
    const JR = [46, 37, 29];
    for (let i = 0; i < nJam; i++) list.push(jamBody(i % 9 < 5 ? 'p' : 'b', JR[i % 3] * u * (.94 + rnd() * .12)));
    let t = 0, t2 = 0, t3 = 0, t4 = 0;
    for (const k of items) {
      if (k === 'crown') list.push(crownBody(44 * u));
      if (k === 'ticket') list.push(t++ % 2 ? ticketBody(50 * u, '#C9B9F6', '#3E2F7A') : ticketBody(50 * u, '#F9A6C9', '#fff'));
      if (k === 'stick') list.push(stickBody(30 * u));
      if (k === 'trophy') list.push(trophyBody(78 * u));
      if (k === 'app') list.push(appBody(78 * u));
      if (k === 'board') list.push(boardBody(64 * u));
      if (k === 'star') list.push(starBody(36 * u));
      if (k === 'balloon') list.push(t2++ % 2 ? balloonBody(40 * u, '#C9B9F6', '#8E78DA') : balloonBody(40 * u, C.peach, C.rose));
      if (k === 'bubble') list.push(t3++ % 2 ? bubbleBody(54 * u, '#8E78DA', '#fff') : bubbleBody(54 * u, '#fff', C.rose));
      if (k === 'mega') list.push(megaBody(70 * u));
      if (k === 'coin') list.push(coinBody(27 * u));
      if (k === 'camera') list.push(cameraBody(62 * u));
      if (k === 'note') list.push(noteBody(66 * u, t4++ % 2 ? C.magenta : '#8E78DA'));
      if (k === 'gift') list.push(giftBody(72 * u));
    }
    [...letters].forEach((k, i) => list.push(letterBody(k, LETTER_FILL[i % LETTER_FILL.length])));
    for (let i = 0; i < chips; i++) list.push(chipBody(CHIPS[i]));
    // 섞어서 위에서 차례로 떨어뜨린다: 가로 위치를 가운데로 모아(삼각 분포) 넓게 깔리지 않고 봉긋한 더미로
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    // ≥1024: 워드마크(왼쪽 열) 아래가 더 높게 쌓이도록 대부분을 왼쪽에 떨어뜨린다
    list.forEach((b, i) => {
      const m = !wide ? .5 + (rnd() + rnd() + rnd() - 1.5) * .4 : !b.letter && i % 8 < (W < 1280 ? 7 : 6) ? .02 + rnd() * .38 : .48 + rnd() * .5;   // 글자 조각은 워드마크와 헷갈리지 않게 오른쪽
      b.x = Math.max(b.R, Math.min(W - b.R, m * W));
      b.y = -b.R - i * H * .038 - rnd() * 30;
      b.a = (rnd() - .5) * 1.2;
      b.w = (rnd() - .5) * 2;
    });
    bodies = list;
    built = true;
  };

  /* 풀이 */
  const updateParts = (b) => {
    const c = Math.cos(b.a), s = Math.sin(b.a);
    for (const p of b.parts) { p.wx = b.x + p.lx * c - p.ly * s; p.wy = b.y + p.lx * s + p.ly * c; }
  };
  const resolve = (A, B, nx, ny, pen, cx, cy, e) => {
    const iA = A === ptr.grab ? 0 : A.im, iB = B ? (B === ptr.grab ? 0 : B.im) : 0;
    const IA = A === ptr.grab ? 0 : A.iI, IB = B ? (B === ptr.grab ? 0 : B.iI) : 0;
    if (iA + iB === 0) return;
    const rax = cx - A.x, ray = cy - A.y, rbx = B ? cx - B.x : 0, rby = B ? cy - B.y : 0;
    const vax = A.vx - A.w * ray, vay = A.vy + A.w * rax;
    const vbx = B ? B.vx - B.w * rby : 0, vby = B ? B.vy + B.w * rbx : 0;
    const rvx = vbx - vax, rvy = vby - vay, vn = rvx * nx + rvy * ny;
    // 위치 보정(겹침 해소)
    const corr = Math.max(pen - .3, 0) * .6 / (iA + iB);
    A.x -= nx * corr * iA; A.y -= ny * corr * iA;
    if (B) { B.x += nx * corr * iB; B.y += ny * corr * iB; }
    if (vn > 0) return;
    const ran = rax * ny - ray * nx, rbn = rbx * ny - rby * nx;
    const j = -(1 + e) * vn / (iA + iB + ran * ran * IA + rbn * rbn * IB);
    const apply = (jx, jy) => {
      A.vx -= jx * iA; A.vy -= jy * iA; A.w -= (rax * jy - ray * jx) * IA;
      if (B) { B.vx += jx * iB; B.vy += jy * iB; B.w += (rbx * jy - rby * jx) * IB; }
    };
    apply(j * nx, j * ny);
    // 마찰(쿨롱 한도 .5)
    let tx = rvx - vn * nx, ty = rvy - vn * ny;
    const tl = Math.hypot(tx, ty);
    if (tl < 1e-6) return;
    tx /= tl; ty /= tl;
    const rat = rax * ty - ray * tx, rbt = rbx * ty - rby * tx;
    let jt = -(rvx * tx + rvy * ty) / (iA + iB + rat * rat * IA + rbt * rbt * IB);
    jt = Math.max(-j * .5, Math.min(j * .5, jt));
    apply(jt * tx, jt * ty);
  };

  const step = (h) => {
    const g = G * (W / 1440 * .5 + .5);
    for (const b of bodies) {
      if (b === ptr.grab) {                               // 잡은 몸: 잡은 점이 포인터를 따라가는 스프링
        const c = Math.cos(b.a), s = Math.sin(b.a);
        const ax = b.x + ptr.lx * c - ptr.ly * s, ay = b.y + ptr.lx * s + ptr.ly * c;
        b.vx = (ptr.x - ax) * 18; b.vy = (ptr.y - ay) * 18; b.w *= .9;
      } else {
        b.vy += g * h;
        b.vx *= .999; b.vy *= .999; b.w *= .995;
        // 쉬는 접촉 감쇠: 아주 느린 몸(공 위의 공이 미세하게 떠는 상태)만 잡아 가라앉힌다 → 잠들 수 있다(자유낙하는 이 한계를 금방 넘는다)
        if (dropping <= 0 && Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.w) * b.R < 70) { b.vx *= .85; b.vy *= .85; b.w *= .85; }
      }
      b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h;
      updateParts(b);
    }
    for (let it = 0; it < 2; it++) {
      for (let i = 0; i < bodies.length; i++) {
        const A = bodies[i];
        for (let j = i + 1; j < bodies.length; j++) {
          const B = bodies[j];
          const dx = B.x - A.x, dy = B.y - A.y, rr = A.R + B.R;
          if (dx * dx + dy * dy > rr * rr) continue;
          for (const p of A.parts) for (const q of B.parts) {
            const ex = q.wx - p.wx, ey = q.wy - p.wy, r = p.r + q.r, d2 = ex * ex + ey * ey;
            if (d2 >= r * r) continue;
            const d = Math.sqrt(d2) || .01;
            resolve(A, B, ex / d, ey / d, r - d, p.wx + ex / d * p.r, p.wy + ey / d * p.r, .3);
          }
          updateParts(A); updateParts(B);
        }
      }
      const F = H - FLOOR_GAP;
      for (const b of bodies) {                            // 벽: 바닥 · 좌우 · 천장(푸터 위끝)
        let ground = false;
        for (const p of b.parts) {
          if (p.wy + p.r > F) { resolve(b, null, 0, 1, p.wy + p.r - F, p.wx, p.wy + p.r, .38); ground = true; }
          if (p.wx - p.r < 0) resolve(b, null, -1, 0, p.r - p.wx, p.wx - p.r, p.wy, .5);
          if (p.wx + p.r > W) resolve(b, null, 1, 0, p.wx + p.r - W, p.wx + p.r, p.wy, .5);
          if (dropping <= 0 && p.wy - p.r < 0) resolve(b, null, 0, -1, p.r - p.wy, p.wx, p.wy - p.r, .5);
        }
        // ≥1024: 워드마크 오른쪽 끝에 보이지 않는 낮은 칸막이 — 왼쪽 더미가 흘러내리지 않고 워드마크 아래에 걸친다
        if (W >= 1024 && b !== ptr.grab) {
          const wx = W * WALL_X, left = b.x < wx;
          for (const p of b.parts) {
            if (p.wy < H - W * (W < 1280 ? .205 : WALL_H)) continue;
            const pen = left ? p.wx + p.r - wx : wx - p.wx + p.r;
            if (pen > 0 && Math.abs(p.wx - wx) < p.r) resolve(b, null, left ? 1 : -1, 0, pen, wx, p.wy, .3);
          }
        }
        if (ground) { b.w *= .97; b.vx *= .98; }          // 구름 저항: 잼(공)이 바닥을 끝없이 굴러 납작하게 퍼지지 않게
        updateParts(b);
      }
    }
    // 마지막 단단한 바닥·옆벽: 위에 쌓인 무게로 아래 조각이 바닥 밖으로 밀려 잘리지 않게 위치를 직접 되돌린다
    const F = H - FLOOR_GAP;
    for (const b of bodies) {
      let dn = 0, lf = 0, rt = 0;
      for (const p of b.parts) { dn = Math.max(dn, p.wy + p.r - F); lf = Math.max(lf, p.r - p.wx); rt = Math.max(rt, p.wx + p.r - W); }
      if (dn > 0) { b.y -= dn; if (b.vy > 0) b.vy = 0; }
      if (lf > 0) b.x += lf; else if (rt > 0) b.x -= rt;
      if (dn > 0 || lf > 0 || rt > 0) updateParts(b);
    }
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (const b of bodies) {
      if (b.y < -b.R) continue;
      const s = b.sprite;
      // 칩은 좌우 대칭 알약이라 뒤집혀 누워도 모양이 같다 → 글자가 거꾸로 읽히지 않게 그릴 때만 반 바퀴 돌린다
      const a = b.flip && Math.cos(b.a) < 0 ? b.a + Math.PI : b.a;
      ctx.setTransform(dpr * Math.cos(a), dpr * Math.sin(a), -dpr * Math.sin(a), dpr * Math.cos(a), b.x * dpr, b.y * dpr);
      ctx.drawImage(s.img, -s.w / 2, -s.h / 2, s.w, s.h);
    }
  };

  const energy = () => bodies.reduce((m, b) => Math.max(m, Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.w) * b.R), 0);
  const loop = (t) => {
    raf = 0;
    // 고정 간격(1/60) 풀이: 프레임이 흔들려도 같은 폭이면 같은 모양으로 쌓인다
    acc += Math.min(1 / 20, last ? (t - last) / 1000 : 1 / 60);
    last = t;
    let dt = 0;
    for (; acc >= 1 / 75; acc -= 1 / 60, dt += 1 / 60) {
      for (let i = 0; i < 3; i++) step(1 / 180);
      if (dropping > 0) dropping -= 1 / 60;
    }
    if (!dt) { raf = requestAnimationFrame(loop); return; }   // 고주사율: 이번 프레임은 건너뜀
    draw();
    const e = energy();
    calm = e < 45 && !ptr.grab && dropping <= 0 ? calm + 1 : 0;
    awake += dt;
    if (calm > 40 || (awake > 9 && !ptr.grab)) { bodies.forEach((b) => { b.vx = b.vy = b.w = 0; }); last = 0; return; }   // 잠듦(포인터가 깨움)
    if (visible && !document.hidden) raf = requestAnimationFrame(loop); else last = 0;
  };
  const wake = () => {
    calm = 0; awake = 0; acc = 0;
    if (!raf && built && !job && visible && !document.hidden && !reduce.matches) raf = requestAnimationFrame(loop);
  };
  // 정적 한 장면: 화면 밖에서 미리 굴린다(처음엔 천장 없이 떨어뜨리고, 다 들어온 뒤 천장 켬)
  const settle = () => {
    for (let i = 0; i < 700; i++) { dropping = i < 400 ? 1 : 0; for (let k = 0; k < 3; k++) step(1 / 180); }
    bodies.forEach((b) => { b.vx = b.vy = b.w = 0; });
    draw();
  };
  // 같은 정착(settle과 같은 700×3 스텝·같은 순서 = 같은 더미)을 유휴 시간에 나눠 돈다(RESP-PERF P1-2: 회전·창 드래그 때 동기 settle이 긴 작업 124~218ms).
  // 새 더미(next)를 따로 굴리는 동안 화면에는 기존 더미(x 비율 이동)가 그대로 보이고, 다 정착하면 한 번에 바꿔 그린다.
  let job = 0, jobW = 0, seq = 0;                           // job = 진행 중인 정착 id(0 = 없음)
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 120 }) : (f) => setTimeout(f, 16);
  const settleLater = (next) => {
    const id = job = ++seq, cur = bodies;
    jobW = W;
    let i = 0;
    const run = () => {
      if (id !== job) return;
      const t0 = performance.now();
      bodies = next;
      do { dropping = i < 400 ? 1 : 0; for (let k = 0; k < 3; k++) step(1 / 180); i++; } while (i < 700 && (i % 20 || performance.now() - t0 < 8));
      if (i < 700) { bodies = cur; idle(run); return; }
      next.forEach((b) => { b.vx = b.vy = b.w = 0; });
      job = 0; draw(); wake();
    };
    idle(run);
  };
  const rebuild = () => {                                   // make()는 bodies를 바꾸므로 기존 더미를 잠시 되돌려 둔다
    if (raf) { cancelAnimationFrame(raf); raf = 0; last = 0; }
    const cur = bodies; make(); const next = bodies; bodies = cur; built = true;
    settleLater(next);
  };

  // 캔버스 픽셀 예산 ≈3.2MP(RESP-PERF P1-1): 2560@2 = 7.1MP·4K@2 = 10.7MP였다. 1440@2(≈3.1MP)·모바일은 지금처럼 DPR 2 그대로
  const PX_BUDGET = 3.2e6;
  let needRebuild = false;
  const resize = () => {
    const nW = footer.clientWidth, nH = footer.clientHeight;
    if (!nW || !nH) return false;
    dpr = Math.min(2, devicePixelRatio || 1, Math.sqrt(PX_BUDGET / (nW * nH)));
    const cw = Math.round(nW * dpr), ch = Math.round(nH * dpr);
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }   // 같은 크기면 다시 할당하지 않는다
    needRebuild = built && Math.abs(nW - W) / W > .1;      // 폭이 크게 바뀌면 크기·개수를 새로(정착된 더미로)
    // 기존 더미는 x 비율로 옮겨 둔다(작은 변화는 이것으로 끝, 큰 변화는 새 더미가 정착할 때까지 이 모습이 보인다)
    if (built) { const sx = nW / W; bodies.forEach((b) => { b.x *= sx; b.y += nH - H; updateParts(b); }); }
    W = nW; H = nH;
    return true;
  };
  const start = () => {
    if (!resize()) return;
    if (!built) {
      make();
      if (reduce.matches) { settle(); return; }
      dropping = 3;                                        // 첫 진입: 떨어지는 3초는 천장 없음 · 잠들지 않음
    } else if (needRebuild) { draw(); rebuild(); return; }
    draw(); wake();
  };

  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) start(); else if (raf) { cancelAnimationFrame(raf); raf = 0; last = 0; }
  }, { threshold: .2 }).observe(footer);
  document.addEventListener('visibilitychange', () => { if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; last = 0; } else wake(); });
  reduce.addEventListener('change', () => { if (!built) return; if (raf) { cancelAnimationFrame(raf); raf = 0; } if (reduce.matches) settle(); else wake(); });
  let rT = 0;
  new ResizeObserver(() => { if (!W) return; clearTimeout(rT); rT = setTimeout(() => { if (!resize()) return; if (!built) { make(); settle(); } else if (needRebuild || (job && W !== jobW)) rebuild(); else { draw(); wake(); } }, 120); }).observe(footer);

  /* 포인터: 푸터 어디서든(캔버스는 pointer-events 없음 → 글자·링크 그대로).
     마우스·펜 = 지나가며 속도만큼 튕겨 올림(위로 치우침) + 몸 위에서 누르면 잡아 던지기 · 터치 = 탭한 자리 튕겨 올림(스크롤 안 막음) */
  const local = (e) => { const r = footer.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const hit = (x, y) => bodies.find((b) => (b.x - x) ** 2 + (b.y - y) ** 2 < b.R * b.R && b.parts.some((p) => (p.wx - x) ** 2 + (p.wy - y) ** 2 < p.r * p.r));
  const kick = (x, y, vx, vy, reach) => {
    const sp = Math.hypot(vx, vy), cap = 3400;
    for (const b of bodies) {
      if (b === ptr.grab) continue;
      const d = Math.hypot(b.x - x, b.y - y), R = b.R + reach;
      if (d > R) continue;
      const f = 1 - d / R;
      b.vx += vx * .9 * f;
      b.vy += (vy * .6 - (sp * .55 + 420)) * f;            // 위로 치우친 충격 → 글씨 영역까지 날아오른다
      b.w += ((b.x - x) * vy - (b.y - y) * vx) / (R * R) * 1.2 * f + (rnd() - .5) * 6 * f;
      const v = Math.hypot(b.vx, b.vy);
      if (v > cap) { b.vx *= cap / v; b.vy *= cap / v; }
    }
    wake();
  };
  footer.addEventListener('pointermove', (e) => {
    if (reduce.matches || !built || job || e.pointerType === 'touch') return;
    const [x, y] = local(e), t = e.timeStamp, dt = Math.max(8, t - ptr.t) / 1000;
    ptr.vx = (x - ptr.x) / dt; ptr.vy = (y - ptr.y) / dt;
    ptr.x = x; ptr.y = y; ptr.t = t;
    if (ptr.grab) { wake(); return; }
    if (Math.hypot(ptr.vx, ptr.vy) > 160) kick(x, y, ptr.vx, ptr.vy, 18);
  });
  footer.addEventListener('pointerdown', (e) => {
    if (reduce.matches || !built || job) return;
    const [x, y] = local(e);
    ptr.x = x; ptr.y = y; ptr.t = e.timeStamp;
    // 링크·버튼 탭은 이동이 목적 — 더미를 튀기고 물리를 다시 깨우지 않는다(MOBILE-OPT-MOTION #11)
    if (e.pointerType === 'touch') { if (!e.target.closest('a, button')) kick(x, y, 0, -1800, 80); return; }
    if (e.target.closest('a, button')) return;
    const b = hit(x, y);
    if (!b) return;
    e.preventDefault();                                     // 잡는 동안 글자 선택 막기
    const c = Math.cos(-b.a), s = Math.sin(-b.a), dx = x - b.x, dy = y - b.y;
    ptr.lx = dx * c - dy * s; ptr.ly = dx * s + dy * c;
    ptr.grab = b;
    footer.setPointerCapture(e.pointerId);
    wake();
  });
  const drop = () => { if (ptr.grab) { const b = ptr.grab; ptr.grab = null; b.vx = Math.max(-3400, Math.min(3400, ptr.vx)); b.vy = Math.max(-3400, Math.min(3400, ptr.vy)); wake(); } };
  footer.addEventListener('pointerup', drop);
  footer.addEventListener('pointercancel', drop);
}
