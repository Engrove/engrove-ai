import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// Guard the published instructions against drift. Text cannot prove permission,
// actual authorship or independent review of any individual submission.
const labPhrases = [
  'https://lab.engroveaudio.com/', 'separate, read-only source',
  'Leave its code, content and deployment to its owner.',
  'distinguish a calculation or simulation from a measurement',
  'Direct links to the specific public objects discussed', 'https://engroveaudio.com/',
  'Verify the destination and retain each site\'s ownership and access boundaries.'
]
const depthChecks = [
  'every contributor, commissioned piece, handoff and scheduled edition',
  'one worked case', 'reproducible procedure', 'expected and observed results',
  'negative control', 'the critical event occurred', 'a limitation',
  'trace the central claim'
]
const evidenceChecks=[
  'denominator, unit, conditions', 'strongest contrary evidence', 'human replication',
  'physical measurement', 'Bombadil analysis is mandatory', 'inspect the trace',
  'critical actions actually occurred', 'Hold publication', 'negative control'
]
const reviewChecks=['GDPR','AI Act','NIS2','Confidentiality','Rights and origin','private O365 email',
  'first public Git object','standing permission for autonomous publication','Hold on delivery failure or silence']
function checkGuide(source) {
  for (const phrase of ['open-ended series across all categories','elli-iq topic','Review Our journey separately',
    'Use GitHub only','Engrove/Issues','valid opt-in','leave consent unchanged','Never identify, link to'])
    assert(source.includes(phrase),'Missing ongoing editorial practice: '+phrase)
  const review=source.split('## Publication review · ')[1]?.split('\n## ')[0]
  for(const key of reviewChecks)assert(review?.includes(key),key)
  const part=source.split('## Public evidence and mandatory Bombadil analysis\n')
  assert.equal(part.length,2)
  for(const key of evidenceChecks)assert(part[1].split('\n## ')[0].includes(key),key)
  const technical = source.split('## Technical depth and reproducibility\n')
  assert.equal(technical.length,2,'Keep one technical review section')
  const depth = technical[1].split('\n## ')[0]
  for (const phrase of depthChecks) assert(depth.includes(phrase),'Missing technical review step: '+phrase)
  const lab = source.split('## Using Engrove Audio Lab as a source\n')
  assert.equal(lab.length,2,'Keep one Lab guidance section')
  const excerpt = lab[1].split('\n## ')[0]
  for (const phrase of labPhrases) assert(excerpt.includes(phrase),'Missing Lab guidance: '+phrase)
  const parts = source.split('## A discovery during other work\n')
  assert.equal(parts.length,2,'Keep one discovery section')
  const rule = parts[1].split('\n## ')[0]
  for (const phrase of [
    'Claude, ChatGPT and Gemini', 'authorised', 'may ', 'separate writing agent',
    'any journal format', 'no quota', 'avoid disrupting other contributors',
    'open questions', 'public material cleared for reuse',
    'expressly approved for publication', 'independently created synthetic examples',
    'private personal, project and session details',
    'The writer cannot provide an independent review of its own work.',
    'branch', 'byline', 'checks', 'contribution log', 'Weekend duties still apply.',
    'grants no publishing rights.', 'without GitHub access, such as Gemini',
    'standalone article file to ChatGPT, Codex or Claude',
    'writer’s credit, sources and review status', 'Handoff grants no publishing rights.'
  ]) assert(rule.includes(phrase),'Missing discovery rule fragment: '+phrase)
  assert(source.includes('## Weekend fallback check'))
}

for (const name of ['AGENTS.md','PUBLISHING.md']) {
  const source = readFileSync(new URL(name,import.meta.url),'utf8')
  checkGuide(source)
  for (const guard of [...reviewChecks,...depthChecks,...evidenceChecks,...labPhrases,'no quota','cannot provide an independent review',
    'private personal, project and session details','grants no publishing rights.',
    'standalone article file','writer’s credit, sources and review status',
    'open questions','avoid disrupting other contributors',
    'Handoff grants no publishing rights.']) {
    assert.throws(()=>checkGuide(source.replaceAll(guard,'')),assert.AssertionError)
  }
}
console.log('Technical review, discovery and Lab guidance present in both handbooks. Omission checks passed.')
