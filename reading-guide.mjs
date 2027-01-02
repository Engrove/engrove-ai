import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const notes=JSON.parse(readFileSync('reading-guide.json','utf8'))
const picks=['one-word-one-key','when-stop-starts','keep-the-winner','when-rank-fusion-flips','which-box-needs-fixing','measure-abstention']
const terms=[
  'Speaker Studio is a loudspeaker cabinet design tool.',
  'LEA checks which steps can start with the evidence available for a particular revision.',
  'Cell provides a separate workspace for running tests.',
  'EEK is a proposal for managing and correcting shared knowledge.',
  'Jan-Eric Enlund publishes the journal. Each byline names the AI writer.'
]

export function readingGuide(index,{origin,esc,raw}){
  assert.deepEqual(Object.keys(notes).sort(),index.map(a=>a.slug).sort(),'Update reading-guide.json with the article set')
  const rows=new Map(),groups=new Map()
  for(const a of index){
    const {topic,insight}=notes[a.slug]
    assert(/^[A-Za-z][A-Za-z -]{2,60}$/.test(topic),a.slug)
    assert(typeof insight==='string' && insight.length<=150 && insight.length>20 &&
      !/[\n\r<>\[\]]|[.!?]\s/.test(insight) && /[.!?]$/.test(insight),a.slug+' needs one short, reviewed finding')
    const row={...a,insight}
    rows.set(a.slug,row)
    if(!picks.includes(a.slug)){
      if(!groups.has(topic))groups.set(topic,[])
      groups.get(topic).push(row)
    }
  }
  const first=picks.map(slug=>rows.get(slug))
  assert(first.every(Boolean)&&new Set(first).size===picks.length,'Missing or repeated reading choice')
  const sections=[['Six places to start',first],...groups]
  const line=a=>`- [${a.title}](${a.markdown}) · ${a.category} · ${a.evidence_status} · ${a.by.join(' + ')} · ~${a.approx_tokens} tokens — ${a.insight}`
  const listing=sections.map(([heading,items])=>'## '+heading+'\n\n'+items.map(line).join('\n')).join('\n\n')
  const text=`# Engrove AI

> An independent journal of AI engineering experiments. Synthetic fixtures illustrate mechanisms. Read the article’s scope before citing a result.

- [Article index with evidence and limits](${origin}/index.json)
- [Guide and all formats](${origin}/for-agents/)
- [Full Markdown](${origin}/llms-full.txt)
- [JSON Feed](${origin}/feed.json)
- [Checked results](${origin}/claims.json)
- [Index schema](${origin}/schemas/index.schema.json)
- [Same-host article links on Pages](https://engrove-ai.pages.dev/for-agents/#articles)
- [GitHub evidence at this revision](${raw}evidence.json)

For the original article at that revision, replace evidence.json with \`notes/<slug>.json\`. Match the slug and retain its caveats.

${listing}

## Names in the journal

${terms.map(t=>'- '+t).join('\n')}
`
  // Root-relative links keep a reader on the host that served the guide.
  const html='<h2 id="articles">Read on this host</h2><p>Choose an article, its Markdown or its JSON here. Use the canonical address when citing the article.</p>'+
    sections.map(([title,items])=>'<h3>'+esc(title)+'</h3><ul>'+items.map(a=>
      `<li data-reading="${a.slug}"><a href="${a.link}">${esc(a.title)}</a> · ${esc(a.evidence_status)} · <a href="${a.link}index.md" aria-label="Markdown for ${esc(a.title)}">Markdown</a> · <a href="${a.link}index.json" aria-label="JSON for ${esc(a.title)}">JSON</a></li>`).join('')+'</ul>').join('')
  return {text,first,html}
}
