/* Quick capture: uses the existing private, version-checked Intake workspace. */
function normalizeQuickUrl(raw){
  try{let u=new URL(raw.trim());if(!['http:','https:'].includes(u.protocol)||u.username||u.password||!u.hostname.includes('.')||u.hostname==='localhost'||/^\d+(?:\.\d+){3}$/.test(u.hostname)||u.hostname.includes(':')||/\.(local|internal|localhost|test|invalid)$/i.test(u.hostname))return '';for(let k of [...u.searchParams.keys()]){if(/token|password|secret|signature|session|auth|api.?key|email/i.test(k))return '';if(/^utm_|^(fbclid|gclid|trk|trackingId)$/i.test(k))u.searchParams.delete(k)}return u.href;}catch{return ''}
}
function queueQuickUrl(raw){
  const url=normalizeQuickUrl(raw);
  if(!url)return {ok:false,message:'Enter a public HTTP(S) opportunity URL without private access tokens.'};
  const ex=existingLink(url),du=duplicateItem(url)||intake.items.find(c=>canonical(c.draft?.listing)===canonical(url)||canonical(c.draft?.apply)===canonical(url));
  if(ex)return {ok:false,message:'Already tracked: '+ex.org+' ('+ex.status+').'};
  if(du)return {ok:false,message:'Already in Intake ('+du.status+'). Restore it there if previously rejected.'};
  const s=newSource('Quick link · '+new URL(url).hostname,'Quick URL','Submitted from the opportunity dashboard for daily assessment.');
  const c=addCandidate(s,url,'Manually shared URL — awaiting assessment in daily discovery.');
  if(!c)return {ok:false,message:'Already tracked.'};
  s.status='Scanned';c.quickCapture=true;c.assessmentStatus='Unverified';return {ok:true,c};
}
async function assessQueuedLink(id){
  const original=intake.items.find(c=>c.id===id);
  if(!original||original.status!=='Pending'||original.manualEdited||original.draft?.org||!original.url)return {message:'Already assessed or no longer pending.'};
  const {data:r,error}=await sk.functions.invoke('sk-assess-url',{body:{url:original.url}});
  if(error)throw error;
  const c=intake.items.find(x=>x.id===id);
  if(!c||c.status!=='Pending'||c.manualEdited||c.draft?.org||conflict)return {message:'Record changed; existing assessment preserved.'};
  if(r?.status==='Preliminary'&&r.draft?.org&&r.draft?.title&&CATS.includes(r.draft.cat)&&safeUrl(r.draft.listing)){
    c.draft={...r.draft,verified:false};c.org=r.draft.org;c.title=r.draft.title;c.category=r.draft.cat;c.assessmentStatus='Preliminary';c.context='Preliminary official-page scan. Full eligibility, fit, deadline and application requirements need review.';c.assessmentCheckedAt=stamp();
  }else if(r?.status==='Rejected'){c.status='Dismissed';c.assessmentStatus='Rejected';c.context=String(r.message||'Rejected by initial source check.');c.assessmentCheckedAt=stamp();}
  else{c.assessmentStatus='Unverified';c.context='Initial check: '+String(r?.message||'Daily research required.');c.assessmentCheckedAt=stamp();}
  scheduleSave();renderIntake();renderReminder();await flush();
  return {message:dirty||saving||conflict?'Check completed; cloud save not confirmed.':r?.status==='Preliminary'?'Official page read. Preliminary opportunity is ready in Intake; full research pending.':r?.status==='Rejected'?'Rejected by initial source check.':'Not verified. Quarantined for daily research.'};
}
document.getElementById('quick-add-form').onsubmit=async e=>{
  e.preventDefault();const input=$('quick-url'),out=$('quick-message'),button=$('quick-submit');
  if(!ready||!owner||conflict){out.textContent='Sign in and resolve any sync conflict before adding links.';return;}
  if(saving||refreshing||dirty){out.textContent='Another update is syncing. Try again after it finishes.';return;}
  button.disabled=true;
  try{
    const result=queueQuickUrl(input.value);if(!result.ok){out.textContent=result.message;return;}
    scheduleSave();renderIntake();renderReminder();await flush();input.value='';
    if(dirty||saving||conflict){out.textContent='URL queued locally; cloud save not confirmed.';return;}
    window.rememberResearchItem?.(result.c.id);out.textContent='Checking public source…';
    const assessment=await assessQueuedLink(result.c.id);out.textContent=assessment.message;
  }catch(e){out.textContent='Live check unavailable. URL remains quarantined for daily research.';}
  finally{button.disabled=false;}
};