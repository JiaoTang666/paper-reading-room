'use strict';
(()=>{
 const frame=$('#pdfFrame'),reader=$('#reader'),bar=$('.reader-controls');
 const icons={
  nav:'M3 4h18v16H3z M9 4v16 M13 9h5m-5 5h4',
  back:'M20 12H4m7-7-7 7 7 7',forward:'M4 12h16m-7-7 7 7-7 7',
  prev:'M6 15l6-6 6 6',next:'M6 9l6 6 6-6',minus:'M5 12h14',plus:'M5 12h14m-7-7v14',
  close:'M6 6l12 12M6 18 18 6',pin:'M8 3h8m-7 0v7l-4 5h14l-4-5V3m-3 12v6',
  search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0m-2 5 6 6',
  more:'M4 12h.5m7.25 0h.5m7.25 0h.5',layout:'M3 4h18v16H3z M9 4v16 M15 4v16',
  run:'M5 12h14m-6-6 6 6-6 6',fold:'M9 6l6 6-6 6',mark:'M6 3h12v18l-6-4-6 4z'
 };
 function icon(btn,key,title,label=''){
  btn.type='button';btn.title=title;btn.setAttribute('aria-label',title);
  btn.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true" stroke="currentColor" stroke-width="'+(key==='more'?3.4:1.75)+'" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[key]+'"/></svg>';
  if(label){const span=document.createElement('span');span.textContent=label;btn.append(span)}
  return btn;
 }
 function button(id,key,title,action,label){
  const b=icon(document.createElement('button'),key,title,label);
  if(id)b.id=id;b.onclick=action;return b;
 }
 function group(...nodes){
  const g=document.createElement('div');g.className='flow-group';g.append(...nodes);return g;
 }
 const title=$('.reader-head h2'),header=$('.reader-head');
 const nav=button('flowNav','nav','目录、搜索和书签',()=>drawer.hidden?openTab(tab):hide(),'导航');
 nav.setAttribute('aria-controls','flowDrawer');nav.setAttribute('aria-expanded','false');
 const back=button('flowBack','back','返回原处 · Alt + ←',()=>pdfFlow.travel(true));
 const forward=button('flowForward','forward','前进 · Alt + →',()=>pdfFlow.travel(false));
 back.disabled=forward.disabled=true;
 const page=$('#pdfPage'),pager=group(icon($('#prevPage'),'prev','上一页'),page,$('#pageCount'),icon($('#nextPage'),'next','下一页'));
 page.title='输入页码并按 Enter 跳转';page.min=1;page.addEventListener('focus',()=>page.select());
 page.addEventListener('blur',()=>{if(readingDocument)page.value=readingPage});
 const fit=$('#zoomFit');fit.textContent='';fit.append($('#zoomLevel'));fit.title='恢复适宽 · Ctrl + 0';fit.setAttribute('aria-label','恢复适宽');
 const zoom=group(icon($('#zoomOut'),'minus','缩小 · Ctrl + −'),fit,icon($('#zoomIn'),'plus','放大 · Ctrl + +'));
 const more=$('.flow-more'),layout=$('.flow-layout');
 icon(more.querySelector('.tool-group-trigger'),'more','更多工具');
 icon(layout.querySelector('.tool-group-trigger'),'layout','阅读布局与翻页方式','布局');
 header.insertBefore(layout,header.querySelector('.appearance-control'));
 icon($('#closeReader'),'close','关闭阅读器');
 const search=button('flowFind','search','查找 · Ctrl + F',()=>openTab('search'));
 $('#gotoPage').hidden=true;bar.after($('#pdfFile'),$('#gotoPage'));
 bar.replaceChildren(group(nav,search),group(back,forward),pager,zoom,more);
 const percent=document.createElement('span');percent.id='flowPercent';percent.title='阅读进度';
 const progress=document.createElement('div');progress.className='flow-progress';progress.innerHTML='<i></i>';
 bar.after(progress);header.querySelector('div').append(percent);
 const choose=document.createElement('button');choose.type='button';choose.className='secondary';choose.textContent='选择本地 PDF';
 choose.onclick=()=>$('#pdfFile').click();$('#pdfEmpty').append(choose);
 const stage=document.createElement('div');stage.className='flow-stage';frame.before(stage);stage.append(frame);
 const scan=document.createElement('span');scan.className='flow-scan';scan.textContent='本页没有可选文字，扫描件需先进行 OCR';scan.hidden=true;stage.append(scan);
 function updateScan(){
  const s=pdfFlow.record(readingPage);
  scan.hidden=!s?.el.dataset.ready||s.el.dataset.ready==='canvas'||!!s.content?.items.some(item=>item.str?.trim());
 }
 frame.addEventListener('paper-paint',e=>{if(e.detail.n===readingPage)updateScan()});
 const drawer=document.createElement('section');drawer.id='flowDrawer';drawer.hidden=true;drawer.setAttribute('aria-label','论文导航');
 drawer.innerHTML='<div class="flow-tabs"><button type="button" data-flow="outline">目录</button><button type="button" data-flow="search">搜索</button><button type="button" data-flow="bookmarks">书签</button></div>'+
  '<div id="flowOutline"><p id="flowOutlineStatus"></p><div id="flowTree"></div></div>';
 stage.prepend(drawer);
 const tabs=drawer.querySelector('.flow-tabs'),tree=$('#flowTree'),status=$('#flowOutlineStatus');
 const pin=button('flowPin','pin','固定在左侧',()=>{pinned=!pinned;dock()});
 tabs.append(pin,button('flowHide','close','关闭导航',()=>hide()));
 const panes={outline:$('#flowOutline'),search:$('#pdfSearch'),bookmarks:$('#pdfBookmarks')};
 drawer.append(panes.search,panes.bookmarks);
 icon($('#pdfSearchRun'),'run','搜索或跳到下一处');icon($('#pdfSearchClear'),'close','清空搜索');
 const match=group(button('','prev','上一处',()=>paperFind.step(-1)),document.createElement('span'),
  button('','next','下一处',()=>paperFind.step(1)),button('','close','退出查找',()=>paperFind.reset()));
 match.id='flowMatch';match.querySelector('span').id='flowCount';match.hidden=true;stage.append(match);
 let tab='outline',pinned=false,treeDoc=null,entries=[],last=null;
 function dock(){
  const allowed=stage.clientWidth>=884;
  if(!allowed)pinned=false;
  pin.disabled=!allowed;pin.title=allowed?(pinned?'取消固定':'固定在左侧'):'加宽原文栏后可固定，保留至少 600 像素阅读宽度';
  pin.setAttribute('aria-label',pin.title);pin.setAttribute('aria-pressed',String(pinned));
  stage.classList.toggle('docked',!drawer.hidden&&pinned);
 }
 new ResizeObserver(dock).observe(stage);
 function hide(){
  if(drawer.hidden)return;
  drawer.hidden=true;nav.setAttribute('aria-expanded','false');dock();
  frame.focus({preventScroll:true});
 }
 function picked(){if(!pinned)hide()}
 function openTab(key){
  if(!readingDocument){toast('请先打开 PDF');return}
  tab=key;drawer.hidden=false;nav.setAttribute('aria-expanded','true');
  for(const [k,pane] of Object.entries(panes)){
   pane.hidden=k!==key;if(k===key&&k!=='outline')pane.open=true;
   tabs.querySelector('[data-flow="'+k+'"]').setAttribute('aria-pressed',String(k===key));
  }
  dock();
  if(key==='search'){$('#pdfSearchInput').focus();$('#pdfSearchInput').select()}
  if(key==='outline'){loadOutline();currentChapter()}
  if(key==='bookmarks')renderPdfBookmarks();
 }
 window.readerNav={openTab,picked};
 tabs.querySelectorAll('[data-flow]').forEach(b=>b.onclick=()=>openTab(b.dataset.flow));
 document.addEventListener('pointerdown',e=>{
  if(!drawer.hidden&&!drawer.contains(e.target)&&!bar.contains(e.target)&&!match.contains(e.target))picked();
 });
 function currentChapter(){
  if(drawer.hidden||tab!=='outline'||!entries.length)return;
  const pos=pdfFlow.position(),slot=pos&&pdfFlow.record(pos.page);if(!slot)return;
  const y=pos.y+frame.clientHeight*.3/Math.max(1,slot.el.offsetHeight);
  let best=null;
  for(const e of entries){
   if(e.point.page<pos.page||e.point.page===pos.page&&e.point.y<=y)best=e;
  }
  best=best||entries[0];if(best===last)return;
  last?.btn.removeAttribute('aria-current');last=best;best.btn.setAttribute('aria-current','location');
  for(let parent=best.parent;parent;parent=parent.parent)parent.expand(true);
  if(!tree.matches(':hover')&&best.btn.offsetTop>0)tree.scrollTop=best.btn.offsetTop-tree.clientHeight*.35;
 }
 function renderTree(items){
  tree.replaceChildren();entries=[];last=null;const parents=[];
  for(const e of items){
   const level=Math.min(e.level,parents.length,5);
   parents.length=level;const parent=e.parent=parents.at(-1);
   const row=document.createElement('div'),children=document.createElement('div');
   row.className='flow-row';row.style.paddingLeft=(level*12)+'px';
   const fold=button('','fold','展开或收起章节',()=>e.expand(children.hidden));
   fold.style.visibility='hidden';e.fold=fold;
   e.expand=on=>{children.hidden=!on;fold.setAttribute('aria-expanded',String(on))};e.expand(true);
   if(parent)parent.fold.style.visibility='visible';
   const btn=e.btn=document.createElement('button'),num=document.createElement('small');
   btn.type='button';btn.textContent=e.title;btn.title=e.title;num.textContent=e.point.page;
   btn.append(num);btn.onclick=()=>{picked();pdfFlow.jump(e.point.page,{point:e.point})};
   row.append(fold,btn);(parent?.children||tree).append(row,children);
   e.children=children;parents.push(e);entries.push(e);
  }
  currentChapter();
 }
 async function loadOutline(){
  const doc=readingDocument;if(!doc||treeDoc===doc)return;
  treeDoc=doc;status.textContent='正在读取目录…';const list=[];
  async function visit(nodes,level){
   for(const item of nodes||[]){
    if(treeDoc!==doc)return;
    try{
     const point=await pdfFlow.destination(item.dest,doc);
     if(point&&item.title)list.push({title:item.title,point,level});
    }catch{}
    if(item.items?.length)await visit(item.items,level+1);
   }
  }
  try{await visit(await doc.getOutline(),0)}catch{}
  const native=!!list.length;
  if(!native){
   for(let n=1;n<=doc.numPages;n++){
    if(treeDoc!==doc)return;
    status.textContent='本地识别章节 · '+n+' / '+doc.numPages;
    try{
     const page=await doc.getPage(n),c=await page.getTextContent();
     list.push(...PdfTextIndex.headings(c.items,n,page.getViewport({scale:1})));
    }catch{}
    if(n%4===0)await new Promise(r=>setTimeout(r,0));
   }
  }
  if(treeDoc!==doc)return;
  if(!list.length){
   status.textContent='没有识别到章节，按页浏览';
   for(let n=1;n<=doc.numPages;n++)list.push({title:'第 '+n+' 页',level:0,point:{page:n,y:0}});
  }else status.textContent=(native?'PDF 目录':'自动识别 · 请核对')+' · '+list.length+' 项';
  renderTree(list);
 }
 const switchMode=$('#flowMode');
 function modeLabel(){
  switchMode.textContent=pdfFlow.continuous?'连续滚动':'单页阅读';
  switchMode.setAttribute('aria-pressed',String(pdfFlow.continuous));
  switchMode.title=pdfFlow.continuous?'切换为单页阅读':'切换为连续滚动';
 }
 modeLabel();
 switchMode.onclick=()=>{pdfFlow.mode(!pdfFlow.continuous);modeLabel()};
 frame.addEventListener('paper-position',e=>{
  const {page,total,back:b,forward:f}=e.detail;back.disabled=!b;forward.disabled=!f;
  const amount=pdfFlow.continuous&&frame.scrollHeight>frame.clientHeight?frame.scrollTop/(frame.scrollHeight-frame.clientHeight):page/total;
  percent.textContent=Math.round(amount*100)+'%';progress.firstChild.style.width=percent.textContent;
  currentChapter();modeLabel();updateScan();
 });
 frame.addEventListener('paper-start',e=>{
  title.textContent=getPaper()?.title||getPaper()?.pdfName||'边读边记';title.title=$('#pdfStatus').textContent;
  reader.classList.add('flow-ready');page.max=e.detail.numPages;
 });
 frame.addEventListener('paper-clear',()=>{
  scan.hidden=true;treeDoc=null;entries=[];tree.replaceChildren();last=null;pinned=false;tab='outline';hide();
  title.textContent='边读边记';title.title='';percent.textContent='';progress.firstChild.style.width='0';
  reader.classList.remove('flow-ready');back.disabled=forward.disabled=true;
 });
 document.addEventListener('keydown',e=>{
  if(e.defaultPrevented||!readingDocument||e.isComposing||document.querySelector('dialog[open]'))return;
  const edit=e.target.closest('input,textarea,select,[contenteditable=true]');
  const ctrl=e.ctrlKey||e.metaKey,k=e.key;
  if(k==='Escape'){
   if(!drawer.hidden){e.preventDefault();hide();if(tab==='search')paperFind.reset()}
   else if(paperFind.count){e.preventDefault();paperFind.reset()}
   return;
  }
  if(ctrl&&k.toLowerCase()==='f'&&(!edit||edit===page||edit===$('#pdfSearchInput'))){
   e.preventDefault();openTab('search');return;
  }
  if(edit||e.target.closest('[role=separator]'))return;
  if(e.altKey&&['ArrowLeft','ArrowRight'].includes(k)){e.preventDefault();pdfFlow.travel(k==='ArrowLeft')}
  else if(ctrl&&['+','=','-','0'].includes(k)){e.preventDefault();updateZoom(k==='0'?1:readingZoom+(k==='-'?-.2:.2))}
  else if(k==='F3'||(k==='Enter'&&paperFind.count&&!e.target.closest('button,a,[role=link]'))){e.preventDefault();paperFind.step(e.shiftKey?-1:1)}
  else if(['PageUp','PageDown'].includes(k)){
   e.preventDefault();const dir=k==='PageUp'?-1:1;
   if(pdfFlow.continuous)frame.scrollBy(0,dir*frame.clientHeight*.9);
   else pdfFlow.jump(readingPage+dir,{history:false});
  }else if(['ArrowLeft','ArrowRight'].includes(k)&&!e.shiftKey&&frame.scrollWidth<=frame.clientWidth){
   e.preventDefault();pdfFlow.jump(readingPage+(k==='ArrowLeft'?-1:1),{history:false});
  }
 });
})();
