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
import {readdirSync, existsSync} from 'node:fs'

// Every published run.mjs must execute, including newly added examples.
export const exampleOutput = new Map()
for (const name of readdirSync('examples').sort()) {
  const file = 'examples/' + name + '/run.mjs'
  if (!existsSync(file)) continue
  const args = name === 'when-rank-fusion-flips' ? ['--check'] : []
  const output = execFileSync(process.execPath, [file, ...args], {encoding:'utf8'})
  exampleOutput.set(name, output.trimEnd())
  console.log('Verified', file)
}
for(const file of ['test.mjs','snapshot-test.mjs']){
  execFileSync(process.execPath,['examples/lea/'+file],{stdio:'inherit'})
}
import './replay-check.mjs'
import './format-parity-check.mjs'
import './best-of-check.mjs'

import {headings,checkReport} from './research.mjs'
const report = {category:'Research', sections:headings.map(heading=>({heading, paragraphs:['Exploratory']})), references:[{url:'https://example.org/'}]}
checkReport(report)
for(const section of report.sections) {
  assert.throws(()=>checkReport({...report,sections:report.sections.filter(s=>s!==section)}))
  assert.throws(()=>checkReport({...report,sections:[...report.sections,section]}))
}
assert.throws(()=>checkReport({...report,references:[]}))
assert.throws(()=>checkReport({...report,sections:report.sections.map(s=>({...s,paragraphs:['Pending']}))}))


// Second readings of published work, each with its own method.
import './reviews/timetable-crossings.mjs'
import './reviews/lea-small-plans.mjs'

import './topics-check.mjs'
import './reality-check.mjs'
import './chronology-check.mjs'
import './context-check.mjs'
import './article-response-check.mjs'
import './blank-check.mjs'
import './trefoil-check.mjs'
import './take-check.mjs'
import './discovery-rules-check.mjs'
import './claim-check.mjs'
