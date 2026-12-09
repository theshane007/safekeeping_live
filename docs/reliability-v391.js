/* Private, conflict-aware workspace controls. No application or mail is sent. */
let deskDepth=0;
const stableValue=v=>v===undefined?'undefined':JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x);
function deskCapture(){return {records:structuredClone(data),items:structuredClone(intake.items),followups:structuredClone(deskExtras.followups||{})}}
function deskRecord(label,before){
  if(!ready||!before)return;
  const after=deskCapture(),changes=[];
  for(const key of ['records','items']){
    let a=before[key],b=after[key],ids=new Set([...a,...b].map(x=>x.id));
    for(const id of ids){let i=a.findIndex(x=>x.id===id),j=b.findIndex(x=>x.id===id),p=a[i]||null,n=b[j]||null;if(stableValue(p)!==stableValue(n))changes.push({key,id,before:p,after:n,index:i});}
  }
  for(const id of new Set([...Object.keys(before.followups),...Object.keys(after.followups)])){let p=before.followups[id]||null,n=after.followups[id]||null;if(stableValue(p)!==stableValue(n))changes.push({key:'followups',id,before:p,after:n});}
  if(!changes.length)return;
  let title=changes.map(c=>c.after?.org||c.before?.org||c.after?.title||c.before?.title||'').filter(Boolean).slice(0,3).join(', ');
  deskExtras.actions=[{id:uid(),label,title,at:stamp(),changes,undone:false},...(deskExtras.actions||[])].slice(0,30);scheduleSave();renderReliability();
}
function deskAction(label,fn){
  if(deskDepth)return fn();
  let before=deskCapture();deskDepth++;try{return fn();}finally{deskDepth--;deskRecord(label,before);}
}
async function undoDesk(id){
  if(!ready||saving||dirty||refreshing||conflict){toast('Finish cloud sync before undoing a decision.');return;}
  let a=(deskExtras.actions||[]).find(x=>x.id===id&&!x.undone);if(!a)return;
  const current=c=>c.key==='followups'?deskExtras.followups[c.id]||null:(c.key==='records'?data:intake.items).find(x=>x.id===c.id)||null;
  if(a.changes.some(c=>stableValue(current(c))!==stableValue(c.after))){toast('This record has newer changes. Review its history rather than overwriting them.');return;}
  if(!confirm('Undo '+a.label+'? Only the affected records will be restored.'))return;
  for(const c of a.changes){
    if(c.key==='followups'){if(c.before)deskExtras.followups[c.id]=c.before;else delete deskExtras.followups[c.id];continue;}
    let arr=c.key==='records'?data:intake.items,i=arr.findIndex(x=>x.id===c.id);
    if(i>=0){if(c.before)arr[i]=structuredClone(c.before);else arr.splice(i,1);}else if(c.before)arr.splice(Math.max(0,c.index),0,structuredClone(c.before));
  }
  a.undone=true;a.undoneAt=stamp();scheduleSave();closeDrawer();closeReview();render();renderIntake();await flush();renderReliability();toast(!dirty&&!conflict?'Decision undone and saved.':'Undo not yet synced; check cloud status.');
}
const el=(tag,cls,t)=>{let x=document.createElement(tag);if(cls)x.className=cls;if(t!==undefined)x.textContent=t;return x};
const btn=(t,f,cls='')=>{let x=el('button',cls,t);x.type='button';x.onclick=f;return x};
const oldStatus=setStatus;setStatus=function(id,v){let x=data.find(z=>z.id===id);if(v==='Submitted'&&x&&!hasApplication(x)){render();return confirmSavedApplication(id);}return deskAction('Change application status',()=>{oldStatus(id,v);if(v==='Submitted'&&x&&!x.applicationConfirmation)x.applicationConfirmation={confirmedOn:stamp(),method:'User confirmation'};if(x&&!hasApplication(x)&&!['Rejected','Closed','Not pursuing','Dismissed'].includes(v)&&x.applicationConfirmation){delete x.applicationConfirmation;delete x.applicationMethod;delete x.applicationMethodBasis;x.submitted='';}render();});};
const oldDismiss=dismissLink;dismissLink=function(id){return deskAction('Reject opportunity',()=>oldDismiss(id));};
const oldRestore=restoreLink;restoreLink=function(id){return deskAction('Restore opportunity',()=>oldRestore(id));};
const oldDelete=deleteRecord;deleteRecord=function(){return deskAction('Delete opportunity',()=>oldDelete());};
const oldSaveDetails=saveDetails;saveDetails=async function(){let x=data.find(z=>z.id===currentId),v=$('f-status')?.value,choice=null;if(v==='Submitted'&&!hasApplication(x)){if(!$('f-org').value.trim()||!$('f-title').value.trim()){toast('Institution and position are required.');return;}choice=await chooseApplicationDetails($('f-org').value.trim(),$('f-title').value.trim(),{...x,submitted:$('f-submitted').value});if(!choice)return;}return deskAction('Save opportunity details',()=>{let wasSubmitted=hasApplication(x);oldSaveDetails();let saved=data.find(z=>z.id===currentId);if(saved&&submitted(saved)&&!wasSubmitted&&!saved.applicationConfirmation)saved.applicationConfirmation={confirmedOn:stamp(),method:'User confirmation'};if(saved&&choice){saved.applicationMethod=choice.method;saved.applicationMethodBasis='User confirmed';if(choice.date)saved.submitted=choice.date;}if(saved&&!hasApplication(saved)&&!['Rejected','Closed','Not pursuing','Dismissed'].includes(saved.status)&&saved.applicationConfirmation){delete saved.applicationConfirmation;delete saved.applicationMethod;delete saved.applicationMethodBasis;saved.submitted='';}scheduleSave();render();if(saved&&choice){closeDrawer();showPage('applications');}});};
const oldPush=pushCandidate;pushCandidate=function(){return deskAction('Accept opportunity',()=>oldPush());};
const oldDismissCandidate=dismissCandidate;dismissCandidate=function(id){return deskAction('Reject intake lead',()=>oldDismissCandidate(id));};
const oldRestoreCandidate=restoreCandidate;restoreCandidate=function(id){return deskAction('Restore intake lead',()=>oldRestoreCandidate(id));};
const selection=new Set();
function eligibleBulk(c){return c?.status==='Pending'&&c.assessmentStatus==='Verified opportunity'&&!awaitingAssessment(c)&&!c.existingId&&!!c.draft?.org&&!!c.draft?.title&&!!safeUrl(c.draft?.listing)&&!(c.draft.kind==='Deadline'&&c.draft.date&&c.draft.date<localISO(localDate()));}
function updateBulk(){let n=[...selection].filter(id=>intake.items.some(c=>c.id===id&&c.status==='Pending')).length;$('bulk-count').textContent=n+' selected';$('bulk-accept').disabled=!n;$('bulk-reject').disabled=!n;}
const oldIntakeRender=renderIntake;renderIntake=function(){oldIntakeRender();for(const card of document.querySelectorAll('.queue-card')){let m=card.querySelector('button[onclick^="reviewCandidate"]')?.getAttribute('onclick')?.match(/reviewCandidate\('([^']+)'/);let c=m&&intake.items.find(x=>x.id===m[1]);if(!c||c.status!=='Pending')continue;let input=el('input');input.type='checkbox';input.checked=selection.has(c.id);input.setAttribute('aria-label','Select '+(c.org||'unverified intake item'));input.onchange=()=>{if(input.checked)selection.add(c.id);else selection.delete(c.id);updateBulk()};card.prepend(input);}updateBulk();};
$('bulk-clear').onclick=()=>{selection.clear();renderIntake()};
$('bulk-accept').onclick=()=>{const ids=[...selection].filter(id=>eligibleBulk(intake.items.find(c=>c.id===id)));if(!ids.length){toast('Only fully researched, verified opportunity leads can be bulk accepted.');return;}if(!confirm('Accept '+ids.length+' verified leads? Unverified, preliminary and deadline-change items will be skipped.'))return;deskAction('Bulk accept opportunities',()=>{for(const id of ids){reviewCandidate(id);pushCandidate();closeReview();}});selection.clear();renderIntake();};
$('bulk-reject').onclick=()=>{const ids=[...selection].filter(id=>intake.items.some(c=>c.id===id&&c.status==='Pending'));if(!ids.length||!confirm('Reject '+ids.length+' selected leads?'))return;deskAction('Bulk reject leads',()=>{for(const id of ids)oldDismissCandidate(id);});selection.clear();renderIntake();};
let checks=[],runRows=[],backupRows=[],healthError='',healthLoaded=false,healthBusy=false;
function downloadJson(value,name){let b=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),u=URL.createObjectURL(b),a=el('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);}
async function getBackup(key){let r=await sk.from('sk_backups').select('backup_key,state_version,saved_at,kind,payload,mail_snapshot').eq('owner',owner).eq('backup_key',key).single();if(r.error)throw r.error;return r.data;}
async function refreshReliability(){
 if(!ready||healthBusy)return;healthBusy=true;
 try{
 const [a,b,c]=await Promise.all([sk.from('sk_runs').select('started_at,status,message,details').eq('owner',owner).order('started_at',{ascending:false}).limit(30),sk.from('sk_backups').select('backup_key,state_version,saved_at,kind').eq('owner',owner).order('saved_at',{ascending:false}).limit(80),sk.from('sk_link_checks').select('record_id,listing,checked_at,status,evidence').eq('owner',owner).limit(1000)]);
 for(const r of [a,b,c])if(r.error)throw r.error;
 runRows=a.data||[];backupRows=b.data||[];checks=c.data||[];healthError='';healthLoaded=true;
 }catch(e){healthError=e.message||String(e);}finally{healthBusy=false;renderReliability();paintLinkChecks();}
}
function paintLinkChecks(){for(const tr of $('rows').rows){tr.querySelector('.link-check-note')?.remove();const id=tr.querySelector('.status')?.getAttribute('onchange')?.match(/setStatus\('([^']+)'/);const x=id&&data.find(d=>d.id===id[1]);if(!x)continue;const c=checks.find(v=>v.record_id===x.id&&canonical(v.listing)===canonical(x.listing));if(c){let n=el('div','meta link-check-note','Listing check: '+c.status+' · '+localISO(new Date(c.checked_at)));n.title=c.evidence;tr.cells[0].append(n);}else if(x.kind==='Deadline'&&x.date&&days(x)<0&&!submitted(x)){tr.cells[0].append(el('div','meta link-check-note','Recorded deadline passed; retained in Closed.'));}}}
function renderReliability(){
 if(!$('health-summary'))return;
 const root=$('health-summary');root.replaceChildren();
 function line(k,v){let r=el('div','health-line');r.append(el('b','',k),el('span','meta',v));root.append(r)}
 let last=runRows[0],d=last?.details||{},daily=backupRows.find(x=>x.kind==='Daily');
 line('Cloud',!ready?'Not connected':conflict?'Sync conflict':dirty||saving?'Changes awaiting sync':'Connected');
 line('Discovery',last?last.status+' · '+new Date(last.started_at).toLocaleString():'No recorded run');
 line('Gmail check',d.mail_status?String(d.mail_status):'No separate run result recorded');
 if($('health-compact'))$('health-compact').textContent=healthError?'Health check failed':!healthLoaded?'Health not yet loaded':(last?'Last run: '+last.status:'No run recorded')+' · '+(daily?'Daily backup saved':'No daily backup');
 line('Backup',daily?'Daily · '+new Date(daily.saved_at).toLocaleString():'No daily backup loaded');
 line('Link screening',checks.length+' stored checks'+(d.link_status?' · '+d.link_status:''));
 if(healthError)line('Health read',healthError);else if(!healthLoaded)line('Health read','Not yet loaded');
 const h=$('decision-actions');h.replaceChildren();let q=$('history-search').value.toLowerCase();
 for(const a of (deskExtras.actions||[]).filter(a=>[a.label,a.title,a.at].join(' ').toLowerCase().includes(q))){let row=el('div','recovery-row');let l=el('div');l.append(el('b','',a.label+(a.title?' · '+a.title:'')),el('div','meta',new Date(a.at).toLocaleString()+(a.undone?' · Undone':'')));row.append(l);if(!a.undone)row.append(btn('Undo',()=>undoDesk(a.id)));h.append(row);}
 if(!h.children.length)h.append(el('p','meta','No matching recorded actions yet.'));
 const back=$('backup-list');back.replaceChildren();for(const b of backupRows.slice(0,12)){let row=el('div','recovery-row'),l=el('div');l.append(el('b','',b.kind+' · version '+b.state_version),el('div','meta',new Date(b.saved_at).toLocaleString()));row.append(l,btn('Download',async()=>{try{let r=await getBackup(b.backup_key);downloadJson({...r.payload,mail_snapshot:r.mail_snapshot,exported:r.saved_at},'safekeeping-'+b.backup_key+'.json');}catch(e){toast(e.message||String(e))}}));back.append(row);}
 if(!back.children.length)back.append(el('p','meta','No snapshots loaded.'));
 const runs=$('run-history');runs.replaceChildren();for(const r of runRows.slice(0,15)){let row=el('div','recovery-row'),l=el('div');l.append(el('b','',r.status+' · '+new Date(r.started_at).toLocaleString()),el('p','meta',r.message||''));if(r.details&&Object.keys(r.details).length)l.append(el('p','meta',Object.entries(r.details).map(([k,v])=>k+': '+String(v)).join(' · ')));row.append(l);runs.append(row);}if(!runs.children.length)runs.append(el('p','meta','No recorded runs.'));
 const docs=$('document-list');docs.replaceChildren();for(const d of deskExtras.documents||[]){let row=el('div','recovery-row'),l=el('div');l.append(el('b','',d.name),el('p','meta',d.type+' · '+Math.ceil(d.size/1024)+' KB · '+d.date));row.append(l,btn('Download',async()=>{try{const f=await getAttachment(d.id);if(!f)throw Error('Document unavailable');const u=URL.createObjectURL(f),a=el('a');a.href=u;a.download=d.name;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}catch(e){toast(e.message||String(e))}}));docs.append(row);}if(!docs.children.length)docs.append(el('p','meta','No documents uploaded.'));
}
$('history-search').oninput=renderReliability;
$('reliability-open').onclick=()=>{$('reliability-dialog').showModal();renderReliability();refreshReliability();};
$('reliability-close').onclick=()=>$('reliability-dialog').close();
$('health-refresh').onclick=refreshReliability;
$('undo-last').onclick=()=>{let a=(deskExtras.actions||[]).find(x=>!x.undone);if(a)undoDesk(a.id);else toast('No undoable action has been recorded yet.');};
$('document-upload').onchange=async e=>{let files=Array.from(e.target.files||[]);if(!ready||conflict){toast('Connect to cloud first.');return;}for(const f of files){if(f.size>20e6||!/\.(pdf|docx|doc|txt|odt)$/i.test(f.name)){toast('Choose PDF, Word or text files under 20 MB.');continue;}try{let id=uid();await storeAttachment(id,f);deskExtras.documents.push({id,name:f.name,type:$('document-type').value,size:f.size,date:localISO(localDate())});scheduleSave();renderReliability();}catch(e){toast('Upload failed: '+e.message);}}e.target.value='';await flush();renderReliability();};
const oldR=render;render=function(){oldR();paintLinkChecks();renderReliability();};
setInterval(refreshReliability,60000);render();renderIntake();refreshReliability();
