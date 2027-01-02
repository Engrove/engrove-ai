import {always} from "@antithesishq/bombadil"
import {actions, extract, getFingerprint} from "@antithesishq/bombadil/browser"
export * from "@antithesishq/bombadil/browser/defaults/properties"

const bench = extract(({document:d})=>{
  const trace=d.querySelector("[data-trace]")
  const rows=[...trace.querySelectorAll("tbody tr")]
  const targets=[...trace.querySelectorAll("button:enabled")].map(el=>{
    const rect=el.getBoundingClientRect()
    return {Click:{fingerprint:getFingerprint(el),point:{
      x:Math.floor(rect.x+rect.width/2),y:Math.floor(rect.y+rect.height/2)}}}
  })
  return {targets,ready:!trace.querySelector(".trace-controls").hidden,
    current:rows.findIndex(row=>row.hasAttribute("data-selected")),
    count:rows.filter(row=>row.hasAttribute("data-selected")).length,
    expected:Number(d.body.dataset.expected||0),size:rows.length,
    previous:trace.querySelector('[data-step="-1"]').disabled,
    next:trace.querySelector('[data-step="1"]').disabled,
    text:trace.querySelector("output").textContent,
    type:trace.dataset.trace,seen:JSON.parse(d.body.dataset.seen||'[]')}
})
export const choose=actions(()=>bench.current.targets.length ? bench.current.targets : ["Wait"])
export const selection=always(()=>{
  const s=bench.current
  if(!s.ready)return true
  const expected=s.type==="cache"?["A","A B","A B C","A B C D","B C D A","C D A E · removed B","D A E V · removed C"]:
    ["PASS","RETEST","UNVERIFIED","BLOCKED","FAIL","UNVERIFIED","STALE_ARTIFACT","RETEST","INCOMPLETE"]
  return s.count===1 && s.current===s.expected && s.size===expected.length &&
    s.previous===(s.current===0) && s.next===(s.current===s.size-1) &&
    s.text.endsWith(" · "+expected[s.current])
})
