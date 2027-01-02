import {policy} from './response-policy.js'
import {articleLinks} from './article-response.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'

export const schemaPath='/schemas/index.schema.json'
export const rawRoot=commit=>'https://raw.githubusercontent.com/Engrove/engrove-ai/'+(commit==='local'?'main':commit)+'/'
const evidenceClasses=['empirical','synthetic_fixture','editorial','meta']
const directory=[
  ['alternate','text/plain','/llms.txt','AI agent directory'],
  ['index','application/json','/index.json','Article index'],
  ['describedby','text/html','/for-agents/','Machine access guide']
]
export const homeLinks=directory.map(([rel,type,path,title])=>
  '<link rel="'+rel+'" type="'+type+'" href="'+path+'" title="'+title+'">').join('\n')
const linkHeader=rows=>rows.map(([rel,type,path,title])=>
  '<'+path+'>; rel="'+rel+'"; type="'+type+'"; title="'+title+'"').join(', ')

export function pageHeaders(base){
  const common='/*\n'+Object.entries(policy).map(([field,value])=>'  '+field+': '+value).join('\n')+'\n'
  const formats=articleLinks
  return common+base.trimEnd()+'\n\n/\n  Link: '+linkHeader(directory)+
    '\n/notes/:slug/\n  Link: '+formats+'\n/tech-sheets/:slug/\n  Link: '+formats+
    '\n/index.json\n  Link: '+linkHeader([['describedby','application/schema+json',schemaPath,'Article index schema']])+'\n'
}

// UTF-8 bytes before transfer compression. Count word runs including numbers.
// A token estimate is a planning aid. Tokenizers and context overhead differ.
export function budget(file){
  const bytes=Buffer.byteLength(file)
  return {bytes,word_count:file.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’]*/gu)?.length||0,approx_tokens:Math.ceil(bytes/4)}
}
function withHeader(fields,body){
  // Double-quoted JSON strings and flow lists form a safe YAML subset.
  // Settle the number of digits in the header's own counts.
  let counts=budget(body)
  for(;;){
    const header=Object.entries({...fields,...counts}).map(([k,v])=>k+': '+JSON.stringify(v)).join('\n')
    const file='---\n'+header+'\n---\n\n'+body
    const next=budget(file)
    if(Object.keys(next).every(k=>next[k]===counts[k]))return {file,counts}
    counts=next
  }
}

export function prepareArticles(articles,commit,text,render){
  const evidence=JSON.parse(fs.readFileSync('evidence.json','utf8'))
  assert.deepEqual(Object.keys(evidence).sort(),articles.map(a=>a.slug).sort(),'Each article needs an evidence record')
  const files=new Map()
  for(const a of articles){
    const row=evidence[a.slug]
    assert.deepEqual(Object.keys(row).sort(),['caveats','evidence_status','result_sections'])
    const {evidence_status,caveats,result_sections}=row
    assert(evidenceClasses.includes(evidence_status),a.slug)
    assert(Array.isArray(caveats)&&caveats.length,a.slug)
    for(const c of caveats)text(c,280)
    assert(Array.isArray(result_sections)&&new Set(result_sections).size===result_sections.length)
    for(const name of result_sections)assert.equal(a.sections.filter(s=>s.heading===name).length,1,a.slug+' result heading: '+name)
    if(a.category==='Research')assert(result_sections.includes('Results'),'Tag the Results section')
    const fields={canonical_url:a.url,revision:a.revision,modified_at:a.modifiedAt,
      section:a.category,author_model:a.by.join(' + '),written_by:a.by.join(' + '),
      published_by:'Jan-Eric Enlund',license_text:'CC-BY-4.0',license_code:'MIT',
      evidence_status,caveats,result_sections,data_url:a.data,raw_fallback:rawRoot(commit)+'notes/'+a.slug+'.json'}
    Object.assign(a,fields)
    const {file,counts}=withHeader(fields,render(a))
    Object.assign(a,counts)
    files.set(a.slug,file)
  }
  return files
}

