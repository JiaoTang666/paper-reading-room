'use strict';
(()=>{
 const store=window.PAPER_DESKTOP?libraryStorage:localStorage,journalKey='paper-pending-pdf-cleanup-v1';
 const stack=document.createElement('div');stack.className='undo-stack';stack.setAttribute('aria-live','polite');document.body.append(stack);
 const clone=value=>JSON.parse(JSON.stringify(value)),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function journal(){const value=JSON.parse(store.getItem(journalKey)||'[]');if(!Array.isArray(value)||value.some(x=>!x||typeof x.id!=='string'||!Number.isFinite(x.expires)))throw Error('待清理记录无法读取');return value}
 function writeJournal(items){store.setItem(journalKey,JSON.stringify(items))}
 function addJournal(id){writeJournal([...journal().filter(item=>item.id!==id),{id,expires:Date.now()+10000}])}
 function removeJournal(id){writeJournal(journal().filter(item=>item.id!==id))}
 async function cleanPdf(id){try{const item=journal().find(item=>item.id===id);if(!item)return;if(Date.now()<item.expires){setTimeout(()=>void cleanPdf(id),item.expires-Date.now()+50);return}const current=JSON.parse(store.getItem(KEY)||'[]');if(!Array.isArray(current))throw Error();if(!current.some(p=>p?.id===id))await pdfDelete(id);removeJournal(id)}catch{toast('PDF 副本暂未清理，将在下次启动时重试')}}
 async function cleanOldJournals(){let items;try{items=journal()}catch{return}for(const item of items)await cleanPdf(item.id)}
 void cleanOldJournals();
 function notifyUndo(entry){
  const box=document.createElement('div'),label=document.createElement('span'),button=document.createElement('button');box.className='undo-message';label.textContent=entry.kind==='paper'?'论文已删除':'笔记已删除';button.type='button';button.textContent='撤销';box.append(label,button);stack.append(box);
  const timeout=setTimeout(()=>{box.remove();if(entry.kind==='paper')void cleanPdf(entry.id)},10000);
  button.onclick=()=>{try{restore(entry);clearTimeout(timeout);box.remove();toast('已撤销删除')}catch(error){toast(error.message||'无法安全撤销，请检查资料是否变化')}};
 }
 function restore(entry){
  if(timer)save();const current=JSON.parse(store.getItem(KEY)||'[]');if(!same(current,papers))throw Error('资料已在其他页面更改，请刷新后检查');
  const next=clone(papers);
  for(const change of entry.changed){const item=next.find(p=>p.id===change.id);if(!item||!same(item,change.after))throw Error('关联资料已修改，无法安全撤销')}
  if(entry.kind==='paper'){
   if(next.some(p=>p.id===entry.id))throw Error('论文已存在，无法重复恢复');
   next.splice(Math.min(entry.index,next.length),0,clone(entry.original));
  }else{
   const item=next.find(p=>p.id===entry.id);if(!item||!same(item.cards||[],entry.afterCards))throw Error('笔记卡片已变化，无法安全撤销');
   item.cards=clone(entry.beforeCards);item.updated=Date.now();
  }
  for(const change of entry.changed){const i=next.findIndex(p=>p.id===change.id);next[i]=clone(change.before)}
  const before=papers;papers=next;if(!persist()){papers=before;throw Error('恢复未保存，请检查存储')}
  if(entry.kind==='paper')try{removeJournal(entry.id)}catch{ /* cleanup checks active records before deletion */ }
  render();if(selected===entry.id){showCards();if(typeof renderReadingNotePins==='function')renderReadingNotePins()}
 }
 function perform(kind,paperId,cardId){
  if(timer)save();const paper=papers.find(p=>p.id===paperId);if(!paper)return false;
  const original=clone(paper),beforeAll=clone(papers),index=papers.findIndex(p=>p.id===paperId);
  const cards=Array.isArray(paper.cards)?paper.cards:[],card=kind==='paper'?null:cards.find(c=>c?.id===cardId);if(kind!=='paper'&&!card)return false;
  const count=kind==='paper'?cards.reduce((n,c)=>n+(Array.isArray(c?.researchEvidence)?c.researchEvidence.length:0),0):(Array.isArray(card.researchEvidence)?card.researchEvidence.length:0);
  let prepared;try{prepared=preparePlanRelocation((p,c)=>p.id===paperId&&(kind==='paper'||c?.id===cardId))}catch(e){alert(e.message);return false}
  if((kind==='paper'||count||prepared.moved)&&!confirm((kind==='paper'?'删除这篇论文？':'删除这条笔记？')+(count?' 关联的 '+count+' 条证据将删除。':'')+(prepared.moved?' '+prepared.moved+' 个计划将转移到其他证据。':'')+' 删除后可在 10 秒内撤销。'))return false;
  if(kind==='paper')try{addJournal(paperId)}catch{alert('无法记录 PDF 清理状态，删除未执行。');return false}
  try{commitPlanRelocation(prepared,copy=>{const i=copy.findIndex(p=>p.id===paperId);if(i<0)throw Error('论文已变化');if(kind==='paper')copy.splice(i,1);else{copy[i].cards=(copy[i].cards||[]).filter(c=>c?.id!==cardId);copy[i].updated=Date.now()}})}catch(error){if(kind==='paper')try{removeJournal(paperId)}catch{}alert(error.message);return false}
  const changed=beforeAll.filter(p=>p.id!==paperId).map(before=>({id:before.id,before,after:papers.find(p=>p.id===before.id)})).filter(c=>c.after&&!same(c.before,c.after));
  const afterPaper=papers.find(p=>p.id===paperId),entry={kind,id:paperId,index,original,changed,beforeCards:original.cards||[],afterCards:clone(afterPaper?.cards||[])};
  if(kind==='paper'){if($('#workspace').classList.contains('reading-mode'))closeReader();selected=null;setView(view)}else{showCards();render();if(typeof renderReadingNotePins==='function')renderReadingNotePins()}
  notifyUndo(entry);return true;
 }
 $('#deleteBtn').onclick=()=>{if(selected)perform('paper',selected)};
 $('#cardList').onclick=event=>{const button=event.target.closest('.delete-card'),box=event.target.closest('[data-index]'),paper=getPaper();if(!button||!box||!paper)return;const card=paper.cards?.[Number(box.dataset.index)];if(!card)return;if(!card.id){if(timer)save();card.id=makeId();if(!persist()){delete card.id;toast('笔记未能保存');return}}perform('card',paper.id,card.id)};
 noteDialog.querySelector('.reading-note-delete').onclick=()=>{const draft=editingReadingNote;if(draft?.id&&perform('card',draft.owner,draft.id))closeReadingNote()};
})();
