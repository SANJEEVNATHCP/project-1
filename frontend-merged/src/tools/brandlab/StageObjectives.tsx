import {useEffect,useMemo,useRef,useState} from 'react';import './stages.css';
import type {BusinessProfile,ObjectiveKpi,Persona} from './types';export type ObjectiveData=ObjectiveKpi;
export default function StageObjectives({business,persona,value,onChange,onComplete}:{business?:BusinessProfile;persona?:Persona|null;value?:ObjectiveKpi|null;onChange?:(d:ObjectiveData)=>void;onComplete?:(d:ObjectiveData)=>void}){
 const parseKpi=(k:{name:string;target:number})=>{const m=k.name.match(/^(.*?)(?:\s*\((.+)\))?$/);return{name:m?.[1]||k.name,target:k.target,unit:m?.[2]||''}};
 const [objective,setObjective]=useState(value?.objective?.replace(/\s+—\s+.*$/,'')||'');
 const [audience,setAudience]=useState(value?.audience||'');
 const [target,setTarget]=useState(value?.target||0);const [unit,setUnit]=useState('');const [days,setDays]=useState(value?.periodDays||0);
 const [kpis,setKpis]=useState(value?.kpis?.length?value.kpis.map(parseKpi):[{name:'',target:0,unit:''},{name:'',target:0,unit:''}]);
 const [saved,setSaved]=useState(false);
 const data=useMemo<ObjectiveKpi>(()=>({objective:`${objective} — ${target} ${unit}`,audience,target,periodDays:days,kpis:kpis.map(k=>({name:k.unit?`${k.name} (${k.unit})`:k.name,target:k.target}))}),[objective,audience,target,unit,days,kpis]);
 const valid=!!(objective.trim()&&audience.trim()&&target>0&&days>0&&kpis.length>=2&&kpis.every(k=>k.name.trim()&&k.target>0));
 const last=useRef('');
 useEffect(()=>{const j=JSON.stringify(data);if(j!==last.current){last.current=j;onChange?.(data)}},[data,onChange]);
 return <div className="bl-stage" data-guide="brandlab-objectives" data-guide-label="Set your marketing goals"><h2>🎯 Step 5 · Marketing Objectives & KPI Configuration</h2><p>{business?.name||'Your business'}{persona?` · Persona: ${persona.name}`:''} · Make it measurable.</p>
 <div className="bl-card"><label>Marketing objective<input placeholder="e.g. Generate customer enquiries" data-guide="objective-text" data-guide-label="What do you want to achieve?" value={objective} onChange={e=>setObjective(e.target.value)}/></label>
 <label>Target audience<input placeholder={persona?`e.g. ${persona.name}, ${persona.ageGroup}, ${persona.location}`:'e.g. Customers in Coimbatore'} data-guide="objective-audience" data-guide-label="Who is this goal for?" value={audience} onChange={e=>setAudience(e.target.value)}/></label>
 <div className="bl-grid"><label>Measurable target<input data-guide="objective-target" data-guide-label="Set a number you can measure" type="number" value={target} onChange={e=>setTarget(+e.target.value)}/></label>
 <label>Unit<input placeholder="e.g. enquiries" value={unit} onChange={e=>setUnit(e.target.value)}/></label>
 <label>Completion period (days)<input data-guide="objective-period" data-guide-label="In how many days?" type="number" value={days} onChange={e=>setDays(+e.target.value)}/></label></div>
 <div className="bl-hint"><b>Objective:</b> {objective} — {target} {unit} within {days} days, for {audience}.</div></div>
 <div className="bl-card" data-guide="objective-kpis" data-guide-label="Add at least 2 KPIs to track your goal"><h3>KPIs (minimum 2)</h3>{kpis.map((k,i)=><div className="bl-kpi" key={i}>
 <label>KPI name<input placeholder="e.g. Number of enquiries" value={k.name} onChange={e=>setKpis(kpis.map((x,j)=>j===i?{...x,name:e.target.value}:x))}/></label>
 <label>Target<input type="number" value={k.target} onChange={e=>setKpis(kpis.map((x,j)=>j===i?{...x,target:+e.target.value}:x))}/></label>
 <label>Unit<input value={k.unit} onChange={e=>setKpis(kpis.map((x,j)=>j===i?{...x,unit:e.target.value}:x))}/></label>
 <button className="bl-btn alt" onClick={()=>setKpis(kpis.filter((_,j)=>j!==i))}>✕</button></div>)}
 <button className="bl-btn alt" data-guide="objective-add-kpi" data-guide-label="Add another KPI" onClick={()=>setKpis([...kpis,{name:'',target:0,unit:''}])}>+ Add KPI</button>
 {!valid&&<p className="bl-hint">Hint: Complete objective, audience, positive target/period and at least 2 KPIs with targets.</p>}
 <button className="bl-btn" data-guide="objective-save" data-guide-label="Save goals and see your assessment" disabled={!valid} onClick={()=>{setSaved(true);onComplete?.(data)}}>Save objective & KPIs → Assessment</button>
 {saved&&<p>✅ Saved. Ready for assessment.</p>}</div></div>}
