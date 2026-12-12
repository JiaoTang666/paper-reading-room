'use strict';
let readingDocument=null,readingPage=1,readingToken=0,readingZoom=1,readingFingerprint=null;
async function fingerprintPdf(bytes){
 try{
  if(!globalThis.crypto?.subtle)return null;
  const digest=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
 }catch{return null}
}
if(window.pdfjsLib)pdfjsLib.GlobalWorkerOptions.workerSrc='./vendor/build/pdf.worker.min.js';
const readerCloseBase=closeReader;
function releaseReadingDocument(){
 const old=readingDocument;
 readingDocument=null;readingFingerprint=null;pdfFlow.clear();
 if(old)old.destroy().catch(()=>{});
}
closeReader=function(){
 readingToken++;releaseReadingDocument();readerCloseBase();
 $('#pageCount').textContent='/ —';$('#pdfPage').value=1;
};
displayPdf=async function(file,id,stored){
 window.flushReadingSession?.();window.cancelReadingSession?.();
 const token=++readingToken;releaseReadingDocument();
 if(pdfUrl){URL.revokeObjectURL(pdfUrl);pdfUrl=null}
 pdfOwner=id;$('#pdfEmpty').classList.add('hidden');$('#pdfFrame').classList.remove('hidden');
 const status=stored?(window.PAPER_DESKTOP?'保存在本机资料库':'保存在当前浏览器'):'仅本次可用，请保留原始文件';
 $('#pdfStatus').textContent=(file.name||'论文 PDF')+' · '+status;
 $('#pdfStatus').classList.toggle('flow-stored',!!stored);
 const stale=()=>token!==readingToken||selected!==id||pdfOwner!==id;
 try{
  if(!window.pdfjsLib)throw Error('阅读器组件不可用');
  const bytes=new Uint8Array(await file.arrayBuffer()),fingerprint=await fingerprintPdf(bytes);
  if(stale())return;
  const doc=await pdfjsLib.getDocument({data:bytes,isEvalSupported:false,useSystemFonts:true}).promise;
  if(stale()){await doc.destroy();return}
  const resume=window.prepareReadingSession(id,fingerprint,doc.numPages);
  readingDocument=doc;readingFingerprint=fingerprint;
  const ready=await pdfFlow.init(doc,resume);
  if(!stale()){
   window.finishReadingSession(id,doc,resume);
   if(ready)window.paperWorkbench?.readOpened(id);
  }
 }catch(e){
  if(stale())return;
  window.cancelReadingSession();releaseReadingDocument();
  $('#pdfFrame').classList.add('hidden');$('#pdfEmpty').classList.remove('hidden');
  $('#pdfStatus').classList.remove('flow-stored');
  $('#pdfStatus').textContent='无法显示 PDF：'+(e.message||'文件解析失败')+'。请尝试其他 PDF 或使用外部阅读器。';
 }
};
function renderPdfPage(number){return pdfFlow.jump(number)}
function updateZoom(value){
 readingZoom=Math.max(.6,Math.min(2.4,Math.round(value*10)/10));
 $('#zoomLevel').textContent=Math.round(readingZoom*100)+'%';
 pdfFlow.resize(true);
}
$('#zoomIn').onclick=()=>updateZoom(readingZoom+.2);
$('#zoomOut').onclick=()=>updateZoom(readingZoom-.2);
$('#zoomFit').onclick=()=>updateZoom(1);
function goToPage(){const n=$('#pdfPage').value;$('#pdfPage').blur();return renderPdfPage(n)}
$('#gotoPage').onclick=goToPage;
$('#prevPage').onclick=()=>pdfFlow.jump(readingPage-1,{history:false});
$('#nextPage').onclick=()=>pdfFlow.jump(readingPage+1,{history:false});
$('#pdfPage').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();goToPage()}};
async function locatePaperCard(card){
 const owner=selected,page=Number(card?.page);
 if(!owner||!Number.isSafeInteger(page)||page<1){toast('此笔记未记录有效页码');return}
 if(!readingDocument||pdfOwner!==owner||!$('#workspace').classList.contains('reading-mode'))await $('#openReader').onclick();
 if(owner!==selected)return;
 const doc=readingDocument;if(!doc||pdfOwner!==owner){toast('请先重新关联这篇论文的 PDF');return}
 if(page>doc.numPages){toast('当前 PDF 没有第 '+page+' 页，请检查是否关联了原文件');return}
 const anchor=card.sourceAnchor;
 let reason='';
 if(!anchor)reason='此笔记没有保存精确位置';
 else if(!readingFingerprint||anchor.pdfSha256!==readingFingerprint)reason='PDF 文件无法确认或已更换，未高亮';
 else if(!validPdfSourceAnchor(anchor,page,card.text)||pdfAnchorParts(anchor).at(-1).page>doc.numPages)reason='选区或笔记内容已变化，未高亮';
 if(reason){if(await renderPdfPage(page))toast('已跳转到第 '+page+' 页；'+reason);return}
 const parts=pdfAnchorParts(anchor),[x,y]=parts[0].rects[0];
 if(parts.length>1&&!pdfFlow.continuous)pdfFlow.mode(true);
 if(!await pdfFlow.jump(page,{point:{x,y}})||doc!==readingDocument||owner!==selected)return;
 pdfFlow.highlight(parts);toast(parts.length===2?'已高亮第 '+page+'–'+(page+1)+' 页原文':'已定位并临时高亮原文');
}
$('#captureText').addEventListener('mousedown',e=>e.preventDefault());
$('#captureText').onclick=()=>{const selection=getPdfSelection();if(!selection){toast('请先在左侧论文页面选中一段文字');return}const text=selection.text,p=getPaper();if(!text||!p)return;if((selection.mayCrossColumns||selection.needsReview)&&typeof showSelectionReview==='function'){showSelectionReview(readingSelectionFromPdfSelection(selection));return}const previous=p.cards,updated=p.updated;p.cards=[...(Array.isArray(p.cards)?p.cards:[]),{id:makeId(),type:'原文摘录',page:String(selection.page),text,thought:'',...(selection.sourceAnchor?{sourceAnchor:selection.sourceAnchor}:{})}];p.updated=Date.now();if(!persist()){p.cards=previous;p.updated=updated;toast('摘录未保存，请检查浏览器存储');return}showCards();render();setTab('notes');toast('已保存摘录和页码，可填写自己的理解')};
const showCardsBeforePageLinks=showCards;showCards=function(){showCardsBeforePageLinks();const p=getPaper();if(!p||!Array.isArray(p.cards))return;document.querySelectorAll('#cardList [data-index]').forEach(box=>{const card=p.cards[Number(box.dataset.index)];if(!card?.page)return;const button=document.createElement('button');button.type='button';button.className='page-link';button.textContent=card.sourceAnchor?.version===2?'定位第 '+card.page+'–'+(Number(card.page)+1)+' 页':card.sourceAnchor?'定位原文':'查看第 '+card.page+' 页';button.onclick=async()=>{await locatePaperCard(card)};box.append(button)})};
