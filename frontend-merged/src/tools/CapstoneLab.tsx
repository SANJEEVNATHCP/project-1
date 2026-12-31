import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './capstonelab.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
type Ws=any;
const starter:Ws={mode:'guided',business:{name:'Kavya Clothing',category:'Women clothing',city:'Coimbatore',goal:'sales',aov:1499},website:{headline:'Festive kurtis from ₹999',cta:'Shop Now',lead_form:true,mobile:true,speed:62},seo:{keyword:'kurti shop coimbatore',title:'',meta:'',content_words:300,schema:false},social:{posts:4,reels:2,calendar:false,hook:'3 festive looks under ₹1499'},google_ads:{budget:8000,keywords:6,negatives:3,headlines:6,landing_match:true},meta_ads:{budget:6000,audience:'',creative:'',retargeting:false,ab_test:false},lifecycle:{segment:'New leads',emails:1,whatsapp_optin:true,automation:false},analytics:{ga4:true,utm:false,conversion_tracking:false,dashboard:false},agent:{name:'',role:'',tools:[],human_approval:true,knowledge:false},automation:{form:true,sheet_crm:false,classification:false,followup:false,error_alert:false},report:{summary:'',learnings:'',next_steps:'',portfolio:false}};
const sections=[['business','Business & Goal'],['website','Website & Landing'],['seo','SEO'],['social','Social Campaign'],['google_ads','Google Ads'],['meta_ads','Meta Ads'],['lifecycle','Email & WhatsApp'],['analytics','Analytics'],['agent','AI Agent'],['automation','Lead Automation'],['report','Final Report'],['results','Results & Portfolio'],['tasks','Student Tasks']];
export default function CapstoneLab({scenario}:{scenario?:ScenarioContext}={}){
 const actual=scenario?.mode==='actual';
 const draftKey=scenario?scenario.storageKey('draft'):null;
 const guidedEmpty:Ws={mode:'guided',
  business:{name:'Kavya Clothing',category:'Women clothing',city:'Coimbatore',goal:'',aov:0},
  website:{headline:'',cta:'',lead_form:false,mobile:false,speed:0},
  seo:{keyword:'',title:'',meta:'',content_words:0,schema:false},
  social:{posts:0,reels:0,calendar:false,hook:''},
  google_ads:{budget:0,keywords:0,negatives:0,headlines:0,landing_match:false},
  meta_ads:{budget:0,audience:'',creative:'',retargeting:false,ab_test:false},
  lifecycle:{segment:'',emails:0,whatsapp_optin:false,automation:false},
  analytics:{ga4:false,utm:false,conversion_tracking:false,dashboard:false},
  agent:{name:'',role:'',tools:[],human_approval:false,knowledge:false},
  automation:{form:false,sheet_crm:false,classification:false,followup:false,error_alert:false},
  report:{summary:'',learnings:'',next_steps:'',portfolio:false}};
 const fresh:Ws=actual?{mode:'independent',
  business:{name:scenario!.business.name,category:scenario!.business.category,city:scenario!.business.city,goal:'',aov:0},
  website:{headline:'',cta:'',lead_form:false,mobile:false,speed:0},
  seo:{keyword:'',title:'',meta:'',content_words:0,schema:false},
  social:{posts:0,reels:0,calendar:false,hook:''},
  google_ads:{budget:0,keywords:0,negatives:0,headlines:0,landing_match:false},
  meta_ads:{budget:0,audience:'',creative:'',retargeting:false,ab_test:false},
  lifecycle:{segment:'',emails:0,whatsapp_optin:false,automation:false},
  analytics:{ga4:false,utm:false,conversion_tracking:false,dashboard:false},
  agent:{name:'',role:'',tools:[],human_approval:false,knowledge:false},
  automation:{form:false,sheet_crm:false,classification:false,followup:false,error_alert:false},
  report:{summary:'',learnings:'',next_steps:'',portfolio:false}}:guidedEmpty;
 const [ws,setWs]=useState<Ws>(()=>{try{const d=JSON.parse(localStorage.getItem(draftKey||'capstonelab')||'');if(!actual&&d&&JSON.stringify(d)===JSON.stringify(starter))return fresh;return d||fresh}catch{return fresh}});
 const [tab,setTab]=useState('business');
 const [touched,setTouched]=useState<string[]>([]); const [touchedFields,setTouchedFields]=useState<string[]>([]); const [result,setResult]=useState<any>(null); const [tasks,setTasks]=useState<any[]>([]); const [msg,setMsg]=useState('');
 useEffect(()=>{localStorage.setItem(draftKey||'capstonelab',JSON.stringify(ws)); setResult(null)},[ws,draftKey]);
 useEffect(()=>{scenario?.report({workspace:ws,score:result?.quality_score??null})},[ws,result]);
 useEffect(()=>{if(actual)return;api('/simulators/capstonelab/tasks/').then((d:any)=>setTasks(d.tasks||[])).catch(()=>{})},[]);
 const set=(s:string,k:string,v:any)=>{setTouched(t=>t.includes(s)?t:[...t,s]);
  setTouchedFields(t=>t.includes(`${s}.${k}`)?t:[...t,`${s}.${k}`]);
  setWs((p:Ws)=>({...p,[s]:{...p[s],[k]:v}}));};
 const run=async()=>{try{const r:any=await post('/simulators/capstonelab/simulate/',{workspace:ws});setResult(r);setTab('results')}catch(e:any){setMsg(e.message)}};
 const grade=async(id:number)=>{try{const r:any=await post('/simulators/capstonelab/tasks/grade/',{task_id:id,workspace:ws,attempt_id:Date.now()});setMsg(r.passed?`Task passed +${r.xp} XP`:`Not yet: ${r.criteria.filter((c:any)=>!c.met).map((c:any)=>c.label).join(', ')}`);const d:any=await api('/simulators/capstonelab/tasks/');setTasks(d.tasks||[])}catch(e:any){setMsg(e.message)}};
 const F=({s,k,label,type='text'}:any)=><label className="cap-f">{label}{type==='checkbox'?<input type="checkbox" checked={!!ws[s][k]} onChange={e=>set(s,k,e.target.checked)}/>:type==='textarea'?<textarea value={ws[s][k]||''} onChange={e=>set(s,k,e.target.value)}/>:<input type={type} value={ws[s][k]??''} onChange={e=>set(s,k,type==='number'?Number(e.target.value):e.target.value)}/>}</label>;
 const spend=(ws.google_ads.budget||0)+(ws.meta_ads.budget||0);
 /* Auto-guide (guided only): starter is pre-filled, so every step needs
    real edits in its sections this session PLUS quality state, in order. */
 const len=(v:any)=>String(v||'').trim().length;
 const edited=(...ss:string[])=>ss.filter(x=>touched.includes(x)).length;
 const landingOk=len(ws.website.headline)>=10&&len(ws.website.cta)>=3&&ws.website.lead_form&&ws.website.mobile&&ws.website.speed>=50;
 const seoOk=len(ws.seo.keyword)>=5&&len(ws.seo.title)>=30&&len(ws.seo.title)<=60&&len(ws.seo.meta)>=80&&len(ws.seo.meta)<=160&&ws.seo.content_words>=300&&ws.seo.schema;
 const socialOk=ws.social.posts>=4&&ws.social.reels>=1&&ws.social.calendar&&len(ws.social.hook)>=10;
 const googleOk=ws.google_ads.budget>0&&ws.google_ads.keywords>=3&&ws.google_ads.negatives>=1&&ws.google_ads.headlines>=3&&ws.google_ads.landing_match;
 const metaOk=ws.meta_ads.budget>0&&len(ws.meta_ads.audience)>=5&&len(ws.meta_ads.creative)>=5&&(ws.meta_ads.retargeting||ws.meta_ads.ab_test);
 const lifecycleOk=len(ws.lifecycle.segment)>=3&&ws.lifecycle.emails>=1&&ws.lifecycle.whatsapp_optin&&ws.lifecycle.automation;
 const analyticsOk=ws.analytics.ga4&&ws.analytics.utm&&ws.analytics.conversion_tracking;
 const agentOk=len(ws.agent.name)>=3&&len(ws.agent.role)>=20&&(ws.agent.tools||[]).length>=1&&ws.agent.knowledge&&ws.agent.human_approval;
 const automationOk=ws.automation.form&&ws.automation.sheet_crm&&ws.automation.classification&&ws.automation.followup&&ws.automation.error_alert;
 const reportOk=len(ws.report.summary)>=80&&len(ws.report.learnings)>=50&&len(ws.report.next_steps)>=20;
 const guideRaw=[
  touchedFields.includes('business.goal')&&len(ws.business.name)>=3&&len(ws.business.category)>=3&&len(ws.business.city)>=3&&!!ws.business.goal&&ws.business.aov>0,
  edited('website','seo','social')===3&&landingOk&&seoOk&&socialOk,
  edited('google_ads','meta_ads')===2&&googleOk&&metaOk,
  edited('lifecycle','analytics')===2&&lifecycleOk&&analyticsOk,
  edited('agent','automation','report')===3&&agentOk&&automationOk&&reportOk];
 const stepsDone=guideRaw.map((_,i)=>guideRaw.slice(0,i+1).every(Boolean));
 const guideDetail=`${stepsDone.filter(Boolean).length}/5 · goal ${ws.business.goal||'unset'} for ${ws.business.name||'business'} (AOV ₹${ws.business.aov||0})`
  +` · landing/SEO/social edited ${edited('website','seo','social')}/3, SEO title ${len(ws.seo.title)}/30-60, meta ${len(ws.seo.meta)}/80-160, calendar ${ws.social.calendar?'ready':'missing'}`
  +` · campaigns edited ${edited('google_ads','meta_ads')}/2, Google ₹${ws.google_ads.budget||0}, Meta ₹${ws.meta_ads.budget||0}, audience ${len(ws.meta_ads.audience)?'set':'missing'}, creative ${len(ws.meta_ads.creative)?'set':'missing'}`
  +` · email/WhatsApp/analytics edited ${edited('lifecycle','analytics')}/2, emails ${ws.lifecycle.emails||0}, opt-in ${ws.lifecycle.whatsapp_optin?'yes':'no'}, GA4/UTM/conversions ${[ws.analytics.ga4,ws.analytics.utm,ws.analytics.conversion_tracking].filter(Boolean).length}/3`
  +` · agent/automation/report edited ${edited('agent','automation','report')}/3, agent ${len(ws.agent.name)?ws.agent.name:'unnamed'}, summary ${len(ws.report.summary)}/80 chars`;
 useEffect(()=>{if(actual||ws.mode!=='guided')return;
  emitScenarioProgress({toolId:'capstonelab',stepsDone,detail:guideDetail});
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[actual,ws.mode,stepsDone.join(','),guideDetail]);
 return <div className="cap-root"><div className="cap-main">
  <header className="cap-head"><div><span className="cap-badge">SIMULATED · M15 CAPSTONE</span><h1>CapstoneLab Project Workspace</h1><p>{scenario?`${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category} — `:''}Build one complete AI-powered marketing project — website to final report, like a real client project.</p></div><button className="cap-run" onClick={run}>▶ Run Full Project Simulation</button></header>
  {msg&&<div className="cap-msg">{msg}</div>}
  {tab==='business'&&<section className="cap-card"><h2>{actual?'Business & goal':'Practice business (given) — you set goal and AOV'}</h2><div className="cap-grid"><F s="business" k="name" label="Business name"/><F s="business" k="category" label="Category"/><F s="business" k="city" label="City"/><label className="cap-f">Goal<select value={ws.business.goal} onChange={e=>set('business','goal',e.target.value)}><option value="">Select goal…</option><option value="sales">Sales</option><option value="leads">Leads</option><option value="calls">Calls</option><option value="visits">Store visits</option></select></label><F s="business" k="aov" label="Average order ₹" type="number"/></div></section>}
  {tab==='website'&&<section className="cap-two"><div className="cap-card"><h2>Landing page builder</h2><F s="website" k="headline" label="Headline"/><F s="website" k="cta" label="CTA button"/><F s="website" k="speed" label="Speed score" type="number"/><F s="website" k="lead_form" label="Lead form" type="checkbox"/><F s="website" k="mobile" label="Mobile responsive" type="checkbox"/></div><div className="cap-phone"><small>{ws.business.name} · {ws.business.city}</small><h2>{ws.website.headline}</h2><p>New collection · COD · Easy exchange</p><button>{ws.website.cta}</button>{ws.website.lead_form&&<input placeholder="WhatsApp number"/>}</div></section>}
  {tab==='seo'&&<section className="cap-card"><h2>SEO implementation</h2><F s="seo" k="keyword" label="Target keyword"/><F s="seo" k="title" label={actual?"SEO title":"SEO title (30-60 chars)"}/><F s="seo" k="meta" label={actual?"Meta description":"Meta description (80-160)"} type="textarea"/><F s="seo" k="content_words" label="Content words" type="number"/><F s="seo" k="schema" label="Schema added" type="checkbox"/><div className="cap-serp"><a>{ws.seo.title||ws.business.name}</a><small>kavyaclothing.example</small><p>{ws.seo.meta||'Add meta description to preview Google result.'}</p></div></section>}
  {tab==='social'&&<section className="cap-card"><h2>Social campaign calendar</h2><div className="cap-grid"><F s="social" k="posts" label="Posts / month" type="number"/><F s="social" k="reels" label="Reels / month" type="number"/><F s="social" k="hook" label="Reel hook"/><F s="social" k="calendar" label="Content calendar ready" type="checkbox"/></div><div className="cap-cal">{Array.from({length:14},(_,i)=><span key={i} className={i%3===0?'reel':''}>{i+1}{i%3===0?' ▶':''}</span>)}</div></section>}
  {tab==='google_ads'&&<section className="cap-two"><div className="cap-card"><h2>Google Ads campaign</h2><F s="google_ads" k="budget" label="Budget ₹/month" type="number"/><F s="google_ads" k="keywords" label="Keywords" type="number"/><F s="google_ads" k="negatives" label="Negative keywords" type="number"/><F s="google_ads" k="headlines" label="RSA headlines" type="number"/><F s="google_ads" k="landing_match" label="Landing page matches ad" type="checkbox"/></div><div className="cap-serp"><small>Ad · {ws.business.city}</small><a>{ws.seo.keyword} | {ws.business.name}</a><p>{ws.website.headline}. Shop now, COD available.</p></div></section>}
  {tab==='meta_ads'&&<section className="cap-two"><div className="cap-card"><h2>Meta Ads campaign</h2><F s="meta_ads" k="budget" label="Budget ₹/month" type="number"/><F s="meta_ads" k="audience" label="Audience targeting"/><F s="meta_ads" k="creative" label="Ad creative"/><F s="meta_ads" k="retargeting" label="Retargeting" type="checkbox"/><F s="meta_ads" k="ab_test" label="A/B test" type="checkbox"/></div><div className="cap-phone"><b>{ws.business.name}</b><small>Sponsored · {ws.meta_ads.audience||'Select audience'}</small><div className="cap-creative">▶ {ws.social.hook}</div><p>{ws.meta_ads.creative||'Add creative description'}</p><button>Shop Now</button></div></section>}
  {tab==='lifecycle'&&<section className="cap-card"><h2>Email & WhatsApp marketing</h2><F s="lifecycle" k="segment" label="Segment"/><F s="lifecycle" k="emails" label="Email sequence count" type="number"/><F s="lifecycle" k="whatsapp_optin" label="WhatsApp opt-in collected" type="checkbox"/><F s="lifecycle" k="automation" label="Follow-up automation" type="checkbox"/></section>}
  {tab==='analytics'&&<section className="cap-card"><h2>Analytics connection</h2>{[['ga4','GA4 connected'],['utm','UTM links on campaigns'],['conversion_tracking','Conversion tracking'],['dashboard','Marketing dashboard']].map(([k,l])=><F key={k} s="analytics" k={k} label={l} type="checkbox"/>)}</section>}
  {tab==='agent'&&<section className="cap-card"><h2>AI marketing agent</h2><F s="agent" k="name" label="Agent name"/><F s="agent" k="role" label="Agent role / instructions" type="textarea"/><label className="cap-f">Tools (comma separated)<input value={(ws.agent.tools||[]).join(', ')} onChange={e=>set('agent','tools',e.target.value.split(',').map(x=>x.trim()).filter(Boolean))}/></label><F s="agent" k="knowledge" label="Business knowledge connected" type="checkbox"/><F s="agent" k="human_approval" label="Human approval before sending" type="checkbox"/></section>}
  {tab==='automation'&&<section className="cap-card"><h2>Lead automation workflow</h2>{!actual&&<div className="cap-flow">Form → CRM/Sheet → AI classify → Follow-up → Alert</div>}{[['form','Lead form'],['sheet_crm','Google Sheet / CRM'],['classification','AI lead classification'],['followup','Personalised follow-up'],['error_alert','Error alerts']].map(([k,l])=><F key={k} s="automation" k={k} label={l} type="checkbox"/>)}</section>}
  {tab==='report'&&<section className="cap-card"><h2>Final marketing report</h2><F s="report" k="summary" label={actual?"Project summary":"Project summary (80+ chars)"} type="textarea"/><F s="report" k="learnings" label={actual?"Learnings":"Learnings (50+)"} type="textarea"/><F s="report" k="next_steps" label="Next steps" type="textarea"/><F s="report" k="portfolio" label="Add to portfolio" type="checkbox"/></section>}
  {tab==='results'&&<section className="cap-card"><h2>Results & Portfolio</h2>{!result?<p>Run full project simulation to see simulated leads, orders, ROAS and section scores.</p>:<><div className="cap-kpis">{[['Score',result.quality_score+'/100'],['Spend','₹'+result.metrics.spend],['Leads',result.metrics.leads],['Orders',result.metrics.orders],['Revenue','₹'+result.metrics.revenue],['ROAS',result.metrics.roas+'x'],['Social reach',result.metrics.social_reach],['SEO sessions',result.metrics.seo_sessions]].map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div><p><b>{result.verdict}</b> · {result.feedback.join(' ')}</p>{Object.entries(result.section_scores).map(([k,v]:any)=><div className="cap-bar" key={k}><span>{k}</span><i><em style={{width:(v*10)+'%'}}/></i><b>{v}/10</b></div>)}<div className="cap-portfolio"><h3>{ws.business.name} — Capstone Portfolio</h3><p>{ws.report.summary||'Write final report summary.'}</p><small>SIMULATED results · Spend ₹{spend}</small></div></>}</section>}
  {!actual&&tab==='tasks'&&<section className="cap-card"><h2>Student Tasks · 480 XP</h2>{tasks.map((t:any)=><div className="cap-task" key={t.id}><div><b>{t.id}. {t.title}</b><p>{t.brief}</p><small>{t.status} · {t.xp} XP</small></div><button disabled={t.status==='locked'} onClick={()=>grade(t.id)}>Submit</button></div>)}</section>}
 </div>
 <aside className="cap-side"><h3>Capstone Menu</h3>{sections.filter(([id])=>!actual||id!=='tasks').map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}<div className="cap-sidebox">Budget ₹{spend}<br/>Business: {ws.business.name}</div></aside>
 </div>
}
