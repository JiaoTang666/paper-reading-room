'use strict';
const assert=require('node:assert/strict');
const {find,headings}=require('../../pdf-search.js');
const items=[{str:' One  two',hasEOL:true},{str:'three One'},{str:'  (1+2)'}];
assert.deepEqual(find(items,'ONE',5).map(m=>m.ranges),[[[0,1,4]],[[1,6,9]]]);
assert.deepEqual(find(items,'two  three',5)[0].ranges,[[0,6,9],[1,0,5]]);
assert.equal(find(items,'(1+2)',3)[0].page,3);
assert.equal(find([{str:'pair'},{str:'wise'}],'pairwise',1).length,1);
assert.deepEqual(find(items,'  ',5),[]);
const line=(str,x,y,fontName='title')=>({str,height:12,width:15,transform:[1,0,0,1,x,y],fontName});
const view={convertToViewportPoint:(x,y)=>[x,800-y],width:600,height:800};
const outline=headings([line('1',35,710),line('Introduction',56,710),line('3.1',315,410),
 line('Experimental',340,410),line('Setup',340,396),line('6 questions per image.',35,120),
 line('4',35,88),line('Conclusion',56,88),line('24907',280,25)],1,view);
assert.deepEqual(outline.map(h=>h.title),['1 Introduction','3.1 Experimental Setup','4 Conclusion']);
assert.equal(outline[1].level,1);assert.equal(outline[1].point.y,390/800);
console.log('PDF match offsets, line breaks and multi-column headings passed.');
