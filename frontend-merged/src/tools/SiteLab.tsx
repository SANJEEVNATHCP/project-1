import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { api, post } from '../api';
import './sitelab.css';
/* SiteLab M2 — actual website builder workflow: pages, landing, CTA,
   lead form, mobile preview, speed test, publish simulated. Own branding. */
type Page={id:string;title:string;slug:string;type:string;headline:string;sub:string;cta_text:string;cta_link:string;sections:string[];published:boolean};
type WS={mode:string;site_name:string;domain:string;template:string;brand_color:string;pages:Page[];
 lead_form:{enabled:boolean;fields:string[];destination:string;consent_checkbox:boolean;thank_you:string};
 mobile:{responsive:boolean;tap_targets:boolean;font_size:number};
 speed:{hero_image_kb:number;scripts:number;image_compression:boolean;lazy_load:boolean;minify:boolean;caching:boolean;cdn:boolean};
 seo:{title:string;description:string};published:boolean;ssl:boolean};
type Task={id:number;title:string;xp:number;brief:string;criteria:string[];status?:string};
// Guided starts empty like actual: site name/domain from the brief only.
// Template, headline, CTA, sections and form are the student's work.
const STARTER:WS={mode:'guided',site_name:'Kavya Clothing',domain:'kavya-clothing',template:'',brand_color:'#64748b',
 pages:[{id:'home',title:'Home',slug:'/',type:'home',headline:'',sub:'',cta_text:'',cta_link:'',sections:['hero'],published:false},
 {id:'landing',title:'Festive Offer Landing',slug:'/festive-offer',type:'landing',headline:'',sub:'',cta_text:'',cta_link:'',sections:['hero'],published:false}],
 lead_form:{enabled:false,fields:[],destination:'',consent_checkbox:false,thank_you:''},
 mobile:{responsive:false,tap_targets:false,font_size:13},
 speed:{hero_image_kb:2400,scripts:10,image_compression:false,lazy_load:false,minify:false,caching:false,cdn:false},
 seo:{title:'',description:''},published:false,ssl:false};
const SECTIONS=['hero','features','products','testimonials','pricing','faq','gallery','contact'];
const FIELDS=['name','phone','email','city','course','message'];
const slugify=(v:string)=>v.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'my-site';
const actualStarter=(b:ScenarioContext['business']):WS=>({mode:'independent',site_name:b.name,domain:slugify(b.name),template:'Portfolio',brand_color:'#64748b',
 pages:[{id:'home',title:'Home',slug:'/',type:'home',headline:'',sub:'',cta_text:'',cta_link:'',sections:['hero'],published:false}],
 lead_form:{enabled:false,fields:[],destination:'',consent_checkbox:false,thank_you:''},
 mobile:{responsive:false,tap_targets:false,font_size:13},
 speed:{hero_image_kb:2400,scripts:10,image_compression:false,lazy_load:false,minify:false,caching:false,cdn:false},
 seo:{title:'',description:''},published:false,ssl:false});
const MENU=[['builder','🏠 Website Builder'],['pages','📄 Pages'],['landing','🎯 Landing Page & CTA'],['form','📝 Lead Form'],['mobile','📱 Mobile Preview'],['speed','⚡ Speed Test'],['publish','🚀 Publish'],['tasks','🎓 Student Tasks']];
const TASKS:Task[]=[
 {id:1,xp:50,title:'Create the website',brief:'Home + 3 more pages, 6+ sections.',criteria:['4+ pages','Home','6+ sections']},
 {id:2,xp:60,title:'Landing page that converts',brief:'Benefit headline + one CTA.',criteria:['Landing','Headline','CTA']},
 {id:3,xp:70,title:'Lead form integration',brief:'Name+phone, consent, CRM, thank-you.',criteria:['Form','Fields','Consent+CRM']},
 {id:4,xp:80,title:'Mobile + speed fix',brief:'Responsive, 16px, speed 85+.',criteria:['Mobile','Font','Speed 85+']},
 {id:5,xp:120,title:'Publish capstone',brief:'Publish 85+, SSL, SEO, zero criticals.',criteria:['Publish+SSL','SEO','85+']}];
