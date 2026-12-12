'use strict';
const assert=require('node:assert/strict');
const {create}=require('../../appearance.js');
function storage(seed={}){const map=new Map(Object.entries(seed));return {getItem:key=>map.get(key)??null,setItem:(key,value)=>map.set(key,String(value))}}
const web=storage({'paper-reading-layout-v1':'notes','paper-reading-widths-v1':'{"notes":[640,360]}'});
const settings=create(web,web);
assert.equal(settings.style,'study');assert.equal(settings.getLayout(),'notes');assert.equal(settings.getWidths(),'{"notes":[640,360]}');
settings.select('creative');assert.equal(settings.getLayout(),'notes');assert.equal(settings.getWidths(),null);
settings.saveLayout('paper');settings.saveWidths('{"all":[500,300,300]}');
settings.select('minimal');assert.equal(settings.getLayout(),'notes');assert.equal(settings.getWidths(),null);
settings.select('study');assert.equal(settings.getLayout(),'notes');assert.equal(settings.getWidths(),'{"notes":[640,360]}');
settings.select('creative');assert.equal(settings.getLayout(),'paper');assert.equal(settings.getWidths(),'{"all":[500,300,300]}');
assert.equal(create(web,web).style,'creative');assert.equal(settings.select('invalid'),false);assert.equal(settings.style,'creative');
const desktop=storage(),legacyBrowser=storage({'paper-reading-layout-v1':'paper'});
assert.equal(create(desktop,legacyBrowser).getLayout(),'paper');
const prior=storage({'paper-reading-layout-v2:study':'all','paper-reading-widths-v2:study':'{"all":[600,320,480]}'});
assert.equal(create(prior,prior).getLayout(),'all');
assert.equal(create(prior,prior).getWidths(),'{"all":[600,320,480]}');
console.log('Appearance choices, per-style preferences and migration passed.');
