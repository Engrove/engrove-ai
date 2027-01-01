// A frozen, fictional recording log. The same reader can see every card.
const log = [
  {id: 17, day: 2, replacedBy: 31, note: 'Two taps on the stand before the count-in.'},
  {id: 21, day: 5, mentions: 17, note: 'Trim the start of take 17.'},
  {id: 24, day: 5, mentions: 17, note: 'Keep a copy of take 17 for comparison.'},
  {id: 31, day: 7, mentions: 17, note: 'Clean opening. Replaces take 17.'},
  {id: 170, day: 8, note: 'Piano tuning.'}
].map(row => Object.freeze(row))

const matches = log.filter(row => row.id === 17 || row.mentions === 17)
const newest = (a,b) => b.day-a.day || b.id-a.id
const original = (a,b) => Number(b.id===17)-Number(a.id===17) || newest(a,b)

export function results(order, repaired) {
  // The deliberate fault. Only one path changes which rows qualify.
  const selected = order === 'date' && !repaired
    ? matches.filter(row => !row.replacedBy)
    : matches
  const rows = selected.slice().sort(order === 'date' ? newest : original)
  const pages = []
  for (let i=0; i<rows.length; i+=2) pages.push(rows.slice(i,i+2))
  return {pages, total:rows.length}
}

// Public data only. The same markup renders in the static build and on a click.
export function cards(rows) {
  return rows.map(({id,day,replacedBy,note}) =>
    `<li data-take="${id}"><strong>Take ${id}</strong> <span>${day} June${replacedBy?' · Replaced by '+replacedBy:''}</span><p>${note}</p></li>`
  ).join('')
}

function mount(panel) {
  const order = panel.querySelector('select')
  const repair = panel.querySelector('input')
  const buttons = panel.querySelectorAll('button')
  const status = panel.querySelector('[data-result]')
  function show(page) {
    const {pages,total} = results(order.value,repair.checked)
    panel.querySelector('ul').innerHTML = cards(pages[page])
    buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(i===page)))
    const end = page===pages.length-1
    status.textContent = 'Page '+(page+1)+' of '+pages.length+' · '+
      (end?'All '+total+' hits returned across both pages':total+' hits')
  }
  buttons.forEach((button,i) => button.addEventListener('click',() => show(i)))
  order.addEventListener('change',() => show(0))
  // Keep the same page while comparing the two implementations.
  repair.addEventListener('change',() => show([...buttons].findIndex(b=>b.getAttribute('aria-pressed')==='true')))
  show(0)
  panel.querySelectorAll('[data-take-controls]').forEach(part => { part.hidden = false })
}

if (typeof document !== 'undefined') document.querySelectorAll('[data-take-log]').forEach(mount)
