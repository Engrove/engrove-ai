// Run with node reality-check.mjs. Fictional desk records, one accepted request.
import assert from 'node:assert/strict'
const target = {hold:'H7',branch:'West',version:3}
function verdict(row) {
  if (!row || !Object.keys(target).every(k=>row[k]===target[k])) return 'unknown'
  return ['pending','ready'].includes(row.state) ? row.state : 'unknown'
}
const slips = []
for(const branch of ['West','East'])
  for(const version of [2,3])
    for(const state of ['pending','ready'])
      slips.push({hold:'H7',branch,version,state})
const ready = slips.filter(s=>s.state==='ready')
const current = ready.filter(s=>s.version===target.version)
const allowed = slips.filter(s=>verdict(s)==='ready')
assert.deepEqual([slips.length,ready.length,current.length,allowed.length],[8,4,2,1])
assert.deepEqual(allowed,[{...target,state:'ready'}])
assert.equal(verdict({...target,state:'pending'}),'pending')
for(const row of [null,{...target,state:'accepted'},{...allowed[0],hold:'H8'}])
  assert.equal(verdict(row),'unknown')
console.log('Reality Gate passed. Accepted 8, ready 4, current ready 2, matching current ready 1.')
