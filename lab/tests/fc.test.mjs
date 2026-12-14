import test from 'node:test'
import assert from 'node:assert/strict'
import {makeHandler} from '../service/fc.mjs'

test('FC HTTP event, consent gate, CORS and Base64',async()=>{
 let content=Buffer.alloc(0)
 const handler=makeHandler(()=>({get:async()=>({content}),append:async(_,b)=>{content=Buffer.concat([content,b])}}))
 const event={rawPath:'/translate',headers:{origin:'https://jiaotang666.github.io','content-type':'application/json'},
  requestContext:{http:{method:'POST',sourceIp:'192.0.2.1'}},body:JSON.stringify({texts:['Sample']})}
 const call=()=>handler(Buffer.from(JSON.stringify(event)))
 const old=global.fetch,env={...process.env}
 let calls=0
 try{
  global.fetch=async(url,init)=>{
   calls++
   assert.equal(JSON.parse(init.body).messages[1].content,'Sample')
   return Response.json({choices:[{finish_reason:'stop',message:{content:'示例'}}]})
  }
  delete process.env.GUANLAN_TRIAL
  delete process.env.GUANLAN_BAILIAN_BASE_URL
  process.env.DASHSCOPE_API_KEY='mock'
  assert.equal((await call()).statusCode,503)
  event.requestContext.http.method='OPTIONS'
  const check=await call()
  assert.equal(check.statusCode,204)
  assert.equal(check.headers['access-control-allow-origin'],undefined)
  process.env.GUANLAN_TRIAL='enabled'
  event.requestContext.http.method='POST'
  event.headers.origin='https://other.test'
  assert.equal((await call()).statusCode,403)
  assert.equal(calls,0)
  event.headers.origin='https://jiaotang666.github.io'
  for(const b of [false,true]){
   event.isBase64Encoded=b
   if(b)event.body=Buffer.from(event.body).toString('base64')
   assert.deepEqual(JSON.parse((await call()).body).translated,['示例'])
  }
  assert.equal(calls,2)
 }finally{
  global.fetch=old
  for(const k of ['DASHSCOPE_API_KEY','GUANLAN_TRIAL','GUANLAN_BAILIAN_BASE_URL']){
   if(k in env)process.env[k]=env[k];else delete process.env[k]
  }
 }
})
