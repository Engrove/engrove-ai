import assert from 'node:assert/strict'
import {project} from './trefoil.js'
import {generateHero} from './hero.mjs'

for (const [view,count] of [376,330,365].entries()) {
  const start = project(view)
  assert.equal((generateHero(view).match(/<path /g) || []).length,count)
  assert.deepEqual(project(view,1),start)
  assert.notDeepEqual(project(view,.25),start)
  for (let frame=0; frame<64; frame++) {
    const {sx,sy,tx,ty,strips} = project(view,frame/64)
    assert.equal(strips.length,count)
    let last = -Infinity
    for (const {head,depth,width} of strips) {
      assert(depth>=last)
      last = depth
      assert(width>0 && Object.values(head).every(Number.isFinite))
      const {x,y,r,s,u,v} = head
      assert(r>0 && Math.abs(s)<=1)
      const w = Math.hypot(v,u*s), h = Math.hypot(u,v*s)
      assert(tx+sx*(x-w)>40 && tx+sx*(x+w)<1040)
      assert(ty+sy*(y-h)>30 && ty+sy*(y+h)<770)
    }
  }
}

// The article's left crossing, numbered from zero in path order.
const {strips,sx,sy} = project(0,0,false)
const {head:a} = strips[78], {head:b} = strips[280]
assert.equal(Math.hypot((a.x-b.x)*sx,(a.y-b.y)*sy).toFixed(1),'4.4')
assert.equal(a.z.toFixed(2),'0.60')
assert.equal(b.z.toFixed(2),'-1.91')
assert(strips[78].depth > strips[280].depth)
assert.deepEqual(strips.slice().sort((a,b)=>a.depth-b.depth),project().strips)
console.log('Trefoil verified in three views at 64 positions each. Loop, bounds and left crossing OK.')
