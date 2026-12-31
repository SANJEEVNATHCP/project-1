import { useEffect, useMemo, useRef, useState } from 'react';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
import { api, post } from '../api';
import './aicompare.css';

type Tool={id:string;name:string;category:string;free_tier:boolean;price_inr_month:number;quality:number;ease:number;speed:number;india_fit:number;value_score:number;strengths:string;weakness:string;best_for:string;tasks:string[]};
const FALLBACK:Tool[]=[
 {id:'chatgpt',name:'ChatGPT',category:'chat',free_tier:true,price_inr_month:1999,quality:92,ease:90,speed:85,india_fit:80,value_score:70,strengths:'Versatile writing and analysis',weakness:'Facts need checking',best_for:'All-round marketing assistant',tasks:['ad-copy','blog']},
 {id:'ideogram',name:'Ideogram',category:'image',free_tier:true,price_inr_month:650,quality:86,ease:85,speed:80,india_fit:65,value_score:72,strengths:'Best text inside images',weakness:'People realism average',best_for:'Posters with headlines',tasks:['poster']},
 {id:'perplexity',name:'Perplexity',category:'research',free_tier:true,price_inr_month:1700,quality:90,ease:92,speed:92,india_fit:80,value_score:68,strengths:'Answers with sources',weakness:'Not a writing assistant',best_for:'Market research',tasks:['research']},
 {id:'n8n',name:'n8n',category:'automation',free_tier:true,price_inr_month:0,quality:90,ease:65,speed:85,india_fit:90,value_score:82,strengths:'Self-host free, AI agents',weakness:'Technical setup',best_for:'AI automation',tasks:['automation']},
];
const CATS=['all','chat','image','video','voice','research','automation'];
const TASKS=[{id:1,title:'Free chat tool for ad copy',xp:50,brief:'Budget ₹0. Pick a free-tier chat tool supporting ad copy.'},
{id:2,title:'Poster with readable text',xp:60,brief:'Pick image tool strongest at text inside poster.'},
{id:3,title:'Quiz: research with sources',xp:70,brief:'Run quiz for research, pick top research tool.'},
{id:4,title:'Side-by-side judgement',xp:80,brief:'Compare 2+ tools, choose winner, justify by quality/value/ease/speed.'},
{id:5,title:'Build a ₹2,000/month AI stack',xp:100,brief:'Chat + image + automation within ₹2,000/month. Free tier use counts ₹0.'}];

function Bars({t}:{t:Tool}){return <div>{(['quality','ease','speed','india_fit'] as const).map(k=>
 <div className="score" key={k}><span>{k.replace('_',' ')}</span><div className="bar"><i style={{width:t[k]+'%'}}/></div><b>{t[k]}</b></div>)}</div>}

