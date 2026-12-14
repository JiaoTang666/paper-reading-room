import {build,transform} from 'esbuild'
import {readFileSync as read, writeFileSync as write} from 'node:fs'
import {createHash} from 'node:crypto'
const source=name=>read('../'+name,'utf8').replace(/^\uFEFF/,'')
function edit(s,pattern,replacement){
 const result=s.replace(pattern,replacement)
 if(s===result) throw Error('Missing integration point: '+pattern)
 return result
}
const patch={
 'reader-navigation.js':s=>edit(s,"page.max=e.detail.numPages;","page.max=e.detail.numPages;void loadOutline();"),
 'reading-session.js':s=>edit(s,'version:1,pdfSha256:readingFingerprint,...point','version:1,chapter:window.labChapter?.(point.page)||"",pdfSha256:readingFingerprint,...point'),
 'app.js':s=>edit(s.replace('function persist(){','let labLast;try{labLast=localStorage.getItem(KEY)}catch{}function persist(){if(!saveError&&localStorage.getItem(KEY)!==labLast){$("#saveState").textContent="其他窗口已更改书架，请先导出当前笔记";return false}').replace('localStorage.setItem(KEY,JSON.stringify(papers));','const raw=JSON.stringify(papers);localStorage.setItem(KEY,raw);labLast=raw;'),'p.updated=Date.now();persist();render()}','p.updated=Date.now();persist();if(!document.body.classList.contains("focus-reading"))render()}'),
 'workbench.js':s=>edit(s,'  openSettings,','  startPaper,openDetails,returnToShelf,openSettings,'),
 'reading-notes.js':s=>s.replace("type:'便签',page:String(draft.page)","type:'便签',...window.labNoteData(draft.page),page:String(draft.page)").replaceAll('DeepL 翻译 ↗','翻译').replace('data-selection-action="excerpt">摘录','data-selection-action="excerpt">摘录').replace('data-selection-action="note">便签','data-selection-action="note">批注'),
 'reader.js':s=>s.replace("'./vendor/","'../vendor/"),
 'translate.js':s=>edit(s,/function openDeepL\(\)[\s\S]*?(?=\$\('#translatePage'\))/,source('lab/src/translation-hook.js')+'\n'),
 'full-backup.js':s=>{
  s=s.replace('请选择纸间导出的原始完整备份 ZIP','请选择观澜导出的完整备份 ZIP').replace(' 个 PDF。\\n\\n将作为新副本导入',' 个 PDF。知识簿会按副本恢复。\\n\\n将作为新副本导入')
  s=edit(s,' const manifest={', " const notebook=await window.studyBook.snapshot();const extra=fflate.strToU8(JSON.stringify(notebook));total+=extra.length;archive['knowledge.json']=extra;\n const manifest={")
  s=edit(s,"info.name==='manifest.json'||","info.name==='manifest.json'||info.name==='knowledge.json'||")
  s=edit(s,'FULL_BACKUP_MAX_PAPERS+1','FULL_BACKUP_MAX_PAPERS+2')
  s=edit(s,'names.size!==paths.size+1','names.size!==paths.size+1+(entries["knowledge.json"]?1:0)')
  s=edit(s,' const previous=papers;papers=imported.concat(papers);', ' let undoBook;try{if(data.entries["knowledge.json"])undoBook=await window.studyBook.restore(JSON.parse(fflate.strFromU8(data.entries["knowledge.json"])),idMap);if(localStorage.getItem(KEY)!==baseline)throw Error("笔记已变化，请重新导入")}catch(e){await undoBook?.();await writeBackupFiles(staged,true);throw e}\n const previous=papers;papers=imported.concat(papers);')
  return edit(s,'papers=previous;try{','papers=previous;await undoBook?.();try{').replaceAll('纸间','观澜')
 }
}
const service=process.env.GUANLAN_TRANSLATE_URL||''
if(service&&(!/^https:\/\/[a-z0-9.-]+\/translate$/.test(service)))throw Error('Invalid translation endpoint')
const bundle=await build({define:{__TRANSLATE_URL__:JSON.stringify(service)},entryPoints:['src/main.js'],external:['*.png'],bundle:true,format:'iife',outfile:'studio.js',metafile:true,minify:true,legalComments:'eof',loader:{'.woff':'dataurl','.woff2':'dataurl','.ttf':'dataurl'}})
// Preserve Markdown hard breaks while keeping generated lines whitespace-clean.
write('studio.js',read('studio.js','utf8').replaceAll('renderMarkdown:()=>`  \n','renderMarkdown:()=>`\\x20\\x20\n'))
const licenses=new Set()
for(const path of Object.keys(bundle.metafile.inputs)){
 const name=path.match(/^node_modules\/((?:@[^/]+\/)?[^/]+)\//)?.[1]
 if(!name)continue
 for(const file of ['LICENSE','LICENSE.md','LICENSE.txt','LICENSE-MIT','license'])try{licenses.add(name+'\n'+read('node_modules/'+name+'/'+file,'utf8'));break}catch{}
}
write('THIRD-PARTY.txt',[...licenses].join('\n\n'))
write("studio.css",read("studio.css","utf8").replaceAll("../../guanlan.png","../guanlan.png"))
const hash=file=>createHash('sha256').update(read(file)).digest('hex').slice(0,10)
let html=source('index.html').replace('观澜 · 论文阅读笔记','观澜 · 研读实验室')
 .replace('<link rel="stylesheet" href="./','<link rel="stylesheet" href="./')
 .replace(/href="\.\/([^"?]+\.css)(?:\?[^"]*)?"/g,(_,f)=>'href="../'+f+'?v='+hash('../'+f)+'"')
 .replace('</head>','<link rel="stylesheet" href="studio.css?v='+hash('studio.css')+'"></head>')
 .replace('点击后将原文带到 DeepL 网页。译文需复制回来。','选取英文片段，或提取当前页。').replace('用 DeepL 翻译 ↗','翻译成中文').replace('粘贴译文，也可以直接写下你的理解','译文会显示在这里')
for(const [tag,file] of [...html.matchAll(/<script src="\.\/([^"?]+)(?:\?[^"]*)?"><\/script>/g)]){
 if(file==='handbook.js'){html=html.replace(tag,'<script src="studio.js?v='+hash('studio.js')+'"></script>');continue}
 if(!patch[file]){html=html.replace(tag,'<script src="../'+file+'?v='+hash('../'+file)+'"></script>');continue}
 const out=await transform(patch[file](source(file)),{minifyWhitespace:true,minifySyntax:false,legalComments:'none'})
 html=html.replace(tag,()=>'<script>'+out.code.replaceAll('</script','<\\/script')+'</script>')
}
write('index.html',html)
