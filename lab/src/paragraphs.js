export function splitPage(items,width,height){
 const rows=items.filter(i=>i.str?.trim()).map(i=>({s:i.str.trim(),x:i.transform[4],y:height-i.transform[5],w:i.width,h:Math.max(i.height||0,8)}))
 const body=rows.filter(r=>!(r.y<height*.055||r.y>height*.955)||r.s.length>90)
 const mid=width/2
 const left=body.filter(r=>r.x<mid&&r.x+r.w<mid+6&&r.w>width*.18)
 const right=body.filter(r=>r.x>mid-3&&r.w>width*.18)
 const two=left.length>=4&&right.length>=4
 const spanning=two?body.filter(r=>r.x<mid-15&&r.x+r.w>mid+15).sort((a,b)=>a.y-b.y):[]
 const blocks=[]
 function column(rows){
  const lines=[]
  for(const r of rows.sort((a,b)=>Math.abs(a.y-b.y)<2?a.x-b.x:a.y-b.y)){
   const prev=lines.at(-1)
   if(prev&&Math.abs(r.y-prev.y)<2){prev.s+=' '+r.s;prev.end=r.x+r.w}
   else lines.push({...r,end:r.x+r.w})
  }
  let prev,current
  for(const r of lines){
   if(!prev||r.y-prev.y>prev.h*1.65||r.h>prev.h*1.22||r.h<prev.h*.82||r.x-prev.x>9||current.text.length>1600){
    current={text:r.s,y:Math.max(0,r.y-r.h)/height};blocks.push(current)
   }else current.text+=((/-$/.test(current.text))?'':' ')+r.s
   prev=r
  }
 }
 let start=-Infinity
 for(const divider of [...spanning,{y:Infinity}]){
  const part=body.filter(x=>x.y>start&&x.y<=divider.y&&!spanning.includes(x))
  if(two){column(part.filter(r=>r.x<mid));column(part.filter(r=>r.x>=mid))}
  else column(part)
  if(divider.s)column([divider])
  start=divider.y
 }
 return {blocks,two}
}
export function protect(text,terms=[]){
 const parts=[]
 let source=text.replace(/\$[^$\n]+\$|\\\(.+?\\\)|\[[\d\s,–-]+\]|\b[A-Za-z]\s*=\s*[^\s,;]+|(?:\d+\.)?\d+%/g,t=>{
  parts.push(t);return '⟦'+parts.length+'⟧'
 })
 for(const t of terms)if(t&&!/[⟦⟧]/.test(t)&&source.includes(t)&&/[a-z]/i.test(t)){
  source=source.replaceAll(t,()=>{parts.push(t);return '⟦'+parts.length+'⟧'})
 }
 return {source,decode(value){
  let total=0;const used=new Set()
  const str=value.replace(/⟦\s*(\d+)\s*⟧/g,(_,i)=>{total++;used.add(+i);return parts[i-1]??''})
  if(total!==parts.length||used.size!==parts.length||parts.some((_,i)=>!used.has(i+1)))throw Error('公式或引用无法还原，请对照原文')
  return str
 }}
}
