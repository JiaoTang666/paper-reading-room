'use strict';
// Keep the browser's selected text unchanged unless the reader explicitly edits it.
function normalizePdfSelection(text){
 return String(text||'').replace(/\r\n?/g,'\n').replace(/\u00ad/g,'').split(/\n\s*\n/).map(p=>p.split('\n').map(line=>line.trim()).filter(Boolean).join(' ')).filter(Boolean).join('\n\n').trim();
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
 return gaps.some((gap,i)=>gaps.some((other,j)=>j!==i&&Math.abs(gap-other)<pageWidth*.08));
}
function getPdfSelection(){
 const selection=window.getSelection(),layer=document.querySelector('#pdfTextLayer'),page=document.querySelector('#pdfPageCanvas');
 if(!selection||selection.isCollapsed||!selection.rangeCount||!layer||!page||!layer.contains(selection.anchorNode)||!layer.contains(selection.focusNode))return null;
 const text=selection.toString().trim();if(!text)return null;
 const range=selection.getRangeAt(0),rect=range.getBoundingClientRect(),pageRect=page.getBoundingClientRect();
 return {text,rect,pageRect,mayCrossColumns:selectionMayCrossColumns(range.getClientRects(),pageRect.width)};
}
