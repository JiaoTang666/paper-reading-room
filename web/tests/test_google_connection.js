'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../../ai.js'),'utf8');
const functionSource=code.slice(code.indexOf('async function googleService('),code.indexOf('function setAiSource('));
assert.ok(functionSource.startsWith('async function googleService('));
async function run(){
 let calls=0;
 const direct={direct:true,configured:false};
 const ctx={aiConfig:direct,AbortController,DOMException,setTimeout,clearTimeout,fetch:async(url,options)=>{calls++;assert.equal(url,'http://127.0.0.1:18765/api/config');assert.equal(options.credentials,'omit');return {ok:true,json:async()=>({token:'synthetic',configured:false})}}};
 vm.createContext(ctx);vm.runInContext(functionSource,ctx);
 const connected=await ctx.googleService();assert.equal(connected.bridge,true);assert.equal(connected.token,'synthetic');assert.equal(ctx.aiConfig,direct);assert.equal(ctx.aiConfig.direct,true);
 ctx.aiConfig={direct:false,token:'already-connected'};assert.equal((await ctx.googleService()).token,'already-connected');assert.equal(calls,1);
 ctx.aiConfig={direct:false,bridge:true,token:'old-token'};assert.equal((await ctx.googleService()).token,'synthetic');assert.equal(ctx.aiConfig.token,'old-token');assert.equal(calls,2);
 ctx.aiConfig=direct;ctx.fetch=async()=>{throw new TypeError('offline')};await assert.rejects(ctx.googleService(),/无法自动连接本机助手/);
 console.log('Automatic Google connection preserves API routing and reports offline service.');
}
run().catch(error=>{console.error(error);process.exitCode=1});
