import DOMPurify from 'dompurify'
import {Editor,Node as TipNode} from '@tiptap/core'
import StarterKit from '@tiptap/starter-kit'
import {TableKit} from '@tiptap/extension-table'
import {Image} from '@tiptap/extension-image'
import {TextStyle,Color} from '@tiptap/extension-text-style'
import Highlight from '@tiptap/extension-highlight'
import {Mathematics} from '@tiptap/extension-mathematics'
import {Details,DetailsContent,DetailsSummary} from '@tiptap/extension-details'
import {Markdown} from '@tiptap/markdown'
import Placeholder from '@tiptap/extension-placeholder'
import DragHandle from '@tiptap/extension-drag-handle'
import {createElement,Bold,Italic,Heading2,Highlighter,Image as Pic,Table,Code2,Sigma,Undo2,Redo2,Quote,GripVertical,Plus,Minus} from 'lucide'
import 'katex/dist/katex.min.css'
export const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n}
export function btn(label,run,icon){
 const b=el('button','st-btn',icon?'':label);b.type='button';b.title=label;b.setAttribute('aria-label',label)
 if(icon)b.append(createElement(icon,{width:17,height:17,'stroke-width':1.7}))
 b.onclick=run;return b
}
export function resolveRef(a){
 const p=papers.find(x=>x.id===a.paper),card=p?.cards?.find(c=>c.id===a.card)
 return {p,card,title:p?.title||a.title,quote:card?.text||a.quote,comment:card?.thought??a.comment,page:card?.page||a.page}
}
export async function goSource(p,card){
 if(!p||!card)return toast('来源已移除，保留引用快照')
 if(p.id!==selected||!readingDocument)await paperWorkbench.startPaper(p.id)
 if(selected===p.id&&readingDocument)await locatePaperCard(card)
}
export function editorAt(root,toolbar,change,close){
 const cite=TipNode.create({
  name:'citation',group:'block',atom:true,draggable:true,
  addAttributes(){return Object.fromEntries(['paper','card','title','quote','comment','page'].map(k=>[k,{default:''}]))},
  renderHTML(){return ['blockquote',{'data-ref':'true'},'论文引用']},
  renderMarkdown(n){const a=resolveRef(n.attrs);return '> '+a.quote+'\n> '+a.comment+'\n> —— '+a.title+' · p.'+a.page+'\n\n'},
  addNodeView(){return ({node})=>{
   const a=resolveRef(node.attrs),dom=el('aside','st-quote')
   dom.append(el('small','',a.title+' · '+(a.page?'第 '+a.page+' 页':'无页码')),el('blockquote','',a.quote),el('p','',a.comment))
   if(a.card)dom.append(btn('定位原文 ↗',async()=>{if(await close()){document.querySelector('.st-journal[open]')?.close();await goSource(a.p,a.card)}}))
   else dom.append(el('small','','来源已移除 · 摘录快照'))
   return {dom,stopEvent:event=>event.target.closest?.('button')!=null}
  }}
 })
 const file=el('input');file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif'
 const pop=el('div','st-menu');pop.hidden=true;root.before(pop)
 let slash=null
 function hide(){pop.hidden=true;slash=null}
 async function image(f){
  if(!f||!/^image\/(png|jpeg|webp|gif)$/.test(f.type))return
  const home=root.dataset.page
  try{
   const bitmap=await createImageBitmap(f),c=el('canvas')
   const ratio=Math.min(1,1920/Math.max(bitmap.width,bitmap.height))
   c.width=Math.ceil(bitmap.width*ratio);c.height=Math.ceil(bitmap.height*ratio)
   c.getContext('2d').drawImage(bitmap,0,0,c.width,c.height);bitmap.close()
   if(root.dataset.page!==home||!root.isConnected)return
   const alt=prompt('图片说明',f.name||'')??''
   editor.chain().focus().setImage({src:c.toDataURL('image/webp',.91),alt,title:alt}).run()
  }catch{toast('图片无法加载')}
 }
 file.onchange=()=>{image(file.files[0]);file.value=''}
 const cmd=()=>editor.chain().focus()
 const actions=[
  ['小标题',()=>cmd().toggleHeading({level:2}).run(),Heading2],
  ['加粗',()=>cmd().toggleBold().run(),Bold],['斜体',()=>cmd().toggleItalic().run(),Italic],
  ['高亮',()=>cmd().toggleHighlight().run(),Highlighter],
  ['图片',()=>file.click(),Pic],['表格',()=>cmd().insertTable({rows:3,cols:3,withHeaderRow:true}).run(),Table],
  ['公式',()=>{const latex=prompt('输入 LaTeX 公式');if(latex)cmd().insertBlockMath({latex}).run()},Sigma],
  ['代码块',()=>cmd().toggleCodeBlock().run(),Code2],['引用',()=>cmd().toggleBlockquote().run(),Quote],
  ['撤销',()=>cmd().undo().run(),Undo2],['重做',()=>cmd().redo().run(),Redo2],
  ['一级标题',()=>cmd().toggleHeading({level:1}).run()],['三级标题',()=>cmd().toggleHeading({level:3}).run()],
  ['项目列表',()=>cmd().toggleBulletList().run()],['编号列表',()=>cmd().toggleOrderedList().run()],
  ['折叠内容',()=>cmd().setDetails().run()],['分隔线',()=>cmd().setHorizontalRule().run()],
  ['研究方向',()=>cmd().insertContent('<h2>核心问题</h2><p></p><h2>方法谱系</h2><p></p><h2>代表论文与数据集</h2><p></p><h2>开放问题</h2><p></p>').run()],
  ['论文对比',()=>cmd().insertContent('<table><tr><th>论文</th><th>假设与方法</th><th>数据与指标</th><th>局限</th></tr><tr><td>A</td><td></td><td></td><td></td></tr><tr><td>B</td><td></td><td></td><td></td></tr></table>').run()],
  ['实验复盘',()=>cmd().insertContent('<h2>待验证的假设</h2><p></p><h2>基线与控制变量</h2><p></p><h2>结果与误差分析</h2><p></p>').run()],
  ['概念辨析',()=>cmd().insertContent('<h2>定义与直觉</h2><p></p><h2>例子与反例</h2><p></p><h2>来源与待验证问题</h2><p></p>').run()]
 ]
 function menu(pos){
  pop.replaceChildren()
  for(const [name,run] of actions.filter((_,i)=>i!==9&&i!==10)){
   pop.append(btn(name,()=>{if(slash!=null)cmd().deleteRange({from:slash,to:slash+1}).run();hide();run()}))
  }
  pop.hidden=false
  const r=root.parentElement.getBoundingClientRect()
  pop.style.top=Math.max(6,Math.min(r.height-240,pos.bottom-r.top+4))+root.parentElement.scrollTop+'px'
  pop.style.left=Math.max(6,Math.min(r.width-230,pos.left-r.left))+'px'
 }
 const tableTools=el('span','st-table')
 const mathEdit=(node,pos)=>{const latex=prompt('编辑公式',node.attrs.latex);if(latex)cmd().updateBlockMath({latex,pos}).run()}
 const editor=new Editor({
  element:root,extensions:[StarterKit.configure({link:{openOnClick:false,autolink:false}}),TableKit.configure({table:{resizable:true}}),
   Image.configure({allowBase64:true,resize:{enabled:true,directions:['bottom-right','bottom-left'],minWidth:64,minHeight:48,alwaysPreserveAspectRatio:true}}),
   TextStyle,Color,Highlight,Details,DetailsContent,DetailsSummary,Markdown,
   Mathematics.configure({katexOptions:{throwOnError:false,trust:false},blockOptions:{onClick:mathEdit}}),
   Placeholder.configure({placeholder:'开始书写，或输入 / 插入图片、表格、公式…'}),
   DragHandle.configure({render:()=>{const h=el('span','st-handle');h.append(createElement(GripVertical,{width:16,height:16}));return h}}),cite],
  editorProps:{
   transformPastedHTML:html=>{return DOMPurify.sanitize(html,{FORBID_TAGS:['img','iframe','video','style','script','svg','math'],FORBID_ATTR:['style','src','srcset']})},
   handlePaste(_,e){const f=e.clipboardData?.files[0];if(!f)return false;image(f);return true},
   handleDrop(_,e){const f=e.dataTransfer?.files[0];if(!f)return false;image(f);return true},
   handleKeyDown(view,e){
    if(e.isComposing)return false
    if(!pop.hidden&&e.key==='Escape'){hide();return true}
    if(e.key==='/'&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!editor.isActive('codeBlock')&&!view.state.selection.$from.parentOffset){
     requestAnimationFrame(()=>{const pos=view.state.selection.from;if(view.state.doc.textBetween(pos-1,pos)==='/'){slash=pos-1;menu(view.coordsAtPos(pos))}})
    }else hide()
    return false
   }
  },
  onSelectionUpdate:({editor:e})=>{tableTools.hidden=!e.isActive('table')},
  onUpdate:change
 })
 root.addEventListener('pointerdown',hide)
 for(const [name,run,icon] of actions.slice(0,11)){
  const b=btn(name,run,icon);b.onmousedown=e=>e.preventDefault();toolbar.append(b)
 }
 const color=el('input');color.type='color';color.value='#993628';color.title='文字颜色';color.onchange=()=>cmd().setColor(color.value).run()
 toolbar.append(color,btn('插入更多',e=>{if(pop.hidden)menu(e.currentTarget.getBoundingClientRect());else hide()},Plus),file,tableTools)
 file.hidden=tableTools.hidden=true
 for(const [label,action] of [['加行','addRowAfter'],['加列','addColumnAfter'],['删行','deleteRow'],['删列','deleteColumn'],['删除表格','deleteTable']])tableTools.append(btn(label,()=>cmd()[action]().run()))
 return {editor,hide}
}
