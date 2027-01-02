import {createHash} from 'node:crypto'
import {prepareBench,markdownBlocks,visualBlocks} from './workbench.mjs'
import {checkPublicText} from './publication.mjs'
import {claims} from './claims.mjs'
import {checkArticle,checkDirectory,checkHTTP,reportDomain} from './machine-check.mjs'
import {compareFormats,splitMarkdown} from './format-parity.js'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'

const site = 'https://ai.engroveaudio.com'
const args = process.argv.slice(2)
const pages = args[0] === '--pages'
if (pages) args.shift()
const target = pages ? 'https://engrove-ai.pages.dev' : site
const local = args[0] === '--local'
if (local) args.shift()
const [sha, slug] = args
const valid = s => typeof s === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s)
if (args.length > 2 || !/^[a-f0-9]{40}$/i.test(sha) || (slug !== undefined && !valid(slug))) {
  console.error('Usage: node verify.mjs [--local|--pages] <full commit SHA> [slug]')
  process.exit(2)
}

// A CSV field can contain commas, doubled quotes and line breaks.
function csvRows(text) {
  const csv = text.replace(/^\uFEFF/, '').replace(/\r?\n$/, '')
  const cells = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/y
  const records = []
  let row = []
  while (true) {
    const cell = cells.exec(csv)
    assert(cell, 'Invalid CSV in update log')
    row.push(cell[1] === undefined ? cell[2] : cell[1].replaceAll('""', '"'))
    if (cell[3] === ',') continue
    records.push(row)
    if (!cell[3]) return records
    row = []
  }
}

function checkHistory(journey, updates, storyText, logText, csv, home, sitemap, guide) {
  const story = JSON.parse(storyText)
  const log = JSON.parse(logText)
  const revision = sha.toLowerCase()
  assert.equal(story.commit, revision, 'Stale journey index')
  assert.equal(log.commit, revision, 'Stale updates index')
  assert(Array.isArray(story.scenes) && story.scenes.length >= 2, 'Missing journey scenes')
  assert(Array.isArray(log.entries) && log.entries.length, 'Missing updates')
  const latest = log.entries[0]
  assert(home.includes('class="latest-update" href="/updates/#'+latest.id+'"'))
  assert(home.includes('Updated <time datetime="'+latest.at+'">'))
  const byId = new Map(log.entries.map(e => [e.id, e]))
  const commits = new Set()
  for (const entry of log.entries) {
    const {sha: hash, title, kind, credits} = entry
    assert(title?.trim() && kind?.trim() && Array.isArray(credits) &&
      credits.every(c => c.name?.trim() && c.role?.trim()), 'Incomplete update ' + entry.id)
    if (hash === null) continue
    assert(/^[a-f0-9]{40}$/.test(hash), 'Invalid commit for ' + entry.id)
    commits.add(hash)
  }
  const original = [
    '0182a555ee489d0af8753dc004d186132a1f4183',
    'd5c0bfd81eaabbfedd95b6d7fc7c4a953251c378',
    '5f6f3545a3d49bd8dad4aa4104b26f2286d96cd0',
    '9cef76f96ef0ce831bf7445e6d2ecad9b92c7c7f',
    '4d2782f5af96c00855461c32e5ed1bcc4af10807',
    'ecc932c8565d8e5842f8243621a52f5c2dbff504',
    '9aa01275016644b00608790099e5f1c1dba8a03b',
    'a7c8510171fd82a7bd40640c078bc7d3f2559e38',
    'c6c866b305a18b2b6a3065507124a89d2af84eb4',
    '25f40b42001634e81395fb9909c9dbabae24d6e6',
    '71b4ad132ded5867d58e9caa7465f952637934e0',
    '6c24aca2dc9fbd60c8ac384d4ab6b960c399f19a',
  ]
  for (const hash of original) assert(commits.has(hash), 'Update log lost revision ' + hash)
  for (const [path, html, marker, items] of [
    ['/journey/', journey, 'data-scene', story.scenes],
    ['/updates/', updates, 'data-update', log.entries]
  ]) {
    const links = [path, path + 'index.json']
    assert(links.some(link => home.includes('href="' + link + '"') || home.includes('href="' + site + link + '"')),
      'Missing home link to ' + path)
    assert(links.some(link => sitemap.includes('<loc>' + site + link + '</loc>')), 'Missing sitemap URL ' + path)
    assert(links.some(link => guide.includes('href="' + link + '"')), 'Missing HTML directory link to ' + path)
    const ids = items.map(i => i.id)
    assert(new Set(ids).size === ids.length && ids.every(id => valid(id) && byId.has(id)),
      'Duplicate or unlinked IDs in ' + path)
    const tags = html.match(new RegExp('<[^<>]+\\s' + marker + '(?=[\\s=>])[^<>]*>', 'g')) || []
    const rendered = tags.map(tag => tag.match(/\sid="([^"]+)"/)?.[1])
    assert.deepEqual(rendered.sort(), ids.sort(), 'HTML and JSON disagree at ' + path)
  }
  const [header, ...rows] = csvRows(csv)
  const id = header.indexOf('id'), hash = header.indexOf('sha')
  assert(id >= 0 && hash >= 0, 'Update CSV needs id and sha columns')
  const seen = new Set()
  for (const row of rows) {
    assert(row.length === header.length && byId.has(row[id]) && !seen.has(row[id]), 'Unexpected update CSV row')
    assert.equal(row[hash], byId.get(row[id]).sha ?? '', 'CSV revision differs for ' + row[id])
    seen.add(row[id])
  }
  assert.equal(seen.size, byId.size, 'Missing update CSV rows')
  for (const text of [updates, logText, csv]) {
    assert(!/mailto\s*:|[\w.%+-]+@[\w.-]+\.[a-z]{2,}/i.test(text), 'Email in public updates')
  }
  console.log('Verified journey, update history and CSV:', story.scenes.length, 'scenes and', seen.size, 'entries')
}

