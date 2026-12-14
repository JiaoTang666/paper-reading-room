'use strict';
const assert=require('node:assert/strict');
const {create}=require('../../appearance.js');
function storage(seed={}){const map=new Map(Object.entries(seed));return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,String(value))}}
const web=storage({'paper-reading-layout-v1':'notes','paper-reading-widths-v1':'{"notes":[640,360]}'});
const settings=create(web,web);
assert.equal(settings.style,'study');assert.equal(settings.getLayout(),'notes');assert.equal(settings.getWidths(),'{"notes":[640,360]}');
for(const old of ['minimal','creative']){
 const legacy=storage({'paper-appearance-v1':old});
 assert.equal(create(legacy,legacy).style,'study');
 assert.equal(settings.select(old),false);
}
settings.saveLayout('paper');assert.equal(settings.getLayout(),'paper');
const desktop=storage(),legacyBrowser=storage({'paper-reading-layout-v1':'paper'});
assert.equal(create(desktop,legacyBrowser).getLayout(),'paper');
const prior=storage({'paper-reading-layout-v2:study':'all','paper-reading-widths-v2:study':'{"all":[600,320,480]}'});
assert.equal(create(prior,prior).getLayout(),'all');
assert.equal(create(prior,prior).getWidths(),'{"all":[600,320,480]}');
console.log('Study theme, layout and migration passed.');
