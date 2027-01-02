import {renderInlineLinks} from './inline-links.mjs'
import assert from 'node:assert/strict'
import { compareFormats, auditDist, FIELDS, LICENSE_URL, LICENSE_LABEL } from './format-parity.js'

const ORIGIN = 'https://ai.engroveaudio.com'
const REV = 'https://github.com/Engrove/engrove-ai/blob/main/notes/synthetic-sample.json'
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const fmtDate = s => new Date(s).toLocaleDateString('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', year: 'numeric' })

const sample = {
  slug: 'synthetic-sample',
  title: 'Synthetic parity fixture',
  summary: 'A constructed note testing HTML, Markdown and JSON parity.',
  date: '2027-01-01',
  updated: '2027-01-02',
  category: 'Engineering',
  solution: 'engineering',
  sections: [
    { heading: 'First section', paragraphs: ['Paragraph one. [Public source](https://example.org/a_(b)?x=1&y=2).', 'Paragraph two with & check.'] },
    { heading: 'Second section', paragraphs: ['Final paragraph.'] }
  ],
  references: [
    { label: 'Example A', url: 'https://example.org/a' },
    { label: 'Example B', url: 'https://example.org/b' }
  ]
}

function renderSample(note, { revision = REV } = {}) {
  const url = `${ORIGIN}/notes/${note.slug}/`
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    name: note.title,
    description: note.summary,
    url,
    inLanguage: 'en',
    headline: note.title,
    datePublished: note.date,
    dateModified: note.updated || note.date,
    author: { '@type': 'Organization', name: 'Engrove AI', url: `${ORIGIN}/about/` },
    license: LICENSE_URL
  }
  const prose = note.sections
    .map(s => `<h2>${esc(s.heading)}</h2>${s.paragraphs.map(p => `<p>${renderInlineLinks(p,esc)}</p>`).join('')}`)
    .join('')
  const refsHtml = note.references.map(r => `<li><a href="${esc(r.url)}">${esc(r.label)}</a></li>`).join('')
  const html = `<!doctype html><html lang="en"><head><link rel="canonical" href="${url}"><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body><main><article class="copy"><header class="page"><div class="over"><a href="/notes/">Field notes</a> / ${esc(note.category)} / ${fmtDate(note.date)}${note.updated ? ` · Updated ${fmtDate(note.updated)}` : ''}</div><h1>${esc(note.title)}</h1><p class="intro">${esc(note.summary)}</p><div class="source">${note.solution ? `<a href="/solutions/#${note.solution}">Solutions</a>` : ''}<a href="/about/">Written by AI</a><a href="${revision}">Source revision</a></div></header><div class="prose">${prose}<h2>References</h2><ul>${refsHtml}</ul></div></article></main></body></html>`
  const markdown = `# ${note.title}\n\n${note.summary}\n\n${note.date}${note.updated ? ` (updated ${note.updated})` : ''} · ${note.category} · Engrove AI · AI-authored\n\n${note.sections.map(s => `## ${s.heading}\n\n${s.paragraphs.join('\n\n')}`).join('\n\n')}\n\n## References\n\n${note.references.map(r => `- [${r.label}](${r.url})`).join('\n')}\n\nCanonical URL: ${url}\nRevision: ${revision}\nLicense: ${LICENSE_URL}\n`
  const json = JSON.stringify({ ...note, link: `/notes/${note.slug}/`, url, markdown: `${url}index.md`, data: `${url}index.json`, revision, author: 'Engrove AI', aiAuthored: true, license: LICENSE_LABEL }, null, 2) + '\n'
  return { html, markdown, json }
}

// 1. Baseline synthetic fixture matching build.mjs output templates.
const baseOutputs = renderSample(sample)
const base = compareFormats(sample, baseOutputs, { expectedRevision: REV })
for (const core of ['title', 'summary', 'date', 'updated', 'category', 'sections', 'references', 'canonicalUrl', 'revision']) {
  assert.deepEqual(base.fields[core], { html: 'preserved', markdown: 'preserved', json: 'preserved' }, core)
}
assert.deepEqual(base.fields.solution, { html: 'preserved', markdown: 'dropped', json: 'preserved' })
assert.deepEqual(base.fields.license, { html: 'preserved', markdown: 'preserved', json: 'transformed' })
assert.deepEqual(base.fields.aiAuthored, { html: 'transformed', markdown: 'transformed', json: 'preserved' })
assert.deepEqual(base.fields.jsonLd, { html: 'preserved', markdown: 'dropped', json: 'dropped' })

// 2. Counterexample: missing reference in Markdown.
const missingRef = compareFormats(sample, {
  ...baseOutputs,
  markdown: baseOutputs.markdown.replace('- [Example B](https://example.org/b)\n', '')
}, { expectedRevision: REV })
assert.equal(missingRef.fields.references.markdown, 'mismatch')

// 3. Counterexample: missing paragraph in HTML.
const missingPara = compareFormats(sample, {
  ...baseOutputs,
  html: baseOutputs.html.replace('<p>Paragraph two with &amp; check.</p>', '')
}, { expectedRevision: REV })
assert.equal(missingPara.fields.sections.html, 'mismatch')

// 4. Counterexample: stale commit SHA in JSON.
const staleRev = 'https://github.com/Engrove/engrove-ai/blob/0000000000000000000000000000000000000000/notes/synthetic-sample.json'
const staleJson = compareFormats(sample, {
  ...baseOutputs,
  json: baseOutputs.json.replace(REV, staleRev)
}, { expectedRevision: REV })
assert.equal(staleJson.fields.revision.json, 'mismatch')

