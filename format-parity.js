import {renderInlineLinks,restoreInlineLinks} from './inline-links.mjs'
import fs from 'node:fs'
import path from 'node:path'
import { isDeepStrictEqual } from 'node:util'

export const FIELDS = [
  'title',
  'summary',
  'date',
  'updated',
  'category',
  'solution',
  'sections',
  'references',
  'canonicalUrl',
  'revision',
  'license',
  'aiAuthored',
  'jsonLd'
]

export const LICENSE_URL = 'https://creativecommons.org/licenses/by/4.0/'
export const LICENSE_LABEL = 'CC BY 4.0'

const decodeEntities = value =>
  String(value)
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', "'")
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')

const MONTHS = {
  Jan: '01',
  Feb: '02',
  Mar: '03',
  Apr: '04',
  May: '05',
  Jun: '06',
  Jul: '07',
  Aug: '08',
  Sep: '09',
  Oct: '10',
  Nov: '11',
  Dec: '12'
}

const parseDisplayDate = raw => {
  const match = /^(\d{2}) ([A-Z][a-z]{2}) (\d{4})$/.exec(String(raw).trim())
  if (!match || !MONTHS[match[2]]) return null
  return `${match[3]}-${MONTHS[match[2]]}-${match[1]}`
}

export function extractHtmlFacts(html) {
  const jsonLdMatch = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)
  let jsonLd = null
  if (jsonLdMatch) {
    try {
      const parsed = JSON.parse(jsonLdMatch[1])
      jsonLd = {
        type: parsed['@type'] ?? null,
        headline: parsed.headline ?? null,
        datePublished: parsed.datePublished ?? null,
        dateModified: parsed.dateModified ?? null,
        license: parsed.license ?? null,
        url: parsed.url ?? null
      }
    } catch {
      jsonLd = null
    }
  }

  const canonicalMatch = /<link rel="canonical" href="([^"]+)">/.exec(html)
  const canonicalUrl = canonicalMatch ? decodeEntities(canonicalMatch[1]) : null

  const titleMatch = /<h1>([\s\S]*?)<\/h1>/.exec(html)
  const title = titleMatch ? decodeEntities(titleMatch[1]) : null

  const summaryMatch = /<p class="intro">([\s\S]*?)<\/p>/.exec(html)
  const summary = summaryMatch ? decodeEntities(summaryMatch[1]) : null

  const overMatch = /<div class="over">([\s\S]*?)<\/div>/.exec(html)
  let category = null
  let date = jsonLd?.datePublished ?? null
  let updated = null
  if (overMatch) {
    const overText = decodeEntities(overMatch[1].replace(/<[^>]+>/g, ''))
    const parts = overText.split(' / ').map(s => s.trim())
    if (parts.length >= 3) {
      category = parts[0] === 'Tech Sheets' ? parts[0] : parts[1]
      const datePart = parts[2]
      const [pubRaw, updRaw] = datePart.split(' · Updated ').map(s => s.trim())
      if (!date) date = parseDisplayDate(pubRaw)
      if (updRaw) updated = parseDisplayDate(updRaw) ?? jsonLd?.dateModified ?? null
    }
  }

  // Named bylines replaced the generic AI link. Keep both template versions readable.
  const namedAuthor = /data-author>Written by [^<]+<\/strong>/.test(html)
  const sourceMatch = /<div class="source">([\s\S]*?)<\/div>/.exec(html)
  let solution = null
  let revision = null
  let aiAuthored = namedAuthor ? 'prose_token' : null
  if (sourceMatch) {
    const sourceHtml = sourceMatch[1]
    const solMatch = /<a href="\/solutions\/#(engineering|philosophy)">Solutions<\/a>/.exec(sourceHtml)
    if (solMatch) solution = solMatch[1]
    const revMatch = /<a href="([^"]+)">Source revision<\/a>/.exec(sourceHtml)
    if (revMatch) revision = decodeEntities(revMatch[1])
    if (/<a href="\/about\/">Written by AI<\/a>/.test(sourceHtml)) aiAuthored = 'prose_link'
  }

  const escapeHtml = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
  const sections = []
  const references = []
  // Tech Sheets embed nested divs inside the prose, before the references.
  const proseMatch = /<div class="prose">([\s\S]*?<h2>References<\/h2><ul>[\s\S]*?<\/ul>)<\/div>/.exec(html)
    ?? /<div class="prose">([\s\S]*?)<\/div>/.exec(html)
  if (proseMatch) {
    const prose = proseMatch[1]
    const refSplit = prose.split('<h2>References</h2>')
    const bodyHtml = refSplit[0] ?? ''
    const refHtml = refSplit[1] ?? ''

    for (const block of bodyHtml.split('<h2>').slice(1)) {
      const hEnd = block.indexOf('</h2>')
      if (hEnd === -1) continue
      const heading = decodeEntities(block.slice(0, hEnd))
      const rest = block.slice(hEnd + 5)
      const paragraphs = Array.from(rest.matchAll(/<p>([\s\S]*?)<\/p>/g), m => { const source = restoreInlineLinks(m[1],decodeEntities); return renderInlineLinks(source,escapeHtml) === m[1] ? source : null })
      sections.push({ heading, paragraphs })
    }

    for (const m of refHtml.matchAll(/<li><a href="([^"]+)">([\s\S]*?)<\/a><\/li>/g)) {
      references.push({ label: decodeEntities(m[2]), url: decodeEntities(m[1]) })
    }
  }

  const license = jsonLd?.license ?? null

  return {
    title,
    summary,
    date,
    updated,
    category,
    solution,
    sections,
    references,
    canonicalUrl,
    revision,
    license,
    aiAuthored,
    jsonLd
  }
}