export default function AiToolCompare({scenario}:{scenario?:ScenarioContext}={}){
 const actual=scenario?.mode==='actual';
 const draft0=(()=>{try{return scenario?JSON.parse(localStorage.getItem(scenario.storageKey('draft'))||'null'):null}catch{return null}})();
 const [tools,setTools]=useState<Tool[]>(FALLBACK); const [tab,setTab]=useState('catalogue');
 const [cat,setCat]=useState('all'); const [task,setTask]=useState(''); const [budget,setBudget]=useState(2000); const [freeOnly,setFreeOnly]=useState(false);
 const [compareIds,setCompareIds]=useState<string[]>(draft0?.compareIds??(actual?[]:['chatgpt'])); const [prompt,setPrompt]=useState(draft0?.prompt??(actual?'':'ad-copy')); const [outputs,setOutputs]=useState<any>(null);
 const [quiz,setQuiz]=useState(draft0?.quiz??(actual?{category:'',task:'',budget_inr:0,skill:'beginner',priority:'quality'}:{category:'research',task:'research',budget_inr:0,skill:'beginner',priority:'quality'})); const [recs,setRecs]=useState<any[]>([]);
 const [answers,setAnswers]=useState<any>(draft0?.answers??{1:{},2:{},3:{},4:{compared_ids:[],justification:''},5:{stack:{},free_use:actual?{chat:false,image:false,automation:false}:{chat:true,image:true,automation:true},justification:''}});
 const [results,setResults]=useState<any>({}); const [msg,setMsg]=useState(''); const [query,setQuery]=useState(''); const [sort,setSort]=useState('value'); const [saved,setSaved]=useState<string[]>(draft0?.saved??[]); const [pricing,setPricing]=useState('all');
 // Auto-guide latches: set only by real student actions, never by defaults/timers.
 const [filteredCat,setFilteredCat]=useState(false); const [pricingChecked,setPricingChecked]=useState(false);
 const [comparedThree,setComparedThree]=useState<boolean>((draft0?.answers?.[4]?.compared_ids?.length??0)>=3);
 const [quizRan,setQuizRan]=useState(false); const [presentedKey,setPresentedKey]=useState('');
 const stack=answers[5]?.stack??{}; const stackIds=[stack.chat,stack.image,stack.automation].filter(Boolean);
 const stackKey=stackIds.join('|'); const stackComplete=stackIds.length===3;
 const stackJustification=(answers[5]?.justification??'').trim(); const stackPresented=stackComplete&&presentedKey!==''&&presentedKey===stackKey;
 useEffect(()=>{if(scenario){try{localStorage.setItem(scenario.storageKey('draft'),JSON.stringify({answers,compareIds,prompt,quiz,saved}))}catch{}}},[answers,compareIds,prompt,quiz,saved]); // eslint-disable-line
 const reportRef=useRef(scenario?.report); reportRef.current=scenario?.report;
 useEffect(()=>{const scores=Object.values(results).map((r:any)=>r?.score).filter((s:any)=>typeof s==='number');
  reportRef.current?.({workspace:{answers,compare_ids:compareIds,quiz,saved,prompt_key:prompt},score:scores.length?Math.round(scores.reduce((a:number,b:number)=>a+b,0)/scores.length):null})},[answers,results,compareIds,quiz,saved,prompt]);
 // Latch filter/pricing checks so resetting a filter later does not untick the guide.
 useEffect(()=>{if(cat!=='all')setFilteredCat(true); if(pricing!=='all'||freeOnly)setPricingChecked(true)},[cat,pricing,freeOnly]);
 // Auto-detect guide: emit on mount (even all-false) and on every real change.
 useEffect(()=>{const stepsDone=[filteredCat||cat!=='all',comparedThree||(outputs?.outputs?.length??0)>=3,
   pricingChecked||pricing!=='all'||freeOnly,quizRan||recs.length>0,stackPresented];
  const progress = {toolId:'aicompare',stepsDone,
   detail:`${stepsDone.filter(Boolean).length}/5 · category ${cat} · compare ${compareIds.length}/3${stepsDone[1]?' run':''} · pricing ${pricing}${freeOnly?' · free-tier only':''} · quiz ${recs.length} recommendations · stack ${stackIds.length}/3${stackPresented?' presented':''}`};
  emitScenarioProgress(progress); queueMicrotask(() => emitScenarioProgress(progress))},
  [filteredCat,cat,comparedThree,outputs,compareIds,pricingChecked,pricing,freeOnly,quizRan,recs,stackPresented,stackIds.length]);
 useEffect(()=>{api('/simulators/aicompare/scenario/').then(d=>{if(d.tools?.length)setTools(d.tools)}).catch(()=>{})},[]);
 const filtered=useMemo(()=>tools.filter(t=>(cat==='all'||t.category===cat)&&(!task||t.tasks.includes(task))&&(!freeOnly||t.free_tier)&&(pricing==='all'||(pricing==='free'?t.price_inr_month===0:pricing==='freemium'?t.free_tier&&t.price_inr_month>0:!t.free_tier))&&(t.free_tier||t.price_inr_month<=budget)&&(!query||(t.name+' '+t.category+' '+t.best_for+' '+t.strengths+' '+t.tasks.join(' ')).toLowerCase().includes(query.toLowerCase()))).sort((a,b)=>sort==='quality'?b.quality-a.quality:sort==='price'?a.price_inr_month-b.price_inr_month:sort==='ease'?b.ease-a.ease:b.value_score-a.value_score),[tools,cat,task,budget,freeOnly,query,sort,pricing]);
 const taskOptions=[...new Set(tools.flatMap(t=>t.tasks))].sort();
 async function runQuiz(){try{const d=await post('/simulators/aicompare/recommend/',quiz);setRecs(d.recommendations)}catch{setRecs(tools.filter(t=>t.category===quiz.category).slice(0,3).map(t=>({tool:t,match_score:t.value_score,why:t.strengths})))} setQuizRan(true)}
 async function runCompare(){try{setOutputs(await post('/simulators/aicompare/compare/',{tool_ids:compareIds,prompt_key:prompt}))}catch{setOutputs({outputs:compareIds.map(id=>{const t=tools.find(x=>x.id===id)!;return{tool_id:id,tool_name:t.name,simulated_output:`[${t.name} simulated] ${t.strengths}`,scores:{quality:t.quality,ease:t.ease,speed:t.speed,value:t.value_score}}})})}
   if(compareIds.length>=3)setComparedThree(true);
   setAnswers((a:any)=>({...a,4:{...a[4],compared_ids:compareIds}}));}
 async function grade(id:number){try{const r=await post('/simulators/aicompare/tasks/grade/',{task_id:id,workspace:{answers:answers[id]},attempt_id:Date.now()+''});setResults((x:any)=>({...x,[id]:r}));setMsg(r.passed?`Task ${id} passed +${r.xp} XP`:`Task ${id}: ${r.score}/100 — check criteria`)}
   catch(e:any){setMsg(e.message||'Backend not wired yet — parent must add AICOMPARE_URLPATTERNS')}}
 const sel=(id:number,key:string,val:any)=>setAnswers((a:any)=>({...a,[id]:{...a[id],[key]:val}}));
 const toolSelect=(value:string,onChange:(v:string)=>void,filterCat?:string)=>
   <select value={value||''} onChange={e=>onChange(e.target.value)}><option value="">Select tool…</option>
   {tools.filter(t=>!filterCat||t.category===filterCat).map(t=><option key={t.id} value={t.id}>{t.name} ({t.category}) {t.free_tier?'· free tier':''} · ₹{t.price_inr_month}/mo</option>)}</select>;

 const stars=(q:number)=>'★★★★★'.slice(0,Math.round(q/20))+'☆☆☆☆☆'.slice(0,5-Math.round(q/20));
 const pricingLabel=(t:Tool)=>t.price_inr_month===0?'100% Free':t.free_tier?'Freemium':'Paid';
 return <div className="aicompare">
  <div className="dir-top"><span className="dir-brand">✦ AI Tool Directory</span><span>Discover</span><span>Categories</span><span>Compare</span><span className="dir-saved">♡ Saved ({saved.length})</span><span className="badge">SIMULATED · M10 · Tool 16</span></div>
  <div className="hero"><h2>Find the right AI tool<br/>for <em>your task</em></h2>
  <p className="sub">Search by task, filter by pricing, compare ratings — chat, image, video, voice, research & automation. Prices/scores approximate for teaching, verify live.{scenario&&<> For <b>{scenario.business.name}</b> ({scenario.business.category}, {scenario.business.city}).</>} {msg&&<b>{msg}</b>}</p>
  <div className="hero-search"><span>⌕</span><input placeholder="What do you want to do? e.g. ad copy, poster, research…" value={query} onChange={e=>{setQuery(e.target.value);setTab('catalogue')}}/><button onClick={()=>setTab('catalogue')}>Search</button></div>
  <div className="trending">Trending:{['ad-copy','poster','research','automation','blog'].map(x=><button key={x} onClick={()=>{setTask(x);setTab('catalogue')}}>{x}</button>)}</div>
  <div className="hero-stats"><span><b>{tools.length}</b> tools</span><span><b>{CATS.length-1}</b> categories</span><span><b>{tools.filter(t=>t.free_tier).length}</b> with free tier</span>{!actual&&<span><b>5</b> student tasks</span>}</div></div>
  <div className="cmp-layout"><div className="cmp-main">

  {tab==='catalogue'&&<><div className="filters">
    {CATS.map(c=><button key={c} className={cat===c?'on':''} onClick={()=>setCat(c)}>{c} <small>{c==='all'?tools.length:tools.filter(t=>t.category===c).length}</small></button>)}
    <select value={task} onChange={e=>setTask(e.target.value)}><option value="">Any task</option>{taskOptions.map(t=><option key={t}>{t}</option>)}</select>
    <label>Max budget ₹/month<input type="number" value={budget} onChange={e=>setBudget(+e.target.value)}/></label>
    <label>Pricing<select value={pricing} onChange={e=>setPricing(e.target.value)}><option value="all">All pricing</option><option value="free">100% Free</option><option value="freemium">Freemium</option><option value="paid">Paid</option></select></label><label>Sort by<select value={sort} onChange={e=>setSort(e.target.value)}><option value="value">Best value</option><option value="quality">Top rated</option><option value="ease">Easiest</option><option value="price">Price low→high</option></select></label><label><span>Free tier only</span><input type="checkbox" checked={freeOnly} onChange={e=>setFreeOnly(e.target.checked)}/></label>
   </div>
   <p className="result-count">{filtered.length} tool{filtered.length!==1?'s':''} found{query?` for “${query}”`:cat!=='all'?` in ${cat}`:''}</p><div className="grid">{filtered.map((t,rank)=><div className="card tool-card" key={t.id}><div className="card-head"><span className="avatar">{t.name.slice(0,2).toUpperCase()}</span><div><h3>{t.name}</h3><div className="cat">{t.category} · #{rank+1}</div></div>
    <button className="save" title="Save tool" onClick={()=>setSaved(s=>s.includes(t.id)?s.filter(x=>x!==t.id):[...s,t.id])}>{saved.includes(t.id)?'♥':'♡'}</button></div>
    <div className="rating"><span className="stars">{stars(t.quality)}</span><b>{(t.quality/20).toFixed(1)}</b><small>· {120+t.value_score*7} saves</small><span className={'pricing '+pricingLabel(t).toLowerCase().replace(/[^a-z]/g,'')}>{pricingLabel(t)}</span></div>
    <p className="bestfor">{t.best_for}</p>
    <p><b>Strength:</b> {t.strengths}<br/><b>Weakness:</b> {t.weakness}</p><Bars t={t}/>
    <div className="tags">{t.tasks.map(x=><span key={x}>{x}</span>)}</div>
    <div className="card-foot"><span className="price">{t.price_inr_month===0?'Free':'₹'+t.price_inr_month}<small>{t.price_inr_month?'/month':''}</small></span><span>Value <b>{t.value_score}</b></span></div>
    <button className={compareIds.includes(t.id)?'primary':''} onClick={()=>setCompareIds(ids=>ids.includes(t.id)?ids.filter(x=>x!==t.id):[...ids.slice(-2),t.id])}>{compareIds.includes(t.id)?'✓ In compare':'＋ Add to compare'}</button>
   </div>)}</div>{!filtered.length&&<p>No tools match. Increase budget or clear filters.</p>}</>}

  {tab==='compare'&&<><div className="row"><label>Same prompt<select value={prompt} onChange={e=>setPrompt(e.target.value)}>
    {actual&&<option value="">Select prompt…</option>}<option value="ad-copy">Ad copy — cotton kurtis</option><option value="poster">Poster with readable text</option>
    <option value="research">Research with sources</option><option value="reel">Reel script + voiceover</option></select></label>
    <span>Selected: {compareIds.join(', ')||'none — add from Catalogue'}</span>
    <button className="primary" onClick={runCompare}>Run side-by-side</button></div>
   {outputs&&<div className="cols" style={{marginTop:14}}>{outputs.outputs.map((o:any)=><div className="card" key={o.tool_id}><h3>{o.tool_name}</h3>
    <p>{o.simulated_output}</p><p>Quality {o.scores.quality} · Ease {o.scores.ease} · Speed {o.scores.speed} · Value {o.scores.value}</p></div>)}</div>}</>}

  {tab==='quiz'&&<><div className="row">
    <label>Category<select value={quiz.category} onChange={e=>setQuiz({...quiz,category:e.target.value})}>{actual&&<option value="">Select…</option>}{CATS.slice(1).map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Task<select value={quiz.task} onChange={e=>setQuiz({...quiz,task:e.target.value})}>{actual&&<option value="">Select…</option>}{taskOptions.map(t=><option key={t}>{t}</option>)}</select></label>
    <label>Budget ₹<input type="number" value={quiz.budget_inr} onChange={e=>setQuiz({...quiz,budget_inr:+e.target.value})}/></label>
    <label>Skill<select value={quiz.skill} onChange={e=>setQuiz({...quiz,skill:e.target.value})}><option>beginner</option><option>intermediate</option><option>advanced</option></select></label>
    <label>Priority<select value={quiz.priority} onChange={e=>setQuiz({...quiz,priority:e.target.value})}><option>quality</option><option>ease</option><option>speed</option><option>value</option></select></label>
    <button className="primary" onClick={runQuiz}>Recommend</button></div>
   <div className="grid" style={{marginTop:14}}>{recs.map((r:any,i:number)=><div className="card" key={r.tool.id}><div className="cat">#{i+1} · match {r.match_score}</div>
    <h3>{r.tool.name}</h3><p>{r.why}</p><Bars t={r.tool}/></div>)}</div></>}

  {!actual&&tab==='tasks'&&<div className="cols">{TASKS.map(t=><div className="card task" key={t.id}><h3>{t.id}. {t.title} · {t.xp} XP</h3><p>{t.brief}</p>
    {t.id<=3&&toolSelect(answers[t.id].tool_id,v=>sel(t.id,'tool_id',v),t.id===1?'chat':t.id===2?'image':'research')}
    {t.id===4&&<><p>Compared: {(answers[4].compared_ids||[]).join(', ')||'run Compare tab first'}</p>
      {toolSelect(answers[4].winner_id,v=>sel(4,'winner_id',v))}
      <textarea placeholder="Justify: quality / value / ease / speed…" value={answers[4].justification} onChange={e=>sel(4,'justification',e.target.value)}/></>}
    {t.id===5&&<>{(['chat','image','automation'] as const).map(c=><label key={c}>{c}{toolSelect(answers[5].stack[c],v=>setAnswers((a:any)=>({...a,5:{...a[5],stack:{...a[5].stack,[c]:v}}})) ,c)}
      <span><input type="checkbox" checked={!!answers[5].free_use[c]} onChange={e=>setAnswers((a:any)=>({...a,5:{...a[5],free_use:{...a[5].free_use,[c]:e.target.checked}}}))}/> Use free tier (₹0)</span></label>)}
      <textarea placeholder="Why this stack fits the clothing brand…" value={answers[5].justification} onChange={e=>sel(5,'justification',e.target.value)}/>
      <div style={{marginTop:8}}><button type="button" disabled={!stackComplete||stackJustification.length<10}
        onClick={()=>{setPresentedKey(stackKey);setMsg('Final stack presented')}}>Present final stack</button>
        {!stackComplete&&<span> Pick chat + image + automation first ({stackIds.length}/3).</span>}
        {stackComplete&&stackJustification.length<10&&<span> Add a short justification first.</span>}
        {stackPresented&&<p className="pass">Final stack presented: {stackIds.map(id=>tools.find(t=>t.id===id)?.name??id).join(' + ')}</p>}</div></>}
    <div style={{marginTop:10}}><button className="primary" onClick={()=>grade(t.id)}>Submit task {t.id}</button></div>
    {results[t.id]&&<div><p className={results[t.id].passed?'pass':'fail'}>{results[t.id].passed?'Passed':'Not yet'} · {results[t.id].score}/100</p>
      <ul>{results[t.id].criteria?.map((c:any,i:number)=><li key={i}>{c.met?'✅':'❌'} {c.criterion} — target {String(c.target)}, got {String(c.achieved)}</li>)}</ul></div>}
   </div>)}</div>}
  </div>
  <aside className="cmp-rail">
    <h3>Workspace</h3>
    <div className="cmp-menu-label">Menu</div>
    <div className="cmp-menu" role="navigation" aria-label="Workspace menu">
      <button type="button" className={tab==='catalogue'?'active':''} aria-current={tab==='catalogue'?'page':undefined} onClick={()=>setTab('catalogue')}>⌂ Discover</button>
      <button type="button" className={tab==='compare'?'active':''} aria-current={tab==='compare'?'page':undefined} onClick={()=>setTab('compare')}>⚖ Compare ({compareIds.length})</button>
      <button type="button" className={tab==='quiz'?'active':''} aria-current={tab==='quiz'?'page':undefined} onClick={()=>setTab('quiz')}>✦ Recommendation Quiz</button>
      {!actual&&<button type="button" className={tab==='tasks'?'active':''} aria-current={tab==='tasks'?'page':undefined} onClick={()=>setTab('tasks')}>🎓 Tasks (5)</button>}
    </div>
    <label>Category<select aria-label="Category" value={cat} onChange={e=>{setCat(e.target.value);setTab('catalogue')}}>
      {CATS.map(c=><option key={c} value={c}>{c} ({c==='all'?tools.length:tools.filter(t=>t.category===c).length})</option>)}
    </select></label>
    <label>Sort by<select aria-label="Sort" value={sort} onChange={e=>setSort(e.target.value)}>
      <option value="value">Best value</option><option value="quality">Top rated</option>
      <option value="ease">Easiest</option><option value="price">Price low→high</option>
    </select></label>
    <div className="rail-stat">♡ Saved <b>{saved.length}</b></div>
    <div className="rail-stat">⚖ In compare <b>{compareIds.length}</b></div>
    <div className="rail-stat">⌂ Showing <b>{filtered.length}</b> tools</div>
    {msg&&<p className="rail-msg">{msg}</p>}
  </aside>
  </div>
 </div>;
}
