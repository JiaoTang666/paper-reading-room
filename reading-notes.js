'use strict';
// Annotations stay in the existing paper record and are included in its backups.
const selectionTools=document.createElement('div');
selectionTools.className='selection-tools';selectionTools.hidden=true;
selectionTools.innerHTML='<button type="button" data-selection-action="note">✎ 添加便签</button><button type="button" data-selection-action="translate">翻译选中内容</button>';
document.body.append(selectionTools);
const noteDialog=document.createElement('dialog');noteDialog.className='reading-note-dialog';
noteDialog.innerHTML='<form method="dialog"><div class="reading-note-head"><strong>阅读便签</strong><button type="button" class="reading-note-close" aria-label="关闭">×</button></div><p class="reading-note-page"></p><blockquote class="reading-note-quote"></blockquote><label>我的备注<textarea class="reading-note-input" maxlength="6000" placeholder="写下你的理解、疑问或灵感…"></textarea></label><div class="reading-note-actions"><button type="button" class="reading-note-delete">删除</button><span></span><button type="button" class="reading-note-cancel">取消</button><button type="button" class="reading-note-save">保存便签</button></div></form>';
document.body.append(noteDialog);
let selectedReadingText=null,editingReadingNote=null;
const hideSelectionTools=()=>{selectionTools.hidden=true;selectedReadingText=null};
function captureReadingSelection(){
 const selection=window.getSelection(),layer=$('#pdfTextLayer'),page=$('#pdfPageCanvas');
 if(!readingDocument||!selection||selection.isCollapsed||!layer||!layer.contains(selection.anchorNode)||!layer.contains(selection.focusNode)){hideSelectionTools();return}
 const text=selection.toString().trim();if(!text||text.length>8000){hideSelectionTools();return}
 const rect=selection.getRangeAt(0).getBoundingClientRect(),pageRect=page.getBoundingClientRect();if(!rect.width||!rect.height)return;
 selectedReadingText={text,page:readingPage,owner:selected,x:Math.max(0,Math.min(1,(rect.right-pageRect.left)/pageRect.width)),y:Math.max(0,Math.min(1,(rect.top-pageRect.top)/pageRect.height))};
 selectionTools.hidden=false;selectionTools.style.left=Math.max(8,Math.min(window.innerWidth-230,rect.left))+'px';selectionTools.style.top=Math.max(8,rect.top-48)+'px';
}
$('#pdfFrame').addEventListener('mouseup',()=>setTimeout(captureReadingSelection,0));
$('#pdfFrame').addEventListener('keyup',e=>{if(e.shiftKey||e.key==='Shift')captureReadingSelection()});
$('#pdfFrame').addEventListener('scroll',hideSelectionTools);
document.addEventListener('pointerdown',e=>{if(!selectionTools.contains(e.target)&&!$('#pdfFrame').contains(e.target))hideSelectionTools()});
selectionTools.addEventListener('mousedown',e=>e.preventDefault());
selectionTools.addEventListener('click',e=>{
 const action=e.target.closest('[data-selection-action]')?.dataset.selectionAction,selection=selectedReadingText;
 if(!action||!selection||selection.owner!==selected)return;
 if(action==='translate'){setAiSource(selection.text,selection.page);$('#aiDialog').scrollTo({top:0,behavior:'smooth'});toast('已送入翻译区')}
 else showReadingNote({...selection,id:null,thought:''});
 hideSelectionTools();
});
function showReadingNote(note){
 editingReadingNote=note;noteDialog.querySelector('.reading-note-page').textContent='第 '+note.page+' 页 · '+(note.id?'编辑便签':'新建便签');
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
 if(index>=0)cards[index]=card;else cards.push(card);p.cards=cards;p.updated=Date.now();
 if(!persist()){p.cards=previous;p.updated=updated;toast('便签未保存，请检查浏览器存储');return}
 closeReadingNote();showCards();render();renderReadingNotePins();toast('便签已保存');
};
noteDialog.querySelector('.reading-note-delete').onclick=()=>{
 const draft=editingReadingNote,p=draft&&papers.find(x=>x.id===draft.owner);if(!p||!draft.id||!confirm('删除这条便签？'))return;
 const previous=p.cards,updated=p.updated;p.cards=(p.cards||[]).filter(x=>x.id!==draft.id);p.updated=Date.now();
 if(!persist()){p.cards=previous;p.updated=updated;toast('删除未保存');return}closeReadingNote();showCards();render();renderReadingNotePins();
};
function renderReadingNotePins(){
 const page=$('#pdfPageCanvas');page?.querySelectorAll('.reading-note-pin').forEach(x=>x.remove());
 const p=getPaper();if(!page||!p||!readingDocument||pdfOwner!==p.id)return;
 (Array.isArray(p.cards)?p.cards:[]).filter(c=>c?.type==='便签'&&Number(c.page)===readingPage&&Number.isFinite(c.anchor?.y)).forEach(card=>{
  const pin=document.createElement('button');pin.type='button';pin.className='reading-note-pin';pin.textContent='✎';pin.title='查看本页便签';pin.setAttribute('aria-label','查看第 '+readingPage+' 页的便签');pin.style.top=(Math.max(.01,Math.min(.96,card.anchor.y))*100)+'%';
  pin.onclick=()=>showReadingNote({owner:p.id,id:card.id,text:card.text||'',thought:card.thought||'',page:readingPage,x:card.anchor.x,y:card.anchor.y});page.append(pin);
 });
}
const renderPageBeforeReadingNotes=renderPdfPage;
renderPdfPage=async function(n){hideSelectionTools();const result=await renderPageBeforeReadingNotes(n);renderReadingNotePins();const hint=$('.pdf-note-hint'),layer=$('#pdfTextLayer');if(hint&&readingDocument&&layer)hint.textContent=layer.textContent.trim()?'选中正文后，可直接翻译或添加便签。':'本页没有可选文字，可能是扫描图片；需要先进行 OCR。';return result};
for(const type of ['input','change','click'])$('#cardList').addEventListener(type,()=>renderReadingNotePins());
const closeReaderBeforeReadingNotes=closeReader;
closeReader=function(){hideSelectionTools();if(noteDialog.open)closeReadingNote();closeReaderBeforeReadingNotes()};
