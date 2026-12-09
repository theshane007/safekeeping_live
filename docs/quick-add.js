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
document.getElementById('quick-add-form').onsubmit=async e=>{
  e.preventDefault();const input=$('quick-url'),out=$('quick-message'),button=$('quick-submit');
  if(!ready||!owner||conflict){out.textContent='Sign in and resolve any sync conflict before adding links.';return;}
  if(saving||refreshing||dirty){out.textContent='Another update is syncing. Try again after it finishes.';return;}
  button.disabled=true;
  try{const result=queueQuickUrl(input.value);if(!result.ok){out.textContent=result.message;return;}
    scheduleSave();renderIntake();renderReminder();await flush();
    input.value='';
    out.textContent=!dirty&&!conflict?'URL quarantined. Content has NOT yet been verified. Check Intake after assessment.':'Link queued in this session; cloud save is not confirmed. Keep this page open or export a backup.';
  }catch(e){out.textContent='Could not confirm save: '+(e.message||String(e));}
  finally{button.disabled=false;}
};