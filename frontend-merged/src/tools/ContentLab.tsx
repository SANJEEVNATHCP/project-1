import { useEffect, useMemo, useState } from 'react';
import './contentlab.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';

type Row={date:string;topic:string;format:string;platform:string;funnel:string;cta:string};
const blank=():Row=>({date:'',topic:'',format:'Blog',platform:'Website',funnel:'TOFU',cta:''});
export default function ContentLab({scenario}:{scenario?:ScenarioContext}){
 const key=scenario?scenario.storageKey('draft'):'contentlab-draft';
 const [questions,setQuestions]=useState<string[]>(()=>{try{return JSON.parse(localStorage.getItem(key+'q')||'[]')}catch{return[]}});
 const [q,setQ]=useState(''); const [rows,setRows]=useState<Row[]>(()=>{try{const r=JSON.parse(localStorage.getItem(key+'r')||'[]');return r.length?r:[blank(),blank(),blank(),blank()]}catch{return[blank()]}});
 const [blog,setBlog]=useState(()=>localStorage.getItem(key+'b')||'');
 const [magnet,setMagnet]=useState(()=>localStorage.getItem(key+'m')||'');
 const [repurpose,setRepurpose]=useState(()=>localStorage.getItem(key+'rp')||'');
 const words=blog.trim()?blog.trim().split(/\s+/).length:0;
 const filled=rows.filter(r=>r.date&&r.topic&&r.cta).length;
 const steps=[questions.length>=5,filled>=4,words>=100,magnet.trim().length>=10,repurpose.split('\n').filter(Boolean).length>=3];
 const score=Math.round(steps.filter(Boolean).length/5*100);
 useEffect(()=>{localStorage.setItem(key+'q',JSON.stringify(questions));localStorage.setItem(key+'r',JSON.stringify(rows));localStorage.setItem(key+'b',blog);localStorage.setItem(key+'m',magnet);localStorage.setItem(key+'rp',repurpose);
  scenario?.report({workspace:{questions,calendar:rows,blog,leadMagnet:magnet,repurpose},score,summary:`ContentLab ${score}%`});
  emitScenarioProgress({toolId:'contentlab',stepsDone:steps,detail:`${questions.length} questions · ${filled} calendar rows · blog ${words} words`});
 },[questions,rows,blog,magnet,repurpose]); // eslint-disable-line
 const biz=scenario?.business.name||'Your practice brand';
 return <div className="contentlab">
  <header><div><span className="cl-chip">SIMULATED · M04</span><h2>ContentLab — 1-Month Content Plan</h2><p>{biz}: questions → funnel calendar → blog → lead magnet → repurpose.</p></div><strong className="cl-score">{score}%</strong></header>
  <nav className="cl-menu">{['Questions','Calendar','Blog','Lead Magnet','Repurpose'].map((s,i)=><span key={s} className={steps[i]?'done':''}>{steps[i]?'✓':'○'} {s}</span>)}</nav>
  <section data-guide="content-questions"><h3>1 · Customer questions</h3><p>Add questions your buyer persona asks. Practice target 5+, PDF task 10.</p>
   <div className="cl-row"><input data-guide="content-question-input" value={q} onChange={e=>setQ(e.target.value)} placeholder="e.g. How to choose cotton kurti size?"/><button onClick={()=>{if(q.trim()){setQuestions([...questions,q.trim()]);setQ('')}}}>Add question</button></div>
   <ol>{questions.map((x,i)=><li key={i}>{x}</li>)}</ol></section>
  <section data-guide="content-calendar"><h3>2 · 4-week content calendar</h3>
   {rows.map((r,i)=><div className="cl-grid" key={i}>
    <input type="date" value={r.date} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,date:e.target.value}:x))}/>
    <input value={r.topic} placeholder="Topic" onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,topic:e.target.value}:x))}/>
    <select value={r.format} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,format:e.target.value}:x))}>{['Blog','Reel','Carousel','Video','Email'].map(x=><option key={x}>{x}</option>)}</select>
    <select value={r.platform} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,platform:e.target.value}:x))}>{['Website','Instagram','YouTube','WhatsApp','Email'].map(x=><option key={x}>{x}</option>)}</select>
    <select value={r.funnel} onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,funnel:e.target.value}:x))}>{['TOFU','MOFU','BOFU'].map(x=><option key={x}>{x}</option>)}</select>
    <input value={r.cta} placeholder="CTA" onChange={e=>setRows(rows.map((x,j)=>j===i?{...x,cta:e.target.value}:x))}/>
   </div>)}
   <button onClick={()=>setRows([...rows,blank()])}>+ Add calendar row</button></section>
  <section><h3>3 · Blog post ({words} words)</h3><textarea data-guide="content-blog" rows={7} value={blog} onChange={e=>setBlog(e.target.value)} placeholder="Write helpful blog from one calendar topic. PDF target 400–600 words."/></section>
  <section><h3>4 · Lead magnet</h3><textarea data-guide="content-magnet" rows={4} value={magnet} onChange={e=>setMagnet(e.target.value)} placeholder="1-page checklist / tip sheet title and points customers download for email/WhatsApp lead."/></section>
  <section><h3>5 · Repurpose into 3 formats</h3><textarea data-guide="content-repurpose" rows={4} value={repurpose} onChange={e=>setRepurpose(e.target.value)} placeholder={'Reel script from blog\nCarousel slides\nWhatsApp tip message'}/></section>
 </div>;
}
