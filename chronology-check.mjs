import assert from 'node:assert/strict'
import {orderJournal,issueTime} from './chronology.mjs'
const row=(slug,title,date='2027-01-02')=>({slug,title,date})
const batch=(at,...names)=>({at,files:names.map(name=>'notes/'+name+'.json')})
const events=[
  batch('2027-01-01T21:59:00Z','z'),
  batch('2027-01-01T22:01:00Z','c','b'),
  batch('2027-01-02T09:00:00Z','a'),
  batch('2027-01-02T10:00:00Z','z'),
  batch('2027-01-03T08:30:00Z','z')
]
const rows=[{...row('z','Revised','2027-01-01'),updated:'2027-01-02'},row('b','Two'),row('a','New'),row('c','One')]
orderJournal(rows,events)
assert.deepEqual(rows.map(a=>a.slug),['a','c','b','z'])
assert.equal(rows.at(-1).journalAt,events[0].at)
assert.equal(rows.at(-1).modifiedAt,events[3].at)
assert.match(issueTime(rows[1],String),/2027-01-02 · 00:01/)
assert.equal(rows[1].journalAt,rows[2].journalAt)
const draft=row('d','Draft')
orderJournal([draft],[batch(draft.date,draft.slug)])
assert.equal(draft.journalAt,draft.date)
assert.throws(()=>orderJournal([draft],events),/Register/)
console.log('Journal order OK including same-day batches, Helsinki midnight, drafts and corrections')
