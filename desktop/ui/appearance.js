'use strict';
const PaperAppearance=(()=>{
 const names={study:'温润书房',minimal:'现代极简',creative:'柔和创意'};
 const defaults={study:'notes',minimal:'notes',creative:'notes'};
 const valid=value=>Object.prototype.hasOwnProperty.call(names,value);
 const layoutKey=style=>'paper-reading-layout-v2:'+style;
 const widthsKey=style=>'paper-reading-widths-v2:'+style;
 function create(store,legacy){
  function get(key){try{return store.getItem(key)}catch{return null}}
  function set(key,value){try{store.setItem(key,value);return true}catch{return false}}
  let style=get('paper-appearance-v1');if(!valid(style))style='study';
  // The previous layout was stored in browser localStorage even on desktop.
  if(!get(layoutKey('study'))){let old=null;try{old=legacy.getItem('paper-reading-layout-v1')}catch{}if(['all','notes','paper'].includes(old))set(layoutKey('study'),old)}
  if(!get(widthsKey('study'))){const old=get('paper-reading-widths-v1');if(old)set(widthsKey('study'),old)}
  return {get style(){return style},select(value){if(!valid(value))return false;style=value;return set('paper-appearance-v1',value)},getLayout(){const saved=get(layoutKey(style));return ['all','notes','paper'].includes(saved)?saved:defaults[style]},hasLayout(){return style!=='study'||['all','notes','paper'].includes(get(layoutKey(style)))},saveLayout(value){if(['all','notes','paper'].includes(value))return set(layoutKey(style),value);return false},getWidths(){return get(widthsKey(style))},saveWidths(value){return set(widthsKey(style),value)}};
 }
 return {names,create};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PaperAppearance;
if(typeof document!=='undefined'){
 window.paperAppearance=PaperAppearance.create(window.PAPER_DESKTOP?libraryStorage:localStorage,localStorage);
 const controls=[];let storageFold=null;
 function control(){
  const label=document.createElement('label');label.className='appearance-control';
  const title=document.createElement('span');title.textContent='界面风格';
  const select=document.createElement('select');select.setAttribute('aria-label','选择界面风格');
  for(const [value,name] of Object.entries(PaperAppearance.names)){const option=document.createElement('option');option.value=value;option.textContent=name;select.append(option)}
  select.value=window.paperAppearance.style;
  select.addEventListener('change',()=>{
   const persisted=window.paperAppearance.select(select.value);
   document.documentElement.dataset.appearance=window.paperAppearance.style;
   controls.forEach(item=>item.value=window.paperAppearance.style);
   if(storageFold)storageFold.open=window.paperAppearance.style!=='creative';
   window.dispatchEvent(new CustomEvent('paper-appearance-change',{detail:{style:window.paperAppearance.style}}));
   if(!persisted&&typeof toast==='function')toast('风格已切换，但无法保存设置');
  });
  controls.push(select);label.append(title,select);return label;
 }
 document.documentElement.dataset.appearance=window.paperAppearance.style;
 document.querySelector('.top-actions')?.prepend(control());
 document.querySelector('.reader-head')?.insertBefore(control(),document.querySelector('#closeReader'));
 const detailActions=document.querySelector('.detail-actions');
 if(detailActions){const open=document.createElement('button');open.type='button';open.className='secondary quick-reader';open.innerHTML='<svg aria-hidden="true"><use href="#book"></use></svg>继续阅读';open.addEventListener('click',()=>document.querySelector('#openReader')?.click());detailActions.prepend(open)}
 const footer=document.querySelector('.sidefooter');
 if(footer){storageFold=document.createElement('details');storageFold.className='storage-disclosure';storageFold.open=window.paperAppearance.style!=='creative';const summary=document.createElement('summary');summary.textContent='数据与备份';footer.before(storageFold);storageFold.append(summary,footer)}
 const toolbar=document.querySelector('.research-toolbar');
 if(toolbar){const fold=document.createElement('details');fold.className='research-disclosure';const summary=document.createElement('summary');summary.textContent='研究工具';toolbar.before(fold);fold.append(summary,toolbar)}
 const readerControls=document.querySelector('.reader-controls');
 if(readerControls){
  const more=document.createElement('details');more.className='reader-more';
  const summary=document.createElement('summary');summary.textContent='更多';more.append(summary);
  const menu=document.createElement('div');menu.className='reader-more-menu';
  for(const id of ['evidenceReaderOpen','bookmarkPage']){const item=document.getElementById(id);if(item)menu.append(item)}
  more.append(menu);readerControls.append(more);
 }
 const notice=document.querySelector('.ai-notice');
 if(notice){const disclosure=document.createElement('details');disclosure.className='ai-notice-disclosure';const summary=document.createElement('summary');summary.textContent='翻译说明与数据去向';notice.before(disclosure);disclosure.append(summary,notice)}
 const list=document.querySelector('#list');
 function revealCreativeDetail(event){
  if(window.paperAppearance.style!=='creative'||!event.target.closest('[data-id]')||document.querySelector('#search').value.trim())return;
  if(event.type==='keydown'&&!['Enter',' '].includes(event.key))return;
  requestAnimationFrame(()=>{const detail=document.querySelector('.workspace:not(.reading-mode)>.detail');if(detail&&detail.getBoundingClientRect().top>window.innerHeight-160)detail.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})});
 }
 list?.addEventListener('click',revealCreativeDetail);list?.addEventListener('keydown',revealCreativeDetail);
}
