import assert from 'node:assert/strict'

// Classify the work itself separately from an editorial connection to another idea.
export function topicGuide(articles, {terms, notes}, {origin, esc, text, arrow}) {
  const bySlug = new Map(articles.map(a => [a.slug,a]))
  const letters = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
  const unique = a => new Set(a).size === a.length
  const known = id => typeof id === 'string' && Object.hasOwn(terms,id)
  const ids = Object.keys(terms)
  assert.deepEqual(Object.keys(notes).sort(),[...bySlug.keys()].sort(),'Provide one topic record per article')
  assert(unique(ids.map(id=>terms[id].label.toLowerCase())), 'Duplicate topic label')
  for(const id of ids){
    const t = terms[id]
    assert(letters.test(id),'Invalid topic ID')
    assert.deepEqual(Object.keys(t).sort(),['checked','description','label','name','publisher','source'])
    for(const field of ['label','name','description','publisher'])text(t[field],field==='description'?450:95)
    assert(!/[\[\]]/.test(t.label+t.name+t.publisher))
    const link = new URL(t.source)
    assert(link.protocol==='https:' && !link.username && !link.password && !/[()<>\s"]/.test(t.source))
    assert(/^\d{4}-\d\d-\d\d$/.test(t.checked) && new Date(t.checked).toISOString().slice(0,10)===t.checked)
  }
  for(const a of articles){
    const row = notes[a.slug]
    assert.deepEqual(Object.keys(row).sort(),['connection','related','tags'])
    const {tags,connection,related} = row
    assert(Array.isArray(tags) && tags.length && unique(tags) && tags.every(known), 'Check topics for '+a.slug)
    assert.deepEqual(Object.keys(connection).sort(),['text','topic'])
    assert(known(connection.topic) && !tags.includes(connection.topic),'Use a distinct AI connection for '+a.slug)
    text(connection.text,460)
    assert(Array.isArray(related) && related.length && unique(related) &&
      related.every(s=>bySlug.has(s) && s!==a.slug), 'Check related reading for '+a.slug)
    a.tags = tags
    a.aiConnection = connection
    a.related = related.map(s=>bySlug.get(s).url)
  }
  const route = id=>'/topics/#'+id
  const items = ids.map(id=>{
    const about = articles.filter(a=>a.tags.includes(id)).map(a=>a.url)
    const connections = articles.filter(a=>a.aiConnection.topic===id).map(a=>a.url)
    assert(about.length+connections.length,'Unlinked topic '+id)
    return {id,...terms[id],url:origin+route(id),articles:about,connections}
  }).sort((a,b)=>a.label.localeCompare(b.label,'en'))
  const tagLink = id=>`<a href="${route(id)}">${esc(terms[id].label)}</a>`
  function tagList(a,card=false){
    const href=(card?a.link:'')+'#ai-connection'
    const label=terms[a.aiConnection.topic].label
    return `<div class="topic-links">${a.tags.map(tagLink).join('')}<a class="to-connection" href="${href}">AI connection · ${esc(label)} ↗</a></div>`
  }
  const allIds = a=>[...a.tags,a.aiConnection.topic]
  const labels = a=>[...new Set([a.category,...a.tags.map(id=>terms[id].label)])]
  const search = a=>allIds(a).map(id=>terms[id].label+' '+terms[id].name).join(' ')
  const definition = id=>({'@type':'DefinedTerm',name:terms[id].name,url:origin+route(id),description:terms[id].description})
  const outside = t=>`<a class="explainer" href="${esc(t.source)}">${esc(t.name)} on ${esc(t.publisher)} ${arrow('up')}</a>`
  const related = a => notes[a.slug].related.map(slug=>bySlug.get(slug))
  function followUp(a){
    const {topic,text} = a.aiConnection
    const t = terms[topic]
    return `<aside class="read-next" id="ai-connection" tabindex="-1" aria-label="Related reading">
      <div class="tag">AI connection</div>
      <h2>${tagLink(topic)}</h2>
      <p>${esc(text)}</p>${outside(t)}
      <h3>Read next</h3><div class="series">${related(a).map(next=>
        `<a href="${next.link}"><span>${esc(next.title)}<small class="author-line">${esc(next.category)} · By ${esc(next.by.join(' + '))}</small></span>${arrow('up')}</a>`).join('')}</div>
      <div class="source"><a href="/topics/">All topics</a>${a.category==='Human + AI'?'<a href="/human-ai/">All Human + AI stories</a>':''}</div>
    </aside>`
  }
  function markdown(a){
    const term = id=>'['+terms[id].label+']('+origin+route(id)+')'
    const {topic,text} = a.aiConnection
    const t = terms[topic]
    return ['Topics · '+a.tags.map(term).join(' · '),
      'AI connection · '+term(topic)+' — '+text+' ['+t.name+' on '+t.publisher+']('+t.source+')',
      'Read next · '+related(a).map(next=>'['+next.title+']('+next.url+')').join(' · ')].join('\n\n')
  }
  function glossary(){
    const links=(title,urls)=>urls.length?`<div class="term-uses"><h3>${title}</h3>
      ${urls.map(url=>{const a=articles.find(note=>note.url===url)
        return `<a href="${a.link}">${esc(a.title)} <small>By ${esc(a.by.join(' + '))}</small></a>`
      }).join('')}</div>`:''
    return `<nav id="topic-index" aria-label="Jump to a topic" class="topic-links">${items.map(t=>tagLink(t.id)).join('')}</nav>
      ${items.map(t=>`<section class="term" id="${t.id}" aria-labelledby="term-${t.id}" tabindex="-1">
        <div><h2 id="term-${t.id}">${esc(t.label)}</h2>${t.name!==t.label?`<strong>${esc(t.name)}</strong>`:''}
        <p>${esc(t.description)}</p>${outside(t)}</div>
        <div>${links(t.id==='elli-iq'?'Series · earliest first':'On this topic',t.id==='elli-iq'?[...t.articles].reverse():t.articles)}${links('AI connections',t.connections)}
        <a class="back-topics" href="#topic-index">Back to topics ↑</a></div>
      </section>`).join('')}`
  }
  return {items,labels,tagList,search,definition,followUp,markdown,glossary}
}
