'use strict';
// Keep the browser's selected text unchanged unless the reader explicitly edits it.
function normalizePdfSelection(text){
 return String(text||'').replace(/\r\n?/g,'\n').replace(/\u00ad/g,'').split(/\n\s*\n/).map(p=>p.split('\n').map(line=>line.trim()).filter(Boolean).join(' ')).filter(Boolean).join('\n\n').trim();
}
function samePdfSelectionText(a,b){return typeof a==='string'&&typeof b==='string'&&!!a.trim()&&a.replace(/\s+/gu,' ').trim()===b.replace(/\s+/gu,' ').trim()}
function anchorForReviewedSelection(draft,text){
 if(draft?.trimmed&&samePdfSelectionText(draft.trimmed.quote,text))return {...draft.trimmed,quote:text};
 const anchor=draft?.sourceAnchor;
 return anchor&&anchor.quote===draft.text&&samePdfSelectionText(draft.text,text)?{...anchor,quote:text}:null;
}
function selectionMayCrossColumns(rectangles,pageWidth){
 if(!Number.isFinite(pageWidth)||pageWidth<=0)return false;
 const rects=Array.from(rectangles||[]).filter(r=>r&&r.width>1&&r.height>1&&Number.isFinite(r.left)&&Number.isFinite(r.top)).sort((a,b)=>a.top-b.top||a.left-b.left),lines=[];
 for(const rect of rects){
  let line=lines.find(l=>Math.abs(l.top-rect.top)<=Math.max(3,Math.min(l.height,rect.height)*.45));
  if(!line){line={top:rect.top,height:rect.height,rects:[]};lines.push(line)}line.rects.push(rect);
 }
 const gaps=[];
 for(const line of lines){
  const ordered=line.rects.sort((a,b)=>a.left-b.left);let right=-Infinity;
  for(const r of ordered){if(Number.isFinite(right)&&r.left-right>Math.max(36,pageWidth*.07))gaps.push((r.left+right)/2);right=Math.max(right,r.right)}
 }
 // A single large gap on the same line can already indicate two columns.
 // Prefer asking for review to silently including text from the other column.
 return gaps.length>0;
}
function pdfSelectionAnchor(range,layer,pageRect,text,page){
 if(!readingDocument||!readingFingerprint||!Number.isInteger(page)||!pageRect.width||!pageRect.height)return null;
 const walker=document.createTreeWalker(layer,NodeFilter.SHOW_TEXT),rects=[];let node;
 try{
  while((node=walker.nextNode())){
   if(!node.nodeValue||!range.intersectsNode(node))continue;
   const part=document.createRange();part.selectNodeContents(node);
   if(node===range.startContainer)part.setStart(node,range.startOffset);
   if(node===range.endContainer)part.setEnd(node,range.endOffset);
   if(part.collapsed)continue;
   for(const r of part.getClientRects()){
    const left=Math.max(pageRect.left,r.left),top=Math.max(pageRect.top,r.top),right=Math.min(pageRect.right,r.right),bottom=Math.min(pageRect.bottom,r.bottom);
    if(right-left<1||bottom-top<1)continue;
    const rect=[(left-pageRect.left)/pageRect.width,(top-pageRect.top)/pageRect.height,(right-left)/pageRect.width,(bottom-top)/pageRect.height].map(n=>Math.round(n*1000000)/1000000);
    if(rect.some(n=>!Number.isFinite(n))||rect[2]<=0||rect[3]<=0)continue;
    if(!rects.some(existing=>existing.every((value,index)=>Math.abs(value-rect[index])<0.00001)))rects.push(rect);
    if(rects.length>256)return null;
   }
  }
 }catch{return null}
 return rects.length?{version:1,pdfSha256:readingFingerprint,page,quote:text,rects}:null;
}
function pdfAnchorParts(anchor){
 return anchor.version===1?[anchor]:anchor.segments;
}
function validPdfSourceAnchor(anchor,page,text){
 if(!anchor||!Number.isSafeInteger(page)||page<1||typeof anchor.pdfSha256!=='string'||!/^[0-9a-f]{64}$/.test(anchor.pdfSha256)||
    anchor.page!==page||typeof anchor.quote!=='string'||!anchor.quote||anchor.quote!==String(text||'').trim())return false;
 if(anchor.version===2){
  const a=anchor.segments;
  if(!Array.isArray(a)||a.length!==2||!a.every((part,i)=>part?.page===page+i&&typeof part.quote==='string'&&part.quote.trim())||
     !samePdfSelectionText(a.map(p=>p.quote).join('\n'),anchor.quote))return false;
 }else if(anchor.version!==1)return false;
 return pdfAnchorParts(anchor).every(part=>Array.isArray(part.rects)&&part.rects.length>0&&part.rects.length<=256&&
  part.rects.every(r=>Array.isArray(r)&&r.length===4&&r.every(Number.isFinite)&&r[0]>=0&&r[1]>=0&&r[2]>0&&r[3]>0&&r[0]+r[2]<=1.000002&&r[1]+r[3]<=1.000002));
}
// Offer an explicit edit only for a complete numeric text run at the page edge.
function withoutPageNumber(anchor,parts){
 if(anchor?.version!==2)return null;
 const segments=anchor.segments.map((s,i)=>{
  const rect=i?s.rects[0]:s.rects.at(-1),number=parts[i].edge;
  if(!number||!/^\d{1,6}$/.test(number)||s.rects.length<2||rect[2]>.08||(i?rect[1]>.08:rect[1]<.91))return s;
  const match=i?s.quote.match(/^(\d+)\s+/):s.quote.match(/\s+(\d+)$/);
  if(match?.[1]!==number)return s;
  return {page:s.page,quote:(i?s.quote.slice(match[0].length):s.quote.slice(0,match.index)).trim(),
    rects:i?s.rects.slice(1):s.rects.slice(0,-1)};
 });
 if(segments.every((s,i)=>s===anchor.segments[i]))return null;
 return {...anchor,segments,quote:segments.map(s=>s.quote).join('\n')};
}
function getPdfSelection(){
 const selection=window.getSelection();
 if(!readingDocument||!selection||selection.isCollapsed||!selection.rangeCount)return null;
 const range=selection.getRangeAt(0);
 const layerOf=node=>(node.nodeType===1?node:node.parentElement)?.closest('#pdfFrame .pdf-page .textLayer');
 const first=layerOf(range.startContainer),last=layerOf(range.endContainer);
 if(!first||!last)return null;
 const start=Number(first.parentElement.dataset.page),end=Number(last.parentElement.dataset.page);
 if(end-start>1){toast('每次最多选择相邻两页，请分段摘录');return null}
 const parts=[];
 for(const layer of first===last?[first]:[first,last]){
  const r=range.cloneRange(),el=layer.parentElement,page=Number(el.dataset.page);
  if(layer!==first)r.setStart(layer,0);
  if(layer!==last)r.setEnd(layer,layer.childNodes.length);
  let text,edge;
  if(first===last)text=selection.toString().trim();
  else{
   const fragment=r.cloneContents();
   const spans=[...layer.querySelectorAll('span')].filter(s=>s.textContent.trim()&&r.intersectsNode(s));
   edge=(layer===first?spans.at(-1):spans[0])?.textContent.trim();
   fragment.querySelectorAll('br').forEach(br=>br.replaceWith('\n'));
   text=fragment.textContent.trim();
  }
  if(!text)continue;
  const pageRect=el.getBoundingClientRect(),rect=r.getBoundingClientRect();
  parts.push({text,page,edge,rect,pageRect,anchor:pdfSelectionAnchor(r,layer,pageRect,text,page),
   columns:selectionMayCrossColumns(r.getClientRects(),pageRect.width)});
 }
 if(!parts.length)return null;
 const {page,rect,pageRect}=parts[0],text=parts.map(p=>p.text).join('\n');
 const sourceAnchor=parts.length===1?parts[0].anchor:parts.every(p=>p.anchor)?
  {version:2,page,pdfSha256:readingFingerprint,quote:text,segments:parts.map(({anchor:a})=>({page:a.page,quote:a.quote,rects:a.rects}))}:null;
 const margin=parts.length>1&&parts.some(p=>p.rect.bottom>p.pageRect.bottom-.08*p.pageRect.height||p.rect.top<p.pageRect.top+.08*p.pageRect.height);
 return {page,text,rect,pageRect,sourceAnchor,trimmed:withoutPageNumber(sourceAnchor,parts),mayCrossColumns:parts.some(p=>p.columns),crossPage:parts.length>1,
  needsReview:margin||/[\uFFFD\u0000-\u0008]/u.test(text)};
}
