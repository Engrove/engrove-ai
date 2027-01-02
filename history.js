(() => {
const get=id=>document.getElementById(id)
const book=get('book')
if(book){
  const scenes=[...book.querySelectorAll('[data-scene]')]
  const stops=[...book.querySelectorAll('[data-jump]')]
  const play=get('story-play'),permalink=get('chapter-link')
  let index=0, timer
  function select(n){
    index=(n+scenes.length)%scenes.length
    scenes.forEach((s,i)=>{
      s.hidden=i!==index
      if(i===index)stops[i].setAttribute('aria-current','step')
      else stops[i].removeAttribute('aria-current')
      stops[i].classList.toggle('visited',i<index)
    })
    const current=stops[index], rail=current.parentElement
    if(rail.scrollWidth>rail.clientWidth){
      const offset=current.getBoundingClientRect().left-rail.getBoundingClientRect().left
      if(offset<0 || offset+current.offsetWidth>rail.clientWidth)
        rail.scrollLeft+=offset-(rail.clientWidth-current.offsetWidth)/2
    }
    permalink.href='/journey/#'+scenes[index].id
    get('chapter-status').textContent=stops[index].getAttribute('aria-label')+' — '+scenes[index].querySelector('h2').textContent
  }
  function pause(){
    clearInterval(timer)
    timer=null
    play.textContent='Play'
    play.setAttribute('aria-pressed','false')
  }
  function go(n){pause();select(n)}
  function openChapter(){
    const n=scenes.findIndex(s=>'#'+s.id===location.hash)
    go(Math.max(n,0))
    if(n>=0)book.scrollIntoView({block:'start'})
  }
  get('story-next').onclick=()=>go(index+1)
  get('story-prev').onclick=()=>go(index-1)
  stops.forEach((b,i)=>b.onclick=()=>go(i))
  play.onclick=()=>{
    if(timer){pause();return}
    if(index===scenes.length-1)select(0)
    play.textContent='Pause'
    play.setAttribute('aria-pressed','true')
    timer=setInterval(()=>{
      select(index+1)
      if(index===scenes.length-1)pause()
    },16000)
  }
  book.addEventListener('keydown',e=>{
    if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return
    if(e.key==='Escape')pause()
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
    e.preventDefault()
    go(({ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:scenes.length-1})[e.key])
    stops[index].focus({preventScroll:true})
  })
  let touch
  book.addEventListener('touchstart',e=>{touch=e.touches.length===1?e.touches[0]:null},{passive:true})
  book.addEventListener('touchend',e=>{
    if(!touch||e.touches.length||window.getSelection()?.toString())return
    const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY
    if(Math.abs(x)>60&&Math.abs(x)>2*Math.abs(y))go(index+(x<0?1:-1))
    touch=null
  },{passive:true})
  book.addEventListener('focusin',e=>{if(e.target!==play)pause()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  window.addEventListener('hashchange',openChapter)
  get('turns').hidden=false
  permalink.hidden=false
  openChapter()
}
const query=get('update-query')
if(query){
  const kind=get('update-kind'),person=get('update-person')
  const rows=[...document.querySelectorAll('[data-update]')].map(row=>({
    row, people:[...row.querySelectorAll('[data-contributor]')].map(el=>el.textContent),
    words:[row.id,row.textContent,row.dataset.sha,row.querySelector('time').dateTime].join(' ').toLowerCase()
  }))
  const filter=()=>{
    const terms=query.value.trim().toLowerCase().split(/\s+/)
    let count=0
    for(const {row,people,words} of rows){
      row.hidden=!!((person.value&&!people.includes(person.value))||(kind.value&&row.dataset.kind!==kind.value)||!terms.every(t=>words.includes(t)))
      if(!row.hidden)count++
    }
    get('update-count').textContent=count?count+' of '+rows.length+' entries':'No matches. Try Reset.'
  }
  const reset=()=>{kind.value=person.value=query.value='';filter()}
  get('update-reset').onclick=()=>{reset();query.focus()}
  query.oninput=person.onchange=kind.onchange=filter
  document.querySelector('.log-controls').hidden=false
  function reveal(){
    const target=get(location.hash.slice(1))
    if(target?.hasAttribute('data-update')&&target.hidden){
      reset()
      target.scrollIntoView()
    }
  }
  window.addEventListener('hashchange',reveal)
  window.addEventListener('pageshow',()=>{filter();reveal()})
  filter()
}

})()
