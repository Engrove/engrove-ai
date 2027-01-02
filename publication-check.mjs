import assert from 'node:assert/strict'
import {checkPublication,checkPublicText,verifyReview} from './publication.mjs'
const outcomes={gdpr:'clear',aiAct:'clear',nis2:'clear',confidentiality:'clear',rights:'clear'}
const record={digest:'fixture',date:'2027-01-02',scope:'Test only',outcomes}
verifyReview('test','fixture',record)
assert.throws(()=>verifyReview('test','changed',record))
assert.throws(()=>verifyReview('test','fixture',null))
for(const key of Object.keys(outcomes))for(const state of [null,'','pending','rejected','owner-needed']){
  assert.throws(()=>verifyReview('test','fixture',{...record,outcomes:{...outcomes,[key]:state}}))
}
checkPublicText('about/index.html','Independent journal')
for(const route of ['about/index.html','index.json','feed.xml']){
  assert.throws(()=>checkPublicText(route,'Publisher’s employer'))
}
assert.throws(()=>checkPublicText('feed.xml','mailto:'))
checkPublication()
