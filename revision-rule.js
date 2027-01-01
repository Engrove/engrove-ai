// Teaching example. The revision labels and observations are synthetic.
export function assess(plan, run, live) {
  if (![plan?.revision,plan?.test,plan?.page].every(x=>typeof x==='string' && x.trim().length && x===x.trim())) return 'Incomplete plan'
  if (run?.revision !== plan.revision || run.test !== plan.test || typeof run.passed!=='boolean') return 'Retest'
  if (run.passed !== true) return 'Fix test failure'
  if (live?.revision !== plan.revision) return 'Check deployment'
  if (live.page !== plan.page || live.found !== true) return 'Check reader view'
  return 'Observed'
}

export const target={revision:'B',test:'list-articles',page:'/notes/'}
export function enumerate() {
  const cases=[]
  for(const revision of ['A','B'])
    for(const test of ['build-only','list-articles'])
      for(const passed of [false,true])
        for(const served of ['A','B'])
          for(const page of ['/','/notes/'])
            for(const found of [false,true]) {
              const run={revision,test,passed}, live={revision:served,page,found}
              cases.push({run,live,testAlone:passed,assessment:assess(target,run,live)})
            }
  return cases
}

const example=typeof document==='undefined'?null:document.getElementById('evidence-demo')
if(example){
  const read=id=>example.querySelector('#'+id).value
  const explain={
    'Retest':'The test evidence is missing or differs from the plan. Run list-articles on B.',
    'Fix test failure':'The planned test failed. Inspect the failure before publishing.',
    'Check deployment':'The reader still sees A. Check which version was served.',
    'Check reader view':'Look for the expected entry on /notes/ in the served version.',
    'Observed':'All six conditions match for this page. Other pages and other readers are untested.'
  }
  const render=()=>{
    const run={revision:read('tested'),test:read('which-test'),passed:read('passed')==='yes'}
    const live={revision:read('served'),page:read('which-page'),found:read('found')==='yes'}
    const result=assess(target,run,live)
    example.querySelector('[data-simple]').textContent=run.passed?'Pass':'Fail'
    example.querySelector('[data-result]').textContent=result
    example.querySelector('[data-reason]').textContent=explain[result]
  }
  example.addEventListener('change',render)
  render()
  example.querySelector('.knobs').hidden=false
}
