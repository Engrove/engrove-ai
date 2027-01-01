// Three projections of a trefoil, cut into elliptical cross sections.
const poses = [
  [.26, .36, -.31, .58, 376, 1.35, .15],
  [.30, .14, -.34, .64, 330, 1.35, .14],
  [-.44, .27, -.62, .57, 365, 1.35, .16]
]
const { cos, sin, hypot, min, max, atan2, PI } = Math
const rot = (x, y, a) => [cos(a)*x - sin(a)*y, sin(a)*x + cos(a)*y]
const fmt = x => +x.toFixed(5)

export function generateHero(index = 0) {
  const view = (index % poses.length + poses.length) % poses.length
  const [a, b, c, radius, count, depth, taper] = poses[view]
  function point(t) {
    const r = 2 + .83*cos(3*t)
    let [x, y] = view === 1
      ? [sin(t) + 2*sin(2*t), cos(t) - 2*cos(2*t)]
      : [r*cos(2*t), r*sin(2*t)]
    let z = -depth*sin(3*t)
    ;[y, z] = rot(y, z, a)
    ;[x, z] = rot(x, z, b)
    return [...rot(x, y, c), z]
  }

  const xs = [], ys = []
  const rings = Array.from({length: count}, (_, i) => {
    const t = 2*PI*i/count
    const [x,y,z] = point(t)
    const prev = point(t - .0001)
    const [dx,dy,dz] = point(t + .0001).map((v,j) => v - prev[j])
    const r = radius*(1 + taper*z)
    const u = dx*r/hypot(dx,dy), v = dy*r/hypot(dx,dy)
    const s = dz/hypot(dx,dy,dz)
    const w = hypot(v,u*s), h = hypot(u,v*s)
    xs.push(x-w, x+w)
    ys.push(y-h, y+h)
    // Only the camera-facing half of each ring is visible.
    const axes = [r, Math.abs(r*s), atan2(u,-v)*180/PI].map(fmt).join(' ')
    const arc = sign => {
      const px = v*sign, py = u*sign
      return `${fmt(x-px)} ${fmt(y+py)}A${axes} 0 ${Number(s*sign>0)} ${fmt(x+px)} ${fmt(y-py)}`
    }
    return {z, head: arc(1), tail: arc(-1)}
  })

  const sx = 996/(max(...xs)-min(...xs)), sy = 736/(max(...ys)-min(...ys))
  const transform = `translate(${fmt(42-sx*min(...xs))} ${fmt(32-sy*min(...ys))}) scale(${fmt(sx)} ${fmt(sy)})`
  const paths = rings.map(({z,head},i) => {
    const prev = rings[(i+count-1)%count]
    const depth = (z+prev.z)/2
    const light = max(0, min(1, .50+depth*.235))
    const color = [234+21*light, 56+31*light, 7+34*light]
      .map(x => Math.round(x).toString(16).padStart(2,'0')).join('')
    const width = fmt((1.5+1.5*(1-light)**2)/Math.sqrt(sx*sy))
    return {depth, svg: `<path fill="#${color}" stroke-width="${width}" d="M${head}L${prev.tail}Z"/>`}
  })
  const body = paths.sort((p,q) => p.depth-q.depth).map(p => p.svg).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 800"><g transform="${transform}" stroke="#141414" stroke-linejoin="round">${body}</g></svg>`
}
