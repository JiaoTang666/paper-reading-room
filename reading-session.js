'use strict';
// A paper keeps its reading position only for the same verified PDF.
(()=>{
 let pending=null,restoring=false,sessionRevision=0;
 const frame=$('#pdfFrame');
 const allowedLayouts=['all','notes','paper'];
 function ratio(){return Math.max(0,Math.min(1,frame.scrollTop/Math.max(1,frame.scrollHeight-frame.clientHeight)))}
 function flush(){
  clearTimeout(pending);pending=null;
  const p=getPaper();if(restoring||!p||!readingDocument||pdfOwner!==p.id||!readingFingerprint)return;
  if(timer)save();
  p.readingState={version:1,pdfSha256:readingFingerprint,page:readingPage,scrollRatio:ratio(),zoom:readingZoom,layout:readingLayout};
  persist();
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
  if(valid&&allowedLayouts.includes(state.layout)&&(!window.paperAppearance||!window.paperAppearance.hasLayout()))applyReadingLayout(state.layout,false);
  const page=valid?Number(state.page):(changed?1:Number(p?.pdfPage)||1);
  return {revision,page:Math.max(1,Math.min(numPages,Number.isFinite(page)?Math.floor(page):1)),scrollRatio:valid&&Number.isFinite(state.scrollRatio)?Math.max(0,Math.min(1,state.scrollRatio)):0};
 };
 window.finishReadingSession=(id,doc,resume)=>{requestAnimationFrame(()=>{if(resume?.revision!==sessionRevision)return;if(readingDocument!==doc||selected!==id){restoring=false;return}frame.scrollTop=(resume?.scrollRatio||0)*Math.max(0,frame.scrollHeight-frame.clientHeight);restoring=false;schedule()})};
 window.cancelReadingSession=()=>{sessionRevision++;restoring=false};
 const previousRender=renderPdfPage;
 renderPdfPage=async function(n){const doc=readingDocument,page=readingPage,position=ratio(),same=Number(n)===page;const result=await previousRender(n);if(result&&same&&!restoring&&doc===readingDocument){frame.scrollTop=position*Math.max(0,frame.scrollHeight-frame.clientHeight)}if(result)schedule();return result};
 const previousClose=closeReader;closeReader=function(){flush();sessionRevision++;restoring=false;previousClose()};
 const previousLayout=applyReadingLayout;applyReadingLayout=function(layout,savePreference=true){previousLayout(layout,savePreference);schedule()};
 frame.addEventListener('scroll',schedule,{passive:true});
 window.addEventListener('pagehide',flush);
})();
