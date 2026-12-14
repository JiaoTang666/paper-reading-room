const db=new Promise((resolve,reject)=>{
 const r=indexedDB.open('guanlan-studio',1)
 r.onupgradeneeded=()=>{for(const s of ['pages','meta','translations'])r.result.createObjectStore(s)}
 r.onsuccess=()=>resolve(r.result)
 r.onerror=()=>reject(r.error)
})
export async function tx(stores,mode,op){
 const d=await db
 return new Promise((resolve,reject)=>{
  const t=d.transaction(stores,mode)
  t.onabort=()=>reject(t.error||Error('写入冲突，请重新打开知识簿'))
  let r
  try{r=op(name=>t.objectStore(name),t)}catch(e){t.abort();reject(e);return}
  t.oncomplete=()=>resolve(r?.result)
 })
}
export const get=(s,key)=>tx([s],'readonly',os=>os(s).get(key))
export const put=(s,key,data)=>tx([s],'readwrite',os=>os(s).put(data,key))
export const allPages=()=>tx(['pages'],'readonly',os=>os('pages').getAll())
export const id=()=>crypto.randomUUID()
export const plain=text=>({type:'doc',content:text.split('\n').map(t=>({type:'paragraph',content:t?[{type:'text',text:t}]:[]}))})
export function page(title,parent=null,body=''){
 return {id:id(),title,parent,doc:plain(body),rank:Date.now()+performance.now()%1,modified:Date.now(),version:0}
}
export function visit(node,fn){
 fn(node)
 for(const child of node.content||[])visit(child,fn)
}
export function textOf(doc){
 const parts=[]
 visit(doc,n=>{if(n.type==='text')parts.push(n.text);if(n.type==='citation')parts.push(n.attrs.quote,n.attrs.comment);if(n.type==='image')parts.push(n.attrs.alt)})
 return parts.join(' ')
}
export async function migrate(){
 if(await get('meta','legacy-imported'))return
 const old=JSON.parse(localStorage.getItem('guanlan-handbook-v1')||'[]')
 const items=[],groups=new Map()
 for(const note of old){
  const topic=note.topic.trim()||'未分类'
  if(!groups.has(topic)){const root=page(topic);items.push(root);groups.set(topic,root.id)}
  items.push(page(note.title,groups.get(topic),note.text))
 }
 const intro=page('图像分割 · 研究示例',null,'学习路线\n从任务定义开始，分别记录模型、损失函数与评价指标。选择左侧子页继续。\n\n阅读提示\n同一张图中有两辆自行车。语义分割需要区分两辆车吗？实例分割呢？')
 intro.rank=1;items.push(intro)
 for(const [title,body] of [
  ['任务与边界','语义分割为每个像素分配类别。实例分割进一步区分同类个体。全景分割将可数物体的实例与背景类别统一起来。\n\n练习 · 对比两辆被遮挡的自行车，画出三种标注。\n来源 · Kirillov et al., Panoptic Segmentation, CVPR 2019. https://arxiv.org/abs/1801.00868'],
  ['U-Net 与跳跃连接','编码器提取语义，解码器恢复空间分辨率。对应层的跳跃连接把细粒度定位信息交给解码器。\n\n复现实验 · 固定训练设置，逐层移除跳跃连接，观察小目标和边界误差。\n来源 · Ronneberger et al., MICCAI 2015. https://arxiv.org/abs/1505.04597'],
  ['损失函数与类别不平衡','交叉熵逐像素计算分类损失，Dice 损失直接关注区域重叠。记录是否包含背景、是否加平滑项、在哪些维度上归约。\n来源 · Milletari et al., V-Net. https://arxiv.org/abs/1606.04797'],
  ['IoU 与 Dice','TP = 80，FP = 20，FN = 10。\nIoU = 80 / 110 ≈ 72.73%\nDice = 160 / 190 ≈ 84.21%\n\n比较论文时，核对类别平均方式、背景与空掩码的处理。\n来源 · Taha & Hanbury, 2015. https://doi.org/10.1186/s12880-015-0068-x'],
  ['实验记录','假设\n\n数据集与划分\n\n基线与控制变量\n\n训练参数\n\n分组误差与失败样本\n\n下一步实验']
 ])items.push({...page(title,intro.id,body),rank:items.length})
 await tx(['pages','meta'],'readwrite',os=>{
  const check=os('meta').get('legacy-imported')
  check.onsuccess=()=>{if(check.result)return;for(const item of items)os('pages').add(item,item.id);os('meta').put(true,'legacy-imported')}
 })
}
export async function savePages(items){
 const rows=structuredClone(items)
 await tx(['pages'],'readwrite',(os,t)=>{
  const store=os('pages')
  for(const row of rows){
   const check=store.get(row.id)
   check.onsuccess=()=>{
    if((check.result?.version||0)!==row.version){t.abort();return}
    row.version++;store.put(row,row.id)
   }
  }
 })
 for(const item of items)item.version++
}
export function restoreRows(rows,paperMap,validate){
 if(!Array.isArray(rows)||new Set(rows.map(p=>p.id)).size!==rows.length)throw Error('知识簿备份格式错误')
 const ids=new Map(rows.map(p=>[p.id,id()]))
 return rows.map(p=>{
  if(typeof p.title!=='string'||typeof p.id!=='string'||p.doc?.type!=='doc')throw Error('无法读取知识页面')
  visit(p.doc,n=>{
   if(n.type==='citation')n.attrs.paper=paperMap.get(n.attrs.paper)||null
   if(n.type==='image'&&!/^data:image\/(png|jpeg|webp|gif);base64,/i.test(n.attrs?.src))throw Error('不支持的图片来源')
  })
  validate(p.doc)
  return {...p,id:ids.get(p.id),parent:ids.get(p.parent)||null,version:0}
 })
}
