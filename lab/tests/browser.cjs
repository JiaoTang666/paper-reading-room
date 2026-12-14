'use strict';
// Optional browser regression: node web/tests/reader-browser.cjs (playwright-core + Edge).
// A generated document exercises navigation without reading files from the user's library.
const assert=require('node:assert/strict'),path=require('node:path');
const {chromium}=require('playwright-core');
const root=path.resolve(__dirname,'../..');
function fixture(count){
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Count '+count+' /Kids ['+Array.from({length:count},(_,i)=>(4+i*2)+' 0 R').join(' ')+'] >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
 ];
 for(let i=1;i<=count;i++){
  const text='BT /F1 18 Tf 60 720 Td ('+i+' Methods) Tj 0 -32 Td (First needle and next needle.) Tj 0 -610 Td (Last sentence continues) Tj ET';
  objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << /Font << /F1 3 0 R >> >> /Contents '+(objects.length+2)+' 0 R >>',
   '<< /Length '+text.length+' >>\nstream\n'+text+'\nendstream');
 }
 let body='%PDF-1.4\n',xref='xref\n0 '+(objects.length+1)+'\n0000000000 65535 f \n';
 objects.forEach((s,i)=>{xref+=String(body.length).padStart(10,'0')+' 00000 n \n';body+=(i+1)+' 0 obj\n'+s+'\nendobj\n'});
 return Buffer.from(body+xref+'trailer\n<< /Root 1 0 R /Size '+(objects.length+1)+' >>\nstartxref\n'+body.length+'\n%%EOF');
}
async function run(){
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1536,height:900}}),errors=[];
  page.on('pageerror',error=>{errors.push(error.message);console.log(error.stack?.slice(0,390))});
  page.setDefaultTimeout(4500);
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!=='http://localhost'||!/^\/(?:[a-z0-9_./-]+\.(js|css|html|png))?$/i.test(u.pathname))return route.abort();
   return route.fulfill({path:path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1))});
  });
  await page.addInitScript(()=>{
    if(!localStorage.getItem('guanlan-handbook-v1'))localStorage.setItem('guanlan-handbook-v1',JSON.stringify([{id:'legacy',topic:'旧版',title:'原始笔记',text:'原文不可覆盖'}]))
  })
  await page.goto('http://localhost/lab/index.html');

  const shot=async name=>{if(process.env.SHOTS){await page.waitForTimeout(400);await page.screenshot({path:'../desktop/build-output/reader-qa/'+name+'.png'})}}
  await page.click('#kbOpen');await shot('kb')
  await page.click('.st-new button');await page.waitForFunction(()=>document.querySelector('#kbTitle').value==='');await page.fill('#kbTitle','页面甲')
  await page.click('.tiptap');await page.locator('.tiptap').pressSequentially('Original content')
  await page.click('.st-new button');await page.waitForFunction(()=>document.querySelector('#kbTitle').value==='');await page.fill('#kbTitle','页面乙')
  await page.click('.tiptap');await page.keyboard.press('Control+z')
  assert(!(await page.locator('.tiptap').innerText()).includes('Original'))
  await page.locator('.st-row .st-name').filter({hasText:'页面甲'}).click();await page.waitForFunction(()=>document.querySelector('#kbTitle').value==='页面甲')
  assert.match(await page.locator('.tiptap').innerText(),/Original/)
  await page.click('.st-tools [title="表格"]')
  await page.waitForSelector('.tiptap table')
  await page.keyboard.press('Control+z')
  await page.waitForSelector('.tiptap table',{state:'detached'})
  page.once('dialog',dialog=>dialog.accept('x^2'))
  await page.click('.st-tools [title="公式"]')
  await page.waitForSelector('.tiptap .katex')
  page.once('dialog',dialog=>dialog.accept('test image'))
  await page.locator('.st-tools input[type=file]').setInputFiles({name:'pixel.png',mimeType:'image/png',buffer:Buffer.from(await page.evaluate(()=>document.createElement('canvas').toDataURL().split(',')[1]),'base64')})
  await page.waitForSelector('.tiptap img',{state:'attached'})
  await page.click('.st-ops [title=关闭]');await page.waitForSelector('.studio[open]',{state:'detached'})
  assert(await page.evaluate(async()=>JSON.stringify(await studyBook.snapshot()).includes('原文不可覆盖')))
  await page.locator('#newPdfFile').setInputFiles({name:'reader-test.pdf',mimeType:'application/pdf',buffer:fixture(30)})
  await page.waitForSelector('[data-page="2"][data-ready="true"]',{state:'attached'})
  await shot('labread')
  await page.waitForFunction(()=>readingFingerprint&&pdfFlow.record(1)?.divs?.some(el=>el.isConnected&&el.textContent.includes('needle')))
  await page.waitForTimeout(250)
  await page.evaluate(()=>{
   const d=pdfFlow.record(1).divs.find(el=>el.textContent.includes('needle'))
   const r=document.createRange();r.selectNodeContents(d)
   const sel=getSelection();sel.removeAllRanges();sel.addRange(r);captureReadingSelection()
  })
  await page.click('[data-selection-action=note]')
  await page.fill('.reading-note-input','First thought')
  await page.click('.reading-note-save')
  await page.waitForSelector('.reading-note-pin')
  await page.click('.wb-reader-actions > .st-btn')
  await page.waitForSelector('.st-journal .st-quote')
  await shot('hand')
  await page.click('.st-journal [title="引用到知识簿"]')
  await page.locator('.st-row .st-name').filter({hasText:'页面甲'}).click()
  await page.waitForSelector('.tiptap .st-quote')
  assert.match(await page.innerText('.tiptap'),/First thought/)
  await page.click('.st-ops [title="关闭"]')
  await page.click('.st-journal [title="编辑批注"]')
  await page.fill('.reading-note-input','New thought');await page.click('.reading-note-save')
  await page.click('.st-journal [title="引用到知识簿"]')
  await page.locator('.st-row .st-name').filter({hasText:'页面乙'}).click()
  await page.waitForSelector('.tiptap .st-quote')
  await page.locator('.st-row .st-name').filter({hasText:'页面甲'}).click()
  await page.waitForFunction(()=>document.querySelector('#kbTitle').value==='页面甲')
  assert.match(await page.innerText('.tiptap'),/New thought/)
  await page.click('.tiptap .st-quote button')
  await page.waitForSelector('.pdf-source-highlight');assert.equal(await page.locator('dialog[open]').count(),0)
  await page.keyboard.press('Escape')
  await page.click('.gl-modes button:nth-child(2)')
  await page.click('.tr-heading button:nth-child(2)')
  await page.waitForSelector('[data-trans-page="1"] .tr-pair')
  assert.match(await page.innerText('.tr-status'),/未接通/)
  await page.click('.tr-heading button:last-child')
  await page.waitForSelector('.tr-pair')
  await shot('dual')
  await page.click('#closeReader')
  const summary=await page.evaluate(async()=>{
   const data=await buildFullBackup(structuredClone(papers))
   const archive=readFullArchive(fflate.zipSync(data.archive,{level:0}))
   await validateFullFiles(archive)
   const n=papers.length
   await restoreFullBackup(archive)
   const rows=await studyBook.snapshot()
   return [papers.length===n*2,rows.some(r=>JSON.stringify(r.doc).includes(papers[0].id))]
  })
  assert.deepEqual(summary,[true,true])
  const check=await page.evaluate(async()=>{
    const restored=(await studyBook.snapshot()).filter(r=>r.title==='页面甲')
    return restored.filter(r=>JSON.stringify(r).includes('data:image/')).length
  })
  assert.equal(check,2)
  await page.click('.st-views button:last-child')
  await page.waitForSelector('#list canvas')
  await shot('library')
  await page.setViewportSize({width:390,height:844})
  await page.click('#kbOpen');await page.waitForSelector('.studio[open]')
  assert(await page.locator('.studio .st-ops [title="关闭"]').isVisible())
  await page.keyboard.press('Escape')
  assert.deepEqual(errors,[])
  console.log('Passed migration, rich pages, cross-page undo isolation, annotations, references, two-pane preview, backup and covers.')
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1})
