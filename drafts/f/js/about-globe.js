// Simplified coastlines in longitude/latitude, sampled at constant surface density.
const land = new Path2D([
  'M-10 36L-9 44 0 44 -5 49 8 54 10 58 5 60 25 71 35 69 30 61 45 67 64 70 68 66 78 74 103 78 114 73 125 74 137 71 150 72 160 68 178 69 180 64 169 61 157 51 155 58 143 60 135 54 141 49 131 43 129 35 126 34 124 40 119 38 122 30 117 23 108 21 106 16 109 11 105 9 100 14 104 2 100 5 96 17 92 22 88 22 81 16 77 8 73 17 68 24 60 25 55 27 50 30 56 23 52 17 44 12 35 30 34 36 28 36 26 41 23 38 18 43 14 45 17 39 12 42 8 44 3 42 -1 37Z',
  'M-17 15L-13 27 -4 36 11 37 12 33 23 31 32 32 36 24 43 12 51 12 49 6 42 -2 40 -11 34 -20 35 -25 27 -34 18 -35 12 -19 14 -11 9 1 10 5 0 5 -9 4 -16 11Z',
  'M-168 65L-156 72 -139 69 -117 70 -97 75 -74 72 -80 64 -95 60 -82 53 -67 60 -55 51 -69 45 -75 36 -81 25 -84 31 -96 28 -96 19 -87 21 -83 12 -76 8 -84 9 -94 16 -105 20 -116 31 -125 42 -123 51 -140 60 -153 59 -165 55Z',
  'M-80 9L-70 12 -55 5 -49 0 -35 -6 -40 -20 -53 -32 -64 -42 -66 -55 -74 -51 -72 -35 -70 -20 -81 -6Z',
  'M-73 79L-50 84 -17 81 -24 70 -45 59 -55 65Z',
  'M113 -22L122 -17 131 -12 138 -17 143 -10 153 -26 149 -37 141 -39 132 -32 116 -35Z',
  'M95 6L106 -6 114 -8 106 -8Z M109 1L117 7 119 -3 112 -4Z M132 -2L143 -3 151 -10 140 -8Z',
  'M130 32L139 36 142 42 140 35Z M140 42L142 46 146 44Z M120 18L123 19 126 6 122 9Z',
  'M48 -12L50 -17 46 -26 44 -23Z M-6 58L1 51 -5 50Z M-10 55L-6 54 -9 51Z M166 -46L177 -37 173 -44Z'
].join(' '))

