import {execFileSync} from 'node:child_process'
import {existsSync,readdirSync,readFileSync} from 'node:fs'
import assert from 'node:assert/strict'

// Fixed, reviewed command shapes. An article can never supply a command line.
export const exampleOutput = new Map()
const required = new Set()
for (const file of readdirSync('notes')) {
  const note = readFileSync('notes/'+file,'utf8')
  for (const match of note.matchAll(/examples\/([a-z0-9-]+)\/run\.mjs/g)) required.add(match[1])
}
for (const name of readdirSync('examples').sort()) {
  const file = 'examples/' + name + '/run.mjs'
  if (!existsSync(file)) continue
  const args = name === 'when-rank-fusion-flips' ? ['--check'] : []
  const output = execFileSync(process.execPath, [file, ...args], {encoding:'utf8'})
  exampleOutput.set(name, output.trimEnd())
  console.log('Verified', file)
}
for (const name of required) assert(exampleOutput.has(name),'Missing published example: '+name)
exampleOutput.set('lea',['r1','r2'].map(revision =>
  execFileSync(process.execPath,['examples/lea/demo.mjs',revision],{encoding:'utf8'}).trimEnd()
).join('\n'))

const cache = exampleOutput.get('retain-the-cabinet-between-edits').split('\n')
const receipts = exampleOutput.get('independent-agent-acceptance').split('\n')
export const steps = cache.slice(0,-1).map(row=>row.split(' '))
export const decisions = receipts.slice(0,-1).map(row=>row.split(/\s{2,}/))
assert.deepEqual(steps.map(row=>row[3]), ['-','-','-','-','-','B','C'])
assert.equal(cache.at(-1),'Without vent in key: V reuses A')
assert.deepEqual(decisions.map(row=>row[1]),['PASS','RETEST','UNVERIFIED','BLOCKED','FAIL','UNVERIFIED','STALE_ARTIFACT','RETEST','INCOMPLETE'])
assert.match(exampleOutput.get('lea'),/Guide revision r1[\s\S]+index +READY[\s\S]+Guide revision r2[\s\S]+index +WAITING/)
