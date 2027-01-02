import assert from 'node:assert/strict'
import {placeRevisions} from './history.mjs'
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

// An older gap once displaced the latest article only in a longer checkout.
const hash=n=>String(n).padStart(40,'0')
const rev=(n,label='source')=>[hash(n),1700000000+n,label].join('\t')
const saved=[{id:'one',sha:hash(1)},{id:'read',sha:null,reported:true},
  {id:'four',sha:hash(4),at:'2027-01-02'},{id:'six',sha:null,pr:6}]
const last=rev(6,'Latest case (#6)')
const lines=[rev(1),rev(2),rev(3),rev(4),rev(5),last]
const deep=placeRevisions(saved,lines)
assert.deepEqual(deep.map(e=>e.id),['one','read','revision-'+hash(2),'revision-'+hash(3),
  'four','revision-'+hash(5),'six'])
assert.equal(deep.at(-1).sha,hash(6))
assert.deepEqual(deep.at(-1),placeRevisions(saved,[last]).at(-1))
assert.equal(placeRevisions(saved,[...lines,rev(7)]).at(-1).sha,hash(7))
assert.deepEqual(placeRevisions(saved,[]),saved)
assert.equal(saved.at(-1).sha,null)
assert.equal(deep[4].at,'2027-01-02')
console.log('Update order OK with missing revisions, a review, a shallow checkout and a new head')
