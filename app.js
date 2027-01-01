// All links are usable before scripts run. Enhance to a disclosure on narrow screens.
{
  const nav = document.querySelector('.site-nav')
  const control = nav.querySelector('.menu-button')
  const main = nav.querySelector('.main-links')
  const extra = nav.querySelector('.extra-links')
  const compact = matchMedia('(max-width: 1120px)')
  const panel = document.createElement('div')
  panel.className = 'menu-panel'
  const current = nav.querySelector('[aria-current]')
  function show(open) {
    control.setAttribute('aria-expanded', String(open))
    main.hidden = compact.matches && !open
    extra.hidden = !open
    panel.hidden = !open
    nav.classList.toggle('expanded', open)
  }
  function configure() {
    const focused = document.activeElement
    const small = compact.matches
    control.querySelector('span').textContent = small ? 'Menu' : 'More'
    control.setAttribute('aria-controls', small ? 'main-links extra-links' : 'extra-links')
    control.classList.toggle('selected', !!current && (small || extra.contains(current)))
    if (small) {
      nav.append(panel)
      panel.append(main,extra)
    } else {
      nav.prepend(main)
      nav.append(extra)
      panel.remove()
    }
    show(false)
    if (nav.contains(focused) && (focused===control || focused.closest('[hidden]'))) control.focus()
  }
  control.hidden = false
  nav.classList.add('ready')
  configure()
  compact.addEventListener('change',configure)
  control.addEventListener('click',()=>show(extra.hidden))
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !extra.hidden){
      show(false)
      control.focus()
    }
  })
  for(const event of ['click','focusin']) document.addEventListener(event,e=>{
    if(!extra.hidden && !nav.contains(e.target)) show(false)
  })
  nav.addEventListener('click',e=>{ if(e.target.closest('a')) show(false) })
  window.addEventListener('pageshow',()=>show(false))
}

const figure=document.querySelector('[data-figure]')
if(figure){
  let index=0
  figure.querySelector('.fig-controls').hidden=false
  const swap=step=>{
    index=(index+step+3)%3
    figure.querySelector('img').src='/figure-'+index+'.svg'
    figure.querySelector('output').textContent='0'+(index+1)+' / 03'
  }
  for(const button of figure.querySelectorAll('button')){
    button.disabled=false
    button.addEventListener('click',()=>swap(Number(button.dataset.step)))
  }
}
const query=document.querySelector('#find')
if(query){
  const filter=document.querySelector('#topic')
  const subject=document.querySelector('#tag-filter')
  const acronyms=new Set([...subject.options].map(o=>o.text).filter(s=>/^[A-Z]{2,}$/.test(s)).map(s=>s.toLowerCase()))
  acronyms.add('ai')
  const cards=[...document.querySelectorAll('[data-topic]')]
  const words=cards.map(card=>card.dataset.terms.toLowerCase()+' '+[...card.querySelectorAll('h2, h3, p, .stamp, [data-author]')].map(node=>node.textContent).join(' ').toLowerCase())
  const reset=document.getElementById('reset-notes')
  const order=document.getElementById('sort-notes')
  // Reverse issues, preserving title order inside a simultaneous release.
  const batches=[]
  for(const card of cards){
    const time=card.querySelector('.stamp time').dateTime
    if(batches.at(-1)?.time!==time) batches.push({time,items:[]})
    batches.at(-1).items.push(card)
  }
  const oldest=batches.reverse().flatMap(batch=>batch.items)
  function arrange(){
    const list=cards[0].parentNode
    list.append(...(order.value==='old' ? oldest : cards))
  }
  order.onchange=arrange
  function refresh(){
    let matches=0
    const terms=query.value.trim().toLowerCase().split(/\s+/)
    cards.forEach((card,i)=>{
      // Match acronyms as words so a search for RAG will not match “average”.
      const show=(!filter.value||card.dataset.topic===filter.value)
        &&(!subject.value||card.dataset.tags.split(' ').includes(subject.value))
        &&terms.every(word=>acronyms.has(word)?words[i].split(/[^a-z0-9]+/).includes(word):words[i].includes(word))
      card.hidden=!show
      if(show)matches++
    })
    document.getElementById('note-count').textContent=matches?matches+' of '+cards.length+' notes':'No matching notes. Try Reset.'
  }
  reset.onclick=()=>{query.value=filter.value=subject.value='';order.value='new';arrange();refresh(); query.focus()}
  document.querySelector('.index-tools').hidden=false
  window.addEventListener('pageshow',()=>{arrange();refresh()})
  filter.addEventListener('change',refresh)
  subject.addEventListener('change',refresh)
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
  window.addEventListener('pageshow',match)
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

// A small, isolated example. Never change real navigation for a demonstration.
const sample = document.querySelector('.menu-test')
if(sample){
  const button = sample.querySelector('[data-toggle-sample]')
  const research = sample.querySelector('[data-sample]')
  const expected = ['/notes/','/research/','/lab/']
  function checkMenu(){
    const shown = [...sample.querySelectorAll('.sample-links a:not([hidden])')].map(link=>link.getAttribute('href'))
    const valid = shown.filter(label=>expected.includes(label)).length
    const reachable = expected.filter(label=>shown.includes(label)).length
    const complete = reachable === expected.length && shown.length === expected.length
    sample.querySelector('[data-valid]').textContent = (valid===shown.length?'Yes':'No')+' · '+valid+' of '+shown.length
    sample.querySelector('[data-complete]').textContent = (complete?'Yes':'No')+' · '+reachable+' of '+expected.length
    sample.querySelector('[data-explanation]').textContent = complete
      ? 'All three sections are present. Both checks pass.'
      : 'Both links work, but Research is missing.'
    button.textContent = research.hidden ? 'Restore Research' : 'Hide Research'
  }
  button.addEventListener('click',()=>{research.hidden=!research.hidden;checkMenu()})
  checkMenu()
  document.querySelector('[data-invitation]').hidden=false
  button.hidden=false
}

for(const block of document.querySelectorAll('.follow-block')){
  const button=block.querySelector('.copy-feed button')
  const code=block.querySelector('code')
  const feedback=block.querySelector('[role=status]')
  button.hidden=false
  button.onclick=async()=>{
    feedback.textContent=''
    try{
      await navigator.clipboard.writeText(code.textContent)
      feedback.textContent='RSS address copied'
    }catch{
      const range=document.createRange()
      range.selectNodeContents(code)
      const selection=window.getSelection()
      selection.removeAllRanges()
      selection.addRange(range)
      feedback.textContent='Copy the selected address manually.'
    }
  }
}
