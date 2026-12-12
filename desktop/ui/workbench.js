'use strict';
// Home and reader share the existing library, editor and PDF session.
(()=>{
 const workspace=$('#workspace'),library=$('.library'),list=$('#list');
 const detail=workspace.querySelector('.detail'),translation=$('#aiDialog'),reader=$('#reader'),frame=$('#pdfFrame');
 const viewport=matchMedia('(min-width: 1101px)');
 const isReading=()=>workspace.classList.contains('reading-mode');
 const symbol=(id)=>'<svg aria-hidden="true"><use href="#'+id+'"></use></svg>';
 function control(text,action,kind='secondary'){
  const button=document.createElement('button');button.type='button';button.className=kind;
  button.textContent=text;button.onclick=action;return button;
 }
 function dialog(id,title){
  const element=document.createElement('dialog');element.id=id;element.className='wb-dialog';
  element.setAttribute('aria-labelledby',id+'Title');
  const header=document.createElement('header'),heading=document.createElement('h2');
  heading.textContent=title;heading.id=id+'Title';
  const close=control('×',()=>element.close(),'icon-button');
  close.setAttribute('aria-label','关闭'+title);
  header.append(heading,close);element.append(header);
  const content=document.createElement('div');content.className='wb-dialog-content';element.append(content);
  document.body.append(element);
  return {element,content,heading};
 }

 // Library header, continue card and a compact empty state.
 const topbar=$('.topbar'),actions=$('.top-actions');
 const brand=$('.brand');topbar.prepend(brand);
 const importPdf=$('#newPdfButton'),addEntry=$('#newBtn');
 importPdf.className='primary';importPdf.lastChild.nodeValue='导入 PDF';
 addEntry.className='secondary';addEntry.lastChild.nodeValue='添加条目';
 const navigation=$('.sidebar nav');navigation.className='wb-library-nav';
 navigation.setAttribute('aria-label','书架分类');
 const libraryHead=library.querySelector('.section-head');
 libraryHead.append(navigation);
 const shelfTools=document.createElement('div');shelfTools.className='wb-shelf-tools';
 const searchGroup=library.querySelector('.search-wrap');
 searchGroup.before(shelfTools);
 shelfTools.append(searchGroup,library.querySelector('.filter-row'),library.querySelector('.topic-filter'));
 const resume=document.createElement('section');resume.className='wb-resume';resume.hidden=true;
 resume.setAttribute('aria-label','继续阅读');
 resume.innerHTML='<div class="wb-resume-icon">'+symbol('book')+'</div>'+
  '<div class="wb-resume-content"><span class="wb-label">上次阅读</span><h1></h1><p></p></div>';
 const resumeHeading=resume.querySelector('h1'),resumeMeta=resume.querySelector('p');
 let latest=null,shelf=null;
 const resumeAction=control('继续阅读',()=>{if(latest)void startPaper(latest.id)},'primary');
 resume.append(resumeAction);workspace.before(resume);
 const empty=document.createElement('section');empty.className='wb-empty';empty.hidden=true;
 empty.innerHTML=symbol('book')+'<h1>你的书架还是空的</h1>';
 const emptyActions=document.createElement('div');emptyActions.className='wb-empty-actions';
 emptyActions.append(control('导入 PDF',()=>$('#newPdfFile').click(),'primary'),
  control('添加论文条目',newRecord));
 empty.append(emptyActions);workspace.before(empty);

 const inspector=dialog('paperDetails','论文信息'),editorHome=document.createComment('paper editor');
 form.before(editorHome);
 function homeEditor(){if(form.parentElement!==detail)editorHome.after(form)}
 function showInspector(tab){
  if(isReading()||!getPaper())return;
  if(tab)setTab(tab);
  const activeTab=tab||form.querySelector('.tab[aria-selected="true"]')?.dataset.tab;
  inspector.heading.textContent=({notes:'阅读笔记',ideas:'思考与启发'})[activeTab]||'论文信息';
  inspector.content.append(form);
  if(!inspector.element.open)inspector.element.showModal();
 }
 inspector.element.addEventListener('close',()=>{if(!inspector.element.open)homeEditor()});
 function newRecord(){create();showInspector('info')}
 for(const id of ['newBtn','listNew','welcomeNew'])$('#'+id).onclick=newRecord;
 function openDetails(id,tab){
  if(getPaper()?.id!==id||!inspector.element.open)open(id);
  showInspector(tab);
 }

 function captureShelf(trigger){
  return {view,query:$('#search').value,status:filter,topic,sort:$('#sort').value,
   offset:list.scrollTop,pageY:window.scrollY,
   id:trigger?.closest('[data-id]')?.dataset.id,fromResume:trigger===resumeAction};
 }
 async function startPaper(id,trigger=document.activeElement){
  if(!papers.some(p=>p.id===id))return;
  if(!isReading())shelf=captureShelf(trigger);
  if(selected!==id||view==='highlights')open(id);
  await $('#openReader').onclick();
 }
 function returnToShelf(){
  const previous=shelf;
  if(timer)save();
  closeReader();shelf=null;
  if(!previous)return;
  $('#search').value=previous.query;$('#searchClear').hidden=!previous.query;
  $('#sort').value=previous.sort;filter=previous.status;topic=previous.topic;
  document.querySelectorAll('#filters [data-filter]').forEach(chip=>chip.classList.toggle('active',chip.dataset.filter===filter));
  setView(previous.view);
  requestAnimationFrame(()=>{
   list.scrollTop=previous.offset;window.scrollTo(0,previous.pageY);
   const row=[...list.querySelectorAll('[data-id]')].find(node=>node.dataset.id===previous.id);
   const target=previous.fromResume&&!resume.hidden?resumeAction:row?.querySelector('[data-paper-open]')||$('#search');
   if(target?.offsetParent)target.focus({preventScroll:true});
  });
 }
 function resumeCandidate(){
  let last=null;
  for(const paper of papers){
   if(Number.isFinite(paper.lastReadAt)&&paper.lastReadAt>0&&(!last||paper.lastReadAt>last.lastReadAt))last=paper;
  }
  if(last)return last;
  // Older records carry a PDF position. Updated time is only a fallback for those records.
  return papers.filter(p=>p.readingState&&Number(p.readingState.page)>0)
   .sort((a,b)=>(Number(b.updated)||0)-(Number(a.updated)||0))[0]||null;
 }
 function renderHome(){
  empty.hidden=papers.length>0;
  document.body.classList.toggle('wb-empty-library',!papers.length);
  document.body.dataset.shelfView=view;
  latest=resumeCandidate();
  resume.hidden=!latest||view!=='library';
  if(latest){
   const page=Number(latest.readingState?.page||latest.pdfPage);
   resumeHeading.textContent=latest.title||latest.pdfName||'未命名论文';
   const pdfReady=latest.pdfStored;
   resumeMeta.textContent=(page>0?'第 '+page+' 页':'')+(pdfReady?'':(page>0?' · ':'')+'需要重新关联 PDF');
   resumeAction.textContent=pdfReady?'继续阅读':'重新关联 PDF';
  }
  for(const row of list.querySelectorAll('.paper[data-id]')){
   const heading=row.querySelector('h3');
   if(!heading||row.querySelector('[data-paper-open]'))continue;
   const link=control(heading.textContent,null,'wb-paper-title');link.dataset.paperOpen='';
   heading.replaceChildren(link);row.removeAttribute('role');row.removeAttribute('tabindex');
   const menu=document.createElement('details');menu.className='wb-paper-menu';
   const summary=document.createElement('summary');summary.textContent='⋯';summary.setAttribute('aria-label','论文操作');
   const choices=document.createElement('div');
   const info=control('论文信息',null,'wb-item-action');info.dataset.paperInfo='';
   const notes=control('阅读笔记',null,'wb-item-action');notes.dataset.paperNotes='';
   choices.append(info,notes);menu.append(summary,choices);row.querySelector('.paper-top').append(menu);
   const snippet=row.querySelector('.search-match');
   if(snippet){
    const hit=control('',null,'search-match');hit.dataset.paperHit='';
    hit.replaceChildren(...snippet.childNodes);snippet.replaceWith(hit);
   }
  }
 }
 const renderBefore=render;
 render=function(){const y=list.scrollTop;renderBefore();renderHome();list.scrollTop=y};
 list.onclick=async event=>{
  const row=event.target.closest('.paper[data-id]');if(!row)return;
  const id=row.dataset.id,paper=papers.find(p=>p.id===id);
  if(event.target.closest('[data-paper-info]')){row.querySelector('details').open=false;openDetails(id,'info');return}
  if(event.target.closest('[data-paper-notes]')){row.querySelector('details').open=false;openDetails(id,'notes');return}
  if(event.target.closest('[data-paper-hit]')){
   const query=$('#search').value.trim().toLowerCase();
   const hit=paper&&paperSearchMatch(paper,query);
   shelf=captureShelf(event.target);await openSearchMatch(id);
   if(!isReading()){
    shelf=null;showInspector();
    if(hit?.kind==='card')requestAnimationFrame(()=>{
     $('#cardList').querySelector('[data-index="'+hit.index+'"]')?.scrollIntoView({block:'nearest'});
    });
   }
   return;
  }
  if(!event.target.closest('[data-paper-open]'))return;
  if(paper?.pdfStored||paper?.pdfName||paper?.readingState)await startPaper(id,event.target.closest('button'));
  else openDetails(id,'info');
 };
 list.onkeydown=null;
 for(const type of ['click','keydown'])$('#highlightsList').addEventListener(type,event=>{
  if(event.target.closest('[data-open]')&&(type==='click'||event.key==='Enter'||event.key===' '))showInspector('notes');
 });
 document.addEventListener('pointerdown',event=>{
  for(const menu of list.querySelectorAll('.wb-paper-menu[open]'))if(!menu.contains(event.target))menu.open=false;
 });
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  const menu=event.target.closest('.wb-paper-menu[open]');
  if(menu){menu.open=false;menu.querySelector('summary').focus();event.preventDefault()}
 });

 // Panels use the same nodes in every layout, so their values and selection survive a tab change.
 const deskActions=document.createElement('div');deskActions.className='wb-reader-actions';
 const panelPicker=document.createElement('div');panelPicker.className='wb-panel-picker';
 panelPicker.setAttribute('role','group');panelPicker.setAttribute('aria-label','阅读工具栏');
 let activePanel='notes',overlayOpen=false;
 const noteButton=control('笔记',()=>choosePanel('notes',true),'wb-toggle');
 const translateButton=control('翻译',()=>choosePanel('translation',true),'wb-toggle');
 detail.id='workbenchNotes';noteButton.setAttribute('aria-controls',detail.id);
 translateButton.setAttribute('aria-controls',translation.id);panelPicker.append(noteButton,translateButton);
 function syncPanels(){
  const overlay=!viewport.matches||readingLayout==='paper';
  workspace.dataset.toolPanel=activePanel;workspace.dataset.panelOpen=String(overlayOpen);
  const both=readingLayout==='all'&&viewport.matches;
  const active=(!overlay||overlayOpen);
  noteButton.setAttribute('aria-pressed',String(both||active&&activePanel==='notes'));
  translateButton.setAttribute('aria-pressed',String(both||active&&activePanel==='translation'));
  detail.classList.toggle('wb-active-panel',activePanel==='notes');
  translation.classList.toggle('wb-active-panel',activePanel==='translation');
 }
 function choosePanel(name,reveal=false){
  const overlay=!viewport.matches||readingLayout==='paper';
  const alreadyOpen=overlayOpen&&name===activePanel;
  activePanel=name;
  if(reveal&&overlay){
   overlayOpen=!alreadyOpen;syncPanels();
   if(overlayOpen)focusPanel();
   return;
  }
  overlayOpen=overlayOpen||overlay;syncPanels();
  if(reveal)focusPanel();
 }
 function focusPanel(){
  const panel=activePanel==='translation'?translation:detail;
  panel.focus({preventScroll:true});
 }
 function closePanel(){
  overlayOpen=false;syncPanels();
  (activePanel==='translation'?translateButton:noteButton).focus({preventScroll:true});
 }
 for(const panel of [detail,translation]){
  panel.tabIndex=-1;
  const overlayBar=document.createElement('div');overlayBar.className='wb-overlay-actions';
  overlayBar.setAttribute('role','group');overlayBar.setAttribute('aria-label','侧栏操作');
  const target=panel===detail?'translation':'notes';
  const switchButton=control(target==='translation'?'切换到翻译':'切换到笔记',()=>{
   activePanel=target;syncPanels();focusPanel();
  },'wb-header-button');
  const close=control('关闭侧栏',closePanel,'wb-close-side secondary');
  overlayBar.append(switchButton,close);panel.prepend(overlayBar);
 }
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&isReading()&&overlayOpen&&(!viewport.matches||readingLayout==='paper')&&!document.querySelector('dialog[open]')){
   if(event.defaultPrevented)return;
   event.preventDefault();
   event.stopPropagation();
   closePanel();
  }
 },true);
 viewport.addEventListener('change',()=>{overlayOpen=false;syncPanels()});
 const priorTab=setTab;
 setTab=function(tab){
  priorTab(tab);
  if(isReading()&&(tab==='notes'||tab==='ideas'||tab==='info')&&
    !openingReader){activePanel='notes';if(readingLayout==='paper'||!viewport.matches)overlayOpen=true;syncPanels()}
 };
 const beforeLayout=applyReadingLayout;
 applyReadingLayout=function(layout,savePreference=true){
  beforeLayout(layout,savePreference);
  if(layout==='paper')overlayOpen=false;
  syncPanels();
 };

 const settings=dialog('workbenchSettings','设置'),settingsAppearance=document.createElement('div');
 settingsAppearance.className='wb-settings-line';
 const theme=actions.querySelector('.appearance-control');
 theme.querySelector('span').hidden=false;settingsAppearance.append(theme);
 reader.querySelector('.appearance-control')?.remove();
 const api=$('#aiSettings'),local=$('#localModelChoice').closest('details'),storage=$('.storage-disclosure');
 api.querySelector('summary').textContent='模型 API';
 const notice=$('.ai-notice-disclosure');
 const backupLayout=storage.querySelector('.sidefooter');backupLayout.querySelector('.side-note').hidden=true;
 storage.open=false;
 settings.content.append(settingsAppearance,api,local,notice,storage);
 const backupProgress=$('#fullBackupStatus');
 settings.element.addEventListener('close',()=>{
  if(!settings.element.open&&backupProgress?.parentElement===settings.content)document.body.append(backupProgress);
 });
 function openSettings(section=''){
  if(!settings.element.open)settings.element.showModal();
  if(backupProgress)settings.content.append(backupProgress);
  if(section==='models'){
   api.open=true;api.querySelector('summary').focus();api.scrollIntoView({block:'nearest'});
  }
  if(!aiConfig){
   const hint=$('#aiConfigHint');
   void prepareAiService().then(()=>{
    if(!aiConfig)hint.textContent='当前无法连接本机服务，请确认纸间仍在运行。';
   });
  }
 }
 const homeSettings=control('设置',()=>openSettings(),'wb-header-button');
 actions.append(homeSettings);
 const modelShortcut=control('模型设置',()=>openSettings('models'),'wb-header-button');
 const aiHeader=translation.querySelector('.dialog-head');
 aiHeader.append(modelShortcut);
 const research=dialog('workbenchResearch','研究工具');
 const researchButtons=$('.research-buttons');
 research.content.append(researchButtons);
 for(const node of researchButtons.querySelectorAll('button'))node.addEventListener('click',()=>research.element.close(),true);
 const openResearch=()=>{if(!research.element.open)research.element.showModal()};
 actions.insertBefore(control('研究工具',openResearch,'wb-header-button'),homeSettings);
 $('#evidenceReaderOpen').textContent='研究工具';$('#evidenceReaderOpen').onclick=openResearch;
 const readerSettings=control('设置',()=>openSettings(),'wb-menu-button');
 reader.querySelector('.flow-more .tool-group-content').append(readerSettings);

 const back=$('#closeReader');back.innerHTML=symbol('back')+'<span>书架</span>';
 back.title='返回书架';back.setAttribute('aria-label','返回书架');back.onclick=returnToShelf;
 reader.querySelector('.reader-head').prepend(back);
 deskActions.append(panelPicker);
 reader.querySelector('.reader-head').append(deskActions);
 const existingOpen=$('#openReader').onclick;
 let openingReader=false;
 $('#openReader').onclick=async function(){
  if(!getPaper())return;
  if(!isReading()&&!shelf)shelf=captureShelf(document.activeElement);
  if(inspector.element.open)inspector.element.close();
  homeEditor();
  const chooseFile=$('#pdfEmpty button');
  if(chooseFile)chooseFile.textContent=getPaper().pdfName?'重新关联 PDF':'选择本地 PDF';
  activePanel='notes';overlayOpen=false;syncPanels();
  openingReader=true;
  try{
   const pending=existingOpen.call(this);
   if(isReading())back.focus({preventScroll:true});
   openingReader=false;
   await pending;
  }finally{openingReader=false}
 };
 window.paperWorkbench={
  openSettings,
  showTranslation(){
   if(isReading()){
    activePanel='translation';overlayOpen=true;syncPanels();
    if(!viewport.matches||readingLayout==='paper')focusPanel();
   }
  },
  readOpened(id){
   const paper=papers.find(item=>item.id===id);
   if(!paper||id!==selected||id!==pdfOwner)return;
   const previous=paper.lastReadAt;paper.lastReadAt=Date.now();
   if(!persist()){if(previous===undefined)delete paper.lastReadAt;else paper.lastReadAt=previous}
   renderHome();
  }
 };
 document.documentElement.classList.add('wb');
 render();syncPanels();
})();
