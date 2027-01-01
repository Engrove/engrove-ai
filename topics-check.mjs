import assert from 'node:assert/strict'
import {topicGuide} from './topics.mjs'
import {sheetGuide} from './tech.mjs'
import fs from 'node:fs'

const guide = JSON.parse(fs.readFileSync('topics.json','utf8'))
const notes = fs.readdirSync('notes').map(file=>JSON.parse(fs.readFileSync('notes/'+file,'utf8')))
const example = notes.find(n=>n.slug==='lea')
const check = data => topicGuide(structuredClone(notes),data,{
  origin:'https://example.org',esc:String,text:s=>assert(s?.trim()),arrow:()=>''
})
check(guide)
const change = fn=>{
  const copy = structuredClone(guide)
  fn(copy)
  assert.throws(()=>check(copy))
}
change(x=>delete x.notes.lea)
change(x=>x.notes.lea.tags.push('unknown-topic-for-test'))
change(x=>x.notes.lea.tags.push(x.notes.lea.tags[0]))
change(x=>x.notes.lea.connection.topic=x.notes.lea.tags[0])
change(x=>x.notes.lea.related.push('absent-note-for-test'))
change(x=>x.notes.lea.related.push('lea'))
const first = Object.keys(guide.terms)[0]
change(x=>x.terms.unused={...x.terms[first],label:'Unused term for test'})
change(x=>x.terms[first].source='http://example.org')
const [problem]=sheetGuide(example)
assert.throws(()=>sheetGuide({...example,sections:example.sections.filter(s=>s.heading!==problem.heading)}))
console.log('Verified eight invalid topic records and one incomplete Tech Sheet are rejected')
