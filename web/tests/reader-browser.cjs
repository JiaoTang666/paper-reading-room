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
  const page=await browser.newPage({viewport:{width:2200,height:1000}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.route('**/*',route=>{
   const u=new URL(route.request().url());
   if(u.origin!=='http://localhost'||!/^\/(?:[a-z0-9_./-]+\.(js|css|html|png))?$/i.test(u.pathname))return route.abort();
   return route.fulfill({path:path.join(root,u.pathname==='/'?'index.html':u.pathname.slice(1))});
  });
  await page.goto('http://localhost/');
  assert.equal(await page.locator('.appearance-control,#aiSettings,#localModelChoice').count(),0);
  await page.click('#kbOpen');
  assert.equal(await page.inputValue('#kbText'),'')
  assert.equal(await page.locator('dialog#knowledgeBook').count(),0)
  await page.click('#knowledgeBook summary')
  assert(await page.locator('#kbMarkdown').isVisible())
  await page.fill('#kbTopic','图像分割');await page.fill('#kbTitle','测试知识点');
  await page.fill('#kbText','测试内容');
  await page.waitForURL('**/#shimo');
  await page.reload();
  assert.match(await page.inputValue('#kbText'),/测试内容/);
  await page.keyboard.press('Escape');
  await page.locator('#newPdfFile').setInputFiles({name:'reader-test.pdf',mimeType:'application/pdf',buffer:fixture(30)});
  await page.waitForSelector('[data-page="2"][data-ready="true"]',{state:'attached'});
  assert(await page.locator('#workbenchNotes').isVisible());
  assert(!(await page.locator('#aiDialog').isVisible()));
  const note='颜色回归测试\n保留多行记录';
  const field=page.locator('#editor textarea[name="freeNote"]');
  await field.fill(note);
  await field.evaluate(el=>el.setSelectionRange(0,6));
  await field.locator('..').getByRole('button',{name:'红色',exact:true}).click();
  await page.waitForFunction(()=>{
   const el=document.querySelector('#editor textarea[name="freeNote"]');
   const mirror=el.previousElementSibling;
   const line=getComputedStyle(el),display=getComputedStyle(mirror);
   return el.parentNode.classList.contains('has-colors')&&
    line.backgroundColor==='rgba(0, 0, 0, 0)'&&
    line.color==='rgba(0, 0, 0, 0)'&&mirror.textContent===el.value+'\n'&&
    line.fontSize===display.fontSize&&line.lineHeight===display.lineHeight&&
    line.paddingLeft===display.paddingLeft&&
    getComputedStyle(mirror.querySelector('span')).color==='rgb(189, 65, 65)';
  });
  await page.click('.kb-collect');
  assert.match(await page.inputValue('#kbText'),/颜色回归/);
  await page.keyboard.press('Escape');
  await page.evaluate(()=>{
   const priorConfirm=window.confirm
   window.confirm=()=>true
   const original=window.fetch
   window.fetch=async(url,init)=>{
    window.testSource=JSON.parse(init.body).texts[0]
    return Response.json({translated:['翻译测试']})
   }
   return Promise.resolve(translateExcerpt('Two images / masks #1',1)).finally(()=>{window.fetch=original;window.confirm=priorConfirm})
  })
  if(await page.evaluate(async()=>!!(await qwenEndpointReady))){
   assert.equal(await page.evaluate(()=>window.testSource),'Two images / masks #1')
   assert.equal(await page.inputValue('#aiResult'),'翻译测试')
  }else assert.match(await page.textContent('#aiStatus'),/体验链接/)
  await page.evaluate(async()=>{
   const fetchBefore=window.fetch,confirmBefore=window.confirm
   try{
    window.confirm=()=>true
    window.fetch=async(url,init)=>{
     if(url.hostname!=='dashscope.aliyuncs.com'||init.headers.Authorization!=='Bearer dummy')throw Error('wrong destination')
     return Response.json({choices:[{finish_reason:'stop',message:{content:'个人译文'}}]})
    }
    const input=document.querySelector('#ownKey')
    input.value='dummy';input.dispatchEvent(new Event('input',{bubbles:true}))
    await translateInPlace()
   }finally{window.fetch=fetchBefore;window.confirm=confirmBefore}
  })
  assert.equal(await page.inputValue('#aiResult'),'个人译文')
  assert.deepEqual(await page.evaluate(async()=>{
   const before=fetch,ask=confirm,calls=[]
   try{
    window.confirm=()=>true
    window.fetch=async(_,init)=>{
     const source=JSON.parse(init.body).messages.at(-1).content
     calls.push(source)
     return Response.json({choices:[{finish_reason:'stop',message:{content:'译 '+source}}]})
    }
    await translateExcerpt('Alpha\n\nBeta test\n\nGamma',1)
    await translateExcerpt('Beta\ntest\n\nGamma\n\nDelta',1)
    await translateInPlace()
    await translateInPlace(true)
    await translateExcerpt('Two images / masks #1',1)
    return calls
   }finally{window.fetch=before;window.confirm=ask}
  }),['Alpha','Beta test','Gamma','Delta','Beta test\n\nGamma\n\nDelta'])
  await page.click('#translationArchive > summary')
  await page.fill('#aiResult','校订结果')
  await page.click('#tmSave')
  await page.waitForFunction(async()=> (await translationMemory.list(selected)).some(x=>x.translation==='校订结果'))
  await page.click('#translationArchive > summary')
  await page.evaluate(()=>document.querySelector('#ownClear').click())
  assert.equal(await page.inputValue('#ownKey'),'')
  await page.fill('#aiResult','译文测试');
  await page.click('#aiSave');
  assert(await page.evaluate(()=>getPaper().cards.some(c=>c.thought==='译文测试')));
  await page.getByRole('button',{name:'笔记',exact:true}).first().click();
  await page.getByRole('button',{name:'对读',exact:true}).click();
  await page.waitForSelector('.gl-dual .gl-bar');
  assert(await page.locator('#deepOpen').isVisible());
  const translated=page.locator('.gl-bar input');
  await translated.setInputFiles({name:'wrong.pdf',mimeType:'application/pdf',buffer:fixture(2)});
  await page.waitForFunction(()=>document.querySelector('.gl-bar span').textContent.includes('页数'));
  await translated.setInputFiles({name:'translated.pdf',mimeType:'application/pdf',buffer:fixture(30)});
  await page.waitForSelector('.gl-output canvas');
  await page.evaluate(()=>pdfFlow.jump(6));
  await page.waitForFunction(()=>document.querySelector('.gl-page[data-n="6"] canvas')&&document.querySelector('.gl-output').scrollTop>100);
  assert.equal(await field.inputValue(),note);
  await page.click('.gl-modes button:last-child');
  assert(!(await field.isVisible()));
  await page.click('.gl-modes button:last-child');
  await page.getByRole('button',{name:'研读',exact:true}).click();
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(()=>readingPage),6);
  assert.equal(await field.inputValue(),note);
  await page.evaluate(()=>pdfFlow.jump(1));
  await page.locator('#editor [data-tab="ideas"]').click();
  assert(!(await field.isVisible()));
  await page.getByRole('button',{name:'笔记',exact:true}).first().click();
  assert(await field.isVisible());
  await page.getByRole('button',{name:'翻译',exact:true}).first().click();
  assert(await page.locator('#aiDialog').isVisible());
  await page.getByRole('button',{name:'笔记',exact:true}).first().click();
  await page.click('#flowNav');await page.click('.flow-row [title="12 Methods"]');
  await page.waitForFunction(()=>readingPage===12&&pdfFlow.record(12).el.dataset.ready==='true');
  assert(await page.locator('#pdfFrame canvas').count()<=6);
  await page.click('#flowBack');await page.waitForFunction(()=>readingPage===1);
  await page.keyboard.press('Control+f');await page.fill('#pdfSearchInput','needle');await page.keyboard.press('Enter');
  await page.waitForSelector('.paper-hit.chosen');
  assert.equal(await page.evaluate(()=>paperFind.count),60);
  await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('#flowCount').textContent==='2 / 60');
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>pdfFlow.record(2).el.dataset.ready==='true');
  await page.evaluate(()=>{document.querySelector('#pdfFrame').scrollTop=pdfFlow.record(2).el.offsetTop-400});
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const bounds=await page.evaluate(()=>{
   const start=pdfFlow.record(1).divs.filter(x=>x.isConnected).at(-1).getBoundingClientRect();
   const end=pdfFlow.record(2).divs.find(x=>x.isConnected).getBoundingClientRect();
   return [start.left+3,start.top+start.height/2,end.right-3,end.top+end.height/2];
  });
  await page.mouse.move(bounds[0],bounds[1]);await page.mouse.down();
  await page.mouse.move(bounds[2],bounds[3],{steps:12});await page.mouse.up();
  await page.click('[data-selection-action="excerpt"]');
  if(await page.locator('.selection-review-dialog').isVisible())await page.click('[data-review-excerpt]');
  assert.equal(await page.evaluate(()=>getPaper().cards.at(-1).sourceAnchor.version),2);
  await page.locator('#cardList .page-link').last().click();
  await page.waitForFunction(()=>[1,2].every(n=>pdfFlow.record(n).el.querySelector('.pdf-source-highlight')));
  await page.click('#closeReader');
  await page.reload();
  await page.click('.wb-resume button');
  await page.waitForFunction(()=>readingDocument?.numPages===30&&getPaper().lastReadAt);
  assert.equal(await field.inputValue(),note);
  await page.waitForFunction(()=>document.querySelector('textarea[name="freeNote"]').parentNode.classList.contains('has-colors'));
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'笔记',exact:true}).first().click();
  await page.getByRole('button',{name:'切换到翻译',exact:true}).click();
  assert(await page.locator('#aiDialog').isVisible());
  assert.deepEqual(await page.evaluate(async()=>{
   const before=fetch
   let count=0
   try{
    window.fetch=async()=>{count++;throw Error('offline')}
    $('#ownOn').checked=true
    await translateExcerpt('Two images / masks #1',1)
    const {archive}=await buildFullBackup([getPaper()])
    const rows=readFullArchive(fflate.zipSync(archive,{level:0})).manifest.translations
    await translationMemory.restore(rows,new Map([[selected,'copy']]))
    return [count,$('#aiResult').value,$('#aiStatus').textContent,
     (await translationMemory.list('copy')).some(x=>x.edited&&x.translation==='校订结果')]
   }finally{window.fetch=before}
  }),[0,'校订结果','已从本地读取',true])
  await page.keyboard.press('Escape');
  assert(!(await page.locator('#aiDialog').isVisible()));
  await page.goto('http://localhost/index.html?mode=developer')
  await page.evaluate(()=>developerReady)
  await page.evaluate(async()=>{
   $('#ownKey').value='sk-test-only'
   await $('#ownClear').previousElementSibling.onclick()
  })
  await page.reload()
  assert.deepEqual(await page.evaluate(async()=>{
   await developerReady
   const original=fetch;let sent=false
   try{
    window.confirm=()=>true
    window.fetch=async(url,init)=>{
     sent=url.hostname==='dashscope.aliyuncs.com'&&init.headers.Authorization==='Bearer sk-test-only'
     return Response.json({choices:[{finish_reason:'stop',message:{content:'ok'}}]})
    }
    await translatePersonal('demo',new AbortController().signal)
    return [sent,$('#ownKey').value,$('#ownOn').checked]
   }finally{window.fetch=original}
  }),[true,'',true])
  await page.goto('http://localhost/')
  assert.equal(await page.evaluate(()=>developerKey),'')
  await page.goto('http://localhost/index.html?mode=developer')
  await page.evaluate(async()=>{await developerReady;await $('#ownClear').onclick()})
  await page.goto('http://localhost/index.html?mode=developer')
  await page.reload()
  assert.equal(await page.evaluate(async()=>{await developerReady;return developerKey}),'')
  assert.deepEqual(errors,[]);console.log('Passed browser navigation, search, cross-page selection and return to source.');
 }finally{await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