function speedCalc(ws:WS){const s=ws.speed;let kb=s.hero_image_kb+ws.pages.length*180+s.scripts*90;
 if(s.image_compression)kb*=.45; if(s.lazy_load)kb*=.8; if(s.minify)kb*=.85;
 const load=Math.max(.6,kb/900*(s.caching?.55:1)*(s.cdn?.7:1));
 return{kb:Math.round(kb),load:+load.toFixed(2),score:Math.max(5,Math.min(100,Math.round(105-load*22)))};}
function localScore(ws:WS){const land=ws.pages.find(p=>p.type==='landing');const sp=speedCalc(ws);
 let q=Math.min(20,(ws.pages.some(p=>p.type==='home')?6:0)+Math.min(8,ws.pages.length*2)+Math.min(6,ws.pages.reduce((a,p)=>a+p.sections.length,0)));
 q+=(land?7:0)+(land?.headline?6:0)+(land?.cta_text?6:0)+(land?.cta_link?6:0);
 q+=(ws.lead_form.enabled?6:0)+Math.min(6,ws.lead_form.fields.length*2)+(ws.lead_form.destination?4:0)+(ws.lead_form.thank_you?4:0);
 q+=(ws.mobile.responsive?7:0)+(ws.mobile.tap_targets?4:0)+(ws.mobile.font_size>=16?4:0);
 q+=Math.round(12*sp.score/100)+(ws.published?4:0)+(ws.ssl?2:0)+(ws.seo.title&&ws.seo.description?2:0);
 const crit:string[]=[];
 if(ws.published&&!land?.cta_text)crit.push('Published with no CTA');
 if(ws.lead_form.enabled&&!ws.lead_form.consent_checkbox)crit.push('Lead form without consent checkbox (DPDP)');
 if(ws.published&&!ws.mobile.responsive)crit.push('Published not mobile responsive');
 if(ws.published&&sp.score<50)crit.push(`Published slow: ${sp.score}/100`);
 if(ws.lead_form.enabled&&!ws.lead_form.destination)crit.push('Leads have no destination');
 return{quality:Math.min(100,q),crit,sp};}
