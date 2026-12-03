'use strict';
const BackupReminder=(()=>{
 const threshold=14*24*60*60*1000;
 function describe(record,now,count){
  if(!count)return '添加论文后，可定期导出完整备份';
  if(!record||!Number.isFinite(record.at)||record.at<=0||record.at>now+60000)return '尚未记录完整备份，建议导出 ZIP';
  const date=new Date(record.at).toLocaleDateString('zh-CN');
  if(record.missing)return '上次备份 '+date+' · 有 PDF 缺失，建议补齐后重试';
  const prefix=record.initiated?'上次发起完整备份：':'上次完整备份：';
  return prefix+date+(now-record.at>=threshold?' · 建议再次备份':'');
 }
 return {describe};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=BackupReminder;
if(typeof document!=='undefined'){
(()=>{
 const store=window.PAPER_DESKTOP?libraryStorage:localStorage,key='paper-last-complete-backup-v1';
 const status=document.querySelector('#backupStatus'),mobile=document.createElement('p');mobile.className='mobile-backup-reminder';mobile.setAttribute('aria-live','polite');document.querySelector('.mobile-backup')?.append(mobile);
 function refresh(){let record=null;try{record=JSON.parse(store.getItem(key)||'null')}catch{}const message=BackupReminder.describe(record,Date.now(),papers.length);status.textContent=message;mobile.textContent=message}
 window.recordCompleteBackup=(missing,initiated)=>{try{store.setItem(key,JSON.stringify({at:Date.now(),missing:!!missing,initiated:!!initiated}))}catch{}refresh()};
 const previousRender=render;render=function(){previousRender();refresh()};
 window.addEventListener('storage',event=>{if(event.key===key)refresh()});document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});refresh();
})();
}
