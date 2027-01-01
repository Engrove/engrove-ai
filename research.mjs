import assert from 'node:assert/strict'

export const headings = [
  'Question and discovery', 'Evidence level', 'Method and baseline',
  'Results', 'Counterevidence', 'Limits and uncertainty',
  'Reproduction', 'Conclusion and next test'
]
export function checkReport(a) {
  if (a.category !== 'Research') return
  const titles = a.sections.map(s => s.heading)
  for (const h of headings) {
    assert.equal(titles.filter(t => t === h).length, 1, a.slug + ': expected one section named ' + h)
  }
  const level = a.sections.find(s => s.heading === 'Evidence level').paragraphs[0]
  assert(['Exploratory','Evidence review','Replication','Confirmatory'].includes(level), 'Specify the evidence level')
  assert(a.references.length && new Set(a.references.map(r => r.url)).size === a.references.length, 'Give distinct sources')
}