export default function SiteLab({scenario}:{scenario?:ScenarioContext}={}){
 const actual=scenario?.mode==='actual';
 const[ws,setWs]=useState<WS>(()=>{try{const raw=localStorage.getItem(scenario?scenario.storageKey('draft'):'sitelab-ws');
   if(raw){const d=JSON.parse(raw);if(d?.pages?.length)return scenario?{...d,mode:actual?'independent':'guided'}:d;}}catch{}
   return actual&&scenario?actualStarter(scenario.business):STARTER});
 const[tab,setTab]=useState('builder');const[device,setDevice]=useState<'desktop'|'mobile'>('desktop');
 const[pageId,setPageId]=useState('home');const[tasks,setTasks]=useState<Task[]>(TASKS);
 const[grade,setGrade]=useState<any>(null);const[leads,setLeads]=useState<any[]>([]);const[msg,setMsg]=useState('');
 const page=ws.pages.find(p=>p.id===pageId)||ws.pages[0];
 const sc=useMemo(()=>localScore(ws),[ws]);
 const hasWork=!!ws.template||ws.published||ws.lead_form.enabled
  ||ws.pages.some(pg=>pg.headline.trim()||pg.cta_text.trim()||pg.sections.length>1)
  ||!!ws.seo.title.trim()||ws.mobile.responsive;
 useEffect(()=>{localStorage.setItem(scenario?scenario.storageKey('draft'):'sitelab-ws',JSON.stringify(ws))},[ws]); // eslint-disable-line
 const reportRef=useRef(scenario?.report);reportRef.current=scenario?.report;
 useEffect(()=>{reportRef.current?.({workspace:ws,score:actual||hasWork?sc.quality:null})},[ws]); // eslint-disable-line
 useEffect(()=>{if(!actual)api('/simulators/sitelab/tasks/').then((d:any)=>setTasks(d.tasks)).catch(()=>{})},[]); // eslint-disable-line
 // Auto-detect guide: tick from REAL state + student actually working there.
 const[guideTouched,setGuideTouched]=useState<string[]>([]);
 const[guideVisited,setGuideVisited]=useState<string[]>(['builder']);
 const guideInit=useRef(JSON.stringify(ws));
 useEffect(()=>{setGuideVisited(v=>v.includes(tab)?v:[...v,tab])},[tab]);
 useEffect(()=>{if(device==='mobile')setGuideVisited(v=>v.includes('mobile')?v:[...v,'mobile'])},[device]);
 useEffect(()=>{if(JSON.stringify(ws)!==guideInit.current)
   setGuideTouched(v=>v.includes(tab)?v:[...v,tab])},[ws]); // eslint-disable-line
 useEffect(()=>{if(actual)return;const land=ws.pages.find(p=>p.type==='landing');
  const done=[guideTouched.includes('builder')&&!!ws.template&&!!ws.site_name.trim()&&!!ws.brand_color,
   !!(land?.headline.trim()&&land?.cta_text.trim()&&land?.cta_link.trim()),
   ws.lead_form.enabled&&ws.lead_form.consent_checkbox&&ws.lead_form.fields.length>=2&&!!ws.lead_form.destination,
   guideVisited.includes('mobile')&&guideVisited.includes('speed'),
   !!(ws.seo.title.trim()&&ws.seo.description.trim()&&ws.published)];
  emitScenarioProgress({toolId:'sitelab',stepsDone:done,
   detail:`${done.filter(Boolean).length}/5 done · landing CTA ${land?.cta_text||'not set'} · form ${ws.lead_form.enabled?'on':'off'} · speed ${sc.sp.score}/100 · ${ws.published?'published':'not published'}`});
 },[ws,guideTouched,guideVisited,actual]); // eslint-disable-line
 const set=(fn:(w:WS)=>WS)=>setWs(w=>fn(structuredClone(w)));
 const setPage=(patch:Partial<Page>)=>set(w=>{const p=w.pages.find(x=>x.id===page.id);if(p)Object.assign(p,patch);return w});
 const addPage=(type='page')=>{const id='p'+Date.now();set(w=>{w.pages.push({id,title:type==='landing'?'New Landing Page':'New Page',slug:'/'+id,type,headline:'',sub:'',cta_text:'',cta_link:'',sections:['hero'],published:false});return w});setPageId(id)};
 async function gradeTask(t:Task){try{const r:any=await post('/simulators/sitelab/tasks/grade/',{task_id:t.id,workspace:ws,attempt_id:Date.now()+''});setGrade(r);
   const d:any=await api('/simulators/sitelab/tasks/');setTasks(d.tasks);}catch(e:any){setMsg(e.message||'Backend not reachable — local score shown')}}
 const preview=(p:Page)=>(
  <div className="st-browser" style={{maxWidth:device==='mobile'?390:980}}>
   <div className="st-url">🔒 https://{ws.domain}.sitelab.example{p.slug} <span className="st-chip">{device}</span>{ws.published?<span className="st-chip">PUBLISHED (simulated)</span>:<span className="st-chip">Draft</span>}</div>
   <div className="st-site" style={{fontSize:device==='mobile'?ws.mobile.font_size:16}}>
    <div className="st-nav"><span>{ws.site_name}</span><span>{ws.pages.map(x=>x.title).join('  ·  ')}</span></div>
    <div className="st-hero" style={{background:ws.brand_color}}>
      <h1>{p.headline||(actual?'Headline':'Your headline here — one clear benefit')}</h1><p>{p.sub||(actual?'':'Add a supporting line for your offer')}</p>
      {p.cta_text&&<button className="st-cta" onClick={()=>setMsg(`CTA clicked (simulated): ${p.cta_text} → ${p.cta_link}`)}>{p.cta_text}</button>}
    </div>
    {p.sections.filter(s=>s!=='hero').map(s=><div className="st-sec" key={s}><h3>{s}</h3>
      <p>{actual?(s==='contact'&&scenario?`${scenario.business.city} · ${scenario.business.category}`:ws.site_name):s==='products'?'Festive Kurti ₹1,499 · Saree ₹2,999 · Ethnic Set ₹1,999':s==='testimonials'?'“Best boutique in Coimbatore!” — Priya, Peelamedu':s==='pricing'?'Kurtis from ₹999 · Free delivery above ₹999':s==='faq'?'Delivery 2–3 days · Easy size exchange':s==='contact'?'Peelamedu, Coimbatore · WhatsApp to order':'Why customers choose '+ws.site_name}</p></div>)}
    {ws.lead_form.enabled&&<div className="st-sec"><h3>Get the offer</h3><div className="st-form" id="lead-form">
      {ws.lead_form.fields.map(f=><div key={f}><label>{f}</label><input placeholder={'Enter '+f}/></div>)}
      {ws.lead_form.consent_checkbox&&<label className="st-check"><input type="checkbox"/> I agree to receive offers on WhatsApp/email</label>}
      <button className="st-btn" style={{width:'100%',marginTop:10}} onClick={()=>{setLeads(l=>[...l,{time:new Date().toLocaleTimeString(),page:p.title}]);setMsg(ws.lead_form.thank_you||'Lead captured (simulated)')}}>Submit</button>
    </div></div>}
   </div></div>);
 return <div className="sl">
  <div className="st-top"><b>SiteLab</b><span>Website Builder · M02{scenario?` · ${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}`:''}</span><span className="st-badge">SIMULATED</span>
   <select value={ws.template} onChange={e=>set(w=>({...w,template:e.target.value}))} style={{width:170}}><option value="">Pick template…</option>{['Fashion Store','Restaurant','Coaching Institute','Clinic','Portfolio'].map(t=><option key={t}>{t}</option>)}</select>
   <span className="sp"/><span>{actual||!hasWork?'':<>Quality <b>{sc.quality}/100</b> · </>}{hasWork||actual?<>Speed <b>{sc.sp.score}</b></>:<>Speed <b>—</b></>}</span>
   <button className="st-btn ghost" onClick={()=>setDevice(device==='desktop'?'mobile':'desktop')}>{device==='desktop'?'📱 Mobile view':'🖥 Desktop view'}</button>
   <button className="st-btn" onClick={()=>{set(w=>({...w,published:true,ssl:true}));setTab('publish')}}>Publish</button></div>
  <div className="st-wrap"><main className="st-main">
   {msg&&<div className="st-ok">{msg}</div>}{!actual&&sc.crit.map(c=><div className="st-crit" key={c}>⚠ {c}</div>)}
   {tab==='builder'&&<><div className="st-card"><h2>Build {ws.site_name} like a real website builder</h2>
     <div className="st-grid"><div><label>Site name</label><input value={ws.site_name} onChange={e=>set(w=>({...w,site_name:e.target.value}))}/></div>
     <div><label>Domain (simulated)</label><input value={ws.domain} onChange={e=>set(w=>({...w,domain:e.target.value.replace(/[^a-z0-9-]/gi,'').toLowerCase()}))}/></div>
     <div><label>Brand colour</label><input type="color" value={ws.brand_color} onChange={e=>set(w=>({...w,brand_color:e.target.value}))}/></div>
     <div><label>Editing page</label><select value={page.id} onChange={e=>setPageId(e.target.value)}>{ws.pages.map(p=><option key={p.id} value={p.id}>{p.title} ({p.type})</option>)}</select></div></div>
     <label>Headline</label><input value={page.headline} onChange={e=>setPage({headline:e.target.value})} placeholder={actual?'': 'Flat 30% off festive kurtis — Coimbatore'}/>
     <label>Sub-headline</label><input value={page.sub} onChange={e=>setPage({sub:e.target.value})}/>
     <div className="st-grid"><div><label>CTA button text</label><input value={page.cta_text} onChange={e=>setPage({cta_text:e.target.value})} placeholder={actual?'':'Claim Offer'}/></div>
     <div><label>CTA link</label><input value={page.cta_link} onChange={e=>setPage({cta_link:e.target.value})} placeholder={actual?'':'#lead-form'}/></div></div>
     <label>Add sections (click to toggle)</label><div>{SECTIONS.map(s=><button key={s} className="st-btn ghost" style={{margin:3,opacity:page.sections.includes(s)?1:.45}}
       onClick={()=>setPage({sections:page.sections.includes(s)?page.sections.filter(x=>x!==s):[...page.sections,s]})}>{s}</button>)}</div></div>
     {preview(page)}</>}
   {tab==='pages'&&<div className="st-card"><h2>Pages</h2>{ws.pages.map(p=><div className="st-page-row" key={p.id}>
     <b>{p.title}</b><span className="st-chip">{p.type}</span><span>{p.slug}</span><span>{p.sections.length} sections</span>
     <label className="st-check"><input type="checkbox" checked={p.published} onChange={e=>set(w=>{const x=w.pages.find(y=>y.id===p.id);if(x)x.published=e.target.checked;return w})}/> Published</label>
     <button className="st-btn ghost" onClick={()=>{setPageId(p.id);setTab('builder')}}>Edit</button></div>)}
     <button className="st-btn" onClick={()=>addPage('page')}>+ Add page</button>{' '}
     <button className="st-btn ghost" onClick={()=>addPage('landing')}>+ Add landing page</button></div>}
   {tab==='landing'&&<><div className="st-card"><h2>Landing page & CTA</h2>{!actual&&<p>One page = one offer = one CTA. Ads (M06/M07) will send traffic here.</p>}
     <button className="st-btn ghost" onClick={()=>{const l=ws.pages.find(p=>p.type==='landing');if(l){setPageId(l.id);setTab('builder')}}}>Edit landing page in builder</button>
     <div className="st-kpis" style={{marginTop:12}}><div className="st-kpi"><b>{page.cta_text||'—'}</b>CTA text</div>
     {!actual&&hasWork&&<div className="st-kpi"><b>{sc.quality}</b>Quality /100</div>}<div className="st-kpi"><b>{leads.length}</b>Test leads</div></div></div>{preview(ws.pages.find(p=>p.type==='landing')||page)}</>}
   {tab==='form'&&<div className="st-card"><h2>Lead form integration</h2>
     <label className="st-check"><input type="checkbox" checked={ws.lead_form.enabled} onChange={e=>set(w=>{w.lead_form.enabled=e.target.checked;return w})}/> Enable lead form on site</label>
     <label>Fields{actual?'':' (keep short — name, phone, city converts best)'}</label><div>{FIELDS.map(f=><label className="st-check" key={f} style={{display:'inline-flex',marginRight:14}}>
       <input type="checkbox" checked={ws.lead_form.fields.includes(f)} onChange={e=>set(w=>{w.lead_form.fields=e.target.checked?[...w.lead_form.fields,f]:w.lead_form.fields.filter(x=>x!==f);return w})}/>{f}</label>)}</div>
     <label>Lead destination</label><select value={ws.lead_form.destination} onChange={e=>set(w=>{w.lead_form.destination=e.target.value;return w})}>
       <option value="">{actual?'— none —':'— none (leads lost!) —'}</option>{['CRM (CrmLab)','Google Sheet','Email notification','WhatsApp'].map(d=><option key={d}>{d}</option>)}</select>
     <label className="st-check"><input type="checkbox" checked={ws.lead_form.consent_checkbox} onChange={e=>set(w=>{w.lead_form.consent_checkbox=e.target.checked;return w})}/> Consent checkbox{actual?'':' (DPDP — required)'}</label>
     <label>Thank-you message</label><input value={ws.lead_form.thank_you} onChange={e=>set(w=>{w.lead_form.thank_you=e.target.value;return w})} placeholder={actual?'':'Thanks! We will WhatsApp your offer code.'}/>
     <h3>Test leads captured</h3>{leads.length?leads.map((l,i)=><div key={i}>Lead {i+1} · {l.page} · {l.time} → {ws.lead_form.destination||'nowhere'}</div>):<p>Submit the form in preview to test.</p>}</div>}
   {tab==='mobile'&&<><div className="st-card"><h2>Mobile responsiveness</h2>
     <label className="st-check"><input type="checkbox" checked={ws.mobile.responsive} onChange={e=>set(w=>{w.mobile.responsive=e.target.checked;return w})}/> Responsive layout (stacks on mobile)</label>
     <label className="st-check"><input type="checkbox" checked={ws.mobile.tap_targets} onChange={e=>set(w=>{w.mobile.tap_targets=e.target.checked;return w})}/> Big tap targets (buttons easy to tap)</label>
     <label>Mobile font size: {ws.mobile.font_size}px{actual?'':' (16+ readable)'}</label>
     <input type="range" min={11} max={20} value={ws.mobile.font_size} onChange={e=>set(w=>{w.mobile.font_size=+e.target.value;return w})}/></div>
     {preview(page)}</>}
   {tab==='speed'&&<div className="st-card"><h2>Website speed test (simulated)</h2>
     <div className="st-kpis"><div className="st-kpi"><b>{sc.sp.score}/100</b>Speed score</div>
     <div className="st-kpi"><b>{sc.sp.load}s</b>Load time</div><div className="st-kpi"><b>{sc.sp.kb} KB</b>Page weight</div></div>
     <div className="st-meter" style={{margin:'12px 0'}}><i style={{width:sc.sp.score+'%'}}/></div>
     <label>Hero image size: {ws.speed.hero_image_kb} KB</label>
     <input type="range" min={200} max={3000} step={100} value={ws.speed.hero_image_kb} onChange={e=>set(w=>{w.speed.hero_image_kb=+e.target.value;return w})}/>
     <label>Scripts/plugins: {ws.speed.scripts}</label>
     <input type="range" min={2} max={16} value={ws.speed.scripts} onChange={e=>set(w=>{w.speed.scripts=+e.target.value;return w})}/>
     {([['image_compression','Compress images'],['lazy_load','Lazy-load images below fold'],['minify','Minify CSS/JS'],['caching','Browser caching'],['cdn','CDN delivery']] as const).map(([k,label])=>
       <label className="st-check" key={k}><input type="checkbox" checked={ws.speed[k]} onChange={e=>set(w=>{w.speed[k]=e.target.checked;return w})}/>{label}</label>)}
     {!actual&&<p>Slow site = ad money wasted. Target speed 85+ before running ads.</p>}</div>}
   {tab==='publish'&&<div className="st-card"><h2>Publish (simulated)</h2>
     <label>SEO title</label><input value={ws.seo.title} onChange={e=>set(w=>{w.seo.title=e.target.value;return w})} placeholder={actual?'':'Kavya Clothing Coimbatore | Festive Kurtis'}/>
     <label>SEO description</label><textarea value={ws.seo.description} onChange={e=>set(w=>{w.seo.description=e.target.value;return w})}/>
     <label className="st-check"><input type="checkbox" checked={ws.ssl} onChange={e=>set(w=>{w.ssl=e.target.checked;return w})}/> SSL certificate (https)</label>
     <button className="st-btn" onClick={()=>set(w=>({...w,published:true}))}>Publish site</button>{' '}
     <button className="st-btn ghost" onClick={()=>set(w=>({...w,published:false}))}>Unpublish</button>
     {ws.published&&<div className="st-ok">Live (simulated): https://{ws.domain}.sitelab.example{actual?'':` · Quality ${sc.quality}/100`} · Speed {sc.sp.score}/100</div>}</div>}
   {tab==='tasks'&&<div className="st-card"><h2>Student tasks — M02</h2>{tasks.map(t=><div className="st-page-row" key={t.id}>
     <b>{t.id}. {t.title}</b><span className="st-chip">{t.xp} XP</span><span className="st-chip">{t.status||'available'}</span>
     <span style={{flex:1}}>{t.brief}</span><button className="st-btn" disabled={t.status==='locked'} onClick={()=>gradeTask(t)}>Check my site</button></div>)}
     {grade&&<div className={grade.passed?'st-ok':'st-crit'}><b>{grade.passed?`Passed +${grade.xp} XP`:'Not yet'}</b> · Quality {grade.quality_score}/100
       {grade.criteria?.map((c:any)=><div key={c.label}>{c.met?'✅':'❌'} {c.label}: {String(c.achieved)} / target {c.target} — {c.hint}</div>)}</div>}</div>}
  </main>
  <aside className="st-side"><h4>SITELAB MENU</h4><div className="st-menu">
    {MENU.filter(([id])=>!actual||id!=='tasks').map(([id,label])=><button key={id} className={tab===id?'on':''} onClick={()=>{setTab(id);if(id==='mobile')setDevice('mobile')}}>{label}</button>)}
   </div><h4 style={{marginTop:16}}>SITE HEALTH</h4>
   {!actual&&hasWork&&<><p>Quality <b>{sc.quality}/100</b></p><div className="st-meter"><i style={{width:sc.quality+'%'}}/></div></>}
   {hasWork||actual?<p>Speed <b>{sc.sp.score}/100</b> · {sc.sp.load}s</p>:<p>Speed <b>—</b> · run the speed test</p>}<p>{ws.pages.length} pages · {leads.length} test leads</p>
   <p>{ws.published?'🟢 Published (simulated)':'⚪ Draft'}</p></aside>
  </div></div>;
}
