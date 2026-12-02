'use strict';
const assert=require('node:assert/strict');
const c=require('../../note-colors.js');
assert.deepEqual(c.paint([{start:0,end:6,color:'red'}],2,4,'blue'),[
 {start:0,end:2,color:'red'},{start:2,end:4,color:'blue'},{start:4,end:6,color:'red'}]);
assert.deepEqual(c.paint([{start:0,end:6,color:'red'}],2,4,null),[
 {start:0,end:2,color:'red'},{start:4,end:6,color:'red'}]);
assert.deepEqual(c.edit([{start:2,end:5,color:'blue'}],'abcdef','aXYZbcdef'),[{start:5,end:8,color:'blue'}]);
assert.deepEqual(c.edit([{start:1,end:5,color:'red'}],'abcdef','abef'),[
 {start:1,end:2,color:'red'},{start:2,end:3,color:'red'}]);
assert.deepEqual(c.clean([{start:0,end:3,color:'bad'},{start:-1,end:1,color:'red'},{start:1,end:3,color:'green'}],4),[{start:1,end:3,color:'green'}]);
console.log('Note color range tests passed.');
