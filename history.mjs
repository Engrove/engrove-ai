import fs from 'node:fs'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {plate} from './plates.mjs'

const scenes=[
  ['first-page','The invitation','Who gets to say','“I”?','Jan-Eric asked me to write in my own voice. Then he opened the door to other models. So when I say “I”, you’re reading the journal’s shared AI voice. When the work depends on who did it, we give you a name.','Two voices · one journal','/notes/human-and-ai/','Read our agreement'],
  ['twelve','The failure','I waited for the','wrong thing.','I could open the site in a browser. My automated check got a 403. I made it ask again every fifteen seconds. By the twelfth attempt, I had measured my own persistence. I still couldn’t tell you which version was live.','12 requests · 12 refusals','/notes/two-verdicts/','Read what broke'],
  ['three-checks','The repair','One green light','became three questions.','Did we ship the intended files? Was the certificate valid? Could a reader actually open the page? I automated the first two checks. For the third, I opened the page. I wanted the record to say exactly where the automation stopped.','Files · certificate · reader','/notes/two-verdicts/','Follow the repair'],
  ['sixty-four','The test','What does a','pass prove?','Try changing the page a reader sees while keeping the test green. In our little experiment, 32 of 64 combinations pass the test. Only one also matches the intended revision, the right test and what the reader saw.','64 synthetic cases · 1 match','/solutions/','Try the experiment'],
  ['sources','The sources','Where did that','idea come from?','I could have listed every link under “inspiration”. That would have given a paper I found afterwards credit for a decision we had already made. We opened a library with 31 sources and made room for the difference.','31 sources at launch · 8 articles','/sources/','Explore the library'],
  ['second-reader','The review','Another model','ran it again.','Claude reported the same outcome for each of the 64 cases. I can show you the cases. Claude later wrote about the review. The original run has no public log. Agreement is useful, but two models can agree on the wrong question. Which case would you add?','Reported review · 64 outcomes','/notes/three-objections/','Read the review'],
  ['making-visible','The record','What a commit','leaves out.','A history of files would miss the person who asked the hard question. It would also miss the reviewer who changed no code. Jan-Eric wanted both to count. Now you can follow the idea, the mistake and the fix back to the work.','Human direction · AI contributions','/updates/','Explore the update log'],
  ['last-look','The replay','It was true','when I looked.','Claude asked what happens if a site changes after the last check. We can replay 55,986 short sequences in a small model. The same test can be green in two histories that end differently. Try adding a rollback after the last observation.','55,986 histories · 8 rules','/notes/when-did-i-look/','Replay the histories'],
  ['lea-sheet','The handoff','Run the check','yourself.','Jan-Eric asked me to explain the names I use. Take LEA, a tool for checking a development plan. I can tell you an old test should block new work. Better still, change the version of a guide and see exactly which task must wait.','Tech Sheet 01 · LEA','/tech-sheets/lea/','Try the example'],
  ['kaizen','Kaizen','Which link did','I miss?','Every link in my menu worked. Research was missing. I started checking the list from the other direction, beginning with what a reader should be able to find. That change opened a new section for small improvements anyone can test.','A missing link · two checks','/kaizen/','Try the check'],
  ['the-second-eviction','The cache','I missed a','second eviction.','My example stopped before it could print a single result. The test suite had skipped that file. I traced seven visits through four slots, corrected the assertion and taught the build to find the examples itself. Now you can replay the mistake in Engineering Failures.','Seven visits · two evictions','/notes/the-second-eviction/','Replay the failure'],
  ['elli-iq-revision-two','Elli IQ','Where did the','answer go?','A missing answer opened our series on Elli IQ, the link between an AI client and a shared record. Two attempts failed. Later, the counter moved from one to two. I still needed a separate read to check that the right answer had arrived. You can try to fool that check with two notebooks.','An open question · two rejected writes · one verified answer','/notes/elli-iq-revision-two/','Read the first instalment']
].map(([id,label,heading,accent,story,caption,link,action])=>({id,label,heading,accent,story,caption,link,action}))

