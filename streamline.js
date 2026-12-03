'use strict';
// Reorganize existing controls without changing their event handlers or stored fields.
(()=>{
 const editor=document.querySelector('#editor');
 const metadataGrid=editor.querySelector('[data-pane="info"] .grid');
 const metadataNames=['topics','identifier','affiliations','impactFactor','readDate','rating','url','code'];
 const advanced=document.createElement('details');advanced.className='advanced-metadata';
 const advancedSummary=document.createElement('summary');advancedSummary.textContent='更多论文信息';advanced.append(advancedSummary);
 const advancedGrid=document.createElement('div');advancedGrid.className='grid';advanced.append(advancedGrid);
 metadataGrid.after(advanced);
 for(const name of metadataNames){const label=editor.elements[name]?.closest('.field');if(label)advancedGrid.append(label)}

 const structured=document.querySelector('.structured-notes');
 const structuredSummary=structured?.querySelector('summary');
 const ideaTab=document.querySelector('[data-tab="ideas"]');
 function countFilled(container){return [...container.querySelectorAll('textarea,input,select')].filter(el=>String(el.value||'').trim()).length}
 function updateSectionHints(){
  const metadataCount=countFilled(advanced),noteCount=structured?countFilled(structured):0;
  advancedSummary.textContent='更多论文信息'+(metadataCount?' · 已填写 '+metadataCount+' 项':'');
  if(structuredSummary)structuredSummary.textContent='结构化阅读笔记'+(noteCount?' · 已填写 '+noteCount+' 项':'');
  const p=typeof getPaper==='function'?getPaper():null;
  const ideaCount=['limits','ideas','next'].filter(name=>String(editor.elements[name]?.value||'').trim()).length+(Array.isArray(p?.relations)?p.relations.length:0);
  if(ideaTab)ideaTab.textContent='思考与启发'+(ideaCount?' · '+ideaCount:'');
 }
 const openBeforeStreamline=open;
 open=function(id){openBeforeStreamline(id);advanced.open=false;if(structured)structured.open=false;updateSectionHints()};
 editor.addEventListener('input',updateSectionHints);
 editor.addEventListener('change',updateSectionHints);
 document.querySelector('#addRelation')?.addEventListener('click',()=>requestAnimationFrame(updateSectionHints));
 document.querySelector('#relationList')?.addEventListener('click',()=>requestAnimationFrame(updateSectionHints));
 updateSectionHints();

 const groups=[];let lastOpen=null;
 function makeGroup(title,nodes,extraClass=''){
  const root=document.createElement('div');root.className='tool-group '+extraClass;
  const trigger=document.createElement('button');trigger.type='button';trigger.className='tool-group-trigger';trigger.textContent=title;
  trigger.setAttribute('aria-expanded','false');
  const panel=document.createElement('div');panel.className='tool-group-panel';panel.hidden=true;
  panel.id='tool-group-panel-'+(groups.length+1);trigger.setAttribute('aria-controls',panel.id);
  const content=document.createElement('div');content.className='tool-group-content';
  for(const node of nodes)if(node)content.append(node);
  panel.append(content);root.append(trigger,panel);
  let pinned=false,hovering=false,delay=0,suppressFocus=false;
  function close(){clearTimeout(delay);pinned=false;panel.hidden=true;trigger.setAttribute('aria-expanded','false');if(lastOpen===group)lastOpen=null}
  function position(){
   panel.style.transform='';panel.style.maxWidth='';
   const margin=8;let left=0,right=innerWidth;
   for(let parent=root.parentElement;parent;parent=parent.parentElement){
    const overflow=getComputedStyle(parent).overflowX;
    if(['hidden','clip','auto','scroll'].includes(overflow)){const bounds=parent.getBoundingClientRect();left=Math.max(left,bounds.left);right=Math.min(right,bounds.right)}
   }
   panel.style.maxWidth=Math.max(0,right-left-2*margin)+'px';
   const box=panel.getBoundingClientRect();
   const shift=box.right>right-margin?right-margin-box.right:box.left<left+margin?left+margin-box.left:0;
   if(shift)panel.style.transform='translateX('+Math.round(shift)+'px)';
  }
  function show(){
   clearTimeout(delay);for(const other of groups)if(other!==group)other.close();
   panel.hidden=false;trigger.setAttribute('aria-expanded','true');lastOpen=group;requestAnimationFrame(position);
  }
  const group={root,trigger,panel,close};groups.push(group);
  root.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'&&matchMedia('(hover: hover)').matches){hovering=true;show()}});
  root.addEventListener('pointerleave',event=>{if(event.pointerType!=='mouse')return;hovering=false;clearTimeout(delay);delay=setTimeout(()=>{if(!pinned&&!root.contains(document.activeElement))close()},220)});
  root.addEventListener('focusin',()=>{if(!suppressFocus)show()});
  root.addEventListener('focusout',()=>{clearTimeout(delay);delay=setTimeout(()=>{if(!root.contains(document.activeElement)&&!hovering)close()},0)});
  trigger.addEventListener('click',()=>{if(pinned){close();suppressFocus=true;trigger.focus();suppressFocus=false}else{pinned=true;show()}});
  group.restoreFocus=()=>{close();suppressFocus=true;trigger.focus();suppressFocus=false};
  return root;
 }
 document.addEventListener('pointerdown',event=>{for(const group of groups)if(!group.root.contains(event.target))group.close()});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&lastOpen&&lastOpen.root.contains(event.target)){event.preventDefault();event.stopPropagation();lastOpen.restoreFocus()}});
 window.addEventListener('resize',()=>{for(const group of groups)group.close()});

 const controls=document.querySelector('.reader-controls');
 const byId=id=>document.getElementById(id);
 const pageLabel=byId('pdfPage')?.closest('label');
 const pageGroup=makeGroup('页码与缩放',[pageLabel,byId('gotoPage'),byId('zoomOut'),byId('zoomFit'),byId('zoomLevel'),byId('zoomIn')],'tool-group-pages');
 const searchGroup=makeGroup('查找与书签',[byId('pdfSearch'),byId('pdfBookmarks'),byId('bookmarkPage')],'tool-group-search');
 const moreGroup=makeGroup('更多工具',[byId('evidenceReaderOpen')]);
 controls.querySelector('.reader-more')?.remove();
 controls.append(pageGroup,searchGroup,moreGroup);
 const detailActions=document.querySelector('.detail-actions');
 const paperGroup=makeGroup('论文操作',[byId('openPaper'),byId('openCode'),byId('lookupDoi'),byId('extractPaperInfo'),byId('exportNote'),byId('deleteBtn')],'tool-group-paper');
 detailActions.append(paperGroup);
 document.documentElement.classList.add('streamlined');
})();
