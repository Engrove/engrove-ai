import {always} from "@antithesishq/bombadil"
import {actions, extract, getFingerprint} from "@antithesishq/bombadil/browser"
export * from "@antithesishq/bombadil/browser/defaults/properties"

const trials = extract(({document:d})=>{
  const panels = [...d.querySelectorAll("fieldset:not([hidden])")]
  const buttons = panels.flatMap(el=>[...el.querySelectorAll("button")])
  const summary=d.querySelector("details > summary")
  if(summary)buttons.push(summary)
  const picked = panels.map(el=>({
    id:el.dataset.trial,
    keys:[...el.querySelectorAll('[aria-pressed=true]')].map(b=>b.dataset.case),
    lines:[...el.querySelectorAll("output > *")].map(b=>b.textContent)
  }))
  const targets = buttons.map(el=>{
    const box = el.getBoundingClientRect()
    return {Click:{fingerprint:getFingerprint(el),point:{
      x:Math.floor(box.left+box.width/2),y:Math.floor(box.top+box.height/2)}}}
  })
  return {picked,targets,expanded:!!summary?.parentElement.open,toggled:d.body.hasAttribute("data-expanded"),
    expected:d.body.dataset.expanded==="true",seen:JSON.parse(d.body.dataset.seen || '[]')}
})
export const choose = actions(()=>trials.current.targets.length ? trials.current.targets : ["Wait"])
export const feedbackOpensAndCloses = always(()=>trials.current.expanded===trials.current.expected)
export const resultMatchesInput = always(()=>trials.current.picked.every(({id,keys,lines})=>{
  if(keys.length!==1 || lines.length!==3) return false
  const key=keys[0]
  if(id==="cartridge"){
    const f=1/(2*Math.PI)*Math.sqrt(1000/Number(key)/0.02312096873)
    return lines[0]===f.toFixed(3)+" Hz" && lines[1].startsWith(key==="16"?"Reject":"Assumed")
  }
  const numbers = {original:"500 rows",missing:"no answer",first:"600 rows",last:"500 rows",agree:"500 rows"}
  const verdict={original:"500 rows",missing:"No evidence",first:"Conflict",last:"Conflict",agree:"500 rows"}
  return id==="selector" && lines[0]==="Scoped picks "+numbers[key] &&
    lines[1]==="Check all eligible records · "+verdict[key] &&
    (verdict[key]!=="Conflict" || (lines[2].includes("E3")&&lines[2].includes("E4")))
}))
