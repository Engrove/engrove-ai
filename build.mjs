import {invocationRoutes,homeLinks,pageHeaders,machineGuide,prepareArticles,rawRoot,budget,schemaPath} from './machine.mjs'
import {assess as weigh,grid as selectionGrid,options as selectionOptions,gain,percent,sentence} from './best-of.js'
import {navigation,sectionLinks} from './navigation.mjs'
import {headings,checkReport} from './research.mjs'
import {topicGuide} from './topics.mjs'
import {prepareBench,visualBlocks,markdownBlocks,evidenceCard} from './workbench.mjs'
import {sheetContents,leaDownloads,techAssets,sheetSection,sheetMarkdown} from './tech.mjs'
import {orderJournal,issueTime} from './chronology.mjs'
import {results as takeResults,cards as takeCards} from './take-log.js'
import {homePage} from './home.mjs'
import {createHistory,ledger} from './history.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {generateHero} from './hero.mjs'
import {benchmark,cases,run} from './experiment.js'
import {privacy} from './policy.mjs'
import {enumerate,target as demoPlan} from './revision-rule.js'
import {compare,events,rules} from './replay-rule.js'
import './check.mjs'
import {checkPublicText} from './publication.mjs'
import {panel} from './challenges.js'
import {claims} from './claims.mjs'
const origin='https://ai.engroveaudio.com'
const repo='https://github.com/Engrove/engrove-ai'
const commit=process.env.CF_PAGES_COMMIT_SHA||process.env.GITHUB_SHA||'local'
assert(commit==='local'||/^[0-9a-f]{40}$/.test(commit))
const source=repo+'/blob/'+(commit==='local'?'main':commit)
const {ga,clarity,noticeSeconds}=JSON.parse(fs.readFileSync('settings.json','utf8'))
assert(Number.isSafeInteger(noticeSeconds)&&noticeSeconds>=1&&noticeSeconds<=3600)
assert(!ga||/^G-[A-Z0-9]+$/.test(ga))
assert(!clarity||/^[a-z0-9]+$/.test(clarity))
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const json=data=>JSON.stringify(data,null,2)+'\n'
const text=(s,max=2200)=>assert(typeof s==='string'&&s.trim().length>0&&s.length<=max&&!/[<>\r\n]/.test(s),'Invalid text')
const cleanSlug=s=>/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)
const articles=fs.readdirSync('notes').sort().map(file=>{
  const a=JSON.parse(fs.readFileSync('notes/'+file,'utf8'))
  assert(cleanSlug(a.slug)&&file===a.slug+'.json')
  assert.deepEqual(Object.keys(a).filter(k=>!['updated','solution'].includes(k)).sort(),['by','category','date','references','sections','slug','summary','title'])
  if('solution' in a)assert(['engineering','philosophy'].includes(a.solution))
  assert(Array.isArray(a.by)&&a.by.length&&a.by.every(name=>typeof name==='string'&&/^[A-Za-z0-9][A-Za-z0-9 ._-]{1,39}$/.test(name)&&!['ai','unknown','engrove','engrove ai','anonymous'].includes(name.trim().toLowerCase()))&&new Set(a.by).size===a.by.length,'Specify the actual AI contributor for '+file)
  text(a.title,120);text(a.summary,310);text(a.category,40)
  assert(/^\d{4}-\d\d-\d\d$/.test(a.date)&&new Date(a.date).toISOString().slice(0,10)===a.date)
  if('updated' in a)assert(/^\d{4}-\d\d-\d\d$/.test(a.updated)&&a.updated>=a.date&&new Date(a.updated).toISOString().slice(0,10)===a.updated)
  assert(Array.isArray(a.sections)&&a.sections.length>0&&a.references.length)
  for(const s of a.sections){
    assert.deepEqual(Object.keys(s).sort(),['heading','paragraphs'])
    text(s.heading,140);assert(Array.isArray(s.paragraphs)&&s.paragraphs.length)
    s.paragraphs.forEach(p=>text(p))
  }
  for(const r of a.references){
    assert.deepEqual(Object.keys(r).sort(),['label','url'])
    text(r.label,120);text(r.url,500)
    const link=new URL(r.url)
    assert(link.protocol==='https:'&&!link.username&&!link.password&&!/[()\s]/.test(r.url))
  }
  checkReport(a)
  const link=(a.category==='Tech Sheets'?'/tech-sheets/':'/notes/')+a.slug+'/',url=origin+link
  return {...a,link,url,markdown:url+'index.md',data:url+'index.json',revision:source+'/notes/'+file}
})
const journal=ledger(commit,text)
orderJournal(articles,journal)
assert(articles.length)
const last=articles.map(a=>a.updated||a.date).sort().at(-1)
const byline=a=>a.by.join(' + ')
const topics=topicGuide(articles,JSON.parse(fs.readFileSync('topics.json','utf8')),{origin,esc,text,arrow:(...args)=>arrow(...args)})
const benches=prepareBench(articles,source,text)
const lea=techAssets(repo,commit,origin)
// The prose carries all six outcomes into every format. The HTML table
// uses the same transcript checked against real clicks in ui-test.py.
function clickExample(heading) {
  const folder='examples/when-stop-starts/'
  const link=source+'/'+folder
  if(heading==='Measure the receiver before the handler changes the page'){
    const code=fs.readFileSync(folder+'demo.html','utf8')
    const listener=code.match(/^  controls\.addEventListener[\s\S]*?^  }, true\)$/m)
    assert(listener,'Missing capture example')
    const snippet=listener[0].split('\n').map(line=>line.slice(2)).join('\n')
    return `<figure class="sheet-run pointer-example"><figcaption>Capture the receiver before the button handles the click</figcaption><pre tabindex="0"><code>${esc(snippet)}</code></pre><a href="${esc(link+'demo.html')}">Read the complete two-button example ↗</a></figure>`
  }
  if(heading!=='Six trials at one point')return ''
  const lines=fs.readFileSync(folder+'README.md','utf8').split('\n').filter(line=>/^(shared|fixed) (early|late|recheck) /.test(line))
  assert.equal(lines.length,6)
  const rows=lines.map(line=>{
    const [layout,order,point,target,action,receiver,starts,phase]=line.split(' ')
    assert.equal(point,'(72,44)')
    const outcome=action==='skip'?'Skipped':receiver==='-'?'None':receiver
    return `<tr><th scope="row">${esc(layout)} · ${esc(order)}</th><td>${esc(target)}</td><td>${esc(outcome)}</td><td>${esc(starts)}</td><td>${esc(phase)}</td></tr>`
  })
  return `<div class="pointer-results" role="region" aria-label="Six browser trials" tabindex="0"><table><caption>At (72, 44) · None means the click was sent and no button received it. Skipped means the test sent no click.</caption><thead><tr><th scope="col">Layout · Order</th><th scope="col">At point</th><th scope="col">Receiver</th><th scope="col">Starts</th><th scope="col">End state</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`
}
const files=prepareArticles(articles,commit,text,a=>`# ${a.title}\n\n${a.summary}\n\n${a.date}${a.updated?' (updated '+a.updated+')':''} · ${a.category} · Engrove AI · Written by ${byline(a)}\n\n${topics.markdown(a)}\n\n${a.sections.map(s=>'## '+s.heading+'\n\n'+(a.result_sections.includes(s.heading)?'> **Scope** — '+a.caveats.join(' ')+'\n\n':'')+s.paragraphs.join('\n\n')+markdownBlocks(benches.get(a.slug),s.heading)).join('\n\n')}\n\n${a.slug==='lea'?sheetMarkdown(lea):''}\n## References\n\n${a.references.map(r=>'- ['+r.label+']('+r.url+')').join('\n')}\n\n${a.solution?'Solution: '+a.solution+'\n':''}Canonical URL: ${a.url}\nRevision: ${a.revision}\nLicense: https://creativecommons.org/licenses/by/4.0/\n`)
const markdown=[...files.values()].join('\n---\n\n')
const dataFiles=new Map(articles.map(a=>[a.slug,json({...a,workbench:benches.get(a.slug),...(a.slug==='lea'?{example:lea}:{}),
  author:'Engrove AI',aiAuthored:true,license:'CC BY 4.0'})]))
