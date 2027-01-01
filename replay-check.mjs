import assert from 'node:assert/strict'
import {assess,target} from './revision-rule.js'
import {compare,histories,replay,rules} from './replay-rule.js'

const accepts=Object.fromEntries(rules.map(r=>[r.id,r.accepts]))
// Printed first, so the counts are visible if you add an event or a rule and the expected values below no longer fit.
const report=compare(6)
console.table(Object.fromEntries(report.rules.map(r=>[r.id,{yes:r.accepted,wrong:r.wrong,missed:r.missed,'shortest wrong':r.wrongExample??'none'}])))

const all=[...histories(6)].map(history=>({history,state:replay(history)}))
assert.equal(all.length,55986)
// A second definition of the truth, read from the text of the history instead of by replaying it.
for(const {history,state} of all){
  const served=history.replace(/[^DR]/g,'').endsWith('D')
  const visible=history.split('S').length%2===1
  assert.equal(state.holds,served&&visible&&history.includes('T'),history)
}
assert.equal(report.holds,9084)
assert.deepEqual(report.rules.map(r=>[r.id,r.accepted,r.wrong,r.missed,r.wrongExample]),[
  ['test',50526,41442,0,'T'],
  ['records',6496,3566,6154,'XDO'],
  ['clean',3248,1154,6990,'TDOR'],
  ['ordered',1666,456,7874,'TDOR'],
  ['reread',2594,500,6990,'TDOS'],
  ['deploys',1940,346,7490,'TDOS'],
  ['counter',1535,0,7549,null],
  ['again',6300,0,2784,null]
])
const pick=test=>all.filter(({history,state})=>test(state,history)).map(x=>x.history)
// Requiring the look to follow the test blocks true answers as well as false ones.
const late=pick(s=>accepts.clean(s)&&!accepts.ordered(s)&&s.holds)
assert.deepEqual([late.length,late[0]],[884,'DOT'])
assert.equal(pick(s=>accepts.clean(s)&&!accepts.ordered(s)&&!s.holds).length,698)
// A clean checkout costs something too. A later edited run hides an earlier clean one.
const hiddenRun=pick(s=>accepts.records(s)&&!accepts.clean(s)&&s.holds)
assert.deepEqual([hiddenRun.length,hiddenRun[0]],[836,'TXDO'])
// Reading the served version again only removes false answers. What remains is the right version with the entry hidden.
assert.equal(pick(s=>accepts.clean(s)&&!accepts.reread(s)&&s.holds).length,0)
for(const id of ['reread','deploys'])assert(pick(s=>accepts[id](s)&&!s.holds).map(replay).every(s=>s.now.served==='B'&&!s.now.found))
// Counting every change has a price.
const again=pick(s=>accepts.reread(s)&&!accepts.counter(s)&&s.holds)
assert.deepEqual([again.length,again[0]],[559,'TDOD'])
// One more event, same zero.
const longer=compare(7)
assert.deepEqual([longer.total,longer.rules.find(r=>r.id==='counter').wrong,longer.rules.find(r=>r.id==='again').wrong],[335922,0,0])
// A moving name passes the comparison. The rule has to be given a fixed revision.
const head={revision:'HEAD'}
assert.equal(assess({...target,...head},{...head,test:target.test,passed:true},{...head,page:target.page,found:true}),'Observed')
console.log('Replayed',report.total,'synthetic histories.',report.rules.map(r=>r.id+' '+r.wrong).join(', '),'false assurances.')