export function globe(el) {
  const canvas = document.createElement('canvas')
  canvas.style.cssText = 'display:block;width:100%;height:100%;pointer-events:none'
  canvas.setAttribute('aria-hidden','true')
  el.append(canvas)
  const c = canvas.getContext('2d')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const {sin,cos,PI} = Math, tau = 2*PI, rad = PI/180
  const dots = []
  for (let lat = -76; lat < 84; lat += 1.65) {
    const r = cos(lat*rad)
    const count = Math.round(218*r)
    for (let i=0; i<count; i++) {
      const lon = i*360/count-180
      if (c.isPointInPath(land,lon,lat))
        dots.push([r*sin(lon*rad),sin(lat*rad),r*cos(lon*rad)])
    }
  }
  function circle(x,y,r,fill) {
    c.beginPath()
    c.arc(x,y,r,0,tau)
    c.fillStyle = fill
    c.fill()
  }
  function orbit(angle,phase,front) {
    c.save()
    c.rotate(angle)
    c.strokeStyle = front ? '#ffffffee' : '#b08ef692'
    c.lineWidth = 1.5
    c.beginPath()
    c.ellipse(0,0,477,139,0,front?0:PI,front?PI:tau)
    c.stroke()
    if ((sin(phase)>0)===front) {
      const x=477*cos(phase), y=139*sin(phase)
      circle(x,y,17,'#ff92cd44')
      circle(x,y,9,'#fc70b4')
      circle(x-2,y-2,4,'white')
    }
    c.restore()
  }
  // 그라데이션은 1000×1000 논리 좌표(setTransform으로 크기 맞춤)라 크기와 무관 → 한 번만 만든다(RESP-PERF P2-3: 매 프레임 2개씩 새로 만들던 것)
  const sea = c.createRadialGradient(-140,-165,10,0,0,365)
  sea.addColorStop(0,'#fffbff')
  sea.addColorStop(.68,'#f7e6ff')
  sea.addColorStop(.94,'#dfcaff')
  sea.addColorStop(1,'#fffaff')
  const ink = c.createLinearGradient(-260,-245,200,270)
  ink.addColorStop(0,'#ff72ad')
  ink.addColorStop(.54,'#be66e7')
  ink.addColorStop(1,'#7852e3')
  const start = performance.now()
  // 폭은 ResizeObserver 콜백(레이아웃이 끝난 시점)에서만 읽어 둔다 — 매 프레임 clientWidth를 읽으면 강제 스타일 계산이 났다
  let frame, last = -100, visible = true, cw = el.clientWidth
  function draw(now) {
    if (!el.isConnected || !canvas.isConnected) {
      resize.disconnect()
      observer.disconnect()
      reduced.removeEventListener('change',restart)
      return
    }
    if (!visible) return
    if (!reduced.matches) frame = requestAnimationFrame(draw)
    if (now-last < 32) return
    last = now
    const t = reduced.matches ? 0 : (now-start)/1000
    const size = Math.min(1800,Math.round(cw*Math.min(2,devicePixelRatio)))   // DPR 상한 2(젤리 U·푸터와 같은 규칙, MOBILE-OPT-PERF P2-1): 3x 폰 771²→514², 채우기 −56%
    if (!size) return
    if (canvas.width !== size) canvas.width = canvas.height = size
    c.setTransform(size/1000,0,0,size/1000,size/2,size/2)
    c.clearRect(-500,-500,1000,1000)
    orbit(-.38,t*.62+.7,false)
    orbit(.63,3.5-t*.45,false)
    circle(0,0,365,sea)
    const a = 109*rad+t*.105, s = sin(a), k = cos(a)
    c.save()
    c.rotate(-.19)
    c.fillStyle = ink
    c.beginPath()
    for (const [u,v,w] of dots) {
      const z = w*k+u*s
      const depth = z*.94+v*.341
      if (depth<=0) continue
      const x = 361*(u*k-w*s), y = 361*(z*.341-v*.94)
      const radius = 1.35+2.45*Math.sqrt(depth)
      c.moveTo(x+radius,y)
      c.arc(x,y,radius,0,tau)
    }
    c.fill()
    c.restore()
    orbit(-.38,t*.62+.7,true)
    orbit(.63,3.5-t*.45,true)
    for(let i=0;i<9;i++) {
      const a=i*2.4+.19, r=410+45*sin(i*8)
      c.save()
      c.translate(r*cos(a),r*sin(a))
      const scale=10+6*sin(i*9+t*1.6)
      c.scale(scale,scale)
      c.fillStyle=i%2?'#a27af4':'#fe85ba'
      c.beginPath()
      c.moveTo(0,-1.45)
      for(let j=0;j<4;j++) {
        c.quadraticCurveTo(0,0,1.45,0)
        c.rotate(PI/2)
      }
      c.fill()
      c.restore()
    }
  }
  function restart() {
    cancelAnimationFrame(frame)
    last = -100
    frame = requestAnimationFrame(draw)
  }
  const resize = new ResizeObserver(()=>{ cw = el.clientWidth; restart() })
  const observer = new IntersectionObserver(([entry])=>{
    visible = entry.isIntersecting
    restart()
  })
  reduced.addEventListener('change',restart)
  resize.observe(el)
  observer.observe(el)
  restart()
}