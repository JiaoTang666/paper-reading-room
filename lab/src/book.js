import {allPages,migrate,page,id,savePages,tx,restoreRows,textOf,visit} from './store.js'
import {editorAt,el,btn} from './editor.js'
import {FolderPlus,Plus,Search,Trash2,Copy,Star,Download,X,ChevronDown,ChevronRight,Menu,FileText} from 'lucide'
export function createBook(){
 const box=el('dialog','studio');box.id='knowledgeBook'
 box.innerHTML=`<aside class="st-side"><div class="st-brand">观澜 <small>知识簿</small></div>
 <input type="search" placeholder="搜索标题与正文" aria-label="搜索知识簿"><div class="st-new"></div><div class="st-filters"></div><nav></nav>
 <div class="st-count"></div></aside>
 <main><header><div class="st-path"></div><small role="status"></small><div class="st-ops"></div></header>
 <div class="st-tools"></div><div class="st-scroll"><input id="kbTitle" placeholder="无标题" aria-label="页面标题"><article id="kbText"></article></div></main>`
 document.body.append(box)
 const find=s=>box.querySelector(s),tree=find('nav'),ops=find('.st-ops'),title=find('#kbTitle'),root=find('#kbText'),search=find('[type=search]'),status=find('[role=status]'),scroll=find('.st-scroll')
 let rows=[],cur=null,dirty=false,timer,chain=Promise.resolve(true),revision=0,mode='目录',selection=null
 const folded=new Set(),positions=new Map()
 const ready=migrate().then(async()=>{rows=await allPages()})
 ready.catch(()=>toast('知识簿读取失败，旧笔记仍保留'))
 const row=k=>rows.find(p=>p.id===k)
 function lineage(p){
  const a=[]
  while(p&&!a.includes(p)){a.unshift(p);p=row(p.parent)}
  return a
 }
 const trashed=p=>lineage(p).some(x=>x.deleted)
 function change(){
  if(!cur)return
  dirty=true;revision++;status.textContent='正在编辑'
  clearTimeout(timer);timer=setTimeout(flush,420)
 }
 const {editor,hide}=editorAt(root,find('.st-tools'),change,close)
 function flush(){
  clearTimeout(timer)
  if(!dirty||!cur)return chain
  const v=revision,p=cur;p.title=title.value;p.doc=editor.getJSON();p.modified=Date.now()
  dirty=false
  chain=chain.then(async()=>{
   try{await savePages([p]);if(revision===v)status.textContent='已保存到本机';return true}
   catch{dirty=true;status.textContent='保存失败或有冲突，请导出当前页';return false}
  })
  return chain
 }
 async function close(){
  if(!await flush())return false
  hide();selection=null;box.close();return true
 }
 box.addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.isComposing&&find('.st-menu').hidden){e.preventDefault();e.stopPropagation();close()}},true)
 box.oncancel=e=>{e.preventDefault();close()}
 title.oninput=()=>{if(cur){cur.title=title.value;const crumb=find('.st-path button:last-child');if(crumb)crumb.textContent=label(cur);change();const rowName=tree.querySelector('[aria-current=true] .st-name');if(rowName)rowName.textContent=title.value||'无标题'}}
 title.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)editor.commands.focus('start')}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()})
 window.addEventListener('pagehide',flush)
 const label=p=>p.title||'无标题'
 async function persist(items){
  try{await savePages(items);return true}catch{status.textContent='更改未保存，请重新打开';return false}
 }
 async function show(p,force=false){
  if(!await flush())return
  if(!force&&cur===p&&!selection){box.classList.remove('st-nav');return}
  if(cur)positions.set(cur.id,scroll.scrollTop)
  hide();cur=p
  find('main').classList.toggle('st-empty',!p)
  if(!p){root.dataset.page='';title.value='';title.disabled=true;editor.commands.clearContent(false);editor.setEditable(false,false);find('.st-tools').hidden=true;renderPath();renderTree();return}
  root.dataset.page=p.id;title.value=p.title
  // A fresh state prevents undo from crossing page boundaries.
  const doc=editor.schema.nodeFromJSON(p.doc);doc.check()
  const state=editor.state.constructor.create({doc,schema:editor.schema,plugins:editor.state.plugins})
  editor.view.updateState(state)
  editor.setEditable(!trashed(p),false);title.disabled=trashed(p)
  scroll.scrollTop=positions.get(p.id)||0
  if(selection&&!trashed(p)){
   const ref=selection;selection=null
   editor.chain().focus('end').insertContent([{type:'citation',attrs:ref},{type:'paragraph'}]).run()
   change();await flush()
  }
  for(const parent of lineage(p).slice(0,-1))folded.delete(parent.id)
  status.textContent=trashed(p)?'回收站 · 只读':'本机保存'
  renderPath();renderTree()
  if(innerWidth<760)box.classList.remove('st-nav');else box.classList.remove('st-hide')
 }
 async function add(parent=null,copy=null){
  if(!await flush())return
  const item=page(copy?label(copy)+' 副本':'',parent)
  if(copy)item.doc=structuredClone(copy.doc)
  if(!await persist([item]))return
  rows.push(item);search.value='';mode='目录';await show(item);title.focus();title.select()
 }
 function renderPath(){
  const path=find('.st-path')
  path.replaceChildren(btn('页面目录',()=>box.classList.toggle(innerWidth<760?'st-nav':'st-hide'),Menu))
  if(!cur){ops.replaceChildren(btn('关闭',close,X));return}
  const p=cur
  for(const n of lineage(p)){path.append(btn(label(n),()=>show(n)),el('span','','/'))}path.lastChild?.remove()
  const actions=[]
  if(!trashed(p)){
   const fav=btn(p.star?'取消收藏':'收藏',async()=>{if(!await flush())return;p.star=!p.star;await persist([p]);renderPath();renderTree()},Star)
   fav.classList.toggle('st-star',!!p.star)
   actions.push(fav,btn('新建子页',()=>add(p.id),FolderPlus),btn('复制页面',()=>add(p.parent,p),Copy))
  }
  actions.push(btn('导出 Markdown',()=>{
   const content=editor.getMarkdown()
   download(label(p).replace(/[\\/:*?"<>|]/g,'_').slice(0,70)+'.md','# '+title.value+'\n\n'+content,'text/markdown')
  },Download))
  actions.push(btn(trashed(p)?'恢复页面':'移至回收站',async()=>{
   if(!await flush())return
   if(trashed(p)){p.deleted=false;if(trashed(p))p.parent=null;mode='目录'}
   else{if(!confirm('将这一页及其子页移到回收站？'))return;p.deleted=true}
   await persist([p]);await show(p.deleted?rows.find(n=>!trashed(n)):p,true)
  },trashed(p)?null:Trash2),btn('关闭',close,X))
  ops.replaceChildren(...actions)
  find('.st-tools').hidden=trashed(p)
 }
 function renderTree(){
  const q=search.value.trim().toLowerCase(),hierarchy=mode==='目录'&&!q
  find('.st-filters').replaceChildren(...['目录','收藏','最近','回收站'].map(m=>{
   const b=btn(m,()=>{search.value='';mode=m;renderTree()});b.setAttribute('aria-pressed',m===mode);return b
  }))
  const sorted=rows.filter(p=>(mode==='回收站'?trashed(p):!trashed(p))&&(mode!=='收藏'||p.star)&&(!q||(p.title+' '+textOf(p.doc)).toLowerCase().includes(q)))
   .sort((a,b)=>mode==='最近'?b.modified-a.modified:a.rank-b.rank)
  const children=new Map()
  for(const n of sorted){const key=hierarchy?n.parent:null;if(!children.has(key))children.set(key,[]);children.get(key).push(n)}
  tree.replaceChildren()
  const seen=new Set()
  function branch(parent,depth){
   for(const n of children.get(parent)||[]){
    if(seen.has(n.id))continue
    seen.add(n.id)
    const wrap=el('div','st-row');wrap.style.paddingLeft=Math.min(depth,8)*14+'px'
    wrap.setAttribute('aria-current',cur===n)
    const toggle=btn(folded.has(n.id)?'展开':'收起',()=>{if(folded.has(n.id))folded.delete(n.id);else folded.add(n.id);renderTree()},children.has(n.id)?(folded.has(n.id)?ChevronRight:ChevronDown):FileText)
    if(!children.has(n.id))toggle.onclick=()=>show(n)
    const name=btn(label(n),()=>show(n));name.classList.add('st-name')
    wrap.append(toggle,name)
    if(!trashed(n))wrap.append(btn('添加子页',()=>add(n.id),Plus))
    if(hierarchy){
     wrap.draggable=true
     wrap.ondragstart=e=>e.dataTransfer.setData('application/x-page',n.id)
     wrap.ondragover=e=>{e.preventDefault();const r=wrap.getBoundingClientRect();wrap.dataset.drop=e.clientY-r.top<10?'before':r.bottom-e.clientY<10?'after':'in'}
     wrap.ondragleave=()=>delete wrap.dataset.drop
     wrap.ondrop=async e=>{
      e.preventDefault();const moved=row(e.dataTransfer.getData('application/x-page')),where=wrap.dataset.drop;delete wrap.dataset.drop
      if(!moved||lineage(n).includes(moved)||!await flush())return
      moved.parent=where==='in'?n.id:n.parent
      const siblings=sorted.filter(x=>x!==moved&&x.parent===moved.parent)
      siblings.splice(where==='in'?siblings.length:siblings.indexOf(n)+(where==='after'?1:0),0,moved)
      siblings.forEach((x,i)=>x.rank=i)
      await persist(siblings);folded.delete(n.id);renderPath();renderTree()
     }
    }
    tree.append(wrap);if(!folded.has(n.id))branch(n.id,depth+1)
   }
  }
  branch(null,0)
  if(!tree.children.length)tree.append(el('p','','没有匹配的页面'))
  find('.st-count').textContent=selection?'选择页面，即可插入论文引用':rows.filter(x=>!trashed(x)).length+' 个页面 · 浏览器本地'
 }
 const open=async(ref=null)=>{
  try{
   await ready;if(!await flush())return
   rows=await allPages();selection=ref;mode='目录';search.value=''
   box.showModal();box.classList.remove('st-hide');box.classList.toggle('st-nav',!!ref||!rows.some(x=>!trashed(x)))
   const item=row(cur?.id)||rows.find(x=>!x.parent&&!trashed(x))
   if(ref){
    cur=null;root.dataset.page='';title.value='选择目标页面';title.disabled=true;editor.commands.clearContent(false);editor.setEditable(false,false)
    find('.st-tools').hidden=true;renderTree();renderPath()
   }else{await show(item,true);renderPath()}
  }catch(e){console.error(e.name);toast('读取知识簿失败，未覆盖原数据')}
 }
 search.oninput=renderTree
 find('.st-new').append(btn('＋ 新建页面',()=>add()))
 const trigger=btn('知识簿',()=>open());trigger.id='kbOpen';$('.topbar .brand').after(trigger)
 return {open,async snapshot(){
  await ready;if(!await flush())throw Error('知识簿未能保存')
  const data=await allPages()
  for(const p of data)visit(p.doc,n=>{
   if(n.type!=='citation')return
   const a=n.attrs,c=papers.find(x=>x.id===a.paper)?.cards?.find(y=>y.id===a.card)
   if(c)Object.assign(a,{quote:c.text,comment:c.thought,page:c.page})
  })
  return data
 },async restore(data,map){
  await ready
  const restored=restoreRows(data,map,doc=>editor.schema.nodeFromJSON(doc).check())
  await savePages(restored)
  return ()=>tx(['pages'],'readwrite',os=>{for(const p of restored)os('pages').delete(p.id)})
 },linked(paperId){
  return rows.filter(p=>{let match=false;visit(p.doc,n=>{if(n.type==='citation'&&n.attrs.paper===paperId)match=true});return match&&!trashed(p)})
 },async jump(p){await open();await show(row(p.id),true)}}
}
