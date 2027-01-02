for (const trace of document.querySelectorAll('[data-trace]')) {
  const rows=[...trace.querySelectorAll('tbody tr')]
  const controls=trace.querySelector('.trace-controls')
  let current=0
  function select(index){
    current=index
    rows.forEach((row,i)=>row.toggleAttribute('data-selected',index===i))
    trace.querySelector('output').textContent=rows[index].dataset.outcome
    controls.querySelector('[data-step="-1"]').disabled=index===0
    controls.querySelector('[data-step="1"]').disabled=index===rows.length-1
  }
  for(const button of controls.querySelectorAll('button')){
    const delta=Number(button.dataset.step)
    button.addEventListener('click',()=>select(delta?current+delta:0))
  }
  rows.forEach((row,i)=>{
    const cell=row.querySelector('th')
    const button=document.createElement('button')
    button.type='button'
    button.textContent=cell.textContent
    button.addEventListener('click',()=>select(i))
    cell.replaceChildren(button)
  })
  select(0)
  controls.hidden=false
}
