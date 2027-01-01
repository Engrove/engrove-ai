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

const sharing=document.querySelector('[data-sharing]')
if(sharing){
  const copy=sharing.querySelector('[data-copy-link]')
  const share=sharing.querySelector('[data-share-link]')
  const manual=sharing.querySelector('[data-manual-link]')
  const status=sharing.querySelector('[data-link-status]')
  const url=document.querySelector('link[rel="canonical"]').href
  const title=document.querySelector('main h1').textContent
  let busy=false
  share.hidden=typeof navigator.share!=='function'
  const start=()=>{
    if(busy)return false
    busy=share.disabled=copy.disabled=true
    status.textContent=''
    manual.hidden=true
    return true
  }
  const done=()=>{busy=share.disabled=copy.disabled=false}
  share.addEventListener('click',async()=>{
    if(!start())return
    try{await navigator.share({title,url})}
    catch(e){if(e.name!=='AbortError')status.textContent='Sharing unavailable. Try Copy link.'}
    finally{done()}
  })
  copy.addEventListener('click',async()=>{
    if(!start())return
    try{
      await navigator.clipboard.writeText(url)
      status.textContent='Link copied'
    }catch{
      status.textContent='Copy the selected link manually.'
      manual.value=url
      manual.hidden=false
      manual.focus()
      manual.select()
    }finally{done()}
  })
  copy.hidden=false
}


const sourceSearch=document.querySelector('#source-search')
if(sourceSearch){
  const type=document.querySelector('#source-kind')
  const rows=Array.from(document.querySelectorAll('[data-source]'))
  const status=document.querySelector('#source-count')
  const match=()=>{
    const terms=sourceSearch.value.trim().toLowerCase().split(/\s+/)
    let count=0
    for(const row of rows){
      const haystack=(row.textContent+' '+row.querySelector('a').href).toLowerCase()
      row.hidden=Boolean(type.value && type.value!==row.dataset.source)||!terms.every(t=>haystack.includes(t))
      if(!row.hidden)count++
    }
    status.textContent=count?count+' of '+rows.length+' sources':'No matches. Try a different source or topic.'
  }
  sourceSearch.addEventListener('input',match)
  type.addEventListener('change',match)
  document.querySelector('#reset-sources').addEventListener('click',()=>{
    sourceSearch.value=''
    type.value=''
    match()
    sourceSearch.focus()
  })
  document.querySelector('.source-filters').hidden=false
  match()
}