// Published frontmatter uses one JSON value per YAML key. Legacy files
// have no header. Do not ignore arbitrary text before the title.
export function splitMarkdown(md) {
  const full = String(md).replace(/\r\n/g, '\n')
  if (!full.startsWith('---\n')) return {fields:{}, body:full}
  const end = full.indexOf('\n---\n\n', 4)
  if (end < 0) throw new Error('Missing end of article header')
  const fields = {}
  for (const line of full.slice(4, end).split('\n')) {
    const pair = /^([a-z][a-z_]*): (.+)$/.exec(line)
    if (!pair || Object.hasOwn(fields,pair[1])) throw new Error('Invalid article header field')
    fields[pair[1]] = JSON.parse(pair[2])
  }
  return {fields, body:full.slice(end+6)}
}

export function extractMarkdownFacts(md) {
  const {fields, body} = splitMarkdown(md)
  const lines = body.split('\n')
  const titleMatch = /^# (.+)$/.exec(lines[0] ?? '')
  const title = titleMatch ? titleMatch[1] : null

  const summary = lines[2]?.trim() ? lines[2] : null

  const metaLine = lines[4] ?? ''
  let date = null
  let updated = null
  let category = null
  let aiAuthored = null
  const metaParts = metaLine.split(' · ').map(s => s.trim())
  if (metaParts.length >= 2) {
    const dateMatch = /^(\d{4}-\d\d-\d\d)(?: \(updated (\d{4}-\d\d-\d\d)\))?$/.exec(metaParts[0])
    if (dateMatch) {
      date = dateMatch[1]
      updated = dateMatch[2] ?? null
    }
    category = metaParts[1] || null
    if (metaParts.includes('AI-authored') || metaParts.some(part => /^Written by .+/.test(part))) aiAuthored = 'prose_token'
  }

  let solution = null
  let canonicalUrl = null
  let revision = null
  let license = null
  for (const line of lines) {
    const solMatch = /^Solution:\s*(engineering|philosophy)\s*$/.exec(line)
    if (solMatch) solution = solMatch[1]
    const canMatch = /^Canonical URL:\s*(\S+)\s*$/.exec(line)
    if (canMatch) canonicalUrl = canMatch[1]
    const revMatch = /^Revision:\s*(\S+)\s*$/.exec(line)
    if (revMatch) revision = revMatch[1]
    const licMatch = /^License:\s*(\S+)\s*$/.exec(line)
    if (licMatch) license = licMatch[1]
  }

  const sections = []
  const references = []
  let mode = 'preamble'
  let current = null

  for (let i = 5; i < lines.length; i++) {
    const line = lines[i]
    if (/^(?:Canonical URL|Revision|License):/.test(line)) {
      mode = 'footer'
      continue
    }
    if (line === '## References') {
      if (current) {
        sections.push(current)
        current = null
      }
      mode = 'references'
      continue
    }
    if (line.startsWith('## ')) {
      if (current) sections.push(current)
      current = { heading: line.slice(3), paragraphs: [] }
      mode = 'section'
      continue
    }
    if (mode === 'section' && current && line.trim() !== '') {
      if (fields.result_sections?.includes(current.heading) &&
          lines[i-2] === '## '+current.heading &&
          line === '> **Scope** — '+fields.caveats.join(' ')) continue
      current.paragraphs.push(line)
    } else if (mode === 'references' && line.startsWith('- [')) {
      const refMatch = /^- \[([^\]]+)\]\(([^)\s]+)\)$/.exec(line)
      if (refMatch) references.push({ label: refMatch[1], url: refMatch[2] })
    }
  }
  if (current) sections.push(current)

  return {
    title,
    summary,
    date,
    updated,
    category,
    solution,
    sections,
    references,
    canonicalUrl,
    revision,
    license,
    aiAuthored,
    jsonLd: null
  }
}

