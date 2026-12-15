'use strict';
(()=>{
 const key='guanlan-handbook-v1';
 const book=document.createElement('main');book.id='knowledgeBook';book.hidden=true;
 book.setAttribute('aria-label','拾墨笔记本');
 book.innerHTML=`<header><button id="kbBack">← 返回</button><h2>拾墨</h2>
 <button id="kbIndex" aria-expanded="false">目录</button>
 <span role="status"></span><details><summary aria-label="更多操作">•••</summary><div>
 <label>分类<input id="kbTopic" list="kbTopics" placeholder="可选"></label><datalist id="kbTopics"></datalist>
 <button id="kbMarkdown">导出当前笔记</button><button id="kbExport">备份全部笔记</button>
 <button id="kbLoad">导入备份</button><input type="file" accept=".json" hidden>
 <button id="kbRemove">删除当前笔记</button></div></details></header>
 <div class="ink-layout"><aside><button id="kbNew">＋ 写一页</button>
 <input type="search" id="kbSearch" placeholder="搜索笔记" aria-label="搜索笔记"><nav aria-label="笔记目录"></nav></aside>
 <section><input id="kbTitle" aria-label="标题" placeholder="无题"><textarea id="kbText" aria-label="正文" placeholder="在此落笔…" spellcheck="false"></textarea></section></div>`;
 document.body.append(book);
 const find=s=>book.querySelector(s),status=find('[role=status]'),search=find('#kbSearch'),menu=find('nav');
 const topic=find('#kbTopic'),title=find('#kbTitle'),text=find('#kbText');
 let items=[],current=null,raw=null,dirty=false;
 // Match the unedited legacy sample, including copies restored from old backups.
 function isSample(x){
  return x?.topic==='图像分割'&&x.title==='从像素分类到实例分割 · 示例'&&
   typeof x.text==='string'&&x.text.length===430&&
   [...x.text].reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619)>>>0,2166136261)===2010002907
 }
 function read(){
  raw=localStorage.getItem(key);
  items=raw===null?[]:JSON.parse(raw);
  if(!Array.isArray(items))throw Error();
  items=items.filter(x=>!isSample(x));
 }
 function persistNotes(){
  dirty=true;
  try{
   if(localStorage.getItem(key)!==raw){status.textContent='另一窗口已修改，请先导出当前内容';return false}
   const next=JSON.stringify(items);localStorage.setItem(key,next);raw=next;
   status.textContent='已保存';dirty=false;return true;
  }catch{status.textContent='未保存，请先导出拾墨';return false}
 }
 function list(){
  const q=search.value.toLowerCase().trim();
  menu.replaceChildren();find('datalist').replaceChildren();
  for(const name of new Set(items.map(x=>x.topic.trim()))){
   if(name)find('datalist').append(new Option(name,name));
   const matches=items.filter(x=>x.topic.trim()===name&&[x.topic,x.title,x.text].join(' ').toLowerCase().includes(q));
   if(!matches.length)continue;
   if(name){const label=document.createElement('h3');label.textContent=name||'未分类';menu.append(label)}
   for(const item of matches){
    const b=document.createElement('button');b.className='gl-entry';b.textContent=item.title.trim()||item.text.trim().split('\n')[0].slice(0,30)||'无题';
    b.setAttribute('aria-current',String(current===item));b.onclick=()=>{edit(item);text.focus()};menu.append(b);
   }
  }
  if(!menu.childElementCount)menu.textContent=items.length?'没有匹配的笔记':'还没有笔记';
 }
 const places=new Map()
 function remember(){
  if(current&&items.includes(current))places.set(current.id,[text.selectionStart,text.selectionEnd,text.scrollTop])
 }
 function edit(item){
  if(!book.hidden&&current!==item&&document.activeElement!==originFocus)remember()
  current=item||{id:makeId(),title:'',text:'',topic:''};
  toggleIndex(false);find('details').open=false;
  if(item)try{sessionStorage.setItem(key+'-last',item.id)}catch{}
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)find('section').animate([{opacity:.5,transform:'translateY(4px)'},{opacity:1,transform:'none'}],{duration:260});
  topic.value=item?.topic||'';title.value=item?.title||'';text.value=item?.text||'';
  const [start,end,top]=places.get(current.id)||[0,0,0]
  text.setSelectionRange(start,end);text.scrollTop=top;list();
  if(!dirty)status.textContent=''
 }
 function change(){
  if(!items.includes(current))items.unshift(current);
  Object.assign(current,{topic:topic.value,title:title.value,text:text.value});
  persistNotes();list();
  try{sessionStorage.setItem(key+'-last',current.id)}catch{}
 }
 for(const el of [topic,title,text])el.oninput=change;
 search.oninput=list;
 title.onkeydown=e=>{
  if(e.key==='Enter'&&!e.isComposing){e.preventDefault();text.focus()}
 }
 book.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){
   e.preventDefault()
   if(items.includes(current))persistNotes()
  }
  e.stopPropagation()
 })
 const index=find('#kbIndex')
 function toggleIndex(value){book.classList.toggle('index-open',value);index.setAttribute('aria-expanded',String(value))}
 index.onclick=()=>toggleIndex(!book.classList.contains('index-open'))
 let originFocus,previousTitle
 function show(seed){
  if(!book.hidden)return
  if(!dirty){try{read()}catch{toast('拾墨无法读取，原数据未覆盖');return}status.textContent=''}
  originFocus=document.activeElement;previousTitle=document.title;document.title='拾墨 · 观澜'
  book.hidden=false;document.body.classList.add('ink-writing')
  search.value='';let id=current?.id
  try{id=id||sessionStorage.getItem(key+'-last')}catch{}
  edit(items.find(x=>x.id===id)||items[0])
  if(seed)add(seed);else if(matchMedia('(min-width:741px)').matches)text.focus()
 }
 function enter(seed){
  if(location.hash!=='#shimo')history.pushState({shimo:true},'','#shimo')
  show(seed)
 }
 function leave(){
  if(book.hidden)return
  remember();book.hidden=true;document.title=previousTitle;document.body.classList.remove('ink-writing')
  originFocus?.focus({preventScroll:true})
 }
 function back(){
  if(history.state?.shimo)history.back()
  else{history.replaceState(null,'',location.pathname+location.search);leave()}
 }
 window.addEventListener('popstate',()=>location.hash==='#shimo'?show():leave())
 window.addEventListener('keydown',e=>{
  if(book.hidden||e.isComposing)return
  if(e.key==='Escape'){
   e.preventDefault();e.stopImmediatePropagation()
   if(find('details').open)find('details').open=false
   else if(book.classList.contains('index-open'))toggleIndex(false)
   else back()
  }
 },true)
 book.addEventListener('click',e=>{if(!e.target.closest('details')||e.target.closest('details button'))find('details').open=false})
 function add(seed){
  search.value=''
  edit()
  if(seed){Object.assign(current,seed);items.unshift(current);edit(current);persistNotes()}
  title.focus();title.select()
 }
 window.collectTranslation=enter
 const open=document.createElement('button');open.className='gl-btn';open.textContent='拾墨';open.id='kbOpen';
 open.onclick=()=>enter();$('.topbar .brand').after(open);
 find('#kbNew').onclick=()=>add();
 find('#kbBack').onclick=back;
 if(location.hash==='#shimo')show();
 find('#kbRemove').onclick=()=>{
  if(!confirm('确定删除当前笔记？'))return;
  places.delete(current.id);search.value='';items=items.filter(x=>x!==current);edit(items[0]);persistNotes();
 };
 find('#kbExport').onclick=()=>download('拾墨.json',JSON.stringify({format:key,items},null,2),'application/json');
 find('#kbMarkdown').onclick=()=>download((title.value.trim().replace(/[\\/:*?"<>|]/g,'_').slice(0,80)||'笔记')+'.md','# '+title.value+'\n\n'+topic.value+'\n\n'+text.value,'text/markdown');
 const file=find('[type=file]');find('#kbLoad').onclick=()=>file.click();
 file.onchange=async()=>{
  try{
   if(!file.files[0])return;
   const data=JSON.parse(await file.files[0].text());
   if(data.format!==key||!Array.isArray(data.items)||!data.items.every(x=>['topic','title','text'].every(k=>typeof x?.[k]==='string')))throw Error();
   const added=data.items.filter(x=>!isSample(x)&&!items.some(y=>x.topic===y.topic&&x.title===y.title&&x.text===y.text))
    .map(({topic,title,text})=>({topic,title,text,id:makeId()}));
   if(!added.length){status.textContent='没有新内容';return}
   items.unshift(...added);edit(added[0]);persistNotes();
  }catch{status.textContent='请选择拾墨导出的 JSON 文件'}finally{file.value=''}
 };
 const pane=$('[data-pane=notes]'),free=pane.querySelector('[name=freeNote]'),high=pane.querySelector('[name=highlight]');
 const extract=document.createElement('button');extract.type='button';extract.className='gl-btn kb-collect';extract.textContent='存入拾墨';
 extract.onclick=()=>{
  const p=getPaper();if(!p)return;
  const part=el=>el.value.substring(el.selectionStart,el.selectionEnd);
  const note=part(free)||part(high)||[free.value,high.value].filter(Boolean).join('\n\n');
  if(!note.trim()){toast('先写下自由记录或论文亮点');return}
  enter({title:p.title||'论文笔记',text:note+'\n\n来源 · '+(p.title||p.pdfName||'未命名论文'),topic:Array.isArray(p.topics)?p.topics[0]||'':p.topics||''});
 };
 const row=document.createElement('div');row.className='kb-note-row';
 const count=document.createElement('span');row.append(count,extract);high.closest('.field').after(row);
 function lengths(){count.textContent=(free.value.length+high.value.length)+' 字'}
 free.addEventListener('input',lengths);high.addEventListener('input',lengths);
 new MutationObserver(lengths).observe(pane,{attributes:true,attributeFilter:['class']});lengths();
 const cards=pane.querySelector('.cards-head'),group=document.createElement('details'),summary=document.createElement('summary');
 group.className='structured-notes kb-clips';cards.before(group);group.append(summary,cards,$('#cardList'));
 const refresh=()=>{summary.textContent='原文摘录 · '+(getPaper()?.cards?.length||0)+' 条'};
 new MutationObserver(refresh).observe($('#cardList'),{childList:true});refresh();
 $('#addCard').addEventListener('click',()=>group.open=true);
 document.addEventListener('click',e=>{if(e.target.closest('[data-paper-hit],[data-selection-action=excerpt],[data-review-excerpt],#aiSave'))group.open=true},true);
})();
