import {useEffect,useMemo,useRef,useState} from 'react';import './stages.css';
import type {BusinessProfile,SurveyQuestion,SurveyResponse} from './types';
export type SurveyData={title:string;questions:SurveyQuestion[];previewed:boolean;published:boolean;responses:SurveyResponse[];insights:string[]};
const DEFAULT_QS:SurveyQuestion[]=[
 {id:'1',type:'multiple',text:'What do you prefer most? (customer preferences)',options:['Quality','Price','Design','Fast delivery']},
 {id:'2',type:'multiple',text:'What is your budget range? (budget price)',options:['Under ₹500','₹500–₹1,000','₹1,000–₹2,000','Above ₹2,000']},
 {id:'3',type:'multiple',text:'Which product or service would you buy next?',options:['Core product','Premium product','Festival / special','Daily essentials']},
 {id:'4',type:'rating',text:'How satisfied are you with current options?',options:[]},
 {id:'5',type:'short',text:'What problem should we solve for you? What do you expect?',options:[]}];
const NAMES=['Priya','Arun','Divya','Karthik','Meena','Rahul','Sneha','Vijay','Anitha','Manoj','Kavitha','Deepak'];
export default function StageSurvey({business,value,onChange,onComplete}:{business?:BusinessProfile;value?:SurveyData|null;onChange?:(d:SurveyData)=>void;onComplete?:(d:SurveyData)=>void}){
 const [tab,setTab]=useState<'build'|'preview'|'responses'|'analysis'>('build');
 const [title,setTitle]=useState(value?.title||`${business?.name||'Kavya Clothing'} Customer Survey`);
 const [qs,setQs]=useState<SurveyQuestion[]>(value?.questions?.length?value.questions:DEFAULT_QS);
 const [previewed,setPreviewed]=useState(!!value?.previewed);
 const [published,setPublished]=useState(!!value?.published);
 const [insights,setInsights]=useState<string[]>(value?.insights?.length?[...value.insights,'','','','',''].slice(0,5):['','','','','']);
 const responses=useMemo<SurveyResponse[]>(()=>published?NAMES.map((name,i)=>({id:String(i+1),answers:{name,preference:['Quality','Design','Price','Quality'][i%4],budget:['₹500–₹1,000','₹1,000–₹2,000','Under ₹500','₹500–₹1,000'][i%4],product:['Core product','Premium product','Daily essentials','Core product'][i%4],rating:String(3+(i%3)),problem:['Sizes not available','Delivery is slow','Price is high','Need more designs'][i%4],expectation:['Good quality at fair price','Easy WhatsApp ordering','New designs every week','Fast delivery'][i%4]}})):[],[published]);
 const data=useMemo<SurveyData>(()=>({title,questions:qs,previewed,published,responses,insights}),[title,qs,previewed,published,responses,insights]);
 const last=useRef('');
 useEffect(()=>{const j=JSON.stringify(data);if(j!==last.current){last.current=j;onChange?.(data)}},[data,onChange]);
 const add=(type:SurveyQuestion['type'])=>setQs([...qs,{id:String(Date.now()),type,text:'',options:type==='multiple'?['Option 1','Option 2']:[]}]);
 const count=(key:string)=>responses.reduce((a:any,r:any)=>(a[r.answers[key]]=(a[r.answers[key]]||0)+1,a),{});
 const Chart=({label,obj}:{label:string;obj:any})=><div className="bl-card"><h3>{label}</h3>{Object.entries(obj).map(([k,v]:any)=><div key={k}><small>{k} — {v}</small><div className="bl-bar"><i style={{width:`${responses.length?v/responses.length*100:0}%`}}/></div></div>)}</div>;
 const openTab=(t:typeof tab)=>{setTab(t);if(t==='preview')setPreviewed(true)};
 return <div className="bl-stage" data-guide="brandlab-survey" data-guide-label="Create your customer survey"><h2>📋 Step 3 · Google Forms Simulation — Customer Research</h2><p>SIMULATED · Create, preview, publish and analyse responses for <b>{business?.name||'your business'}</b>.</p>
 <div className="bl-tabs">{(['build','preview','responses','analysis'] as const).map(t=><button key={t} data-guide={`survey-tab-${t}`} data-guide-label={t==='build'?'Build your survey questions':t==='preview'?'Preview your survey':t==='responses'?'See customer responses':'Find insights from responses'} className={tab===t?'on':''} onClick={()=>openTab(t)}>{t==='responses'?`Responses (${responses.length})`:t[0].toUpperCase()+t.slice(1)}</button>)}</div>
 {tab==='build'&&<><div className="bl-card" style={{borderTop:'10px solid #673ab7'}}><label>Form title<input data-guide="survey-title" data-guide-label="Give your survey a title" value={title} onChange={e=>setTitle(e.target.value)}/></label></div>
 {qs.map((q,i)=><div className="bl-card" key={q.id} data-guide={i===0?'survey-question-first':'survey-question'} data-guide-label="Edit this survey question"><b>Question {i+1} · {q.type.toUpperCase()}</b><input placeholder="Question text" value={q.text} onChange={e=>setQs(qs.map(x=>x.id===q.id?{...x,text:e.target.value}:x))}/>
 {q.type==='multiple'&&q.options.map((o,j)=><input key={j} value={o} onChange={e=>setQs(qs.map(x=>x.id===q.id?{...x,options:x.options.map((y,k)=>k===j?e.target.value:y)}:x))}/>)}
 {q.type==='rating'&&<p>☆ ☆ ☆ ☆ ☆ (1–5)</p>}{q.type==='short'&&<input disabled placeholder="Short answer text"/>}
 <button className="bl-btn alt" onClick={()=>setQs(qs.filter(x=>x.id!==q.id))}>Delete</button></div>)}
 <button className="bl-btn alt" data-guide="survey-add-multiple" data-guide-label="Add a multiple-choice question" onClick={()=>add('multiple')}>+ Multiple choice</button><button className="bl-btn alt" data-guide="survey-add-short" data-guide-label="Add a short-answer question" onClick={()=>add('short')}>+ Short answer</button><button className="bl-btn alt" data-guide="survey-add-rating" data-guide-label="Add a rating question" onClick={()=>add('rating')}>+ Rating</button>
 <button className="bl-btn" data-guide="survey-publish" data-guide-label="Publish the survey to get customer responses" onClick={()=>{setPublished(true);setTab('responses')}}>Publish simulated survey</button>
 {qs.length<5&&<p className="bl-hint">Hint: Add at least 5 questions covering preference, budget, product, satisfaction, problem and expectation.</p>}
 {!previewed&&<p className="bl-hint">Hint: Open Preview before publishing to check the survey.</p>}</>}
 {tab==='preview'&&<div className="bl-card" style={{borderTop:'10px solid #673ab7'}}><h3>{title}</h3>{qs.map(q=><div key={q.id}><p><b>{q.text||'Untitled question'}</b></p>{q.type==='multiple'&&q.options.map(o=><label key={o} style={{display:'block'}}><input type="radio" style={{width:'auto'}}/> {o}</label>)}{q.type==='rating'&&<p>1 ○ 2 ○ 3 ○ 4 ○ 5 ○</p>}{q.type==='short'&&<input placeholder="Your answer"/>}</div>)}<button className="bl-btn" data-guide="survey-publish" data-guide-label="Publish the survey to get customer responses" onClick={()=>{setPublished(true);setTab('responses')}}>Publish simulated survey</button></div>}
 {tab==='responses'&&(!published?<p className="bl-hint">Publish the survey first to receive simulated responses.</p>:<><p><b>{responses.length} simulated customer responses received.</b> Open Analysis to identify insights.</p><div className="bl-grid">{responses.map(r=><div className="bl-card" key={r.id}><b>{r.answers.name}</b><p>Preference: {r.answers.preference}<br/>Budget: {r.answers.budget}<br/>Product: {r.answers.product}<br/>Rating: {'★'.repeat(+r.answers.rating)}<br/>Problem: {r.answers.problem}<br/>Expectation: {r.answers.expectation}</p></div>)}</div></>)}
 {tab==='analysis'&&(!published?<p className="bl-hint">Publish first, then analyse.</p>:<><div className="bl-grid"><Chart label="Customer preferences" obj={count('preference')}/><Chart label="Budget preferences" obj={count('budget')}/><Chart label="Preferred products" obj={count('product')}/><Chart label="Customer problems" obj={count('problem')}/><Chart label="Expectations" obj={count('expectation')}/></div>
 <div className="bl-card" data-guide="survey-insights" data-guide-label="Write what customers prefer, their problems and budget"><h3>Identify insights from responses</h3>{['Customer preferences','Customer problems','Preferred products/services','Budget preferences','Customer expectations'].map((k,i)=><label key={k}>{k}<input value={insights[i]||''} onChange={e=>setInsights(insights.map((x,j)=>j===i?e.target.value:x))} placeholder={`Write main ${k.toLowerCase()} insight`}/></label>)}
 {insights.some(x=>x.trim().length<3)&&<p className="bl-hint">Hint: Write all 5 insights — the buyer persona in Step 4 is generated from these.</p>}
 <button className="bl-btn" data-guide="survey-save" data-guide-label="Save your research and continue" onClick={()=>onComplete?.(data)}>Save research & continue →</button></div></>)}
 </div>}