export function extractJsonFacts(rawJson) {
  const data = typeof rawJson === 'string' ? JSON.parse(rawJson) : rawJson
  return {
    title: data.title ?? null,
    summary: data.summary ?? null,
    date: data.date ?? null,
    updated: data.updated ?? null,
    category: data.category ?? null,
    solution: data.solution ?? null,
    sections: Array.isArray(data.sections) ? data.sections : [],
    references: Array.isArray(data.references) ? data.references : [],
    canonicalUrl: data.url ?? null,
    revision: data.revision ?? null,
    license: data.license ?? null,
    aiAuthored: data.aiAuthored === true ? 'typed_boolean' : null,
    jsonLd: null
  }
}

// JSON objects are unordered. Comparing serialised text would report a swapped label and url as a loss.
const sameValue = (a, b) => isDeepStrictEqual(a, b)

function gradeField(field, sourceNote, extracted, expectedCanonical, expectedRevision) {
  const val = extracted[field]
  if (field === 'updated') {
    if (!sourceNote.updated) return 'not_applicable'
    if (val === null || val === undefined) return 'dropped'
    return val === sourceNote.updated ? 'preserved' : 'mismatch'
  }
  if (field === 'solution') {
    if (!sourceNote.solution) return 'not_applicable'
    if (val === null || val === undefined) return 'dropped'
    return val === sourceNote.solution ? 'preserved' : 'mismatch'
  }
  if (field === 'canonicalUrl') {
    if (!val) return 'dropped'
    return val === expectedCanonical ? 'preserved' : 'mismatch'
  }
  if (field === 'revision') {
    if (!val) return 'dropped'
    if (expectedRevision === null) return 'preserved'
    return val === expectedRevision ? 'preserved' : 'mismatch'
  }
  if (field === 'license') {
    if (!val) return 'dropped'
    if (val === LICENSE_URL) return 'preserved'
    if (val === LICENSE_LABEL) return 'transformed'
    return 'mismatch'
  }
  if (field === 'aiAuthored') {
    if (!val) return 'dropped'
    if (val === 'typed_boolean') return 'preserved'
    if (val === 'prose_link' || val === 'prose_token') return 'transformed'
    return 'mismatch'
  }
  if (field === 'jsonLd') {
    if (!val) return 'dropped'
    if (val.type === 'TechArticle' && val.headline === sourceNote.title && val.url === expectedCanonical) {
      return 'preserved'
    }
    return 'mismatch'
  }
  if (field === 'sections' || field === 'references') {
    if (!Array.isArray(val) || val.length === 0) return 'dropped'
    return sameValue(val, sourceNote[field]) ? 'preserved' : 'mismatch'
  }
  if (val === null || val === undefined || val === '') return 'dropped'
  return val === sourceNote[field] ? 'preserved' : 'mismatch'
}

