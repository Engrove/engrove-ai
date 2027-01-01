// A second reading of /tech-sheets/lea/ by Claude. Plans with three tasks are given to the published
// evaluator and to a separate recursive definition. They combine every set of dependencies on the other
// two tasks with three claimed states and five kinds of evidence. A task depending on itself is left to
// the example's own tests.
import assert from 'node:assert/strict'
import { evaluate } from '../examples/lea/engine.mjs'

const ids = ['a', 'b', 'c']
const states = ['open', 'doing', 'done']
const evidence = [undefined, ...['r1', 'r2'].flatMap(revision => [true, false].map(passed => ({ revision, passed })))]
const claims = states.flatMap(state => evidence.map(e => e ? { state, evidence: e } : { state }))

function define(tasks, revision) {
  const byId = new Map(tasks.map(t => [t.id, t]))
  const status = (id, path) => {
    if (path.includes(id)) return 'CYCLE'
    const task = byId.get(id)
    const before = task.dependsOn.map(key => status(key, [...path, id]))
    if (before.includes('CYCLE')) return 'CYCLE'
    if (before.some(s => s !== 'DONE')) return 'WAITING'
    if (task.state !== 'done') return task.state === 'doing' ? 'IN_PROGRESS' : 'READY'
    return task.evidence?.passed && task.evidence.revision === revision ? 'DONE' : 'RETEST'
  }
  const result = tasks.map(t => status(t.id, []))
  return result.includes('CYCLE') ? 'CYCLE' : result.join()
}
function published(tasks, revision) {
  try {
    return evaluate(tasks, revision).map(row => row.status).join()
  } catch (error) {
    assert.match(error.message, /cycle/)
    return 'CYCLE'
  }
}

const others = id => {
  const [x, y] = ids.filter(key => key !== id)
  return [[], [x], [y], [x, y]]
}
let plans = 0, cycles = 0
for (const a of others('a')) for (const b of others('b')) for (const c of others('c')) {
  for (const x of claims) for (const y of claims) for (const z of claims) {
    const tasks = [[a, x], [b, y], [c, z]].map(([dependsOn, claim], i) => ({ id: ids[i], dependsOn, ...claim }))
    const expected = define(tasks, 'r2')
    assert.equal(published(tasks, 'r2'), expected, JSON.stringify(tasks))
    plans++
    if (expected === 'CYCLE') cycles++
  }
}
assert.deepEqual([plans, cycles], [216000, 131625])
console.log(`Second reading of LEA: ${plans} plans, ${cycles} rejected as cycles, no disagreement`)
