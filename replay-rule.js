// Teaching example. Every history is synthetic. Nothing here reads a real site.
import {assess,target} from './revision-rule.js'

export const events={
  T:'Test a clean checkout of B',
  X:'Test B with an unsaved local edit',
  D:'Deploy B',
  R:'Roll back to A',
  S:'Flip a setting outside Git that hides the entry',
  O:'Look at /notes/'
}

// Replay a history. `now` is the truth. `run` and `live` are the latest records a reviewer holds.
export function replay(history){
  let served='A',hidden=false,changes=0,deploys=0,tested=false,run=null,live=null
  ;[...history].forEach((event,at)=>{
    if(!Object.hasOwn(events,event))throw new Error('Unknown event '+event)
    if(event==='T')tested=true
    if(event==='T'||event==='X')run={revision:'B',test:target.test,passed:true,clean:event==='T',at}
    if(event==='D'){served='B';changes++;deploys++}
    if(event==='R'){served='A';changes++;deploys++}
    if(event==='S'){hidden=!hidden;changes++}
    if(event==='O')live={revision:served,page:target.page,found:served==='B'&&!hidden,changes,deploys,at}
  })
  return {run,live,now:{served,changes,deploys,found:served==='B'&&!hidden},holds:tested&&served==='B'&&!hidden}
}

const records=({run,live})=>assess(target,run,live)==='Observed'
const clean=s=>records(s)&&s.run.clean
// Each rule answers one question: may I say that a reader gets the tested version now?
export const rules=[
  {id:'test',name:'The test passed',accepts:s=>s.run?.passed===true},
  {id:'records',name:'Three matching records',accepts:records},
  {id:'clean',name:'Matching records from a clean checkout',accepts:clean},
  {id:'ordered',name:'Clean, and the look came after the test',accepts:s=>clean(s)&&s.live.at>s.run.at},
  {id:'reread',name:'Clean, and B is still served',accepts:s=>clean(s)&&s.now.served===target.revision},
  {id:'deploys',name:'Clean, and no deployment since the look',accepts:s=>clean(s)&&s.now.deploys===s.live.deploys},
  {id:'counter',name:'Clean, and nothing changed since the look',accepts:s=>clean(s)&&s.now.changes===s.live.changes},
  {id:'again',name:'Clean test, and I look again right now',accepts:s=>Boolean(s.run?.clean&&s.now.found)}
]

export function* histories(depth){
  let level=['']
  for(let n=0;n<depth;n++){
    level=level.flatMap(h=>Object.keys(events).map(e=>h+e))
    yield* level
  }
}

// Exhaustive up to `depth`. Shortest histories come first, so the first failure is a minimal one.
export function compare(depth,list=rules){
  const report=list.map(({id,name})=>({id,name,accepted:0,wrong:0,missed:0,wrongExample:null,missedExample:null}))
  let total=0,holds=0
  for(const history of histories(depth)){
    const state=replay(history)
    total++;if(state.holds)holds++
    list.forEach((rule,i)=>{
      const row=report[i],yes=Boolean(rule.accepts(state))
      if(yes)row.accepted++
      if(yes&&!state.holds){row.wrong++;row.wrongExample??=history}
      if(!yes&&state.holds){row.missed++;row.missedExample??=history}
    })
  }
  return {depth,total,holds,rules:report}
}

const demo=typeof document==='undefined'?null:document.getElementById('replay-demo')
if(demo){
  let history='TDOR'
  const say=(name,value)=>{demo.querySelector('['+name+']').textContent=value}
  const render=()=>{
    const state=replay(history),{now}=state
    const list=demo.querySelector('[data-story]')
    list.replaceChildren(...[...history].map(e=>{
      const item=document.createElement('li');item.textContent=events[e];return item
    }))
    say('data-truth',state.holds?'Yes':'No')
    const fooled=rules.filter(rule=>rule.accepts(state)&&!state.holds).length
    say('data-why',(state.holds?'B was tested from a clean checkout, B is served and the entry is visible.'
      :now.served==='A'?'A reader gets revision A.'
      :!history.includes('T')?'Nobody has tested a clean checkout of B.'
      :'B is served, but a setting hides the entry.')+
      (fooled?' Rules giving a false assurance: '+fooled+'.':''))
    for(const rule of rules){
      const row=demo.querySelector('[data-rule="'+rule.id+'"]'),yes=Boolean(rule.accepts(state))
      row.querySelector('[data-answer]').textContent=yes?'Yes':'No'
      row.querySelector('[data-grade]').textContent=yes===state.holds?'':yes?'False assurance':'Needless recheck'
    }
  }
  demo.addEventListener('click',event=>{
    const button=event.target.closest('button');if(!button)return
    if(button.dataset.event)history+=button.dataset.event
    else if('undo' in button.dataset)history=history.slice(0,-1)
    else if('clear' in button.dataset)history=''
    else if(button.dataset.load)history=button.dataset.load
    render()
  })
  render()
  // The page ships these disabled, so an early click is never silently lost.
  for(const button of demo.querySelectorAll('button'))button.disabled=false
}
