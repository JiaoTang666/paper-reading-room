import app,{limits} from './worker.js'
import {randomUUID} from 'node:crypto'

// Local throttling only. State is scoped to a warm FC instance.
const salt=randomUUID()
let totals
const quota={idFromName:name=>name,get:()=>({
 async fetch(_,init){
  const {client,count}=JSON.parse(init.body)
  const result=limits(totals,new Date().toISOString().slice(0,10),client,count)
  if(result.state)totals=result.state
  return Response.json({error:result.error||null})
 }
})}
export async function handler(event){
 try{
  const data=Buffer.isBuffer(event)||typeof event==='string'?JSON.parse(event.toString()):event
  const http=data.requestContext.http
  const path=data.rawPath||http.path
  if(path!=='/translate'||!['OPTIONS','POST'].includes(http.method))
   return {statusCode:404,body:'{}'}
  const headers=new Headers(data.headers)
  headers.set('CF-Connecting-IP',http.sourceIp||'unknown')
  const body=http.method==='POST'?Buffer.from(data.body||'',data.isBase64Encoded?'base64':'utf8'):undefined
  const req=new Request('https://fc.invalid/translate',{method:http.method,headers,body})
  const reply=await app.fetch(req,{
   ORIGIN:process.env.GUANLAN_ORIGIN||'https://jiaotang666.github.io',
   DASHSCOPE_API_KEY:process.env.GUANLAN_TRIAL==='enabled'?process.env.DASHSCOPE_API_KEY:undefined,
   BASE_URL:process.env.GUANLAN_BAILIAN_BASE_URL?.trim().replace(/\/$/,''),
   SALT:salt,BUDGET:quota
  })
  // FC's default HTTP domain adds CORS headers even with trigger CORS disabled.
  // Keep the worker origin check, but avoid two Access-Control-Allow-Origin values.
  const headersOut=Object.fromEntries([...reply.headers].filter(([key])=>!key.startsWith('access-control-')))
  return {statusCode:reply.status,headers:headersOut,body:await reply.text(),isBase64Encoded:false}
 }catch{return {statusCode:400,body:'{"error":"FORMAT"}'}}
}