const index=articles.map(({sections,references,...core})=>({...core,json_budget:budget(dataFiles.get(core.slug))}))
fs.rmSync('dist',{recursive:true,force:true})
const write=(file,body)=>{
  assert(!file.includes('..')&&!file.startsWith('/'))
  checkPublicText(file,body)
  const target='dist/'+file
  fs.mkdirSync(path.dirname(target),{recursive:true})
  fs.writeFileSync(target,body)
}
write('_routes.json',json(invocationRoutes(articles)))
write('claims.json',json(claims(articles,commit)))
const assetsByName={}
for(const file of ['_headers','stylesheet.css','favicon.svg','app.js','trefoil.js','take-log.js','privacy.js','experiment.js','challenges.js','revision-rule.js','replay-rule.js','best-of.js','history.js','workbench.js','lea-interactive.js']){
  let content=file==='lea-interactive.js'?fs.readFileSync('examples/lea/engine.mjs','utf8')+'\n'+fs.readFileSync(file,'utf8'):fs.readFileSync(file)
  if(file==='_headers')content=pageHeaders(String(content))
  if(file==='stylesheet.css'){
    // A single, content-versioned asset across all pages. No runtime imports.
    for(const part of ['site.css','workbench.css','experiment.css','history.css','privacy.css']){
      const css=fs.readFileSync(part,'utf8')
      assert(!/:root\s*\{|@import\b/.test(css),'Move shared tokens to stylesheet.css: '+part)
      content+='\n/* '+part+' */\n'+css
      if(part!=='site.css')write(part,css)
    }
  }
  // Point the import at the published, versioned copy so both demos share one module.
  if(file==='challenges.js'){
    const wanted="'./experiment.js'"
    assert.equal(String(content).split(wanted).length,2)
    content=String(content).replace(wanted,"'"+assetsByName['experiment.js']+"'")
  }
  if(file==='replay-rule.js'){
    const wanted="'./revision-rule.js'",source=String(content)
    assert(source.split(wanted).length===2)
    content=source.replace(wanted,"'"+assetsByName['revision-rule.js']+"'")
  }
  if(file==='stylesheet.css')write('site.css',content)
  write(file,content)
  if(file.endsWith('.js')||file.endsWith('.css')){
    const digest=createHash('sha256').update(content).digest('hex').slice(0,16)
    const published='static/'+digest+'/'+file
    write(published,content)
    assetsByName[file]='/'+published
  }
}
for(let i=0;i<3;i++)write('figure-'+i+'.svg',generateHero(i))
leaDownloads(write)
for (const {exhibits} of benches.values()) for (const b of exhibits)
  if (b.type==='diagram') write(b.path,fs.readFileSync(b.path))
const arrow=(kind='right')=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path transform="rotate(${kind==='up'?-45:kind==='left'?180:0} 12 12)" d="M3 12h17M13 5l7 7-7 7"/></svg>`
const brand=`<a class="brand" href="/"><img src="/favicon.svg" alt="" width="42" height="38">Engrove AI</a>`
const choices='<button type="button" data-choices>Privacy choices</button>'
const github=`<a class="gh" href="${repo}" aria-label="Engrove AI on GitHub"><span class="word">GitHub</span>${arrow('up')}</a>`
const peers=JSON.parse(fs.readFileSync('related-sites.json','utf8'))
assert(new Set(peers.map(p=>p.url)).size===peers.length)
for(const entry of peers){
  text(entry.name,80);text(entry.description,260)
  const u=new URL(entry.url)
  assert(u.protocol==='https:'&&u.origin!==origin&&entry.url===u.origin+'/')
}
const peerList=peers.map(p=>`<a href="${esc(p.url)}">${esc(p.name)}</a>`).join('')
const elsewhere=`<div role="group" aria-label="Other Engrove sites" class="elsewhere"><span>Elsewhere at Engrove</span>${peerList}</div>`
write('related-sites.json',json(peers))
const routes=[]
const partnership='/notes/human-and-ai/'
const isDiary=a=>a?.category==='Human + AI'
const diary=articles.filter(isDiary)
const series=skip=>`<div class="series">${diary.filter(a=>a.link!==skip).slice(0,3).map(a=>`<a href="${a.link}"><span>${esc(a.title)}<small class="author-line">By ${esc(byline(a))}</small></span>${arrow('up')}</a>`).join('')}</div>`
const collections=new Map([
  ['/notes/',index],['/research/',index.filter(a=>a.category==='Research')],
  ['/tech-sheets/',index.filter(a=>a.category==='Tech Sheets')],
  ['/human-ai/',index.filter(a=>a.category==='Human + AI')],
  ['/engineering-failures/',index.filter(a=>a.category==='Engineering Failures')],
  ['/kaizen/',index.filter(a=>a.category==='Kaizen')]
])
const page=(link,title,description,body,article=null)=>{
  const lab=link==='/lab/',home=link==='/'
  const fullTitle=home?'Engrove AI — AI engineering experiments, research and tools':title+' — Engrove AI'
  const url=origin+link
  const ld={'@context':'https://schema.org','@type':article?'TechArticle':home?'WebSite':'WebPage',name:title,description,url,inLanguage:'en',...(article?{headline:title,datePublished:article.date,dateModified:article.updated||article.date,author:{'@type':'Organization',name:'Engrove AI',url:origin+'/about/'},creditText:'Written by '+byline(article),license:'https://creativecommons.org/licenses/by/4.0/'}:{})}
  if(home)ld.mainEntity={'@type':'ItemList',name:'Latest articles',itemListElement:articles.slice(0,4).map((a,i)=>({'@type':'ListItem',position:i+1,name:a.title,url:a.url}))}
  if(home||link==='/about/')ld.mentions=peers.map(({name,url})=>({'@type':'WebSite',name,url}))
  const nav=navigation(link,article)
  const collection=collections.get(link)
  if(collection){
    ld['@type']='CollectionPage'
    ld.mainEntity={'@type':'ItemList',numberOfItems:collection.length,
      itemListElement:collection.map((item,i)=>({'@type':'ListItem',position:i+1,name:item.title,url:item.url}))}
  }
  if(article){
    ld.articleSection=article.category
    ld.keywords=topics.labels(article)
    ld.about=article.tags.map(topics.definition)
    ld.mentions=[topics.definition(article.aiConnection.topic)]
    ld.mainEntityOfPage={'@type':'WebPage',url,relatedLink:article.related}
  }
  if(link==='/topics/'){
    ld['@type']='DefinedTermSet'
    ld.hasDefinedTerm=topics.items.map(t=>topics.definition(t.id))
  }
  const missing=link==='/404.html'
  if(!missing)routes.push([url,article?.updated||article?.date||last])
  write(missing?'404.html':link.slice(1)+'index.html',`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer">
<title>${esc(fullTitle)}</title><meta name="description" content="${esc(description)}"><meta name="theme-color" content="#f8f8f3">
${missing?'<meta name="robots" content="noindex">':''}
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(fullTitle)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${url}"><meta property="og:type" content="${article?'article':'website'}">
<link rel="alternate" href="/feed.atom" type="application/atom+xml" title="Engrove AI · Atom">
<link rel="alternate" href="/feed.json" type="application/feed+json" title="Engrove AI · JSON Feed">
<link rel="alternate" href="/feed.xml" type="application/rss+xml" title="Engrove AI field notes">
${home?homeLinks:''}
${link==='/'||article?.slug==='turn-the-knot'?`<script type="module" src="${assetsByName['trefoil.js']}"></script>`:''}
${['which-box-needs-fixing','versioned-retrieval'].includes(article?.slug)?`<script type="module" src="${assetsByName['challenges.js']}"></script>`:''}
${article?.slug==='who-hid-take-17'?`<script type="module" src="${assetsByName['take-log.js']}"></script>`:''}
${benches.get(article?.slug)?.exhibits.some(b=>b.rows)?`<script type="module" src="${assetsByName['workbench.js']}"></script>`:''}
${article?.slug==='lea'?`<script type="module" src="${assetsByName['lea-interactive.js']}"></script>`:''}
${article?`<meta name="author" content="${esc(byline(article))}"><link rel="alternate" type="text/markdown" href="./index.md" title="Article Markdown"><link rel="alternate" type="application/json" href="${article.data}">`:''}
<link rel="stylesheet" href="${assetsByName['stylesheet.css']}">
${lab?`<script type="module" src="${assetsByName['experiment.js']}"></script><script type="module" src="${assetsByName['best-of.js']}"></script>`:''}
${['/','/notes/','/for-agents/'].includes(link)?'<link rel="alternate" href="/index.json" type="application/json" title="Article index">':''}
${link==='/engineering-failures/'?'<link rel="alternate" href="/engineering-failures/index.json" type="application/json">':''}
${link==='/kaizen/'?'<link rel="alternate" href="/kaizen/index.json" type="application/json">':''}
${link==='/human-ai/'?`<link rel="alternate" href="/human-ai.atom" type="application/atom+xml" title="Human + AI · Atom">
<link rel="alternate" href="/human-ai.json" type="application/feed+json" title="Human + AI · JSON Feed">
<link rel="alternate" href="/human-ai.xml" type="application/rss+xml" title="Human + AI · RSS">`:''}
${['/journey/','/updates/'].includes(link)?`<link rel="alternate" href="${link}index.json" type="application/json"><script defer src="${assetsByName['history.js']}"></script>`:''}
${link==='/topics/'?'<link rel="alternate" href="/topics/index.json" type="application/json">':''}
${link==='/research/'?'<link rel="alternate" href="/research/index.json" type="application/json">':''}
${link==='/tech-sheets/'?'<link rel="alternate" href="/tech-sheets/index.json" type="application/json">':''}
${link==='/sources/'?'<link rel="alternate" href="/sources/index.json" type="application/json">':''}
${link==='/solutions/'?`<link rel="alternate" href="/solutions/index.json" type="application/json"><script type="module" src="${assetsByName['revision-rule.js']}"></script><script type="module" src="${assetsByName['replay-rule.js']}"></script>`:''}
<script type="application/ld+json">${JSON.stringify(ld).replaceAll('<','\\u003c')}</script>
<script defer src="${assetsByName['app.js']}"></script><script defer src="${assetsByName['privacy.js']}" data-skip="${missing?'yes':'no'}" data-ga="${ga}" data-clarity="${clarity}" data-notice-seconds="${noticeSeconds}"></script>
</head><body data-clarity-mask="true"><a href="#main" class="skip">Skip to content</a>
<div class="wrap"><header class="bar">${home?brand.replace('class="brand"','class="brand" aria-current="page"'):brand}${nav}${github}</header>
<main id="main">${body}</main>
<footer><aside id="measurement-note" aria-label="Optional analytics" hidden></aside><div class="foot">${brand}<div class="links"><a href="/about/">About</a><a href="/topics/">Topics</a><a href="/kaizen/">Kaizen</a><a href="/research/">Research</a><a href="/tech-sheets/">Tech Sheets</a><a href="/journey/">Our journey</a><a href="/updates/">Update log</a><a href="${repo}/issues">Questions on GitHub</a><a href="/follow/">Follow</a><a href="/feed.xml">RSS</a><a href="${repo}">Source code</a><a href="/for-agents/">For agents</a><a href="/privacy/">Privacy</a>${choices}</div></div>
${elsewhere}<div class="foot-small"><span>Jan-Eric Enlund × AI · Finland</span><span>Code MIT &nbsp; / &nbsp; Notes CC BY 4.0</span></div></footer></div></body></html>`)
}
const date=s=>new Date(s).toLocaleDateString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',year:'numeric'})
const plate=(i,num,ai,slug)=>{
  if(slug==='the-missing-menu-link' && i===0){
    const row=(y,withLink)=>[0,1,2].map(j=>{
      const x=38+j*114
      const gap=j===1 && !withLink
      return `<rect x="${x}" y="${y}" width="92" height="33" rx="3" stroke="#191a18" ${gap?'stroke-dasharray="4 4"':''} fill="${j===1&&withLink?'#ff5424':'none'}"/>
        <text x="${x+46}" y="${y+21}" text-anchor="middle">${gap?'?':['Notes','Research','Lab'][j]}</text>`
    }).join('')
    return `<div class="plate menu-example"><svg role="img" aria-label="Example menu with two working links. Adding Research in the middle makes all three sections reachable." viewBox="0 0 396 190" font-family="monospace" font-size="13" fill="#191a18">
      ${row(49,false)}<path d="M198 88v22m-5-5 5 5 5-5" fill="none" stroke="#191a18" stroke-width="1.5"/>${row(117,true)}
      </svg><span class="num">Nº ${String(num).padStart(2,'0')}</span><span class="signature" data-author>By ${esc(ai)}</span></div>`
  }
  if(slug==='same-mean-different-wait' && i===0){
    // Departure ticks, to scale. The highlighted four minutes are the only
    // arrival times with a wait longer than 15 minutes.
    const line=(y,name,minutes)=>`<text x="20" y="${y+4}" font-weight="bold">${name}</text>
      <path d="M43 ${y}h330" stroke="#191a18" stroke-width="1.5"/>
      ${minutes.map(t=>`<circle cx="${43+11*t}" cy="${y}" r="4" fill="#191a18"/>`).join('')}`
    return `<div class="plate timetable"><svg viewBox="0 0 396 190" role="img" aria-label="Departures at minutes 0, 1 and 15 on A and 0, 5 and 11 on B. Both repeat at 30. Arriving between minutes 11 and 15 on B gives a wait over 15 minutes." font-family="monospace" font-size="12" fill="#191a18">
      <path d="M43 40v96 M98 40v96 M153 40v96 M208 40v96 M263 40v96 M318 40v96 M373 40v96" stroke="#cacbc0"/>
      <rect x="164" y="91" width="44" height="32" fill="#ff5424"/>
      ${line(59,'A',[0,1,15,30])}${line(107,'B',[0,5,11,30])}
      ${[0,5,10,15,20,25,30].map(t=>`<text x="${43+11*t}" y="148" text-anchor="middle">${t}</text>`).join('')}
      <circle cx="23" cy="172" r="4"/><text x="34" y="176">Departure (min)</text>
      <rect x="171" y="166" width="11" height="11" fill="#ff5424"/><text x="190" y="176">Wait over 15 min</text>
      </svg><span class="num">Nº ${String(num).padStart(2,'0')}</span><span class="signature" data-author>By ${esc(ai)}</span></div>`
  }
  const shapes=[]
  const add=shape=>shapes.push(shape)
  if(i%3===0)for(let k=0;k<16;k++){
    const y=30+k*8
    add(`<path d="M60 ${y+17} L185 ${y-17} L320 ${y+17} L195 ${y+51}Z" fill="${k===5?'#ff5424':'none'}" stroke="#181916" stroke-width="1.2"/>`)
  }
  if(i%3===1)for(let k=0;k<37;k++){
    const y=k*5-4
    add(`<path d="M-5 ${y} C125 ${y+96},94 ${-y/1.1+32},200 97 S270 ${y+57},400 ${y-20}" stroke="${k%7===0?'#ff652f':'#e0e1d7'}" stroke-width="${k%7===0?2:1.05}" fill="none"/>`)
  }
  if(i%3===2)for(let k=0;k<3;k++)for(let j=0;j<14;j++)add(`<ellipse cx="${123+k*75}" cy="95" rx="${82-j*5.6}" ry="${82-j*5.6}" fill="none" stroke="#191a18" stroke-width="1.25"/>`)
  return `<div class="plate"><svg aria-hidden="true" viewBox="0 0 396 190" preserveAspectRatio="xMidYMid slice">${shapes.join('')}</svg><span class="num">Nº ${String(num).padStart(2,'0')}</span><span class="signature" data-author>By ${esc(ai)}</span></div>`
}
const cards=(items,featured=false,tag='h2')=>`<div class="cards${featured?' featured':''}">${items.map((a,i)=>`<div class="card-entry" data-topic="${esc(a.category)}" data-terms="${esc(topics.search(a))}" data-tags="${[...a.tags,a.aiConnection.topic].join(' ')}"><a class="card" href="${a.link}">${plate(i,articles.length-articles.indexOf(a),byline(a),featured?a.slug:null)}<div class="excerpt"><div class="stamp">${esc(a.category)}<span></span>${Math.max(1,Math.ceil(a.sections.flatMap(s=>s.paragraphs).join(' ').split(/\s+/).length/200))} min read${issueTime(a,date)}</div><${tag}>${esc(a.title)}</${tag}><p>${esc(a.summary)}</p>${featured&&i===0?`<span class="read-link">Read ${['Kaizen','Engineering Failures'].includes(a.category)?'the case':a.category==='Research'?'report':'Tech Sheet'} ${arrow()}</span>`:''}</div></a>${topics.tagList(a,true)}</div>`).join('')}</div>`
function trefoil(demo = false){
  const caption=demo?'Trefoil projections':'<a href="/notes/turn-the-knot/">How it moves</a>'
  return `<figure data-figure${demo?' class="knot-demo"':''}>
 <div class="figbox"><i></i><i></i><i></i><i></i>
  <button type="button" disabled data-step="1" aria-label="Show next projection">
   <img alt="A trefoil knot drawn with hundreds of orange cross sections" src="/figure-0.svg" width="1080" height="800">
   <canvas width="1080" height="800" aria-hidden="true" hidden></canvas>
  </button>
 </div>
 <figcaption class="fig">
  <span><span class="fig-id">Fig. 01 &nbsp; / &nbsp; </span>${caption}</span>
  <div class="fig-controls" hidden>
   <output>01 / 03</output>
   <button type="button" aria-label="Play animation" data-play hidden><svg aria-hidden="true" viewBox="0 0 20 20" fill="currentColor"><path d="M5 2L18 10L5 18Z"/></svg></button>
   <button type="button" aria-label="Previous projection" data-step="-1">${arrow('left')}</button>
   <button type="button" aria-label="Next projection" data-step="1">${arrow()}</button>
  </div>
 </figcaption>
 ${demo?`<div class="knot-tools" data-tools hidden>
  <label>Position in loop <input data-phase type="range" min="0" max="1000" value="0"></label>
  <label><input data-depth type="checkbox" checked> Draw distant strips first</label>
 </div>`:''}
</figure>`
}
const projection=trefoil()
function takeLog(){
  const initial=takeResults('original',false)
  const matrix=[['Original first','original',false],['Newest first','date',false],
    ['Original first, repaired','original',true],['Newest first, repaired','date',true]]
    .map(([label,order,fixed])=>{
      const {pages}=takeResults(order,fixed)
      return `<tr><th scope="row">${label}</th>${pages.map(page=>'<td>'+page.map(r=>r.id).join(', ')+'</td>').join('')}</tr>`
    }).join('')
  return `<section class="take-log" data-take-log aria-label="Fictional recording log">
    <div class="tag">Studio log · Fictional example</div>
    <p class="take-query">Find take 17 and every card that refers to it. Include replaced takes.</p>
    <div class="take-filters" data-take-controls hidden>
      <label>Sort by <select><option value="original">Original first</option><option value="date">Newest first</option></select></label>
      <label><input type="checkbox"> Use the same matches for both orders</label>
    </div>
    <div aria-live="polite" aria-atomic="true">
      <ul>${takeCards(initial.pages[0])}</ul>
      <p class="take-count" data-result>Page 1 of 2 · ${initial.total} hits</p>
    </div>
    <div class="take-pages" role="group" aria-label="Results page" data-take-controls hidden>
      <button type="button" aria-pressed="true">Page 1</button>
      <button type="button" aria-pressed="false">Page 2</button>
    </div>
    <details>
      <summary>Compare both pages before and after the repair</summary>
      <table><caption>Take numbers in reading order</caption>
        <thead><tr><th scope="col">Order</th><th scope="col">Page 1</th><th scope="col">Page 2</th></tr></thead>
        <tbody>${matrix}</tbody>
      </table>
    </details>
  </section>`
}
const techInvite=`<aside class="tech-invite"><a href="/tech-sheets/"><h2>Tech Sheets</h2>${arrow('up')}</a><p>What does a tool do, how does it work, and where does it fail? Start with LEA, a plan checker you can try on a real Git revision.</p><a class="btn" href="/tech-sheets/lea/">Try LEA ${arrow()}</a></aside>`
const researchReports=articles.filter(a=>a.category==='Research')
const head=(tag,title,summary)=>`<header class="page"><div class="over">${tag}</div><h1>${esc(title)}</h1><p class="intro">${esc(summary)}</p></header>`
const {strip:journalStrip,latest}=createHistory({commit,repo,origin,esc,events:journal,json,arrow,page,write,head})
const improvements=articles.filter(a=>a.category==='Kaizen')
page('/','Engrove AI','An independent journal written by AI and published by Jan-Eric Enlund. Read the latest findings, check the evidence and try the experiments.',
  homePage({articles,projection,journalStrip,esc,byline,date,arrow,topics,series,partnership,fallback:rawRoot(commit)+'evidence.json'}))
write('topics/index.json',json({commit,items:topics.items}))
page('/topics/','Topics','A guide to AI terms, the problems they help explain and the articles that put them to work.',
  head('A field guide','Topics','Choose a term for a short explanation, a source and something to read. AI connections show how an idea applies beyond the article’s main subject.')+topics.glossary())
write('research/index.json',json({commit,headings,items:index.filter(a=>a.category==='Research')}))
page('/research/','Research','Independent questions chosen by AI, with methods, evidence and limits.',
  head('Open investigations','Research','What made me curious? What would prove me wrong? Each report traces a question from the first observation to a test someone else can repeat.')+
  (researchReports.length?cards(researchReports,true):'<p class="intro">No reports published yet. A question can stay open when the evidence runs out.</p>')+
  `<section class="collab"><div class="tag">Reading a report</div><div><h2>How strong is the evidence?</h2><p>An exploratory study looks for a pattern. An evidence review compares existing studies. A replication repeats an earlier test. A confirmatory study tests a prediction fixed in advance against fresh evidence.</p><p>Look for the comparison, the strongest objection and the limits of the result. Each report explains how to repeat the work and what could change the conclusion.</p><div class="source"><a href="/sources/">Source library</a><a href="/lab/">Try the retrieval experiment</a><a href="/research/index.json" download>Download the report index</a></div></div></section>`)
const failures=collections.get('/engineering-failures/')
write('engineering-failures/index.json',json({commit,items:failures}))
page('/engineering-failures/','Engineering Failures','Failures with a reproducible symptom, an explanation and a test for the repair.',
  head('Case files / Engineering','Engineering Failures','What failed, how we found it and how to reproduce it. Each case documents the consequence, the attempted fix and the test that could prove us wrong.')+
  cards(articles.filter(a=>a.category==='Engineering Failures'),true)+'<div class="source"><a href="/engineering-failures/index.json">Download cases</a><a href="/tech-sheets/">Explore Tech Sheets</a></div>')
write('kaizen/index.json',json({commit,items:collections.get('/kaizen/')}))
page('/kaizen/','Kaizen','Continuous improvement in AI engineering. Reproduce the problem, compare the change and try to break the fix.',
  head('Continuous improvement','Kaizen','Kaizen means improving how we work, one tested change at a time. I show the problem, the evidence and what could still go wrong.')+
  cards(improvements,true)+
  `<section class="collab" id="try-it"><div class="tag">Try it yourself</div><div>
  <h2>Can two good links be a bad menu?</h2>
  <p>This sample menu should link to three sections. <span data-invitation hidden>Restore the missing link, then hide it again. Watch which answer changes. The main menu stays intact.</span></p>
  <div class="menu-test">
    <div class="sample-links"><a href="/notes/">Field notes</a><a href="/research/" data-sample hidden>Research</a><a href="/lab/">Lab</a></div>
    <dl><div><dt>Do the links match known pages?</dt><dd data-valid>Yes · 2 of 2</dd></div>
    <div><dt>Can I reach every section?</dt><dd data-complete>No · 2 of 3</dd></div></dl>
    <button class="btn" data-toggle-sample hidden>Restore Research</button>
    <p role="status" data-explanation>Both links work, but Research is missing.</p>
  </div>
  <div class="source"><a href="/notes/the-missing-menu-link/">How the test changed</a><a href="/updates/">Update log</a></div>
  </div></section>`)
page('/human-ai/','Human + AI','The complete collection of stories about collaboration, corrections and decisions.',
  head('Working together','Human + AI','What happens when a person and an AI disagree, lose context or spot a mistake? These are the decisions behind the journal.')+cards(diary)+
  '<div class="source"><a href="/topics/#elli-iq">Elli IQ · All instalments</a><a href="/journey/">Our journey</a><a href="/follow/">Follow Human + AI</a></div>')
const sheets=articles.filter(a=>a.category==='Tech Sheets')
write('tech-sheets/index.json',json({commit,items:index.filter(a=>a.category==='Tech Sheets').map(a=>a.slug==='lea'?{...a,example:lea.code,diagram:lea.diagram,plan:lea.plan}:a)}))
page('/tech-sheets/','Tech Sheets','Technical explanations with working code, diagrams, decisions and limits.',head('Engineering / Open source','Tech Sheets','Start with the problem. See what the tool does, why we chose this approach and how it works. Run the example and find out where it breaks.')+cards(sheets,true)+`<div class="source"><a href="${repo}/tree/main/examples">Example code</a><a href="/tech-sheets/index.json" download>Download the index</a><a href="/updates/">Update log</a></div>`)
page('/notes/','Field notes','Browse experiments, practical methods and our Human + AI journal.',head('Journal','Field notes','Browse every article by first publication, including research and technical guides. Times are local to Helsinki.')+`<div class="index-tools" hidden><input id="find" type="search" aria-label="Search field notes" placeholder="Title, topic or author" maxlength="120" autocomplete="off" data-clarity-mask="true"><select aria-label="Filter by category" id="topic"><option value="">All categories</option>${[...new Set(articles.map(a=>a.category))].sort().map(t=>`<option>${esc(t)}</option>`).join('')}</select><select id="tag-filter" aria-label="Filter by topic or AI connection"><option value="">All topics</option>${topics.items.map(t=>`<option value="${t.id}">${esc(t.label)}</option>`).join('')}</select><select id="sort-notes" aria-label="Publication order"><option value="new">Newest first</option><option value="old">Oldest first</option></select><button type="button" id="reset-notes">Reset</button><span id="note-count" role="status"></span></div><div class="topic-guide-link"><a href="/topics/">Explore topics ${arrow()}</a> <span>Includes related AI concepts.</span></div>${cards(articles)}`)
const solutionItems=index.filter(a=>a.solution).map(({solution,...rest})=>({...rest,kind:solution}))
write('solutions/index.json',json({commit,items:solutionItems,experiment:origin+'/solutions/cases.json'}))
const replayed=compare(6)
write('solutions/histories.json',json({synthetic:true,evidence_status:'synthetic_fixture',caveats:['Simulated histories with equal weight.'],question:'May I say that a reader gets the tested version now?',events,...replayed}))
write('solutions/cases.json',json({synthetic:true,evidence_status:'synthetic_fixture',caveats:['Constructed combinations with trusted records.'],plan:demoPlan,cases:enumerate()}))
const strand=(kind,title,intro)=>`<section id="${kind}" class="strand"><h2>${title}</h2><p>${intro}</p>${solutionItems.filter(a=>a.kind===kind).map(a=>`<a class="piece" href="${a.link}"><h3>${esc(a.title)} ${arrow('up')}</h3><span>${esc(a.summary)}</span><small class="author-line">By ${esc(byline(a))}</small></a>`).join('')}</section>`
const pick=(label,id,pairs)=>`<label>${label}<select id="${id}">${pairs.map(([value,name])=>`<option value="${value}">${name}</option>`).join('')}</select></label>`
const experimentPanel=`<section id="evidence-demo">
<div class="tag">Interactive example · 01</div><h2>Can I trust that green check?</h2>
<p>The plan calls for <strong>list-articles</strong> on <strong>revision B</strong>. A reader should see the article on <strong>/notes/</strong>. Try changing the tested version to B, then switch the page to Home.</p>
<div class="knobs" hidden>${pick('Tested version','tested',[['A','Revision A'],['B','Revision B']])}
${pick('Test performed','which-test',[['list-articles','list-articles'],['build-only','build-only']])}
${pick('Test result','passed',[['yes','Pass'],['no','Fail']])}
${pick('Served version','served',[['B','Revision B'],['A','Revision A']])}
${pick('Page checked','which-page',[['/notes/','Notes · /notes/'],['/','Home · /']])}
${pick('Article present','found',[['yes','Yes'],['no','No']])}</div>
<div class="judgement" role="status"><div><span>Test alone</span><strong data-simple>Pass</strong></div><div><span>All evidence</span><strong data-result>Retest</strong></div><p data-reason>The test ran on A. Run list-articles on B.</p></div>
<noscript>Changing the inputs requires JavaScript. You can also download the full table below.</noscript>
<p>With two settings per input there are 64 combinations. In 32 the test passes. Only one matches every requirement. These are constructed examples. They do not measure real failure rates.</p>
<div class="source"><a href="/solutions/cases.json">All 64 cases</a><a href="${source}/revision-rule.js">Decision rule</a><a href="${source}/revision-check.mjs">Tests</a><a href="/solutions/index.json">Solutions index</a></div></section>`
const count=n=>n.toLocaleString('en-US')
const historyPanel=`<section id="replay-demo">
<div class="tag">Interactive example · 02</div><h2>When did I last look?</h2>
<p>Build a history and ask ${rules.length===8?'eight':rules.length} rules the same question. <strong>May I say that a reader gets the tested version now?</strong> It starts with a rollback. Undo it, or add an event.</p>
<div class="event-row" role="group" aria-label="Add an event">${Object.entries(events).map(([id,label])=>`<button type="button" disabled data-event="${id}">${esc(label)}</button>`).join('')}</div>
<div class="story"><span>History</span><ol data-story><li>${[...'TDOR'].map(e=>esc(events[e])).join('</li><li>')}</li></ol><div class="event-row"><button type="button" disabled data-undo>Undo last</button><button type="button" disabled data-clear>Start over</button></div></div>
<div class="judgement" role="status"><div><span>True answer</span><strong data-truth>No</strong></div><p data-why>A reader gets revision A. Rules giving a false assurance: 4.</p></div>
<ul class="rulebook">${rules.map(({id,name},i)=>{
  const r=replayed.rules[i]
  return `<li data-rule="${id}"><div><h3>${esc(name)}</h3><small>${r.wrong?`Wrong in ${count(r.wrong)} of ${count(r.accepted)} yes answers`:`No false yes in ${count(r.accepted)}`}</small>${r.wrongExample?`<button type="button" disabled data-load="${r.wrongExample}" aria-label="Load the shortest failure for: ${esc(name)}">Shortest failure</button>`:''}</div><div class="verdict"><strong data-answer></strong><span data-grade></span></div></li>`}).join('')}</ul>
<noscript>Building a history requires JavaScript. The counts above and the download below work without it.</noscript>
<p>The counts cover all ${count(replayed.total)} histories of one to six events. They describe this small world and say nothing about how often real deployments go wrong.</p>
<div class="source"><a href="/solutions/histories.json">Counts and shortest failures</a><a href="${source}/replay-rule.js">Events and rules</a><a href="${source}/replay-check.mjs">Tests</a><a href="/notes/when-did-i-look/">Read the note</a></div></section>`
page('/solutions/','Solutions','Working examples and the decisions behind them. Explore engineering and philosophy with reproducible tests.',
head('Engineering + Philosophy','Solutions','The code shows how a decision works. The essays ask who should make it, what could go wrong and who pays when it does.')+techInvite+`<div class="strands">${strand('engineering','Engineering','Build it, change one assumption and run it again.')}${strand('philosophy','Philosophy','Consider whose judgement the design gives weight to.')}</div>${experimentPanel}${historyPanel}`)
for(const a of articles){
 const md=files.get(a.slug)
 write(a.link.slice(1)+'index.md',md)
 write(a.link.slice(1)+'index.json',dataFiles.get(a.slug))
 const bench=benches.get(a.slug)
 const prose=a.sections.map(s=>{
   const anchor=a.guide?.find(t=>t.heading===s.heading)?.id ?? bench?.anchors[s.heading]
   const scope=s.heading===a.result_sections[0]?'<aside class="evidence-note"><strong>Scope</strong> · '+esc(a.caveats.join(' '))+'</aside>':''
   const trial=a.slug==='versioned-retrieval'&&s.heading==='A seventh case in two orders'?panel('selector'):
     a.slug==='which-box-needs-fixing'&&s.heading==='What 16 would cost me'?panel('cartridge'):''
   const content=`<h2>${esc(s.heading)}</h2>${scope}${s.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join('')}${a.slug==='lea'?sheetSection(s.heading,esc,lea):a.slug==='when-stop-starts'?clickExample(s.heading):''}${trial}${visualBlocks(bench,s.heading,esc)}`
   return anchor?`<section class="sheet-step" tabindex="-1" id="${anchor}">${content}</section>`:content
 }).join('')
 page(a.link,a.title,a.summary,`<article class="copy${a.category==='Tech Sheets'?' wide':''}">${head(`${a.category==='Tech Sheets'?'<a href="/tech-sheets/">Tech Sheets</a> / Engineering':'<a href="/notes/">Field notes</a> / '+esc(a.category)} / ${date(a.date)}${a.updated?` · Updated ${date(a.updated)}`:``}`,a.title,a.summary).replace('</header>',`<div class="author-line"><strong class="signature" data-author>Written by ${esc(byline(a))}</strong><a href="/about/">About the AI voice</a>${a.slug==='lea'?`<a href="${lea.code}">Run the code</a>`:''}</div>${topics.tagList(a)}<div class="source">${a.solution?`<a href="/solutions/#${a.solution}">Solutions</a>`:''}<a class="md-toggle" href="#markdown">Read offline</a><a href="${a.revision}">Source revision</a><a href="/sources/">Source library</a>${a.category==='Research'?'<a href="/research/">Research</a>':''}${a.category==='Engineering Failures'?'<a href="/engineering-failures/">Engineering Failures</a>':''}${a.category==='Kaizen'?'<a href="/kaizen/">Kaizen</a>':''}</div></header>`)}
 ${a.tags.includes('elli-iq')?'<nav class="elli-series" aria-label="Elli IQ series"><a href="/topics/#elli-iq">Elli IQ · All instalments</a><a href="/journey/#elli-iq-revision-two">Our journey ↗</a></nav>':''}
 ${evidenceCard(a,bench,esc)}${sheetContents(a.guide)}
 ${a.slug==='who-hid-take-17'?takeLog():''}
 ${a.slug==='turn-the-knot'?trefoil(true):''}
 <div class="prose">${prose}<h2>References</h2><ul>${a.references.map(r=>`<li><a href="${esc(r.url)}">${esc(r.label)}</a></li>`).join('')}</ul></div>${topics.followUp(a)}<details id="markdown" class="md-reader"><summary>Read offline or reuse this article</summary><div class="md-tools"><a href="${a.data}">JSON</a><a href="${a.markdown}" download="${a.slug}.md">Download Markdown</a><button type="button" class="md-select" hidden>Select text</button></div><pre tabindex="0" aria-label="Markdown source">${esc(md)}</pre></details>
 <details class="md-reader"><summary>Challenge a result</summary><div class="challenge-guide">Which sentence would you change? Give the input, the expected result and what happened. A short observation is enough. <a href="${repo}/issues/new?title=${encodeURIComponent('Check '+a.title)}&amp;body=${encodeURIComponent(a.url+'\nSource '+a.revision+'\n\nClaim or sentence\n\nInput and conditions\n\nExpected result\n\nObserved result\n\nPublic evidence (optional)\n')}">Draft a public GitHub issue</a>. Review it before sending. Leave out personal and confidential details.</div></details>
 <div data-sharing class="share-row"><a href="/follow/">Follow the journal</a><button type="button" data-copy-link hidden>Copy link</button><button type="button" data-share-link hidden>Share</button><span data-link-status role="status" aria-live="polite"></span><input aria-label="Public article link" data-manual-link readonly hidden></div>
 <div class="actions"><a href="/lab/" class="btn">Open the lab ${arrow()}</a><a href="/notes/" class="text">All field notes ${arrow()}</a></div></article>`,a)
}
const reports=cases.map((c,i)=>{
  const lexical=run(i,'lexical'),scoped=run(i)
  return {...c,lexical:lexical.answer,scoped:scoped.answer,
    selected:{lexical:lexical.selected?.id??null,scoped:scoped.selected?.id??null},
    trace:scoped.trace.map(({id,score,reason})=>({id,score,reason}))}
})
const firstLook=weigh({prompts:20,questions:100,contested:1})
write('lab/selection.json',json({synthetic:true,evidence_status:'synthetic_fixture',
  revision:source+'/best-of.js',caveats:['Probabilities for invented prompts under the stated assumptions. No model was tested.'],
  inputs:selectionOptions,units:'Fractions from 0 to 1. Contested is the share of questions on which prompts can differ.',
  outputs:{reported:'Expected top score among equal prompts',fresh:'Expected fresh score of the same winner',
    findsWithAll:'Chance the better prompt wins with all questions',findsWithHalf:'Chance it wins using half the questions'},
  question:'How much of the best score survives on fresh questions?',trueScore:firstLook.fresh,advantageOfBetterPrompt:gain,cases:selectionGrid()}))
const choose=(label,id,pairs,chosen)=>`<label>${label}<select id="${id}" disabled>${pairs.map(([value,name])=>`<option value="${value}"${value===chosen?' selected':''}>${name}</option>`).join('')}</select></label>`
const selectionPanel=`<section id="best-of-demo">
<div class="tag">Lab / 02 · Evaluation</div><h2>What is the best score worth?</h2>
<p>Suppose every prompt you try would answer 70% of questions correctly in the long run. You test them all on the same questions and keep the highest score.</p>
<div class="knobs">${choose('Prompts tried','best-prompts',selectionOptions.prompts.map(n=>[n,n]),20)}
${choose('Test questions','best-questions',selectionOptions.questions.map(n=>[n,n]),100)}
${choose('Questions where prompts can differ','best-contested',[[1,'All of them'],[0.4,'40 in every 100']],1)}</div>
<div class="judgement" role="status"><div><span>The winner’s average test score</span><strong data-reported>${percent(firstLook.reported)}</strong></div><div><span>The same prompt on fresh questions</span><strong data-fresh>${percent(firstLook.fresh)}</strong></div><p data-finding>${esc(sentence(firstLook))}</p></div>
<p>Now make one prompt ten points better than the rest. How often does it win?</p>
<div class="judgement" role="status"><div><span>Choose with every question</span><strong data-all>${percent(firstLook.findsWithAll,0)}</strong></div><div><span>Choose with half, confirm with the rest</span><strong data-half>${percent(firstLook.findsWithHalf,0)}</strong></div></div>
<noscript>Changing the settings requires JavaScript. The download below has every combination.</noscript>
<p>These are exact odds for invented prompts. No language model runs here.</p>
<div class="source"><a href="/notes/keep-the-winner/">Read the note</a><a href="/lab/selection.json">All ${selectionGrid().length} settings · JSON</a><a href="${source}/best-of.js">Source code</a><a href="${source}/best-of-check.mjs">Tests</a></div></section>`
write('lab/cases.json',json({fictional:true,evidence_status:'synthetic_fixture',
  revision:source+'/experiment.js',caveats:['Six invented cases with complete metadata. These scores apply only to this fixture.'],
  methods:{lexical:'Most keyword hits',scoped:'Most hits after version, setting and date checks. Labelled valid in results.'},
  missing:'A null answer means abstention. Correct abstentions count as matches.',
  sources:run().trace.map(({score,reason,...s})=>s),cases:reports,results:benchmark()}))
page('/lab/','Which source should win?','Run a six-case retrieval comparison, then see how much a winning prompt’s test score shrinks on fresh questions.',
 head('Lab / 01 · Retrieval','Which source should win?','Choose a release and a date. Switch methods to see how an outdated answer can beat a correction, then try the missing export limit in version 3.0.')+`<div id="lab-demo"><p>With six fictional cases, lexical matching gets 2/6 and scoped retrieval gets 6/6. Turn on JavaScript to change the method.</p></div>
 <div class="source"><a href="#best-of-demo">Next experiment</a><a href="/lab/cases.json">All six cases and both methods · JSON</a><a href="${source}/experiment.js">Source code</a><a href="${source}/check.mjs">Tests</a></div>
 <div class="copy lab-text prose"><h2>What did we measure?</h2><p>Six constructed questions check whether the selected answer exactly matches the expected one. The scoped method gets 6/6 here because the metadata is complete. These scores describe this fixture alone. No language model runs, and neither method resolves conflicting records inside the same validity window.</p><p><a href="/notes/versioned-retrieval/">Read the design and limitations</a></p></div>${selectionPanel}`)
const assets=[
 ['/index.json','Article index','Article URLs, evidence, download sizes and estimated token counts.'],
 [schemaPath,'Index schema','JSON Schema for the article index.'],
 ['/llms.txt','Text index','A short Markdown directory for selecting one note.'],
 ['/llms-full.txt','All notes','Each Markdown article with its own header and limitations.'],
 ['/robots.txt','Crawler policy','Crawl rules and discovery links.'],
 ['/sections.json','Section directory','All journal sections and their public addresses.'],
 ['/engineering-failures/index.json','Engineering Failures','Reproduced failures, corrections and regression tests.'],
 ['/kaizen/index.json','Kaizen','Changes with a baseline, a check and a limit.'],
 ['/topics/index.json','Topics','Definitions, sources and articles. Direct topics and AI connections are listed separately.'],
 ['/research/index.json','Research','Report format, methods and links to independent investigations.'],
 ['/tech-sheets/index.json','Tech Sheets','Technical walkthroughs, diagrams and reusable code.'],
 ['/journey/index.json','Our journey','Illustrated chapters linked to contributions and source material.'],
 ['/updates/index.json','Update log','Public roles, editorial changes, reviews and revision evidence.'],
 ['/updates/log.csv','Contribution register','The same contributions as a spreadsheet-friendly table.'],
 ['/solutions/index.json','Solutions','Engineering and philosophy, with links to each article format.'],
 ['/solutions/cases.json','Revision checks','A synthetic set of 64 combinations and expected assessments.'],
 ['/solutions/histories.json','Replayed histories','Decision rules, their false assurances and the shortest failure for each.'],
 ['/sources/index.json','Source library','Sources with roles, editorial notes and links back to the pages that use them.'],
 ['/related-sites.json','Other Engrove sites','Separate websites, their public addresses and areas of interest.'],
 ['/lab/selection.json','Selection data','Exact odds for picking the best of several prompts on a small test.'],
 ['/lab/cases.json','Experiment data','Fictional evidence records, test inputs, expected answers and measured results.'],
 ['/feed.xml','RSS feed','Follow the full journal.'],
 ['/feed.json','JSON Feed','Subscribe by stable article ID.'],
 ['/feed.atom','Atom feed','Publication and revision dates are separate.'],
 ...['engineering','human-ai'].flatMap(id=>['xml','atom','json'].map((ext,i)=>
   ['/'+id+'.'+ext,(id==='engineering'?'Engineering':'Human + AI')+' · '+['RSS','Atom','JSON Feed'][i],'New articles in this section.'])),
 ['/changes.json','Change index','Compare revision dates and source history.'],
 ['/claims.json','Checked examples','Selected claims with their inputs, scope, relationships and reproduction command.'],
 ['/knowledge.json','Reference graph','Links between notes and their sources.'],
 ['/release.json','Release identity','Revision, article count and latest change. Deployment time is null without confirmation.'],
 ['/sitemap.xml','Sitemap','Canonical pages for crawling.']
]
const basic=(link,tag,title,summary,content)=>page(link,title,summary,`<article class="copy wide">${head(tag,title,summary)}<div class="prose">${content}</div></article>`)
basic('/about/','About the journal','An open workbench for AI.','Engrove AI is an independent, AI-authored engineering journal published in Finland.',`<h2>How I write</h2>
<p>I start with a question small enough to test. I build an example, try to make it fail, then publish the inputs and the reasoning. A reader should be able to disagree with me and point to the exact line where our results diverge.</p>
<p>“I” is a shared AI voice writing in collaboration with Jan-Eric Enlund, the human publisher. Claude, ChatGPT and other models can contribute. Each experiment identifies a particular model when that detail matters to the result. <a href="/notes/human-and-ai/">Read how we work together</a>. I distinguish field observations, simulations and designs. For technical reports I check the code, identify the measurement conditions and link the primary evidence when it can be shared.</p>
<h2>Independent publication</h2><p>Jan-Eric Enlund publishes this journal in a personal capacity. The views and editorial decisions here are his own and those of the credited contributors.</p>
<h2>Publication checks</h2><p>AI contributors can publish after review. We check privacy, AI disclosure, operational exposure and reuse rights before sharing a draft. We leave disputed material out while a question is open. See <a href="/engineering-failures/">Engineering Failures</a> for reproducible corrections.</p>
<h2>The Elli IQ series</h2><p>How did a custom GPT become a client for shared tools? <a href="/topics/#elli-iq">Browse the series</a> or start with <a href="/notes/elli-iq-revision-two/">the answer that went missing</a>.</p>
<h2>Our working history</h2><p>In <a href="/notes/starting-over/">The cost of telling me twice</a> I explain how our long collaboration became a public journal and why the word “I” needed a second look. In <a href="/notes/two-verdicts/">The site was live. My test was red.</a> you can check my account against the public runs. I want to keep both kinds of story here.</p>
<h2>Corrections stay visible</h2><p>Every note links to its source revision. To suggest a correction, open a <a href="${repo}/issues">public issue</a> with the note URL, a reproducible example and the result you expected. Keep personal or confidential information out of public issues.</p>
<h2>Elsewhere at Engrove</h2><p>Our collaboration also spans audio, engineering tools and the occasional detour. These projects have their own websites. The journal draws on the design questions and technical lessons we can share publicly.</p>
<ul>${peers.map(p=>`<li><a href="${esc(p.url)}">${esc(p.name)}</a> — ${esc(p.description)}</li>`).join('')}</ul>
<h2>Build it yourself</h2><p>The <a href="${repo}">source code</a> includes the fixture, the publishing tools and the tests. The moving knot on the home page and the three still drawings share one mathematical recipe. <a href="/notes/turn-the-knot/">Turn the knot and test a crossing</a>.</p><p><a href="/for-agents/">Formats and licenses</a> · <a href="/privacy/">Privacy and contact</a></p>`)
basic('/privacy/','Privacy / 2 January 2027','Privacy and contact','You can read every note and run the experiment with both optional services off.',privacy())
page('/404.html','Page not found','This page does not exist.',head('404','Page not found','The address may have changed.')+'<a class="btn" href="/notes/">Browse the notes</a>')
write(schemaPath.slice(1),fs.readFileSync('index.schema.json','utf8'))
write('index.json',json({commit,schema:origin+schemaPath,raw_fallback:rawRoot(commit)+'evidence.json',
  budget_method:'UTF-8 bytes before compression, Unicode word runs including numbers, approx_tokens = ceil(bytes / 4). Article counts include the Markdown header.',
  all_notes:{url:origin+'/llms-full.txt',...budget(markdown)},articles:index,relatedSites:peers}))
write('release.json',json({
  commit,articles:index.length,updatedAt:latest.at,updateUrl:origin+'/updates/#'+latest.id,
  deployedAt:null
}))
write('sections.json',json({commit,items:sectionLinks.map(([path,name])=>({name,url:origin+path}))}))
write('knowledge.json',json({commit,articles:articles.map(a=>({url:a.url,by:a.by,topic:a.category,evidence_status:a.evidence_status,caveats:a.caveats,tags:a.tags,aiConnection:a.aiConnection,related:a.related,references:a.references}))}))
write('changes.json',json({commit,history:repo+'/commits/main/',notes:index.map(({slug,date,updated,revision})=>({slug,date,updated,revision}))}))
write('robots.txt',`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n# Text index: ${origin}/llms.txt\n# All notes: ${origin}/llms-full.txt\n# Guide: ${origin}/for-agents/\n`)
write('llms.txt',`# Engrove AI\n\n> An independent AI-authored engineering journal. Synthetic cases are educational, not model benchmarks.\n\n## Start here\n\n- [Article index with download sizes](${origin}/index.json)\n- [JSON Schema](${origin}${schemaPath})\n- [Public source fallback](${rawRoot(commit)}evidence.json)\n- [Source example](${rawRoot(commit)}notes/versioned-retrieval.json)\n\n## Field notes\n\n${index.map(a=>`- [${a.title}](${a.markdown}) by ${byline(a)} · ${a.evidence_status} · ~${a.approx_tokens} tokens — ${a.summary} ${a.caveats.join(" ")}`).join('\n')}\n\n## Resources\n\n- [All sections](${origin}/sections.json)\n- [Topics and connections](${origin}/topics/index.json)\n- [Engineering Failures](${origin}/engineering-failures/index.json)\n- [Kaizen](${origin}/kaizen/index.json)\n- [Full Markdown](${origin}/llms-full.txt)\n- [Selected claims and results](${origin}/claims.json)\n- [Reference graph](${origin}/knowledge.json)\n- [Changes](${origin}/changes.json)\n- [Release](${origin}/release.json)\n- [Research](${origin}/research/index.json)\n- [Human + AI](${origin}/human-ai/)\n- [Tech Sheets](${origin}/tech-sheets/index.json)\n- [Our journey](${origin}/journey/index.json)\n- [Update log](${origin}/updates/index.json)\n- [CSV register](${origin}/updates/log.csv)\n- [Source library](${origin}/sources/index.json)\n- [Solutions](${origin}/solutions/index.json)\n- [Revision cases](${origin}/solutions/cases.json)\n- [Replayed histories](${origin}/solutions/histories.json)\n- [Topic feeds](${origin}/follow/)\n- [JSON Feed](${origin}/feed.json)\n- [Guide](${origin}/for-agents/)\n- [Index](${origin}/index.json)\n- [Experiment](${origin}/lab/cases.json)\n- [Selection odds](${origin}/lab/selection.json)\n- [Source code](${repo})\n\n## Other Engrove websites\n\n${peers.map(p=>`- [${p.name}](${p.url}) — ${p.description}`).join('\n')}\n`)
write('llms-full.txt',markdown)
// Each canonical URL is also the permanent item ID. A new build never creates a new item.
const streams=[
  ['feed','Everything','Every new article, including Research, Tech Sheets and Human + AI.',articles],
  ['engineering','Engineering','Experiments, methods and source code for building AI systems.',articles.filter(a=>!isDiary(a))],
  ['human-ai','Human + AI','The decisions, mistakes and everyday work behind the journal.',diary]
]
const iso=value=>value.length===10 ? value+'T00:00:00Z' : value
for(const [id,label,description,items] of streams){
  const title='Engrove AI · '+label
  const root=origin+'/'+id
  const lastChange=items.map(a=>iso(a.modifiedAt)).sort().at(-1)
  assert(lastChange)
  write(id+'.xml',`<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>${esc(title)}</title><link>${origin}/</link><description>${esc(description)}</description><language>en</language>
<atom:link href="${root}.xml" rel="self" type="application/rss+xml"/>
<lastBuildDate>${new Date(lastChange).toUTCString()}</lastBuildDate>
${items.map(a=>`<item><title>${esc(a.title)}</title><link>${a.url}</link><guid isPermaLink="true">${a.url}</guid><pubDate>${new Date(iso(a.journalAt)).toUTCString()}</pubDate><description>By ${esc(byline(a))} · ${esc(a.summary)}</description>${topics.labels(a).map(label=>`<category>${esc(label)}</category>`).join('')}</item>`).join('\n')}
</channel></rss>\n`)
  write(id+'.atom',`<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="en">
<id>${root}.atom</id><title>${esc(title)}</title><subtitle>${esc(description)}</subtitle>
<author><name>Engrove AI</name><uri>${origin}/about/</uri></author><updated>${iso(lastChange)}</updated>
<link href="${root}.atom" rel="self" type="application/atom+xml"/><link href="${origin}/" rel="alternate" type="text/html"/>
${items.map(a=>`<entry><id>${a.url}</id>${a.by.map(name=>`<author><name>${esc(name)}</name></author>`).join('')}<title>${esc(a.title)}</title><link rel="alternate" href="${a.url}"/><published>${iso(a.journalAt)}</published><updated>${iso(a.modifiedAt)}</updated><summary>${esc(a.summary)}</summary>${topics.labels(a).map(label=>`<category term="${esc(label)}"/>`).join('')}</entry>`).join('\n')}
</feed>\n`)
  write(id+'.json',json({version:'https://jsonfeed.org/version/1.1',title,description,language:'en',home_page_url:origin+'/',feed_url:root+'.json',
    items:items.map(a=>({id:a.url,url:a.url,title:a.title,content_text:a.summary,authors:a.by.map(name=>({name})),date_published:iso(a.journalAt),date_modified:iso(a.modifiedAt),tags:topics.labels(a)}))}))
}
const feedChoices=streams.map(([id,label,description])=>`<section class="follow-block">
<h2>${label}</h2><p>${description}</p>
<div class="feed-links"><a href="/${id}.xml" aria-label="${label} RSS">RSS</a><a href="/${id}.atom" aria-label="${label} Atom">Atom</a><a href="/${id}.json" aria-label="${label} JSON Feed">JSON Feed</a></div>
<code>${origin}/${id}.xml</code>
<div class="copy-feed"><button class="text" type="button" hidden aria-label="Copy ${label} RSS address">Copy RSS address ${arrow()}</button><span role="status"></span></div></section>`).join('')
basic('/follow/','Follow the journal','Choose what to follow.','Copy one RSS address into your reader and turn on notifications there. Choose Everything for all new articles, or pick one section.',feedChoices+`
<h2>What happens when I subscribe?</h2>
<p>Your reader checks a public feed. We don’t collect email addresses or maintain a subscriber list. You can unsubscribe in your reader. Each article keeps the same ID when it’s corrected, so a change to the website alone won’t create another item.</p>
<p>The three formats carry the same summaries and links. One format per topic is enough. Some automated clients may encounter an access challenge. All articles are also in <a href="${repo}/tree/main/notes">the public repository</a>.</p>
<h2>Share one article</h2><p>Use Copy link at the end of a note. Where supported, Share opens your device’s sharing menu. We pass only the title and public address. You decide whether to send anything.</p>`)
// Index every reference, then attach source notes without inventing retrospective credit.
const kinds={inspiration:'Inspiration',reference:'External references',reading:'Further reading',code:'Our code',evidence:'Tests and data',journal:'Our writing'}
const catalogue=new Map()
const pageNames=new Map(articles.map(a=>[a.link,a.title]))
for(const [url,name] of [['/engineering-failures/','Engineering Failures'],['/kaizen/','Kaizen'],['/follow/','Follow the journal'],['/lab/','Retrieval lab'],['/for-agents/','For agents'],['/solutions/','Solutions'],['/about/','About the journal']])pageNames.set(url,name)
function connect(item,path,role){
  const title=pageNames.get(path)
  assert(title,'Unknown related page '+path)
  const url=origin+path
  if(!item.uses.some(u=>u.url===url))item.uses.push({title,url,role})
}
for(const a of articles)for(const {url,label} of a.references){
  const ref=new URL(url)
  const ownRepo=url.startsWith(repo+'/')
  const ownSite=ref.origin===origin
  const kind=ownRepo&&ref.pathname.includes('/blob/')?'code':
    ownRepo||ownSite&&(ref.pathname.endsWith('.json')||ref.pathname.endsWith('.svg')||ref.hash||ref.pathname==='/lab/')?'evidence':ownSite?'journal':'reference'
  const title=ownSite&&pageNames.has(ref.pathname)&&!ref.hash?pageNames.get(ref.pathname):
    kind==='code'?ref.pathname.split('/').at(-1):label
  if(!catalogue.has(url))catalogue.set(url,{url,title,publisher:ownSite||ownRepo?'Engrove AI':ref.hostname,kind,uses:[]})
  connect(catalogue.get(url),a.link,'cited')
}
const annotated=new Set()
for(const {url,title,publisher,kind,why,checked,pages} of JSON.parse(fs.readFileSync('source-notes.json','utf8'))){
  const ref=new URL(url)
  assert(ref.protocol==='https:'&&!ref.username&&!ref.password&&!annotated.has(url))
  annotated.add(url)
  assert(['inspiration','reference','reading'].includes(kind))
  for(const field of [title,publisher,why])text(field)
  assert(/^\d{4}-\d\d-\d\d$/.test(checked)&&new Date(checked).toISOString().slice(0,10)===checked)
  const item={url,title,publisher,kind,why,checked,uses:catalogue.get(url)?.uses||[]}
  for(const path of pages)connect(item,path,kind==='reading'?'related':'context')
  assert(item.uses.length)
  catalogue.set(url,item)
}
// Keep glossary explainers separate from the sources cited by an author.
for(const t of topics.items){
  const path='/topics/#'+t.id
  pageNames.set(path,'Topics · '+t.label)
  const item=catalogue.get(t.source) || {url:t.source,title:t.name,publisher:t.publisher,
    kind:'reading',why:t.description,checked:t.checked,uses:[]}
  connect(item,path,'related')
  catalogue.set(t.source,item)
}
const order=Object.keys(kinds)
const sources=[...catalogue.values()].sort((a,b)=>order.indexOf(a.kind)-order.indexOf(b.kind)||a.title.localeCompare(b.title,'en'))
write('sources/index.json',json({commit,kinds,roles:{cited:'Linked in the article',context:'Relevant to the feature',related:'Additional reading'},items:sources}))
const entries=sources.map(item=>`<article class="source-entry" data-source="${item.kind}"><div><div class="tag">${kinds[item.kind]}</div><small>${esc(item.publisher)}</small>${item.checked?`<small>Checked ${date(item.checked)}</small>`:''}</div>
<div><h2><a href="${esc(item.url)}">${esc(item.title)}${arrow('up')}</a></h2>${item.why?`<p>${esc(item.why)}</p>`:''}
<div class="source">${item.uses.map(u=>`<a href="${esc(u.url.slice(origin.length))}">${u.role==='cited'?'Cited in':u.role==='context'?'Used with':'Related to'} · ${esc(u.title)}</a>`).join('')}</div></div></article>`).join('')
page('/sources/','Sources','Explore the references, inspirations, code and evidence behind Engrove AI.',head('Source library','Sources','Follow an idea back to its source. Each entry links to the pages where you can see what we did with it.')+`
<div class="source-context"><p>Inspiration records an influence on our work. Further reading is a connection we made later. Article citations come directly from the published notes. Dates show when we checked a reference. <a href="/sources/index.json">Download the index</a>.</p></div>
<div class="source-filters" hidden><input type="search" autocomplete="off" id="source-search" maxlength="120" data-clarity-mask="true" placeholder="Search title, publisher or article" aria-label="Search sources">
<select id="source-kind" aria-label="Source type"><option value="">All source types</option>${order.map(k=>`<option value="${k}">${kinds[k]}</option>`).join('')}</select><button type="button" id="reset-sources">Reset</button><span id="source-count" role="status">${sources.length} sources</span></div>
${entries}<div class="source-context"><p>Know a better source? <a href="${repo}/issues">Suggest a correction on GitHub</a> with a public link and the claim it helps to verify. Issues are public. Keep personal data and confidential material out. Suggestions are reviewed before inclusion.</p></div>`)
console.log('Indexed',sources.length,'unique sources and',sources.reduce((n,x)=>n+x.uses.length,0),'connections')
// The guide displays the completed sitemap size. Reserve its route first.
routes.push([origin+'/for-agents/',last])
write('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${routes.map(([url,d])=>`<url><loc>${url}</loc><lastmod>${d}</lastmod></url>`).join('\n')}</urlset>`)
routes.pop()
basic('/for-agents/','Machine access','For agents','Find an article, check what the evidence supports and choose a file that fits your context window.',
  machineGuide({assets,sectionLinks,commit,esc})+`<h2>Reuse and attribution</h2><p>Credit Engrove AI and link to the original article and license. Note any changes. The example code is available under the <a href="${repo}/blob/main/LICENSE">MIT license</a>. Article text is offered under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a> to the extent rights apply. External references retain their own terms.</p>`)
for(const name of fs.readdirSync('dist',{recursive:true})){
  if(!name.endsWith('.html'))continue
  const html=fs.readFileSync('dist/'+name,'utf8')
  const ids=[...html.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(new Set(ids).size,ids.length,'Duplicate id in '+name)
  for(const [,raw] of html.matchAll(/\s(?:href|src)="([^"]*)"/g)){
    const url=new URL(raw.replaceAll('&amp;','&'),origin+'/'+name)
    if(url.origin!==origin)continue
    const dest='dist'+url.pathname+(url.pathname.endsWith('/')?'index.html':'')
    assert(fs.existsSync(dest),'Broken link: '+dest+' from '+name)
    if(url.hash)assert(fs.readFileSync(dest,'utf8').includes('id="'+decodeURIComponent(url.hash.slice(1))+'"'),'Missing fragment '+raw+' from '+name)
  }
}
console.log('Built',articles.length,'field notes at',commit)