export function machineGuide({assets,sectionLinks,commit,esc}){
  const raw=rawRoot(commit)
  const file=([path,label,summary])=>{
    const bytes=fs.statSync('dist'+path).size
    const mime=path===schemaPath?'application/schema+json':path==='/robots.txt'?'text/plain':
      path==='/sitemap.xml'?'application/xml':/^\/(feed|engineering|human-ai)\.json$/.test(path)?'application/feed+json':
      {json:'application/json',csv:'text/csv',xml:'application/rss+xml',atom:'application/atom+xml',txt:'text/plain'}[path.split('.').pop()]
    assert(mime,'Unknown media type for '+path)
    return '<div><a href="'+path+'">'+esc(label)+'<code>'+path+'</code></a><span>'+esc(summary)+
      '<small>'+mime+' · '+bytes+' bytes</small></span></div>'
  }
  const link=path=>'<a class="agent-raw" href="'+raw+path+'">'+raw+path+'</a>'
  return '<h2>Read one article</h2>'+
    '<p><a href="#articles">Browse articles on this host</a> or <a href="#files">choose a download</a>. A second public copy is available on <a href="https://engrove-ai.pages.dev/for-agents/#articles">Cloudflare Pages</a>.</p>'+
    '<p>Choose an entry in <a href="/index.json">/index.json</a>. Use <code>markdown</code> for the text or <code>data</code> for JSON. Cite the canonical <code>url</code> and the exact <code>revision</code>. The <a href="'+schemaPath+'">JSON Schema</a> describes the index.</p>'+
    '<div class="code">curl -fsS https://ai.engroveaudio.com/notes/versioned-retrieval/index.md</div>'+
    '<p>On an article URL, request <code>Accept: text/markdown</code> for the same file. Ordinary browser requests receive HTML. The response declares <code>Vary: Accept</code>. If negotiation is unavailable, use the direct file above.</p>'+
    '<div class="code">curl -fsS -H &quot;Accept: text/markdown&quot; https://ai.engroveaudio.com/notes/versioned-retrieval/</div>'+
    '<p>Each article’s counts cover its complete Markdown download, including the YAML header. <code>json_budget</code> covers the JSON download. <code>all_notes</code> covers the combined file. Bytes are uncompressed UTF-8. Word counts include numbers. Token estimates round bytes divided by four up to the next integer. Allow room for your tokenizer and your question.</p>'+
    '<h2>What counts as evidence?</h2>'+
    '<p><code>empirical</code> identifies an observation or test. <code>synthetic_fixture</code> marks an invented example or simulation. <code>editorial</code> covers interpretations and proposals. <code>meta</code> describes the journal itself. These labels describe the main evidence, not its strength. Keep the caveats with any result you quote.</p>'+
    '<p>For a worked result, read <a href="/claims.json">/claims.json</a>. Cite the commit and node ID together. The references come from the source article. The linked test recomputes the cases offline. Check the conditions and counterexamples before generalising.</p>'+
    '<h2>Public source fallback</h2><p>If a request receives a challenge, stop. The same edition has a public source record for every article on GitHub. The first file lists slugs and caveats. The second is an example of the original JSON, before formatting.</p>'+
    link('evidence.json')+link('notes/versioned-retrieval.json')+
    '<p>Use the article’s <code>raw_fallback</code> or replace the example slug. Check the same revision of <code>workbench.json</code> and <code>examples/</code> for code and measured outputs. Keep the matching evidence record alongside the source. To regenerate all formats, run <code>node build.mjs</code> in the corresponding checkout with Node.js 22 and <code>CF_PAGES_COMMIT_SHA</code> set to that revision.</p>'+
    '<h2 id="files">Machine endpoints</h2><div class="agent-files">'+assets.map(file).join('')+'</div>'+
    '<h2 id="pages">Pages for readers</h2><div class="agent-pages">'+[['/','Home'],...sectionLinks].filter(([p])=>p!=='/for-agents/').map(([p,name])=>
      '<a href="'+p+'">'+esc(name)+'<code>'+p+'</code></a>').join('')+'</div>'
}

// Pages allows 100 rules of 100 characters. Keep static downloads outside
// the function as the journal grows past the exact-path limit.
export function invocationRoutes(articles){
  const paths=articles.map(a=>a.link)
  if(paths.length<=100&&paths.every(p=>p.length<=100))return {version:1,include:paths,exclude:[]}
  const roots=['/notes/','/tech-sheets/']
  return {version:1,include:roots.map(r=>r+'*'),
    exclude:roots.flatMap(r=>[r,...['md','json','jsonl','svg','html'].map(ext=>r+'*.'+ext)])}
}
