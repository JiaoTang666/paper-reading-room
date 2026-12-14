'use strict';
(()=>{
 const key='guanlan-handbook-v1';
 const example={id:'segmentation-example',topic:'图像分割',title:'从像素分类到实例分割 · 示例',text:`一张照片中有两辆自行车。模型需要回答什么？

语义分割  ·  哪些像素属于自行车？两辆车共享同一个类别标签。
实例分割  ·  每辆车分别占哪些像素？同类物体也要分开编号。
全景分割  ·  每个像素属于什么类别？对可计数的物体，还要区分实例。

评价指标  ·  试着手算一次
假设前景预测正确 80 个像素，误报 20 个，漏掉 10 个。
IoU = TP / (TP + FP + FN) = 80 / 110 ≈ 72.7%
Dice = 2TP / (2TP + FP + FN) = 160 / 190 ≈ 84.2%
同一张掩码，两个分数不同。对比论文时先确认指标、类别平均方式、背景和空掩码的处理。

实验检查
□ 两个方法是否使用相同的数据划分、输入尺寸与预训练权重？
□ 按物体大小分组后，改进主要来自哪一组？
□ 细小目标、遮挡和边界模糊时，误差集中在哪里？

下一次阅读
记录一篇论文的关键证据、原文页码，以及自己想复现的对照实验。`};
 const dialog=document.createElement('dialog');dialog.className='wb-dialog gl-book';dialog.id='knowledgeBook';
 dialog.setAttribute('aria-label','知识簿');
 dialog.innerHTML=`<header><h2>知识簿</h2><span role="status"></span><button class="icon-button" aria-label="关闭知识簿">×</button></header>
 <div class="kb-grid"><aside><button class="primary" id="kbNew">＋ 新建知识点</button>
 <input type="search" id="kbSearch" placeholder="搜索方向、标题或正文" aria-label="搜索知识簿"><nav aria-label="知识点"></nav>
 <div><button class="gl-btn" id="kbExport">导出知识簿</button><button class="gl-btn" id="kbLoad">导入</button><input type="file" accept=".json" hidden></div></aside>
 <section><div class="kb-meta"><input id="kbTopic" list="kbTopics" aria-label="研究方向" placeholder="研究方向"><datalist id="kbTopics"></datalist>
 <select aria-label="插入提纲"><option value="">插入提纲</option><option>概念辨析</option><option>方法拆解</option><option>实验复盘</option></select></div>
 <input id="kbTitle" aria-label="知识点标题" placeholder="给这个知识点起一个标题"><textarea id="kbText" aria-label="知识点正文" placeholder="写下你的理解，或从上方选择提纲…"></textarea>
 <div class="kb-foot"><button class="gl-btn" id="kbRemove">删除此条</button><button class="gl-btn" id="kbMarkdown">导出 Markdown</button></div></section></div>`;
 document.body.append(dialog);
 const find=s=>dialog.querySelector(s),status=find('[role=status]'),search=find('#kbSearch'),menu=find('nav');
 const topic=find('#kbTopic'),title=find('#kbTitle'),text=find('#kbText');
 let items=[],current=null,raw=null,dirty=false;
 function read(){
  raw=localStorage.getItem(key);
  items=raw===null?[{...example}]:JSON.parse(raw);
  if(!Array.isArray(items))throw Error();
 }
 function persistNotes(){
  dirty=true;
  try{
   if(localStorage.getItem(key)!==raw){status.textContent='另一窗口已修改，请先导出当前内容';return false}
   const next=JSON.stringify(items);localStorage.setItem(key,next);raw=next;
   status.textContent='已保存到此浏览器';dirty=false;return true;
  }catch{status.textContent='未保存，请先导出知识簿';return false}
 }
 function list(){
  const q=search.value.toLowerCase().trim();
  menu.replaceChildren();find('datalist').replaceChildren();
  for(const name of new Set(items.map(x=>x.topic.trim()))){
   if(name)find('datalist').append(new Option(name,name));
   const matches=items.filter(x=>x.topic.trim()===name&&[x.topic,x.title,x.text].join(' ').toLowerCase().includes(q));
   if(!matches.length)continue;
   const label=document.createElement('h3');label.textContent=name||'未分类';menu.append(label);
   for(const item of matches){
    const b=document.createElement('button');b.className='gl-entry';b.textContent=item.title||'无标题';
    b.setAttribute('aria-current',String(current===item));b.onclick=()=>edit(item);menu.append(b);
   }
  }
  if(!menu.childElementCount)menu.textContent=items.length?'没有匹配的知识点':'新建一个知识点开始记录';
 }
 function edit(item){
  current=item;find('section').hidden=!item;
  topic.value=item?.topic||'';title.value=item?.title||'';text.value=item?.text||'';text.scrollTop=0;list();
 }
 function change(){
  Object.assign(current,{topic:topic.value,title:title.value,text:text.value});
  persistNotes();list();
 }
 for(const el of [topic,title,text])el.oninput=change;
 search.oninput=list;
 function show(seed){
  if(!dirty){try{read()}catch{toast('知识簿无法读取，原数据未覆盖');return}status.textContent='保存在此浏览器 · 请单独导出备份'}
  search.value='';dialog.showModal();edit(items.find(x=>x.id===current?.id)||items[0]);
  if(seed)add(seed);
 }
 function add(seed={}){
  const item={id:makeId(),topic:current?.topic||'',title:'',text:'',...seed};
  search.value='';items.unshift(item);edit(item);persistNotes();title.focus();title.select();
 }
 const open=document.createElement('button');open.className='gl-btn';open.textContent='知识簿';open.id='kbOpen';
 open.onclick=()=>show();$('.topbar .brand').after(open);
 find('#kbNew').onclick=()=>add();
 find('header button').onclick=()=>dialog.close();
 find('#kbRemove').onclick=()=>{
  if(!confirm('确定删除当前知识点？'))return;
  items=items.filter(x=>x!==current);edit(items[0]);persistNotes();
 };
 find('select').onchange=e=>{
  const parts={'概念辨析':['一句话定义','容易混淆的概念','例子与反例','参考来源'],
   '方法拆解':['解决什么问题','输入与输出','核心步骤','关键假设','失败条件'],
   '实验复盘':['待验证的判断','基线与控制变量','指标和结果','误差分析','下一次实验']}[e.target.value];
  if(!parts)return;
  text.value+=(text.value?'\n\n':'')+parts.join('\n\n')+'\n';change();text.focus();text.scrollTop=text.scrollHeight;e.target.value='';
 };
 find('#kbExport').onclick=()=>download('观澜知识簿.json',JSON.stringify({format:key,items},null,2),'application/json');
 find('#kbMarkdown').onclick=()=>download('知识点.md','# '+title.value+'\n\n'+topic.value+'\n\n'+text.value,'text/markdown');
 const file=find('[type=file]');find('#kbLoad').onclick=()=>file.click();
 file.onchange=async()=>{
  try{
   if(!file.files[0])return;
   const data=JSON.parse(await file.files[0].text());
   if(data.format!==key||!Array.isArray(data.items)||!data.items.every(x=>['topic','title','text'].every(k=>typeof x?.[k]==='string')))throw Error();
   const added=data.items.filter(x=>!items.some(y=>x.topic===y.topic&&x.title===y.title&&x.text===y.text))
    .map(({topic,title,text})=>({topic,title,text,id:makeId()}));
   if(!added.length){status.textContent='没有新内容';return}
   items.unshift(...added);edit(added[0]);persistNotes();
  }catch{status.textContent='请选择知识簿导出的 JSON 文件'}finally{file.value=''}
 };
 const pane=$('[data-pane=notes]'),free=pane.querySelector('[name=freeNote]'),high=pane.querySelector('[name=highlight]');
 const extract=document.createElement('button');extract.type='button';extract.className='gl-btn kb-collect';extract.textContent='存入知识簿';
 extract.onclick=()=>{
  const p=getPaper();if(!p)return;
  const part=el=>el.value.substring(el.selectionStart,el.selectionEnd);
  const note=part(free)||part(high)||[free.value,high.value].filter(Boolean).join('\n\n');
  if(!note.trim()){toast('先写下自由记录或论文亮点');return}
  show({title:p.title||'论文笔记',text:note+'\n\n来源 · '+(p.title||p.pdfName||'未命名论文'),topic:Array.isArray(p.topics)?p.topics[0]||'':p.topics||''});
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