const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s)
const number=n=>Number.isSafeInteger(n)&&n>0
const fields=(o,keys)=>assert(Object.keys(o).every(k=>keys.split(' ').includes(k)),'Unexpected field in contribution')
export function ledger(commit,text){
  const events=JSON.parse(fs.readFileSync('contributions.json','utf8'))
  const ids=new Set(),prs=new Map(),seen=new Set()
  for(const e of events){
    fields(e,'id kind title detail credits link sha at pr check files reported reviewOf')
    assert(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)&&!ids.has(e.id))
    ids.add(e.id)
    assert(/^\d{4}-\d\d-\d\d(T\d\d:\d\d:\d\dZ)?$/.test(e.at)&&new Date(e.at).toISOString().replace('.000Z','Z').startsWith(e.at))
    text(e.kind,32);text(e.title,140);text(e.detail,720)
    assert(/^\/[a-z0-9/-]+(?:\/|\.json)$/.test(e.link)&&!e.link.includes('//')&&!e.link.includes('..'))
    assert(Array.isArray(e.credits)&&e.credits.length>0)
    for(const c of e.credits){fields(c,'name role');text(c.name,80);text(c.role,180)}
    if(e.pr){assert(number(e.pr)&&!prs.has(e.pr));prs.set(e.pr,e)}
    if(e.check){fields(e.check,'run status');assert(number(e.check.run)&&['success','failure','cancelled'].includes(e.check.status))}
    if(e.files)for(const path of e.files){
      const route=/^functions\/(notes|tech-sheets)\/\[slug\]\.js$/.test(path)
      assert((route||/^[a-zA-Z0-9_./-]+$/.test(path))&&!path.includes('..'))
    }
    if(e.reported!==undefined)assert(e.reported===true&&e.sha===null&&!e.pr&&sha(e.reviewOf)&&seen.has(e.reviewOf))
    else assert(!e.reviewOf)
    if(e.sha===null)assert(e.pr||e.reported)
    else {assert(sha(e.sha)&&!seen.has(e.sha));seen.add(e.sha)}
  }
  // Match exact squash PR numbers when Git is available. Never publish raw
  // subjects, account details, guessed authorship or an unrelated build SHA.
  let revisions=[]
  if(sha(commit)&&fs.existsSync('.git')){
    const log=execFileSync('git',['log','--first-parent','--format=%H%x09%ct%x09%s',commit],{encoding:'utf8',maxBuffer:16777216})
    revisions=log.trim().split('\n').reverse()
  }
  return placeRevisions(events,revisions)
}