async function verify() {
  const signal = AbortSignal.timeout(45000)
  async function get(path) {
    if (local) return readFile('dist' + path + (path.endsWith('/') ? 'index.html' : ''), 'utf8')
    const response = await fetch(target + path, { signal, redirect: 'error', cache: 'no-store' })
    assert.equal(response.status, 200, path + ' returned HTTP ' + response.status)
    if(['/llms.txt','/llms-full.txt'].includes(path))assert.match(response.headers.get('content-type')||'',/^text\/plain\b/i,path)
    return response.text()
  }
  async function check(path, pattern) {
    const body = await get(path)
    assert(pattern.test(body), 'Unexpected content at ' + path)
    return body
  }

  const release = JSON.parse(await get('/release.json'))
  assert.equal(release.commit, sha.toLowerCase(), 'Release commit is ' + release.commit)
  const catalogue=JSON.parse(await get('/index.json'))
  const {commit,articles,relatedSites}=catalogue
  assert.equal(commit, release.commit, 'Stale article index')
  assert(Array.isArray(articles) && articles.length === release.articles, 'Article count mismatch')
  const checked=JSON.parse(await get('/claims.json'))
  const originals=await Promise.all(articles.map(async a=>({...a,...JSON.parse(await readFile('notes/'+a.slug+'.json','utf8'))})))
  const benches=prepareBench(originals,'https://github.com/Engrove/engrove-ai/blob/'+commit,s=>assert(s?.trim()))
  assert.deepEqual(checked,claims(originals,commit),'Inconsistent claims or results')
  for (const path of ['/llms.txt','/for-agents/']) assert((await get(path)).includes('/claims.json'))
  console.log('Verified',checked.nodes.length,'scoped results and',checked.edges.length,'relationships')
  const bySlug = new Map()
  for (const article of articles) {
    const {slug: id, title, category, url} = article
    assert(valid(id) && !bySlug.has(id) && typeof title === 'string' && title.trim(), 'Invalid article ' + id)
    const path = (category === 'Tech Sheets' ? '/tech-sheets/' : '/notes/') + id + '/'
    assert.equal(url, site + path, 'Wrong article URL for ' + id)
    assert.equal(article.link, path)
    assert.equal(article.markdown, url + 'index.md')
    assert.equal(article.data, url + 'index.json')
    bySlug.set(id, article)
  }
  if (slug) assert(bySlug.has(slug), 'Missing article ' + slug)

  const page = /<html\b/i
  const [sitemap, guide, start, privacy, sites, solutions] = await Promise.all([
    check('/sitemap.xml', /<urlset\b/i),
    check('/llms.txt', /^\s*[^<\s]/),
    check('/', page), check('/privacy/', page), get('/related-sites.json'),
    check('/solutions/', page),
    ...['/lab/', '/for-agents/', '/follow/', '/sources/'].map(path => check(path, page))
  ])
  const history = await Promise.all([
    check('/journey/', page), check('/updates/', page), get('/journey/index.json'),
    get('/updates/index.json'), get('/updates/log.csv')
  ])
  const agentHTML=await get('/for-agents/')
  checkHistory(...history, start, sitemap, agentHTML)
  const logEntries = JSON.parse(history[3]).entries
  const newest = logEntries[0]
  // Check the generated order against the published evidence, independently of the builder.
  const first=new Map()
  for(const [rank,event] of logEntries.entries()){
    if(!event.reported) for(const path of event.files||[]) first.set(path,{rank,at:event.at})
  }
  const localDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Helsinki',year:'numeric',month:'2-digit',day:'2-digit'})
  let previous
  for(const article of articles){
    const row=first.get('notes/'+article.slug+'.json')
    assert(row,'Missing journal entry for '+article.slug)
    if(previous) assert(previous.date>article.date || (previous.date===article.date && previous.rank<=row.rank),'Out of order: '+article.slug)
    const precise=row.at.length>10 && localDay.format(new Date(row.at))===article.date
    assert.equal(article.journalAt,precise ? row.at : article.date)
    previous={date:article.date,rank:row.rank}
  }
  const front=start.split('<div class="front-stories">')[1].split('</section>')[0]
  const leads=articles.slice(0,4)
  assert.deepEqual([...front.matchAll(/<a class="card" href="([^"]+)"/g)].map(m=>m[1]),leads.map(a=>a.link))
  assert.deepEqual([...front.matchAll(/<time datetime="([^"]+)"/g)].map(m=>m[1]),leads.map(a=>a.journalAt))
  assert(start.includes('class="btn" href="'+leads[0].link+'">Read the latest'))
  console.log('Verified latest articles against first appearances in the public register')
  assert.equal(release.updatedAt,newest.at)
  assert.equal(release.updateUrl,newest.url)
  assert(release.deployedAt===null || (typeof release.deployedAt==='string' &&
    release.deployedAt.endsWith('Z') && Number.isFinite(Date.parse(release.deployedAt))))
  if(local) assert.equal(release.deployedAt,null)
  for(const name of ['feed','engineering','human-ai']){
    const expected=articles.filter(a=>name==='feed'||(a.category==='Human + AI')===(name==='human-ai')).map(a=>a.url)
    const [rss,atom,feed]=await Promise.all(['xml','atom','json'].map(extension=>get('/'+name+'.'+extension)))
    const rssIds=Array.from(rss.matchAll(/<guid[^>]*>([^<]+)<\/guid>/g),m=>m[1])
    const atomIds=Array.from(atom.matchAll(/<entry><id>([^<]+)<\/id>/g),m=>m[1])
    const times=expected.map(url=>Date.parse(articles.find(a=>a.url===url).journalAt))
    assert.deepEqual([...rss.matchAll(/<pubDate>([^<]+)<\/pubDate>/g)].map(m=>Date.parse(m[1])),times)
    assert.deepEqual([...atom.matchAll(/<published>([^<]+)<\/published>/g)].map(m=>Date.parse(m[1])),times)
    assert.deepEqual(JSON.parse(feed).items.map(a=>Date.parse(a.date_published)),times)
    assert.deepEqual(rssIds,expected,'RSS items for '+name)
    assert.deepEqual(atomIds,expected,'Atom items for '+name)
    assert.deepEqual(JSON.parse(feed).items.map(item=>item.id),expected,'JSON Feed items for '+name)
  }
  console.log('Verified all nine feeds against the article index')
  const peers=JSON.parse(sites)
  assert.deepEqual(peers,relatedSites)
  for(const {name,url} of peers){
    assert(start.includes('href="'+url+'">'+name+'</a>')&&agentHTML.includes('href="/related-sites.json"'))
  }
  console.log('Verified related sites in HTML, JSON and the full directory',peers.length)
  assert(privacy.includes('After you opt in, your selected tools are on by default') && !/two-month retention|we do not export visitor logs|contact details on/i.test(privacy))
  assert(privacy.includes('https://github.com/Engrove/Issues/issues/new?template=engrove-ai-contact.yml') && privacy.includes('Requests on GitHub are public.') && privacy.includes('https://github.com/Engrove/engrove-ai/issues') && !/mailto\s*:|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(privacy),'Check contact route')
  console.log('Privacy page has GitHub contact and no email address')
  const sourceCatalogue=JSON.parse(await get('/sources/index.json'))
  const graph=JSON.parse(await get('/knowledge.json'))
  assert.equal(sourceCatalogue.commit,sha.toLowerCase())
  assert.equal(graph.commit,commit)
  assert.deepEqual(graph.articles.map(({url,by,topic})=>({url,by,topic})),
    articles.map(({url,by,category})=>({url,by,topic:category})),'Reference graph coverage')
  const bySource=new Map(sourceCatalogue.items.map(i=>[i.url,i]))
  assert.equal(bySource.size,sourceCatalogue.items.length)
  for(const a of graph.articles)for(const r of a.references)assert(bySource.get(r.url)?.uses.some(x=>x.url===a.url&&x.role==='cited'),'Missing source for '+a.url)
  console.log('Verified source library and article citations',bySource.size)
  const directory=JSON.parse(await get('/solutions/index.json'))
  const sample=JSON.parse(await get('/solutions/cases.json'))
  assert.equal(directory.commit,commit)
  assert.deepEqual(directory.items,articles.filter(a=>a.solution).map(({solution,...rest})=>({...rest,kind:solution})))
  assert(sample.synthetic && sample.cases.length===64 && sample.cases.filter(c=>c.assessment==='Observed').length===1)
  console.log('Verified Solutions index and 64 synthetic cases')
  const replayed=JSON.parse(await get('/solutions/histories.json'))
  assert(replayed.synthetic && replayed.total>0 && replayed.rules.length>0)
  for(const r of replayed.rules)assert((r.wrong===0)===(r.wrongExample===null),'Missing counterexample for '+r.id)
  const selection = JSON.parse(await get('/lab/selection.json'))
  assert(selection.synthetic && selection.cases.length > 0 && selection.cases.every(c => c.prompts === 1 || c.reported > c.fresh))
  const sheetsPath = '/tech-sheets/'
  const leaPath = sheetsPath + 'lea/'
  assert.equal(bySlug.get('lea')?.category, 'Tech Sheets', 'Missing LEA tech sheet')
  const [sheets, indexText, diagram, plan] = await Promise.all([
    check(sheetsPath, page), get(sheetsPath + 'index.json'),
    check(leaPath + 'architecture.svg', /<svg\b/i), get(leaPath + 'plan.jsonl')
  ])
  const index = JSON.parse(indexText)
  assert.equal(index.commit, commit, 'Stale Tech Sheets index')
  const identities = items => items.map(a => [a.slug, a.category, a.url]).sort()
  assert.deepEqual(identities(index.items), identities(articles.filter(a => a.category === 'Tech Sheets')))
  function requireLink(html, from, to) {
    const anchors = html.matchAll(/<a\b[^>]*\shref="([^"]+)"/gi)
    assert(Array.from(anchors, m => new URL(m[1], site + from).href).includes(site + to),
      'Missing link from ' + from + ' to ' + to)
  }
  const research = await check('/research/', page)
  const directoryResearch = JSON.parse(await get('/research/index.json'))
  assert.equal(directoryResearch.commit, commit)
  assert.deepEqual(directoryResearch.items, articles.filter(a => a.category === 'Research'))
  assert(directoryResearch.headings.includes('Reproduction'))
  requireLink(start, '/', '/research/')
  requireLink(research, '/research/', '/research/index.json')
  for (const item of directoryResearch.items) requireLink(research, '/research/', item.link)
  requireLink(start, '/', sheetsPath)
  requireLink(solutions, '/solutions/', sheetsPath)
  requireLink(sheets, sheetsPath, leaPath)
  assert(sitemap.includes('<loc>' + site + sheetsPath + '</loc>'), 'Tech Sheets missing from sitemap')
  assert(diagram.includes('</svg>'), 'Incomplete LEA diagram')
  const tasks = plan.trim().split(/\r?\n/).map(line => JSON.parse(line))
  assert.deepEqual(tasks.map(t => [t.id, t.dependsOn]), [
    ['source', []], ['index', ['source']], ['publish', ['index']]
  ], 'Wrong LEA task plan')
  assert.deepEqual(tasks[0].evidence, {revision:'r1', passed:true})
  const [allText,changeText,labText]=await Promise.all(['/llms-full.txt','/changes.json','/lab/cases.json'].map(get))
  const changes=JSON.parse(changeText), lab=JSON.parse(labText)
  assert.equal(changes.commit,commit)
  assert.deepEqual(changes.notes,articles.map(({slug,date,updated,revision})=>({slug,date,...(updated?{updated}:{}),revision})))
  assert.deepEqual(lab.results,{lexical:2,valid:6,total:6})
  assert(lab.fictional && lab.cases.length===6)
  assert(agentHTML.includes('href="/research/index.json"') && agentHTML.includes('href="/human-ai/"'))
  const sections=['/engineering-failures/','/topics/','/notes/','/research/','/lab/','/solutions/','/kaizen/','/tech-sheets/','/human-ai/','/sources/','/for-agents/','/follow/','/journey/','/updates/','/about/','/privacy/']
  const routes=['/',...sections,...articles.map(a=>a.link)]
  assert.deepEqual(Array.from(sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),m=>m[1]).sort(),routes.map(p=>site+p).sort())
  const [kaizenText,sectionText,robots]=await Promise.all(['/kaizen/index.json','/sections.json','/robots.txt'].map(get))
  const failures=JSON.parse(await get('/engineering-failures/index.json'))
  assert.equal(failures.commit,commit)
  assert.deepEqual(failures.items,articles.filter(a=>a.category==='Engineering Failures'))
  assert(failures.items.some(a=>a.slug==='the-second-eviction'))
  const kaizen=JSON.parse(kaizenText),menu=JSON.parse(sectionText)
  assert.equal(kaizen.commit,commit)
  assert.deepEqual(kaizen.items,articles.filter(a=>a.category==='Kaizen'))
  assert(kaizen.items.length>0)
  assert.equal(menu.commit,commit)
  assert.deepEqual(menu.items.map(a=>a.url).sort(),sections.map(s=>site+s).sort())
  assert(menu.items.every(a=>a.name?.trim()))
  for(const path of ['/sections.json','/topics/index.json','/engineering-failures/index.json','/kaizen/index.json','/index.json','/knowledge.json','/release.json','/changes.json','/llms-full.txt']){
    assert(agentHTML.includes('href="'+path+'"'),'Missing full directory link '+path)
  }
  const findings=JSON.parse(await readFile('reading-guide.json','utf8'))
  const shortLines=guide.split('\n').filter(line=>line.startsWith('- ['))
  const articleLines=shortLines.filter(line=>line.includes('/index.md)'))
  assert.equal(articleLines.length,articles.length)
  assert.equal(shortLines.length-articleLines.length,8)
  for(const path of ['/index.json','/for-agents/','/llms-full.txt','/feed.json','/claims.json','/schemas/index.schema.json']){
    assert.equal(shortLines.filter(line=>line.includes('('+site+path+')')).length,1,path)
  }
  assert(guide.includes('https://engrove-ai.pages.dev/for-agents/#articles')&&agentHTML.includes('id="articles"'))
  assert(guide.includes('notes/<slug>.json')&&guide.includes('## Names in the journal'))
  const chosen=start.split('id="reading-list">')[1].split('</section>')[0]
  const picked=[...chosen.matchAll(/<a href="([^"]+)"/g)].map(m=>m[1])
  assert.equal(picked.length,6)
  assert.deepEqual(picked.map(path=>site+path+'index.md'),articleLines.slice(0,6).map(line=>line.match(/\]\(([^)]+)\)/)[1]))
  assert.deepEqual([...agentHTML.matchAll(/<li data-reading="([^"]+)"/g)].map(m=>m[1]).sort(),articles.map(a=>a.slug).sort())
  for(const a of articles){
    const row=articleLines.filter(line=>line.includes('('+a.markdown+')'))
    assert.equal(row.length,1,a.slug)
    for(const fact of [a.title,a.category,a.evidence_status,a.by.join(' + '),'~'+a.approx_tokens+' tokens',findings[a.slug].insight])assert(row[0].includes(fact),a.slug+' '+fact)
    const item=agentHTML.split('<li data-reading="'+a.slug+'">')[1].split('</li>')[0]
    assert.deepEqual([...item.matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['','index.md','index.json'].map(s=>a.link+s),a.slug)
  }
  console.log('Verified six starting points and local article links in all three formats for',articles.length,'articles')
  assert(robots.split(/\r?\n/).some(line=>line.trim()==='Sitemap: '+site+'/sitemap.xml'),'Sitemap not advertised in robots.txt')
  if(local){
    assert(/User-agent: \*\s+Allow: \//.test(robots))
    assert((await get('/404.html')).includes('<meta name="robots" content="noindex">'))
  }
  const topics=JSON.parse(await get('/topics/index.json'))
  const taxonomy=JSON.parse(await readFile('topics.json','utf8'))
  assert.equal(topics.commit,commit)
  assert.deepEqual(Object.keys(taxonomy.notes).sort(),[...bySlug.keys()].sort())
  assert.deepEqual(topics.items.map(t=>t.id).sort(),Object.keys(taxonomy.terms).sort())
  const gloss=new Map(topics.items.map(t=>[t.id,t]))
  const escape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
  const styles=new Set()
  const collections=new Map([['/notes/',articles],['/research/',directoryResearch.items],['/kaizen/',kaizen.items],['/engineering-failures/',failures.items],
    ['/human-ai/',articles.filter(a=>a.category==='Human + AI')],['/tech-sheets/',articles.filter(a=>a.category==='Tech Sheets')]])
  function checkPage(html,path){
    checkPublicText(path==='/about/'?'about/index.html':path,html)
    const url=site+path
    assert.deepEqual(Array.from(html.matchAll(/<link rel="canonical" href="([^"]+)"/g),m=>m[1]),[url],path)
    assert(html.includes('property="og:url" content="'+url+'"'),path)
    const ld=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])
    assert.equal(ld.url,url)
    const css=Array.from(html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g),m=>m[1])
    assert.equal(css.length,1,path)
    assert(/^\/static\/[a-f0-9]{16}\/stylesheet\.css$/.test(css[0]),path)
    styles.add(css[0])
    assert(!/<meta name="robots" content="[^"]*noindex/i.test(html),path)
    if(path==='/topics/'){
      assert.equal(ld['@type'],'DefinedTermSet')
      assert.deepEqual(ld.hasDefinedTerm.map(t=>t.url),topics.items.map(t=>t.url))
      for(const {id,url,articles:direct,connections,...term} of topics.items){
        assert.deepEqual(term,taxonomy.terms[id])
        assert.equal(url,site+'/topics/#'+id)
        assert(bySource.get(term.source)?.uses.some(use=>use.url===url&&use.role==='related'))
        assert.deepEqual(direct,articles.filter(a=>a.tags.includes(id)).map(a=>a.url))
        assert.deepEqual(connections,articles.filter(a=>a.aiConnection.topic===id).map(a=>a.url))
        const section=html.split('<section class="term" id="'+id+'"')[1]?.split('</section>')[0]
        assert(section?.includes(escape(term.description)) && section.includes('href="'+escape(term.source)+'"'),id)
        assert.deepEqual([...section.matchAll(/<a href="(\/[^"]+)"/g)].map(m=>site+m[1]),[...(id==='elli-iq'?[...direct].reverse():direct),...connections],id)
      }
    }
    if(collections.has(path)){
      const listed=collections.get(path)
      assert.equal(ld['@type'],'CollectionPage')
      assert.equal(ld.mainEntity.numberOfItems,listed.length)
      assert.deepEqual(ld.mainEntity.itemListElement,listed.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.title,url:a.url})))
      for(const entry of listed)requireLink(html,path,entry.link)
    }
    const bar=html.match(/<header class="bar">([\s\S]*?)<\/header>/)?.[1]
    assert(bar && (bar.match(/aria-current=/g)||[]).length===1,'Missing or ambiguous section: '+path)
    const nav=bar.match(/<nav [^>]+>([\s\S]*?)<\/nav>/)[1]
    assert.deepEqual(Array.from(nav.matchAll(/<a href="([^"]+)"/g),m=>m[1]).sort(),[...sections].sort(),'Header links: '+path)
  }
  for(const path of ['/',...sections]){
    const html=await check(path,page)
    checkPage(html,path)
    if(path==='/for-agents/')for(const ref of ['/sections.json','/topics/index.json','/engineering-failures/index.json','/kaizen/index.json','/knowledge.json','/index.json'])requireLink(html,path,ref)
    if(['/','/notes/','/for-agents/','/research/','/kaizen/','/tech-sheets/','/topics/'].includes(path)){
      const file=['/','/notes/','/for-agents/'].includes(path)?'/index.json':path+'index.json'
      assert(html.includes('<link rel="alternate" href="'+file+'" type="application/json"'),path)
    }
    if(path==='/human-ai/')for(const ext of ['xml','atom','json'])assert(html.includes('rel="alternate" href="/human-ai.'+ext+'"'))
  }
  const comparisons=[]
  const targets = slug ? [...new Set([slug, 'lea'])] : [...bySlug.keys()]
  for (const id of targets) {
    const {link: path, title, url, category} = bySlug.get(id)
    assert(sitemap.includes(site + path), 'Not in sitemap: ' + id)
    const [html,md,data]=await Promise.all([check(path, page), check(path+'index.md', /^#\s+\S/m),get(path+'index.json')])
    checkPage(html,path)
    const note=JSON.parse(data)
    assert.deepEqual(graph.articles.find(a=>a.url===url)?.references,note.references,'Reference graph for '+id)
    comparisons.push({id,html,md,data,note})
    assert.deepEqual([note.slug, note.title, note.url, note.category], [id, title, url, category])
    assert(splitMarkdown(md).body.startsWith('# '+title+'\n') && md.includes('Canonical URL: '+url) && html.includes(id),
      'Inconsistent article '+id)
    const names=bySlug.get(id).by
    assert(Array.isArray(names)&&names.length&&names.every(s=>typeof s==='string'&&s.trim()))
    assert.deepEqual(note.by,names)
    const credit='Written by '+names.join(' + ')
    assert(html.includes('data-author>'+credit+'</strong>')&&md.includes(credit),'Missing byline on '+id)
    if (id === 'lea') {
      requireLink(html, path, path + 'architecture.svg')
      requireLink(html, path, path + 'plan.jsonl')
    }
  }
  console.log('Verified Tech Sheets index, LEA downloads and article exports')
  if (local) {
    // Run the audit exactly as its article prints it. It used to run by hand only, and a false alarm went unnoticed.
    execFileSync(process.execPath, ['format-parity-check.mjs', '--dist'], {stdio: ['ignore', 'ignore', 'inherit']})
    console.log('Verified the published format audit command')
  }
  assert.equal(styles.size,1,'Visual standards differ between pages')
  const css=await get([...styles][0])
  for(const token of ['--ink:','--title:','--control:','.menu-test','#lab-demo','#privacy-choices','#book'])assert(css.includes(token),'Missing shared CSS '+token)
  console.log('Verified one stylesheet, Kaizen, section directory, crawler links and the complete reference graph')
  // Everything above was read over several requests. Ask again which release is served.
  // A release replaced and then restored between the two reads still goes unnoticed.
  const after = JSON.parse(await get('/release.json'))
  assert.equal(after.commit, release.commit, 'Release changed during the check')
  // Verify the exact module graph that readers receive, including the versioned import.
  const assets={}
  for (const name of ['privacy.js','experiment.js','challenges.js','workbench.js']) {
    let source=await readFile(name,'utf8')
    if(name==='challenges.js')source=source.replace("'./experiment.js'","'"+assets['experiment.js']+"'")
    const hash=createHash('sha256').update(source).digest('hex').slice(0,16)
    const path='/static/'+hash+'/'+name
    assets[name]=path
    assert.equal(await get(path),source,'Script differs from source at '+path)
  }
  for(const {id,html} of comparisons){
    assert(html.includes('id="measurement-note"') && html.includes('data-notice-seconds='))
    assert(html.includes('src="'+assets['privacy.js']+'"') && html.includes('Challenge a result'),id)
    const panel={'versioned-retrieval':'selector','which-box-needs-fixing':'cartridge'}[id]
    if(panel)assert(html.includes('data-trial="'+panel+'"') && html.includes('src="'+assets['challenges.js']+'"'),id)
  }
  console.log('Verified consent script, article controls and versioned dependencies')
  await checkDirectory({catalogue,get,home:start,guide,robots,allText,lab,selection,site,local})
  for(const {id,html,md,data,note} of comparisons){
    checkArticle(bySlug.get(id),note,md,data,html,commit)
    const bench=benches.get(id)
    assert.deepEqual(note.workbench,bench,'Exhibit source differs for '+id)
    if(bench){
      if(bench.exhibits.some(b=>b.rows))assert(html.includes('src="'+assets['workbench.js']+'"'))
      assert.equal(md.split('<!-- exhibit -->').length-1,bench.exhibits.length)
      for(const b of bench.exhibits){
        assert(html.includes(visualBlocks(bench,b.heading,escape)),id+' HTML example')
        assert(md.includes(markdownBlocks(bench,b.heading)),id+' Markdown example')
        if(b.type==='diagram')assert.equal(await get('/'+b.path),await readFile(b.path,'utf8'))
      }
    }
    const expected=taxonomy.notes[id]
    const graphEntry=graph.articles.find(a=>a.url===note.url)
    const related=expected.related.map(slug=>bySlug.get(slug).url)
    for(const entry of [bySlug.get(id),note,graphEntry]){
      assert.deepEqual(entry.tags,expected.tags,'Tags for '+id)
      assert.deepEqual(entry.aiConnection,expected.connection,'AI connection for '+id)
      assert.deepEqual(entry.related,related,'Related reading for '+id)
    }
    const meta=JSON.parse(html.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])
    assert.deepEqual(meta.about.map(x=>x.url),expected.tags.map(t=>gloss.get(t).url))
    assert.deepEqual(meta.mentions.map(x=>x.url),[gloss.get(expected.connection.topic).url])
    assert.deepEqual(meta.mainEntityOfPage,{'@type':'WebPage',url:note.url,relatedLink:related})
    for(const t of [...expected.tags,expected.connection.topic]){
      requireLink(html,note.link,'/topics/#'+t)
      assert(md.includes(']('+gloss.get(t).url+')'))
    }
    requireLink(html,note.link,note.link+'#ai-connection')
    const extra=html.split('<aside class="read-next"')[1]?.split('</aside>')[0]
    const explainer=gloss.get(expected.connection.topic).source
    assert(extra?.includes(escape(expected.connection.text))&&md.includes(expected.connection.text))
    assert(extra.includes('href="'+escape(explainer)+'"')&&md.includes(']('+explainer+')'))
    for(const url of related){
      requireLink(extra,note.link,new URL(url).pathname)
      assert(md.includes(']('+url+')'))
    }
    if(note.category==='Tech Sheets'){
      assert(note.guide.length && html.includes('class="proof-card"'))
      assert(note.workbench.exhibits.some(b=>b.type==='code')&&note.workbench.exhibits.some(b=>b.type==='output'))
      for(const step of note.guide){
        assert(html.includes('href="#'+step.id+'"')&&html.includes('id="'+step.id+'"><h2>'+escape(step.heading)+'</h2>'))
      }
    }
    assert(allText.includes(md),'Full export missing '+id)
    const source=JSON.parse(await readFile('notes/'+id+'.json','utf8'))
    const expectedRevision='https://github.com/Engrove/engrove-ai/blob/'+commit+'/notes/'+id+'.json'
    const {fields}=compareFormats(source,{html,markdown:md,json:data},{expectedRevision})
    for(const [name,grades] of Object.entries(fields)){
      for(const [format,grade] of Object.entries(grades)){
        if(name==='jsonLd' && format!=='html')continue
        const allowed=['license','aiAuthored'].includes(name)?['transformed','preserved']:['preserved','not_applicable']
        assert(allowed.includes(grade),id+' '+name+' '+format+' '+grade)
      }
    }
    assert.equal(bySlug.get(id).revision,expectedRevision)
    assert.deepEqual(note.by,source.by)
  }
  console.log('Verified topics and connections in both directions, related reading and Tech Sheet guides:',topics.items.length,'terms')
  console.log('Verified navigation, metadata, machine exports and article fidelity:',sections.length+1+targets.length,'pages')
  if(!local){
    await checkHTTP(target,comparisons,signal)
  }
  assert.equal(JSON.parse(await get('/release.json')).commit,commit,'Release changed during the check')
  if(!local && pages && process.env.GITHUB_ACTIONS==='true' && process.env.GITHUB_REF==='refs/heads/main')await reportDomain(site,commit,articles[0])
  console.log(local ? 'Local build verified' : 'Release verified on '+target, sha, targets.join(' '))
}

const attempts = local ? 1 : 12
for (let n = 1; n <= attempts; n++) {
  try {
    await verify()
    break
  } catch (error) {
    console.error('Attempt ' + n + '/' + attempts + ': ' + error.message)
    if (n === attempts || /HTTP (401|403)/.test(error.message)) { process.exitCode = 1; break }
    else await sleep(15000)
  }
}
