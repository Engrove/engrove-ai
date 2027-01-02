import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {measurements,passes} from './claims.mjs'
import {probe,hz} from './challenges.js'

const result=measurements()
assert.deepEqual(result.original,{lexical:2,valid:6,total:6})
assert.deepEqual(result.conflict.map(r=>[r.id,r.chosen,r.decision,r.evidence.map(e=>e.id)]),[
  ['original','500 rows','500 rows',['E3']],
  ['missing','No answer','No evidence',[]],
  ['last','500 rows','Conflict',['E3','E4']],
  ['first','600 rows','Conflict',['E4','E3']],
  ['agree','500 rows','500 rows',['E3','E4']]
])
assert(result.conflict.every(r=>r.evidence.every(e=>e.score===3)))
assert.throws(()=>probe('unsupported'),RangeError)
const supported={answer:'500 rows',id:'E3'}, missing={answer:null,id:null}
const retired={answer:'100 rows',id:'E1'}
assert.deepEqual(result.paired,[
  {mode:'valid',responses:[supported,missing],pass:true},
  {mode:'lexical',responses:[retired,retired],pass:false}
])
for (const responses of [[missing,missing],[supported,supported],[{...supported,id:'E2'},missing]]) {
  assert.equal(passes(responses),false)
  console.log('Rejected pair',JSON.stringify(responses))
}
const {r3}=result
assert.deepEqual(r3.cases.map(r=>r.c),[10,12,13])
for(const row of r3.cases)assert(Math.abs(row.computedHz-row.referenceHz)<1e-6)
assert.equal(hz(16).toFixed(3),'8.275')
assert(Math.abs(hz(16)-r3.cases[2].referenceHz)>0.9)
assert(Math.abs(hz(16)/hz(13)-Math.sqrt(13/16))<1e-12)
assert.equal(Math.round((hz(13)-hz(16))/(r3.cases[2].withPivotHz-hz(13))),160)
for (const value of [0,-5,Infinity,NaN,null]) assert.throws(()=>hz(value),RangeError)
assert.deepEqual(result.revision,{total:64,pass:32,matching:1})
assert.deepEqual(result.earlierLook,{sequence:'DOT',records:true,served:'B',holds:true})
assert.deepEqual(result.rollback,{sequence:'TDOR',records:true,served:'A',holds:false})
assert.deepEqual(result.selection.map(r=>[r.questions,(100*r.expectedWinner).toFixed(1)]),[[50,'81.6'],[100,'78.3']])
assert.deepEqual(result.cabinetTrace.slice(-2),[['E','miss-evict','CDAE','B'],['V','miss-evict','DAEV','C']])
assert.match(result.ventControl,/V reuses A$/)
assert.equal(result.receiptDecisions.filter(([,status])=>status==='PASS').length,1)
assert.equal(result.receiptDecisions.length,9)
assert.deepEqual(result.leaRevisions.filter(s=>s.startsWith('index')).map(s=>s.split(/\s+/)[1]),['READY','WAITING'])
const evidence=JSON.parse(readFileSync('evidence.json','utf8'))
assert.equal(evidence['five-missing-turns'].evidence_status,'synthetic_fixture')
const read=slug=>JSON.parse(readFileSync('notes/'+slug+'.json','utf8')).sections.flatMap(s=>s.paragraphs).join(' ')
const prose=read('which-box-needs-fixing')
for (const c of [10,12,13,16])assert(prose.includes(hz(c).toFixed(3)))
assert(read('versioned-retrieval').includes('500 rows')&&read('versioned-retrieval').includes('600'))
console.log('Scoped results and negative controls passed',JSON.stringify(result))
