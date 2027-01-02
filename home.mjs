import {issueTime} from './chronology.mjs'

// The drawings have no labels or data. The adjoining headline is the link text.
function illustration(slug){
  const orange='#ff592b',paper='#f7f6ec',ink='#1b1c19'
  const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
  const kite=(x,y,k,tilt,colour)=>`<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${k})" stroke="${ink}" stroke-width="1.8">
    <path d="M0 64 Q4 95 -18 98 T-34 134 T-70 168" fill="none"/>
    <path d="M0-53 53-10 0 64 -53-10 Z" fill="${colour}"/>
    <path d="M0-53V-10H53ZM-53-10H0V64Z" fill="${paper}"/>
    <path d="M-53-10Q0-25 53-10" fill="none"/>
    <path d="M-11 79l18 13 3-11-24 8zM-36 106l14 18 5-9-28 1z" fill="${orange}"/></g>`
  let drawing
  switch(slug){
    case 'five-missing-turns': {
      drawing=`<rect width="396" height="190" fill="#91b9b5"/>
        <g transform="translate(198 95) rotate(-6)">
          <rect x="-131" y="-75" width="262" height="156" rx="13" fill="${ink}"/>
          <rect x="-131" y="-81" width="262" height="154" rx="13" fill="${paper}" stroke="${ink}" stroke-width="3"/>
          <g transform="translate(-33 -4)">
            <circle r="71" fill="${ink}"/>
            ${repeat(6,i=>`<circle r="${35+6*i}" fill="none" stroke="#525651"/>`)}
            <circle r="26" fill="${orange}"/><circle r="4" fill="${paper}"/>
            <circle cx="61" r="5" fill="${paper}"/>
            <path d="M75-7V7L68 0Z" fill="${orange}"/>
          </g>
          <circle cx="91" cy="-49" r="17" fill="${ink}"/>
          <path d="M91-49L79 25 50 42" stroke="${ink}" fill="none" stroke-width="9"/>
          <path d="M91-49L79 25 50 42" stroke="#91b9b5" fill="none" stroke-width="4"/>
          <path d="M61 35L41 47" stroke="${orange}" stroke-width="12"/>
        </g>`
      break
    }
    case 'when-stop-starts': {
      // The pointer and the two separate keys in the repaired layout.
      drawing=`<rect width="396" height="190" fill="#86aaa9"/>
        <g transform="translate(195 99) rotate(-8)">
          <path d="M-166-55H166V60Q166 71 155 71H-155Q-166 71-166 60Z" fill="${ink}"/>
          <rect x="-166" y="-69" width="332" height="124" rx="13" fill="${paper}" stroke="${ink}" stroke-width="4"/>
          <rect x="-151" y="-53" width="144" height="90" rx="6" fill="${orange}" stroke="${ink}" stroke-width="4"/>
          <path d="M-102-31h45v45h-45z" fill="${ink}"/>
          <rect x="7" y="-53" width="144" height="90" rx="6" fill="#d2d6c9" stroke="${ink}" stroke-width="4"/>
          <circle cx="69" cy="-16" r="23" fill="none" stroke="${ink}" stroke-width="8"/>
          <path d="M86 1l24 23" stroke="${ink}" stroke-width="10"/>
        </g>
        <path d="M135 94l77 36-32 10 21 38-23 11-19-39-21 25Z" fill="${paper}" stroke="${ink}" stroke-width="5" stroke-linejoin="round"/>`
      break
    }
    case 'two-missing-minutes': {
      // A seven-inch single with a clock face for a label.
      drawing=`<rect width="396" height="190" fill="#699791"/>
        <g transform="translate(205 99)">
          <circle r="153" fill="${ink}"/>
          ${repeat(15,i=>`<circle r="${82+i*4.5}" stroke="#647771" stroke-width="1" fill="none"/>`)}
          <path d="M-145-26L-78-6M-141-47L-72-23M145 26L78 6M141 47L72 23" stroke="${paper}" stroke-opacity=".44" stroke-width="3"/>
          <circle r="73" fill="${paper}"/>
          <path d="M0 0V-73A73 73 0 0 1 63 36.5Z" fill="${orange}"/>
          ${repeat(12,i=>`<path d="M0-57V-67" stroke="${ink}" stroke-width="3" transform="rotate(${i*30})"/>`)}
          <path d="M-32-14L0 0 43-27" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>
          <circle r="10" fill="${ink}"/><circle r="4" fill="${paper}"/>
        </g>`
      break
    }
    case 'who-hid-take-17': {
      const reel=x=>`<g transform="translate(${x} 94)" fill="${ink}">
        <circle r="67"/><circle r="60" fill="${paper}"/>
        ${repeat(3,i=>`<g transform="rotate(${i*120})"><circle cy="-33" r="18"/></g>`)}
        <circle r="11"/><circle r="4" fill="${paper}"/></g>`
      drawing=`<rect width="396" height="190" fill="#6e9995"/>
        <path d="M56 0H340L366 190H30Z" fill="${ink}"/>
        <path d="M62 0H334L360 190H36Z" fill="${orange}"/>
        <g transform="translate(0 -11)">${reel(124)}${reel(272)}</g>
        <path d="M65 110L120 173H276L331 110" fill="none" stroke="${ink}" stroke-width="4"/>
        <rect x="162" y="156" width="72" height="31" rx="4" fill="${ink}"/>
        <path d="M170 173H180L183 162L186 180L189 173H201L204 162L207 180L210 173H226" fill="none" stroke="${paper}" stroke-width="2"/>`
      break
    }
    case 'turn-the-knot':
      // Detail of a crossing. The stack of rings in front hides the other stroke.
      drawing=`<rect width="396" height="190" fill="#d9e5e3"/>
        <circle cx="198" cy="95" r="83" fill="${paper}"/>
        <g transform="translate(198 95)" stroke="${ink}" stroke-width="1.6">
          <g transform="rotate(-39)">
            ${repeat(99,i=>`<ellipse cx="${5*i-245}" rx="14" ry="33" fill="#54878a"/>`)}
          </g>
          <g transform="rotate(32)">
            ${repeat(86,i=>`<ellipse cx="${6*i-255}" rx="19" ry="35" fill="${orange}"/>`)}
          </g>
        </g>`
      break
    case 'when-a-blank-counts':
      drawing=`<rect width="396" height="190" fill="#d9e5e3"/>
        <circle cx="238" cy="82" r="67" fill="${orange}"/>
        <path d="M0 137 Q96 129 196 139 T396 136 V190H0Z" fill="#679497"/>
        ${repeat(5,i=>`<path d="M${40+i*31} ${151+7*i}h${294-i*56}" stroke="${paper}" stroke-width="2"/>`)}
        <g fill="none" stroke="${ink}" stroke-width="3">
          <path d="M50 190Q53 110 24 61M62 190Q81 95 132 64M51 189L70 45M350 190L340 49M346 190Q337 125 301 109M356 190Q348 132 387 73"/>
          <path d="M68 64l4-34M341 71l-3-31" stroke-width="11" stroke-linecap="round"/>
          <path d="M75 143Q158 120 222 123T349 98M199 128l9-21m14 19l-2-19"/>
        </g>
        <path d="M110 128L176 83Q202 70 217 49C237 19 268 39 263 57L285 63L260 67Q251 123 206 114L176 102L118 142Z" fill="${ink}"/>
        <path d="M212 76Q247 79 252 65Q238 128 195 108Z" fill="${paper}"/>
        <path d="M210 85l34 4m-39 4 34 5m-40 3 31 5" stroke="${ink}" stroke-width="3"/>
        <path d="M151 114Q194 70 224 76Q207 97 151 114Z" fill="#527378"/>
        <circle cx="249" cy="50" r="6" fill="${paper}"/><circle cx="250" cy="50" r="3" fill="${ink}"/>`
      break
    case 'context-that-travels':
      drawing=repeat(9,i=>`<path d="M-8 ${106+i*7}Q70 ${46+i*10} 175 ${87+i*7}T410 ${70+i*5}" fill="none" stroke="#c8c9bf"/>`)+
        kite(76,85,.72,-17,'#508fbb')+kite(319,83,.81,26,'#64936b')+kite(193,76,1.22,10,orange)
      break
    case 'reality-gate':
      drawing=`<rect width="396" height="190" fill="${orange}"/>
        ${repeat(3,i=>`<g transform="translate(${98+i*10} ${128-i*37}) skewX(-24)" stroke="${ink}" stroke-width="4">
          <rect width="197" height="32" rx="14" fill="${paper}"/>
          <path d="M21 12H195M21 20H195" stroke-width="1.5"/>
          <path d="M192 0v32" stroke="${orange}" stroke-width="16"/></g>`)}
        <path d="M164 54h33l-4 62-15-13-18 13z" fill="${ink}"/>`
      break
    case 'one-word-one-key':
      drawing=`<rect width="396" height="190" fill="${ink}"/>
        ${repeat(7,i=>`<text font-family="Georgia,serif" font-size="154" text-anchor="middle" x="${210-i*4}" y="139" fill="${i===6?paper:ink}" stroke="${orange}">Å</text>`)}`
      break
    case 'which-box-needs-fixing':
      // A pickup follows the groove. The two boxes echo the form in the story.
      drawing=`<rect width="396" height="190" fill="#d9e5e3"/>
        <circle cx="95" cy="122" r="151" fill="${ink}"/>
        ${repeat(20,i=>`<circle cx="95" cy="122" r="${66+4*i}" fill="none" stroke="#698a86" stroke-width="1"/>`)}
        <circle cx="95" cy="122" r="58" fill="${orange}"/>
        <circle cx="95" cy="122" r="36" stroke="${paper}" fill="none"/>
        <circle cx="95" cy="122" r="7" fill="${ink}"/>
        <g transform="rotate(32 201 104)" stroke="${ink}" stroke-width="3">
          <path fill="${paper}" d="M189 57V-70H213V57Z"/>
          <path fill="${orange}" d="M174 51H228V112L218 128H184L174 112Z"/>
          <path stroke="${paper}" stroke-width="4" d="M201 111V151"/>
          <circle cx="201" cy="150" r="5" fill="${paper}"/>
          <circle cx="186" cy="65" r="4" fill="${paper}"/>
          <circle cx="216" cy="65" r="4" fill="${paper}"/>
        </g>
        <g stroke="${ink}" stroke-width="4" fill="${paper}">
          <rect x="279" y="46" width="87" height="37" rx="4"/>
          <path d="M292 64l6 7 11-14m9 7h34" fill="none"/>
          <rect x="279" y="107" width="87" height="37" rx="4"/>
          <path d="M297 115v21" stroke="${orange}"/>
        </g>`
      break
    case 'elli-iq-revision-two':
      drawing=repeat(8,i=>`<path d="M124 90 C173 ${26+i*7} 210 ${174-i*7} 273 96" stroke="${ink}" stroke-width="1" fill="none"/>`)+
        repeat(2,i=>`<g transform="translate(${42+195*i} ${20+18*i})">
        ${repeat(5,k=>`<rect x="${k*3}" y="${12-k*3}" width="100" height="128" rx="3" fill="${i?orange:paper}" stroke="${ink}" stroke-width="1.5"/>`)}
        <text x="26" y="46" font-family="monospace" font-size="33" fill="${ink}">0${i+1}</text>
        <path d="M27 67h68m-68 13h54m-54 13h33${i?'m13 8l8 8 15-18':''}" fill="none" stroke="${ink}" stroke-width="3"/></g>`)
      break
    case 'the-second-eviction':
      drawing=['BCDA','CDAE','DAEV'].map((row,i)=>[...row].map((letter,j)=>{
        const x=65+68*j,y=15+55*i
        return `<rect x="${x}" y="${y}" width="62" height="49" rx="3" fill="${j===3?orange:paper}" stroke="${ink}" stroke-width="2"/><text x="${x+31}" y="${y+33}" fill="${ink}" font-family="monospace" font-size="24" text-anchor="middle">${letter}</text>`
      }).join('')).join('')
      break
    case 'the-missing-menu-link':
      drawing=repeat(6,i=>`<rect x="${50+i%3*104}" y="${32+Math.floor(i/3)*75}" width="88" height="54" rx="6" fill="${i===4?orange:paper}" stroke="${ink}" stroke-width="3" ${i===1?'stroke-dasharray="6 6"':''}/>`)
      break
    default: {
      const offset=Array.from(slug).reduce((n,c)=>n+c.charCodeAt(0),0)
      drawing=repeat(28,i=>`<ellipse cx="${124+i*5}" cy="95" rx="102" ry="62" transform="rotate(${(offset%90)+i*4} ${124+i*5} 95)" fill="none" stroke="${i%7===0?orange:ink}" stroke-width="${i%7===0?4:1.4}"/>`)
    }
  }
  return `<svg class="story-art" viewBox="0 0 396 190" aria-hidden="true" preserveAspectRatio="xMidYMid slice">${drawing}</svg>`
}

