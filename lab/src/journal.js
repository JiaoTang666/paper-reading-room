import {btn,el,goSource} from './editor.js'
import {X,BookmarkPlus,BookOpen,SquarePen,Trash2} from 'lucide'
export function journals(book){
 const frame=$('#pdfFrame'),rail=el('div','st-rail'),windowNotes=el('dialog','st-journal')
 document.body.append(windowNotes,rail)
 const nav=[...document.querySelectorAll('.wb-library-nav button')].find(x=>x.textContent==='手札')

 const trigger=btn('手札',()=>show(getPaper()))
 document.querySelector('.wb-reader-actions').prepend(trigger)
 function ref(p,c){
  if(!c.id){c.id=makeId();if(!persist())return}
  book.open({paper:p.id,card:c.id,title:p.title||p.pdfName||'未命名论文',quote:c.text||'',comment:c.thought||'',page:String(c.page||'')})
 }
 let active=null
 function show(p){
  if(timer)save()
  active=p
  if(!windowNotes.open)windowNotes.showModal()
  const side=el('aside'),content=el('main'),head=el('header')
  side.append(el('h2','','阅读手札'))
  for(const item of papers.slice().sort((a,b)=>(b.lastReadAt||0)-(a.lastReadAt||0))){
   const b=btn(item.title||item.pdfName||'未命名论文',()=>show(item));b.setAttribute('aria-current',item===p);side.append(b)
  }
  windowNotes.replaceChildren(side,content);side.prepend(el('small','st-help','按章节与页码汇总 · 点击书名切换'))
  const close=btn('关闭手札',()=>windowNotes.close(),X)
  head.append(el('small','','手札  /  自动汇总'),close);content.append(head)
  if(!p){content.append(el('p','','导入一篇论文后，这里会汇总阅读批注。'));return}
  content.append(el('h1','',p.title||p.pdfName||'未命名论文'))
  const edit=async()=>{
   windowNotes.close()
   if(!document.body.classList.contains('focus-reading'))paperWorkbench.openDetails(p.id,'notes')
   else {if(selected!==p.id)await paperWorkbench.startPaper(p.id);setTab('notes');document.querySelector('#editor [name=freeNote]')?.focus()}
  }
  const links=el('div','st-links')
  links.append(btn('编辑个人笔记',edit),btn('导出 Markdown',()=>download('观澜手札.md','# '+p.title+'\n\n'+content.innerText,'text/markdown')))
  for(const n of book.linked(p.id))links.append(btn('↗ '+n.title,()=>book.jump(n)))
  content.append(links)
  for(const [k,label] of Object.entries({freeNote:'自由记录',highlight:'论文亮点',summary:'一句话总结',problem:'研究问题',method:'方法',results:'实验',ideas:'启发',limits:'局限',next:'下一步'})){
   if(p[k])content.append(el('h3','',label),el('p','st-prose',p[k]))
  }
  const ordered=(p.cards||[]).slice().sort((a,b)=>(Number(a.page)||Infinity)-(Number(b.page)||Infinity)||((a.sourceAnchor?.rects?.[0]?.[1]||0)-(b.sourceAnchor?.rects?.[0]?.[1]||0)))
  if(!ordered.length)content.append(el('p','st-help','在 PDF 上选中文字，点击「批注」或「高亮」。阅读时，摘录会按页汇总到这里。'))
  let previous
  for(const c of ordered){
   const chapter=c.chapter||(selected===p.id?anchorTitle(+c.page):''),label=(chapter?chapter+'  ·  ':'')+(c.page?'第 '+c.page+' 页':'零散笔记')
   if(label!==previous)content.append(el('h3','',label))
   previous=label
   const card=el('div','st-quote');card.style.setProperty('--flag',c.tint||'#ad563d')
   card.append(el('blockquote','',c.text||''),el('p','',c.thought||''))
   if(c.page)card.append(btn('定位原文',()=>{windowNotes.close();goSource(p,c)},BookOpen))
   card.append(btn('引用到知识簿',()=>ref(p,c),BookmarkPlus))
   if(p.id===selected&&readingDocument&&c.type==='便签')card.append(btn('编辑批注',()=>editNote(c),SquarePen))
   content.append(card)
  }
 }
 nav.onclick=()=>show(getPaper()||papers[0])
 const colors=['#d89624','#c25950','#409282','#7770bd']
 let tint=colors[0]
 const palette=el('div','st-palette')
 for(const col of colors){const b=btn('批注颜色 '+col,()=>pick(col));b.style.background=col;palette.append(b)}
 function pick(col){tint=col;[...palette.children].forEach((b,i)=>b.setAttribute('aria-pressed',col===colors[i]))}
 noteDialog.querySelector('.reading-note-actions').before(palette)
 const original=showReadingNote
 function editNote(c){showReadingNote({...c,owner:selected,page:+c.page,x:c.anchor?.x,y:c.anchor?.y})}
 showReadingNote=function(n){pick(n.tint||getPaper()?.cards?.find(c=>c.id===n.id)?.tint||colors[0]);original(n)}
 const anchorTitle=n=>[...document.querySelectorAll('#flowTree .flow-row button[title] small')].filter(x=>Number(x.textContent)<=n).at(-1)?.parentNode.title||''
 window.labChapter=anchorTitle;window.labNoteData=page=>({tint,chapter:anchorTitle(page)})
 noteDialog.querySelector('strong').textContent='页边批注'
 noteDialog.querySelector('.reading-note-save').textContent='保存批注'
 const del=noteDialog.querySelector('.reading-note-delete'),originalDel=del.onclick
 del.onclick=()=>{
  const p=getPaper(),cards=p.cards||[],idx=cards.findIndex(c=>c.id===editingReadingNote?.id)
  if(idx<0||cards[idx].researchEvidence?.length)return originalDel()
  const [removed]=cards.splice(idx,1)
  if(!persist()){cards.splice(idx,0,removed);return}
  closeReadingNote();showCards();paint()
  const undo=btn('已删除批注 · 撤销',()=>{
   if(papers.includes(p)&&!p.cards.some(c=>c.id===removed.id)){
    p.cards.splice(idx,0,removed);persist();if(selected===p.id)showCards();paint()
   }
   undo.remove()
  });undo.classList.add('st-undo');document.body.append(undo);setTimeout(()=>undo.remove(),12000)
 }
 const mark=btn('高亮',()=>{
  const sel=selectedReadingText,p=getPaper()
  if(!sel||sel.owner!==selected||!p)return
  if(sel.needsReview||sel.mayCrossColumns){showSelectionReview(sel);hideSelectionTools();return}
  p.cards??=[];p.cards.push({id:makeId(),type:'原文摘录',text:sel.text,thought:'',page:String(sel.page),sourceAnchor:sel.sourceAnchor,tint:colors[0],chapter:anchorTitle(sel.page)})
  if(!persist()){p.cards.pop();return}
  hideSelectionTools();getSelection()?.removeAllRanges();showCards();paint()
 })
 selectionTools.insertBefore(mark,selectionTools.children[1])
 const collect=btn('引用',()=>{
  const sel=selectedReadingText,p=getPaper()
  if(!p||!sel)return
  const count=p.cards?.length||0;mark.click()
  if(p.cards?.length>count)ref(p,p.cards.at(-1))
 })
 selectionTools.append(collect)
 function paint(){
  const p=getPaper()
  for(const s of pdfFlow.active){
   s.el.querySelectorAll('.st-mark,.reading-note-pin').forEach(n=>n.remove())
   if(!p||pdfOwner!==p.id||!readingFingerprint||!s.el.dataset.ready)continue
   let y=0
   const cells=[]
   for(const c of p.cards||[]){
    const a=c.sourceAnchor
    if(!a||a.pdfSha256!==readingFingerprint||!validPdfSourceAnchor(a,Number(c.page),c.text))continue
    const part=pdfAnchorParts(a).find(x=>x.page===s.n)
    if(!part)continue
    for(const [l,t,w,h] of part.rects){
     const m=el('i','st-mark')
     Object.assign(m.style,{left:l*100+'%',top:t*100+'%',width:w*100+'%',height:h*100+'%',backgroundColor:c.tint||colors[0]});s.el.append(m)
    }
    cells.push({c,top:part.rects[0][1]*s.el.clientHeight})
   }
   cells.sort((a,b)=>a.top-b.top)
   const step=Math.min(28,Math.max(1,(s.el.clientHeight-28)/Math.max(1,cells.length)))
   for(const [index,{c,top}] of cells.entries()){
    const pin=btn(c.thought||c.text,()=>c.type==='便签'?editNote(c):show(p))
    pin.className='reading-note-pin';pin.textContent=c.type==='便签'?'✎':'•'
    pin.style.backgroundColor=c.tint||colors[0]
    y=Math.min(Math.max(top,y),s.el.clientHeight-26-(cells.length-index-1)*step);pin.style.top=y+'px';y+=step
    s.el.append(pin)
   }
  }
 }
 renderReadingNotePins=paint
 frame.addEventListener('paper-paint',paint)
 noteDialog.addEventListener('close',()=>{paint();if(windowNotes.open)show(getPaper())})
 const oldShow=showCards;showCards=function(){oldShow();paint()}
 frame.addEventListener('paper-start',()=>{
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)frame.animate([{opacity:.5,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:270,easing:'cubic-bezier(.16,.8,.3,1)'})
 })
 const openBefore=$('#openReader').onclick
 $('#openReader').onclick=async function(){
  if(innerWidth>1100&&readingLayout==='notes'&&!window.paperAppearance.hasLayout())applyReadingLayout('paper',false)
  await openBefore.call(this)
 }
}
