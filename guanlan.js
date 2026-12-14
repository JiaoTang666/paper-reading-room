'use strict';
(()=>{
 const ws=$('#workspace'),header=$('#wbReadingHeader'),frame=$('#pdfFrame'),ai=$('#aiDialog');
 const button=(name,fn)=>{
  const b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;b.className='gl-btn';return b;
 };
 const brand=$('.brand b');
 brand.textContent='观澜';
 const logo=document.createElement('strong');logo.className='gl-logo';logo.textContent='观澜';header.prepend(logo);
 const hero=$('.wb-resume');
 for(const el of [hero,$('.wb-empty')]){
  const verse=document.createElement('aside');
  verse.className='gl-verse';verse.innerHTML='观水有术<br>必观其澜';verse.title='《孟子·尽心上》';el.append(verse);
  const rings=document.createElement('i');rings.className='gl-rings';rings.setAttribute('aria-hidden','true');el.append(rings);
  el.addEventListener('pointermove',e=>{
   if(e.pointerType==='mouse')el.style.setProperty('--drift',((e.clientX/innerWidth-.5)*12)+'px');
  });
 }
 hero.querySelector('.wb-label').textContent='—  继续阅读';
 const nav=$('.wb-library-nav'),home=$('.topbar');
 const dock=document.createComment('书架分类');nav.before(dock);
 const wide=matchMedia('(min-width: 1000px)');
 function moveNav(){if(wide.matches)home.querySelector('.brand').after(nav);else dock.after(nav)}
 wide.addEventListener('change',moveNav);moveNav();
 for(const [id,name] of [['library','藏卷'],['favorites','拾珍'],['highlights','亮点']]){
  const el=nav.querySelector('[data-view="'+id+'"]');
  el.title=el.textContent.trim();el.querySelector('svg').nextSibling.textContent=name;
 }
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!ws.classList.contains('reading-mode')&&!$('dialog[open]')&&papers.length){
   e.preventDefault();nav.querySelector('[data-view=library]').click();$('#search').focus();$('#search').select();
  }
 });
 const modes=document.createElement('nav');modes.className='gl-modes';modes.setAttribute('aria-label','研读与对读');
 const single=button('研读',()=>switchMode(false)),dual=button('对读',()=>switchMode(true));
 modes.append(single,dual);header.append(modes);
 const bar=document.createElement('div');bar.className='gl-bar';
 const tools=button('翻译工具',()=>showTools(!doc||!ws.classList.contains('gl-tools')));
 const sync=button('同步滚动',()=>{linked=!linked;sync.setAttribute('aria-pressed',linked);if(linked)follow()});
 const load=button('载入译文 PDF',()=>input.click());
 const input=document.createElement('input');input.type='file';input.accept='application/pdf';input.hidden=true;
 const dockBtn=button('收起笔记',()=>fold(!ws.classList.contains('gl-fold')));
 const status=document.createElement('span');status.textContent='中文译文';
 const output=document.createElement('div');output.className='gl-output';output.tabIndex=0;
 const box=$('#pdfTranslateEngine').closest('details');
 bar.append(status,sync,load,tools,input);ai.prepend(bar,output);modes.append(dockBtn);
 // Keep a single primary action in the reading pane.
 const body=ai.querySelector('.ai-body'),head=ai.querySelector('.dialog-head h2');
 head.textContent='论文翻译';
 const sourceInput=$('#aiSource'),result=$('#aiResult');
 sourceInput.placeholder='选取 PDF 原文，或粘贴要翻译的段落';
 result.placeholder='译文将显示在这里';
 result.closest('label').querySelector('span').textContent='中文译文';
 $('#translatePage').textContent='提取本页';
 $('#translateSelection').textContent='使用选区';
 $('#aiStop').textContent='取消';
 $('#aiSettings .ai-settings-body').append($('#aiConnectLocal'));
 $('#translationCompare').hidden=true;
 ai.querySelector('[data-ai-task=explain]').hidden=true;
 ai.querySelector('[data-ai-task=pdfmath_google]').hidden=true;
 const copy=button('复制译文',async()=>{
  if(!result.value.trim())return;
  try{await navigator.clipboard.writeText(result.value);toast('已复制译文')}
  catch{result.focus();result.select();toast('已选中译文，请用复制快捷键')}
 });
 const actions=$('#aiSave').parentElement;actions.prepend(copy);
 function refreshActions(){actions.hidden=!result.value.trim()||aiBusy}
 new MutationObserver(refreshActions).observe(ai,{attributes:true,attributeFilter:['data-translation','aria-busy']});
 result.addEventListener('input',refreshActions);refreshActions();
 const grip=document.createElement('div');grip.className='gl-grip';grip.tabIndex=0;grip.role='separator';
 grip.setAttribute('aria-label','调整笔记高度');grip.setAttribute('aria-orientation','horizontal');
 $('#workbenchNotes').prepend(grip);
 const available=matchMedia('(min-width: 960px) and (min-height: 580px)');
 let paired=false,linked=true,doc=null,task=null,generation=0,source=null,lastFile=null;
 sync.setAttribute('aria-pressed','true');
 const oldShow=window.paperWorkbench.showTranslation;
 window.paperWorkbench.showTranslation=function(){
  oldShow.call(this);body.scrollTop=0;
  if(paired){
   showTools(true);box.open=false;
   ai.querySelector('.ai-body').append(box);
   ai.querySelector('.ai-body').scrollTop=0;
  }
 };
 function fold(on){ws.classList.toggle('gl-fold',on);dockBtn.textContent=on?'展开笔记':'收起笔记'}
 function resize(h){
  const height=Math.min(ws.clientHeight*.58,Math.max(158,h));
  ws.style.setProperty('--drawer',height+'px');grip.setAttribute('aria-valuenow',Math.round(height));
 }
 grip.onpointerdown=e=>grip.setPointerCapture(e.pointerId);
 grip.onpointermove=e=>{if(grip.hasPointerCapture(e.pointerId))resize(ws.getBoundingClientRect().bottom-e.clientY)};
 grip.onkeydown=e=>{if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();resize($('#workbenchNotes').clientHeight+(e.key==='ArrowUp'?24:-24))}};
 function showTools(on){
  ws.classList.toggle('gl-tools',on);
  tools.hidden=!doc;sync.hidden=!doc||on;
  tools.textContent=on?'查看译文':'翻译工具';
  ai.classList.toggle('gl-translated',!!doc);
  if(on){
   box.open=true;
   ai.querySelector('.ai-body').prepend(box);
   ai.scrollTop=ai.querySelector('.ai-body').scrollTop=0;
  }
 }
 function switchMode(on){
  if(on&&!available.matches)return;
  paired=on;ws.classList.toggle('gl-dual',on);header.classList.toggle('gl-paired',on);
  single.setAttribute('aria-pressed',!on);dual.setAttribute('aria-pressed',on);
  fold(false);
  if(on){setTab('notes');showTools(!doc);if(doc)requestAnimationFrame(follow)}
  else {
   ws.classList.remove('gl-tools');box.open=false;
   ai.querySelector('.ai-body').append(box);
   ai.scrollTop=0;
  }
 }
 switchMode(false);
 available.addEventListener('change',()=>{if(paired&&!available.matches)switchMode(false)});
 header.querySelector('.wb-panel-picker').addEventListener('click',()=>{if(paired)switchMode(false)},true);
 frame.addEventListener('paper-clear',()=>{reset();if(paired)switchMode(false)});
 const closeBefore=closeReader;
 closeReader=function(){if(paired)switchMode(false);reset();return closeBefore()};
 function reset(){
  for(const job of live.values())job.render?.cancel();
  live.clear();
  generation++;task?.destroy();task=null;doc=null;source=null;lastFile=null;
  output.replaceChildren();status.textContent='中文译文';
 }
 async function display(file){
  if(!readingDocument||!file||file===lastFile)return;
  reset();lastFile=file;source=readingDocument;
  const rev=generation;status.textContent='载入中…';
  try{
   const data=await file.arrayBuffer();if(rev!==generation)return;
   task=pdfjsLib.getDocument({data,isEvalSupported:false,useSystemFonts:true});
   const translated=await task.promise;
   if(rev!==generation)return;
   if(translated.numPages!==source.numPages)throw Error('页数不一致，请选择等页译文');
   doc=translated;
   for(let n=1;n<=doc.numPages;n++){
    const slot=document.createElement('div');slot.className='gl-page';slot.dataset.n=n;
    slot.setAttribute('aria-label','译文第 '+n+' 页');const original=pdfFlow.record(n)?.base;
    if(original)slot.style.setProperty('--ratio',original.width/original.height);
    output.append(slot);
   }
   status.textContent='中文译文';if(paired)showTools(false);
   if(paired)requestAnimationFrame(follow);
  }catch(err){if(rev===generation){reset();status.textContent=err.message.startsWith('页数')?err.message:'译文读取失败';showTools(true)}}
 }
 input.onchange=()=>{const file=input.files[0];input.value='';if(file)display(file)};
 window.guanlanTranslation=(bytes,owner)=>{if(owner===readingDocument)display(new Blob([bytes],{type:'application/pdf'}))};
 const live=new Map();
 function paint(){
  const top=output.getBoundingClientRect().top,h=output.clientHeight;
  if(!paired||!doc||!h)return;
  for(const [slot,job] of live){
   const r=slot.getBoundingClientRect();
   if(!slot.isConnected||r.bottom<top-h||r.top>top+h*2||job.w!==slot.clientWidth){
    job.render?.cancel();live.delete(slot);slot.replaceChildren();
   }
  }
  for(const slot of output.children){
   const r=slot.getBoundingClientRect();
   if(r.top>top+h*1.5)break;
   if(r.bottom<top-h*.5||live.has(slot))continue;
   const job={w:slot.clientWidth};live.set(slot,job);
   doc.getPage(+slot.dataset.n).then(async page=>{
    if(live.get(slot)!==job)return;
    const base=page.getViewport({scale:1}),scale=Math.min(2,devicePixelRatio)*job.w/base.width;
    slot.style.setProperty('--ratio',base.width/base.height);
    const viewport=page.getViewport({scale}),canvas=document.createElement('canvas');
    canvas.width=viewport.width;canvas.height=viewport.height;slot.append(canvas);
    job.render=page.render({canvasContext:canvas.getContext('2d'),viewport});
    await job.render.promise;
   }).catch(()=>{if(live.get(slot)===job)slot.textContent='此页无法显示，请下载译文查看。'});
  }
 }
 function follow(){
  if(!paired||!doc||source!==readingDocument||!output.clientWidth)return;
  const pos=pdfFlow.position();
  if(linked&&pos){
   const slot=output.children[pos.page-1];
   if(slot)output.scrollTop=slot.offsetTop+pos.y*slot.offsetHeight;
  }
  paint();
 }
 frame.addEventListener('scroll',follow,{passive:true});
 output.addEventListener('scroll',paint,{passive:true});
 output.addEventListener('wheel',e=>{
  if(linked&&!e.ctrlKey&&doc){e.preventDefault();frame.scrollTop+=e.deltaY*(e.deltaMode===1?18:1)}
 },{passive:false});
 new ResizeObserver(follow).observe(output);
})();