export function compareFormats(sourceNote, outputs, options = {}) {
  const origin = options.origin ?? 'https://ai.engroveaudio.com'
  const folder = sourceNote.category === 'Tech Sheets' ? 'tech-sheets' : 'notes'
  const expectedCanonical = `${origin}/${folder}/${sourceNote.slug}/`
  const extracted = {
    html: extractHtmlFacts(outputs.html),
    markdown: extractMarkdownFacts(outputs.markdown),
    json: extractJsonFacts(outputs.json)
  }
  // Only the generated appendix is outside the source sections. Preserve any extra prose.
  const mdSections = extracted.markdown.sections
  if (sourceNote.slug === 'lea' && mdSections.length === sourceNote.sections.length + 1 &&
      mdSections.at(-1).heading === 'Reproduce the example' &&
      mdSections.at(-1).paragraphs[0]?.startsWith('[Diagram](')) mdSections.pop()
  const expectedRevision = options.expectedRevision ?? extracted.json.revision ?? null

  const fields = {}
  for (const field of FIELDS) {
    fields[field] = {
      html: gradeField(field, sourceNote, extracted.html, expectedCanonical, expectedRevision),
      markdown: gradeField(field, sourceNote, extracted.markdown, expectedCanonical, expectedRevision),
      json: gradeField(field, sourceNote, extracted.json, expectedCanonical, expectedRevision)
    }
  }
  return { slug: sourceNote.slug, solution: sourceNote.solution ?? null, fields }
}

export function auditDist(distDir = 'dist', notesDir = 'notes') {
  const { commit } = JSON.parse(fs.readFileSync(path.join(distDir, 'release.json'), 'utf8'))
  if (commit !== 'local' && !/^[a-f0-9]{40}$/.test(commit)) throw new Error('Invalid release revision')
  const ref = commit === 'local' ? 'main' : commit
  const noteFiles = fs.readdirSync(notesDir).filter(f => f.endsWith('.json')).sort()
  const reports = []
  const totals = {}
  for (const field of FIELDS) {
    totals[field] = {
      html: { preserved: 0, transformed: 0, dropped: 0, mismatch: 0, not_applicable: 0 },
      markdown: { preserved: 0, transformed: 0, dropped: 0, mismatch: 0, not_applicable: 0 },
      json: { preserved: 0, transformed: 0, dropped: 0, mismatch: 0, not_applicable: 0 }
    }
  }

  for (const file of noteFiles) {
    const sourceNote = JSON.parse(fs.readFileSync(path.join(notesDir, file), 'utf8'))
    const noteDir = path.join(distDir, sourceNote.category === 'Tech Sheets' ? 'tech-sheets' : 'notes', sourceNote.slug)
    const html = fs.readFileSync(path.join(noteDir, 'index.html'), 'utf8')
    const markdown = fs.readFileSync(path.join(noteDir, 'index.md'), 'utf8')
    const json = fs.readFileSync(path.join(noteDir, 'index.json'), 'utf8')
    const expectedRevision = `https://github.com/Engrove/engrove-ai/blob/${ref}/notes/${file}`
    const report = compareFormats(sourceNote, { html, markdown, json }, { expectedRevision })
    reports.push(report)
    for (const field of FIELDS) {
      for (const fmt of ['html', 'markdown', 'json']) {
        totals[field][fmt][report.fields[field][fmt]] += 1
      }
    }
  }

  const mismatches = reports.reduce(
    (count, r) =>
      count +
      FIELDS.reduce(
        (fc, f) => fc + ['html', 'markdown', 'json'].filter(fmt => r.fields[f][fmt] === 'mismatch').length,
        0
      ),
    0
  )

  return { noteCount: reports.length, mismatches, totals, reports }
}
