'use strict';
$('#localModelChoice').onchange=()=>{$('#localModelCommand').textContent='ollama pull '+$('#localModelChoice').value};
for(const [id,task] of [['localTranslate','local_translate'],['localExplain','local_explain']])$('#'+id).onclick=async()=>{
 if(aiBusy)return;
 const text=$('#aiSource').value.trim(),model=$('#localModelChoice').value;
 if(!text){toast('请先选取或粘贴文字');return}
 if(text.length>8000){toast('文字过长，请分段处理');return}
 if(!aiConfig||aiConfig.direct){$('#aiStatus').textContent='请先启动并连接新版纸间本机助手。';return}
 const owner=selected,page=aiPage,run=++aiRun;aiBusy=true;aiController=new AbortController();
 $('#localTranslate').disabled=$('#localExplain').disabled=true;$('#aiSource').disabled=true;$('#aiStop').hidden=false;$('#aiResult').value='';aiResultOwner=null;
 $('#aiStatus').textContent='正在本机运行 '+model+'；首次加载模型可能较慢。';
 try{
  const response=await fetch(aiConfig.bridge?'http://127.0.0.1:18765/api/assist':'/api/assist',{method:'POST',mode:'cors',targetAddressSpace:aiConfig.bridge?'loopback':undefined,credentials:'omit',redirect:'error',headers:{'Content-Type':'application/json','X-Paper-Token':aiConfig.token},body:JSON.stringify({task,model,text}),signal:aiController.signal});
  const data=await response.json();if(!response.ok)throw Error(data.error||'本地模型调用失败');
  if(run!==aiRun||owner!==selected)return;
  $('#aiResult').value=data.text;aiResultSource=text;aiResultPage=page;aiResultOwner=owner;$('#aiStatus').textContent='本地模型已生成；请对照原文核查。';
 }catch(e){if(run===aiRun)$('#aiStatus').textContent=e.name==='AbortError'?'已停止等待，本机推理可能仍在进行。':e instanceof TypeError?'无法连接本机助手，请确认新版助手已启动。':'调用未完成：'+(e.message||'请检查 Ollama')}
 finally{aiBusy=false;aiController=null;$('#aiSource').disabled=false;$('#aiStop').hidden=true;$('#localTranslate').disabled=$('#localExplain').disabled=false}
};
