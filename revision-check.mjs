import assert from 'node:assert/strict'

import {assess, enumerate} from './revision-rule.js'

const plan = {revision:'B', test:'list-articles', page:'/notes/'}
const run = {revision:'B', test:'list-articles', passed:true}
const live = {revision:'B', page:'/notes/', found:true}
assert.equal(assess({...plan,test:'   '},{...run,test:'   '},live),'Incomplete plan')
assert.equal(assess(plan,{...run,passed:undefined},live),'Retest')
const cases = [
  [plan, {...run, revision:'A'}, live, 'Retest'],
  [plan, {...run, test:'build-only'}, live, 'Retest'],
  [plan, {...run, passed:false}, live, 'Fix test failure'],
  [plan, run, {...live, revision:'A'}, 'Check deployment'],
  [plan, run, {...live, page:'/'}, 'Check reader view'],
  [plan, run, {...live, found:false}, 'Check reader view'],
  [plan, run, live, 'Observed'],
  [{...plan, page:''}, run, live, 'Incomplete plan']
]
for (const [p,r,l,want] of cases) assert.equal(assess(p,r,l),want)
console.log('Verified',cases.length,'synthetic revision checks')

const combinations=enumerate()
assert.equal(combinations.length,64)
assert.equal(new Set(combinations.map(x=>JSON.stringify([x.run,x.live]))).size,64)
assert.equal(combinations.filter(x=>x.testAlone).length,32)
for (const x of combinations) {
  const match=x.run.revision==='B' && x.run.test==='list-articles' && x.run.passed &&
    x.live.revision==='B' && x.live.page==='/notes/' && x.live.found
  assert.equal(x.assessment==='Observed',match)
}
assert.equal(combinations.filter(x=>x.assessment==='Observed').length,1)
console.log('64 synthetic combinations verified. 32 passing tests, 1 matching observation.')
