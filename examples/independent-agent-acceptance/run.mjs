// Standalone synthetic acceptance gate. No model or robot is involved.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const hash = text => createHash('sha256').update(text).digest('hex')
const candidate = 'synthetic artifact version 1'
const identity = hash(candidate)
const checks = ['motion','bounds','packaging']
// Contract fixtures model separate producer and reviewer receipts, not identities or signatures.
function gate({artifact, producer, reviewer}) {
  const sha = hash(artifact)
  if (producer.status !== 'finished') return 'INCOMPLETE'
  if (producer.sha !== sha) return 'STALE_ARTIFACT'
  if (!reviewer || reviewer.sha !== sha) return 'RETEST'
  if (reviewer.origin !== 'independent') return 'UNVERIFIED'
  if (reviewer.infrastructure !== 'ready') return 'BLOCKED'
  if (checks.some(c => reviewer.checks[c] === 'FAIL')) return 'FAIL'
  if (checks.some(c => reviewer.checks[c] !== 'PASS')) return 'UNVERIFIED'
  return 'PASS'
}
const producer = {status:'finished',sha:identity}
const reviewer = {origin:'independent',sha:identity,infrastructure:'ready',checks:{motion:'PASS',bounds:'PASS',packaging:'PASS'}}
const cases = [
  ['complete receipt',{artifact:candidate,producer,reviewer},'PASS'],
  ['producer only',{artifact:candidate,producer,reviewer:null},'RETEST'],
  ['self review',{artifact:candidate,producer,reviewer:{...reviewer,origin:'producer'}},'UNVERIFIED'],
  ['infrastructure failed',{artifact:candidate,producer,reviewer:{...reviewer,infrastructure:'failed',checks:{}}},'BLOCKED'],
  ['failing bounds',{artifact:candidate,producer,reviewer:{...reviewer,checks:{...reviewer.checks,bounds:'FAIL'}}},'FAIL'],
  ['unexecuted check',{artifact:candidate,producer,reviewer:{...reviewer,checks:{...reviewer.checks,bounds:'SKIP'}}},'UNVERIFIED'],
  ['changed artifact',{artifact:candidate+' edited',producer,reviewer},'STALE_ARTIFACT'],
  ['old review',{artifact:candidate,producer,reviewer:{...reviewer,sha:hash('old')}},'RETEST'],
  ['not finished',{artifact:candidate,producer:{...producer,status:'running'},reviewer},'INCOMPLETE']
]
for (const [name,input,expected] of cases) {
  const actual = gate(input)
  assert.equal(actual,expected,name)
  console.log(name.padEnd(24),actual)
}
console.log(cases.length+' / '+cases.length+' expected decisions verified')
