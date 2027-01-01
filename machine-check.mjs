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

// This hostname can have different traffic policies. Report it separately.
export async function reportDomain(site,commit,article){
  for(const [path,accept] of [['/index.json','application/json'],['/','text/html'],[article.link,'text/markdown']]){
    try{
      const response=await fetch(site+path,{redirect:'manual',headers:{accept},signal:AbortSignal.timeout(7000)})
      const body=await response.text()
      const valid=response.ok&&response.headers.get('content-type')?.startsWith(accept)&&
        (path==='/'?body.includes('class="machine-access"')&&response.headers.get('link')?.includes('/llms.txt'):body.includes(commit))
      console.log('Custom hostname',path,accept,response.status,valid?'verified':'not verified')
      if([401,403,429].includes(response.status)||response.headers.get('cf-mitigated')==='challenge')break
    }catch{console.log('Custom hostname HTTP observation unavailable for',path);break}
  }
}
