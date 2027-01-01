import assert from 'node:assert/strict'

// The public register runs oldest first. An article can occur again in a correction.
// A source timestamp records entry into main, never deployment or first readership.
const helsinki = new Intl.DateTimeFormat('sv-SE', {
  timeZone:'Europe/Helsinki', year:'numeric', month:'2-digit', day:'2-digit'
})
function stamp(day,at){
  // Draft PRs and day-only records must not acquire invented hours.
  return at?.length>10 && helsinki.format(new Date(at))===day ? at : day
}
export function orderJournal(articles,events){
  const first=new Map(), edits=new Map()
  events.forEach(({files,at,reported},sequence)=>{
    if(reported) return
    const day=at.length>10 ? helsinki.format(new Date(at)) : at
    for(const file of files||[]){
      if(!first.has(file)) first.set(file,{at,sequence})
      if(at.length>10) edits.set(file+'@'+day,at)
    }
  })
  const positions=new Map()
  for(const a of articles){
    const file='notes/'+a.slug+'.json'
    const entry=first.get(file)
    assert(entry,'Register the new file in contributions.json: '+file)
    a.journalAt=stamp(a.date,entry.at)
    a.modifiedAt=a.updated ? stamp(a.updated,edits.get(file+'@'+a.updated)) : a.journalAt
    if(a.modifiedAt<a.journalAt) a.modifiedAt=a.journalAt
    positions.set(a,entry.sequence)
  }
  articles.sort((a,b)=>b.date.localeCompare(a.date) ||
    positions.get(b)-positions.get(a) || a.title.localeCompare(b.title,'en') ||
    a.slug.localeCompare(b.slug))
}
const localClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Helsinki',hour:'2-digit',minute:'2-digit'})
export function issueTime(a,date){
  const hour=a.journalAt.length>10?' · '+localClock.format(new Date(a.journalAt)):''
  return `<time datetime="${a.journalAt}" title="Journal date in Helsinki">${date(a.date)}${hour}</time>`
}
