import assert from 'node:assert/strict'
import {results} from './take-log.js'

const ids = result => result.pages.map(page => page.map(row => row.id))
// Independently list every expected hit, including the replaced original.
// Sort a copy of all IDs. Keep repeated values so duplicates cannot hide.
const expected = [17,21,24,31]
const inventory = pages => pages.flat().sort((a,b)=>a-b)
const original = ids(results('original',false))
const fault = ids(results('date',false))
const repaired = ids(results('date',true))
assert.deepEqual(original,[[17,31],[24,21]])
assert.deepEqual(ids(results('original',true)),original)
assert.deepEqual(fault,[[31,24],[21]])
assert.deepEqual(repaired,[[31,24],[21,17]])
assert.deepEqual(fault[0],repaired[0])
assert.deepEqual(inventory(original),expected)
assert.deepEqual(inventory(repaired),expected)
assert.notDeepEqual(inventory(fault),expected)
assert.notDeepEqual(inventory([[31,24],[24,17]]),expected)
assert.notDeepEqual(inventory([[31,24],[21,170]]),expected)
for (const order of ['original','date']) {
  for (const repaired of [false,true]) {
    const result = results(order,repaired)
    assert.equal(result.pages.flat().length,result.total)
    assert.equal(result.pages.length,2)
  }
}
// Run the failing example on demand. A normal build verifies both outcomes.
if (process.argv.includes('--fault')) {
  assert.deepEqual(inventory(fault),expected,'Missing take 17 after sorting by date')
}
console.log('Take log OK. Both sorts return 17, 21, 24 and 31 after repair. The faulty sort loses 17.')