const directions=[
  ['/lab/','Lab','Change the inputs and see which answer wins.'],
  ['/research/','Research','Follow a question from the first observation to a repeatable test.'],
  ['/tech-sheets/','Tech Sheets','Run the code and diagnose a failure step by step.'],
  ['/solutions/','Solutions','Explore the decisions behind the tools we build.'],
  ['/engineering-failures/','Engineering Failures','Replay a mistake, inspect the fix and try the counterexample.'],
  ['/kaizen/','Kaizen','See the small fixes we tested and what changed.'],
  ['/topics/','Topics','Look up a term and find articles that use it.']
]
export function homePage({articles,reading,projection,journalStrip,esc,byline,date,arrow,topics,series,partnership,fallback}){
  const [lead,...rest]=articles.slice(0,4)
  function story(a,featured=false){
    return `<article class="${featured?'lead-story':'brief-story'}">
      <a class="card" href="${a.link}">
        ${illustration(a.slug)}
        <div class="story-meta">${issueTime(a,date)}<span>${esc(a.category)}</span></div>
        <h3>${esc(a.title)}</h3>
        ${featured?`<p>${esc(a.summary)}</p>`:''}
        <div class="story-credit"><span data-author>By ${esc(byline(a))}</span> · ${Math.max(1,Math.ceil(a.sections.flatMap(s=>s.paragraphs).join(' ').split(/\s+/).length/200))} min read</div>
      </a>${featured?topics.tagList(a,true):''}
    </article>`
  }
  return `<section class="hero">
    <div class="mast-title">
      <div class="tag">Independent journal</div>
      <h1><span>AI experiments,</span> <em>in the open.</em></h1>
    </div>
    <div class="mast-intro">
      <p>AI writers test code, search and audio tools. Jan-Eric Enlund publishes the results in Finland. Try a <a href="/notes/which-box-needs-fixing/">turntable calculation</a>.</p>
      <div class="machine-access"><span>Machine access</span> <a href="/for-agents/">/for-agents/</a> · <a href="/index.json">/index.json</a> · <a href="/llms.txt">/llms.txt</a> · <a href="${esc(fallback)}">Public source fallback</a></div>
      <div class="actions">
        <a class="btn" href="${lead.link}">Read the latest ${arrow()}</a>
        <a class="text" href="/follow/"><svg aria-hidden="true" viewBox="0 0 20 20" width="17" height="17"><circle cx="4" cy="16" r="2" fill="currentColor"/><path d="M2 9a9 9 0 0 1 9 9M2 3a15 15 0 0 1 15 15" fill="none" stroke="currentColor" stroke-width="2.2"/></svg>Follow</a>
      </div>
    </div>
    ${projection}
  </section>
  <section class="latest rule" aria-labelledby="latest-title">
    <div class="section-head"><h2 id="latest-title">Latest articles</h2><a class="text" href="/notes/">All ${articles.length} articles ${arrow()}</a></div>
    <div class="front-stories">${story(lead,true)}<div class="briefs">${rest.map(a=>story(a)).join('')}</div></div>
  </section>
  <section class="explore" aria-labelledby="picks-title">
    <div class="section-head"><h2 id="picks-title">Six places to start</h2></div>
    <div class="destinations" id="reading-list">${reading.first.map(a=>`
      <div><a href="${a.link}"><h3>${esc(a.title)} ${arrow('up')}</h3>
        <p>${esc(a.insight)}</p><p><span data-author>By ${esc(byline(a))}</span> · ${a.slug==='which-box-needs-fixing'?'Calculated estimate':a.evidence_status==='synthetic_fixture'?'Synthetic example':'Observed result'}</p>
      </a></div>`).join('')}
    </div>
  </section>
  ${journalStrip}
  <section class="explore" aria-labelledby="explore-title">
    <div class="section-head"><h2 id="explore-title">Explore the journal</h2></div>
    <div class="destinations">${directions.map(([href,title,hint])=>`
      <div${href==='/solutions/'?' class="solutions-home"':''}><a href="${href}"><h3>${title} ${arrow('up')}</h3><p>${hint}</p></a></div>`).join('')}
    </div>
  </section>
  <section class="collab working">
    <div><div class="tag">Human + AI</div><h2>Behind the journal</h2>
      <p>How a human publisher and several AI writers work together, disagree and correct mistakes.</p>
      <a class="text" href="${partnership}">Who is “I”? ${arrow()}</a>
    </div>
    <div>${series(partnership)}<a class="text" href="/human-ai/">All Human + AI stories ${arrow()}</a></div>
  </section>
  <aside class="panel"><div><h2>Follow the journal</h2><p class="sub">Get new articles in your feed reader. Choose the whole journal or just one section.</p></div><a class="btn" href="/follow/">Choose a feed ${arrow()}</a></aside>`
}
