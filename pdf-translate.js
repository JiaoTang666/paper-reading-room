'use strict';
// Translation is explicitly requested; the PDF is sent only to the local helper.
let pdfTranslateBusy=false,pdfTranslateUrls=[];
function clearPdfTranslation(){for(const url of pdfTranslateUrls)URL.revokeObjectURL(url);pdfTranslateUrls=[];$('#pdfTranslationResults').replaceChildren()}
const openAiPanelBeforePdfTranslate=openAiPanel;
openAiPanel=async function(){if(aiOwner!==selected){clearPdfTranslation();$('#pdfTranslateStatus').textContent='需先启动并连接本机助手；PDF 最大 30 MB。'}return openAiPanelBeforePdfTranslate()};
$('#pdfTranslateScope').onchange=()=>{$('#pdfTranslatePagesLabel').hidden=$('#pdfTranslateScope').value!=='range'};
$('#pdfTranslateRun').onclick=async()=>{
 if(pdfTranslateBusy)return;
 if(!readingDocument||pdfOwner!==selected){$('#pdfTranslateStatus').textContent='请先打开这篇论文的 PDF。';return}
 if(!aiConfig||aiConfig.direct){$('#pdfTranslateStatus').textContent='请先启动本机助手，再点击上方“连接本机助手”。';return}
 const owner=selected,doc=readingDocument,scope=$('#pdfTranslateScope').value;
 let pages=scope==='current'?String(readingPage):scope==='range'?$('#pdfTranslatePages').value.replace(/\s+/g,''):'';
 if(scope==='range'){
  if(!/^[1-9]\d*(?:-[1-9]\d*)?(?:,[1-9]\d*(?:-[1-9]\d*)?)*$/.test(pages)||pages.length>200){$('#pdfTranslateStatus').textContent='请输入有效页码，例如 1-3,5。';return}
  if(pages.split(',').some(part=>{const n=part.split('-').map(Number);return n[0]>doc.numPages||n[n.length-1]>doc.numPages||n[0]>n[n.length-1]})){$('#pdfTranslateStatus').textContent='页码超出论文范围，或起始页大于结束页。';return}
 }
 pdfTranslateBusy=true;$('#pdfTranslateRun').disabled=true;clearPdfTranslation();$('#pdfTranslateStatus').textContent='正在生成译文；整篇可能需要数分钟，首次使用可能需要下载字体。请保持页面和本机助手打开。';
 try{
  const bytes=await doc.getData();
  if(bytes.length>30*1024*1024)throw Error('PDF 超过 30 MB，请先缩小文件。');
  const response=await fetch(aiConfig.bridge?'http://127.0.0.1:18765/api/pdf-translate':'/api/pdf-translate',{method:'POST',mode:'cors',targetAddressSpace:aiConfig.bridge?'loopback':undefined,credentials:'omit',redirect:'error',headers:{'Content-Type':'application/pdf','X-Paper-Token':aiConfig.token,'X-Paper-Pages':pages},body:bytes});
  if(!response.ok){let message='翻译失败，请检查本机助手。';try{message=(await response.json()).error||message}catch{}throw Error(message)}
  const data=new Uint8Array(await response.arrayBuffer());
  if(owner!==selected||doc!==readingDocument){$('#pdfTranslateStatus').textContent='翻译完成，但论文已切换，结果未显示。';return}
  const files=fflate.unzipSync(data),results=$('#pdfTranslationResults');
  for(const [name,label] of [['translated-dual.pdf','双语对照 PDF'],['translated-mono.pdf','中文译文 PDF']]){
   const file=files[name];if(!file||file.length<8||String.fromCharCode(...file.subarray(0,5))!=='%PDF-')throw Error('译文文件不完整。');
   const url=URL.createObjectURL(new Blob([file],{type:'application/pdf'}));pdfTranslateUrls.push(url);
   const row=document.createElement('div'),open=document.createElement('a'),download=document.createElement('a');
   open.href=url;open.target='_blank';open.rel='noopener noreferrer';open.textContent='打开'+label;
   download.href=url;download.download=name;download.textContent='下载';row.append(open,document.createTextNode(' · '),download);results.append(row)
  }
  $('#pdfTranslateStatus').textContent='已生成。双语版按原页与译页交替排列；未选中的页面保持原文。请核对公式、表格及译文。';
 }catch(e){clearPdfTranslation();$('#pdfTranslateStatus').textContent=e instanceof TypeError?'连接中断：请确认本机助手仍在运行。翻译可能仍在后台进行，请稍后再试。':'翻译未完成：'+(e.message||'请重试。')}
 finally{pdfTranslateBusy=false;$('#pdfTranslateRun').disabled=false}
};
const closeReaderBeforePdfTranslate=closeReader;
closeReader=function(){clearPdfTranslation();closeReaderBeforePdfTranslate()};
