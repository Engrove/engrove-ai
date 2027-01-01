import {always} from "@antithesishq/bombadil"
import {actions, extract, getFingerprint} from "@antithesishq/bombadil/browser"
export * from "@antithesishq/bombadil/browser/defaults/properties"

// Observe real button clicks in the local fixture. No programmatic approvals.
const observed = extract(({document: d, window: w}) => {
  const panel = d.querySelector("dialog")
  const open = !!panel?.open
  const p = JSON.parse(w.localStorage.getItem("engroveai.privacy.v1") || "null")
  const stored = p ? [p.ga,p.clarity] : [false,false]
  const seen = JSON.parse(w.sessionStorage.getItem("seen") || "[]")
  const expected = JSON.parse(w.sessionStorage.getItem("expected") || "[false,false]")
  const active = ["ga","clarity"].map(id=>!!d.querySelector('script[src="/'+id+'"]'))
  const buttons = open ? "dialog input,dialog button" : "[data-choices]"
  const targets = [...d.querySelectorAll(buttons)].map(el=>{
    const box = el.getBoundingClientRect()
    return { Click: {fingerprint:getFingerprint(el),point:{
      x:Math.floor(box.left+box.width/2),y:Math.floor(box.top+box.height/2)}} }
  })
  return {open,stored,expected,active,seen,targets,ready:!!panel && !w.sessionStorage.getItem("waiting")}
})
export const choose = actions(()=>observed.current.ready ? observed.current.targets : ["Wait"])
export const onlyExplicitChoices = always(()=>{
  const {ready,expected,stored,active} = observed.current
  return !ready || expected.every((value,i)=>value===stored[i] && value===active[i])
})
