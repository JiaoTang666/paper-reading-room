import {randomBytes,createHmac} from 'node:crypto'
const file='usage.v1',unit=10_000_000
// Each snapshot is committed at the exact byte offset we read. Only one competing append wins.
export function ledger(store,ip){
 async function change(delta){
  for(let attempt=0;attempt<6;attempt++){
   let source=Buffer.alloc(0)
   try{source=(await store.get(file)).content}catch(e){if(e.code!=='NoSuchKey')throw e}
   let salt=randomBytes(32).toString('hex'),total=0,used=0
   const rows=source.toString().trim().split('\n')
   if(source.length)salt=JSON.parse(rows[0])[0]
   const id=createHmac('sha256',salt).update(ip).digest('hex').slice(0,32)
   if(source.length)for(const row of rows){
    const [,who,n]=JSON.parse(row)
    if(!Number.isSafeInteger(n))throw Error('ledger')
    total+=n;if(who===id)used+=n
   }
   const left=Math.min(unit-used,5*unit-total)
   if(delta>left)return {error:5*unit-total<=unit-used?'POOL_LIMIT':'IP_LIMIT',remaining:left/unit}
   if(used+delta<0)throw Error('underflow')
   if(delta)try{
    await store.append(file,Buffer.from(JSON.stringify([source.length?null:salt,id,delta])+'\n'),{position:String(source.length)})
   }catch(e){if(e.status===409||e.code==='PositionNotEqualToLength')continue;throw e}
   return {error:null,remaining:(left-delta)/unit}
  }
  throw Error('busy')
 }
 return async (input,output)=>{
  const reserved=input*8+output*27
  const result=await change(reserved)
  return {...result,async settle(usage){
   const i=usage?.prompt_tokens,o=usage?.completion_tokens
   if(!Number.isSafeInteger(i)||!Number.isSafeInteger(o)||i<0||o<0)return result.remaining
   return (await change(Math.min(0,i*8+o*27-reserved))).remaining
  }}
 }
}
