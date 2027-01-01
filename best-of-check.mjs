import assert from 'node:assert/strict'
import {assess, base, briefTestWins, findsBetter, gain, grid, running, spread, winningScore} from './best-of.js'

const near = (actual, expected, tolerance = 1e-9) => assert(Math.abs(actual - expected) < tolerance, `${actual} is not ${expected}`)

// 1. Add up every possible outcome for small tests. This shares no formula with best-of.js.
function* answers(count) {
  for (let code = 0; code < 2 ** count; code++) yield Array.from({length: count}, (_, i) => code >> i & 1)
}
function enumerate(lengths, rates) {
  let top = 0, first = 0
  for (const sheet of answers(lengths.reduce((a, b) => a + b))) {
    let chance = 1, at = 0
    const scores = lengths.map((length, i) => {
      let right = 0
      for (let q = 0; q < length; q++) { const ok = sheet[at++]; right += ok; chance *= ok ? rates[i] : 1 - rates[i] }
      return right / length
    })
    const best = Math.max(...scores)
    top += chance * best
    if (scores[0] === best) first += chance / scores.filter(s => s === best).length
  }
  return {top, first}
}
for (const [prompts, questions] of [[1, 5], [2, 5], [3, 4], [4, 4], [5, 3]]) {
  const lengths = Array(prompts).fill(questions)
  near(winningScore({prompts, questions}), enumerate(lengths, lengths.map(() => base)).top)
  near(findsBetter({prompts, questions}), enumerate(lengths, lengths.map((_, i) => i ? base : base + gain)).first)
}
near(briefTestWins({prompts: 3, few: 2, many: 6}), enumerate([2, 6, 6], [base, base, base]).first)
near(briefTestWins({prompts: 3, few: 4, many: 6}), enumerate([4, 6, 6], [base, base, base]).first)
near(spread(400, base).reduce((a, b) => a + b), 1)

// 2. The numbers printed in the note and on the lab page.
const pct = x => Number((100 * x).toFixed(1))
const headline = assess({prompts: 20, questions: 100, contested: 1})
assert.deepEqual([headline.reported, headline.findsWithAll, headline.findsWithHalf].map(pct), [78.3, 65.3, 41.3])
assert.deepEqual([50, 100, 200, 400].map(questions => pct(winningScore({prompts: 20, questions}))), [81.6, 78.3, 75.9, 74.2])
assert.equal(pct(winningScore({prompts: 20, questions: 100, contested: 0.4})), 75.2)
assert.deepEqual([pct(briefTestWins({prompts: 20, few: 20, many: 20})), pct(briefTestWins({prompts: 20, few: 20, many: 200}))], [5, 29.1])

const single = running(spread(100, base))[76]
assert.deepEqual([1 - single, 1 - single ** 20].map(pct), [7.6, 79.2])
{
  // One prompt at 80% among nineteen at 70%. How far above its true rate does the winner score?
  const rest = running(spread(100, base)), better = running(spread(100, base + gain))
  const reported = rest.slice(0, 100).reduce((sum, x, m) => sum + 1 - x ** 19 * better[m], 0) / 100
  assert.equal(pct(reported - base - gain * headline.findsWithAll), 4.6)
}
assert.equal(pct(Math.sqrt(base * (1 - base) / 50)), 6.5)
// How often does the briefly tested prompt come last? Swap right and wrong answers and ask who wins.
assert(briefTestWins({prompts: 20, few: 20, many: 200, rate: 1 - base}) > 0.25)

// 3. Properties that should hold for every setting offered on the page.
for (const row of grid()) {
  for (const p of [row.reported, row.fresh, row.findsWithAll, row.findsWithHalf]) assert(p >= 0 && p <= 1)
  if (row.prompts === 1) assert.deepEqual([row.reported, row.findsWithAll, row.findsWithHalf], [base, 1, 1])
  else assert(row.reported > base)
  assert(row.prompts === 1 ? row.findsWithAll > 1 - 1e-9 : row.findsWithAll > row.findsWithHalf)
}
console.log('Best-of-many odds match full enumeration of', 'small tests and', grid().length, 'published settings')
