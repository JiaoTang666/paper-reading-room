'use strict';
const PaperAppearance=(()=>{
 const names={study:'温润书房'};
 const defaults={study:'notes'};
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
 let storageFold=null;
 document.documentElement.dataset.appearance='study';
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
}
