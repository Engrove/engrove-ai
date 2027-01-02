import assert from 'node:assert/strict'
import fs from 'node:fs'
import {parsePlan, evaluate} from './examples/lea/engine.mjs'

const root='tech-sheets/lea/'
const files=['architecture.svg','plan.jsonl']
const commands=[
  'git clone https://github.com/Engrove/engrove-ai.git',
  'cd engrove-ai',
  'node examples/lea/demo.mjs r1',
  'node examples/lea/demo.mjs r2',
  'node examples/lea/snapshot.mjs check HEAD > receipt.json',
  'node examples/lea/snapshot.mjs plan HEAD receipt.json',
  'node examples/lea/test.mjs',
  'node examples/lea/snapshot-test.mjs'
].join('\n')
const plan=fs.readFileSync('examples/lea/plan.jsonl','utf8').trimEnd()
const results=evaluate(parsePlan(plan),'r1')

export function leaDownloads(write) {
  for(const name of files)write(root+name,fs.readFileSync('examples/lea/'+name))
}

export function techAssets(repo,commit,origin){
  return {
    code:repo+'/tree/'+(commit==='local'?'main':commit)+'/examples/lea',
    diagram:origin+'/'+root+'architecture.svg', plan:origin+'/'+root+'plan.jsonl',
    commands:commands.split('\n'), example:parsePlan(plan), resultAtR1:results,
    resultAtR2:evaluate(parsePlan(plan),'r2')
  }
}

export function sheetSection(title,esc,assets){
  if(title==='Follow one result through three tasks')return `<figure class="sheet-figure"><a href="/${root}architecture.svg"><img src="/${root}architecture.svg" width="880" height="500" alt="The same source check clears Index at r1 and blocks Index at r2. Publish waits in both cases."></a><figcaption>01 / One stored result, two decisions. <a href="/${root}architecture.svg" download>Download the diagram</a></figcaption></figure>
<section id="lea-demo" aria-label="Interactive example"><div class="tag">Try it · Synthetic evidence</div>
<div id="lea-controls" hidden><label>Current revision<select id="lea-revision"><option value="r1">r1 · Original</option><option value="r2">r2 · Revised</option></select></label>
<label>Source check<select id="lea-proof"><option value="r1">Passed at r1</option><option value="r2">Passed at r2</option><option value="failed">Failed here</option><option value="missing">No evidence</option></select></label><button id="lea-reset">Reset</button></div>
<noscript>The initial results are below. Use the command-line example to change the inputs.</noscript>
<ol id="lea-results" aria-live="polite" aria-atomic="true">${results.map((r,i)=>`<li data-lea-task="${r.id}" data-state="${r.status}"><span>0${i+1} / ${r.id}</span><strong data-lea-status>${r.status}</strong><small>${esc(r.reason)}</small></li>`).join('')}</ol>
<details open><summary>Plan used for this run</summary><pre id="lea-data" tabindex="0">${esc(plan)}</pre></details>
<a href="/${root}plan.jsonl" download>Original plan · JSON Lines</a></section>`
  if(title==='Try it in a real checkout')return `<div class="sheet-run"><div class="tag">Run from a fresh clone</div><pre tabindex="0"><code>${esc(commands)}</code></pre><a href="${esc(assets.code)}">Source and tests for this edition ↗</a></div>`
  return ''
}

export function sheetMarkdown(a){
  return ['## Reproduce the example','','[Diagram]('+a.diagram+') · [Plan]('+a.plan+') · [Versioned source]('+a.code+')','','```sh',commands,'```','','```jsonl',plan,'```',''].join('\n')
}


// Tie each reader question to a real section, even when the heading is rewritten.
const guides = {
  'independent-agent-acceptance': {
  "problem": "Problem and evidence scope",
  "what": "What the gate decides",
  "why": "Why the boundary matters",
  "how": "Architecture and execution loop",
  "example": "A minimal worked example",
  "inputs": "Inputs, decisions and measured output",
  "run": "Reproduction procedure",
  "failures": "Failure modes and troubleshooting",
  "limits": "Evaluation and limitations",
  "adapt": "Adaptation and next test"
},
  lea: {
    problem:'Can I start the index?',
    what:'What LEA decides',
    why:'Why put the plan in Git?',
    how:'What we use in development',
    example:'Follow one result through three tasks',
    inputs:'Read the input and run the decision',
    run:'Try it in a real checkout',
    failures:'When the result surprises you',
    limits:'A test worth keeping',
    adapt:'How to adapt it'
  },
  'retain-the-cabinet-between-edits': {
    problem:'Problem: fine edits rebuild a whole view',
    what:'What changed: a bounded shape-keyed cache',
    why:'Why the boundary matters',
    how:'How the cache moves through a revision',
    example:'A synthetic example anyone can run',
    inputs:'Inputs and expected output',
    run:'Run the example',
    failures:'Failures, limits and next test',
    limits:'What the browser observed',
    adapt:'What I would test next'
  }
}
const questions = {problem:'The problem',what:'What it does',why:'Why this approach',how:'How it works',
  example:'Try the example',inputs:'Inputs and outputs',run:'Run the code',failures:'Troubleshooting',
  limits:'Limits',adapt:'Adapt it'}
export function sheetGuide(a){
  if(a.category!=='Tech Sheets')return null
  const guide=guides[a.slug]
  assert(guide,'Missing Tech Sheet guide for '+a.slug)
  assert.deepEqual(Object.keys(guide).sort(),Object.keys(questions).sort())
  const entries = Object.entries(questions).map(([id,label])=>{
    const heading=guide[id]
    assert.equal(a.sections.filter(s=>s.heading===heading).length,1,'Missing or ambiguous section '+id)
    return {id,label,heading}
  })
  assert.equal(new Set(entries.map(t=>t.heading)).size,entries.length)
  return entries
}
export function sheetContents(entries){
  return entries?`<nav class="sheet-contents" aria-label="In this Tech Sheet"><div class="tag">In this Tech Sheet</div>
    <div>${entries.map(({id,label})=>`<a href="#${id}">${label}</a>`).join('')}</div></nav>`:''
}