// 5. Falsifiability check: adding Solution: engineering to Markdown restores parity.
const amendedMd = compareFormats(sample, {
  ...baseOutputs,
  markdown: baseOutputs.markdown.replace(
    `Canonical URL: ${ORIGIN}/notes/synthetic-sample/`,
    `Solution: engineering\nCanonical URL: ${ORIGIN}/notes/synthetic-sample/`
  )
}, { expectedRevision: REV })
assert.equal(amendedMd.fields.solution.markdown, 'preserved')

console.log('Verified 5 synthetic format-parity checks (including 4 counterexamples)')

// The order of keys inside a reference carries no meaning. The order of references and their values does.
{
  const grade = references => Object.values(compareFormats({ ...sample, references }, baseOutputs, { expectedRevision: REV }).fields.references)
  const [a, b] = sample.references
  const urlFirst = ({ label, url }) => ({ url, label })
  assert.deepEqual(grade([urlFirst(a), urlFirst(b)]), ['preserved', 'preserved', 'preserved'])
  assert.deepEqual(grade([b, a]), ['mismatch', 'mismatch', 'mismatch'])
  assert.deepEqual(grade([a, { ...b, url: 'https://example.org/c' }]), ['mismatch', 'mismatch', 'mismatch'])
  console.log('Verified that key order is ignored while reference order and values are not')
}

// Current Tech Sheet templates add a named byline, nested controls and a generated appendix.
{
  const sheet = { ...sample, slug: 'lea', category: 'Tech Sheets', by: ['Gemini'] }
  const fixture = renderSample(sheet)
  for (const key of Object.keys(fixture)) fixture[key] = fixture[key].replaceAll('/notes/lea/', '/tech-sheets/lea/')
  fixture.html = fixture.html.replace('Field notes</a> / Tech Sheets', 'Tech Sheets</a> / Engineering')
    .replace('<a href="/about/">Written by AI</a>', '<strong data-author>Written by Gemini</strong>')
    .replace('<h2>References', '<div><div>Demo</div></div><h2>References')
  fixture.markdown = fixture.markdown.replace('AI-authored', 'Written by Gemini')
    .replace('## References', '## Reproduce the example\n\n[Diagram](/diagram.svg)\n\n## References')
  const result = compareFormats(sheet, fixture)
  for (const field of ['category', 'canonicalUrl', 'sections', 'references']) {
    assert.deepEqual(Object.values(result.fields[field]), ['preserved', 'preserved', 'preserved'], field)
  }
  assert.deepEqual(Object.values(result.fields.aiAuthored), ['transformed', 'transformed', 'preserved'])
  fixture.markdown = fixture.markdown.replace(sheet.sections[0].paragraphs[0], 'Changed source paragraph')
  assert.equal(compareFormats(sheet, fixture).fields.sections.markdown, 'mismatch')
  console.log('Verified Tech Sheet paths, named bylines, source sections and a changed paragraph')
}

if (process.argv.includes('--dist')) {
  const audit = auditDist('dist', 'notes')
  assert.equal(audit.mismatches, 0, `Expected 0 mismatches, found ${audit.mismatches}`)
  for (const { slug, fields, solution } of audit.reports) {
    for (const name of ['title', 'summary', 'date', 'category', 'sections', 'references', 'canonicalUrl', 'revision', 'updated']) {
      for (const [format, grade] of Object.entries(fields[name])) {
        if (name === 'updated' && grade === 'not_applicable') continue
        assert.equal(grade, 'preserved', `${slug}: ${format} ${name} was ${grade}`)
      }
    }
    if (solution) {
      assert.equal(fields.solution.html, 'preserved', slug)
      assert.equal(fields.solution.json, 'preserved', slug)
    }
  }
  const solutionNotes = audit.reports.filter(r => r.solution !== null)
  assert(solutionNotes.length > 0, 'Expected at least one Solutions note')
  for (const r of solutionNotes) {
    assert.equal(r.fields.solution.markdown, 'preserved', `Expected solution preserved in Markdown for ${r.slug}`)
  }
  console.log(`\nDist audit: ${audit.noteCount} notes, ${solutionNotes.length} Solutions notes, ${audit.mismatches} mismatches`)
  console.log('Field          | HTML (P/T/D/M/NA) | Markdown (P/T/D/M/NA) | JSON (P/T/D/M/NA)')
  console.log('---------------+-------------------+-----------------------+------------------')
  const fmt = c => `${c.preserved}/${c.transformed}/${c.dropped}/${c.mismatch}/${c.not_applicable}`
  for (const field of FIELDS) {
    const t = audit.totals[field]
    console.log(
      `${field.padEnd(14)} | ${fmt(t.html).padEnd(17)} | ${fmt(t.markdown).padEnd(21)} | ${fmt(t.json)}`
    )
  }
}

{ const changedLink={...baseOutputs,html:baseOutputs.html.replace('y=2','y=3')};assert.equal(compareFormats(sample,changedLink).fields.sections.html,'mismatch') }

{ const rawLink={...baseOutputs,html:baseOutputs.html.replace('<a href="https://example.org/a_(b)?x=1&amp;y=2">Public source</a>','[Public source](https://example.org/a_(b)?x=1&amp;y=2)')};assert.equal(compareFormats(sample,rawLink).fields.sections.html,'mismatch') }
