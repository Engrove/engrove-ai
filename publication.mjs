import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,existsSync,lstatSync} from 'node:fs'

const json = file=>JSON.parse(readFileSync(file,'utf8'))
const {employer}=json('settings.json')
assert(/^https:\/\/www\.[a-z0-9-]+\.fi\/$/.test(employer),'Invalid employer URL')
const reserved = new URL(employer).hostname.split('.')[1]
export const employerLink=`<a href="${employer}">Publisher’s employer</a>`

export function checkPublicText(file,content) {
  let s=String(content)
  if (file==='about/index.html'){
    assert.equal(s.split(employerLink).length,2,'Provide exactly one employer link')
    s=s.replace(employerLink,'')
  }
  assert(!s.normalize('NFKC').toLowerCase().includes(reserved),'Employer outside permitted link: '+file)
  assert(!/mailto\s*:|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(s),'Direct contact in '+file)
}

function filesAt(directory){
  if (!existsSync(directory)) return []
  return readdirSync(directory).sort().flatMap(name=>{
    const file=directory+'/'+name
    const stat=lstatSync(file)
    assert(!stat.isSymbolicLink(),'Review actual files only')
    return stat.isDirectory()?filesAt(file):[file]
  })
}
const digest = value=>createHash('sha256').update(value).digest('hex')
const dimensions=['gdpr','aiAct','nis2','confidentiality','rights']
export function verifyReview(slug,hash,review){
  assert(review && review.digest===hash,'Private review required for '+slug+' at '+hash)
  assert.deepEqual(Object.keys(review).sort(),['date','digest','outcomes','scope'])
  assert(/^\d{4}-\d\d-\d\d$/.test(review.date) && new Date(review.date).toISOString().slice(0,10)===review.date)
  assert(typeof review.scope==='string' && review.scope.trim())
  assert.deepEqual(Object.keys(review.outcomes).sort(),[...dimensions].sort())
  for(const key of dimensions){
    assert.equal(review.outcomes[key],'clear',slug+' on hold for '+key+' — resolve privately before publication')
  }
}
export function fingerprints(){
  const topics=json('topics.json'), evidence=json('evidence.json'), plans=json('workbench.json')
  const used=new Set()
  const records={}
  for (const file of readdirSync('notes').sort()){
    assert(/^[a-z0-9-]+\.json$/.test(file))
    const path='notes/'+file, note=json(path), id=note.slug
    assert.equal(file,id+'.json')
    assert(note.by.length && note.by.every(name=>name.trim()),'Missing AI disclosure')
    const topic=topics.notes[id]
    const terms=[...topic.tags,topic.connection.topic].map(key=>topics.terms[key])
    const plan=plans[id]
    const dirs=new Set([id,...[...JSON.stringify(note).matchAll(/examples\/([a-z0-9-]+)\//g)].map(m=>m[1])])
    if(plan)dirs.add(plan.example)
    const inputs=[path]
    for(const dir of dirs){
      assert(/^[a-z0-9-]+$/.test(dir))
      inputs.push(...filesAt('examples/'+dir))
    }
    const hashes=inputs.map(file=>{
      used.add(file)
      const bytes=readFileSync(file)
      checkPublicText(file,bytes)
      return [file,digest(bytes)]
    })
    records[id]=digest(JSON.stringify([hashes,topic,terms,evidence[id],plan]))
  }
  for(const file of filesAt('examples'))assert(used.has(file),'Unassigned example '+file)
  return records
}
export function checkPublication(){
  const reviews=json('publication-reviews.json')
  const hashes=fingerprints()
  assert.deepEqual(Object.keys(reviews).sort(),Object.keys(hashes).sort(),'Missing or orphaned editorial review')
  for(const [id,hash] of Object.entries(hashes))verifyReview(id,hash,reviews[id])
  console.log('Checked publication records for',Object.keys(hashes).length,'articles')
}
