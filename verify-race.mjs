// Run after build.mjs. Serve the local build, then switch every file to a later release once
// verify.mjs has read the indexes and started on the articles.
// verify.mjs has to notice. Nothing here contacts the network.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'

const {commit}=JSON.parse(readFileSync('dist/release.json','utf8'))
if(!/^[0-9a-f]{40}$/.test(commit)){
  console.log('Skipped. Set CF_PAGES_COMMIT_SHA to a full commit SHA when building to run this check.')
  process.exit(0)
}
const later='0'.repeat(40)
const stub=swap=>'data:text/javascript,'+encodeURIComponent(`
import {readFile} from 'node:fs/promises'
let later=false
const {onRequest}=await import('file://'+process.cwd()+'/article-response.js')
globalThis.fetch=async (url,options={})=>{
  const path=new URL(url).pathname
  let body=await readFile('dist'+path+(path.endsWith('/')?'index.html':''),'utf8')
  if(${swap}&&/^\\/notes\\/./.test(path))later=true
  if(later)body=body.replaceAll('${commit}','${later}')
  if(options.headers?.accept){
    const request=new Request(url,options)
    if(path==='/')return new Response(null,{headers:{Link:'</for-agents/>, </llms.txt>, </index.json>'}})
    return onRequest({request,env:{ASSETS:{fetch:async r=>{
      const file=new URL(r.url).pathname
      return new Response(r.method==='HEAD'?null:await readFile('dist'+file+(file.endsWith('/')?'index.html':'')))
    }}}})
  }
  return {status:200,text:async()=>body}
}`)
// The first attempt answers the question. Stop before the verifier waits for a slow deployment.
const attempt=swap=>new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,['--import',stub(swap),'verify.mjs','--pages',commit])
  let log=''
  child.stdout.on('data',d=>{log+=d})
  child.stderr.on('data',d=>{log+=d;if(log.includes('Attempt 1/'))child.kill()})
  child.on('error',reject)
  child.on('close',code=>resolve({passed:code===0,log}))
})
const steady=await attempt(false)
assert(steady.passed,steady.log)
const replaced=await attempt(true)
assert(!replaced.passed&&replaced.log.includes('Release changed during the check'),replaced.log)
console.log('A release switched while the articles are read is rejected. A steady one passes.')
