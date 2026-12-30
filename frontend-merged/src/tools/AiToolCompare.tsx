import { useEffect, useMemo, useState } from 'react';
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

export default function AiToolCompare(){
 const [tools,setTools]=useState<Tool[]>(FALLBACK); const [tab,setTab]=useState('catalogue');
 const [cat,setCat]=useState('all'); const [task,setTask]=useState(''); const [budget,setBudget]=useState(2000); const [freeOnly,setFreeOnly]=useState(false);
 const [compareIds,setCompareIds]=useState<string[]>(['chatgpt']); const [prompt,setPrompt]=useState('ad-copy'); const [outputs,setOutputs]=useState<any>(null);
 const [quiz,setQuiz]=useState({category:'research',task:'research',budget_inr:0,skill:'beginner',priority:'quality'}); const [recs,setRecs]=useState<any[]>([]);
 const [answers,setAnswers]=useState<any>({1:{},2:{},3:{},4:{compared_ids:[],justification:''},5:{stack:{},free_use:{chat:true,image:true,automation:true},justification:''}});
 const [results,setResults]=useState<any>({}); const [msg,setMsg]=useState('');
 useEffect(()=>{api('/simulators/aicompare/scenario/').then(d=>{if(d.tools?.length)setTools(d.tools)}).catch(()=>{})},[]);
 const filtered=useMemo(()=>tools.filter(t=>(cat==='all'||t.category===cat)&&(!task||t.tasks.includes(task))&&(!freeOnly||t.free_tier)&&(t.free_tier||t.price_inr_month<=budget)).sort((a,b)=>b.value_score-a.value_score),[tools,cat,task,budget,freeOnly]);
 const taskOptions=[...new Set(tools.flatMap(t=>t.tasks))].sort();
 async function runQuiz(){try{const d=await post('/simulators/aicompare/recommend/',quiz);setRecs(d.recommendations)}catch{setRecs(tools.filter(t=>t.category===quiz.category).slice(0,3).map(t=>({tool:t,match_score:t.value_score,why:t.strengths})))}}
 async function runCompare(){try{setOutputs(await post('/simulators/aicompare/compare/',{tool_ids:compareIds,prompt_key:prompt}))}catch{setOutputs({outputs:compareIds.map(id=>{const t=tools.find(x=>x.id===id)!;return{tool_id:id,tool_name:t.name,simulated_output:`[${t.name} simulated] ${t.strengths}`,scores:{quality:t.quality,ease:t.ease,speed:t.speed,value:t.value_score}}})})}
   setAnswers((a:any)=>({...a,4:{...a[4],compared_ids:compareIds}}));}
 async function grade(id:number){try{const r=await post('/simulators/aicompare/tasks/grade/',{task_id:id,workspace:{answers:answers[id]},attempt_id:Date.now()+''});setResults((x:any)=>({...x,[id]:r}));setMsg(r.passed?`Task ${id} passed +${r.xp} XP`:`Task ${id}: ${r.score}/100 — check criteria`)}
   catch(e:any){setMsg(e.message||'Backend not wired yet — parent must add AICOMPARE_URLPATTERNS')}}
 const sel=(id:number,key:string,val:any)=>setAnswers((a:any)=>({...a,[id]:{...a[id],[key]:val}}));
 const toolSelect=(value:string,onChange:(v:string)=>void,filterCat?:string)=>
   <select value={value||''} onChange={e=>onChange(e.target.value)}><option value="">Select tool…</option>
   {tools.filter(t=>!filterCat||t.category===filterCat).map(t=><option key={t.id} value={t.id}>{t.name} ({t.category}) {t.free_tier?'· free tier':''} · ₹{t.price_inr_month}/mo</option>)}</select>;

 return <div className="aicompare">
  <span className="badge">SIMULATED · Module 10 · Tool 16</span>
  <h2>AI Tool Comparison Workspace</h2>
  <p className="sub">Compare chat, image, video, voice, research and automation tools by features, pricing, strengths and India fit. Prices/scores are approximate for teaching — verify live before buying. {msg&&<b>{msg}</b>}</p>
  <div className="tabs">{['catalogue','compare','quiz','tasks'].map(x=><button key={x} className={tab===x?'on':''} onClick={()=>setTab(x)}>{x==='quiz'?'Recommendation Quiz':x[0].toUpperCase()+x.slice(1)}</button>)}</div>

  {tab==='catalogue'&&<><div className="filters">
    {CATS.map(c=><button key={c} className={cat===c?'on':''} onClick={()=>setCat(c)}>{c}</button>)}
    <select value={task} onChange={e=>setTask(e.target.value)}><option value="">Any task</option>{taskOptions.map(t=><option key={t}>{t}</option>)}</select>
    <label>Max budget ₹/month<input type="number" value={budget} onChange={e=>setBudget(+e.target.value)}/></label>
    <label><span>Free tier only</span><input type="checkbox" checked={freeOnly} onChange={e=>setFreeOnly(e.target.checked)}/></label>
   </div>
   <div className="grid">{filtered.map(t=><div className="card" key={t.id}><div className="cat">{t.category}</div><h3>{t.name}</h3>
    <div className="price">₹{t.price_inr_month}<small>/month</small> {t.free_tier&&<span className="free">Free tier</span>}</div>
    <p><b>Best for:</b> {t.best_for}<br/><b>Strength:</b> {t.strengths}<br/><b>Weakness:</b> {t.weakness}</p><Bars t={t}/>
    <p>Value score <b>{t.value_score}</b> · Tasks: {t.tasks.join(', ')}</p>
    <button onClick={()=>setCompareIds(ids=>ids.includes(t.id)?ids.filter(x=>x!==t.id):[...ids.slice(-2),t.id])}>{compareIds.includes(t.id)?'Remove from compare':'Add to compare'}</button>
   </div>)}</div>{!filtered.length&&<p>No tools match. Increase budget or clear filters.</p>}</>}

  {tab==='compare'&&<><div className="row"><label>Same prompt<select value={prompt} onChange={e=>setPrompt(e.target.value)}>
    <option value="ad-copy">Ad copy — cotton kurtis</option><option value="poster">Poster with readable text</option>
    <option value="research">Research with sources</option><option value="reel">Reel script + voiceover</option></select></label>
    <span>Selected: {compareIds.join(', ')||'none — add from Catalogue'}</span>
    <button className="primary" onClick={runCompare}>Run side-by-side</button></div>
   {outputs&&<div className="cols" style={{marginTop:14}}>{outputs.outputs.map((o:any)=><div className="card" key={o.tool_id}><h3>{o.tool_name}</h3>
    <p>{o.simulated_output}</p><p>Quality {o.scores.quality} · Ease {o.scores.ease} · Speed {o.scores.speed} · Value {o.scores.value}</p></div>)}</div>}</>}

  {tab==='quiz'&&<><div className="row">
    <label>Category<select value={quiz.category} onChange={e=>setQuiz({...quiz,category:e.target.value})}>{CATS.slice(1).map(c=><option key={c}>{c}</option>)}</select></label>
    <label>Task<select value={quiz.task} onChange={e=>setQuiz({...quiz,task:e.target.value})}>{taskOptions.map(t=><option key={t}>{t}</option>)}</select></label>
    <label>Budget ₹<input type="number" value={quiz.budget_inr} onChange={e=>setQuiz({...quiz,budget_inr:+e.target.value})}/></label>
    <label>Skill<select value={quiz.skill} onChange={e=>setQuiz({...quiz,skill:e.target.value})}><option>beginner</option><option>intermediate</option><option>advanced</option></select></label>
    <label>Priority<select value={quiz.priority} onChange={e=>setQuiz({...quiz,priority:e.target.value})}><option>quality</option><option>ease</option><option>speed</option><option>value</option></select></label>
    <button className="primary" onClick={runQuiz}>Recommend</button></div>
   <div className="grid" style={{marginTop:14}}>{recs.map((r:any,i:number)=><div className="card" key={r.tool.id}><div className="cat">#{i+1} · match {r.match_score}</div>
    <h3>{r.tool.name}</h3><p>{r.why}</p><Bars t={r.tool}/></div>)}</div></>}

  {tab==='tasks'&&<div className="cols">{TASKS.map(t=><div className="card task" key={t.id}><h3>{t.id}. {t.title} · {t.xp} XP</h3><p>{t.brief}</p>
    {t.id<=3&&toolSelect(answers[t.id].tool_id,v=>sel(t.id,'tool_id',v),t.id===1?'chat':t.id===2?'image':'research')}
    {t.id===4&&<><p>Compared: {(answers[4].compared_ids||[]).join(', ')||'run Compare tab first'}</p>
      {toolSelect(answers[4].winner_id,v=>sel(4,'winner_id',v))}
      <textarea placeholder="Justify: quality / value / ease / speed…" value={answers[4].justification} onChange={e=>sel(4,'justification',e.target.value)}/></>}
    {t.id===5&&<>{(['chat','image','automation'] as const).map(c=><label key={c}>{c}{toolSelect(answers[5].stack[c],v=>setAnswers((a:any)=>({...a,5:{...a[5],stack:{...a[5].stack,[c]:v}}})) ,c)}
      <span><input type="checkbox" checked={!!answers[5].free_use[c]} onChange={e=>setAnswers((a:any)=>({...a,5:{...a[5],free_use:{...a[5].free_use,[c]:e.target.checked}}}))}/> Use free tier (₹0)</span></label>)}
      <textarea placeholder="Why this stack fits the clothing brand…" value={answers[5].justification} onChange={e=>sel(5,'justification',e.target.value)}/></>}
    <div style={{marginTop:10}}><button className="primary" onClick={()=>grade(t.id)}>Submit task {t.id}</button></div>
    {results[t.id]&&<div><p className={results[t.id].passed?'pass':'fail'}>{results[t.id].passed?'Passed':'Not yet'} · {results[t.id].score}/100</p>
      <ul>{results[t.id].criteria?.map((c:any,i:number)=><li key={i}>{c.met?'✅':'❌'} {c.criterion} — target {String(c.target)}, got {String(c.achieved)}</li>)}</ul></div>}
   </div>)}</div>}
 </div>;
}
