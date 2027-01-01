// Seven invented visits. Run with node blank-check.mjs (Node.js 22).
// A complete list names every species the observer identified on the visit.
// A selective list can also supply a positive, but a blank leaves an unknown.
import assert from 'node:assert/strict'

const willow = [
  {complete: true,  birds: ['cuckoo', 'magpie']},
  {complete: true,  birds: ['magpie']},
  {complete: false, birds: ['blackbird']},
  {complete: false, birds: ['mallard']}
]
const flint = [
  {complete: true, birds: ['cuckoo']},
  {complete: true, birds: ['blackbird']},
  {complete: true, birds: ['mallard']}
]

const mentioned = visit => visit.birds.includes('cuckoo')
function identification(visit) {
  if (mentioned(visit)) return 1
  if (visit.complete === true) return 0
  if (typeof visit.confirmed === 'boolean') return Number(visit.confirmed)
  return null
}
const share = visits => visits.length ? visits.filter(mentioned).length / visits.length : null
const complete = visits => visits.filter(v => v.complete === true)

// Enumerate possible counts. A blank selective list branches into two cases.
// This is a tiny logic exercise. The branches carry no probability weights.
function possibleShares(visits) {
  if (!visits.length) return []
  let totals = [0]
  for (const visit of visits) {
    const value = identification(visit)
    const options = value === null ? [0, 1] : [value]
    totals = totals.flatMap(n => options.map(d => n + d))
  }
  return totals.map(n => n / visits.length)
}

assert.equal(willow.length + flint.length, 7)
assert.equal([...willow, ...flint].filter(mentioned).length, 2)
assert.deepEqual([share(willow), share(flint)], [1/4, 1/3])
assert.deepEqual([share(complete(willow)), share(complete(flint))], [1/2, 1/3])
assert.deepEqual(willow.map(identification), [1, 0, null, null])
assert.deepEqual(possibleShares(flint), [1/3])
assert.deepEqual(possibleShares(willow), [1/4, 1/2, 1/2, 3/4])

// Fix one photographer's answer and let the other vary.
const fixed = answer => willow.map((visit, i) => i === 2 ? {...visit, confirmed: answer} : visit)
assert.equal(share(fixed(true)), share(willow))
assert.equal(complete(fixed(true)).length, 2)
const [flintShare] = possibleShares(flint)
const ahead = value => value > flintShare
assert.deepEqual(possibleShares(fixed(true)).map(ahead), [true, true])
assert.deepEqual(possibleShares(fixed(false)).map(ahead), [false, true])

// Reporting a bird on a selective list still establishes an identification.
assert.equal(identification({complete: false, birds: ['cuckoo']}), 1)
assert.equal(identification({birds: []}), null)
assert.equal(share(complete(willow.slice(2))), null)
assert.deepEqual(possibleShares([]), [])
const hideLabels = visit => ({birds: visit.birds})
for (const visits of [willow, flint]) {
  const hidden = visits.map(hideLabels)
  assert.equal(share(hidden), share(visits))
  assert.equal(share(complete(hidden)), null)
  assert.ok(possibleShares(hidden).includes(1))
}

console.log('Reports on all lists: Willow 1/4, Flint 1/3.')
console.log('Reports on complete lists: Willow 1/2, Flint 1/3.')
console.log('Identification shares compatible with the four pairs of answers:')
console.log('Willow', possibleShares(willow), 'Flint', flintShare)
