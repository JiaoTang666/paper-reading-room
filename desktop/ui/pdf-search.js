'use strict';
// Character offsets stay valid when the text layer is remounted at another zoom.
const PdfTextIndex=(()=>{
 function find(items,term,page){
  const q=term.trim().replace(/\s+/gu,' ');if(!q)return [];
  let text='',space=false;
  const runs=[],out=[];
  items.forEach((item,i)=>{
   const s=item.str||'';let at=0;
   for(const m of s.matchAll(/\S+/gu)){
    if(text&&(space||m.index>at))text+=' ';
    const start=text.length;text+=m[0];runs.push({i,start,end:text.length,offset:m.index});
    at=m.index+m[0].length;space=false;
   }
   if(item.hasEOL||at<s.length)space=true;
  });
  const re=new RegExp(q.replace(/[.*+?^{}$()|[\]\\]/g,'\\$&'),'giu');
  let cursor=0;
  for(const m of text.matchAll(re)){
   const a=m.index,b=a+m[0].length,ranges=[];
   while(cursor<runs.length&&runs[cursor].end<=a)cursor++;
   for(let j=cursor;j<runs.length&&runs[j].start<b;j++){
    const r=runs[j];ranges.push([r.i,r.offset+Math.max(0,a-r.start),r.offset+Math.min(b,r.end)-r.start]);
   }
   out.push({page,ranges,before:text.slice(Math.max(0,a-26),a),hit:m[0],after:text.slice(b,b+35)});
  }
  return out;
 }
 function headings(items,page,viewport){
  const words=items.filter(i=>i.str?.trim()&&i.transform&&i.height>0);
  const sizes=words.map(i=>i.height).sort((a,b)=>a-b),normal=sizes[Math.floor(sizes.length/2)]||10,entries=[];
  for(let i=0;i<words.length;i++){
   const w=words[i],label=w.str.trim();
   if(w.height<normal*.97||label.length>110)continue;
   const prefix=label.match(/^(\d{1,2}(?:\.\d{1,2}){0,2}|[A-Z])\.?(?:\s+(.+))?$/u);
   if(!prefix&&!/^(Abstract|References|Acknowledg[e]?ments?|Limitations|Appendix|Conclusion|摘要|参考文献|结论)$/i.test(label))continue;
   let title=prefix?prefix[2]:label;
   if(!title){
    const z=words[i+1];
    if(!z||z.fontName!==w.fontName||Math.abs(w.transform[5]-z.transform[5])>w.height*.25||
       z.transform[4]<w.transform[4]||z.transform[4]-w.transform[4]-w.width>normal*3.5)continue;
    title=z.str.trim();i++;
    // Wrapped headings use a hanging indent and the same typeface.
    for(let k=0;k<2;k++){
     const next=words[i+1],line=words[i];
     if(!next||next.fontName!==z.fontName||Math.abs(next.transform[4]-z.transform[4])>2||
        Math.abs(next.height-z.height)>.2||line.transform[5]-next.transform[5]<w.height*.7||
        line.transform[5]-next.transform[5]>w.height*1.7)break;
     title+=' '+next.str.trim();i++;
    }
   }
   if(!/^\p{L}/u.test(title)||title.length<2||title.length>100||/[。;；,:，]$/.test(title))continue;
   const [x,y]=viewport.convertToViewportPoint(w.transform[4],w.transform[5]);
   if(y<viewport.height*.045||y>viewport.height*.95)continue;
   const num=prefix?.[1];
   if(num&&(/^0(?:\.|$)/.test(num)||Number(num)>39||!/^[\p{Lu}\p{Lo}]/u.test(title)))continue;
   if(num&&prefix[2]&&w.height<=normal*1.02&&/^[A-Z]$/.test(num))continue;
   entries.push({title:num?num+' '+title:title,level:num?num.split('.').length-1:0,point:{page,x:x/viewport.width,y:y/viewport.height}});
  }
  return entries;
 }
 return {find,headings};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=PdfTextIndex;
if(typeof document!=='undefined'){
 const frame=$('#pdfFrame'),input=$('#pdfSearchInput'),status=$('#pdfSearchStatus'),results=$('#pdfSearchResults');
 let generation=0,hits=[],byPage=new Map(),current=-1,query='',waiting=false,travel=0;
 function marks(s,hit){
  const r=s.el.getBoundingClientRect(),boxes=[];
  if(!s.divs||!r.width)return boxes;
  for(const [i,a,b] of hit.ranges){
   const node=s.divs[i]?.firstChild;
   if(!node?.isConnected||node.nodeType!==3||node.length<b)continue;
   const range=document.createRange();range.setStart(node,a);range.setEnd(node,b);
   for(const rect of range.getClientRects())if(rect.width&&rect.height)boxes.push([
    (rect.left-r.left)/r.width,(rect.top-r.top)/r.height,rect.width/r.width,rect.height/r.height]);
  }
  return boxes;
 }
 function decorate(s){
  s.el.querySelectorAll('.paper-hit').forEach(m=>m.remove());
  for(const hit of byPage.get(s.n)||[]){
   for(const rect of marks(s,hit))pdfFlow.mark(s.el,rect,'paper-hit'+(hit===hits[current]?' chosen':''));
  }
 }
 function counter(){
  const bar=$('#flowMatch');
  if(bar){bar.hidden=!hits.length;$('#flowCount').textContent=(current+1)+' / '+hits.length}
  results.querySelector('[aria-current]')?.removeAttribute('aria-current');
  const active=results.querySelector('[data-hit="'+current+'"]');
  if(active){active.setAttribute('aria-current','true');results.scrollTop=active.offsetTop-24}
 }
 function reset(erase=true){
  generation++;travel++;hits=[];byPage.clear();current=-1;query='';waiting=false;
  if(erase)input.value='';
  results.replaceChildren();status.textContent='按 Enter 搜索，Shift + Enter 返回上一处';
  pdfFlow.active.forEach(decorate);counter();
 }
 async function go(i,close=false){
  if(!hits.length)return;
  if(close)window.readerNav?.picked();
  current=(i+hits.length)%hits.length;counter();
  const hit=hits[current],ticket=++travel;
  if(!await pdfFlow.jump(hit.page)||ticket!==travel)return;
  pdfFlow.active.forEach(decorate);
  const box=marks(pdfFlow.record(hit.page),hit)[0];
  if(box){
   pdfFlow.focusPoint(hit.page,{x:box[0],y:box[1]});
   const drawer=$('#flowDrawer'),mark=frame.querySelector('.paper-hit.chosen');
   if(mark&&!drawer.hidden&&mark.getBoundingClientRect().left<drawer.getBoundingClientRect().right)window.readerNav.picked();
  }
  else toast('已跳至第 '+hit.page+' 页，此处文字无法精确定位');
 }
 function showRows(start=0){
  const batch=document.createDocumentFragment(),end=Math.min(hits.length,start+100);
  for(let i=start;i<end;i++){
   const hit=hits[i],row=document.createElement('button');row.type='button';row.className='pdf-search-result';row.dataset.hit=i;
   const page=document.createElement('b'),word=document.createElement('mark');
   page.textContent='第 '+hit.page+' 页 · '+(i+1);word.textContent=hit.hit;
   row.append(page,document.createElement('br'),hit.before,word,hit.after);batch.append(row);
  }
  if(end<hits.length){
   const more=document.createElement('button');more.type='button';more.className='pdf-search-result';more.textContent='查看更多匹配';
   more.onclick=()=>{more.remove();showRows(end);counter()};batch.append(more);
  }
  results.append(batch);
 }
 async function run(step=1){
  const term=input.value.trim(),doc=readingDocument;
  if(!doc||!term){status.textContent=doc?'请输入关键词':'请先打开 PDF';return}
  if(query===term&&waiting)return;
  if(query===term&&hits.length)return go(current+step);
  reset(false);query=term;waiting=true;
  const token=generation,found=[],pages=new Map();
  let failed=0,empty=0;
  for(let n=1;n<=doc.numPages;n++){
   if(token!==generation||doc!==readingDocument)return;
   status.textContent='正在搜索 '+n+' / '+doc.numPages+' 页';
   try{
    const content=await(await doc.getPage(n)).getTextContent();
    if(!content.items.some(i=>i.str?.trim()))empty++;
    const matches=PdfTextIndex.find(content.items,term,n);
    if(matches.length){pages.set(n,matches);for(const m of matches)found.push(m)}
   }catch{failed++}
   if(n%6===0)await new Promise(resolve=>setTimeout(resolve,0));
  }
  if(token!==generation||doc!==readingDocument)return;
  hits=found;byPage=pages;waiting=false;
  status.textContent=(hits.length?'找到 '+hits.length+' 处 · 分布在 '+pages.size+' 页':'没有匹配内容')+
   (empty?' · '+empty+' 页缺少文字层':'')+(failed?' · '+failed+' 页无法读取':'');
  if(hits.length){showRows();await go(step>0?0:hits.length-1)}
 }
 results.onclick=e=>{const row=e.target.closest('[data-hit]');if(row)go(Number(row.dataset.hit),true)};
 input.oninput=()=>reset(false);
 input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();run(e.shiftKey?-1:1)}};
 $('#pdfSearchRun').onclick=()=>run();
 $('#pdfSearchClear').onclick=()=>{reset();input.focus()};
 frame.addEventListener('paper-paint',e=>decorate(e.detail));
 frame.addEventListener('paper-clear',()=>reset());
 window.paperFind={reset,step:step=>go(current+step),get count(){return hits.length}};
}
