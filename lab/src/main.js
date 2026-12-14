import {createBook} from './book.js'
import {journals} from './journal.js'
import {translation} from './translate-ui.js'
import {btn,el} from './editor.js'
import {LayoutGrid,List} from 'lucide'
import './studio.css'

window.studyBook=createBook()
window.labTranslate=translation()
journals(studyBook)
const list=$('#list'),input=$('#newPdfFile'),single=input.onchange
input.multiple=true
input.onchange=async e=>{
 const files=[...input.files]
 if(files.length<=1)return single(e)
 if(timer)save()
 input.value=''
 const added=[]
 for(const f of files){
  if(!await validPdf(f))continue
  const id=makeId()
  try{await pdfPut(id,f)}catch{break}
  added.push({id,pdfName:f.name,pdfStored:true,title:f.name.replace(/\.pdf$/i,''),updated:Date.now(),status:'待读'})
 }
 papers.unshift(...added)
 if(!persist()){papers.splice(0,added.length);await Promise.all(added.map(p=>pdfDelete(p.id)));return}
 $('#search').value='';filter='全部';setView('library');render()
 toast('导入 '+added.length+' / '+files.length+' 篇，请检查未导入文件')
}
const toggle=el('span','st-views')
let grid=localStorage.getItem('gl-view')==='grid'
function viewAs(on){
 grid=on;list.classList.toggle('st-grid',on)
 for(const [i,b] of [...toggle.children].entries())b.setAttribute('aria-pressed',on===!!i)
 localStorage.setItem('gl-view',on?'grid':'list');observe()
}
toggle.append(btn('列表',()=>viewAs(false),List),btn('封面',()=>viewAs(true),LayoutGrid))
$('.library .section-head').append(toggle)
let queue=Promise.resolve()
async function cover(row){
 if(!row.isConnected||(!grid&&row!==coverButton)||row.querySelector('canvas'))return
 const icon=row.querySelector('.wb-paper-icon')
 if(!icon)return
 let task
 try{
  const f=await pdfGet(row.dataset.id);if(!f||!row.isConnected)return
  task=pdfjsLib.getDocument({data:await f.arrayBuffer(),isEvalSupported:false})
  const doc=await task.promise,page=await doc.getPage(1),vp=page.getViewport({scale:430/page.getViewport({scale:1}).width})
  const c=el('canvas');c.width=vp.width;c.height=vp.height
  await page.render({canvasContext:c.getContext('2d'),viewport:vp}).promise
  icon.replaceChildren(c)
 }catch{}finally{if(task)await task.destroy().catch(()=>{})}
}
const visible=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting&&grid){visible.unobserve(entry.target);queue=queue.then(()=>cover(entry.target))}
},{rootMargin:'140px'})
function observe(){visible.disconnect();if(grid)for(const row of list.querySelectorAll('.paper[data-id]'))visible.observe(row)}
new MutationObserver(observe).observe(list,{childList:true})
list.addEventListener('click',e=>{if(grid&&e.target.closest('.wb-paper-icon'))e.target.closest('.paper').querySelector('.wb-paper-title').click()})
viewAs(grid)
const frame=$('#pdfFrame')
let prior=null
new MutationObserver(()=>{
 const now=frame.getBoundingClientRect()
 if(prior&&prior.width&&now.width&&Math.abs(prior.width-now.width)>60&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
  frame.animate([{opacity:.78,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:210,easing:'ease-out'})
 }
 prior=now
}).observe($('#workspace'),{attributeFilter:['class','data-reading-layout','data-tool-panel']})
const back=el('a','st-classic','稳定版');back.href='../';$('.top-actions').append(back)
const hero=$('.wb-resume'),coverButton=btn('继续上次阅读',()=>hero.querySelector('.primary').click())
coverButton.classList.add('st-cover');hero.append(coverButton)
function resumeCover(){
 const p=papers.filter(p=>p.lastReadAt).sort((a,b)=>b.lastReadAt-a.lastReadAt)[0]
 hero.querySelector('.st-chapter')?.remove()
 if(p?.readingState?.chapter)hero.querySelector('.wb-resume-content').append(el('small','st-chapter',p.readingState.chapter))
 if(!p||p.id===coverButton.dataset.id)return
 coverButton.dataset.id=p.id
 coverButton.replaceChildren(el('div','wb-paper-icon'))
 queue=queue.then(()=>cover(coverButton))
}
new MutationObserver(resumeCover).observe(hero.querySelector('h1'),{childList:true})
resumeCover()
