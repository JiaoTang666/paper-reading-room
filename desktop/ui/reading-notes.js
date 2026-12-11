'use strict';
// Annotations stay in the existing paper record and are included in its backups.
const selectionTools=document.createElement('div');
selectionTools.className='selection-tools';selectionTools.hidden=true;
selectionTools.innerHTML='<button type="button" data-selection-action="translate">翻译</button><button type="button" data-selection-action="excerpt">摘录</button><button type="button" data-selection-action="note">便签</button><button type="button" data-selection-action="review">校对</button><span class="selection-warning" hidden>可能跨栏，请先校对</span>';
document.body.append(selectionTools);
const noteDialog=document.createElement('dialog');noteDialog.className='reading-note-dialog';
noteDialog.innerHTML='<form method="dialog"><div class="reading-note-head"><strong>阅读便签</strong><button type="button" class="reading-note-close" aria-label="关闭">×</button></div><p class="reading-note-page"></p><blockquote class="reading-note-quote"></blockquote><label>我的备注<textarea class="reading-note-input" maxlength="6000" placeholder="写下你的理解、疑问或灵感…"></textarea></label><div class="reading-note-actions"><button type="button" class="reading-note-delete">删除</button><span></span><button type="button" class="reading-note-cancel">取消</button><button type="button" class="reading-note-save">保存便签</button></div></form>';
document.body.append(noteDialog);
const selectionReview=document.createElement('dialog');selectionReview.className='selection-review-dialog';
selectionReview.innerHTML='<div class="selection-review-head"><div><strong>校对选区</strong><p>请对照原文检查文字与定位状态。</p></div><button type="button" class="reading-note-close" data-review-close aria-label="关闭">×</button></div><div class="selection-review-body"><p class="selection-review-warning" hidden>选区可能跨越两栏，请对照原文检查并删除无关内容。</p><label>选中的文字<textarea class="selection-review-text" maxlength="8000" aria-label="选中的文字"></textarea></label><div class="selection-review-clean"><button type="button" class="secondary" data-review-clean>整理换行</button><button type="button" class="secondary" data-review-number hidden>移除页码</button><button type="button" class="secondary" data-review-restore>恢复原文</button><span>整理换行不会自动删除普通连字符。</span></div><p class="selection-review-status" role="status" aria-live="polite"></p><div class="selection-review-actions"><button type="button" class="secondary" data-review-note>添加便签</button><button type="button" class="secondary" data-review-excerpt>保存摘录</button><button type="button" class="primary" data-review-translate>送入翻译</button></div></div>';
document.body.append(selectionReview);
let selectedReadingText=null,editingReadingNote=null,reviewedSelection=null;
const hideSelectionTools=()=>{selectionTools.hidden=true;selectedReadingText=null};
function captureReadingSelection(){
 const selection=getPdfSelection();if(!readingDocument||!selection||selection.text.length>8000){hideSelectionTools();return}
 const {rect,pageRect}=selection;if(!rect.width||!rect.height||!pageRect.width||!pageRect.height)return;
 selectedReadingText=readingSelectionFromPdfSelection(selection);
 const warning=selectionTools.querySelector('.selection-warning');warning.hidden=!(selection.mayCrossColumns||selection.needsReview);warning.textContent=selection.mayCrossColumns?'可能跨栏，请先校对':selection.crossPage?'跨页选区，请校对':'文字可能有误，请先校对';
 selectionTools.hidden=false;const width=selectionTools.offsetWidth,height=selectionTools.offsetHeight,above=rect.top-height-8;selectionTools.style.left=Math.max(8,Math.min(window.innerWidth-width-8,rect.left+(rect.width-width)/2))+'px';selectionTools.style.top=(above>=8?above:Math.max(8,Math.min(window.innerHeight-height-8,rect.bottom+8)))+'px';
}
function readingSelectionFromPdfSelection(selection){const {rect,pageRect}=selection;return {text:selection.text,page:selection.page,crossPage:selection.crossPage,trimmed:selection.trimmed,owner:selected,doc:readingDocument,mayCrossColumns:selection.mayCrossColumns,needsReview:selection.needsReview,sourceAnchor:selection.sourceAnchor||null,x:Math.max(0,Math.min(1,(rect.right-pageRect.left)/pageRect.width)),y:Math.max(0,Math.min(1,(rect.top-pageRect.top)/pageRect.height))}}
$('#pdfFrame').addEventListener('mouseup',()=>setTimeout(captureReadingSelection,0));
let touchSelectionTimer;
$('#pdfFrame').addEventListener('pointerup',event=>{
 if(event.pointerType!=='touch')return;
 clearTimeout(touchSelectionTimer);touchSelectionTimer=setTimeout(captureReadingSelection,180);
});
$('#pdfFrame').addEventListener('keyup',e=>{if(e.shiftKey||e.key==='Shift')captureReadingSelection()});
$('#pdfFrame').addEventListener('scroll',hideSelectionTools);
document.addEventListener('pointerdown',e=>{if(!selectionTools.contains(e.target)&&!$('#pdfFrame').contains(e.target))hideSelectionTools()});
selectionTools.addEventListener('mousedown',e=>e.preventDefault());
selectionTools.addEventListener('click',e=>{
 const action=e.target.closest('[data-selection-action]')?.dataset.selectionAction,selection=selectedReadingText;
 if(!action||!selection||selection.owner!==selected||selection.doc!==readingDocument)return;
 if(action==='review'||selection.mayCrossColumns||selection.needsReview){showSelectionReview(selection);hideSelectionTools();return}
 if(action==='translate'&&aiBusy){toast('请等待当前翻译完成');return}
 if(action==='translate'){setAiSource(selection.text,selection.page,selection.sourceAnchor);$('#aiDialog').scrollTo({top:0,behavior:'smooth'});toast('已送入翻译区')}
 else if(action==='excerpt'){const p=getPaper();if(!p)return;const previous=p.cards,updated=p.updated;p.cards=[...(Array.isArray(p.cards)?p.cards:[]),{id:makeId(),type:'原文摘录',page:String(selection.page),text:selection.text,thought:'',...(selection.sourceAnchor?{sourceAnchor:selection.sourceAnchor}:{})}];p.updated=Date.now();if(!persist()){p.cards=previous;p.updated=updated;toast('摘录未保存，请检查浏览器存储');return}showCards();render();setTab('notes');toast('摘录已保存')}
 else showReadingNote({...selection,id:null,thought:''});
 hideSelectionTools();
});
function showSelectionReview(selection){
 if(!selection||!selection.text||selection.text.length>8000){toast('选区为空或超过 8000 字，请缩小选区');return}
 reviewedSelection={...selection};selectionReview.querySelector('.selection-review-text').value=selection.text;const warning=selectionReview.querySelector('.selection-review-warning');warning.hidden=!(selection.mayCrossColumns||selection.needsReview);warning.textContent=selection.mayCrossColumns?'选区可能跨越两栏，请对照原文检查并删除无关内容。':selection.crossPage?'已合并相邻两页，请检查页眉、页码和页脚。':'选区可能包含无法识别的字符，请对照原文检查。';showSelectionReviewStatus();selectionReview.showModal();selectionReview.querySelector('.selection-review-text').focus();
}
selectionReview.querySelector('[data-review-close]').onclick=()=>selectionReview.close();
selectionReview.addEventListener('close',()=>{reviewedSelection=null});
const removePageNumber=selectionReview.querySelector('[data-review-number]');
removePageNumber.onclick=()=>{
 if(!reviewedSelection?.trimmed)return;
 selectionReview.querySelector('.selection-review-text').value=reviewedSelection.trimmed.quote;
 showSelectionReviewStatus();
};
function showSelectionReviewStatus(){const text=selectionReview.querySelector('.selection-review-text').value.trim(),status=selectionReview.querySelector('.selection-review-status');
 removePageNumber.hidden=!reviewedSelection?.trimmed||!samePdfSelectionText(text,reviewedSelection.text);
 if(!reviewedSelection||!text){status.textContent='';return}status.textContent=anchorForReviewedSelection(reviewedSelection,text)?'已保留原文精确位置。':'选区文字已变化或位置不可确认；保存后可跳转页码，精确定位需重新选择原文。'}
