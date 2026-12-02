'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const source=fs.readFileSync(path.join(__dirname,'../../undo-deletion.js'),'utf8');
function scenario(initial){
 const data=new Map(),timers=[];let deleted=[],now=100000;
 class TestDate extends Date{static now(){return now}}
 function node(){return {children:[],className:'',textContent:'',append(...xs){this.children.push(...xs)},remove(){this.removed=true},setAttribute(){}}}
 const elements={'#deleteBtn':node(),'#cardList':node(),'#workspace':{classList:{contains:()=>false}}};const noteButton=node(),document={body:node(),createElement:node};
 const ctx={document,window:{},localStorage:{getItem:k=>data.has(k)?data.get(k):null,setItem:(k,v)=>data.set(k,v)},KEY:'papers',papers:structuredClone(initial),selected:initial[0]?.id,view:'library',timer:null,Date:TestDate,JSON,Array,Set,Number,Error,console,
  setTimeout:fn=>{timers.push(fn);return timers.length},clearTimeout:()=>{},toast:m=>{ctx.lastToast=m},alert:m=>{ctx.lastAlert=m},confirm:()=>true,save:()=>{},render:()=>{},showCards:()=>{},setView:()=>{},closeReader:()=>{},getPaper:()=>ctx.papers.find(p=>p.id===ctx.selected),makeId:()=>Math.random().toString(),pdfDelete:async id=>{deleted.push(id)},noteDialog:{querySelector:()=>noteButton},editingReadingNote:null,closeReadingNote:()=>{},$:s=>elements[s]};
 ctx.persist=()=>{data.set('papers',JSON.stringify(ctx.papers));return true};ctx.persist();
 ctx.preparePlanRelocation=()=>({copy:structuredClone(ctx.papers),moved:0});
 ctx.commitPlanRelocation=(prepared,mutate)=>{mutate(prepared.copy);ctx.papers=prepared.copy;ctx.persist()};
 vm.runInNewContext(source,ctx);return {ctx,data,timers,deleted,elements,stack:document.body.children[0],advance:ms=>{now+=ms}};
}
{
 const s=scenario([{id:'p1',title:'Paper',pdfStored:true,cards:[{id:'c1',text:'saved'}]}]);s.elements['#deleteBtn'].onclick();
 assert.equal(s.ctx.papers.length,0);assert.equal(s.deleted.length,0);assert.equal(JSON.parse(s.data.get('paper-pending-pdf-cleanup-v1'))[0].id,'p1');
 s.stack.children[0].children[1].onclick();assert.equal(s.ctx.papers[0].cards[0].text,'saved');assert.deepEqual(JSON.parse(s.data.get('paper-pending-pdf-cleanup-v1')),[]);
}
{
 const s=scenario([{id:'p1',cards:[{id:'c1',text:'first'},{id:'c2',text:'second'}]}]);
 s.elements['#cardList'].onclick({target:{closest:selector=>selector==='.delete-card'?{}:{dataset:{index:'0'}}}});
 assert.equal(s.ctx.papers[0].cards.length,1);s.stack.children[0].children[1].onclick();assert.deepEqual(s.ctx.papers[0].cards.map(x=>x.id),['c1','c2']);
}
{
 const s=scenario([{id:'p1',cards:[{id:'c1',text:'first'},{id:'c2',text:'second'}]}]);
 s.elements['#cardList'].onclick({target:{closest:selector=>selector==='.delete-card'?{}:{dataset:{index:'0'}}}});
 s.ctx.papers[0].cards[0].text='changed';s.ctx.persist();s.stack.children[0].children[1].onclick();
 assert.equal(s.ctx.papers[0].cards.length,1);assert.match(s.ctx.lastToast,/变化/);
}
{
 const s=scenario([{id:'p1',cards:[{id:'c1',researchEvidence:[{researchPlans:[{id:'plan1'}]}]}]},{id:'p2',cards:[{id:'c2',researchEvidence:[{researchPlans:[]}]}]}]);
 s.ctx.preparePlanRelocation=()=>{const copy=structuredClone(s.ctx.papers);copy[1].cards[0].researchEvidence[0].researchPlans.push(copy[0].cards[0].researchEvidence[0].researchPlans[0]);return {copy,moved:1}};
 s.elements['#cardList'].onclick({target:{closest:selector=>selector==='.delete-card'?{}:{dataset:{index:'0'}}}});
 assert.equal(s.ctx.papers[1].cards[0].researchEvidence[0].researchPlans.length,1);
 s.stack.children[0].children[1].onclick();
 assert.equal(s.ctx.papers[0].cards[0].researchEvidence[0].researchPlans[0].id,'plan1');
 assert.equal(s.ctx.papers[1].cards[0].researchEvidence[0].researchPlans.length,0);
}
console.log('Delete and conflict-safe undo tests passed.');
(async()=>{
 const s=scenario([{id:'p1',pdfStored:true,cards:[]}]);s.elements['#deleteBtn'].onclick();
 s.advance(10001);s.timers.at(-1)();await new Promise(resolve=>setImmediate(resolve));
 assert.deepEqual(s.deleted,['p1']);assert.deepEqual(JSON.parse(s.data.get('paper-pending-pdf-cleanup-v1')),[]);
 const restored=scenario([{id:'p2',pdfStored:true,cards:[]}]);restored.elements['#deleteBtn'].onclick();restored.stack.children[0].children[1].onclick();
 restored.advance(10001);restored.timers.at(-1)();await Promise.resolve();assert.deepEqual(restored.deleted,[]);
 console.log('Delayed PDF cleanup and restored-file preservation tests passed.');
})().catch(e=>{console.error(e);process.exitCode=1});
