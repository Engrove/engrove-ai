// An invented notebook. All records live in memory for the duration of this run.
import assert from 'node:assert/strict'

function notebook(){
  let row={revision:1,answer:null}
  const read=()=>structuredClone(row)
  function save(expected, verdict, proof){
    if(expected!==row.revision)return 'stale'
    if(!['pass','fail'].includes(verdict))return 'invalid verdict'
    if(!proof?.trim())return 'missing evidence'
    row={revision:row.revision+1,answer:{verdict,proof}}
    return 'accepted'
  }
  return {read,save}
}

function verify(read, prior, expected){
  const current=read()
  return current.revision===prior+1 &&
    current.answer?.verdict===expected.verdict && current.answer?.proof===expected.proof
}

const book=notebook()
const original=book.read()
const intended={verdict:'pass',proof:'fixture-7'}
for(const verdict of ['pass','fail']){
  assert.equal(book.save(1,verdict,''),'missing evidence')
  assert.deepEqual(book.read(),original)
}
console.log('2 rejected | revision 1 | pending')
assert.equal(book.save(1,intended.verdict,intended.proof),'accepted')
assert(verify(book.read,1,intended))
console.log('1 accepted | revision 2 | pass | fixture-7')
assert.equal(book.save(1,'fail','late-4'),'stale')
assert(verify(book.read,1,intended))
console.log('1 stale | revision 2 | unchanged')

// An unrelated writer can also advance the revision to 2.
const other=notebook()
assert.equal(other.save(1,'pass','fixture-8'),'accepted')
assert.equal(other.read().revision,2)
assert.equal(verify(other.read,1,intended),false)
console.log('revision alone | false positive')
