// Fictional records. The end of each validity window is exclusive.
const sources = [
  ['E1', 'export', '1.0', '2025-01-01', '', 100, 'The default export limit applies per file.'],
  ['E2', 'export', '2.0', '2025-03-01', '2025-04-15', 250],
  ['E3', 'export', '2.0', '2025-04-15', '', 500],
  ['Q1', 'export queue', '3.0', '2025-05-01', '', 8],
  ['I1', 'import', '2.0', '2025-03-01', '', 400, 'Each import uses this import limit.'],
  ['I2', 'import', '3.0', '2025-05-01', '', 800]
].map(([id, field, release, from, until, value, note = '']) => {
  const answer = value + (field.endsWith('queue') ? ' jobs' : ' rows')
  const body = `Default ${field} limit: ${answer}. ${note}`.trim()
  return {id, field, release, from, until, answer, body}
})

export const cases = [
  ['export', '2.0', '2025-04-15', '500 rows'],
  ['export', '2.0', '2025-04-14', '250 rows'],
  ['export', '3.0', '2025-05-01', null],
  ['export', '1.0', '2025-02-01', '100 rows'],
  ['import', '2.0', '2025-04-15', '400 rows'],
  ['import', '3.0', '2025-05-01', '800 rows']
].map(([field, release, date, expected]) => ({field, release, date, expected}))

// An optional copy lets readers test another corpus without changing the six cases.
export const copySources = () => sources.map(row => ({...row}))

export function run(caseIndex = 0, mode = 'valid', records = sources) {
  const {field, release, date} = cases[caseIndex]
  const terms = ['default', field, 'limit']
  const trace = records.map(source => {
    const words = source.body.toLowerCase().match(/[a-z]+/g)
    const score = words.filter(word => terms.includes(word)).length
    const reason = source.release !== release ? 'Wrong version'
      : source.field !== field ? 'Different setting'
      : source.from > date ? 'Not yet active'
      : source.until && source.until <= date ? 'Expired' : ''
    return {...source, score, reason}
  }).sort((a, b) => b.score - a.score)
  const selected = trace.find(row => row.score && (mode === 'lexical' || !row.reason))
  return {trace, selected, answer: selected?.answer ?? null, terms}
}

export function benchmark() {
  const count = mode => cases.filter((test, i) => run(i, mode).answer === test.expected).length
  return {lexical: count('lexical'), valid: count('valid'), total: cases.length}
}

export function mount(element) {
  const score = benchmark()
  const methods = [['lexical', 'Lexical'], ['valid', 'Scoped']]
  let mode = 'valid'
  element.innerHTML = `
    <div class="ex-controls">
      <label>Test case
        <select>${cases.map(({field, release, date}, i) =>
          `<option value="${i}">v${release} · ${field} · ${date}</option>`).join('')}</select>
      </label>
      <div role="group" aria-label="Retrieval method">
        Method · cases correct
        <div class="ex-tabs">${methods.map(([key, name]) =>
          `<button type="button" data-mode="${key}">${name} <span>${score[key]}/${score.total}</span></button>`).join('')}</div>
      </div>
    </div>
    <div class="ex-output"></div>`
  const picker = element.querySelector('select')
  const buttons = element.querySelectorAll('button')
  const output = element.querySelector('.ex-output')
  function draw() {
    const i = picker.selectedIndex
    const test = cases[i]
    const {trace, selected, answer, terms} = run(i, mode)
    const correct = test.expected === answer
    const why = !selected ? 'No active record covers this setting in this version.'
      : selected.reason ? `${selected.id} wins on word count but covers v${selected.release}.`
      : mode === 'lexical' ? `${selected.id} has the most keyword hits.`
      : `${selected.id} matches the setting, version and date.`
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode))
    output.innerHTML = `
      <div class="ex-result" role="status">
        <div>What is the default ${test.field} limit per file?
          <strong>${answer ?? 'No answer'}</strong>
        </div>
        <div><b>${correct ? 'Correct' : 'Incorrect'} · Expected ${test.expected ?? 'abstention'}</b>
          ${why}</div>
      </div>
      <div class="ex-row ex-head"><span>Source text</span><span>Version &amp; validity</span><span>Hits</span><span>Decision</span></div>
      ${trace.map(row => {
        const picked = row === selected
        const decision = picked ? 'Selected' : mode === 'lexical' ? 'Lower rank' : row.reason || 'Lower rank'
        return `<div class="ex-row${picked ? ' ex-picked' : ''}">
          <div><b>${row.id}</b> ${row.body}</div>
          <div>v${row.release} · ${row.from}${row.until ? ' to ' + row.until : ' onward'}</div>
          <div>${row.score}</div>
          <div>${decision}</div>
        </div>`
      }).join('')}
      <div class="ex-note">Both methods count occurrences of <b>${terms.join(', ')}</b>. Lexical takes the top score.
      Scoped first excludes mismatched settings, versions and dates. Ties follow source order. End dates are exclusive.
      Scores count exact answers or correct abstentions across ${score.total} fictional cases. No language model runs here.</div>`
  }
  picker.onchange = draw
  buttons.forEach(b => { b.onclick = () => { mode = b.dataset.mode; draw() } })
  draw()
}

if (typeof document !== 'undefined') {
  const root = document.getElementById('lab-demo')
  if (root) mount(root)
}
