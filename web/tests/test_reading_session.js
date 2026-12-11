'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../reading-session.js'),'utf8');
const frame={scrollTop:0,scrollHeight:2000,clientHeight:500,addEventListener(){}},zoom={textContent:''},paper={id:'p1',pdfPage:3,readingState:{version:1,pdfSha256:'abc',page:4,scrollRatio:.5,zoom:1.4,layout:'notes'}},timers=[];
const ctx={window:{addEventListener(){}},document:{},papers:[paper],selected:'p1',pdfOwner:'p1',readingDocument:null,readingFingerprint:null,readingPage:1,readingZoom:1,readingLayout:'all',timer:null,Math,Number,console,
 setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout:()=>{},requestAnimationFrame:fn=>fn(),getPaper:()=>paper,save:()=>{},persist:()=>true,
 $:selector=>selector==='#pdfFrame'?frame:zoom,renderPdfPage:async()=>true,closeReader:()=>{},applyReadingLayout:layout=>{ctx.readingLayout=layout}};
ctx.pdfFlow={position:()=>({page:4,x:.12,y:.375}),record:()=>({el:{offsetHeight:2000}})};
vm.runInNewContext(source,ctx);
let resume=ctx.window.prepareReadingSession('p1','abc',8);assert.equal(resume.page,4);assert.equal(resume.scrollRatio,.5);assert.equal(ctx.readingZoom,1.4);assert.equal(ctx.readingLayout,'notes');
ctx.readingDocument={};ctx.readingFingerprint='abc';ctx.readingPage=4;ctx.window.finishReadingSession('p1',ctx.readingDocument,resume);assert.equal(resume.y,undefined);timers.at(-1)();assert.equal(paper.readingState.scrollRatio,.5);
resume=ctx.window.prepareReadingSession('p1','abc',8);assert.equal(resume.y,.375);assert.equal(resume.x,.12);
assert.equal(resume.page,4);
ctx.readingDocument=null;resume=ctx.window.prepareReadingSession('p1','different',8);assert.equal(resume.page,1);assert.equal(resume.scrollRatio,0);assert.equal(ctx.readingZoom,1);
assert.equal(paper.pdfPage,4);
delete paper.readingState;paper.pdfPage=3;resume=ctx.window.prepareReadingSession('p1',null,8);assert.equal(resume.page,3);
console.log('Reading session restore and PDF identity tests passed.');
