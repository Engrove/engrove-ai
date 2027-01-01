// Bundled as one module with the same pure evaluator used on the command line.
const revision = document.querySelector('#lea-revision')
const proof = document.querySelector('#lea-proof')
const example = document.querySelector('#lea-data')
const plan = parsePlan(example.textContent)
const rows = [...document.querySelectorAll('[data-lea-task]')]
function render() {
  const snapshot = structuredClone(plan)
  const source = snapshot.find(t => t.id === 'source')
  if (proof.value === 'missing') delete source.evidence
  else source.evidence = {
    revision: proof.value === 'failed' ? revision.value : proof.value,
    passed: proof.value !== 'failed'
  }
  for (const result of evaluate(snapshot, revision.value)) {
    const row = rows.find(r => r.dataset.leaTask === result.id)
    row.dataset.state = result.status
    row.querySelector('[data-lea-status]').textContent = result.status
    row.querySelector('small').textContent = result.reason
  }
  example.textContent = snapshot.map(task => JSON.stringify(task)).join('\n')
}
revision.onchange = proof.onchange = render
document.querySelector('#lea-reset').onclick = () => {
  revision.value = proof.value = 'r1'
  render()
}
render()
document.querySelector('#lea-controls').hidden = false

