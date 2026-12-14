// Local PDF extraction smoke test. No translation or outbound HTTP.
import pdfjs from '../../vendor/build/pdf.min.js'
import {splitPage,protect} from '../src/paragraphs.js'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
pdfjs.GlobalWorkerOptions.workerSrc='./pdf.worker.min.js'
let count=0,total=0,columns=0,longest=0
for(const file of process.argv.slice(2)){
 const doc=await pdfjs.getDocument({data:new Uint8Array(readFileSync(file)),isEvalSupported:false,verbosity:0}).promise
 let extracted=0;longest=Math.max(longest,doc.numPages)
 for(let n=1;n<=Math.min(5,doc.numPages);n++){
  const page=await doc.getPage(n),v=page.getViewport({scale:1})
  const {blocks,two}=splitPage((await page.getTextContent()).items,v.width,v.height)
  for(const b of blocks){
   const p=protect(b.text)
   assert.equal(p.decode(p.source),b.text)
   assert(Number.isFinite(b.y))
   if(b.text.length>70)extracted++
  }
  total++;if(two)columns++
 }
 assert(extracted>0)
 count+=extracted;await doc.destroy()
}
console.log({papers:process.argv.length-2,pages:total,longest,columns,passages:count})
