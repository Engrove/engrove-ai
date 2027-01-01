import assert from 'node:assert/strict'
import {run, benchmark, cases} from './experiment.js'

assert.deepEqual(benchmark(), {lexical: 2, valid: 6, total: 6})
assert.deepEqual(cases.map((_, i) => run(i).selected?.id), ['E3','E2',undefined,'E1','I1','I2'])
assert.deepEqual(cases.map((_, i) => run(i,'lexical').selected.id), ['E1','E1','E1','E1','I1','I1'])
const row = (i,id) => run(i).trace.find(r => r.id === id)
assert.equal(row(0,'E2').reason, 'Expired')
assert.equal(row(1,'E3').reason, 'Not yet active')
assert.equal(row(2,'Q1').reason, 'Different setting')
assert.equal(run(2).answer, null)
assert.equal(row(0,'E1').score, 6)
assert.equal(row(0,'E3').score, 3)
console.log('All six synthetic cases passed for both methods.')

import './revision-check.mjs'

// Exercise the published evaluator and the Git example on every verification run.
import {execFileSync} from 'node:child_process'
for(const file of ['test.mjs','snapshot-test.mjs']){
  execFileSync(process.execPath,['examples/lea/'+file],{stdio:'inherit'})
}
import './replay-check.mjs'
import './format-parity-check.mjs'
