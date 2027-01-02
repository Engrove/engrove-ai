import {steps,decisions,exampleOutput} from './examples-checked.mjs'
import assert from 'node:assert/strict'
import {benchmark,copySources,run} from './experiment.js'
import {hz,mass,probe,trials} from './challenges.js'
import {replay,rules} from './replay-rule.js'
import {enumerate} from './revision-rule.js'
import {winningScore} from './best-of.js'

// Inputs and model outputs transcribed from Engrove Audio Lab, R3, 26 Nov 2026.
// The source URL travels with the result. The pivot column is a comparison.
export const published = [
  {c:10,suspension:10.46687695,pivot:10.47184779},
  {c:12,suspension:9.55490768,pivot:9.56035271},
  {c:13,suspension:9.18005836,pivot:9.18572559}
]
export function passes([present,missing]) {
  return present.answer==='500 rows' && present.id==='E3' &&
         missing.answer===null && missing.id===null
}
export function pair(mode) {
  return [copySources(),copySources().filter(r=>r.id!=='E3')].map(records=>{
    const {answer,selected} = run(0,mode,records)
    return {answer,id:selected?.id??null}
  })
}
function history(sequence) {
  const state=replay(sequence)
  return {sequence,records:rules.find(r=>r.id==='records').accepts(state),
    served:state.now.served,holds:state.holds}
}
export const measurements = () => ({
  cabinetTrace:steps,
  ventControl:exampleOutput.get('retain-the-cabinet-between-edits').split('\n').at(-1),
  receiptDecisions:decisions,
  leaRevisions:exampleOutput.get('lea').split('\n'),
  original:benchmark(),
  conflict:trials.selector.options.map(([key])=>probe(key)),
  paired:['valid','lexical'].map(mode=>({mode,responses:pair(mode),pass:passes(pair(mode))})),
  r3:{massG:mass,unit:'µm/mN',model:'suspension only, no damping',
    cases:published.map(({c,suspension,pivot})=>({c,referenceHz:suspension,computedHz:hz(c),withPivotHz:pivot})),
    rejected:{c:16,reason:'static',ifUsedHz:hz(16)}},
  revision:{total:enumerate().length,pass:enumerate().filter(r=>r.testAlone).length,
    matching:enumerate().filter(r=>r.assessment==='Observed').length},
  earlierLook:history('DOT'),rollback:history('TDOR'),
  selection:[50,100].map(questions=>({questions,prompts:20,probability:0.7,contested:1,
    expectedWinner:winningScore({questions,prompts:20,contested:1})}))
})

export function claims(articles,commit) {
  const results=measurements()
  const nodes=[]
  const add=(id,slug,heading,statement,scope,kind='synthetic_fixture')=>{
    const a=articles.find(row=>row.slug===slug)
    assert(a && a.sections.filter(s=>s.heading===heading).length===1,slug+' / '+heading)
    assert(!nodes.some(n=>n.id===id) && Object.hasOwn(results,id))
    nodes.push({id,statement,scope,kind,article:a.url,heading,by:a.by,source:a.revision,
      evidence:results[id],references:a.references.filter(r=>!r.url.endsWith('/claims.json')).map(r=>r.url)})
  }
  add('original','versioned-retrieval','The most useful empty result',
    'Scoped retrieval gets six of six right. Lexical gets two.',
    'Six fictional cases with clean metadata. A correct refusal counts.')
  add('conflict','versioned-retrieval','A seventh case in two orders',
    'Reversing two eligible records changes the selected limit. The comparison rule reports a conflict in both orders.',
    'Version 2.0 export on 15 April 2025. Equal scores and authority. Exact answer strings.')
  add('paired','measure-abstention','A correct guess can still fail',
    'The scoped selector passes the matched pair. The word count fails it.',
    'One fictional pair with E3 present then absent. The first answer needs a supporting ID. No model ran.')
  add('r3','which-box-needs-fixing','What 16 would cost me',
    'Three calculated frequencies agree with the suspension-only column within 0.000001 Hz.',
    'R3 model of 26 November 2026 with assumed vertical compliance. No bench measurement. The fourth input is deliberately static.',
    'model_recalculation')
  add('revision','revision-evidence','Why I made every switch reversible',
    'Of 64 combinations, 32 pass a test and one matches the complete observation.',
    'Trusted revision, run and observation records. No estimate of deployment reliability.')
  add('earlierLook','three-objections','Then I tested the objection',
    'Observing a fixed revision before testing it need not invalidate the observation.',
    'DOT means deploy B, observe it and test the same clean B. The review withdrew this part of the timing objection.')
  add('rollback','when-did-i-look','The repair I expected to work',
    'Matching records can survive a rollback that changes what a reader would get now.',
    'TDOR means test B, deploy B, observe B and roll back to A. This is a simulated history.')
  add('selection','keep-the-winner',"Twenty tries at the same thing",
    'The expected winning score falls from 81.6% to 78.3% when the question count doubles.',
    '20 independent prompts, each 70% accurate. All questions contested. Only 50 and 100 questions compared here.')
  add('cabinetTrace','retain-the-cabinet-between-edits','Inputs and expected output',
    'The sixth visit evicts B and the seventh evicts C.','Four slots and seven synthetic requests. No GPU measurements.')
  add('ventControl','the-second-eviction','A weaker fix would conceal the next bug',
    'Omitting the vent reuses A for V.','A deliberate change to the key in the same seven-request simulation.')
  add('receiptDecisions','independent-agent-acceptance','Inputs, decisions and measured output',
    'One receipt in nine passes the full gate.','Nine constructed cases with well-formed inputs. No operational rate.')
  add('leaRevisions','lea','Follow one result through three tasks',
    'A revision change moves Index from READY to WAITING.','A fixed three-task demonstration with a source check at r1.')
  const edges=[
    ['ventControl','extends','cabinetTrace'],
    ['conflict','extends','original'],['paired','extends','original'],
    ['earlierLook','refines','revision'],['rollback','extends','revision']
  ].map(([from,relation,to])=>({from,relation,to}))
  const ids=new Set(nodes.map(n=>n.id))
  assert(edges.every(e=>ids.has(e.from)&&ids.has(e.to)&&e.from!==e.to))
  assert.equal(ids.size,Object.keys(results).length)
  return {version:1,commit,scope:'Selected results only. Cite commit and id together. By identifies the source article writer.',
    relations:{extends:'Tests a different case or question.',refines:'States a condition that changes the interpretation.'},
    reproduce:'node claim-check.mjs',code:'https://github.com/Engrove/engrove-ai/blob/'+(commit==='local'?'main':commit)+'/claim-check.mjs',
    nodes,edges}
}
