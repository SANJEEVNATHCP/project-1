import {useMemo,useState} from 'react';
import {BusinessProfile,CompetitorProfile,CompetitorSelection} from './types';
const NAMES=['StyleKart Fashion','Trendy Threads','Ethnic Roots Boutique','UrbanNest Store','Peelamedu Picks','CottonLane','ValueKart','Premium House','CityKart Online','LocalMart'];
export function competitorDataset(b:BusinessProfile):CompetitorProfile[]{return NAMES.map((name,i)=>({id:'c'+i,name,category:i<7?b.category:'Electronics',location:i<6?b.location:'Chennai',website:name.toLowerCase().replace(/[^a-z]/g,'')+'.example',rating:+(3.8+((i*37)%10)/10).toFixed(1),reviews:120+i*86,priceRange:['Budget','Mid','Premium'][i%3],products:[b.products.split(',')[0]||'Core product','Festival collection','Daily essentials'],services:['Home delivery','Easy exchange','WhatsApp ordering'].slice(0,1+i%3),strengths:[['Strong Instagram reels','Low prices','Premium quality','Fast delivery'][i%4],'Festival offers'],weaknesses:[['Slow WhatsApp replies','Quality complaints','High prices','No online store'][i%4]],reviewSnippets:['Good quality, delivery took 3 days.','Price is fair, size chart confusing.','Staff behaviour very good.'],channels:[['Instagram','Google Maps','WhatsApp','Marketplace'][i%4],'Walk-in'],relevant:i<7}))}
export function competitorScore(sel:CompetitorSelection[],all:CompetitorProfile[]){if(!sel.length)return 0;const rel=sel.filter(s=>all.find(c=>c.id===s.competitorId)?.relevant).length;const fields=sel.filter(s=>s.notes.trim().length>=10&&s.opportunity.trim().length>=10).length;return Math.round((Math.min(sel.length,3)/3)*40+(rel/Math.max(sel.length,1))*30+(fields/Math.max(sel.length,1))*30)}
export default function StageCompetitor({business,value,onChange,onSave}:{business:BusinessProfile;value:CompetitorSelection[];onChange:(v:CompetitorSelection[])=>void;onSave:()=>void}){
 const all=useMemo(()=>competitorDataset(business),[business.category,business.location,business.products]);
 const [q,setQ]=useState(`${business.category} in ${business.location}`);const [searched,setSearched]=useState(false);const [open,setOpen]=useState<CompetitorProfile|null>(null);
 const results=searched?all.filter(c=>(c.name+c.category+c.location+c.products.join(' ')).toLowerCase().includes(q.toLowerCase().split(' in ')[0].split(' ')[0])):[];const shown=results.length>=5?results:all.slice(0,8);
 const score=competitorScore(value,all);
 const toggle=(c:CompetitorProfile)=>{if(value.find(s=>s.competitorId===c.id))onChange(value.filter(s=>s.competitorId!==c.id));else if(value.length<3)onChange([...value,{competitorId:c.id,notes:'',opportunity:''}]);else alert('Select only 3 competitors. Remove one first.')};
 const upd=(id:string,k:'notes'|'opportunity',v:string)=>onChange(value.map(s=>s.competitorId===id?{...s,[k]:v}:s));
 return <div>
  <h2>Step 2 · Competitor Research</h2>
  <div style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:16,padding:24,textAlign:'center'}}>
   <div style={{fontSize:42,fontWeight:700,letterSpacing:-2}}><span style={{color:'#4285f4'}}>G</span><span style={{color:'#ea4335'}}>o</span><span style={{color:'#fbbc05'}}>o</span><span style={{color:'#4285f4'}}>g</span><span style={{color:'#34a853'}}>l</span><span style={{color:'#ea4335'}}>e</span> <span style={{fontSize:13,background:'#fef3c7',padding:'3px 8px',borderRadius:99,letterSpacing:0}}>SIMULATED SEARCH</span></div>
   <div style={{display:'flex',gap:8,maxWidth:680,margin:'18px auto'}}><input value={q} onChange={e=>setQ(e.target.value)} onKeyDown={e=>e.key==='Enter'&&setSearched(true)} style={{flex:1,padding:'13px 18px',borderRadius:99,border:'1px solid #cbd5e1',boxShadow:'0 1px 6px #0001'}} placeholder="Search competitors…"/><button onClick={()=>setSearched(true)} style={{background:'#4285f4',color:'#fff',border:0,borderRadius:99,padding:'0 24px',fontWeight:700,cursor:'pointer'}}>Search</button></div>
   <p style={{color:'#64748b',fontSize:13}}>Try: “{business.category} in {business.location}” · Select 3 relevant competitors · Score {score}%</p>
  </div>
  {searched&&<><p style={{color:'#64748b',fontSize:13}}>About {shown.length} simulated results for <b>{q}</b></p>
  {shown.map(c=>{const sel=value.find(s=>s.competitorId===c.id);return <div key={c.id} style={{background:'#fff',border:sel?'2px solid #4285f4':'1px solid #e2e8f0',borderRadius:12,padding:16,marginBottom:10}}>
   <div style={{fontSize:13,color:'#202124'}}>{c.website} › {c.location}</div>
   <button onClick={()=>setOpen(open?.id===c.id?null:c)} style={{background:'none',border:0,color:'#1a0dab',fontSize:20,cursor:'pointer',padding:0}}>{c.name} — {c.category} in {c.location}</button>
   <div>★ {c.rating} ({c.reviews} reviews) · {c.priceRange} · {c.products.join(', ')}</div>
   {!c.relevant&&<span style={{color:'#b45309',fontSize:12}}>⚠ Different category/location — may not be relevant</span>}
   {open?.id===c.id&&<div style={{background:'#f8fafc',padding:14,borderRadius:8,marginTop:10}}><b>Products:</b> {c.products.join(', ')}<br/><b>Services:</b> {c.services.join(', ')}<br/><b>Pricing:</b> {c.priceRange}<br/><b>Website:</b> {c.website}<br/><b>Strengths:</b> {c.strengths.join(', ')}<br/><b>Weaknesses:</b> {c.weaknesses.join(', ')}<br/><b>Channels:</b> {c.channels.join(', ')}<br/><b>Customer reviews:</b><ul>{c.reviewSnippets.map(r=><li key={r}>“{r}”</li>)}</ul></div>}
   <button onClick={()=>toggle(c)} style={{marginTop:10,background:sel?'#dc2626':'#4285f4',color:'#fff',border:0,padding:'8px 16px',borderRadius:8,cursor:'pointer'}}>{sel?'Remove from comparison':`Select competitor (${value.length}/3)`}</button>
  </div>})}</>}
  <h3>Comparison Workspace ({value.length}/3 selected)</h3>
  {value.length===0&&<p style={{color:'#64748b'}}>Search and select 3 competitors to compare here.</p>}
  {value.map(s=>{const c=all.find(x=>x.id===s.competitorId)!;return <div key={s.competitorId} style={{background:'#fff',border:'1px solid #e2e8f0',borderRadius:12,padding:16,marginBottom:10}}><b>{c.name}</b> ★{c.rating} · {c.priceRange} · Weakness: {c.weaknesses.join(', ')}
   <textarea value={s.notes} onChange={e=>upd(s.competitorId,'notes',e.target.value)} placeholder="Comparison notes: products, pricing, reviews, channels (min 10 chars)" style={{width:'100%',minHeight:56,marginTop:8,boxSizing:'border-box'}}/>
   <textarea value={s.opportunity} onChange={e=>upd(s.competitorId,'opportunity',e.target.value)} placeholder="Our opportunity vs this competitor (min 10 chars)" style={{width:'100%',minHeight:56,marginTop:8,boxSizing:'border-box'}}/></div>})}
  {value.length===3&&score<80&&<p style={{background:'#fff7ed',padding:12,borderRadius:8}}>Hint: choose competitors in {business.category} / {business.location} and complete notes + opportunity for all 3.</p>}
  <button disabled={value.length!==3} onClick={onSave} style={{background:value.length!==3?'#94a3b8':'#7c3aed',color:'#fff',border:0,padding:'12px 22px',borderRadius:8,fontWeight:700,cursor:'pointer'}}>Save Competitors & Continue →</button>
 </div>}
