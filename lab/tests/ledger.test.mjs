import {ledger} from '../service/ledger.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
test('atomic lifetime caps, settlement and restarted clients',async()=>{
 let content=Buffer.alloc(0)
 const store={get:async()=>({content}),append:async(_,bytes,{position})=>{
  if(+position!==content.length)throw {status:409}
  content=Buffer.concat([content,bytes])
 }}
 const ticket=await ledger(store,'a')(1250000,0)
 assert.equal(ticket.remaining,0)
 assert.equal(await ticket.settle({prompt_tokens:625000,completion_tokens:0}),0.5)
 const results=await Promise.all([1,2].map(()=>ledger(store,'a')(625000,0)))
 assert.equal(results.filter(r=>r.error==='IP_LIMIT').length,1)
 for(const c of 'bcde')assert.equal((await ledger(store,c)(1250000,0)).error,null)
 assert.equal((await ledger(store,'f')(1,0)).error,'POOL_LIMIT')
})
