function translateExcerpt(text,page,anchor){
 if(!text?.trim())return toast('请先选取原文')
 window.labTranslate.excerpt(text,page,anchor)
}
$('#aiOpen').lastChild.nodeValue='翻译选区'
$('#aiOpen').onmousedown=e=>e.preventDefault()
$('#aiOpen').onclick=()=>{
 const s=getPdfSelection()
 if(s?.mayCrossColumns||s?.needsReview)return showSelectionReview(readingSelectionFromPdfSelection(s))
 translateExcerpt(s?.text,s?.page??readingPage,s?.sourceAnchor)
}
