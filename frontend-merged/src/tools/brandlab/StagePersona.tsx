import {useEffect,useMemo,useState} from 'react';import './stages.css';
import type {BusinessProfile,Persona} from './types';
export default function StagePersona({business,research,value,onChange,onComplete,onPromptReady}:{business?:BusinessProfile;research?:any;value?:Persona|null;onChange?:(p:Persona)=>void;onComplete?:(p:Persona)=>void;onPromptReady?:(ready:boolean)=>void}){
 const insights:string[]=research?.insights||[];
 const summary=useMemo(()=>insights.filter(Boolean).length?`Preferences: ${insights[0]||''}. Problems: ${insights[1]||''}. Preferred products: ${insights[2]||''}. Budget: ${insights[3]||''}. Expectations: ${insights[4]||''}.`:'Customers prefer quality and design, budget ₹500–₹1,000, problems: sizes and slow delivery, expect fair price and WhatsApp ordering.',[insights.join('|')]);
 const [input,setInput]=useState(`Analyse this customer research for ${business?.name||'Kavya Clothing'} (${business?.category||'Clothing'}, ${business?.location||'Coimbatore'}, products: ${business?.products||''}) and generate a buyer persona: ${summary}`);
 const [msgs,setMsgs]=useState<any[]>([{role:'ai',text:'Hi! Your customer research is loaded. Ask me to generate a buyer persona from it.'}]);
 useEffect(()=>{onPromptReady?.(!!input.trim())},[]); // prefilled research prompt is ready on open
 const [persona,setPersona]=useState<Persona|null>(value||null);const [variant,setVariant]=useState(0);const [loading,setLoading]=useState(false);
 const generate=(regen=false)=>{setLoading(true);setMsgs(m=>[...m,{role:'user',text:regen?'Regenerate persona with another realistic customer.':input}]);
  setTimeout(()=>{const v=regen?variant+1:variant;setVariant(v);
   const problem=insights[1]?.trim()||'Sizes not available';
   const pref=insights[0]?.trim()||'Quality';
   const product=insights[2]?.trim()||business?.products||'Core product';
   const budget=insights[3]?.trim()||'₹500–₹1,000';
   const expect=insights[4]?.trim()||'Good quality at fair price';
   const p:Persona=v%2?{name:'Arun Kumar',ageGroup:'28–35',occupation:'IT employee',location:business?.location||'Coimbatore',interests:[business?.category||'Shopping','offers','online shopping'],goals:[expect,`Buy ${product} without overspending`],challenges:[problem,'Slow delivery'],buyingBehaviour:`Compares prices and reviews, budget ${budget}, prefers UPI and WhatsApp ordering`,platforms:['Instagram','YouTube','WhatsApp']}
   :{name:'Priya Sharma',ageGroup:'22–30',occupation:'Working professional',location:business?.location||'Coimbatore',interests:[pref,'reels','new designs'],goals:[expect,`Good ${product} at fair price`],challenges:[problem,'Trust in online quality'],buyingBehaviour:`Researches reviews, orders via WhatsApp, budget ${budget}`,platforms:['Instagram','WhatsApp','YouTube']};
   setPersona(p);onChange?.(p);setMsgs(m=>[...m,{role:'ai',text:'Based on your business profile and customer research insights, here is your buyer persona:'}]);setLoading(false)},600)};
 const labels:Record<string,string>={name:'Customer name',ageGroup:'Age group',occupation:'Occupation',location:'Location',interests:'Interests',goals:'Goals',challenges:'Challenges',buyingBehaviour:'Buying behaviour',platforms:'Preferred digital platforms'};
 return <div className="bl-stage" data-guide="brandlab-persona" data-guide-label="Generate your buyer persona with AI"><div className="bl-chat"><h2>✦ Step 4 · ChatGPT Simulation — Buyer Persona</h2><p>SIMULATED AI · Generated from your business + customer research data</p>
 {msgs.map((m,i)=><div key={i} className={`bl-msg ${m.role}`}>{m.text}</div>)}
 {loading&&<div className="bl-msg ai">Analysing responses…</div>}
 {persona&&<div className="bl-persona" data-guide="persona-card" data-guide-label="Your buyer persona — edit any field"><h3>👤 {persona.name}</h3><div className="bl-grid">{Object.entries(persona).map(([k,v])=><label key={k}>{labels[k]||k}<input value={Array.isArray(v)?v.join(', '):v} onChange={e=>{const p:any={...persona,[k]:Array.isArray(v)?e.target.value.split(',').map(x=>x.trim()).filter(Boolean):e.target.value};setPersona(p);onChange?.(p)}}/></label>)}</div>
 <button className="bl-btn green" data-guide="persona-regenerate" data-guide-label="Try another persona" onClick={()=>generate(true)}>↻ Regenerate</button><button className="bl-btn" data-guide="persona-save" data-guide-label="Save persona and continue" onClick={()=>onComplete?.(persona)}>Save persona & continue →</button></div>}
 <textarea data-guide="persona-prompt" data-guide-label="Your research is loaded — ask AI for a persona" rows={4} value={input} onChange={e=>{setInput(e.target.value);onPromptReady?.(!!e.target.value.trim())}} placeholder="Message simulated ChatGPT…"/>
 <button className="bl-btn green" data-guide="persona-generate" data-guide-label="Tap to generate your buyer persona" disabled={loading||!input.trim()} onClick={()=>generate()}>↑ Send / Generate Persona</button>
 </div></div>}
