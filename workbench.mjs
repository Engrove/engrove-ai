import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {exampleOutput,steps,decisions} from './examples-checked.mjs'

const spec = JSON.parse(readFileSync('workbench.json','utf8'))
const unique = list=>new Set(list).size===list.length
export function prepareBench(articles,source,text) {
  const data = new Map()
  for (const a of articles) {
    const plan = spec[a.slug]
    if (a.category==='Tech Sheets') assert(plan?.guide?.length,'Missing technical guide '+a.slug)
    if (!plan) continue
    const {example,scope,guide,blocks,anchors={}} = plan
    text(scope,200)
    assert(exampleOutput.has(example))
    const headings = a.sections.map(s=>s.heading)
    assert(unique(headings))
    const ids = [...guide.map(g=>g.id),...Object.values(anchors)]
    assert(unique(ids) && ids.every(k=>/^[a-z][a-z0-9-]*$/.test(k)))
    assert(unique([...guide.map(g=>g.heading),...Object.keys(anchors)]))
    for (const g of guide) {text(g.label,100); assert(headings.includes(g.heading))}
    for (const h of Object.keys(anchors)) assert(headings.includes(h))
    if (guide.length) a.guide=guide
    const exhibits=blocks.map(b=>{
      assert(headings.includes(b.heading))
      text(b.caption,250)
      switch (b.type) {
        case 'cache': return {...b,columns:['Visit','Result','Oldest to newest','Out'],rows:steps}
        case 'decisions': return {...b,columns:['Receipt','Decision'],rows:decisions}
        case 'output': return {...b,body:exampleOutput.get(example)}
        case 'diagram':
        case 'code': {
          assert(/^[a-z0-9-]+$/.test(example))
          assert(b.type==='diagram'?b.file==='architecture.svg':/^[a-z0-9-]+\.mjs$/.test(b.file))
          const path='examples/'+example+'/'+b.file
          const body=readFileSync(path,'utf8')
          if(b.type==='diagram')return {...b,path,url:source+'/'+path}
          const lines=body.split('\n')
          const {start,end}=b
          assert(Number.isInteger(start)&&Number.isInteger(end)&&start>0&&end>=start&&end<=lines.length)
          return {...b,body:lines.slice(start-1,end).join('\n'),url:source+'/'+path+'#L'+start+'-L'+end}
        }
        default: throw Error('Unsupported exhibit '+b.type)
      }
    })
    if (a.category==='Tech Sheets') {
      for (const kind of ['code','output']) assert(exhibits.some(b=>b.type===kind),a.slug+' missing '+kind)
    }
    data.set(a.slug,{scope,example,anchors,exhibits})
  }
  assert.equal(data.size,Object.keys(spec).length)
  return data
}

export function evidenceCard(a,bench,esc){
  if (!bench) return ''
  return `<aside class="proof-card" aria-label="Evidence"><span class="tag">Evidence · ${esc(a.evidence_status.replaceAll('_',' '))}</span><strong>${esc(bench.scope)}</strong><span>Example checked during build · Node.js 22+ · <a href="${a.revision}">Source revision</a></span></aside>`
}

function table(b,esc){
  const cache=b.type==='cache'
  const head=b.columns.map(label=>'<th scope="col">'+label+'</th>').join('')
  const rows=b.rows.map((row,i)=>{
    const cells=row.map((value,j)=>{
      const tag=j?'td':'th scope="row"'
      const contents=cache && j===2?[...value].map(x=>'<b>'+esc(x)+'</b>').join(' '):esc(value)
      return '<'+tag+'>'+(j===0?(i+1)+' · ':'')+contents+'</'+(j?'td':'th')+'>'
    }).join('')
    const message=cache?`Visit ${i+1} · ${row[0]} · ${row[1]} · ${row[2].split('').join(' ')}`+(row[3]==='-'?'':' · removed '+row[3]):
      row.join(' · ')
    return `<tr data-outcome="${esc(message)}">${cells}</tr>`
  }).join('')
  return `<div class="trace" data-trace="${b.type}"><div class="trace-controls" hidden><button type="button" data-step="-1">Previous</button><button type="button" data-step="1">Next</button><button type="button" data-step="0">Reset</button></div><output aria-live="polite"></output><div class="table-wrap" tabindex="0" role="region" aria-label="${esc(b.caption)}"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div></div>`
}

export function visualBlocks(bench,heading,esc){
  if(!bench)return ''
  return bench.exhibits.filter(b=>b.heading===heading).map(b=>{
    let content
    if(b.rows)content=table(b,esc)
    else if(b.type==='diagram')content=`<a href="/${b.path}"><img src="/${b.path}" width="1040" height="420" alt="${esc(b.caption)}"></a>`
    else content=`<pre tabindex="0"><code>${esc(b.body)}</code></pre>`
    const link=b.url?`<a href="${esc(b.url)}">${esc(b.file)} ↗</a>`:''
    return `<figure class="bench bench-${b.type}"><figcaption>${esc(b.caption)} ${link}</figcaption>${content}</figure>`
  }).join('')
}

export function markdownBlocks(bench,heading){
  if (!bench)return ''
  return bench.exhibits.filter(b=>b.heading===heading).map(b=>{
    const label=b.url?'['+b.caption+']('+b.url+')':b.caption
    const body = b.rows?[b.columns,b.columns.map(()=>'---'),...b.rows].map(r=>'| '+r.join(' | ')+' |').join('\n'):
      b.type==='diagram'?'':'```'+(b.type==='code'?'js':'text')+'\n'+b.body+'\n```'
    return '\n\n<!-- exhibit -->\n'+label+'\n\n'+body+'\n<!-- /exhibit -->'
  }).join('')
}
