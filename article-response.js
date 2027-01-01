import {policy} from './response-policy.js'

export const articleLinks='<./index.md>; rel="alternate"; type="text/markdown"; title="Article Markdown", <./index.json>; rel="alternate"; type="application/json"; title="Article JSON"'

// A wildcard alone must never change the normal browser experience. Respect
// explicit q=0 exclusions. With equal explicit quality, prefer HTML.
export function wantsMarkdown(accept){
  const weights=new Map()
  for(const entry of (accept||'').toLowerCase().split(',')){
    const [range,...params]=entry.split(';').map(s=>s.trim())
    const q=params.find(p=>/^q\s*=/.test(p))?.split('=')[1].trim()??'1'
    const quality=/^(?:0(?:\.\d{0,3})?|1(?:\.0{0,3})?)$/.test(q)?Number(q):0
    weights.set(range,Math.max(quality,weights.get(range)??0))
  }
  const md=weights.get('text/markdown')??0
  const html=weights.get('text/html')??weights.get('text/*')??weights.get('*/*')??0
  return md>0&&(md>html||(md===html&&!weights.has('text/html')))
}

export async function onRequest({request,env,next}){
  const url=new URL(request.url)
  if(!['GET','HEAD'].includes(request.method)||!/^\/(?:notes|tech-sheets)\/[a-z0-9-]+\/$/.test(url.pathname))return next()
  const md=wantsMarkdown(request.headers.get('Accept'))
  if(md)url.pathname+='index.md'
  const asset=new Request(url.toString(),request)
  asset.headers.set('Accept',md?'text/markdown':'text/html')
  const result=await env.ASSETS.fetch(asset)
  const headers=new Headers(result.headers)
  for(const [key,value] of Object.entries(policy))headers.set(key,value)
  // Shared intermediaries need not distinguish arbitrary Accept values.
  // Cache only the underlying static files, never a negotiated response.
  headers.set('Cache-Control','private, no-store')
  const vary=headers.get('Vary')?.split(',').map(s=>s.trim().toLowerCase())||[]
  if(!vary.includes('accept')&&!vary.includes('*'))headers.append('Vary','Accept')
  if(result.ok||result.status===304){
    headers.set('Link',articleLinks)
    if(result.ok)headers.set('Content-Type',md?'text/markdown; charset=utf-8':'text/html; charset=utf-8')
  }
  return new Response(request.method==='HEAD'?null:result.body,{status:result.status,headers})
}