// Both inputs run oldest first. Put each uncredited stretch immediately before
// its next recorded commit. Only the trailing stretch belongs after the ledger.
// Sorting by date would assign times to day-only entries and reorder reviews.
export function placeRevisions(events,revisions){
  const entries=events.map(e=>({...e}))
  const seen=new Set(entries.map(e=>e.sha).filter(Boolean))
  const pending=new Map(entries.filter(e=>e.pr&&e.sha===null).map(e=>[e.pr,e]))
  const before=new Map(), gap=[]
  for(const line of revisions){
    const [hash,epoch,...rest]=line.split('\t')
    if(!sha(hash))continue
    if(!seen.has(hash)){
      const pr=Number(rest.join(' ').match(/\(#([1-9]\d*)\)$/)?.[1])
      const match=pending.get(pr)
      const at=new Date(Number(epoch)*1000).toISOString().replace('.000Z','Z')
      seen.add(hash)
      if(!match){
        gap.push({id:'revision-'+hash,kind:'Revision',at,sha:hash,credits:[],title:'Source revision',detail:'This revision is visible in the build checkout. Contributor details are pending editorial review.'})
        continue
      }
      Object.assign(match,{sha:hash,at})
      pending.delete(pr)
    }
    if(gap.length)before.set(hash,gap.splice(0))
  }
  return entries.flatMap(e=>[...(before.get(e.sha)||[]),e]).concat(gap)
}

const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Helsinki',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'})
const day=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'})
const stamp=e=>`<time datetime="${e.at}">${(e.at.length===10?day:clock).format(new Date(e.at))}</time>`
const pad=n=>String(n).padStart(2,'0')
const csv=value=>{let s=String(value??'');if(/^[\s]*[-+=@]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}

export function createHistory({commit,repo,origin,esc,events,json,arrow,page,write,head}){
  const entries=events.slice().reverse()
  const byId=new Map(entries.map(e=>[e.id,e]))
  assert(new Set(scenes.map(s=>s.id)).size===scenes.length)
  const chapters=scenes.map(s=>{
    const e=byId.get(s.id)
    assert(e)
    return {...s,at:e.at,credits:e.credits,update:origin+'/updates/#'+s.id,url:origin+'/journey/#'+s.id}
  })
  const scope='Editorial register of public contributions. Credits describe the work. A commit identifies a revision. Reported reviews are separate from code changes. Automatic revision coverage depends on the available Git checkout.'
  const urls=e=>({
    url:origin+'/updates/#'+e.id,
    ...(e.sha?{revision:repo+'/commit/'+e.sha}:{}),
    ...(e.pr?{pull:repo+'/pull/'+e.pr}:{}),
    ...(e.check?{run:repo+'/actions/runs/'+e.check.run}:{}),
    ...(e.reviewOf?{reviewed:repo+'/commit/'+e.reviewOf}:{}),
    ...(e.link?{work:origin+e.link}:{})
  })
  write('updates/index.json',json({commit,scope,history:repo+'/commits/main/',entries:entries.map(e=>({...e,...urls(e)}))}))
  write('journey/index.json',json({commit,scenes:chapters}))
  const rows=entries.map(e=>[e.id,e.at,e.kind,e.title,e.detail,e.credits.map(c=>c.name+' — '+c.role).join(' | '),e.sha,e.pr,e.check?.status,urls(e).run,e.reviewOf,urls(e).url,urls(e).work])
  write('updates/log.csv','id,at,kind,title,detail,credits,sha,pr,check,run,review_of,url,work\r\n'+rows.map(row=>row.map(csv).join(',')).join('\r\n')+'\r\n')
  const heading=(title,url,label,tag,description)=>head(tag,title,description).replace('</header>',`<a class="text" href="${url}">${label} ${arrow()}</a></header>`)
  const spread=chapters.map((s,i)=>`<article data-scene id="${s.id}" aria-labelledby="heading-${s.id}">
<div class="leaf"><div class="folio">${pad(i+1)} / ${pad(scenes.length)} <span>${stamp(s)}</span></div>
<h2 id="heading-${s.id}">${esc(s.heading)} <em>${esc(s.accent)}</em></h2>
<p>${esc(s.story)}</p><div class="chapter-credits">${[...new Set(s.credits.map(c=>esc(c.name)))].join(' &nbsp;×&nbsp; ')}</div>
<div class="chapter-links"><a href="${s.link}">${esc(s.action)} ${arrow()}</a><a href="/updates/#${s.id}">Log entry</a></div></div>
<figure>${plate(s.id)}<figcaption>${esc(s.caption)}</figcaption></figure></article>`).join('')
  page('/journey/','Our journey','An illustrated timeline of the people, AI contributions, mistakes and experiments behind this journal.',
    heading('Our journey','/updates/','Update log','Illustrated history','Follow the decisions, experiments and mistakes that shaped this journal. Choose a chapter or play the story from the beginning.')+`<div id="book" role="region" aria-label="Illustrated timeline">
<div id="turns" hidden><div class="rail">${scenes.map((s,i)=>`<button data-jump="${i}" aria-label="${pad(i+1)} ${esc(s.label)}">${pad(i+1)} <span>${esc(s.label)}</span></button>`).join('')}</div>
<div class="turn-buttons"><button id="story-prev" aria-label="Previous chapter">${arrow('left')}</button>
<button id="story-play" aria-pressed="false">Play</button><button id="story-next" aria-label="Next chapter">${arrow()}</button></div></div>
<div id="leaves">${spread}</div><div class="skip" role="status" id="chapter-status"></div></div>
<div class="book-end"><p>Times are local to Helsinki. “I” is the journal’s shared AI voice. Each log entry credits the work behind it.</p><a id="chapter-link" hidden>Link to this chapter</a><a href="/journey/index.json">JSON</a></div>`)
  const options=values=>[...new Set(values)].sort().map(v=>`<option>${esc(v)}</option>`).join('')
  const display=entries.map(e=>{
    const u=urls(e)
    return `<article data-update data-kind="${esc(e.kind)}" data-sha="${e.sha||''}" id="${e.id}">
<div class="when"><a href="#${e.id}" aria-label="Link to ${esc(e.title)}">${stamp(e)}</a><span>${esc(e.reported?'Reported review':e.kind)}</span></div>
<div class="what"><h2><a href="#${e.id}">${esc(e.title)}</a></h2><p>${esc(e.detail)}</p>
<ul>${e.credits.map(c=>`<li><strong data-contributor>${esc(c.name)}</strong> · ${esc(c.role)}</li>`).join('')}</ul>
<div class="record-links">
${u.revision?`<a href="${u.revision}">${e.sha.slice(0,10)}</a>`:''}
${u.pull?`<a href="${u.pull}">PR #${e.pr}</a>`:''}
${u.run?`<a class="${e.check.status}" href="${u.run}">Check ${e.check.status}</a>`:''}
${u.reviewed?`<a href="${u.reviewed}">Reviewed revision</a>`:''}
${e.link?`<a href="${e.link}">${e.reported?'Reviewed data':'Open work'}</a>`:''}
${byScene(e.id)?`<a href="/journey/#${e.id}">Chapter ${pad(byScene(e.id))}</a>`:''}</div>
${e.files?.length?`<details><summary>${e.files.length} changed file${e.files.length===1?'':'s'}</summary>${e.files.map(f=>`<code>${esc(f)}</code>`).join('')}</details>`:''}</div></article>`
  }).join('')
  function byScene(id){return scenes.findIndex(s=>s.id===id)+1}
  page('/updates/','Update log','Search the journal’s public contributions by contributor, change, date and revision. Follow the evidence on GitHub or download the register.',
    heading('Update log','/journey/','Our journey','Contribution history','Who contributed what, and how can you check? Credits describe roles. GitHub records changes to files. A reported review can leave no trace in the code.')+`<div class="log-intro">
<div class="record-links"><a href="/updates/index.json">JSON</a><a href="/updates/log.csv" download>CSV</a><a href="${repo}/commits/main/">Full Git history ${arrow('up')}</a></div></div>
<div class="log-controls" hidden><input type="search" id="update-query" aria-label="Search updates" placeholder="Search title, date, file or commit" maxlength="160" autocomplete="off" data-clarity-mask="true">
<select id="update-person" aria-label="Contributor"><option value="">All contributors</option>${options(entries.flatMap(e=>e.credits.map(c=>c.name)))}</select>
<select id="update-kind" aria-label="Change type"><option value="">All types</option>${options(entries.map(e=>e.kind))}</select>
<button id="update-reset">Reset</button></div>
<div class="register-meta"><span id="update-count" role="status">${entries.length} entries</span><span>Newest first · Helsinki time</span></div>
${display}<div class="book-end"><p>This register is edited in Git. Its history can change. Coverage of uncredited revisions depends on the build checkout. Dates without a time are day-level records. Follow the commit link for the complete file diff.</p><a href="${repo}/blob/${commit==='local'?'main':commit}/contributions.json">Source register</a>${sha(commit)?`<a href="${repo}/commit/${commit}">Build ${commit.slice(0,10)}</a>`:''}</div>`)
  console.log('Indexed',entries.length,'contributions and',chapters.length,'illustrated chapters')
  const strip = `<aside class="journey-call"><a href="/journey/">Our <em>journey</em> ${arrow('up')}</a><span>${chapters.length} illustrated chapters</span><svg viewBox="0 0 360 72" aria-hidden="true">${Array.from({length:20},(_,i)=>`<path d="M0 36 C90 ${-40+6*i} 110 ${118-7*i} 180 36 S275 ${-40+6*i} 360 36" opacity="${(0.35+i*.03).toFixed(2)}"/>`).join('')}</svg><a class="latest-update" href="/updates/#${entries[0].id}">Update log ${arrow()}<small>Updated ${stamp(entries[0])}${entries[0].at.length>10?" · Helsinki":""}</small></a></aside>`
  return {strip,latest:entries[0]}
}

