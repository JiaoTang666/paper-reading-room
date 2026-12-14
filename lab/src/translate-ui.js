import {get,put} from './store.js'
import {el,btn} from './editor.js'
import {splitPage,protect} from './paragraphs.js'
const endpoint=location.origin==='http://127.0.0.1:18736'?'/translate':__TRANSLATE_URL__
const samples=[
 ['We evaluate the model on three benchmarks.','我们在三个基准数据集上评估了该模型。'],
 ['The improvement is not statistically significant.','这一提升在统计上并不显著。'],
 ['The Dice score increased from 81% to 85% [12].','Dice 分数从 81% 提升至 85% [12]。']
]
export function translation(){
 const panel=$('#aiDialog'),body=panel.querySelector('.ai-body'),status=$('#aiStatus'),src=$('#aiSource'),out=$('#aiResult')
 const area=el('section','tr-area'),heading=el('div','tr-heading'),list=el('div','tr-blocks'),progress=el('p','tr-status')
 const popup=el('div','tr-popup'),result=el('p'),label=el('small','','英 → 中')
 const controls=el('div','tr-buttons')
 const cancel=btn('暂停',()=>{job?.abort();cancel.hidden=true})
 let job,serial=0,consent=false,paused=0
 const inflight=new Map();let terms=[];try{const saved=JSON.parse(localStorage.getItem('gl-terms'));if(Array.isArray(saved))terms=saved.filter(t=>typeof t==='string'&&t)}catch{}
 const describe=endpoint?'仅发送所选英文文本至 阿里云百炼 Qwen3.8-Flash，结果缓存在本机。':'试用版 · 翻译服务未接通。可预览分段和固定示例，论文不会发送。'
 status.textContent=describe
 area.append(heading,progress,list);body.prepend(area)
 popup.append(label,btn('关闭',()=>{popup.hidden=true;if(job?.kind==='excerpt')job.abort()}),result,controls)
 popup.hidden=true;document.body.append(popup)
 const fields=[...body.children].filter(x=>x!==area)
 function parallel(on){
  for(const x of fields)x.hidden=on
  list.hidden=!on
  panel.classList.toggle('tr-parallel',on)
  body.scrollTop=0
 }
 function begin(kind){
  job?.abort();job=new AbortController();job.kind=kind;serial++
  cancel.hidden=false;return job.signal
 }
 function allow(){
  if(!endpoint)return false
  if(!consent)consent=confirm('观澜会把本次选择的英文文本通过翻译后台发送至 阿里云百炼 Qwen3.8-Flash，按量计费。整篇翻译会逐页发送正文。PDF 文件与笔记留在本机。本标签页后续翻译沿用此选择。继续吗？')
  return consent
 }
 async function request(text,signal){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('qwen3.8-flash-en-zh-v1:'+JSON.stringify(terms)+':'+text))
  const key=Array.from(new Uint8Array(bytes)).join('-')
  const cached=await get('translations',key)
  if(cached)return cached
  if(!endpoint)throw Error('服务未接通 · 仅提供固定示例，未发送原文。')
  if(!allow())throw Error('已取消发送')
  signal.throwIfAborted()
  const existing=inflight.get(key)
  if(existing&&!existing.signal.aborted)return existing.promise
  const promise=(async()=>{
  const {source,decode}=protect(text,terms)
  const res=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(35000)]),headers:{'Content-Type':'application/json'},body:JSON.stringify({texts:[source]})})
  const data=await res.json()
  if(!res.ok||!data.translated?.[0])throw Error(({AUTH:'百炼密钥无效，请在后台更新',DENIED:'请核对百炼模型权限和余额',MODEL:'请检查北京地域的模型与接口',PARTIAL:'译文不完整，请缩小选区重试',MONTH_LIMIT:'本月试用额度已用完',DAY_LIMIT:'今日试用额度已用完',RATE_LIMIT:'服务繁忙，请稍后重试'})[data.error]||'翻译服务未就绪，请稍后重试')
  const zh=decode(data.translated[0]);await put('translations',key,zh).catch(()=>{});return zh
  })()
  inflight.set(key,{signal,promise})
  try{return await promise}finally{if(inflight.get(key)?.promise===promise)inflight.delete(key)}
 }
 const message=e=>e.name==='AbortError'?'已暂停':e.name==='TimeoutError'?'翻译超时':e instanceof TypeError?'网络连接失败':e.message
 function pair(p,n,zh){
  const block=el('article','tr-pair')
  block.append(el('small','',n?'第 '+n+' 页':'固定示例 · 不调用服务'),el('p','',p.text))
  if(zh)block.append(el('p','',zh))
  if(n)block.append(btn('回到原段',()=>pdfFlow.jump(n,{point:{x:0,y:p.y}})))
  list.append(block);return block
 }
 async function pages(start,end,resuming=false){
  const doc=readingDocument
  if(!doc)return toast('请先打开 PDF')
  if(endpoint&&!allow())return
  const signal=begin('pages'),run=serial
  parallel(true);paused=0
  if(!resuming)list.replaceChildren()
  try{
   for(let i=start;i<=end;i++){
    signal.throwIfAborted();paused=i;if(i%3===0)await new Promise(resolve=>setTimeout(resolve,0))
    progress.textContent='正在读取第 '+i+' / '+end+' 页'
    const page=await doc.getPage(i),vp=page.getViewport({scale:1}),items=(await page.getTextContent()).items
    signal.throwIfAborted()
    const {blocks,two}=splitPage(items,vp.width,vp.height)
    for(const old of list.querySelectorAll('[data-trans-page="'+i+'"]'))old.remove()
    const group=el('section');group.dataset.transPage=i;list.append(group)
    const title=el('h3','','第 '+i+' 页'+(two?' · 双栏，请核对顺序':''))
    group.append(title)
    if(!blocks.length)group.append(el('p','','未识别正文，请查看扫描页或原始图表。'))
    for(const [k,p] of blocks.entries()){
     signal.throwIfAborted()
     const item=pair(p,i);group.append(item)
     if(!endpoint)continue
     progress.textContent='第 '+i+' / '+end+' 页 · 段落 '+(k+1)+' / '+blocks.length
     const zh=await request(p.text,signal);signal.throwIfAborted()
     item.insertBefore(el('p','',zh),item.lastChild)
     item.append(btn('保存摘录',()=>save(p.text,zh,i)))
    }
   }
   paused=0;progress.textContent=endpoint?'翻译完成 · 请核对公式与原文':'仅预览分段 · 翻译服务未接通'
  }catch(e){
   if(run===serial){progress.textContent=message(e);if(paused)progress.append(btn('继续',()=>pages(paused,end,true)))}
  }finally{if(run===serial)cancel.hidden=true}
 }
 function save(text,zh,n,anchor){
  if(!setAiSource(text,n,anchor))return
  out.value=zh;$('#aiSave').click()
 }
 async function excerpt(text,n,anchor){
  const r=selectionTools.hidden?$('#pdfFrame').getBoundingClientRect():selectionTools.getBoundingClientRect()
  popup.hidden=false;result.textContent='正在翻译…';controls.replaceChildren()
  popup.style.left=Math.max(8,Math.min(r.left,innerWidth-popup.offsetWidth-10))+'px'
  popup.style.top=Math.min(innerHeight-245,r.bottom+7)+'px'
  if(endpoint&&!allow()){result.textContent='已取消发送';return}
  const signal=begin('excerpt'),run=serial
  try{
   const zh=await request(text,signal);signal.throwIfAborted()
   result.textContent=zh;controls.append(btn('存入手札',()=>save(text,zh,n,anchor)))
  }catch(e){if(run===serial){result.textContent=message(e);controls.append(btn(endpoint?'重试':'查看固定示例',()=>endpoint?excerpt(text,n,anchor):demo()))}}
  finally{if(run===serial)cancel.hidden=true}
 }
 function demo(){
  begin('demo');cancel.hidden=true;popup.hidden=true;paperWorkbench.showTranslation()
  parallel(true);list.replaceChildren();progress.textContent='演示内容 · 以下三段为预设译例'
  for(const [text,zh] of samples)pair({text},null,zh)
 }
 $('#deepOpen').onclick=async()=>{
  const original=src.value.trim();if(!original)return toast('请选取或粘贴英文')
  if(job?.kind==='text'&&!job.signal.aborted&&!cancel.hidden)return
  if(endpoint&&!allow())return
  const signal=begin('text'),run=serial;status.textContent='正在翻译…'
  try{const zh=await request(original,signal);if(!signal.aborted&&original===src.value.trim()){out.value=zh;status.textContent='已完成'}}
  catch(e){if(run===serial)status.textContent=message(e)}
  finally{if(run===serial)cancel.hidden=true}
 }
 heading.append(btn('选段',()=>{job?.abort();parallel(false);progress.replaceChildren()}),btn(endpoint?'翻译本页':'本页分段',()=>pages(readingPage,readingPage)),btn(endpoint?'整篇翻译':'全篇分段',()=>{
  if(readingDocument&&confirm(endpoint?'逐页发送全文进行翻译？':'在本机提取整篇论文的段落？'))pages(1,readingDocument.numPages)
 }),cancel)
 if(!endpoint)heading.append(btn('示例',demo))
 else heading.append(btn('术语',()=>{
  const term=prompt('输入需要保留英文的缩写或术语，使用逗号分隔',terms.join(', '))
  if(term!==null){terms=term.split(/[,，]/).map(t=>t.trim()).filter(Boolean).slice(0,60);localStorage.setItem('gl-terms',JSON.stringify(terms))}
 }))
 cancel.hidden=true
 $('#pdfFrame').addEventListener('paper-clear',()=>{job?.abort();serial++;parallel(false);popup.hidden=true;list.replaceChildren();progress.replaceChildren();status.textContent=describe;cancel.hidden=true})
 src.oninput=()=>{excerptAnchor=null;excerptPage=null}
 const show=paperWorkbench.showTranslation
 paperWorkbench.showTranslation=()=>{show();parallel(false)}
 document.addEventListener('keydown',e=>{if(e.key==='Escape')popup.hidden=true})
 return {excerpt}
}
