'use strict';
// The scroll container owns one placeholder per page. Only a small window owns canvases.
const pdfFlow=(()=>{
 const frame=$('#pdfFrame'), previous=[], next=[];
 let doc=null, pages=[], active=new Set(), serial=0, raf=0, resizeTimer, lastWidth=0, lastHeight=0;
 let continuous=true, flash=null, flashTimer, navigating=false;
 const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
 const changed=(type,detail)=>frame.dispatchEvent(new CustomEvent('paper-'+type,{detail}));
 const record=n=>pages[n-1];
 const viewWidth=()=>Math.max(120,frame.clientWidth-22);
 function currentPage(){
  if(!continuous)return readingPage;
  if(frame.scrollTop>0&&frame.scrollTop+frame.clientHeight>=frame.scrollHeight-1)return pages.length;
  const y=frame.scrollTop+frame.clientHeight*.25;
  let lo=0,hi=pages.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(pages[mid].el.offsetTop<=y)lo=mid+1;else hi=mid}
  return Math.max(1,lo);
 }
 function position(){
  if(!doc||!pages.length)return null;
  const page=currentPage(),el=record(page).el;
  return {page,y:(frame.scrollTop-el.offsetTop)/Math.max(1,el.offsetHeight),
          x:frame.scrollLeft/Math.max(1,el.offsetWidth)};
 }
 function restore(pos){
  const el=record(pos.page)?.el;if(!el)return;
  frame.scrollTop=el.offsetTop+pos.y*el.offsetHeight;
  frame.scrollLeft=(pos.x||0)*el.offsetWidth;
 }
 function size(slot,width=viewWidth()){
  const scale=clamp(width/slot.base.width*readingZoom,.12,5);
  slot.scale=scale;
  slot.el.style.width=slot.base.width*scale+'px';
  slot.el.style.height=slot.base.height*scale+'px';
  slot.el.style.setProperty('--scale-factor',scale);
 }
 function release(s){
  s.ticket++;s.task?.cancel();s.textTask?.cancel();s.task=s.textTask=s.loading=null;
  s.el.querySelector('canvas')?.setAttribute('width','0');
  s.el.replaceChildren();s.el.removeAttribute('data-ready');
  s.divs=null;s.content=null;s.viewport=null;active.delete(s);
 }
 function mark(el,rect,cls){
  const [x,y,w,h]=rect,m=document.createElement('span');m.className=cls;
  Object.assign(m.style,{left:x*100+'%',top:y*100+'%',width:w*100+'%',height:h*100+'%'});
  el.append(m);return m;
 }
 function paintFlash(s){
  s.el.querySelectorAll('.pdf-source-highlight').forEach(x=>x.remove());
  for(const seg of flash||[])if(seg.page===s.n)for(const rect of seg.rects)mark(s.el,rect,'pdf-source-highlight');
 }
 function highlight(segments){
  clearTimeout(flashTimer);flash=segments;active.forEach(paintFlash);
  flashTimer=setTimeout(()=>{flash=null;active.forEach(paintFlash)},8000);
 }
 async function destination(dest,owner){
  const d=typeof dest==='string'?await owner.getDestination(dest):dest;
  if(!Array.isArray(d)||!d[1]||doc!==owner)return null;
  const n=(Number.isInteger(d[0])?d[0]:await owner.getPageIndex(d[0]))+1;
  if(doc!==owner||n<1||n>owner.numPages)return null;
  const p=await owner.getPage(n),v=p.getViewport({scale:1});
  const kind=d[1].name,top=kind==='XYZ'?d[3]:kind==='FitR'?d[5]:['FitH','FitBH'].includes(kind)?d[2]:null;
  const left=kind==='XYZ'||kind==='FitR'?d[2]:null;
  const [x,y]=v.convertToViewportPoint(Number.isFinite(left)?left:p.view[0],Number.isFinite(top)?top:p.view[3]);
  return {page:n,y:Number.isFinite(top)?clamp(y/v.height,0,1):0,x:Number.isFinite(left)?clamp(x/v.width,0,1):0};
 }
 async function follow(dest){
  const owner=doc,rev=serial;
  try{
   const target=await destination(dest,owner);
   if(doc!==owner||rev!==serial)return;
   if(target)return jump(target.page,{point:target});
  }catch{}
  if(doc===owner)toast('此处没有可用的文内目标');
 }
 async function links(s,page,ticket){
  const items=await page.getAnnotations({intent:'display'});
  if(ticket!==s.ticket)return;
  for(const item of items){
   if(item.subtype!=='Link'||!item.dest||!item.rect)continue;
   const v=s.viewport,[x,y,x1,y1]=v.convertToViewportRectangle(item.rect);
   const a=mark(s.el,[Math.min(x,x1)/v.width,Math.min(y,y1)/v.height,Math.abs(x1-x)/v.width,Math.abs(y1-y)/v.height],'paper-link');
   a.setAttribute('role','link');a.tabIndex=0;a.title='跳到文内引用';a.setAttribute('aria-label',a.title);
   a.onclick=()=>{if(!getPdfSelection())follow(item.dest)};
   a.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();follow(item.dest)}};
  }
 }
 function paint(s){
  if(s.loading)return s.loading;
  const ticket=++s.ticket,owner=doc;
  active.add(s);
  s.loading=(async()=>{
   try{
    const page=await owner.getPage(s.n);
    if(ticket!==s.ticket)return false;
    const base=page.getViewport({scale:1});
    if(base.width!==s.base.width||base.height!==s.base.height){
     const pos=position();s.base=base;size(s);restore(pos);requestUpdate();
    }
    const v=s.viewport=page.getViewport({scale:s.scale});
    const canvas=document.createElement('canvas'),layer=document.createElement('div');
    layer.className='textLayer';canvas.setAttribute('aria-hidden','true');
    const dpr=Math.min(devicePixelRatio,Math.sqrt(10000000/(v.width*v.height)),8192/v.height,8192/v.width);
    canvas.width=Math.ceil(v.width*dpr);canvas.height=Math.ceil(v.height*dpr);
    canvas.style.width=v.width+'px';canvas.style.height=v.height+'px';
    s.el.replaceChildren(canvas,layer);
    s.task=page.render({canvasContext:canvas.getContext('2d'),viewport:v,transform:[dpr,0,0,dpr,0,0]});
    await s.task.promise;if(ticket!==s.ticket)return false;
    s.task=null;s.el.dataset.ready='canvas';
    const content=await page.getTextContent();if(ticket!==s.ticket)return false;
    s.content=content;s.divs=[];
    s.textTask=pdfjsLib.renderTextLayer({textContentSource:content,container:layer,viewport:v,textDivs:s.divs});
    await s.textTask.promise;if(ticket!==s.ticket)return false;
    s.textTask=null;s.el.dataset.ready='true';
    paintFlash(s);changed('paint',s);links(s,page,ticket).catch(()=>{});
    return true;
   }catch(error){
    if(ticket!==s.ticket)return false;
    if(s.el.dataset.ready==='canvas'){
     s.el.dataset.ready='image';changed('paint',s);paintFlash(s);return true;
    }
    const retry=document.createElement('button');retry.type='button';retry.className='flow-retry';retry.textContent='第 '+s.n+' 页加载失败 · 重试';
    retry.onclick=()=>{release(s);paint(s)};s.el.replaceChildren(retry);return false;
   }
  })();
  return s.loading;
 }
 function refresh(){
  if(!doc||!pages.length)return;
  const page=currentPage(),updated=page!==Number($('#pdfPage').value)||page!==readingPage;
  readingPage=page;
  const p=getPaper();if(p&&p.id===pdfOwner)p.pdfPage=page;
  if(document.activeElement!==$('#pdfPage'))$('#pdfPage').value=page;
  $('#pageCount').textContent='/ '+doc.numPages;
  $('#prevPage').disabled=page===1;$('#nextPage').disabled=page===doc.numPages;
  let start=page,end=page;
  if(continuous){
   while(start>1&&record(start-1).el.offsetTop+record(start-1).el.offsetHeight>frame.scrollTop)start--;
   while(end<pages.length&&record(end+1).el.offsetTop<frame.scrollTop+frame.clientHeight)end++;
   start=Math.max(1,start-2);end=Math.min(pages.length,end+2);
  }
  for(const s of active)if(s.n<start||s.n>end)release(s);
  paint(record(page));
  for(let i=start;i<=end;i++)paint(record(i));
  if(updated&&typeof renderPdfBookmarks==='function'&&!$('#bookmarkList').contains(document.activeElement))renderPdfBookmarks();
  changed('position',{page,total:doc.numPages,continuous,back:!!previous.length,forward:!!next.length});
 }
 function requestUpdate(){
  if(!raf)raf=requestAnimationFrame(()=>{raf=0;refresh()});
 }
 function setVisible(n){
  if(!continuous){const old=record(readingPage);if(old&&old.n!==n)old.el.hidden=true;record(n).el.hidden=false;readingPage=n}
 }
 function focusPoint(n,point){
  const el=record(n).el;
  frame.scrollTop=Math.max(0,el.offsetTop+(point.y||0)*el.offsetHeight-Math.min(frame.clientHeight*.2,el.offsetHeight*.22));
  frame.scrollLeft=Math.max(0,el.offsetLeft+(point.x||0)*el.offsetWidth-frame.clientWidth*.18);
 }
 function remember(){
  const old=position();if(!old)return;
  const last=previous.at(-1);
  if(!last||last.page!==old.page||Math.abs(last.x-old.x)>.001||Math.abs(last.y-old.y)>.001)previous.push(old);
  if(previous.length>80)previous.shift();
  next.length=0;
 }
 async function jump(number,{point=null,history=true,resume=null}={}){
  if(!doc||!pages.length)return false;
  const n=clamp(Math.floor(Number(number)||1),1,doc.numPages),rev=++serial;
  if(flash){clearTimeout(flashTimer);flash=null;active.forEach(paintFlash)}
  if(history)remember();
  navigating=true;hideSelectionTools();setVisible(n);
  const s=record(n);
  function move(){
   if(resume&&Number.isFinite(resume.y))restore({...resume,page:n});
   else if(resume){frame.scrollTop=s.el.offsetTop-10+resume.scrollRatio*Math.max(0,s.el.offsetHeight+20-frame.clientHeight);frame.scrollLeft=0}
   else if(point)focusPoint(n,point);
   else {frame.scrollTop=s.el.offsetTop-10;frame.scrollLeft=0}
  }
  move();refresh();navigating=false;
  const start=frame.scrollTop;
  let ok=await paint(s);
  if(rev!==serial||!doc)return false;
  if(!ok&&active.has(s)&&s.loading)ok=await s.loading;
  if(!ok||rev!==serial||!doc)return false;
  if(Math.abs(frame.scrollTop-start)<=1)move();
  refresh();return true;
 }
 function travel(back){
  const from=back?previous:next,to=back?next:previous;
  if(!doc||!from.length)return;
  const target=from.pop();to.push(position());return jump(target.page,{history:false,resume:target});
 }
 function resize(force=false){
  if(!doc||!pages.length||!frame.clientWidth||navigating)return;
  const width=viewWidth(),height=frame.clientHeight;
  if(!force&&width===lastWidth&&height===lastHeight)return;
  const pos=position();
  if(force||width!==lastWidth){
   for(const s of active)release(s);
   for(const s of pages)size(s,width);
  }
  lastWidth=width;lastHeight=height;
  restore(pos);refresh();
 }
 function mode(value){
  if(value===continuous)return;
  const old=position();continuous=value;
  try{(window.PAPER_DESKTOP?libraryStorage:localStorage).setItem('paper-flow-mode',value?'continuous':'single')}catch{}
  if(!old)return;
  for(const s of pages)s.el.hidden=!continuous&&s.n!==old.page;
  readingPage=old.page;restore(old);refresh();
 }
 function clear(){
  serial++;doc=null;clearTimeout(flashTimer);flash=null;clearTimeout(resizeTimer);
  cancelAnimationFrame(raf);raf=0;navigating=false;
  for(const s of active)release(s);
  pages=[];previous.length=next.length=0;frame.replaceChildren();changed('clear');
 }
 async function init(owner,resume){
  clear();const rev=serial;
  const page=await owner.getPage(resume.page);
  if(rev!==serial||owner!==readingDocument)return false;
  const base=page.getViewport({scale:1});
  doc=owner;readingPage=resume.page;
  const all=document.createDocumentFragment(),width=viewWidth();
  for(let n=1;n<=doc.numPages;n++){
   const el=document.createElement('div');el.className='pdf-page';el.dataset.page=n;el.hidden=!continuous&&n!==readingPage;
   el.setAttribute('role','group');el.setAttribute('aria-label','第 '+n+' 页');
   const s={el,n,base,ticket:0};size(s,width);pages.push(s);all.append(el);
  }
  frame.append(all);lastWidth=viewWidth();lastHeight=frame.clientHeight;
  changed('start',owner);
  return jump(resume.page,{resume,history:false});
 }
 try{continuous=(window.PAPER_DESKTOP?libraryStorage:localStorage).getItem('paper-flow-mode')!=='single'}catch{}
 frame.addEventListener('scroll',requestUpdate,{passive:true});
 new ResizeObserver(()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>resize(),100)}).observe(frame);
 return {init,clear,position,record,active,jump,travel,resize,mode,follow,destination,mark,highlight,focusPoint,
  get continuous(){return continuous},get revision(){return serial}};
})();
