'use strict';
// The provider credential stays on the translation server.
let excerptOwner=null,excerptPage=null,excerptAnchor=null;
function setAiSource(text,page,anchor=null){
 if(!text?.trim()){toast('请先选择文字');return}
 if(text.length>8000){toast('请分段选取，每次最多 8000 字');return}
 const input=$('#aiSource'),result=$('#aiResult');
 if(input.value!==text||excerptPage!==page){
  if(result.value.trim()&&!confirm('切换原文将清空尚未保存的译文，继续吗？'))return;
  activeTranslation?.abort();result.value='';
 }
 input.value=text;excerptPage=page;excerptAnchor=anchor?.quote===text.trim()?anchor:null;
 return true;
}
let activeTranslation;
const qwenEndpointReady=(async()=>{
 const id=new URLSearchParams(location.hash.slice(1)).get('fc-test')
 if(!id||!/^[a-z0-9-]{10,63}$/.test(id)||!crypto.subtle)return ''
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id))
 const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
 if(hash!=='feac74f836135d4d591773a0560b84d14dc85814c37e538923ffeb6ad5b9ca6e')return ''
 $('#deepOpen').textContent='千问翻译 · 试用'
 $('#aiStatus').textContent='Qwen3.8-Flash · 试用按量计费，仅发送选中的文字。'
 return 'https://'+id+'.cn-beijing.fcapp.run/translate'
})().catch(()=>'')
let acceptedTranslation=false
async function translateInPlace(){
 const input=$('#aiSource'),output=$('#aiResult'),status=$('#aiStatus')
 const text=input.value.trim(),owner=selected,original=output.value
 if(!text)return toast('请先选择或粘贴原文')
 if(text.length>8000)return toast('请分段选取，每次最多 8000 字')
 const target=await qwenEndpointReady
 if(owner!==selected||text!==input.value.trim())return
 if(!target){status.textContent='千问服务尚未上线，未发送原文。';return toast(status.textContent)}
 if(original.trim()&&!confirm('翻译成功后替换当前译文？'))return
 if(!acceptedTranslation){
  acceptedTranslation=confirm('将选中的文字经观澜后台发送至阿里云百炼 Qwen3.8-Flash 翻译。不会上传 PDF 文件或笔记。本标签页后续翻译沿用此选择。继续吗？')
  if(!acceptedTranslation)return
 }
 activeTranslation?.abort()
 const job=activeTranslation=new AbortController()
 status.textContent='千问正在翻译…'
 const source=text.replace(/\u00ad\s*\n/g,'').replace(/([^\n])\n(?!\n)/g,'$1 ')
 const current=()=>!job.signal.aborted&&job===activeTranslation&&owner===selected&&text===input.value.trim()&&output.value===original
 try{
  const res=await fetch(target,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',headers:{'Content-Type':'application/json'},body:JSON.stringify({texts:[source]}),signal:AbortSignal.any([job.signal,AbortSignal.timeout(35000)])})
  const data=await res.json()
  if(!current())return
  if(!res.ok||!data.translated?.[0]){
   status.textContent=({MONTH_LIMIT:'本月翻译额度已用完',DAY_LIMIT:'今日翻译额度已用完',RATE_LIMIT:'请求频繁，请稍后重试',PARTIAL:'译文不完整，请缩短选区',DISABLED:'千问后台尚未配置完成，未调用模型。',AUTH:'百炼密钥需要更新',DENIED:'请检查百炼模型权限及余额'})[data.error]||'翻译失败，请稍后重试'
   return
  }
  output.value=data.translated[0]
  status.textContent='Qwen3.8-Flash · 请核对公式和术语'
 }catch{if(current())status.textContent='暂时无法连接翻译服务，请稍后重试'}
 finally{if(activeTranslation===job){if(!current()&&status.textContent==='千问正在翻译…')status.textContent='内容已变化，已忽略旧译文';activeTranslation=null}}
}
function translateExcerpt(text,page,anchor){
 if(setAiSource(text,page,anchor))return translateInPlace()
}
$('#deepOpen').onclick=translateInPlace
$('#aiOpen').lastChild.nodeValue='翻译选区'
$('#aiOpen').onmousedown=e=>e.preventDefault();
$('#aiOpen').onclick=()=>{
 const selection=getPdfSelection();
 if(selection?.mayCrossColumns||selection?.needsReview)return showSelectionReview(readingSelectionFromPdfSelection(selection));
 translateExcerpt(selection?.text,selection?.page??readingPage,selection?.sourceAnchor);
};
$('#translatePage').onclick=async()=>{
 const doc=readingDocument,page=readingPage;
 if(!doc)return toast('请先打开 PDF');
 try{
  const content=await(await doc.getPage(page)).getTextContent();
  if(doc!==readingDocument||page!==readingPage)return;
  const text=content.items.map(x=>x.str+(x.hasEOL?'\n':' ')).join('').trim();
  if(!text)return toast('此页没有可提取的文字');
  setAiSource(text,page);
 }catch{toast('提取失败，请改用选区')}
};
$('#aiSource').oninput=()=>{activeTranslation?.abort();excerptAnchor=null;excerptPage=null};
const beforeTranslationReader=$('#openReader').onclick;
$('#openReader').onclick=async()=>{
 const id=selected;
 document.body.classList.add('focus-reading');
 if(id!==excerptOwner){
  excerptOwner=id;excerptAnchor=excerptPage=null;
  $('#aiSource').value=$('#aiResult').value='';
 }
 await beforeTranslationReader();
 if(id===selected&&id===pdfOwner)$('#aiDialog').classList.remove('hidden');
};
const beforeTranslationClose=closeReader;
closeReader=function(){
 activeTranslation?.abort();activeTranslation=null;$('#aiStatus').textContent='选取英文片段，或提取当前页。';
 $('#aiDialog').classList.add('hidden');document.body.classList.remove('focus-reading');beforeTranslationClose();
};
const beforeTranslationDelete=$('#deleteBtn').onclick;
$('#deleteBtn').onclick=()=>{const id=selected;beforeTranslationDelete();if(id&&!papers.some(p=>p.id===id))closeReader()};
$('#aiSave').onclick=()=>{
 const p=getPaper(),text=$('#aiSource').value.trim(),thought=$('#aiResult').value.trim();
 if(!p||p.id!==excerptOwner||!text||!thought)return toast('请填写原文与译文');
 const previous=p.cards,updated=p.updated;
 p.cards=[...(previous||[]),{id:makeId(),type:'原文摘录',page:String(excerptPage||''),text,thought,
  ...(excerptAnchor?.quote===text?{sourceAnchor:excerptAnchor}:{})}];
 p.updated=Date.now();
 if(!persist()){p.cards=previous;p.updated=updated;toast('未能保存，请检查储存空间');return}
 showCards();render();$('#aiResult').value='';toast('已保存到摘录');
};
