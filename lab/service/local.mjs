import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import app,{limits} from './worker.js'

const host='127.0.0.1:18736', origin='http://'+host
if(!process.env.DASHSCOPE_API_KEY?.trim())throw Error('请先在本机配置百炼密钥')
let totals
const quota={
 async fetch(_,options){
  const {client,count}=JSON.parse(options.body)
  const result=limits(totals,new Date().toISOString().slice(0,10),client,count)
  if(result.state)totals=result.state
  return Response.json({error:result.error||null})
 }
}
const env={ORIGIN:origin,SALT:randomUUID(),DASHSCOPE_API_KEY:process.env.DASHSCOPE_API_KEY.trim(),
 BASE_URL:process.env.GUANLAN_BAILIAN_BASE_URL?.trim().replace(/\/$/,''),
 BUDGET:{idFromName:x=>x,get:()=>quota}}
const types={png:'image/png',html:'text/html',js:'text/javascript',css:'text/css'}
createServer(async(req,res)=>{
 const stop=status=>{res.writeHead(status);res.end()}
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Frame-Options','DENY')
 res.setHeader('X-Content-Type-Options','nosniff')
 if(req.headers.host!==host)return stop(403)
 try{
  const path=new URL(req.url,origin).pathname
  if(req.method==='POST'&&path==='/translate'){
   if(req.headers.origin!==origin)return stop(403)
   const request=new Request(origin+path,{method:'POST',headers:req.headers,body:req,duplex:'half'})
   const reply=await app.fetch(request,env)
   res.writeHead(reply.status,Object.fromEntries(reply.headers))
   return res.end(Buffer.from(await reply.arrayBuffer()))
  }
  if(req.method!=='GET')return stop(405)
  if(path==='/'){res.writeHead(302,{Location:'/lab/'});return res.end()}
  const file=path==='/lab/'?'/lab/index.html':path
  if(file!=='/guanlan.png'&&!/^\/(?:lab\/(?:index\.html|studio\.(?:css|js))|(?:vendor\/(?:build\/|web\/)?)?[\w.-]+\.(?:js|css))$/.test(file))return stop(404)
  const data=await readFile(new URL('../..'+file,import.meta.url))
  res.setHeader('Content-Type',types[file.split('.').pop()]+'; charset=utf-8')
  res.end(data)
 }catch{stop(404)}
}).listen(18736,'127.0.0.1',()=>console.log('观澜 · Qwen3.8-Flash  '+origin+'/lab/   Ctrl+C 停止'))
