import assert from 'node:assert/strict'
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

async function verify() {
  const signal = AbortSignal.timeout(45000)
  async function get(path) {
    if (local) return readFile('dist' + path + (path.endsWith('/') ? 'index.html' : ''), 'utf8')
    const response = await fetch(target + path, { signal, redirect: 'error', cache: 'no-store' })
    assert.equal(response.status, 200, path + ' returned HTTP ' + response.status)
    return response.text()
  }
  async function check(path, pattern) {
    const body = await get(path)
    assert(pattern.test(body), 'Unexpected content at ' + path)
    return body
  }

  const release = JSON.parse(await get('/release.json'))
  assert.equal(release.commit, sha.toLowerCase(), 'Release commit is ' + release.commit)
  const { articles,relatedSites } = JSON.parse(await get('/index.json'))
  assert(Array.isArray(articles) && articles.length === release.articles, 'Article count mismatch')
  const ids = new Set()
  for (const {slug: id, title, url} of articles) {
    assert(valid(id) && !ids.has(id) && typeof title === 'string' && title.trim(), 'Invalid article ' + id)
    const path = '/notes/' + id + '/'
    assert(url === site + path || url === path, 'Wrong article URL for ' + id)
    ids.add(id)
  }
  if (slug) assert(ids.has(slug), 'Missing article ' + slug)

  const page = /<html\b/i
  const [sitemap] = await Promise.all([
    check('/sitemap.xml', /<urlset\b/i),
    check('/feed.xml', /<(?:rss|feed)\b/i),
    check('/llms.txt', /^\s*[^<\s]/),
    ...['/', '/lab/', '/privacy/', '/for-agents/', '/follow/', '/solutions/', '/sources/'].map(path => check(path, page))
  ])
  for(const name of ['feed','engineering','human-ai']){
    const expected=articles.filter(a=>name==='feed'||(a.category==='Human + AI')===(name==='human-ai')).map(a=>a.url)
    const [rss,atom,feed]=await Promise.all(['xml','atom','json'].map(extension=>get('/'+name+'.'+extension)))
    const rssIds=Array.from(rss.matchAll(/<guid[^>]*>([^<]+)<\/guid>/g),m=>m[1])
    const atomIds=Array.from(atom.matchAll(/<entry><id>([^<]+)<\/id>/g),m=>m[1])
    assert.deepEqual(rssIds,expected,'RSS items for '+name)
    assert.deepEqual(atomIds,expected,'Atom items for '+name)
    assert.deepEqual(JSON.parse(feed).items.map(item=>item.id),expected,'JSON Feed items for '+name)
  }
  console.log('Verified all nine feeds against the article index')
  const [sites,start,guide]=await Promise.all([get('/related-sites.json'),get('/'),get('/llms.txt')])
  const peers=JSON.parse(sites)
  assert.deepEqual(peers,relatedSites)
  for(const {name,url} of peers){
    assert(start.includes('href="'+url+'">'+name+'</a>')&&guide.includes('['+name+']('+url+')'))
  }
  console.log('Verified related site links in HTML, JSON and llms.txt',peers.length)
  const privacy=await get('/privacy/')
  assert(privacy.includes('https://github.com/Engrove/engrove-ai/issues') && !/mailto\s*:|[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i.test(privacy),'Check contact route')
  console.log('Privacy page has GitHub contact and no email address')
  const catalogue=JSON.parse(await get('/sources/index.json'))
  const graph=JSON.parse(await get('/knowledge.json'))
  assert.equal(catalogue.commit,sha.toLowerCase())
  const bySource=new Map(catalogue.items.map(i=>[i.url,i]))
  assert.equal(bySource.size,catalogue.items.length)
  for(const a of graph.articles)for(const r of a.references)assert(bySource.get(r.url)?.uses.some(x=>x.url===a.url&&x.role==='cited'),'Missing source for '+a.url)
  console.log('Verified source library and article citations',bySource.size)
  const directory=JSON.parse(await get('/solutions/index.json'))
  const sample=JSON.parse(await get('/solutions/cases.json'))
  assert.deepEqual(directory.items.map(i=>[i.url,i.kind]),articles.filter(a=>a.solution).map(a=>[a.url,a.solution]))
  assert(sample.synthetic && sample.cases.length===64 && sample.cases.filter(c=>c.assessment==='Observed').length===1)
  console.log('Verified Solutions index and 64 synthetic cases')
  const targets = slug ? [slug] : [...ids]
  for (const id of targets) {
    const path = '/notes/' + id + '/'
    assert(sitemap.includes(site + path), 'Not in sitemap: ' + id)
    const [html,md,data]=await Promise.all([check(path, page), check(path+'index.md', /^#\s+\S/m),get(path+'index.json')])
    const note=JSON.parse(data)
    assert.equal(note.title,articles.find(a=>a.slug===id).title)
    assert(md.startsWith('# '+note.title+'\n') && html.includes(note.slug), 'Inconsistent article '+id)
  }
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
