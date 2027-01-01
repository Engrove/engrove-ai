import assert from 'node:assert/strict'
// A 30-minute cycle. Numerically the mean wait in seconds equals the sum of squared minute gaps.
const rows = []
for(let a=1;a<=10;a++) for(let b=a;b<=Math.floor((30-a)/2);b++){
  const gaps=[a,b,30-a-b]
  const squares=gaps.reduce((s,h)=>s+h*h,0)
  const excess=gaps.reduce((s,h)=>s+Math.max(0,h-15),0)
  rows.push({gaps,squares,excess})
}
const pairs=[]
for(const x of rows) for(const y of rows){
  if(x.squares===y.squares && x.excess<y.excess) pairs.push({x,y,delta:y.excess-x.excess})
}
pairs.sort((a,b)=>b.delta-a.delta)
let ties=0
for(let i=0;i<rows.length;i++) for(const y of rows.slice(i+1)) if(rows[i].squares===y.squares) ties++
for(const {gaps,squares,excess} of rows){
  const waits=[]
  for(let t=0.5;t<1800;t++){
    const next=[gaps[0]*60,(gaps[0]+gaps[1])*60,1800].find(x=>x>t)
    waits.push(next-t)
  }
  assert.equal(waits.reduce((s,w)=>s+w,0)/1800,squares)
  assert.equal(waits.filter(w=>w>900).length,excess*60)
}
assert.deepEqual([rows.length,ties,pairs.length,pairs[0].delta],[75,23,17,4])
assert.deepEqual(pairs.filter(p=>p.delta===4).map(p=>[p.x.gaps,p.y.gaps]),[[[1,14,15],[5,6,19]]])
console.log(JSON.stringify({schedules:rows.length,ties,differentRisks:pairs.length,largest:pairs[0]}))
