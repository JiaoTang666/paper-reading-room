// One Durable Object serializes budget reservations. No text is written to storage.
export const MONTH=1900000, DAY=50000
export function limits(previous={},day,client,n){
 const month=day.slice(0,7)
 const state={month,used:previous.month===month?previous.used:0,day,clients:day===previous.day?{...previous.clients}:{}}
 if(state.used+n>MONTH)return {error:'MONTH_LIMIT'}
 const user=state.clients[client]||0
 if(user+n>DAY)return {error:'DAY_LIMIT'}
 state.used+=n;state.clients[client]=user+n
 return {state}
}
export class Budget{
 constructor(state){this.storage=state.storage}
 async fetch(req){
  const {client,count}=await req.json()
  return this.storage.transaction(async store=>{
   const result=limits(await store.get('totals'),new Date().toISOString().slice(0,10),client,count)
   if(result.state)await store.put('totals',result.state)
   return Response.json({error:result.error||null})
  })
 }
}
const headers=origin=>({'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store','Vary':'Origin'})
export default {
 async fetch(req,env){
  const origin=req.headers.get('Origin')
  if(origin!==env.ORIGIN||!origin||new URL(req.url).pathname!=='/translate')return new Response(null,{status:403})
  const send=(data,status=200)=>Response.json(data,{status,headers:headers(origin)})
  if(req.method==='OPTIONS')return new Response(null,{headers:headers(origin),status:204})
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return send({error:'FORMAT'},400)
  if(!env.AZURE_KEY||!env.AZURE_REGION||!env.SALT||!env.BUDGET)return send({error:'DISABLED'},503)
  if(Number(req.headers.get('content-length'))>60000)return send({error:'SIZE'},413)
  try{
   let data
   try{
    const reader=req.body.getReader();let size=0,buf=''
    const decoder=new TextDecoder()
    while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>60000){await reader.cancel();return send({error:'SIZE'},413)}buf+=decoder.decode(value,{stream:true})}
    data=JSON.parse(buf+decoder.decode())
   }catch{return send({error:'FORMAT'},400)}
   const texts=data?.texts
   if(!Array.isArray(texts)||!texts.length||texts.length>40||texts.some(s=>typeof s!=='string'||!s.trim()))return send({error:'FORMAT'},400)
   const count=texts.reduce((a,t)=>a+t.length,0)
   if(count>8000)return send({error:'SIZE'},413)
   const raw=env.SALT+'|'+new Date().toISOString().slice(0,10)+'|'+(req.headers.get('CF-Connecting-IP')||'unknown')
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
   const client=Array.from(new Uint8Array(hash).slice(0,12),b=>b.toString(16).padStart(2,'0')).join('')
   const budget=env.BUDGET.get(env.BUDGET.idFromName('free-trial'))
   const result=await budget.fetch('https://quota/reserve',{method:'POST',body:JSON.stringify({client,count})})
   const {error}=await result.json()
   if(error)return send({error},429)
   const response=await fetch('https://api.cognitive.microsofttranslator.com/translate?api-version=3.0&from=en&to=zh-Hans',{
    method:'POST',headers:{'Ocp-Apim-Subscription-Key':env.AZURE_KEY,'Ocp-Apim-Subscription-Region':env.AZURE_REGION,'Content-Type':'application/json'},
    signal:AbortSignal.timeout(26000),redirect:'error',body:JSON.stringify(texts.map(Text=>({Text})))
   })
   if(!response.ok)return send({error:response.status===429?'RATE_LIMIT':'PROVIDER'},response.status===429?429:502)
   const translated=(await response.json()).map(r=>r.translations?.[0]?.text)
   if(translated.length!==texts.length||translated.some(x=>!x?.trim()))return send({error:'PARTIAL'},502)
   return send({translated})
  }catch{return send({error:'UNAVAILABLE'},503)}
 }
}
