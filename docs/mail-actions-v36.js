/* Safekeeping: accessible actions and read-only personal-mail tracker. */
(() => {
  const E=(tag,cls,txt)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(txt!==undefined)el.textContent=txt;return el;};
  const B=(txt,fn,cls='')=>{let b=E('button',cls,txt);b.type='button';b.onclick=fn;return b;};
  const A=(url,txt,cls='')=>{if(!safeUrl(url))return null;let a=E('a','action-link '+cls,txt+' ↗');a.href=safeUrl(url);a.target='_blank';a.rel='noopener noreferrer';return a;};
  const add=(p,n)=>{if(n)p.appendChild(n)};
  const style=E('style');style.textContent='.tbl{min-width:0!important;table-layout:fixed}.tbl th:first-child{width:48%}.tbl th:nth-child(2){width:20%}.tbl th:nth-child(3){width:18%}.tbl th:nth-child(4){width:14%}.tbl td,.tbl th{padding:12px 10px;overflow-wrap:anywhere;white-space:normal}.tbl .due,.tbl .pill{white-space:normal}.tbl .status{width:100%;max-width:100%}.tbl .links,.queue-actions,.drawer .buttons{display:flex;flex-direction:row;flex-wrap:wrap;align-items:center;justify-content:flex-start;gap:7px;white-space:normal}.tbl .links{margin-top:12px}.action-link,.tbl .links>a,.drawer .buttons>a,.queue-card a{display:inline-flex;align-items:center;justify-content:center;min-height:34px;padding:6px 10px;border:1px solid #b6cfcc;border-radius:7px;background:#f2faf8;color:#116b65;font-size:12px;font-weight:750;text-decoration:none;white-space:normal}.action-link:hover,.tbl .links>a:hover{background:#e0f0ed}.action-link.missing,.missing-link{font-size:11px;color:var(--muted);padding:5px 7px;border:1px dashed #cbd5d8;border-radius:7px}.action-reject{color:#ac3535;border-color:#ebc6c3;background:#fff}.action-accept{background:#116b65;color:white;border-color:#116b65}.action-accept:hover{background:#0d5551}.queue-actions{flex:1 1 230px}.queue-card{flex-wrap:wrap}.queue-card>div:first-child{flex:1 1 350px}.mail-badge{display:block;margin-top:8px;color:#52666f;font-size:12px}.mail-shell{background:white;border:1px solid var(--line);border-radius:12px;padding:20px;margin-bottom:20px}.mail-top{display:flex;flex-wrap:wrap;gap:12px;justify-content:space-between;align-items:center}.mail-filters{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0}.mail-filters input{flex:1;min-width:140px}.mail-row{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr) minmax(0,1.6fr);gap:12px;border-top:1px solid var(--line);padding:16px 0;align-items:start;overflow-wrap:anywhere}.mail-row h3{margin:0;font-size:16px}.mail-row p{margin:4px 0}.mail-row .mail-actions{display:flex;flex-wrap:wrap;gap:7px;margin-top:9px}.mail-counters{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.mail-counters button{background:#f8fafb}.mail-counters button.active{border-color:#116b65;background:#e4f1ef;color:#116b65}.page-nav{flex-wrap:wrap}.mail-status-note{color:var(--muted);font-size:12px}@media(max-width:760px){.tbl,.tbl tbody,.tbl tr,.tbl td{display:block;width:100%!important}.tbl thead{display:none}.tbl tr{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--line);padding:8px}.tbl td{border-top:0;padding:8px}.tbl td:first-child{grid-column:1/-1}.tbl td:nth-child(4){grid-column:1/-1}.mail-row{grid-template-columns:1fr;gap:6px}.mail-shell{padding:14px}.page-nav button{flex:1 1 auto}}';document.head.append(style);
  let rawMailRows=[],mailRows=[],mailBusy=false,mailLoaded=false,mailError='',mailFilter='All';
  const nav= B('Mail & follow-ups',()=>showPage('mail'));nav.id='nav-mail';document.querySelector('.page-nav').append(nav);
  const panel=E('section','mail-shell');panel.id='mail-page';panel.hidden=true;panel.innerHTML='<div class="mail-top"><div><h2>Personal Gmail · applications &amp; follow-ups</h2><div class="meta">Current status reconciled with the opportunity pipeline. Manual applications are labelled.</div><div class="mail-status-note" id="mail-sync">Waiting for stored mail summaries…</div></div><button id="mail-refresh" type="button">Refresh saved mail updates</button></div><p class="meta">Evidence from your personal account only. Acknowledgements, enquiries and rejections are kept distinct. Follow-up dates are suggested review dates, not employer deadlines. No email is sent from this page.</p><div id="mail-counters" class="mail-counters"></div><div class="mail-filters"><input id="mail-search" placeholder="Search applications…" aria-label="Search mail applications"><select id="mail-cat" aria-label="Mail category"><option value="">All categories</option></select></div><div id="mail-list"></div>';document.getElementById('workspace-content').append(panel);$('mail-cat').innerHTML='<option value="">All categories</option>'+opts(MAIN_CATS,'');$('mail-search').oninput=renderMail;$('mail-cat').onchange=renderMail;$('mail-refresh').onclick=refreshMail;
  const localToday=()=>localISO(localDate());
  const terminal=p=>['Rejected','Closed','Withdrawn','Not pursuing','Offer'].includes(p.status);
  const due=p=>!terminal(p)&&!!p.follow_up&&p.follow_up<=localToday();
  const applied=p=>['Submitted','Followed up','Clarification pending','Interview','Rejected','Offer'].includes(p.status);
  const keyFor=r=>String(r.record_id||'');
  const mailFor=id=>mailRows.find(r=>keyFor(r)===String(id));

  const canConfirm=x=>!!x&&!['Rejected','Closed','Not pursuing','Dismissed','Interview','Offer'].includes(x.status)&&!x.applicationConfirmation?.confirmedOn;
  const recordForMail=r=>data.find(x=>String(x.id)===String(r.record_id||'')||x.mailApplicationKey===r.application_key);
  function effectiveMail(r,x){
    if(!x?.applicationConfirmation?.confirmedOn||!submitted(x))return x?{...r,record_id:x.id}:r;
    const c=x.applicationConfirmation,p=r.payload||{};
    if(terminal(p)||['Interview','Offer','Followed up'].includes(p.status)||String(r.last_activity||'')>c.confirmedOn.slice(0,10))return {...r,record_id:x.id};
    const next=new Date(c.confirmedOn);next.setDate(next.getDate()+14);
    return {...r,record_id:x.id,payload:{...p,status:'Submitted',applied:x.submitted||'',follow_up:localISO(next),next_step:'Submission confirmed by you. Await a response; review after 14 days unless the employer specifies otherwise.',user_confirmed:true,confirmed_on:c.confirmedOn}};
  }
  function syncConfirmedMail(){mailRows=rawMailRows.map(r=>applyFollowup(effectiveMail(r,recordForMail(r))));for(const x of data){if(!submitted(x)||mailRows.some(r=>keyFor(r)===String(x.id)))continue;let c=x.applicationConfirmation?.confirmedOn||x.submitted;if(!c&&!deskExtras.followups['record:'+x.id])continue;let next=c?new Date(c):null;if(next)next.setDate(next.getDate()+14);mailRows.push(applyFollowup({application_key:'record:'+x.id,record_id:x.id,last_activity:c?c.slice(0,10):'',manual:true,payload:{org:x.org,title:x.title,cat:x.cat,status:x.status,applied:x.submitted||'',follow_up:next&&x.status==='Submitted'?localISO(next):'',next_step:'Manual application record. Review after submission; no Gmail acknowledgement recorded.'}}));}if(mailLoaded)nav.textContent='Mail & follow-ups · '+mailRows.filter(x=>due(x.payload)).length+' due';}

  function applyFollowup(r){let o=deskExtras.followups[r.application_key],p=r.payload;if(!o||terminal(p)||String(r.last_activity||'')>o.activityDate)return r;return {...r,payload:{...p,follow_up:o.date||'',followup_override:o.action,next_step:o.action==='No further action'?'Follow-up disabled by you; new correspondence can reopen it.':o.action==='Followed up'?'You marked follow-up sent. Review again on '+o.date:'Snoozed until '+o.date}};}
  function followupTools(r){
    const box=E('div','followup-tools'),p=r.payload;if(terminal(p))return box;
    function change(action){if(!ready||conflict){toast('Connect to cloud first.');return;}let date='';if(action==='Followed up'){if(!confirm('Have you already sent the follow-up? No email will be sent by Safekeeping.'))return;let d=localDate();d.setDate(d.getDate()+14);date=localISO(d);}else if(action==='Snooze'){let d=localDate();d.setDate(d.getDate()+7);date=prompt('Review on (YYYY-MM-DD)',localISO(d));if(date===null)return;if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<localToday()||isNaN(Date.parse(date))){toast('Enter a valid future review date.');return;}}else if(action==='No further action'&&!confirm('Stop follow-up reminders for this application? This does not reject or withdraw it.'))return;
      deskAction('Follow-up: '+action,()=>{if(action==='Reset')delete deskExtras.followups[r.application_key];else deskExtras.followups[r.application_key]={action,date,activityDate:r.last_activity||'',changedAt:stamp()};scheduleSave();renderMail();renderDesk();render();});}
    box.append(B('Followed up',()=>change('Followed up')),B('Snooze',()=>change('Snooze')),B('No further action',()=>change('No further action')));if(p.followup_override)box.append(B('Reset reminder',()=>change('Reset')));return box;
  }

  async function confirmApplication(x,mail=null){
    if(!ready||!owner||conflict){toast('Sign in and resolve any sync conflict first.');return false;}
    if(!x&&mail)x=recordForMail(mail);
    if(x&&!canConfirm(x))return false;
    if(!x&&(!mail||terminal(mail.payload)||['Interview','Offer'].includes(mail.payload.status)))return false;
    const org=x?.org||mail.payload.org,title=x?.title||mail.payload.title;
    if(!confirm('Are you sure you have completed and submitted the full application for '+org+' — '+title+'? Include any required online form, not just an enquiry or CV email. This will move it to Submitted.')){render();return false;}
    const undoBefore=typeof deskCapture==='function'?deskCapture():null;
    if(!x){const p=mail.payload;x={id:uid(),org:p.org,title:p.title,country:'',cat:normalizeCat(p.cat,p.title,p.org),geoOverride:'Auto',date:'',kind:'Unknown',status:'Submitted',priority:'Medium',listing:safeUrl(p.action_url),apply:'',note:'Application confirmed by user from personal Gmail tracker.',check:[],verification:'Submission self-confirmed; employer acknowledgement separate',source:'Personal Gmail · user confirmation',submitted:p.status==='Submitted'&&p.applied?p.applied:'',manualRank:null,mailApplicationKey:mail.application_key};data.push(x);}
    x.status='Submitted';x.applicationConfirmation={confirmedOn:new Date().toISOString(),method:'User confirmation'};
    if(mail?.application_key)x.mailApplicationKey=mail.application_key;
    // Do not invent a historical submission date or mark every checklist item complete.
    if(undoBefore)deskRecord('Confirm application submitted',undoBefore);scheduleSave();syncConfirmedMail();closeDrawer();showPage('pipeline');clearFilters();setMode('Submitted');renderMail();renderDesk();await flush();
    toast(!dirty&&!saving&&!conflict?'Application confirmed and saved in Submitted.':'Application updated in this session; cloud sync not yet confirmed.');
    return true;
  }
  function confirmationButton(x,mail=null){return B("I've applied",()=>confirmApplication(x,mail),'application-done');}

  function renderMail(){
    syncConfirmedMail();
    if(!panel||!$('mail-list'))return;
    let rows=mailRows.filter(r=>r.payload&&r.payload.org),cat=$('mail-cat').value,q=$('mail-search').value.toLowerCase();
    let counts=[['All',rows.length],['Follow-up due',rows.filter(r=>due(r.payload)).length],['Applied',rows.filter(r=>applied(r.payload)&&!terminal(r.payload)).length],['Closed / rejected',rows.filter(r=>terminal(r.payload)).length]];
    $('mail-counters').replaceChildren(...counts.map(([k,n])=>B(k+' · '+n,()=>{mailFilter=k;renderMail()},mailFilter===k?'active':'')));
    let list=rows.filter(r=>{let p=r.payload;return (!cat||p.cat===cat)&&(!q||[p.org,p.title,p.status,p.next_step].join(' ').toLowerCase().includes(q))&&(mailFilter==='All'||mailFilter==='Follow-up due'&&due(p)||mailFilter==='Applied'&&applied(p)&&!terminal(p)||mailFilter==='Closed / rejected'&&terminal(p))});
    list.sort((a,b)=>Number(due(b.payload))-Number(due(a.payload))||String(b.last_activity).localeCompare(String(a.last_activity)));
    const root=$('mail-list');root.replaceChildren();
    if(!list.length){root.append(E('div','empty',mailError||(!mailLoaded?'Loading mail summaries…':'No matching mail applications.')));return;}
    for(const r of list){let p=r.payload,row=E('article','mail-row'),left=E('div'),mid=E('div'),right=E('div');
      left.append(E('h3','',p.org),E('p','position',p.title),E('p','meta',p.cat||'Other'));
      mid.append(E('span','pill '+(terminal(p)?'closed':due(p)?'urgent':applied(p)?'submitted':'verify'),p.status||'Needs review'),E('p','meta','Applied: '+(p.status==='Action required'||p.status==='Enquiry answered'?'Full submission not confirmed':p.applied||'Date unknown')),E('p','meta','Last activity: '+r.last_activity));
      if(p.follow_up&&!terminal(p))mid.append(E('p',due(p)?'red':'meta',(due(p)?'Review due: ':'Review on: ')+p.follow_up));
      right.append(E('p','',p.next_step||'Review email evidence.'));
      let actions=E('div','mail-actions');add(actions,A(p.mail_url,'Open Gmail'));add(actions,A(p.action_url,'Open form / listing'));if(r.record_id&&data.some(x=>String(x.id)===keyFor(r)))actions.append(B('View dashboard record',()=>{showPage('pipeline');openDrawer(keyFor(r));}));let rec=recordForMail(r);if(!terminal(p)&&!['Interview','Offer'].includes(p.status)&&(!rec||canConfirm(rec))){let confirmBox=E('div','buttons');confirmBox.append(confirmationButton(rec,r));right.append(confirmBox);}if(p.user_confirmed)mid.append(E('p','confirmed-label','Confirmed by you · '+p.confirmed_on.slice(0,10)));right.append(actions,followupTools(r));if(r.manual)left.append(E('p','meta','Manual record · not Gmail evidence'));row.append(left,mid,right);root.append(row);
    }
  }
  async function refreshMail(){if(!ready||!owner||mailBusy)return;mailBusy=true;try{let r=await sk.from('sk_mail_applications').select('application_key,record_id,payload,last_activity,synced_at').eq('owner',owner).order('last_activity',{ascending:false}).limit(1000);if(r.error)throw r.error;rawMailRows=r.data||[];mailLoaded=true;mailError='';syncConfirmedMail();let last=mailRows.map(x=>x.synced_at).sort().pop();$('mail-sync').textContent='Personal Gmail · '+rawMailRows.length+' Gmail summaries · '+mailRows.filter(r=>r.manual).length+' manual records · '+(last?'Last stored update '+new Date(last).toLocaleString():'No mail sync yet');nav.textContent='Mail & follow-ups · '+mailRows.filter(x=>due(x.payload)).length+' due';renderMail();renderDesk();if(!currentId&&!intakeSelected)render();}catch(e){mailError=e.message||String(e);$('mail-sync').textContent='Mail summaries unavailable: '+mailError;renderMail();renderDesk()}finally{mailBusy=false}}
  const originalPage=showPage;showPage=function(p){if(p==='mail'){originalPage('pipeline');$('pipeline-page').hidden=true;$('intake-page').hidden=true;$('nav-pipeline').classList.remove('active');$('nav-intake').classList.remove('active');nav.classList.add('active');panel.hidden=false;renderMail();refreshMail();}else{panel.hidden=true;nav.classList.remove('active');originalPage(p);}};
  const oldRender=render;
  render=function(){syncConfirmedMail();oldRender();let header=document.querySelector('.tbl thead tr');if(header&&header.cells.length===5)header.deleteCell(4);
    for(const tr of $('rows').rows){if(tr.cells.length!==5)continue;let select=tr.querySelector('.status'),match=select?.getAttribute('onchange')?.match(/setStatus\('([^']+)'/),x=match&&data.find(o=>String(o.id)===match[1]);let actions=tr.cells[4].querySelector('.links');if(!actions)continue;
      actions.replaceChildren();if(x){add(actions,A(x.listing,'Position'));if(!x.listing)actions.append(E('span','missing-link','Position link missing'));add(actions,A(x.apply,'Apply'));if(!x.apply)actions.append(E('span','missing-link','Apply link unverified'));actions.append(B('Read more',()=>openDrawer(x.id)));if(canConfirm(x))actions.append(confirmationButton(x,mailFor(x.id)));else if(x.applicationConfirmation?.confirmedOn)actions.append(E('span','confirmed-label','Applied · confirmed '+x.applicationConfirmation.confirmedOn.slice(0,10)));
        if(x.status==='Dismissed')actions.append(B('Restore',()=>restoreLink(x.id)));else if(!closed(x)&&!submitted(x)){if(['Verify listing','Check eligibility'].includes(x.status))actions.append(B('Accept',()=>{if(confirm('Add this to your application plan? Check eligibility and requirements before submission.'))setStatus(x.id,'To apply')},'action-accept'));else if(x.status==='To apply')actions.append(E('span','pill open','Accepted'));actions.append(B('Reject',()=>dismissLink(x.id),'action-reject'));}else if(x.status!=='Rejected'&&x.status!=='Not pursuing')actions.append(B('Reject link',()=>dismissLink(x.id),'action-reject'));
        let m=mailFor(x.id);if(m){let p=m.payload,mb=E('div','mail-badge','Gmail: '+p.status+(due(p)?' · follow-up due':''));add(mb,A(p.mail_url,'Mail'));tr.cells[0].append(mb);}
      }
      tr.cells[0].append(actions);tr.deleteCell(4);
    }};
  const oldIntake=renderIntake;
  renderIntake=function(){oldIntake();for(const c of document.querySelectorAll('.queue-card')){let actions=c.querySelector('.queue-actions');if(!actions)continue;let review=actions.querySelector('button[onclick^="reviewCandidate"]'),dismiss=actions.querySelector('button[onclick^="dismissCandidate"]');if(review){let id=review.getAttribute('onclick').match(/reviewCandidate\('([^']+)'/);let rec=id&&intake.items.find(i=>i.id===id[1]);review.textContent=awaitingAssessment(rec)?'Verification status':'Read more';review.className='';if(rec&&!awaitingAssessment(rec)){let accept=B('Accept',()=>reviewCandidate(rec.id),'action-accept');actions.prepend(accept);add(actions,A(rec.draft?.listing||rec.url,'Position'));add(actions,A(rec.draft?.apply,'Apply'));}}if(dismiss){dismiss.textContent='Reject';dismiss.className='action-reject';}}};
  const oldReview=reviewCandidate;reviewCandidate=function(id){let c=intake.items.find(x=>x.id===id);if(awaitingAssessment(c)){intakeSelected=id;let root=$('review-dialog');root.replaceChildren();let head=E('div','drawerhead');head.append(E('h2','','URL verification'),B('Close',closeReview));root.append(head,E('p','warning',c.assessmentStatus==='Inaccessible'?'The public vacancy could not be verified. Provide an official listing instead.':'This URL is quarantined pending content, legitimacy and relevance checks. It cannot be accepted yet.'),E('p','meta','No unverified link is opened or previewed.'),B('Check public source now',async()=>{closeReview();try{const r=await assessQueuedLink(id);toast(r.message);}catch{toast('Live check unavailable; still quarantined.');}}),B('Reject this URL',()=>{dismissCandidate(id);closeReview();},'action-reject'));$('review-overlay').classList.add('show');return;}oldReview(id);if(c?.assessmentStatus==='Preliminary')$('review-dialog').prepend(E('p','warning','Preliminary page scan only. Confirm full vacancy requirements and relevance before accepting.'));let f=$('review-dialog').querySelector('button[type="submit"]');if(f)f.textContent='Accept & add to dashboard';};
  const oldDrawer=openDrawer;openDrawer=function(id){oldDrawer(id);let x=data.find(z=>z.id===id);if(x){let mark=$('drawer').querySelector('button[onclick*="\'Submitted\'"]');if(mark){if(canConfirm(x)){mark.textContent="I've applied";mark.className='application-done';mark.onclick=()=>confirmApplication(x,mailFor(id));}else{mark.disabled=true;mark.textContent=x.applicationConfirmation?.confirmedOn?'Submission confirmed':'Submission status recorded';}}let sec=E('section','app-confirm-section');sec.append(E('h3','','Application confirmation'));if(x.applicationConfirmation?.confirmedOn)sec.append(E('p','confirmed-label','Confirmed by you on '+x.applicationConfirmation.confirmedOn.slice(0,10)+'. Employer acknowledgement is separate.'));else if(canConfirm(x))sec.append(E('p','meta','Confirm only after submitting all required forms and materials.'),confirmationButton(x,mailFor(id)));if(sec.children.length>1)$('drawer').append(sec);}let r=mailFor(id);if(r){let p=r.payload,sec=E('section');sec.append(E('h3','',r.manual?'Application follow-up':'Personal Gmail evidence'),E('p','',p.status+' · '+r.last_activity),E('p','',p.next_step));add(sec,A(p.mail_url,'Open Gmail'));add(sec,A(p.action_url,'Open form / listing'));sec.append(followupTools(r));$('drawer').append(sec);}};
  const oldRefresh=cloudRefresh;cloudRefresh=async function(){await oldRefresh();await refreshMail();};

  // Today's Desk derives its counts from the same current, private records as the other pages.
  function renderDesk(){
    syncConfirmedMail();const root=$('desk-grid');if(!root)return;
    const today=localISO(localDate()),recent=new Date(localDate());recent.setDate(recent.getDate()-6);
    const since=localISO(recent);
    $('desk-date').textContent=localDate().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
    if(!ready){root.replaceChildren(E('p','meta','Sign in to load your daily action brief.'));return;}
    const openRec=x=>{showPage('pipeline');openDrawer(x.id)};
    const openLead=c=>{showPage('intake');reviewCandidate(c.id)};
    const mailLink=r=>{showPage('mail');mailFilter='All';$('mail-cat').value='';$('mail-search').value=r.payload.org;renderMail();};
    const urgent=data.filter(x=>active(x)&&!outside(x)&&x.kind!=='Opens'&&x.date&&days(x)>=0&&days(x)<=3).sort((a,b)=>days(a)-days(b)||manual(a)-manual(b)||a.org.localeCompare(b.org));
    const follows=mailRows.filter(r=>r.payload&&due(r.payload)).sort((a,b)=>String(a.payload.follow_up).localeCompare(String(b.payload.follow_up))||String(b.last_activity).localeCompare(String(a.last_activity)));
    const leads=intake.items.filter(c=>c.status==='Pending').sort((a,b)=>String(b.received).localeCompare(String(a.received)));
    const mailChanges=mailRows.filter(r=>r.payload&&r.last_activity>=since&&r.last_activity<=today).map(r=>({date:r.last_activity,title:r.payload.org+' — '+r.payload.status,detail:r.payload.next_step||r.payload.title,open:()=>mailLink(r)}));
    const deadlineChanges=leads.filter(c=>c.existingId&&String(c.received||'').slice(0,10)>=since).map(c=>({date:String(c.received).slice(0,10),title:(c.org||'Existing opportunity')+' — possible deadline change',detail:c.draft?.date?'Proposed date: '+c.draft.date:'Check the official notice',open:()=>openLead(c)}));
    const changes=[...mailChanges,...deadlineChanges].sort((a,b)=>b.date.localeCompare(a.date));
    function card(kind,title,description,items,empty,more,go,known=true){
      let el=E('article','desk-card');el.dataset.kind=kind;
      let head=E('div','desk-card-head');head.append(E('h3','',title),E('span','desk-count',known?String(items.length):'—'));el.append(head,E('p','desk-caption',description));
      if(!known)el.append(E('div','desk-empty',mailError?'Mail summaries unavailable; counts not confirmed.':'Loading mail summaries…'));
      else if(!items.length)el.append(E('div','desk-empty',empty));
      else for(const x of items.slice(0,3)){let row=E('div','desk-item');row.append(B(x.title,x.open,'desk-item-title'),E('p','',x.detail));el.append(row);}
      el.append(B(more,go,'desk-more'));return el;
    }
    const urgentItems=urgent.map(x=>({title:x.org+' — '+x.title,detail:(days(x)===0?'Due today':days(x)===1?'Due tomorrow':'Due in '+days(x)+' days')+' · '+dateText(x),open:()=>openRec(x)}));
    const followItems=follows.map(r=>({title:r.payload.org+' — '+r.payload.title,detail:r.payload.next_step||('Review due '+r.payload.follow_up),open:()=>mailLink(r)}));
    const leadItems=leads.map(c=>({title:c.org?c.org+' — '+(c.title||'Opportunity'):(c.url?'Unverified URL — awaiting assessment':'Manual lead'),detail:(c.assessmentStatus==='Preliminary'?'Preliminary scan — full research pending':c.draft?.org?'Assessment available':c.assessmentStatus||'Awaiting assessment')+' · '+(c.category||'Unclassified'),open:()=>openLead(c)}));
    root.replaceChildren(
      card('urgent','Applications due soon','Today through the next 3 days',urgentItems,'No active deadlines in the next 3 days.','View urgent applications',()=>{showPage('pipeline');clearFilters();setMode('Urgent');$('pipeline-title').scrollIntoView({block:'start'});}),
      card('follow','Follow-ups due','Application follow-ups · Gmail and manual records',followItems,'No application follow-ups currently due.','View all follow-ups',()=>{showPage('mail');mailFilter='Follow-up due';$('mail-search').value='';$('mail-cat').value='';renderMail();},mailLoaded&&!mailError),
      card('new','Opportunities to review','Pending discoveries and links you added',leadItems,'No pending opportunities to review.','Open review queue',()=>{showPage('intake');$('intake-status').value='Pending';$('intake-search').value='';$('intake-cat').value='';renderIntake();}),
      card('changes','What has changed?','Latest 7 calendar days · mail and proposed deadline changes',changes.map(x=>({title:x.title,detail:x.date+' · '+x.detail,open:x.open})),'No recent mail activity or deadline-change suggestions.','View recent correspondence',()=>{showPage('mail');mailFilter='All';$('mail-search').value='';$('mail-cat').value='';renderMail();},mailLoaded&&!mailError)
    );
    $('desk-note').textContent='Counts reflect saved dashboard records. Deadlines and suggested follow-ups are separate. '+(mailError?'Mail refresh failed; email counts are unavailable.':'Recent changes use a rolling 7-day window.');
  }
  $('desk-refresh').onclick=async()=>{await cloudRefresh();await refreshMail();renderDesk();};
  const deskRender=render;render=function(){deskRender();renderDesk();};
  const deskIntake=renderIntake;renderIntake=function(){deskIntake();renderDesk();};
  setInterval(renderDesk,60000);

  render();renderIntake();renderMail();if(ready)refreshMail();setInterval(refreshMail,60000);
})();