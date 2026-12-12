'use strict';
// Layout is a browser preference; paper records and PDFs are unchanged.
const readingLayoutKey='paper-reading-layout-v1';
let readingLayout=window.paperAppearance?.getLayout()||'notes';
// Keep quick captures near the top while allowing longer structured notes to expand on demand.
const notesPane=document.querySelector('[data-pane="notes"]'),cardsHeading=notesPane?.querySelector('.cards-head');
let structuredNotes=null;
if(notesPane&&cardsHeading){
 structuredNotes=document.createElement('details');structuredNotes.className='structured-notes';
 const summary=document.createElement('summary');summary.textContent='结构化阅读笔记';structuredNotes.append(summary);cardsHeading.before(structuredNotes);
 for(const name of ['summary','problem','method','results']){const field=notesPane.querySelector('[name="'+name+'"]')?.closest('.field');if(field)structuredNotes.append(field)}
}
function applyReadingLayout(layout,savePreference=true){
 if(!['all','notes','paper'].includes(layout))return;
 const workspace=$('#workspace');
 readingLayout=layout;workspace.dataset.readingLayout=layout;
 document.querySelectorAll('button[data-reading-layout]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.readingLayout===layout)));
 if(savePreference)window.paperAppearance?.saveLayout(layout);
 requestAnimationFrame(()=>pdfFlow.resize());

}
document.querySelectorAll('button[data-reading-layout]').forEach(button=>button.addEventListener('click',()=>applyReadingLayout(button.dataset.readingLayout)));
window.addEventListener('paper-appearance-change',()=>applyReadingLayout(window.paperAppearance.getLayout(),false));
const setAiSourceBeforeReadingLayout=setAiSource;
setAiSource=function(text,page,anchor=null){const result=setAiSourceBeforeReadingLayout(text,page,anchor);if(text&&text.length<=8000)window.paperWorkbench?.showTranslation();return result};
applyReadingLayout(readingLayout,false);
