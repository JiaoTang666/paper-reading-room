import test from 'node:test'
import assert from 'node:assert/strict'
import app,{limits,Budget} from '../service/worker.js'
import {protect,splitPage} from '../src/paragraphs.js'

test('daily and monthly cutoffs; no charge on rejection',()=>{
 const day='2026-12-14'
 const first=limits(undefined,day,'a',150000)
 assert.equal(limits(first.state,day,'a',1).error,'DAY_LIMIT')
 const full={...first.state,used:300000}
 assert.equal(limits(full,'2026-12-15','b',1).error,'MONTH_LIMIT')
 assert.equal(limits(full,'2027-01-01','a',1).state.used,1)
})
test('route and body guards, mocked delivery, storage excludes content',async()=>{
 const env={ORIGIN:'https://example.test'},request=(texts,origin=env.ORIGIN)=>new Request('https://edge.test/translate',{method:'POST',headers:{Origin:origin,'content-type':'application/json'},body:JSON.stringify({texts})})
 assert.equal((await app.fetch(request(['hi'],'https://other.test'),env)).status,403)
 assert.equal((await app.fetch(request(['hi']),env)).status,503)
 let stored
 const instance=new Budget({storage:{transaction:fn=>fn({get:()=>stored,put:(k,v)=>{stored=v}})}})
 Object.assign(env,{SALT:'test-only',DASHSCOPE_API_KEY:'mock',BUDGET:{get:()=>({fetch:(url,init)=>instance.fetch(new Request(url,init))}),idFromName:x=>x}})
 assert.equal((await app.fetch(request(['a'.repeat(8001)]),env)).status,413)
 const original=global.fetch
 try{
  global.fetch=async(url,init)=>{const body=JSON.parse(init.body)
   assert.equal(body.messages[1].content,'Private text')
   assert.equal(body.model,'qwen3.8-flash')
   assert.equal(body.enable_thinking,false)
   assert.equal(init.headers.Authorization,'Bearer mock')
   assert.equal(url,'https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions')
   return Response.json({choices:[{finish_reason:'stop',message:{content:'译文'}}]})}
  const response=await app.fetch(request(['Private text']),env)
  assert.deepEqual(await response.json(),{translated:['译文']})
  assert(!JSON.stringify(stored).includes('Private text'))
  global.fetch=async()=>Response.json({choices:[{finish_reason:'length',message:{content:'半截'}}]})
  assert.equal((await (await app.fetch(request(['a']),env)).json()).error,'PARTIAL')
  assert.equal((await app.fetch(request(['a']),{...env,BASE_URL:'https://other.test'})).status,503)
  global.fetch=async()=>new Response(null,{status:429})
  assert.equal((await app.fetch(request(['a']),env)).status,429)
 }finally{global.fetch=original}
})
test('two-column order and placeholders',()=>{
 const items=[]
 for(let i=0;i<4;i++)for(let col=0;col<2;col++)items.push({str:(col?'R':'L')+i,transform:[1,0,0,1,25+col*300,650-i*12],width:250,height:11})
 const {blocks,two}=splitPage(items,600,800)
 assert(two);assert.deepEqual(blocks.map(x=>x.text),['L0 L1 L2 L3','R0 R1 R2 R3'])
 const p=protect('See [23] where $z=x+y$')
 assert.throws(()=>p.decode('缺少公式'))
 assert.equal(p.decode(p.source),'See [23] where $z=x+y$')
})
