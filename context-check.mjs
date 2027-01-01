// Run with node context-check.mjs. All names and kite assignments are fictional.
import assert from 'node:assert/strict'

const flyers = ['Ada', 'Bo', 'Noor']
const colours = ['blue', 'green', 'red']
const portraits = []
for (const Ada of colours)
  for (const Bo of colours)
    for (const Noor of colours) portraits.push({Ada, Bo, Noor})
const together = portraits.filter(row => new Set(Object.values(row)).size === 3)

// All rows share the two sorted lists. Only the retained pairs can distinguish them.
function count(rows, retained, questions = flyers) {
  let settled = 0
  for (const actual of rows) {
    const possible = rows.filter(candidate =>
      retained.every(name => candidate[name] === actual[name]))
    for (const name of questions) {
      const answers = new Set(possible.map(row => row[name]))
      if (answers.size === 1) settled++
    }
  }
  return [settled, rows.length * questions.length]
}

assert.equal(together.length, 6)
assert.equal(portraits.length, 27)
const cases = [
  ['Group, lists alone', together, [], flyers, [0, 18]],
  ['Group, keep Ada', together, ['Ada'], flyers, [6, 18]],
  ['Group, keep Ada and Bo', together, ['Ada', 'Bo'], flyers, [18, 18]],
  ['Ask about Noor, keep Ada', together, ['Ada'], ['Noor'], [0, 6]],
  ['Ask about Noor, keep Noor', together, ['Noor'], ['Noor'], [6, 6]],
  ['Portraits, ask about Noor, keep Ada and Bo', portraits, ['Ada', 'Bo'], ['Noor'], [0, 27]],
  ['Portraits, keep every pair', portraits, flyers, flyers, [81, 81]]
]
for (const [label, rows, kept, questions, expected] of cases) {
  const result = count(rows, kept, questions)
  assert.deepEqual(result, expected, label)
  console.log('Context |', label, result.join('/'), 'answerable')
}
