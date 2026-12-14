'use strict';
// A question is derived from evidence stored with its source card, so existing backups retain it.
(()=>{
 const dialog=$('#evidenceDialog'),question=$('#evidenceQuestion'),newQuestion=$('#evidenceNewQuestion'),paper=$('#evidencePaper'),card=$('#evidenceCard'),list=$('#evidenceList'),status=$('#evidenceStatus');
 const stances=['待核查','支持','相反或限制','背景'];

 const norm=value=>String(value||'').normalize('NFKC').replace(/\s+/g,' ').trim().toLocaleLowerCase();
 const short=(value,n=110)=>{const v=String(value||'').replace(/\s+/g,' ').trim();return v.length>n?v.slice(0,n)+'…':v};
 function allEntries(){
  const result=[];
  for(const p of papers)for(const c of Array.isArray(p.cards)?p.cards:[]){if(!c||typeof c!=='object')continue;for(const e of Array.isArray(c.researchEvidence)?c.researchEvidence:[])if(e&&typeof e.id==='string'&&typeof e.question==='string'&&norm(e.question))result.push({paper:p,card:c,evidence:e})}
  return result;
 }
 function questionOptions(selectedValue=''){
  const questions=new Map();for(const item of allEntries()){const q=item.evidence.question.trim(),key=norm(q);if(!questions.has(key))questions.set(key,q)}
  question.innerHTML='<option value="">选择或输入研究问题</option>'+[...questions.values()].map(q=>'<option value="'+esc(q)+'">'+esc(q)+'</option>').join('');
  const match=[...questions.values()].find(q=>norm(q)===norm(selectedValue));question.value=match||'';
 }
 function sources(){
  const old=paper.value;paper.innerHTML='<option value="">选择论文</option>'+papers.filter(p=>Array.isArray(p.cards)&&p.cards.some(c=>c&&(String(c.text||'').trim()||String(c.thought||'').trim()))).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.title||'未命名论文')+'</option>').join('');
  paper.value=[...paper.options].some(x=>x.value===old)?old:'';sourceCards();
 }
 function sourceCards(){
  const p=papers.find(x=>x.id===paper.value),cards=Array.isArray(p?.cards)?p.cards:[];
  card.innerHTML='<option value="">选择摘录或亮点卡</option>'+cards.map((c,i)=>c&&(String(c.text||'').trim()||String(c.thought||'').trim())?'<option value="'+i+'">'+esc((c.page?'第 '+c.page+' 页 · ':'')+(c.type||'笔记')+' · '+short(c.text||c.thought,70))+'</option>':'').join('');
 }
 function currentQuestion(){return newQuestion.value.trim()||question.value}
 function showEntries(){
  const wanted=norm(question.value),items=allEntries().filter(x=>norm(x.evidence.question)===wanted);
  if(!wanted){list.innerHTML='<div class="evidence-empty">选择一个已有问题，或输入新问题并关联摘录。</div>';return}
  if(!items.length){list.innerHTML='<div class="evidence-empty">这个问题还没有关联证据。</div>';return}
  list.innerHTML='<div class="evidence-summary">'+esc(question.value)+'<span>'+items.length+' 条证据 · 请核对来源</span></div>'+items.map(({paper:p,card:c,evidence:e},index)=>'<article class="evidence-item" data-paper-id="'+esc(p.id)+'" data-card-id="'+esc(c.id||'')+'" data-evidence-id="'+esc(e.id)+'"><div class="evidence-item-head"><div><label class="evidence-choice"><input type="checkbox" data-evidence-include checked> E'+(index+1)+' 参与 AI 分析</label><strong>'+esc(p.title||'未命名论文')+'</strong></div><span>'+esc((c.page?'第 '+c.page+' 页':'未记录页码')+' · '+(c.type||'笔记'))+'</span></div><blockquote>'+esc(c.text||'（此卡没有摘录原文）')+'</blockquote>'+(c.thought?'<p class="evidence-original-note">原卡片中的理解：'+esc(c.thought)+'</p>':'')+'<div class="evidence-item-controls"><label>与问题的关系<select data-evidence-stance>'+stances.map(s=>'<option'+(s===(e.stance||'待核查')?' selected':'')+'>'+esc(s)+'</option>').join('')+'</select></label><label>我的判断<textarea data-evidence-note maxlength="3000" placeholder="为什么相关？还需要核实什么？">'+esc(e.note||'')+'</textarea></label><div class="evidence-item-actions"><button type="button" class="secondary" data-evidence-jump>查看论文</button><button type="button" class="secondary" data-evidence-save>保存判断</button><button type="button" class="evidence-remove" data-evidence-remove>移除关联</button></div></div></article>').join('');
 }
 function saveCards(p,next){
  const before=p.cards,updated=p.updated;p.cards=next;p.updated=Date.now();
  if(!persist()){p.cards=before;p.updated=updated;status.textContent='未能保存，请检查浏览器存储。';return false}
  render();return true;
 }
 $('#evidenceOpen').onclick=()=>{if(timer)save();newQuestion.value='';questionOptions();sources();showEntries();status.textContent='摘录由你手动关联，文字和页码请对照 PDF 核对。';dialog.showModal()};
 $('#evidenceReaderOpen').onclick=()=>$('#evidenceOpen').click();
 $('#evidenceClose').onclick=()=>dialog.close();paper.onchange=sourceCards;
 question.onchange=()=>{newQuestion.value='';showEntries();};
 newQuestion.addEventListener('input',()=>{if(newQuestion.value.trim())question.value=''});
 $('#evidenceAdd').onclick=()=>{
  const q=currentQuestion(),p=papers.find(x=>x.id===paper.value),index=Number(card.value);
  if(!q||q.length>200){status.textContent='请选择已有问题或输入不超过 200 字的问题。';return}
  if(!p||card.value===''||!Number.isInteger(index)||!p.cards?.[index]){status.textContent='请选择有内容的论文摘录或亮点卡。';return}
  const original=p.cards[index];if(!String(original.text||'').trim()&&!String(original.thought||'').trim()){status.textContent='这张卡没有内容，请重新选择。';return}
  const previous=Array.isArray(original.researchEvidence)?original.researchEvidence:[];
  if(previous.some(e=>norm(e?.question)===norm(q))){status.textContent='这张卡已经关联该问题，请在下方修改判断。';questionOptions(q);newQuestion.value='';showEntries();return}
  const updated={...original,id:typeof original.id==='string'&&original.id?original.id:makeId(),researchEvidence:[...previous,{id:makeId(),question:q,stance:stances.includes($('#evidenceStance').value)?$('#evidenceStance').value:'待核查',note:''}]},cards=p.cards.slice();cards[index]=updated;
  if(!saveCards(p,cards))return;newQuestion.value='';questionOptions(q);sources();showEntries();status.textContent='证据已关联，可记录为什么相关并核对原文。';
 };
 list.onclick=async event=>{
  const box=event.target.closest('[data-evidence-id]');if(!box)return;
  const p=papers.find(x=>x.id===box.dataset.paperId),index=Array.isArray(p?.cards)?p.cards.findIndex(c=>c?.id===box.dataset.cardId):-1,c=index>=0?p.cards[index]:null,e=c?.researchEvidence?.find(x=>x?.id===box.dataset.evidenceId);if(!p||!c||!e){status.textContent='来源已变化，请重新打开研究证据。';return}
  if(event.target.closest('[data-evidence-jump]')){
   dialog.close();open(p.id);setTab('notes');const page=Number(c.page);
   if(Number.isInteger(page)&&page>0){await $('#openReader').onclick();if(selected!==p.id)return;if(readingDocument&&page<=readingDocument.numPages)await renderPdfPage(page);else toast('请确认已关联原 PDF，或检查页码')}
   else toast('此卡未记录页码，已打开论文笔记');return;
  }
  const removing=!!event.target.closest('[data-evidence-remove]'),saving=!!event.target.closest('[data-evidence-save]');if(!removing&&!saving)return;
  if(removing){
   let prepared;try{prepared=preparePlanRelocation((paper,card,entry)=>paper.id===p.id&&card.id===c.id&&entry.id===e.id)}catch(err){status.textContent=err.message;return}
   if(!confirm('移除此研究问题与摘录的关联？原摘录不会删除。'+(prepared.moved?'其中的 '+prepared.moved+' 个验证计划将转移到同一问题的其他证据，原证据快照保留。':'')))return;
   try{commitPlanRelocation(prepared,copy=>{const cp=copy.find(x=>x.id===p.id),cc=cp.cards.find(x=>x?.id===c.id);cc.researchEvidence=cc.researchEvidence.filter(x=>x?.id!==e.id);cp.updated=Date.now()})}catch(err){status.textContent=err.message;return}
   const oldQuestion=question.value;render();questionOptions(oldQuestion);showEntries();status.textContent=prepared.moved?'已移除关联，验证计划已转移，原摘录仍保留。':'已移除关联，原摘录仍保留。';return;
  }
  const stance=box.querySelector('[data-evidence-stance]').value,note=box.querySelector('[data-evidence-note]').value.trim();
  const next=c.researchEvidence.map(x=>saving&&x?.id===e.id?{...x,stance:stances.includes(stance)?stance:'待核查',note}:x);
  const cards=p.cards.slice();cards[index]={...c,researchEvidence:next};const oldQuestion=question.value;if(!saveCards(p,cards))return;
  if(removing){questionOptions(oldQuestion);showEntries()}

  status.textContent=removing?'已移除关联，原摘录仍保留。':'判断已保存。';
 };
 list.addEventListener('change',event=>{if(event.target.matches('[data-evidence-stance], [data-evidence-note]'))event.target.closest('[data-evidence-id]')?.querySelector('[data-evidence-save]')?.click()});
 $('#evidenceExport').onclick=()=>{
  const q=question.value,items=allEntries().filter(x=>norm(x.evidence.question)===norm(q));if(!q||!items.length){status.textContent='请先选择一个已有研究问题。';return}
  let out='# '+q+'\n\n以下内容由读者手动关联，摘录和判断需对照原文核实。\n';
  for(const {paper:p,card:c,evidence:e} of items)out+='\n## '+(p.title||'未命名论文')+(c.page?' · 第 '+c.page+' 页':' · 未记录页码')+'\n\n关系：'+(e.stance||'待核查')+'\n\n摘录或笔记：\n\n'+(c.text||'（无原文摘录）')+'\n\n原卡片理解：'+(c.thought||'')+'\n\n我的判断：'+(e.note||'')+'\n';
  download(('研究问题-'+q).replace(/[\\/:*?"<>|]/g,'_').slice(0,80)+'.md',out,'text/markdown;charset=utf-8');status.textContent='已发起导出；PDF 原文件未包含在 Markdown 中。';
 };
})();
