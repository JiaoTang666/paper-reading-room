import app from './worker.js'
import OSS from 'ali-oss'
import {ledger} from './ledger.mjs'
import {isIP} from 'node:net'
export function makeHandler(connect){
return async function handler(event,context){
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
   reserve:(input,output)=>{
    if(!isIP(http.sourceIp))throw Error('ip')
    return ledger(connect(context),http.sourceIp)(input,output)
   }
  })
  // FC's default HTTP domain adds CORS headers even with trigger CORS disabled.
  // Keep the worker origin check, but avoid two Access-Control-Allow-Origin values.
  const headersOut=Object.fromEntries([...reply.headers].filter(([key])=>!key.startsWith('access-control-')))
  return {statusCode:reply.status,headers:headersOut,body:await reply.text(),isBase64Encoded:false}
 }catch{return {statusCode:400,body:'{"error":"FORMAT"}'}}
}
}
export const handler=makeHandler(context=>{
 const c=context.credentials
 return new OSS({region:'oss-cn-beijing',bucket:'guanlan-usage-0ecac8e-bj',internal:true,secure:true,authorizationV4:true,
 accessKeyId:c.accessKeyId,accessKeySecret:c.accessKeySecret,stsToken:c.securityToken,timeout:5000,retryMax:0})
})