selectionReview.querySelector('.selection-review-text').addEventListener('input',showSelectionReviewStatus);
selectionReview.querySelector('[data-review-clean]').onclick=()=>{const field=selectionReview.querySelector('.selection-review-text');field.value=normalizePdfSelection(field.value);showSelectionReviewStatus()};
selectionReview.querySelector('[data-review-restore]').onclick=()=>{if(reviewedSelection)selectionReview.querySelector('.selection-review-text').value=reviewedSelection.text;showSelectionReviewStatus()};
selectionReview.addEventListener('click',event=>{
 const action=event.target.closest('[data-review-note],[data-review-excerpt],[data-review-translate]');if(!action)return;
 const draft=reviewedSelection,text=selectionReview.querySelector('.selection-review-text').value.trim(),status=selectionReview.querySelector('.selection-review-status');
 if(!draft||selected!==draft.owner||readingDocument!==draft.doc){status.textContent='论文或页面已变化，请重新选区。';return}
 if(!text){status.textContent='请先保留需要使用的文字。';return}
 const sourceAnchor=anchorForReviewedSelection(draft,text);
 if(action.hasAttribute('data-review-translate')&&aiBusy){status.textContent='请等待当前翻译完成';return}
 if(action.hasAttribute('data-review-translate')){selectionReview.close();setAiSource(text,draft.page,sourceAnchor);$('#aiDialog').scrollTo({top:0,behavior:'smooth'});toast('已送入翻译区');return}
 if(action.hasAttribute('data-review-note')){selectionReview.close();showReadingNote({...draft,text,sourceAnchor,originalSelection:draft.text!==text?draft.text:undefined,id:null,thought:''});return}
 const p=getPaper();if(!p){status.textContent='论文已变化，请重新选区。';return}const previous=p.cards,updated=p.updated;
 p.cards=[...(Array.isArray(p.cards)?p.cards:[]),{id:makeId(),type:'原文摘录',page:String(draft.page),text,thought:'',...(draft.text!==text?{originalSelection:draft.text}:{}),...(sourceAnchor?{sourceAnchor}:{})}];p.updated=Date.now();
 if(!persist()){p.cards=previous;p.updated=updated;status.textContent='摘录未保存，请检查浏览器存储。';return}
 selectionReview.close();showCards();render();setTab('notes');toast('已保存摘录和页码');
});
function showReadingNote(note){
 editingReadingNote=note;noteDialog.querySelector('.reading-note-page').textContent='第 '+note.page+(note.sourceAnchor?.version===2?'–'+(note.page+1):'')+' 页 · '+(note.id?'编辑便签':'新建便签');
 noteDialog.querySelector('.reading-note-quote').textContent=note.text;
 noteDialog.querySelector('.reading-note-input').value=note.thought||'';
 noteDialog.querySelector('.reading-note-delete').hidden=!note.id;
 noteDialog.showModal();noteDialog.querySelector('.reading-note-input').focus();
}
function closeReadingNote(){noteDialog.close();editingReadingNote=null}
noteDialog.querySelector('.reading-note-close').onclick=noteDialog.querySelector('.reading-note-cancel').onclick=closeReadingNote;
noteDialog.addEventListener('close',()=>{editingReadingNote=null});
noteDialog.querySelector('.reading-note-save').onclick=()=>{
 const draft=editingReadingNote,p=draft&&papers.find(x=>x.id===draft.owner);if(!p||selected!==draft.owner){toast('论文已切换，请重新选择');return}
 const thought=noteDialog.querySelector('.reading-note-input').value.trim();if(!thought){toast('请先填写备注');return}
 const previous=p.cards,updated=p.updated,cards=Array.isArray(p.cards)?p.cards.slice():[],index=cards.findIndex(c=>c.id===draft.id);
 const card={...(index>=0?cards[index]:{}),id:draft.id||makeId(),type:'便签',page:String(draft.page),text:draft.text,thought,anchor:{x:draft.x,y:draft.y}};
 if(typeof draft.originalSelection==='string'&&draft.originalSelection!==draft.text)card.originalSelection=draft.originalSelection;
 if(draft.sourceAnchor)card.sourceAnchor=draft.sourceAnchor;
 if(index>=0)cards[index]=card;else cards.push(card);p.cards=cards;p.updated=Date.now();
 if(!persist()){p.cards=previous;p.updated=updated;toast('便签未保存，请检查浏览器存储');return}
 closeReadingNote();showCards();render();renderReadingNotePins();toast('便签已保存');
};
noteDialog.querySelector('.reading-note-delete').onclick=()=>{
 const draft=editingReadingNote,p=draft&&papers.find(x=>x.id===draft.owner);if(!p||!draft.id)return;
 const card=(Array.isArray(p.cards)?p.cards:[]).find(item=>item?.id===draft.id),count=Array.isArray(card?.researchEvidence)?card.researchEvidence.length:0;
 let prepared;try{prepared=preparePlanRelocation((paper,card)=>paper.id===p.id&&card.id===draft.id)}catch(error){alert(error.message);return}
 if(!confirm('删除这条便签？'+(count?'关联的 '+count+' 条研究证据也会删除。':'')+(prepared.moved?'其中的 '+prepared.moved+' 个验证计划将转移到同一问题的其他证据，原证据快照保留。':'')+'此操作不可撤销。'))return;
 try{commitPlanRelocation(prepared,copy=>{const paper=copy.find(x=>x.id===p.id);paper.cards=(paper.cards||[]).filter(x=>x.id!==draft.id);paper.updated=Date.now()})}catch(error){alert(error.message);return}
 closeReadingNote();showCards();render();renderReadingNotePins();
};
function renderReadingNotePins(only=null){
 const p=getPaper();
 for(const s of only?[only]:pdfFlow.active){
  s.el.querySelectorAll('.reading-note-pin').forEach(x=>x.remove());
  if(!p||!readingDocument||pdfOwner!==p.id||!readingFingerprint||!s.el.dataset.ready)continue;
  for(const card of Array.isArray(p.cards)?p.cards:[]){
   const a=card?.sourceAnchor;
   if(card?.type!=='便签'||a?.pdfSha256!==readingFingerprint||!validPdfSourceAnchor(a,Number(card.page),card.text))continue;
   const part=pdfAnchorParts(a).find(part=>part.page===s.n);
   if(!part)continue;
   const pin=document.createElement('button');pin.type='button';pin.className='reading-note-pin';pin.title='查看本页便签';
   pin.setAttribute('aria-label','查看第 '+s.n+' 页的便签');pin.style.top=(Math.max(.01,Math.min(.96,part.rects[0][1]))*100)+'%';
   pin.onclick=()=>showReadingNote({owner:p.id,id:card.id,text:card.text||'',thought:card.thought||'',page:a.page,sourceAnchor:a,x:card.anchor?.x,y:card.anchor?.y});
   s.el.append(pin);
  }
 }
}
$('#pdfFrame').addEventListener('paper-paint',e=>renderReadingNotePins(e.detail));
$('#pdfFrame').addEventListener('paper-clear',hideSelectionTools);
const showCardsBeforeSelectionReview=showCards;showCards=function(){
 showCardsBeforeSelectionReview();const p=getPaper();if(!p||!Array.isArray(p.cards))return;
 document.querySelectorAll('#cardList [data-index]').forEach(box=>{
  const index=Number(box.dataset.index),card=p.cards[index];if(!card)return;
  if(card.originalSelection&&card.originalSelection!==card.text){const details=document.createElement('details'),summary=document.createElement('summary'),content=document.createElement('p');details.className='original-selection';summary.textContent='查看校对前的原始选区';content.textContent=card.originalSelection;details.append(summary,content);box.append(details)}
  const details=document.createElement('details'),summary=document.createElement('summary'),help=document.createElement('p'),button=document.createElement('button'),status=document.createElement('p');
  details.className='source-relink';summary.textContent='关联原文位置';help.textContent='先展开此处，再在当前 PDF 中选中与笔记原文相同的文字，点击下方按钮。允许换行和空格不同。';button.type='button';button.className='secondary';button.textContent='将选区关联到这条笔记';status.className='source-relink-status';status.setAttribute('role','status');
  button.addEventListener('mousedown',event=>event.preventDefault());
  button.onclick=()=>{
   if(selected!==p.id||getPaper()!==p||p.cards[index]!==card){status.textContent='论文或笔记已变化，请重新操作。';return}
   const selection=getPdfSelection();if(!selection||!readingDocument||pdfOwner!==p.id){status.textContent='请先在当前论文的 PDF 中选中文字。';return}
   if(selection.mayCrossColumns){status.textContent='选区可能跨栏，请重新选择同一段原文。';return}
   if(selection.trimmed&&samePdfSelectionText(selection.trimmed.quote,card.text)){
    selection.text=selection.trimmed.quote;selection.sourceAnchor=selection.trimmed;
   }
   if(!samePdfSelectionText(selection.text,card.text)){status.textContent='选中文字与笔记原文不一致，请重新选择；只有空格或换行可以不同。';return}
   if(!selection.sourceAnchor){status.textContent='无法确认 PDF 或选区位置，请重新打开 PDF 后再试。';return}
   const previous=p.cards,updated=p.updated,notes=p.cards.slice(),relocated={...card,page:String(selection.page),sourceAnchor:{...selection.sourceAnchor,quote:card.text.trim()}};
   if(card.type==='便签'){const point=readingSelectionFromPdfSelection(selection);relocated.anchor={x:point.x,y:point.y}}
   notes[index]=relocated;p.cards=notes;p.updated=Date.now();if(!persist()){p.cards=previous;p.updated=updated;status.textContent='关联未保存，请检查浏览器存储。';return}
   showCards();render();renderReadingNotePins();toast('已关联原文位置，可点击“定位原文”');
  };
  details.append(summary,help,button,status);box.append(details);
 });
};
for(const type of ['input','change','click'])$('#cardList').addEventListener(type,()=>renderReadingNotePins());
const closeReaderBeforeReadingNotes=closeReader;
closeReader=function(){hideSelectionTools();if(noteDialog.open)closeReadingNote();if(selectionReview.open)selectionReview.close();closeReaderBeforeReadingNotes()};
