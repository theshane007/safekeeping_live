// Authenticated, allowlisted, bounded public HTML scanner. No AI API, no user secrets.
const SITE={
"www.rsm.nl":["Rotterdam School of Management","Netherlands"],"rsm.nl":["Rotterdam School of Management","Netherlands"],
"www.eur.nl":["Erasmus University Rotterdam","Netherlands"],"eur.nl":["Erasmus University Rotterdam","Netherlands"],
"www.uu.nl":["Utrecht University","Netherlands"],"uu.nl":["Utrecht University","Netherlands"],
"www.reading.ac.uk":["University of Reading","United Kingdom"],"jobs.reading.ac.uk":["University of Reading","United Kingdom"],
"www.henley.ac.uk":["Henley Business School","United Kingdom"],"www.jobs.ac.uk":["","United Kingdom"],
"www.teluq.ca":["Université TÉLUQ","Canada"],"www.utu.fi":["University of Turku","Finland"],
"www.humboldt-foundation.de":["Alexander von Humboldt Foundation","Germany"],
"www.icssr.org":["ICSSR","India"],"icssr.org":["ICSSR","India"],"www.anrfonline.in":["ANRF","India"],
"www.bennett.edu.in":["Bennett University","India"],"jgu.edu.in":["O.P. Jindal Global University","India"],
"www.imt.edu":["IMT Ghaziabad","India"],"www.iimb.ac.in":["IIM Bangalore","India"],
"www.iimcal.ac.in":["IIM Calcutta","India"],"www.iiml.ac.in":["IIM Lucknow","India"],
"www.iitd.ac.in":["IIT Delhi","India"],"www.iitb.ac.in":["IIT Bombay","India"],
"www.kaust.edu.sa":["KAUST","Saudi Arabia"],"apply.ku.edu.tr":["Koç University","Türkiye"],
"casbs.stanford.edu":["Stanford CASBS","United States"],"hai.stanford.edu":["Stanford University","United States"],
"digitaleconomy.stanford.edu":["Stanford University","United States"],"aparc.fsi.stanford.edu":["Stanford University","United States"],
"www.hbs.edu":["Harvard Business School","United States"],"www.hks.harvard.edu":["Harvard Kennedy School","United States"],
"www.smu.edu.sg":["Singapore Management University","Singapore"],"www.nus.edu.sg":["National University of Singapore","Singapore"],
"www.vu.nl":["Vrije Universiteit Amsterdam","Netherlands"],"vu.nl":["Vrije Universiteit Amsterdam","Netherlands"],
"www.leeds.ac.uk":["University of Leeds","United Kingdom"],"jobs.leeds.ac.uk":["University of Leeds","United Kingdom"],
"www.edhec.edu":["EDHEC Business School","France"],"www.hec.edu":["HEC Paris","France"],
"www.cam.ac.uk":["University of Cambridge","United Kingdom"],"www.jobs.cam.ac.uk":["University of Cambridge","United Kingdom"],
"www.ox.ac.uk":["University of Oxford","United Kingdom"],"www.jobs.ox.ac.uk":["University of Oxford","United Kingdom"],
"www.ucalgary.ca":["University of Calgary","Canada"],"uwaterloo.ca":["University of Waterloo","Canada"],
"www.mq.edu.au":["Macquarie University","Australia"],"www.aus.edu":["American University of Sharjah","United Arab Emirates"],
"www.uaeu.ac.ae":["United Arab Emirates University","United Arab Emirates"],"www.hbku.edu.qa":["Hamad Bin Khalifa University","Qatar"]
};
const origin="https://theshane007.github.io";
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin"};
const out=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers});
const hold=(message)=>({status:"Unverified",message});
function allowed(raw){
  try{const u=new URL(raw);if(u.protocol!=="https:"||u.port||u.username||u.password||!Object.hasOwn(SITE,u.hostname)||u.pathname==="/"||u.pathname.length>900||/%(?:2f|5c|00)/i.test(u.pathname))return null;
    if(!/career|vacanc|jobs?|work-with-us|working-at|faculty|fellow|postdoc|doctoral|funding|grant|research|recruit|hiring|opportunit|call-for|\/node\/\d+|\/courses\/course\//i.test(u.pathname))return null;
    if(/login|logout|redirect|password|oauth|account|download|upload|admin|proxy/i.test(u.pathname))return null;
    for(const k of [...u.searchParams.keys()]){if(/^utm_|^(fbclid|gclid|trk)$/i.test(k))u.searchParams.delete(k);else if(!/^(id|jobid|job_id|vacancyid|vacancy_id|lang|language|ref|page)$/i.test(k)||!/^[\w.-]{1,100}$/.test(u.searchParams.get(k)||""))return null;}
    u.hash="";return u;
  }catch{return null}
}
const clean=s=>String(s??"").replace(/<[^>]*>/g," ").replace(/&(?:amp|nbsp|quot|#39|lt|gt);/gi,m=>({"&amp;":"&","&nbsp;":" ","&quot;":'"',"&#39;":"'","&lt;":"<","&gt;":">"}[m.toLowerCase()]||" ")).replace(/\s+/g," ").trim();
function posting(html){
  let found=null;for(const m of html.matchAll(/<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)){
    try{const scan=(o,depth=0)=>{if(!o||typeof o!=="object"||depth>7||found)return;if((Array.isArray(o["@type"])?o["@type"]:[o["@type"]]).includes("JobPosting")){found=o;return;}for(const v of Object.values(o))scan(v,depth+1)};scan(JSON.parse(m[1]));}catch{}
  }return found;
}
function assess(html,u,today){
  const p=posting(html);let title=clean(p?.title||html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]||html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]||"").slice(0,240);
  const body=clean(html.replace(/<script\b[\s\S]*?<\/script>/gi," ").replace(/<style\b[\s\S]*?<\/style>/gi," ")).slice(0,100000);
  if(/pornography|adult video|escort service|explicit sex video|casino bonus/i.test(title))return {status:"Rejected",message:"Page title is unrelated or unsafe."};
  if(/applications? (?:are |is )?(?:now )?closed|this (?:job|vacancy|position) (?:has expired|is no longer available|has been filled)|no longer accepting applications/i.test(body))return hold("The page contains closure wording; verify whether it applies to this specific vacancy.");
  if(!title||!/(assistant professor|associate professor|professor|lecturer|postdoc|post-doctor|doctoral|phd|research fellow|researcher|research associate|research assistant|fellowship|research grant|funding call|call for proposals|consultant|consulting)/i.test(title)||(!p&&!/apply|application|deadline|closing date|eligibility/i.test(body)))return hold("No specific current opportunity could be established from the page.");
  let date=typeof p?.validThrough==="string"&&/^\d{4}-\d{2}-\d{2}/.test(p.validThrough)?p.validThrough.slice(0,10):"";
  if(date&&date<today)return {status:"Rejected",message:"Structured vacancy deadline has passed."};
  let cat=/postdoc|post-doctor|research fellow|fellowship/i.test(title)?"Postdocs":/\bphd\b|doctoral/i.test(title)?"PhD":/grant|funding|call for proposals/i.test(title)?"Grants":/consultant|consulting/i.test(title)?"Industry consulting":"Jobs";
  let org=SITE[u.hostname][0]||clean(p?.hiringOrganization?.name||"").slice(0,160);
  if(!org)return hold("Institution could not be identified from the page.");
  return {status:"Preliminary",message:"Official-source page read. Full eligibility, deadline and application requirements still need review.",draft:{org,title,country:SITE[u.hostname][1],cat,geoOverride:"Auto",date,kind:date?"Deadline":"Unknown",status:"Verify listing",priority:"Medium",listing:u.href,apply:"",note:"Preliminary automated official-page scan (not AI research). Confirm the vacancy is current, eligibility, fit, deadline and application process. "+(date?"Structured deadline found in page metadata.":"No reliable structured deadline extracted."),check:"Verify official eligibility and deadline\nConfirm required application documents\nLocate official submission form",verified:false}};
}
async function limitedHtml(u){
  let response=await fetch(u.href,{redirect:"manual",headers:{Accept:"text/html,application/xhtml+xml"},signal:AbortSignal.timeout(9000)});
  for(let i=0;i<2&&[301,302,303,307,308].includes(response.status);i++){const loc=response.headers.get("location");if(!loc)return null;const next=allowed(new URL(loc,u).href);await response.body?.cancel();if(!next)return null;u=next;response=await fetch(u.href,{redirect:"manual",headers:{Accept:"text/html,application/xhtml+xml"},signal:AbortSignal.timeout(9000)});}
  if(!response.ok||!/^text\/html|^application\/xhtml\+xml/i.test(response.headers.get("content-type")||"")||!response.body){await response.body?.cancel();return null;}
  const reader=response.body.getReader(),decoder=new TextDecoder();let total=0,html="";
  try{while(true){const r=await reader.read();if(r.done)break;total+=r.value.byteLength;if(total>900000){await reader.cancel();return null;}html+=decoder.decode(r.value,{stream:true});}html+=decoder.decode();}finally{reader.releaseLock()}
  return {html,u};
}
Deno.serve(async(req)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST")return out({error:"Method not allowed"},405);
  try{
    const auth=req.headers.get("authorization")||"";if(!/^Bearer [\w.-]+$/.test(auth))return out({error:"Authentication required"},401);
    const base=Deno.env.get("SUPABASE_URL"),key=Deno.env.get("SUPABASE_ANON_KEY");if(!base||!key)return out({error:"Server auth unavailable"},503);
    const user=await fetch(base+"/auth/v1/user",{headers:{Authorization:auth,apikey:key},signal:AbortSignal.timeout(5000)});if(!user.ok)return out({error:"Authentication required"},401);
    const session=await user.json();if(!session.id)return out({error:"Authentication required"},401);
    const owner=await fetch(base+"/rest/v1/sk_assessment_access?select=owner&owner=eq."+encodeURIComponent(session.id)+"&limit=1",{headers:{Authorization:auth,apikey:key},signal:AbortSignal.timeout(5000)});
    if(!owner.ok||!(await owner.json()).length)return out({error:"Workspace access required"},403);
    const raw=await req.text();if(raw.length>5000)return out({error:"Request too large"},413);
    const body=JSON.parse(raw);const u=allowed(String(body.url||""));
    if(!u)return out(hold("Not a supported public institutional vacancy URL. Held for safe daily research; no page opened."));
    const page=await limitedHtml(u);if(!page)return out(hold("Public page could not be safely read. Held for daily research."));
    return out(assess(page.html,page.u,new Date().toISOString().slice(0,10)));
  }catch{return out(hold("Live source check unavailable. Held for daily research."))}
});