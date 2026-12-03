'use strict';
const ReadingSplitter=(()=>{
 function adjust(widths,index,delta,minimums){
  const result=widths.slice(),left=widths[index],right=widths[index+1];
  const clamped=Math.max(minimums[index]-left,Math.min(delta,right-minimums[index+1]));
  result[index]=left+clamped;result[index+1]=right-clamped;return result;
 }
 function valid(values,count){return Array.isArray(values)&&values.length===count&&values.every(n=>Number.isFinite(n)&&n>0&&n<10000)}
 return {adjust,valid};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=ReadingSplitter;
if(typeof document!=='undefined'){
(()=>{
 const workspace=document.querySelector('#workspace'),frame=document.querySelector('#pdfFrame');
 const appearance=window.paperAppearance;
 const defs={all:{panels:['#reader','#aiDialog','.detail'],minimums:[360,260,300]},notes:{panels:['#reader','.detail'],minimums:[360,300]}};
 function loadWidths(){try{const value=JSON.parse(appearance.getWidths()||'{}');return value&&typeof value==='object'?value:{}}catch{return {}}}
 let saved=loadWidths();
 const handles=[document.createElement('div'),document.createElement('div')];let drag=null,frameRequest=0;
 const hint=document.createElement('span');hint.className='splitter-hint';hint.textContent='拖动栏间细条调整宽度';document.querySelector('.reading-layout-controls').append(hint);
 handles.forEach((handle,index)=>{
  handle.className='reading-splitter';handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-label',index?'调整翻译与笔记宽度':'调整论文与右侧栏宽度');handle.title='左右拖动调整宽度，双击恢复默认';workspace.append(handle);
  handle.addEventListener('pointerdown',event=>{const mode=active();if(!mode||event.button!==0||index>=mode.panels.length-1)return;event.preventDefault();const widths=panelWidths(mode);drag={handle,index,mode:readingLayout,start:event.clientX,widths,prior:saved[readingLayout]};handle.setPointerCapture(event.pointerId);document.body.classList.add('resizing-reading-columns')});
  handle.addEventListener('pointermove',event=>{if(!drag||drag.handle!==handle)return;const mode=defs[drag.mode];apply(drag.mode,ReadingSplitter.adjust(drag.widths,index,event.clientX-drag.start,mode.minimums),false)});
  handle.addEventListener('pointerup',event=>{if(!drag||drag.handle!==handle)return;const mode=drag.mode;drag=null;document.body.classList.remove('resizing-reading-columns');if(handle.hasPointerCapture(event.pointerId))handle.releasePointerCapture(event.pointerId);remember(mode);refreshPdf()});
  handle.addEventListener('pointercancel',()=>{if(!drag||drag.handle!==handle)return;const {mode,prior}=drag;drag=null;document.body.classList.remove('resizing-reading-columns');if(ReadingSplitter.valid(prior,defs[mode].panels.length))apply(mode,prior,false);else{workspace.style.removeProperty('--reading-'+mode+'-columns');position()}refreshPdf()});
  handle.addEventListener('keydown',event=>{const mode=active();if(!mode||index>=mode.panels.length-1||!['ArrowLeft','ArrowRight','Home'].includes(event.key))return;event.preventDefault();if(event.key==='Home'){reset(readingLayout);return}const delta=(event.key==='ArrowLeft'?-1:1)*(event.shiftKey?40:10);apply(readingLayout,ReadingSplitter.adjust(panelWidths(mode),index,delta,mode.minimums),true);refreshPdf()});
  handle.addEventListener('dblclick',()=>reset(readingLayout));
 });
 function active(){return workspace.classList.contains('reading-mode')&&matchMedia('(min-width: 1101px)').matches?defs[readingLayout]:null}
 function panelWidths(mode){return mode.panels.map(selector=>workspace.querySelector(selector).getBoundingClientRect().width)}
 function apply(layout,values,save){const mode=defs[layout];if(!mode||!ReadingSplitter.valid(values,mode.panels.length))return;const cols=values.map((n,i)=>`minmax(${mode.minimums[i]}px,${n.toFixed(3)}fr)`).join(' ');workspace.style.setProperty('--reading-'+layout+'-columns',cols);if(save)remember(layout);position()}
 function remember(layout){const mode=defs[layout],values=panelWidths(mode);if(!ReadingSplitter.valid(values,mode.panels.length))return;saved[layout]=values.map(n=>Math.round(n*100)/100);if(!appearance.saveWidths(JSON.stringify(saved)))toast('当前栏宽无法保存，但本次仍可使用')}
 function position(){const mode=active(),base=workspace.getBoundingClientRect();handles.forEach((handle,i)=>{const visible=!!mode&&i<mode.panels.length-1;handle.hidden=!visible;if(!visible)return;const first=workspace.querySelector(mode.panels[i]).getBoundingClientRect(),next=workspace.querySelector(mode.panels[i+1]).getBoundingClientRect();handle.style.left=((first.right+next.left)/2-base.left)+'px';handle.setAttribute('aria-valuenow',String(Math.round(first.width)));handle.setAttribute('aria-valuemin',String(mode.minimums[i]));handle.setAttribute('aria-valuemax',String(Math.round(first.width+next.width-mode.minimums[i+1])))})}
 function refreshPdf(){if(!readingDocument||!workspace.classList.contains('reading-mode'))return;const doc=readingDocument,page=readingPage,ratio=frame.scrollTop/Math.max(1,frame.scrollHeight-frame.clientHeight);cancelAnimationFrame(frameRequest);frameRequest=requestAnimationFrame(async()=>{if(doc!==readingDocument)return;await renderPdfPage(page);if(doc===readingDocument)frame.scrollTop=ratio*Math.max(0,frame.scrollHeight-frame.clientHeight)})}
 function reset(layout){if(!defs[layout])return;delete saved[layout];workspace.style.removeProperty('--reading-'+layout+'-columns');appearance.saveWidths(JSON.stringify(saved));position();refreshPdf();toast('已恢复默认栏宽')}
 for(const layout of Object.keys(defs))if(ReadingSplitter.valid(saved[layout],defs[layout].panels.length))apply(layout,saved[layout],false);
 const onLayout=applyReadingLayout;applyReadingLayout=function(layout,savePreference=true){onLayout(layout,savePreference);requestAnimationFrame(position)};
 const onOpen=$('#openReader').onclick;$('#openReader').onclick=async function(){const result=await onOpen.apply(this,arguments);requestAnimationFrame(position);return result};
 window.addEventListener('paper-appearance-change',()=>{saved=loadWidths();for(const layout of Object.keys(defs)){workspace.style.removeProperty('--reading-'+layout+'-columns');if(ReadingSplitter.valid(saved[layout],defs[layout].panels.length))apply(layout,saved[layout],false)}requestAnimationFrame(position)});
 new ResizeObserver(position).observe(workspace);window.addEventListener('resize',position);position();
})();
}
