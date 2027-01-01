// Synthetic glTF-style rotation samples. Y is up. Angles in degrees.
import assert from 'node:assert/strict'
const rad = Math.PI / 180
const fps = 24, seconds = 9, frames = fps * seconds
const speed = 200
const wrap = d => ((d + 180) % 360 + 360) % 360 - 180
const indices = n => Array.from({length:n}, (_,i) => i)

function track(parts) {
  return indices(parts + 1).map(i => {
    const t = seconds * i / parts
    const a = speed * t * rad / 2
    return {t: Math.fround(t), q: [0, Math.fround(-Math.sin(a)), 0, Math.fround(Math.cos(a))]}
  })
}
// Recover clockwise phase of a +X mark for pure negative-Y rotation.
// For this one fixed axis, shortest-arc spherical interpolation reduces
// to linear interpolation of a signed angular difference under 180 degrees.
function phase([,y,,w]) {
  return -2 * Math.atan2(y,w) / rad
}
function sample(keys,t) {
  const i = keys.findIndex(k => k.t >= t)
  assert.ok(i >= 0)
  if (!i) return phase(keys[0].q)
  const a = keys[i-1], b = keys[i]
  const start = phase(a.q)
  const delta = wrap(phase(b.q) - start)
  assert.ok(Math.abs(delta) < 179.999, 'ambiguous half turn')
  return start + delta * (t-a.t)/(b.t-a.t)
}
function inspect(parts, count) {
  const keys = track(parts)
  const angles = indices(count).map(i => sample(keys,i/fps))
  const steps = angles.map((a,i) => wrap(angles[(i+1)%count]-a))
  const bad = steps.filter(d => Math.abs(d-speed/fps) > 0.0001).length
  const turns = steps.reduce((a,b) => a+b,0)/360
  const seam = steps.at(-1)
  console.log(keys.length, count, turns.toFixed(3), seam.toFixed(5), bad)
  return [Math.round(turns),bad]
}
console.log('keys frames turns seam_deg bad_steps')
assert.deepEqual(inspect(1,frames),[0,216])
assert.deepEqual(inspect(20,frames),[5,0])
assert.deepEqual(inspect(20,frames+1),[5,1])
assert.deepEqual(inspect(6,frames),[-1,216])
assert.throws(() => inspect(10,frames), /ambiguous half turn/)
