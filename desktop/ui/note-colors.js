'use strict';
/* Colors are stored separately from the plain text so search and backups remain compatible. */
const NoteColors=(()=>{
 const palette={red:'#bd4141',orange:'#ae6419',green:'#28734b',blue:'#315fb0',purple:'#8051a3'};
 function clean(ranges,len){let end=0;return (Array.isArray(ranges)?ranges:[]).filter(r=>r&&Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.end>r.start&&r.end<=len&&Object.hasOwn(palette,r.color)).sort((a,b)=>a.start-b.start).filter(r=>{if(r.start<end)return false;end=r.end;return true}).map(r=>({...r}))}
 function paint(ranges,start,end,color){const out=[];for(const r of ranges){if(r.end<=start||r.start>=end)out.push(r);else{if(r.start<start)out.push({...r,end:start});if(r.end>end)out.push({...r,start:end})}}if(color)out.push({start,end,color});return out.sort((a,b)=>a.start-b.start)}
 function edit(ranges,before,after){let a=0,b=before.length,c=after.length;while(a<b&&a<c&&before[a]===after[a])a++;while(b>a&&c>a&&before[b-1]===after[c-1]){b--;c--}if(a===b&&a===c)return ranges;const delta=c-b,out=[];for(const r of ranges){if(r.start<a)out.push({...r,end:Math.min(r.end,a)});if(r.end>b)out.push({...r,start:Math.max(r.start,b)+delta,end:r.end+delta})}return out.filter(r=>r.end>r.start)}
 return {palette,clean,paint,edit};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=NoteColors;
if(typeof document!=='undefined'){
(()=>{
 const labels={red:'红色',orange:'橙色',green:'绿色',blue:'蓝色',purple:'紫色'};
 const names=['summary','problem','method','highlight','freeNote','results','limits','ideas','next'];
 const tracked=new WeakSet();
 function ownerFor(el){const p=papers.find(x=>x.id===selected);if(!p)return null;const box=el.closest('.note-card[data-index]');return box?p.cards?.[Number(box.dataset.index)]:p}
 function keyFor(el){return el.name||el.dataset.key}
 function read(owner,key,text){const item=owner?.noteColors?.[key];return item&&item.text===text?NoteColors.clean(item.ranges,text.length):[]}
 function write(owner,key,text,ranges){if(!owner.noteColors||typeof owner.noteColors!=='object'||Array.isArray(owner.noteColors))owner.noteColors={};if(ranges.length)owner.noteColors[key]={text,ranges};else delete owner.noteColors[key]}
 function setup(el){
  if(tracked.has(el))return;tracked.add(el);
  const wrap=document.createElement('div'),mirror=document.createElement('div'),toolbar=document.createElement('div');
  wrap.className='note-color-wrap';mirror.className='note-color-mirror';mirror.setAttribute('aria-hidden','true');toolbar.className='note-color-toolbar';toolbar.setAttribute('role','group');toolbar.setAttribute('aria-label','选中文字颜色');
  const hint=document.createElement('span');hint.className='note-color-hint';hint.textContent='选中文字后设置颜色';toolbar.append(hint);
  for(const color of [...Object.keys(labels),'clear']){const button=document.createElement('button');button.type='button';button.className='note-color-button'+(color==='clear'?' note-color-clear':'');button.title=button.ariaLabel=color==='clear'?'恢复默认颜色':labels[color];if(color==='clear')button.textContent='默认';else{button.style.setProperty('--note-ink',NoteColors.palette[color]);button.textContent='A'}toolbar.append(button);button.addEventListener('mousedown',e=>e.preventDefault());button.addEventListener('click',()=>apply(color==='clear'?null:color))}
  el.parentNode.insertBefore(wrap,el);wrap.append(mirror,el,toolbar);
  let previous=el.value,range=[0,0];
  function selection(){if(document.activeElement===el)range=[el.selectionStart,el.selectionEnd]}
  function draw(){const owner=ownerFor(el),colors=read(owner,keyFor(el),el.value);wrap.classList.toggle('has-colors',!!colors.length);mirror.replaceChildren();let pos=0;for(const r of colors){mirror.append(document.createTextNode(el.value.slice(pos,r.start)));const span=document.createElement('span');span.style.color=NoteColors.palette[r.color];span.textContent=el.value.slice(r.start,r.end);mirror.append(span);pos=r.end}mirror.append(document.createTextNode(el.value.slice(pos)+'\n'));mirror.scrollTop=el.scrollTop;mirror.scrollLeft=el.scrollLeft}
  function size(){
   const style=getComputedStyle(el);
   for(const property of [
    'fontFamily','fontSize','fontWeight','fontStyle','fontStretch','lineHeight',
    'letterSpacing','wordSpacing','textIndent','textTransform','tabSize','whiteSpace',
    'overflowWrap','wordBreak','paddingTop','paddingRight','paddingBottom','paddingLeft'
   ])mirror.style[property]=style[property];
   mirror.style.left=el.offsetLeft+el.clientLeft+'px';
   mirror.style.top=el.offsetTop+el.clientTop+'px';
   mirror.style.width=el.clientWidth+'px';
   mirror.style.height=el.clientHeight+'px';
   draw();
  }
  function apply(color){const [start,end]=range;if(start===end){toast('请先选中要调整颜色的文字');el.focus();return}if(timer)save();const owner=ownerFor(el);if(!owner)return;const key=keyFor(el),before=owner.noteColors?JSON.parse(JSON.stringify(owner.noteColors)):null;write(owner,key,el.value,NoteColors.paint(read(owner,key,el.value),start,end,color));owner.updated=Date.now();if(!persist()){if(before)owner.noteColors=before;else delete owner.noteColors;toast('颜色未保存，请检查存储');return}draw();el.focus();el.setSelectionRange(start,end);toast(color?'已设置文字颜色':'已恢复默认颜色')}
  el.addEventListener('input',()=>{const owner=ownerFor(el),key=keyFor(el);if(owner){const old=read(owner,key,previous);if(old.length)write(owner,key,el.value,NoteColors.edit(old,previous,el.value))}previous=el.value;range=[el.selectionStart,el.selectionEnd];draw()});
  for(const event of ['select','keyup','mouseup','focus'])el.addEventListener(event,selection);
  el.addEventListener('scroll',()=>{mirror.scrollTop=el.scrollTop;mirror.scrollLeft=el.scrollLeft});
  el._refreshNoteColor=()=>{previous=el.value;range=[0,0];requestAnimationFrame(size)};
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(size).observe(el);else window.addEventListener('resize',size);
  requestAnimationFrame(size);
 }
 function refresh(){for(const el of document.querySelectorAll(names.map(n=>'#editor textarea[name="'+n+'"]').join(','))){setup(el);el._refreshNoteColor?.()}for(const el of document.querySelectorAll('#cardList textarea[data-key="text"],#cardList textarea[data-key="thought"]'))setup(el)}
 const previousOpen=open;open=function(id){previousOpen(id);refresh()};
 new MutationObserver(()=>{for(const el of document.querySelectorAll('#cardList textarea[data-key="text"],#cardList textarea[data-key="thought"]'))setup(el)}).observe(document.querySelector('#cardList'),{childList:true,subtree:true});
 refresh();
})();
}
