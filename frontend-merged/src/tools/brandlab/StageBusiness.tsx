import {BusinessProfile,businessScore,missingBusinessFields} from './types';
const CATS=['Clothing & Fashion','Restaurant & Cafe','Salon & Beauty','Education & Training','Electronics','Grocery & Kirana','Fitness & Gym','Home Services','Jewellery','Other'];
const PRICES=['Under ₹500','₹500–₹2,000','₹2,000–₹5,000','₹5,000–₹20,000','Above ₹20,000'];
export default function StageBusiness({value,onChange,onSave}:{value:BusinessProfile;onChange:(b:BusinessProfile)=>void;onSave:()=>void}){
 const set=(k:keyof BusinessProfile,v:string)=>onChange({...value,[k]:v});const score=businessScore(value);const missing=missingBusinessFields(value);
 const F=(label:string,node:React.ReactNode,hint:string)=><label style={{display:'block',fontWeight:600,fontSize:13}}>{label}{node}<span style={{display:'block',fontWeight:400,color:'#64748b',fontSize:12,marginTop:4}}>{hint}</span></label>;
 const inp={width:'100%',padding:'10px 12px',border:'1px solid #cbd5e1',borderRadius:8,marginTop:6,boxSizing:'border-box' as const};
 return <div data-guide="brandlab-business-form" data-guide-label="Create your business profile here">
  <h2>Step 1 · Business Profile Creation</h2><p style={{color:'#64748b'}}>Register your practice business. This same profile is used in every next stage. Completion: <b>{score}%</b></p>
  <div style={{height:10,background:'#e2e8f0',borderRadius:99,margin:'12px 0'}}><div style={{height:10,width:score+'%',background:'#7c3aed',borderRadius:99}}/></div>
  <div className="bl-form-grid">
   {F('Business name *',<input data-guide="business-name" data-guide-label="Type your business name" style={inp} value={value.name} onChange={e=>set('name',e.target.value)} placeholder="e.g. Kavya Clothing"/>,value.name?'Given in your brief — edit if needed':'Enter your business name')}
   {F('Business category *',<select data-guide="business-category" data-guide-label="Pick your business category" style={inp} value={value.category} onChange={e=>set('category',e.target.value)}><option value=''>Select category…</option>{CATS.map(c=><option key={c}>{c}</option>)}</select>,'Used to find relevant competitors')}
   {F('Products or services *',<input data-guide="business-products" data-guide-label="List your products or services" style={inp} value={value.products} onChange={e=>set('products',e.target.value)} placeholder="e.g. Cotton kurtis, sarees, leggings"/>,value.products?'':'List main products/services')}
   {F('Business location *',<input data-guide="business-location" data-guide-label="Where is your business?" style={inp} value={value.location} onChange={e=>set('location',e.target.value)} placeholder="e.g. Coimbatore"/>,value.location?'':'City / area')}
   {F('Price range *',<select data-guide="business-price-range" data-guide-label="Choose your price range" style={inp} value={value.priceRange} onChange={e=>set('priceRange',e.target.value)}><option value=''>Select price range…</option>{PRICES.map(p=><option key={p}>{p}</option>)}</select>,'Average customer spend')}
  </div>
  <div style={{marginTop:16}}>{F('Business description *',<textarea data-guide="business-description" data-guide-label="Describe your business in one or two lines" style={{...inp,minHeight:90}} value={value.description} onChange={e=>set('description',e.target.value)} placeholder="What you sell, for whom, and why customers choose you"/>,value.description.trim().length>=20?'Good description':`Write at least 20 characters (${value.description.trim().length}/20)`)}</div>
  {score<100&&<p style={{background:'#fff7ed',border:'1px solid #fed7aa',padding:12,borderRadius:8}}>Missing: {missing.join(', ')}. Complete all fields before competitor research — category + location decide competitor relevance.</p>}
  <button data-guide="business-save" data-guide-label="Save your business and continue" disabled={score<100} onClick={onSave} style={{background:score<100?'#94a3b8':'#7c3aed',color:'#fff',border:0,padding:'12px 22px',borderRadius:8,fontWeight:700,cursor:'pointer'}}>Save Business Profile & Continue →</button>
 </div>}
