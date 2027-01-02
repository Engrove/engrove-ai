// Run after build.mjs. Serve the local build, then switch every file to a later release once
// verify.mjs has read the indexes and started on the articles.
// verify.mjs has to notice. Nothing here contacts the network.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {reportDomain} from './machine-check.mjs'

const {commit}=JSON.parse(readFileSync('dist/release.json','utf8'))
if(!/^[0-9a-f]{40}$/.test(commit)){
  console.log('Skipped. Set CF_PAGES_COMMIT_SHA to a full commit SHA when building to run this check.')
  process.exit(0)
}
const later='0'.repeat(40)
const stub=swap=>'data:text/javascript,'+encodeURIComponent(`
import {readFile} from 'node:fs/promises'
let later=false
const {onRequest}=await import('file://'+process.cwd()+'/article-response.js')
globalThis.fetch=async (url,options={})=>{
  const {origin,pathname:path}=new URL(url)
  if(origin==='https://ai.engroveaudio.com')return new Response(null,{status:403})
  if(origin!=='https://engrove-ai.pages.dev')throw Error('Unexpected origin')
  let body=await readFile('dist'+path+(path.endsWith('/')?'index.html':''),'utf8')
  if(${swap}&&/^\\/notes\\/./.test(path))later=true
  if(later)body=body.replaceAll('${commit}','${later}')
  if(options.headers?.accept){
    const request=new Request(url,options)
    if(path==='/')return new Response(null,{headers:{Link:'</for-agents/>, </llms.txt>, </index.json>'}})
    return onRequest({request,env:{ASSETS:{fetch:async r=>{
      const file=new URL(r.url).pathname
      return new Response(r.method==='HEAD'?null:await readFile('dist'+file+(file.endsWith('/')?'index.html':'')))
    }}}})
  }
  const headers=new Headers()
  if(path==='/llms.txt'||path==='/llms-full.txt')headers.set('Content-Type','text/plain; charset=utf-8')
  return {status:200,headers,text:async()=>body}
}`)
// The first attempt answers the question. Stop before the verifier waits for a slow deployment.
const attempt=swap=>new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['--import',stub(swap),'verify.mjs','--pages',commit],{
    env:{...process.env,GITHUB_ACTIONS:'true',GITHUB_REF:'refs/heads/main'}
  })
  let log=''
  child.stdout.on('data',d=>{log+=d})
  child.stderr.on('data',d=>{log+=d;if(log.includes('Attempt 1/'))child.kill()})
  child.on('error',reject)
  child.on('close',code=>resolve({passed:code===0,log}))
})
const steady=await attempt(false)
assert(steady.passed,steady.log)
assert.equal(steady.log.match(/::warning title=Custom hostname access::/g)?.length,1,steady.log)
assert(steady.log.includes('FAIL (HTTP 403)'),steady.log)
const replaced=await attempt(true)
assert(!replaced.passed&&replaced.log.includes('Release changed during the check'),replaced.log)
assert(!replaced.log.includes('Custom hostname'),replaced.log)
console.log('A release switched while the articles are read is rejected. A steady one passes.')

// Use a separate public-host fixture. No HTTP traffic, including on Actions.
const site='https://ai.engroveaudio.com'
const article=JSON.parse(readFileSync('dist/index.json','utf8')).articles[0]
const routes=[
  ['/robots.txt','text/plain'],['/sitemap.xml','application/xml'],['/','text/html'],
  ['/llms.txt','text/plain'],['/llms-full.txt','text/plain'],['/index.json','application/json'],
  ['/for-agents/','text/html'],[article.link+'index.json','application/json'],[article.link+'index.md','text/markdown'],
  [article.link,'text/html'],[article.link,'text/markdown']
]
async function observe(change=()=>{}){
  const calls=[],lines=[]
  const request=async(url,{headers:{accept},redirect})=>{
    const [path,type]=routes[calls.length]
    calls.push([url,accept,redirect])
    const file=path+(path.endsWith('/')?type==='text/markdown'?'index.md':'index.html':'')
    const fixture={body:readFileSync('dist'+file,'utf8'),headers:{'Content-Type':type+'; charset=utf-8'}}
    if(path==='/')fixture.headers.Link='</llms.txt>; rel="alternate"'
    if(path===article.link)fixture.headers.Vary='Accept'
    change(path,fixture,type)
    return new Response(fixture.body,fixture)
  }
  await reportDomain(site,commit,article,{request,log:line=>lines.push(line)})
  assert.deepEqual(calls,routes.slice(0,calls.length).map(([path,type])=>[site+path,type,'manual']))
  assert.equal(lines.length,routes.length+1)
  return {calls,lines,summary:lines.at(-1)}
}
const good=await observe()
assert.equal(good.calls.length,routes.length)
assert(good.lines.slice(0,-1).every(line=>line.includes('PASS')),good.lines.join('\n'))
assert(!good.summary.startsWith('::warning'))
for(const status of [401,403,429,200]){
  const blocked=await observe((path,r)=>{
    if(path!=='/sitemap.xml')return
    r.status=status
    if(status===200)r.headers['cf-mitigated']='challenge'
  })
  assert.equal(blocked.calls.length,2)
  assert(blocked.lines[1].includes('FAIL (HTTP '+status))
  assert(blocked.lines.slice(2,-1).every(line=>line.includes('UNVERIFIED (not requested)')))
  assert.match(blocked.summary,/^::warning .*1\/11/)
}
const offline=await observe(()=>{throw Error('offline')})
assert.equal(offline.calls.length,1)
assert.match(offline.summary,/^::warning .*0\/11/)
const restricted=await observe((path,r,type)=>{
  if(path==='/')r.body=r.body.replace('</head>','<meta name="robots" content="noindex"></head>')
  if(path==='/llms.txt')r.headers['Content-Signal']='search=yes, ai-input=no'
  if(type==='text/markdown')r.headers.Vary='Accept-Encoding'
})
assert.match(restricted.summary,/^::warning .*8\/11/)
const stale=await observe((path,r,type)=>{
  if(path==='/robots.txt')r.body+='\nUser-agent: ExampleBot\nDisallow: /\n'
  if(path==='/sitemap.xml')r.body=r.body.replace(article.url,site+'/obsolete/')
  if(path==='/')r.headers['X-Robots-Tag']='googlebot: noindex'
  if(path==='/llms.txt')r.body=r.body.replace(commit+'/evidence.json','main/evidence.json')
  if(path==='/llms-full.txt')r.headers['Content-Type']='text/markdown'
  if(path==='/index.json')r.body=r.body.replace(commit,later)
  if(path==='/for-agents/')r.body=r.body.replace('href="'+article.link+'index.json"','href="/missing.json"')
  if(path===article.link+'index.json')r.body=r.body.replace(commit,later)
  if(path===article.link&&type==='text/html')r.body=r.body.replace('rel="canonical"','rel="alternate"')
  if(type==='text/markdown')r.body=r.body.replace(commit,later)
})
assert(stale.lines.slice(0,-1).every(line=>line.includes('FAIL')),stale.lines.join('\n'))
assert.match(stale.summary,/^::warning .*0\/11/)
console.log('Custom hostname checks distinguish stale and blocked responses from untested routes.')
