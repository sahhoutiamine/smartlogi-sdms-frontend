// Read-only smoke check for the real backend. No mutations or LLM generation.
import { readFileSync } from 'node:fs'
const config = Object.fromEntries(
  (() => { try { return readFileSync('.env','utf8').split(/\r?\n/).filter(l=>l.includes('=')&&!l.trim().startsWith('#')) } catch { return [] } })().map(l=>{ const at=l.indexOf('=');return [l.slice(0,at).trim(),l.slice(at+1).trim()] })
)
const base = (process.env.API_TARGET || config.API_TARGET || 'http://api:8000').replace(/\/$/,'')
const prefix = (process.env.VITE_API_BASE_URL || config.VITE_API_BASE_URL || '/api/v1').replace(/\/$/,'')
let failures=0
async function get(path){
  const res=await fetch(base+path,{signal:AbortSignal.timeout(20000)})
  if(!res.ok)throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0,200)}`)
  return res.json()
}
try{
  const spec=await get('/openapi.json')
  if(!spec.paths)throw new Error('No OpenAPI paths')
  console.log('OK OpenAPI',spec.info?.title??'FastAPI')
  const expected={
    '/clients-expediteurs':['get','post'],'/destinataires':['get','post'],'/zones':['get','post'],'/livreurs':['get','post'],'/colis':['get','post'],'/colis/proofs':['post'],'/chatbot/chat':['post'],'/chatbot/health':['get']
  }
  for(const [path,methods] of Object.entries(expected)){
    for(const method of methods){
      if(spec.paths[prefix+path]?.[method])console.log('OK',method.toUpperCase(),path)
      else {console.log('MISSING',method.toUpperCase(),path);failures++}
    }
  }
  for(const suffix of ['assign','status','history']){
    const path=Object.keys(spec.paths).find(p=>p.startsWith(prefix+'/colis/{')&&p.endsWith('/'+suffix))
    if(path)console.log('OK',path);else {console.log('MISSING parcel',suffix);failures++}
  }
  for(const path of ['/health',...Object.keys(expected).filter(p=>p!=='/chatbot/health'&&expected[p].includes('get')).map(p=>{const names=new Set((spec.paths[prefix+p]?.get?.parameters||[]).map(v=>v.name));const params=new URLSearchParams(Object.entries({page:'1',page_size:'1',skip:'0',limit:'1'}).filter(([k])=>names.has(k)));return prefix+p+(params.size?'?'+params:'')})]){
    try{
      const data=await get(path)
      if(path!=='/health'&&!Array.isArray(data)&&!Array.isArray(data?.items??data?.results??data?.data??data?.records))throw new Error('Unrecognized list shape')
      console.log('OK GET',path)
    }catch(error){console.error('FAIL GET',path,error.message);failures++}
  }
  try{await get(prefix+'/chatbot/health');console.log('OK chatbot health endpoint (no generation performed)')}catch(error){console.error('FAIL chatbot health:',error.message);failures++}
}catch(error){console.error('Backend connection failed:',error.message);failures++}
if(failures)process.exitCode=1
console.log(failures?`${failures} checks failed`:'Backend smoke checks passed')
