import assert from 'node:assert/strict'
import fs from 'node:fs'
import {splitMarkdown} from './format-parity.js'
import {budget,rawRoot,schemaPath} from './machine.mjs'
import {cases,run} from './experiment.js'
import {grid} from './best-of.js'

const evidence=JSON.parse(fs.readFileSync('evidence.json','utf8'))
const schema=JSON.parse(fs.readFileSync('index.schema.json','utf8'))
const scope=caveats=>'> **Scope** — '+caveats.join(' ')

export function checkArticle(row,note,md,data,html,commit){
  const {fields,body}=splitMarkdown(md)
  const {slug}=row
  const expected=evidence[slug]
  const meta={canonical_url:row.url,revision:row.revision,modified_at:row.modifiedAt,
    section:row.category,author_model:row.by.join(' + '),written_by:row.by.join(' + '),
    published_by:'Jan-Eric Enlund',license_text:'CC-BY-4.0',license_code:'MIT',
    ...expected,data_url:row.data,raw_fallback:rawRoot(commit)+'notes/'+slug+'.json',...budget(md)}
  assert.deepEqual(fields,meta,'Frontmatter for '+slug)
  for(const key of Object.keys(meta)){
    assert.deepEqual(row[key],meta[key],slug+' index '+key)
    assert.deepEqual(note[key],meta[key],slug+' JSON '+key)
  }
  assert.deepEqual(row.json_budget,budget(data))
  assert(html.includes('rel="alternate" type="text/markdown" href="./index.md"'))
  assert(body.startsWith('# '+note.title+'\n'))
  const results=body.split('\n## ').slice(1).filter(s=>s.split('\n')[2]===scope(meta.caveats))
  assert.deepEqual(results.map(s=>s.split('\n')[0]).sort(),[...expected.result_sections].sort(),slug+' scope blocks')
}

export async function checkDirectory({catalogue,get,home,guide,robots,allText,lab,selection,site,local}){
  assert.deepEqual(catalogue.all_notes,{url:site+'/llms-full.txt',...budget(allText)})
  assert.equal(catalogue.schema,site+schemaPath)
  assert.deepEqual(JSON.parse(await get(schemaPath)),schema)
  assert.equal(schema.$id,catalogue.schema)
  const directory=await get('/for-agents/')
  const summary=home.split('<div class="mast-intro">')[1].split('<div class="actions">')[0]
  const plain=summary.replace(/<[^>]+>/g,'')
  const headers=local?await fs.promises.readFile('dist/_headers','utf8'):''
  for(const [rel,path] of [['alternate','/llms.txt'],['index','/index.json'],['describedby','/for-agents/']]){
    assert(plain.includes(path)&&summary.includes('href="'+path+'">'+path+'</a>'))
    assert(home.split('</head>')[0].split('<link ').some(tag=>tag.startsWith('rel="'+rel+'"')&&tag.includes('href="'+path+'"')))
    if(local)assert(headers.includes('<'+path+'>; rel="'+rel+'"'))
  }
  for(const path of ['/llms.txt','/llms-full.txt'])assert(robots.includes(site+path))
  assert(guide.includes(catalogue.raw_fallback)&&directory.includes(catalogue.raw_fallback))
  const sourceRoot='https://raw.githubusercontent.com/Engrove/engrove-ai/'+(catalogue.commit==='local'?'main':catalogue.commit)+'/'
  assert.equal(catalogue.raw_fallback,sourceRoot+'evidence.json')
  for(const item of catalogue.articles)assert.equal(item.raw_fallback,sourceRoot+'notes/'+item.slug+'.json')
  const entries=[...directory.matchAll(/<code>(\/[^<]+)<\/code><\/a><span>[^<]+<small>([^ ]+) · (\d+) bytes<\/small>/g)]
  const paths=entries.map(m=>m[1])
  assert.equal(new Set(paths).size,paths.length)
  for(const path of ['/llms.txt','/llms-full.txt','/lab/selection.json','/lab/cases.json','/index.json',schemaPath])assert(paths.includes(path))
  if(local){
    for(const [,path,,size] of entries)assert.equal(fs.statSync('dist'+path).size,Number(size),path)
    assert(headers.split('\n').every(line=>line.length<=2000))
    assert(headers.split('\n').filter(line=>line.startsWith('/')).length<=100)
  }
  const labPage=await get('/lab/')
  for(const [file,x] of [['cases',lab],['selection',selection]]){
    assert(labPage.includes('href="/lab/'+file+'.json"'))
    assert.equal(x.evidence_status,'synthetic_fixture')
    assert(x.caveats.length>0&&x.revision.includes(catalogue.commit))
  }
  for(const [i,input] of cases.entries()){
    const item=lab.cases[i]
    for(const key in input)assert.deepEqual(item[key],input[key])
    for(const [key,mode] of [['lexical','lexical'],['scoped','valid']]){
      const result=run(i,mode)
      assert.equal(item[key],result.answer)
      assert.equal(item.selected[key],result.selected?.id??null)
    }
    assert.deepEqual(item.trace,run(i).trace.map(({id,score,reason})=>({id,score,reason})))
  }
  const matrix=grid()
  assert.equal(selection.cases.length,matrix.length)
  matrix.forEach((row,i)=>{
    for(const [k,v] of Object.entries(row))assert(Math.abs(selection.cases[i][k]-v)<1e-12,k+' at '+i)
  })
  console.log('Verified machine discovery,',entries.length,'files, budgets, evidence and both Lab matrices')
}

