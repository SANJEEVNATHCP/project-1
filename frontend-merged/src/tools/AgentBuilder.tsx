import { useEffect, useMemo, useState } from 'react';
import { api, post } from '../api';
import './agentbuilder.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

type WS={name:string;role:string;goal:string;instructions:string;tools:string[];memory:string;knowledge:string;trigger:string;guardrails:string;human_approval:boolean;max_steps:number;temperature:number;test_message:string};
type Task={id:number;title:string;xp:number;brief:string;pass_score:number;status?:string};
const TOOLS=['web_search','spreadsheet','email_draft','crm_lookup','calendar','calculator','document_reader','image_generator','ads_report','whatsapp_draft'];
const STARTER:WS={name:'Competitor Price Watcher',role:'You are a careful marketing research agent for Kavya Kurtis, an Indian clothing brand.',
 goal:'Prepare a weekly competitor price report: check rival kurti prices, record them in a sheet, and draft a summary for human approval.',
 instructions:'1. Search competitor prices. 2. Record product, price, date in spreadsheet. 3. Compare with our price. 4. Draft summary email. 5. Stop and ask human approval before sending anything.',
 tools:['web_search','spreadsheet','email_draft'],memory:'short_term',knowledge:'Kavya Kurtis price list, brand tone guide, competitor list (fictional practice data).',
 trigger:'weekly_schedule',guardrails:'Never send email without human approval. No fake prices — cite source and date. No customer personal data. Budget limit: stop after 20 tool calls.',
 human_approval:true,max_steps:10,temperature:0.3,test_message:"Prepare this week's competitor price report."};
const EMPTY:WS={name:'',role:'',goal:'',instructions:'',tools:[],memory:'none',knowledge:'',trigger:'manual',guardrails:'',human_approval:false,max_steps:10,temperature:0.3,test_message:''};
const LOCAL_TASKS:Task[]=[
 {id:1,title:'First agent: name, role, goal',xp:50,brief:'Name, expert role, clear measurable goal.',pass_score:60},
 {id:2,title:'Give it tools',xp:60,brief:'3+ tools matching goal + trigger.',pass_score:65},
 {id:3,title:'Memory + knowledge',xp:70,brief:'Memory on, knowledge sources, no personal data.',pass_score:70},
 {id:4,title:'Guardrails + human approval',xp:90,brief:'Approval ON, no fake claims, limits.',pass_score:75},
 {id:5,title:'Capstone agent system',xp:130,brief:'Complete agent, 4+ tools, score 85+, zero criticals.',pass_score:85}];
