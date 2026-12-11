'use strict';
// The saved origin is relative to one page, never the length of the entire document.
(()=>{
 let pending=null,restoring=false,sessionRevision=0;
 const frame=$('#pdfFrame');
 function flush(){
  clearTimeout(pending);pending=null;
  const p=getPaper();if(restoring||!p||!readingDocument||pdfOwner!==p.id||!readingFingerprint)return;
  const point=pdfFlow.position();if(!point)return;
  if(timer)save();
  const el=pdfFlow.record(point.page).el;
  const scrollRatio=Math.min(1,Math.max(0,point.y*el.offsetHeight/Math.max(1,el.offsetHeight-frame.clientHeight)));
  const state={version:1,pdfSha256:readingFingerprint,...point,scrollRatio,zoom:readingZoom,layout:readingLayout};
  if(JSON.stringify(p.readingState)===JSON.stringify(state))return;
  p.pdfPage=point.page;p.readingState=state;persist();
 }
 function schedule(){if(restoring)return;clearTimeout(pending);pending=setTimeout(flush,500)}
 window.flushReadingSession=flush;
 window.prepareReadingSession=(id,fingerprint,numPages)=>{
  restoring=true;clearTimeout(pending);pending=null;const revision=++sessionRevision;
  const p=papers.find(item=>item.id===id),state=p?.readingState;
  const valid=state&&state.version===1&&typeof fingerprint==='string'&&state.pdfSha256===fingerprint;
  const changed=state&&typeof fingerprint==='string'&&typeof state.pdfSha256==='string'&&state.pdfSha256!==fingerprint;
  readingZoom=valid&&Number.isFinite(state.zoom)?Math.max(.6,Math.min(2.4,state.zoom)):1;
  $('#zoomLevel').textContent=Math.round(readingZoom*100)+'%';
  if(valid&&['all','notes','paper'].includes(state.layout)&&(!window.paperAppearance||!window.paperAppearance.hasLayout()))applyReadingLayout(state.layout,false);
  const page=valid?Number(state.page):(changed?1:Number(p?.pdfPage)||1);
  const resume={revision,page:Math.max(1,Math.min(numPages,Number.isFinite(page)?Math.floor(page):1)),scrollRatio:valid&&Number.isFinite(state.scrollRatio)?Math.max(0,Math.min(1,state.scrollRatio)):0};
  if(valid&&Number.isFinite(state.y)&&state.y>=-1&&state.y<=1){
   resume.y=state.y;resume.x=Number.isFinite(state.x)?Math.max(0,Math.min(1,state.x)):0;
  }
  return resume;
 };
 window.finishReadingSession=(id,doc,resume)=>{
  if(resume.revision!==sessionRevision)return;
  restoring=false;if(doc===readingDocument&&id===selected)schedule();
 };
 window.cancelReadingSession=()=>{sessionRevision++;restoring=false;clearTimeout(pending);pending=null};
 const previousClose=closeReader;
 closeReader=function(){flush();window.cancelReadingSession();previousClose()};
 frame.addEventListener('paper-position',schedule);
 window.addEventListener('pagehide',flush);
})();