// Compare the edge response byte for byte with the explicit Markdown download.
// Test the actual host, never infer negotiation from the source or a Link header.
export async function checkHTTP(target,comparisons,signal){
  const read=async(path,method,accept)=>{
    const response=await fetch(target+path,{method,headers:{accept},redirect:'error',cache:'no-store',signal})
    assert.equal(response.status,200,path+' '+method+' HTTP '+response.status)
    return response
  }
  const link=(await read('/','HEAD','text/html')).headers.get('link')||''
  for(const path of ['/for-agents/','/llms.txt','/index.json'])assert(link.includes('<'+path+'>'),'HTTP Link '+path)
  for(const {note,md} of comparisons){
    const res=await read(note.link,'GET','text/markdown')
    assert.match(res.headers.get('content-type')||'',/^text\/markdown/i,note.link+' Accept')
    assert.match(res.headers.get('vary')||'',/\baccept\b(?!-)/i,note.link+' Vary')
    assert(res.headers.get('link')?.includes('./index.md'),note.link+' Link')
    assert.equal(await res.text()===md,true,'Negotiated article differs: '+note.link)
  }
  const path=comparisons[0].note.link
  for(const type of ['text/markdown','text/html']){
    const headers=(await read(path,'HEAD',type)).headers
    assert(headers.get('content-type')?.startsWith(type),path+' HEAD '+type)
    assert(headers.get('vary')?.toLowerCase().split(',').some(v=>v.trim()==='accept'))
  }
  console.log('HTTP Link, Accept, Vary and HEAD verified for',target,comparisons.length,'articles')
}

function openRobots(body,site){
  const rules=body.replace(/#.*$/gm,'').split(/\r?\n/).map(line=>line.trim()).filter(Boolean)
  return rules.some((line,i)=>/^user-agent:\s*\*$/i.test(line)&&/^allow:\s*\/$/i.test(rules[i+1]))&&
    rules.includes('Sitemap: '+site+'/sitemap.xml')&&!rules.some(line=>/^disallow:\s*\S/i.test(line))
}

function indexablePage(body,url){
  const head=body.split('</head>')[0]
  return head.includes('<link rel="canonical" href="'+url+'">')&&
    !/<meta\b(?=[^>]*\bname\s*=\s*["']?(?:robots|[\w-]*bot)\b)[^>]*\b(?:noindex|nofollow|none)\b/i.test(head)
}

// Separate observation of the public hostname. Never retry a denial or infer indexing.
export async function reportDomain(site,commit,article,{request=fetch,log=console.log}={}){
  const checks=[
    ['/robots.txt','text/plain',body=>openRobots(body,site)],
    ['/sitemap.xml','application/xml',body=>body===fs.readFileSync('dist/sitemap.xml','utf8')],
    ['/','text/html',(body,headers)=>indexablePage(body,site+'/')&&body.includes('class="machine-access"')&&headers.get('link')?.includes('</llms.txt>')],
    ['/llms.txt','text/plain',body=>body.includes(rawRoot(commit)+'evidence.json')&&body.includes(article.url+'index.md')],
    ['/llms-full.txt','text/plain',body=>body===fs.readFileSync('dist/llms-full.txt','utf8')],
    ['/index.json','application/json',body=>{
      const index=JSON.parse(body)
      return index.commit===commit&&index.articles.some(row=>row.url===article.url&&row.revision===article.revision)
    }],
    ['/for-agents/','text/html',body=>indexablePage(body,site+'/for-agents/')&&
      body.includes(rawRoot(commit)+'evidence.json')&&['','index.md','index.json'].every(s=>body.includes('href="'+article.link+s+'"'))],
    [article.link+'index.json','application/json',body=>body===fs.readFileSync('dist'+article.link+'index.json','utf8')],
    [article.link+'index.md','text/markdown',body=>body===fs.readFileSync('dist'+article.link+'index.md','utf8')],
    [article.link,'text/html',body=>indexablePage(body,article.url)&&body.includes(article.revision)],
    [article.link,'text/markdown',(body,headers)=>body===fs.readFileSync('dist'+article.link+'index.md','utf8')&&
      headers.get('vary')?.split(',').some(key=>key.trim().toLowerCase()==='accept')]
  ]
  let stopReason='',passed=0
  for(const [path,accept,valid] of checks){
    const label='Custom hostname '+site+path+' ['+accept+'] '
    if(stopReason){log(label+'UNVERIFIED (not requested)');continue}
    try{
      const response=await request(site+path,{redirect:'manual',headers:{accept},signal:AbortSignal.timeout(7000)})
      const {headers,status}=response
      const challenge=headers.get('cf-mitigated')?.toLowerCase()==='challenge'
      if(challenge||[401,403,429].includes(status)){
        stopReason='HTTP '+status+(challenge?', challenge':'')
        log(label+'FAIL ('+stopReason+')')
        await response.body?.cancel().catch(()=>{})
        continue
      }
      const body=await response.text()
      let reason=''
      if(status!==200)reason='HTTP '+status
      else if(headers.get('content-type')?.split(';')[0].trim().toLowerCase()!==accept)reason='Content-Type'
      else if(/\b(noindex|nofollow|none)\b/i.test(headers.get('x-robots-tag')))reason='X-Robots-Tag'
      else if(/\b(search|ai-input)\s*=\s*no\b/i.test(headers.get('content-signal')))reason='Content-Signal'
      else{
        try{if(!valid(body,headers))reason='unexpected content or metadata'}
        catch{reason='could not validate content'}
      }
      if(!reason)passed++
      log(label+(reason?'FAIL ('+reason+')':'PASS'))
    }catch{
      stopReason='request failed'
      log(label+'FAIL ('+stopReason+')')
    }
  }
  const summary=site+' public HTTP checks passed '+passed+'/'+checks.length+'. '+
    (stopReason?'Stopped at '+stopReason+'. ':'')+'Search engine indexing was not tested.'
  log((passed===checks.length?'':'::warning title=Custom hostname access::')+summary)
}