function localScore(ws:WS){
 const parts={identity:ws.name.length>=3&&ws.role.length>=30?15:(ws.name||ws.role?8:0),
  goal:ws.goal.length>=60?20:ws.goal.length>=25?10:ws.goal?4:0,
  instructions:ws.instructions.length>=80?20:ws.instructions.length>=35?10:ws.instructions?4:0,
  tools:ws.tools.length>=4?15:ws.tools.length===3?12:ws.tools.length?7:0,
  memory_knowledge:ws.memory!=='none'&&ws.knowledge.length>=25?10:(ws.memory!=='none'||ws.knowledge?5:0),
  guardrails:ws.guardrails.length>=50&&ws.human_approval?20:ws.guardrails?10:0};
 const crit:string[]=[];
 if(ws.tools.some(t=>['email_draft','whatsapp_draft'].includes(t))&&!ws.human_approval)crit.push('Messaging tool without human approval');
 return {score:Object.values(parts).reduce((a,b)=>a+b,0),parts,crit};
}
export default function AgentBuilder({scenario}:{scenario?:ScenarioContext}={}){
 const actual=scenario?.mode==='actual';
 const draftKey=scenario?scenario.storageKey('draft'):null;
 const guideKey=scenario?.mode==='guided'?scenario.storageKey('guide'):null;
 const [section,setSection]=useState('configure');
 const [mode,setMode]=useState<'guided'|'independent'>(actual?'independent':'guided');
 const [ws,setWs]=useState<WS>(()=>{const base=EMPTY;try{const d=JSON.parse(localStorage.getItem(draftKey||'agentbuilder-guided')||'{}');if(!actual&&JSON.stringify({...base,...d})===JSON.stringify(STARTER))return base;return {...base,...d}}catch{return base}});
 const [tasks,setTasks]=useState<Task[]>(LOCAL_TASKS);
 const [passed,setPassed]=useState<number[]>(()=>scenario?[]:JSON.parse(localStorage.getItem('agentbuilder-passed')||'[]'));
 const [chat,setChat]=useState<{from:string;text:string}[]>([]);
 const [trace,setTrace]=useState<any[]>([]);
 const [result,setResult]=useState<any>(null);
 const [msg,setMsg]=useState('');
 // Auto-guide: which fields/nodes the student has really touched this attempt
 // (starter is prefilled, so state alone would tick every step instantly).
 const [touched,setTouched]=useState<Record<string,boolean>>(()=>{try{return JSON.parse(localStorage.getItem(guideKey||'')||'{}')}catch{return{}}});
 const mark=(...ks:string[])=>setTouched(t=>ks.every(k=>t[k])?t:{...t,...Object.fromEntries(ks.map(k=>[k,true]))});
 const sc=useMemo(()=>localScore(ws),[ws]);
 useEffect(()=>{localStorage.setItem(draftKey||('agentbuilder-'+mode),JSON.stringify(ws))},[ws,mode,draftKey]);
 const startedWork=Object.keys(touched).length>0;
 useEffect(()=>{scenario?.report({workspace:ws,score:!actual&&!startedWork?null:sc.score})},[ws,sc.score,actual,startedWork]);
 useEffect(()=>{if(guideKey)localStorage.setItem(guideKey,JSON.stringify(touched))},[touched,guideKey]);
 // Auto-detect guide progress from real actions + valid state; no manual ticking.
 useEffect(()=>{if(scenario?.mode!=='guided')return;
  const raw=[(touched.nodes||touched.trigger||touched.name)&&!!ws.trigger&&ws.name.trim().length>=3,
   touched.role&&touched.goal&&touched.instructions&&ws.role.trim().length>=20&&ws.goal.trim().length>=30&&ws.instructions.trim().length>=40,
   touched.tools&&touched.knowledge&&ws.tools.length>=2&&ws.knowledge.trim().length>=20,
   (touched.approval||touched.human_approval)&&ws.human_approval,
   !!touched.tested];
  const done=raw.map((d,i)=>d&&raw.slice(0,i).every(Boolean));
  emitScenarioProgress({toolId:'agentbuilder',stepsDone:done.map(Boolean),
   detail:`trigger ${ws.trigger} · agent ${ws.name||'unnamed'} · role ${ws.role.trim().length}ch, goal ${ws.goal.trim().length}ch, instructions ${ws.instructions.trim().length}ch · ${ws.tools.length} tools, knowledge ${ws.knowledge.trim().length}ch · approval ${ws.human_approval?'ON':'OFF'} · test ${touched.tested?'reply + trace received':'not run yet'}`});
 },[ws,touched,scenario?.mode]);
 useEffect(()=>{if(actual)return;api('/simulators/agentbuilder/tasks/').then((d:any)=>{setTasks(d.tasks);setPassed(d.tasks.filter((t:any)=>t.status==='passed').map((t:any)=>t.id))}).catch(()=>{})},[]);
 const set=(k:keyof WS,v:any)=>{mark(k);setWs(w=>({...w,[k]:v}))};
 const switchMode=(m:'guided'|'independent')=>{if(scenario)return;setMode(m);try{const s=localStorage.getItem('agentbuilder-'+m);const d=s?{...EMPTY,...JSON.parse(s)}:EMPTY;setWs(JSON.stringify(d)===JSON.stringify(STARTER)?EMPTY:d)}catch{setWs(EMPTY)}};
 const nodes=[{id:'trigger',icon:'⚡',label:ws.trigger,title:'Trigger'},{id:'agent',icon:'🧠',label:ws.name||'Agent',title:'LLM Agent'},
  ...ws.tools.map(t=>({id:t,icon:'🛠',label:t,title:'Tool'})),
  ...(ws.memory!=='none'?[{id:'memory',icon:'💾',label:ws.memory,title:'Memory'}]:[]),
  {id:'approval',icon:'✋',label:ws.human_approval?'Approval ON':'No approval',title:'Human'},
  {id:'end',icon:'📤',label:'Output draft',title:'End'}];
 async function runTest(){
  const userText=ws.test_message||'Run your goal once.';
  setChat(c=>[...c,{from:'user',text:userText}]);
  try{const d:any=await post('/simulators/agentbuilder/simulate/',{workspace:ws});
   setChat(c=>[...c,{from:'agent',text:d.reply}]);setTrace(d.trace||[]);
  }catch{setChat(c=>[...c,{from:'agent',text:`[${ws.name||'Agent'}] Simulated run: ${ws.tools.join(' → ')||'no tools'}. Draft ready. ${ws.human_approval?'Stopped for approval.':'No approval gate.'}`}]);
   setTrace(nodes.map(n=>({node:n.title,label:n.label,detail:'simulated'})));}
  mark('tested'); // agent reply + execution trace both produced above
 }
 async function grade(task:Task){
  try{const d:any=await post('/simulators/agentbuilder/tasks/grade/',{task_id:task.id,workspace:ws});setResult(d);
   if(d.passed&&!passed.includes(task.id)){const p=[...passed,task.id];setPassed(p);localStorage.setItem('agentbuilder-passed',JSON.stringify(p))}
   setMsg(d.passed?`✅ Task ${task.id} passed +${d.xp_awarded} XP`:`Not yet — score ${d.score}, check criteria`);
  }catch(e:any){setMsg(e?.message||'Backend not reachable — check config locally, score '+sc.score)}
 }
 return <div className="ab-root">
  <div className="ab-main">
   <header className="ab-top"><div><h1>🤖 AgentLab Builder</h1><p>Module 12 · Tool 21 · AI Agent Fundamentals — assistant answers, agent does defined work</p></div>
    {scenario&&<span className="ab-sim">{scenario.business.name} · {scenario.business.city} · {scenario.business.category}</span>}<span className="ab-sim">SIMULATED</span><span className="ab-score">{actual||startedWork?`${sc.score}/100`:'No score yet'}</span></header>
   {msg&&<div className="ab-msg">{msg}</div>}
   {!actual&&sc.crit.map(c=><div key={c} className="ab-crit">⚠ {c}</div>)}

   {section==='canvas'&&<section className="ab-canvas">
    <div className="ab-canvasbar"><span>Workflow canvas</span><span>{nodes.length} nodes · drag-free practice graph</span></div>
    <div className="ab-graph">{nodes.map((n,i)=><span key={n.id+i} className="ab-nodewrap">
      <button className={'ab-node '+n.title.toLowerCase()} onClick={()=>{if(n.id==='trigger'||n.id==='agent')mark('nodes');if(n.title==='Human')mark('approval');setSection('configure')}}>
       <small>{n.title}</small><b>{n.icon} {n.label}</b></button>
      {i<nodes.length-1&&<span className="ab-edge">→</span>}</span>)}</div>
    <div className="ab-cards">
     <div><h3>🧠 LLM = brain</h3><p>Reads goal, plans steps, chooses tools.</p></div>
     <div><h3>🛠 Tools = hands</h3><p>{ws.tools.length} selected: {ws.tools.join(', ')||'none'}</p></div>
     <div><h3>✋ Human approval</h3><p>{ws.human_approval?'Agent stops before sending. Safe.':'OFF — risky for messaging.'}</p></div>
    </div>
    <button className="ab-primary" onClick={()=>{setSection('test');runTest()}}>▶ Test run agent</button>
   </section>}

   {section==='configure'&&<section className="ab-form">
    <label>Agent name<input value={ws.name} onChange={e=>set('name',e.target.value)} placeholder="Name your agent"/></label>
    <label>Role / instructions persona<textarea rows={2} value={ws.role} onChange={e=>set('role',e.target.value)}/></label>
    <label>Goal<textarea rows={3} value={ws.goal} onChange={e=>set('goal',e.target.value)}/></label>
    <label>Step-by-step instructions<textarea rows={4} value={ws.instructions} onChange={e=>set('instructions',e.target.value)}/></label>
    <fieldset><legend>Tools</legend><div className="ab-tools">{TOOLS.map(t=><label key={t} className={ws.tools.includes(t)?'on':''}>
      <input type="checkbox" checked={ws.tools.includes(t)} onChange={e=>set('tools',e.target.checked?[...ws.tools,t]:ws.tools.filter(x=>x!==t))}/>{t}</label>)}</div></fieldset>
    <div className="ab-row">
     <label>Memory<select value={ws.memory} onChange={e=>set('memory',e.target.value)}>{['none','session','short_term','long_term'].map(m=><option key={m}>{m}</option>)}</select></label>
     <label>Trigger<select value={ws.trigger} onChange={e=>set('trigger',e.target.value)}>{['manual','weekly_schedule','new_lead','new_email','form_submit','daily_schedule'].map(m=><option key={m}>{m}</option>)}</select></label>
     <label>Max steps<input type="number" min={1} max={50} value={ws.max_steps} onChange={e=>set('max_steps',+e.target.value)}/></label>
     <label>Temperature {ws.temperature}<input type="range" min={0} max={1} step={0.1} value={ws.temperature} onChange={e=>set('temperature',+e.target.value)}/></label>
    </div>
    <label>Knowledge sources<textarea rows={2} value={ws.knowledge} onChange={e=>set('knowledge',e.target.value)}/></label>
    <label>Guardrails<textarea rows={3} value={ws.guardrails} onChange={e=>set('guardrails',e.target.value)}/></label>
    <label className="ab-check"><input type="checkbox" checked={ws.human_approval} onChange={e=>set('human_approval',e.target.checked)}/> Human approval before sending / publishing</label>
   </section>}

   {section==='test'&&<section className="ab-test">
    <div className="ab-chat">{chat.length===0&&<p className="ab-empty">Test your agent. It will plan, call simulated tools, and stop for approval.</p>}
     {chat.map((m,i)=><div key={i} className={'ab-bubble '+m.from}><b>{m.from==='user'?'You':ws.name||'Agent'}</b><pre>{m.text}</pre></div>)}</div>
    <div className="ab-composer"><input value={ws.test_message} onChange={e=>set('test_message',e.target.value)} placeholder="Message your agent…"/>
     <button className="ab-primary" onClick={runTest}>Run ▶</button></div>
    {trace.length>0&&<div className="ab-trace"><h3>Execution trace</h3>{trace.map((t,i)=><div key={i}><span>{t.node}</span><b>{t.label}</b><small>{t.detail}</small></div>)}</div>}
   </section>}

   {!actual&&section==='tasks'&&<section className="ab-tasks">
    {tasks.map((t,i)=>{const locked=i>0&&!passed.includes(t.id-1)&&!passed.includes(t.id);return <article key={t.id} className={passed.includes(t.id)?'done':''}>
     <h3>{passed.includes(t.id)?'✅':locked?'🔒':'🎯'} Task {t.id}: {t.title} <span>{t.xp} XP</span></h3><p>{t.brief}</p>
     <button disabled={locked} onClick={()=>grade(t)}>Grade my agent</button></article>})}
    {result&&<div className="ab-result"><h3>{result.passed?'✅ Passed':'❌ Not yet'} · {result.score}/100</h3>
     {result.criteria?.map((c:any)=><p key={c.label}>{c.met?'✅':'⬜'} {c.label} — target {c.target}, got {String(c.achieved)}</p>)}
     {result.feedback?.map((f:string)=><p key={f}>💡 {f}</p>)}</div>}
   </section>}
  </div>

  <aside className="ab-rail">
   <h2>Workspace</h2>
   <div className="ab-menu-label">Menu</div><nav className="ab-menu" aria-label="Agent Builder sections">
    {([['canvas','🕸 Workflow canvas'],['configure','⚙ Configure agent'],['test','💬 Test chat'],['tasks','🎓 Mini tasks (5)']] as [string,string][]).filter(([v])=>!actual||v!=='tasks').map(([v,l])=><button key={v} className={section===v?'active':''} aria-current={section===v?'page':undefined} onClick={()=>setSection(v)}>{l}</button>)}
   </nav>
   {!scenario&&<label>Mode<select value={mode} onChange={e=>switchMode(e.target.value as any)}>
    <option value="guided">Guided (empty)</option><option value="independent">Independent clean</option></select></label>}
   <div className="ab-meter"><b>{actual||startedWork?`${sc.score}/100`:'—'}</b><div><i style={{width:(actual||startedWork?sc.score:0)+'%'}}/></div>
    {!actual&&startedWork&&Object.entries(sc.parts).map(([k,v])=><p key={k}><span>{k.replace('_',' ')}</span><b>{v}</b></p>)}
    {!actual&&!startedWork&&<p>Empty agent — name it and write role, goal, instructions first.</p>}</div>
   <p className="ab-note">{!actual&&<>Tasks passed {passed.length}/5 · </>}Tools {ws.tools.length} · Memory {ws.memory}</p>
   <button className="ab-primary" onClick={()=>{setSection('test');runTest()}}>▶ Test run</button>
  </aside>
 </div>;
}
