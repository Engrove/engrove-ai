const figure=document.querySelector('[data-figure]')
if(figure){
  let index=0
  const swap=step=>{
    index=(index+step+3)%3
    figure.querySelector('img').src='/figure-'+index+'.svg'
    figure.querySelector('output').textContent='0'+(index+1)+' / 03'
  }
  for(const button of figure.querySelectorAll('button')){
    button.addEventListener('click',()=>swap(Number(button.dataset.step)))
  }
}
const query=document.querySelector('#find')
if(query){
  const filter=document.querySelector('#topic')
  function refresh(){
    let matches=0
    for(const card of document.querySelectorAll('[data-topic]')){
      const show=(!filter.value||card.dataset.topic===filter.value)&&query.value.trim().toLowerCase().split(/\s+/).every(word=>card.textContent.toLowerCase().includes(word))
      card.hidden=!show
      if(show)matches++
    }
    const empty=document.getElementById('empty')
    empty.hidden=matches!==0
  }
  filter.addEventListener('change',refresh)
  query.addEventListener('input',refresh)
  refresh()
}

document.querySelector('.skip')?.addEventListener('click',e=>{
  e.preventDefault()
  const main=document.querySelector('main')
  main.tabIndex=-1
  main.focus()
  main.scrollIntoView()
})
const reader=document.querySelector('#markdown')
if(reader){
  const summary=reader.querySelector('summary')
  const go=document.querySelector('.md-toggle')
  const select=reader.querySelector('.md-select')
  const body=reader.querySelector('pre')
  go.addEventListener('click',event=>{
    event.preventDefault()
    reader.open=true
    summary.focus({preventScroll:true})
    reader.scrollIntoView({block:'start'})
  })
  select.hidden=false
  select.addEventListener('click',()=>{
    const range=document.createRange()
    range.selectNodeContents(body)
    const selection=window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    body.focus({preventScroll:true})
  })
}
