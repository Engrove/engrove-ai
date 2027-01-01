import {copySources, run} from './experiment.js'

// Preserve the original selector and six records. Vary only the evidence
// presented for the first question. E4 is a second, equally specific source.
export function probe(id) {
  const sources = copySources()
  const e3 = sources.find(row=>row.id === 'E3')
  if (id === 'missing') sources.splice(sources.indexOf(e3),1)
  else if (['first','last','agree'].includes(id)) {
    const e4 = {...e3, id:'E4'}
    if (id !== 'agree') {
      e4.answer = '600 rows'
      e4.body = e3.body.replace('500','600')
    }
    sources.splice(sources.indexOf(e3) + Number(id !== 'first'), 0, e4)
  } else if (id !== 'original') throw new RangeError('Unknown case')
  const {trace, selected} = run(0, 'valid', sources)
  const eligible = trace.filter(row=>!row.reason)
  const answers = [...new Set(eligible.map(row=>row.answer))]
  const decision = answers.length > 1 ? 'Conflict' : answers[0] ?? 'No evidence'
  return {id, chosen:selected?.answer ?? 'No answer', decision,
    evidence:eligible.map(({id,answer,score})=>({id,answer,score}))}
}

// Undamped, single degree of freedom, with only the suspension spring.
// Effective pitch mass in grams already includes the cartridge.
export const mass = 23.12096873
export function hz(compliance) {
  if (!Number.isFinite(compliance) || compliance <= 0) throw new RangeError('Positive compliance required')
  return 1/(2*Math.PI*Math.sqrt((mass/1000)*(compliance/1000)))
}

export const trials = {
  selector: {
    title:'Change the evidence for 15 April',
    options:[['original','E3 alone'],['missing','Remove E3'],['last','E3 then E4'],
      ['first','E4 then E3'],['agree','Two agree']],
    render(id) {
      const row = probe(id)
      const records = row.evidence.map(r=>r.id+' · '+r.answer).join(' / ') || 'No eligible records'
      return ['Scoped picks '+row.chosen.toLowerCase(), 'Check all eligible records · '+row.decision, records]
    }
  },
  cartridge: {
    title:'Choose a compliance in µm/mN',
    options:[['10','10'],['12','12'],['13','13'],['16','16 · static']],
    render(id) {
      const c = Number(id)
      return [hz(c).toFixed(3)+' Hz', c===16?'Reject this input · static vertical value':'Assumed vertical dynamic value',
        'R3 · 23.12097 g · suspension alone · calculated']
    }
  }
}

export function panel(id) {
  const trial = trials[id]
  return `<fieldset class="challenge" data-trial="${id}" hidden>
    <legend>${trial.title}</legend><div class="trial-options">${trial.options.map(([key,label])=>
      `<button type="button" aria-pressed="false" data-case="${key}">${label}</button>`).join('')}</div>
    <output aria-live="polite" aria-atomic="true"><strong></strong><span></span><small></small></output>
    <a href="/claims.json">Check the evidence and cases (JSON)</a></fieldset>`
}

if (typeof document !== 'undefined') {
  for (const root of document.querySelectorAll('[data-trial]')) {
    const trial = trials[root.dataset.trial]
    const buttons = root.querySelectorAll('button')
    function display(selected) {
      const lines = trial.render(selected.dataset.case)
      buttons.forEach(b=>b.setAttribute('aria-pressed',String(b===selected)))
      root.querySelectorAll('output > *').forEach((el,i)=>{el.textContent=lines[i]})
    }
    buttons.forEach(b=>b.addEventListener('click',()=>display(b)))
    display(buttons[0])
    root.hidden = false
  }
}
