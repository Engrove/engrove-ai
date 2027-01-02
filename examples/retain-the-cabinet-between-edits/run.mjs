import assert from 'node:assert/strict'

// Fixed four-slot teaching case. The map iterates from oldest to newest.
function replay(keyOf) {
  const capacity = 4
  const cache = new Map()
  const disposed = []
  function visit(shape) {
    const key = keyOf(shape)
    const previous = cache.get(key)
    const assembly = previous ?? {shape}
    if (previous) cache.delete(key)
    cache.set(key, assembly)
    let evicted = null
    if (cache.size > capacity) {
      const oldest = cache.keys().next().value
      evicted = cache.get(oldest).shape
      cache.delete(oldest)
      disposed.push(evicted)
    }
    const type = previous ? 'hit' : evicted ? 'miss-evict' : 'miss'
    return {shape, type, evicted, assembly, order: [...cache.values()].map(item => item.shape)}
  }

  const steps = ['A', 'B', 'C', 'D', 'A', 'E', 'V'].map(visit)
  return {steps, disposed}
}

const shapes = {
  A: [240, 'none'], B: [241, 'none'], C: [242, 'none'],
  D: [243, 'none'], E: [244, 'none'], V: [240, '120x30']
}
const key = (shape, includeVent = true) => {
  const [width, vent] = shapes[shape]
  const box = 'closed|' + width + 'x320x240|wall18'
  return includeVent ? box + '|vent-' + vent : box
}

const {steps, disposed} = replay(key)
assert.deepEqual(steps.map(s => s.type), ['miss','miss','miss','miss','hit','miss-evict','miss-evict'])
assert.deepEqual(steps.map(s => s.order.join('')), ['A','AB','ABC','ABCD','BCDA','CDAE','DAEV'])
assert.equal(steps[4].assembly, steps[0].assembly)
assert.notEqual(steps[6].assembly, steps[0].assembly)
assert.deepEqual(steps.map(s => s.evicted).filter(Boolean), ['B', 'C'])
assert.deepEqual(disposed, ['B', 'C'])

// A real negative control. Drop the vent and observe the wrong object return.
const broken = replay(shape => key(shape, false))
assert.equal(broken.steps[6].type, 'hit')
assert.equal(broken.steps[6].assembly, broken.steps[0].assembly)
assert.deepEqual(broken.disposed, ['B'])
for (const {shape, type, order, evicted} of steps) {
  console.log([shape, type, order.join(''), evicted ?? '-'].join(' '))
}
console.log('Without vent in key: V reuses A')
