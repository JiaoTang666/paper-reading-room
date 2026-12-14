'use strict';
// Translation runs on the external site only after a deliberate click.
let excerptOwner=null,excerptPage=null,excerptAnchor=null;
function setAiSource(text,page,anchor=null){
 if(!text?.trim()){toast('请先选择文字');return}
 if(text.length>8000){toast('请分段选取，每次最多 8000 字');return}
 const input=$('#aiSource'),result=$('#aiResult');
 if(input.value!==text||excerptPage!==page){
  if(result.value.trim()&&!confirm('切换原文将清空尚未保存的译文，继续吗？'))return;
  result.value='';
 }
 input.value=text;excerptPage=page;excerptAnchor=anchor?.quote===text.trim()?anchor:null;
 return true;
}
function openDeepL(){
 const text=$('#aiSource').value.trim();
 if(!text){$('#aiSource').focus();toast('请选择或粘贴原文');return}
 const clean=text.replace(/\u00ad\s*\n/g,'').replace(/([a-z])-[ \t]*\n[ \t]*([a-z])/g,'$1-$2')
  .replace(/([^\n])\n(?!\n)/g,'$1 ');
 const link=document.createElement('a');
 link.href='https://www.deepl.com/translator#en/zh/'+encodeURIComponent(clean.toWellFormed?.()??clean);
 link.target='_blank';link.rel='noopener noreferrer';link.click();
}
function translateExcerpt(text,page,anchor){
 if(setAiSource(text,page,anchor))openDeepL();
}
$('#deepOpen').onclick=openDeepL;
$('#aiOpen').lastChild.nodeValue='DeepL 翻译 ↗';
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
$('#aiSource').oninput=()=>{excerptAnchor=null;excerptPage=null};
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
