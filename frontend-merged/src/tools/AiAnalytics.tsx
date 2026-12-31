import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './aianalytics.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

/* AI Marketing Analytics & Reporting Tool — Tool 25, Module 15.
   Ask-AI insights, anomaly detection, forecast, report builder + export.
   SIMULATED seeded data, deterministic, API-first with local mirror. */

type Section = 'ask' | 'anomalies' | 'forecast' | 'report' | 'tasks';
const WEEKLY = [
  [35000,131500,88],[36100,138500,92],[37300,142300,94],[38700,149100,97],[40000,154300,99],
  [41400,161600,103],[42500,158600,102],[43900,172200,108],[49200,170800,106],[46800,178400,111],
  [47100,186000,114],[47500,194400,118],
].map(([spend,revenue,orders],i)=>({week:i+1,spend,revenue,orders,roas:+(revenue/spend).toFixed(2),cpa:Math.round(spend/orders)}));
const KPIS: [string,string,string][] = [
  ['Google Ads','₹7.61L rev · ROAS 2.9x','CPA ₹510 · steady growth'],
  ['Meta Ads','₹4.11L rev · ROAS 2.3x','Week 9 CPA spike ₹1,042'],
  ['Email','₹3.02L rev · ROAS 12.8x','Efficiency star, small volume'],
  ['WhatsApp','₹1.43L rev · ROAS 3.8x','Week 7 dip -38%, recovered'],
  ['Organic / SEO','₹2.68L rev · no ad spend','+51% over 12 weeks'],
];
const ANOMALIES = [
  {id:'meta_w9_cpa',sev:'high',title:'Meta Ads CPA spiked in Week 9',detail:'Spend ₹19,800, orders fell to 19 — CPA ₹1,042 vs ~₹620 normal. Tracking break or creative fatigue.',action:'Check pixel/CAPI, pause fatigued creative, cap budget.'},
  {id:'whatsapp_w7_dip',sev:'medium',title:'WhatsApp revenue dipped in Week 7',detail:'Revenue -38% to ₹7,400, spend unchanged — template rejection / quality drop likely.',action:'Check template approval + quality rating.'},
  {id:'email_roas_star',sev:'low',title:'Email is the ROAS star',detail:'ROAS ~12.8x on tiny spend — list under-used, 2 campaigns/week.',action:'Add cart-abandon + post-purchase flows.'},
  {id:'google_steady',sev:'low',title:'Google Ads steady growth',detail:'Revenue +44% in 12 weeks, CPA stable ~₹510.',action:'Raise budget 10-15%/week while CPA < ₹600.'},
];
const QUESTIONS = ['Why did CPA spike?','Which channel has best ROAS?','What happened to WhatsApp?','Forecast next 4 weeks revenue','Give client summary'];
const SECTIONS = ['executive_summary','kpi_table','channel_breakdown','anomalies','forecast','recommendations','next_steps'];
const CHARTS = ['revenue_trend','channel_roas','spend_vs_revenue','cpa_trend','orders_by_channel'];
const TASKS = [
  {id:1,title:'Ask the AI why CPA spiked',xp:50,brief:'Ask a CPA/cost question and read the evidence.'},
  {id:2,title:'Flag the anomalies',xp:70,brief:'Flag at least 3 of 4 anomalies.'},
  {id:3,title:'Forecast next 4 weeks',xp:70,brief:'Revenue forecast, 4+ weeks, choose a method.'},
  {id:4,title:'Build the client report',xp:80,brief:'Title, audience, 4+ sections, 2+ charts.'},
  {id:5,title:'Capstone: export-ready report',xp:100,brief:'Score 85+, 3+ recommendations, export. No guaranteed claims.'},
];
function localAnswer(q:string){
  const s=q.toLowerCase();
  if(/cpa|cost|spike|expensive/.test(s)) return {intent:'cpa',answer:'Blended CPA rose in Week 9 because Meta spend jumped to ₹19,800 while orders fell to 19 (CPA ₹1,042 vs ~₹620). Google CPA stayed ~₹510. Fix Meta tracking/creative first.'};
  if(/best|roas|channel|budget/.test(s)) return {intent:'best_channel',answer:'Email best ROAS (~12.8x, small volume). Google Ads best scalable: ₹7.61L revenue, ROAS 2.9x, stable CPA. Shift 10% Meta budget to Google + email flows.'};
  if(/whatsapp|dip|drop/.test(s)) return {intent:'whatsapp',answer:'WhatsApp revenue dipped 38% in Week 7 (₹7,400), spend unchanged — likely template rejection/quality drop. Recovered Week 8.'};
  if(/forecast|next|predict/.test(s)) return {intent:'forecast',answer:'Revenue trend forecast: W13 ₹2,01,000 · W14 ₹2,07,500 · W15 ₹2,14,000 · W16 ₹2,20,500 (±8% band, not a guarantee).'};
  if(/report|summary|client/.test(s)) return {intent:'summary',answer:'12 weeks: revenue grew except Week 9 Meta incident. Email = efficiency, Google = scale, Meta needs fix, WhatsApp recovered.'};
  return {intent:'general',answer:'Ask about CPA, best channel/ROAS, WhatsApp dip, forecast, or client summary.'};
}
const LS='aianalytics-ws-v1';
export default function AiAnalytics({scenario}:{scenario?:ScenarioContext}={}){
  const actual=scenario?.mode==='actual';
  const draftKey=scenario?scenario.storageKey('draft'):null;
  const [draft]=useState<any>(()=>{try{return draftKey?JSON.parse(localStorage.getItem(draftKey)||'null'):null}catch{return null}});
  const [section,setSection]=useState<Section>('ask');
  const [question,setQuestion]=useState<string>(draft?.question&&draft.question!=='Why did CPA spike?'?draft.question:'');
  const [chat,setChat]=useState<{q:string;a:string}[]>([]);
  const [asked,setAsked]=useState<string[]>(draft?.asked??[]);
  const [flagged,setFlagged]=useState<string[]>(draft?.anomalies_flagged??[]);
  const [metric,setMetric]=useState<string>(actual?(draft?.forecast?.metric??'revenue'):(draft?.forecast?.metric&&draft.forecast.horizon!==4?draft.forecast.metric:'')); const [horizon,setHorizon]=useState<number>(actual?(draft?.forecast?.horizon??1):(draft?.forecast?.horizon&&draft.forecast.horizon!==4?draft.forecast.horizon:0)); const [method,setMethod]=useState<string>(actual?(draft?.forecast?.method??'trend'):(draft?.forecast?.method&&draft.forecast.horizon!==4?draft.forecast.method:''));
  const [title,setTitle]=useState<string>(actual?(draft?.report?.title??`${scenario!.business.name} — Marketing Report`):(draft?.report?.title&&draft.report.title!=='Kavya Clothing — 12 Week Marketing Report'?draft.report.title:'')); const [audience,setAudience]=useState<string>(actual?(draft?.report?.audience??'client'):(draft?.report?.sections?.length&&draft.report.sections.length!==6?draft.report.audience??'':''));
  const [sections,setSections]=useState<string[]>(actual?(draft?.report?.sections??[]):(draft?.report?.sections&&JSON.stringify(draft.report.sections)!==JSON.stringify(SECTIONS.slice(0,6))?draft.report.sections:[])); const [charts,setCharts]=useState<string[]>(actual?(draft?.report?.charts??[]):(draft?.report?.charts&&JSON.stringify(draft.report.charts)!==JSON.stringify(CHARTS.slice(0,3))?draft.report.charts:[]));
  const [recs,setRecs]=useState<string>(draft?.report?.recommendations&&!(draft.report.recommendations[0]||'').startsWith('Fix Meta pixel')?draft.report.recommendations.join('\n'):'');
  const [exported,setExported]=useState<boolean>(draft?.exported??false); const [passed,setPassed]=useState<number[]>([]);
  const [msg,setMsg]=useState(''); const [taskResult,setTaskResult]=useState<any>(null);
  // Auto-guide evidence (session-only, so prefilled report/forecast/exported
  // draft never ticks a step on load).
  const [reviewedKpis,setReviewedKpis]=useState<string[]>([]);
  const [askedAnomaly,setAskedAnomaly]=useState('');
  const [visitedForecast,setVisitedForecast]=useState(false);
  const [reportTouched,setReportTouched]=useState(false);
  const [exportedNow,setExportedNow]=useState(false);
  useEffect(()=>{ if(actual)return; try{const s=JSON.parse(localStorage.getItem(LS)||'{}'); if(s.passed&&!scenario)setPassed(s.passed);}catch{}
    api('/simulators/aianalytics/tasks/').then((d:any)=>setPassed(d.tasks.filter((t:any)=>t.passed).map((t:any)=>t.id))).catch(()=>{}); },[]);
  const workspace=useMemo(()=>({mode:actual?'independent':'guided',question,asked,anomalies_flagged:flagged,
    forecast:{metric,horizon,method},exported,
    report:{title,audience,sections,charts,recommendations:recs.split('\n').filter(r=>r.trim())}}),
    [actual,question,asked,flagged,metric,horizon,method,exported,title,audience,sections,charts,recs]);
  const score=Math.min(20,7*new Set(asked).size)+Math.round(20*flagged.length/4)
    +(metric&&horizon>=4?15:0)+Math.min(25,4*sections.length+3*charts.length+5)
    +Math.min(20,7*recs.split('\n').filter(r=>r.trim().length>15).length);
  useEffect(()=>{ if(draftKey)localStorage.setItem(draftKey,JSON.stringify(workspace)); scenario?.report({workspace,score:!actual&&!asked.length&&!flagged.length&&!sections.length&&!recs.trim()?null:Math.min(100,score)}); },[workspace,score]);
  // Auto-guide: real performed actions/state only, no checkbox.
  useEffect(()=>{ if(actual)return;
    const raw=[reviewedKpis.length>=3, !!askedAnomaly, visitedForecast&&!!metric&&horizon>=1&&!!method,
      reportTouched&&sections.length>=4, exportedNow];
    const done=raw.map((d,i)=>d&&raw.slice(0,i).every(Boolean));
    emitScenarioProgress({toolId:'aianalytics',stepsDone:done,
      detail:`KPIs reviewed: ${reviewedKpis.join(', ')||'none'} (${reviewedKpis.length}/3)`
        +` · anomaly question: ${askedAnomaly||'not asked yet'}`
        +` · forecast ${visitedForecast?`checked (${metric}, ${horizon}w, ${method})`:'not opened yet'}`
        +` · report ${reportTouched?'built':'not changed yet'} (${sections.length} sections, ${charts.length} charts)`
        +` · exported ${exportedNow?'yes':'no'}`});
  },[actual,reviewedKpis,askedAnomaly,visitedForecast,metric,horizon,method,reportTouched,sections,charts,exportedNow]);
  async function ask(q=question){
    let ans=localAnswer(q);
    try{ const d:any=await post('/simulators/aianalytics/simulate/',{workspace:{...workspace,question:q}}); if(d.answer)ans=d.answer; }catch{}
    setChat(c=>[...c,{q,a:ans.answer}]); setAsked(a=>[...new Set([...a,ans.intent])]);
    if(/cpa|cost|spike|anomal|whatsapp|dip|drop|expensive/i.test(q))setAskedAnomaly(q);
  }
  const fc=useMemo(()=>{ const base=194400; return Array.from({length:horizon},(_,i)=>{
    const v=Math.round(base*(1+0.033*(i+1))*(method==='seasonal'?1+0.02*Math.sin(i):method==='moving_average'?0.97:1));
    return {week:13+i,value:v,low:Math.round(v*.92),high:Math.round(v*1.08)};});},[horizon,method]);
  function exportReport(){
    const md=`# ${title}\nAudience: ${audience} · SIMULATED data\n\n## KPIs\n${KPIS.map(k=>`- ${k[0]}: ${k[1]} (${k[2]})`).join('\n')}\n\n## Anomalies\n${ANOMALIES.filter(a=>flagged.includes(a.id)).map(a=>`- ${a.title}: ${a.action}`).join('\n')||'- none flagged'}\n\n## Forecast (${method})\n${fc.map(p=>`- Week ${p.week}: ₹${p.value.toLocaleString('en-IN')} (₹${p.low.toLocaleString('en-IN')}–₹${p.high.toLocaleString('en-IN')})`).join('\n')}\n\n## Recommendations\n${recs.split('\n').filter(Boolean).map(r=>`- ${r}`).join('\n')}\n\nSections: ${sections.join(', ')}\nCharts: ${charts.join(', ')}\nForecast is an estimate, not a guarantee.`;
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([md],{type:'text/markdown'}));
    a.download=actual?'marketing-report.md':'kavya-marketing-report.md'; a.click(); setExported(true); setExportedNow(true); setMsg('Report exported ✓');
  }
  async function grade(id:number){
    try{ const d:any=await post('/simulators/aianalytics/tasks/grade/',{task_id:id,workspace,attempt_id:`${Date.now()}`});
      setTaskResult(d); if(d.passed){const p=[...new Set([...passed,id])];setPassed(p);localStorage.setItem(LS,JSON.stringify({passed:p}));}
    }catch(e:any){ setMsg(e.message||'Backend not reachable — start Django, then grade.'); }
  }
  const maxRev=Math.max(...WEEKLY.map(w=>w.revenue));
  const toggle=(list:string[],set:(v:string[])=>void,v:string)=>set(list.includes(v)?list.filter(x=>x!==v):[...list,v]);
  return <div className="aa-root">
    <div className="aa-main">
      <header className="aa-head"><div><h2>📊 AI Marketing Analytics & Reporting</h2>
        <p>Module 14A · Tool 25 · {scenario?`${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}`:'Kavya Clothing practice brand'} · 12 weeks, 5 channels</p></div>
        <span className="aa-badge">SIMULATED</span></header>
      <div className="aa-kpis">{KPIS.map(k=><div key={k[0]} className="aa-kpi" title="Click to review this channel" style={{cursor:'pointer',outline:reviewedKpis.includes(k[0])?'2px solid #22c55e':undefined}} onClick={()=>setReviewedKpis(v=>[...new Set([...v,k[0]])])}><b>{k[0]}{reviewedKpis.includes(k[0])?' ✓':''}</b><span>{k[1]}</span>{!actual&&<small>{k[2]}</small>}</div>)}</div>
      {!actual&&<p className="aa-note">Guide: click 3 channel KPI cards above to review them ({reviewedKpis.length}/3).</p>}
      <p className="aa-note">Reference data to analyse: 12 weeks, 5 channels (simulated). Your questions, flags, forecast and report start empty.</p><div className="aa-chart"><h3>Weekly revenue trend</h3>
        <svg viewBox="0 0 720 180" className="aa-svg">{WEEKLY.map((w,i)=>{
          const x=30+i*60,h=w.revenue/maxRev*140;
          return <g key={w.week}><rect x={x} y={160-h} width="34" height={h} rx="4" className={w.week===9?'aa-bar-bad':'aa-bar'}/>
          <text x={x+17} y="176" textAnchor="middle">W{w.week}</text></g>;})}</svg>
        {!actual&&<p className="aa-note">Week 9 bar = Meta incident week (spend up, orders down).</p>}</div>

      {section==='ask'&&<section className="aa-card"><h3>🤖 Ask AI insights</h3>
        {!actual&&<div className="aa-chips">{QUESTIONS.map(q=><button key={q} onClick={()=>{setQuestion(q);ask(q);}}>{q}</button>)}</div>}
        <div className="aa-askrow"><input value={question} onChange={e=>setQuestion(e.target.value)}
          onKeyDown={e=>e.key==='Enter'&&ask()} placeholder={actual?"Ask a question about the data…":"Ask about CPA, ROAS, anomalies, forecast…"}/>
          <button className="aa-primary" onClick={()=>ask()}>Ask AI</button></div>
        {chat.map((c,i)=><div key={i} className="aa-chat"><b>You:</b> {c.q}<p><b>AI Agent:</b> {c.a}</p></div>)}
        {!actual&&!chat.length&&<p className="aa-note">Pick a question above. Answers cite evidence from the data — verify before sending to a client.</p>}</section>}

      {section==='anomalies'&&<section className="aa-card"><h3>🚨 Anomaly detection</h3>
        {ANOMALIES.map(a=><div key={a.id} className={`aa-anom sev-${a.sev}`}>
          <label><input type="checkbox" checked={flagged.includes(a.id)} onChange={()=>toggle(flagged,setFlagged,a.id)}/>
          <b>{a.title}</b> <span className="aa-sev">{a.sev}</span></label>
          <p>{a.detail}</p>{!actual&&<p><b>Action:</b> {a.action}</p>}</div>)}</section>}

      {section==='forecast'&&<section className="aa-card"><h3>🔮 Forecast</h3>
        <div className="aa-grid3">
          <label>Metric<select value={metric} onChange={e=>setMetric(e.target.value)}>{!metric&&<option value="">Select metric…</option>}<option value="revenue">Revenue</option><option value="orders">Orders</option><option value="spend">Spend</option></select></label>
          <label>Horizon (weeks)<input type="number" min={1} max={12} value={horizon} onChange={e=>setHorizon(+e.target.value)}/></label>
          <label>Method<select value={method} onChange={e=>setMethod(e.target.value)}>{!method&&<option value="">Select method…</option>}<option value="trend">Trend</option><option value="seasonal">Seasonal</option><option value="moving_average">Moving average</option></select></label>
        </div>
        {!actual&&(!metric||!horizon||!method)&&<p className="aa-note">Choose metric, horizon and method yourself — forecast appears after that.</p>}
        {(actual||(metric&&horizon&&method))&&<table className="aa-table"><thead><tr><th>Week</th><th>Forecast</th><th>Low</th><th>High</th></tr></thead>
        <tbody>{fc.map(p=><tr key={p.week}><td>W{p.week}</td><td>₹{p.value.toLocaleString('en-IN')}</td><td>₹{p.low.toLocaleString('en-IN')}</td><td>₹{p.high.toLocaleString('en-IN')}</td></tr>)}</tbody></table>}
        <p className="aa-note">±8% band. Forecast = estimate, never guarantee to a client.</p></section>}

      {section==='report'&&<section className="aa-card"><h3>🧾 Report builder</h3>
        {!actual&&<p className="aa-note">Guide: toggle sections/charts (keep 4+ sections) to build your report.</p>}
        <div className="aa-grid3"><label>Title<input value={title} onChange={e=>{setTitle(e.target.value);setReportTouched(true);}}/></label>
        <label>Audience<select value={audience} onChange={e=>{setAudience(e.target.value);setReportTouched(true);}}>{!audience&&<option value="">Select audience…</option>}<option value="client">Client</option><option value="manager">Manager</option><option value="team">Internal team</option></select></label></div>
        <h4>Sections</h4><div className="aa-chips">{SECTIONS.map(s=><button key={s} className={sections.includes(s)?'on':''} onClick={()=>{toggle(sections,setSections,s);setReportTouched(true);}}>{s.replace(/_/g,' ')}</button>)}</div>
        <h4>Charts</h4><div className="aa-chips">{CHARTS.map(s=><button key={s} className={charts.includes(s)?'on':''} onClick={()=>{toggle(charts,setCharts,s);setReportTouched(true);}}>{s.replace(/_/g,' ')}</button>)}</div>
        <h4>Recommendations (one per line)</h4>
        <textarea rows={4} value={recs} onChange={e=>{setRecs(e.target.value);setReportTouched(true);}}/>
        <button className="aa-primary" onClick={exportReport}>⬇ Export report (.md)</button>
        {exported&&<span className="aa-ok"> Exported ✓</span>}</section>}

      {!actual&&section==='tasks'&&<section className="aa-card"><h3>🎓 Student tasks · {passed.length}/5 passed</h3>
        {TASKS.map(t=>{const locked=t.id>1&&!passed.includes(t.id-1);return <div key={t.id} className="aa-task">
          <b>{passed.includes(t.id)?'✅':locked?'🔒':'▶'} Task {t.id}: {t.title}</b> <span>{t.xp} XP</span>
          <p>{t.brief}</p><button disabled={locked} onClick={()=>grade(t.id)}>Grade task {t.id}</button></div>;})}
        {taskResult&&<div className="aa-result"><b>{taskResult.passed?'✅ Passed':'❌ Not yet'} · score {taskResult.quality_score}/100</b>
          {taskResult.checks?.map((c:any)=><p key={c.name}>{c.passed?'✓':'✗'} {c.name}: target {String(c.target)}, got {String(c.achieved)}</p>)}
          {taskResult.critical_failures?.map((c:any)=><p key={c.code} className="aa-crit">⚠ {c.detail}</p>)}</div>}</section>}
      {msg&&<p className="aa-msg">{msg}</p>}
    </div>
    <aside className="aa-rail">
      <h4>WORKSPACE</h4>
      <div className="aa-menu-label">Menu</div><nav className="aa-menu" aria-label="AI Analytics sections">
        {([['ask','🤖 Ask AI insights'],['anomalies',`🚨 Anomalies (${flagged.length}/4)`],['forecast','🔮 Forecast'],['report','🧾 Report builder'],['tasks',`🎓 Tasks (${passed.length}/5)`]] as [Section,string][]).filter(([v])=>!actual||v!=='tasks').map(([v,l])=><button key={v} className={section===v?'active':''} aria-current={section===v?'page':undefined} onClick={()=>{setSection(v);if(v==='forecast')setVisitedForecast(true);}}>{l}</button>)}
      </nav>
      <div className="aa-score"><b>{actual||asked.length||flagged.length||sections.length||recs.trim()?`${Math.min(100,score)}/100`:'—'}</b><span>report readiness</span>
        <div className="aa-meter"><i style={{width:`${actual||asked.length||flagged.length||sections.length||recs.trim()?Math.min(100,score):0}%`}}/></div></div>
      <p>Asked: {asked.length} · Flagged: {flagged.length}/4<br/>Sections: {sections.length} · Charts: {charts.length}<br/>Exported: {exported?'yes':'no'}</p>
      {!actual&&<p className="aa-note">Agent rule: insights need evidence, forecasts need a band, never guarantee results.</p>}
    </aside>
  </div>;
}
