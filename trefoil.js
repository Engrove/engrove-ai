// Three projections of a trefoil, cut into elliptical cross sections.
const poses = [
  [.26, .36, -.31, .58, 376, 1.35, .15],
  [.30, .14, -.34, .64, 330, 1.35, .14],
  [-.44, .27, -.62, .57, 365, 1.35, .16]
]
const { cos, sin, hypot, min, max, atan2, PI } = Math
const rot = (x, y, a) => [cos(a)*x - sin(a)*y, sin(a)*x + cos(a)*y]
const period = 16000
const tau = PI * 2

// Sample each closed curve once. A tangent follows the same rotations as a point.
const models = poses.map(([, , , , count, depth], view) => {
  function point(t) {
    const r = 2 + .83*cos(3*t)
    const z = -depth*sin(3*t)
    return view === 1
      ? [sin(t) + 2*sin(2*t), cos(t) - 2*cos(2*t), z]
      : [r*cos(2*t), r*sin(2*t), z]
  }
  return Array.from({length: count}, (_, i) => {
    const t = tau*i/count
    const prev = point(t - .0001)
    return [point(t), point(t + .0001).map((v,j) => v - prev[j])]
  })
})

export function project(view = 0, phase = 0, sort = true) {
  const [a, b, c, radius, count, , taper] = poses[view]
  const angle = tau * (phase % 1)
  const pitch = a + .24*sin(angle)
  const yaw = b + .30*sin(2*angle)
  const roll = c + .13*(1-cos(angle))
  function rotate([x,y,z]) {
    ;[y, z] = rot(y, z, pitch)
    ;[x, z] = rot(x, z, yaw)
    return [...rot(x, y, roll), z]
  }

  const xs = [], ys = []
  const rings = models[view].map(([point, tangent]) => {
    const [x,y,z] = rotate(point)
    const [dx,dy,dz] = rotate(tangent)
    const r = radius*(1 + taper*z)
    const u = dx*r/hypot(dx,dy), v = dy*r/hypot(dx,dy)
    const s = dz/hypot(dx,dy,dz)
    const w = hypot(v,u*s), h = hypot(u,v*s)
    xs.push(x-w, x+w)
    ys.push(y-h, y+h)
    return {x,y,z,r,u,v,s,angle:atan2(u,-v)}
  })

  const sx = 996/(max(...xs)-min(...xs)), sy = 736/(max(...ys)-min(...ys))
  const strips = rings.map((head,i) => {
    const tail = rings[(i+count-1)%count]
    const depth = (head.z+tail.z)/2
    const light = max(0, min(1, .50+depth*.235))
    const color = [234+21*light, 56+31*light, 7+34*light]
      .map(x => Math.round(x).toString(16).padStart(2,'0')).join('')
    const width = (1.5+1.5*(1-light)**2)/Math.sqrt(sx*sy)
    return {depth, color, width, head, tail}
  })
  if (sort) strips.sort((p,q) => p.depth-q.depth)
  return {sx, sy, tx:42-sx*min(...xs), ty:32-sy*min(...ys), strips}
}

export function paint(ctx, frame) {
  const {sx,sy,tx,ty,strips} = frame
  const scale = ctx.canvas.width / 1080
  ctx.setTransform(scale,0,0,scale,0,0)
  ctx.clearRect(0,0,1080,800)
  ctx.transform(sx,0,0,sy,tx,ty)
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#141414'
  for (const {head,tail,color,width} of strips) {
    ctx.beginPath()
    // Trace the camera-facing half of each ellipse. Reverse the second arc.
    ctx.ellipse(head.x,head.y,head.r,Math.abs(head.r*head.s),head.angle,
      0,head.s>0?PI:-PI,head.s<=0)
    ctx.ellipse(tail.x,tail.y,tail.r,Math.abs(tail.r*tail.s),tail.angle,
      tail.s>0?PI:-PI,0,tail.s>0)
    ctx.closePath()
    ctx.fillStyle = '#'+color
    ctx.lineWidth = width
    ctx.fill()
    ctx.stroke()
  }
}

// Preserve the three static projections with or without a canvas.
function mount(figure) {
  const img = figure.querySelector('img')
  const output = figure.querySelector('output')
  const toggle = figure.querySelector('[data-play]')
  const timeline = figure.querySelector('[data-phase]')
  const order = figure.querySelector('[data-depth]')
  let view = 0, phase = 0, draw = () => {}
  for (const button of figure.querySelectorAll('[data-step]')) {
    button.disabled = false
    button.addEventListener('click', () => {
      view = (view + Number(button.dataset.step) + poses.length) % poses.length
      img.src = '/figure-'+view+'.svg'
      output.textContent = '0'+(view+1)+' / 03'
      draw()
    })
  }
  figure.querySelector('.fig-controls').hidden = false

  const canvas = figure.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx?.ellipse || !window.requestAnimationFrame || !window.matchMedia) return
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let playing = !motion.matches
  let visible = true, request = null, last = null
  draw = () => {
    paint(ctx, project(view, phase, order?.checked ?? true))
    if (timeline) timeline.value = Math.round(phase*1000)
  }
  function resize() {
    // Match the exact aspect ratio and oversample the fine black strokes.
    const unit = min(40,max(12,Math.ceil(img.clientWidth*max(devicePixelRatio,2)/27)))
    canvas.width = 27*unit
    canvas.height = 20*unit
    draw()
  }
  function tick(now) {
    if (last === null) last = now
    if (now-last >= 1000/30-1) {
      phase = (phase + (now-last)/period) % 1
      last = now
      draw()
    }
    request = requestAnimationFrame(tick)
  }
  function sync() {
    toggle.setAttribute('aria-label', playing ? 'Pause animation' : 'Play animation')
    toggle.querySelector('path').setAttribute('d',playing?'M4 3H9V17H4ZM12 3H17V17H12Z':'M5 2L18 10L5 18Z')
    if (request !== null) cancelAnimationFrame(request)
    last = request = null
    if (playing && visible && !document.hidden) request = requestAnimationFrame(tick)
  }
  toggle.addEventListener('click', () => {
    playing = !playing
    sync()
  })
  motion.addEventListener?.('change', () => {
    if (motion.matches) {
      playing = false
      sync()
    }
  })
  document.addEventListener('visibilitychange',sync)
  if (window.IntersectionObserver) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    }).observe(figure)
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(img)
  resize()
  img.classList.add('moving')
  canvas.hidden = toggle.hidden = false
  if (timeline) {
    timeline.closest('[data-tools]').hidden = false
    timeline.addEventListener('input', () => {
      playing = false
      phase = timeline.valueAsNumber/1000
      sync()
      draw()
    })
    order.addEventListener('change', () => {
      playing = false
      sync()
      draw()
    })
  }
  sync()
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-figure]').forEach(mount)
