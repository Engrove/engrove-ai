import assert from 'node:assert/strict'
import {onRequest,wantsMarkdown} from './article-response.js'
import {invocationRoutes} from './machine.mjs'
import {policy} from './response-policy.js'
import {splitMarkdown} from './format-parity.js'

const origin='https://ai.engroveaudio.com'
for(const [accept,expected] of [
  ['text/markdown',true],['TEXT/MARKDOWN; charset=utf-8',true],['text/markdown, */*',true],
  ['text/markdown;q=0.5,text/html;q=0.2',true],['text/*;q=0.1,text/markdown;q=0.2',true],
  [null,false],['*/*',false],['text/html, text/markdown',false],['text/html, */*;q=0.8',false],
  ['text/markdown;q=0',false],['text/markdown;q=0.1,text/html',false],['text/markdown;q=no',false]
])assert.equal(wantsMarkdown(accept),expected,accept)
const paths=['/notes/one/','/tech-sheets/two/']
assert.deepEqual(invocationRoutes(paths.map(link=>({link}))).include,paths)
const large=invocationRoutes(Array.from({length:101},(_,i)=>({link:'/notes/n-'+i+'/'})))
assert(large.exclude.includes('/notes/*.md')&&large.exclude.includes('/tech-sheets/*.json'))
for(const path of paths){
  for(const method of ['GET','HEAD']){
    for(const accept of ['text/html','text/markdown']){
      const md=accept==='text/markdown'
      const request=new Request(origin+path+'?ref=abc',{method,headers:{accept}})
      const result=await onRequest({request,env:{ASSETS:{async fetch(req){
        assert.equal(req.method,method)
        assert.equal(req.url,origin+path+(md?'index.md':'')+'?ref=abc')
        return new Response(method==='GET'?'file':null,{headers:{Vary:'Accept-Encoding'}})
      }}}})
      assert.equal(result.headers.get('Vary'),'Accept-Encoding, Accept')
      assert(result.headers.get('Content-Type').startsWith(accept))
      assert(result.headers.get('Link').includes('<./index.md>'))
      assert(result.headers.get('Cache-Control').includes('no-store'))
      assert.equal(result.headers.get('Content-Security-Policy'),policy['Content-Security-Policy'])
      assert.equal(await result.text(),method==='HEAD'?'':'file')
    }
  }
}
for(const [path,method] of [['/notes/one/','POST'],['/notes/one/index.json','GET'],['/','GET'],['/notes/','GET']]){
  assert.equal(await onRequest({request:new Request(origin+path,{method}),next:()=>42}),42)
}
const missing=await onRequest({request:new Request(origin+paths[0],{headers:{accept:'text/markdown'}}),
  env:{ASSETS:{fetch:async()=>new Response('Missing',{status:404})}}})
assert.equal(missing.status,404)
assert(!missing.headers.get('Content-Type').includes('markdown'))
assert.throws(()=>splitMarkdown('---\ncaveats: []\n'))
assert.throws(()=>splitMarkdown('---\nbytes: 1\nbytes: 2\n---\n\n# Title'))
console.log('Article negotiation, ordinary readers, HEAD, routing and malformed headers OK')
