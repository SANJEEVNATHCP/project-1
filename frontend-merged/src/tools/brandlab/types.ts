export type BusinessProfile={name:string;category:string;products:string;location:string;priceRange:string;description:string;positioning:string;channels:string[]};
export type CompetitorProfile={id:string;name:string;category:string;location:string;website:string;rating:number;reviews:number;priceRange:string;products:string[];services:string[];strengths:string[];weaknesses:string[];reviewSnippets:string[];channels:string[];relevant:boolean};
export type CompetitorSelection={competitorId:string;notes:string;opportunity:string};
export type SurveyQuestion={id:string;type:'multiple'|'short'|'rating';text:string;options:string[]};
export type SurveyResponse={id:string;answers:Record<string,string>};
export type Persona={name:string;ageGroup:string;occupation:string;location:string;interests:string[];goals:string[];challenges:string[];buyingBehaviour:string;platforms:string[]};
export type ObjectiveKpi={objective:string;audience:string;target:number;periodDays:number;kpis:{name:string;target:number}[]};
export type Module1State={business:BusinessProfile;competitors:CompetitorSelection[];survey:{title:string;questions:SurveyQuestion[];previewed?:boolean;published:boolean;responses:SurveyResponse[];insights:string[]};persona:Persona|null;objective:ObjectiveKpi|null};
export const emptyBusiness=():BusinessProfile=>({name:'',category:'',products:'',location:'',priceRange:'',description:'',positioning:'',channels:[]});
export const CHANNELS=['Instagram','WhatsApp','Google Search','Google Maps','YouTube','Facebook','Email','Website / SEO'];
// Old saved drafts may lack Lab 1 positioning/channels.
export function normalizeBusiness(b:any):BusinessProfile{return {...emptyBusiness(),...(b||{}),channels:Array.isArray(b?.channels)?b.channels:[]}}
export function missingBusinessFields(b:BusinessProfile):string[]{const m:string[]=[];if(b.name.trim().length<3)m.push('business name');if(!b.category.trim())m.push('category');if(b.products.trim().length<3)m.push('products/services');if(b.location.trim().length<3)m.push('location');if(!b.priceRange.trim())m.push('price range');if(b.description.trim().length<20)m.push('description (20+ characters)');if((b.positioning||'').trim().length<10)m.push('positioning statement (10+ characters)');if((b.channels||[]).length<3)m.push('3 digital channels');return m}
// Lab 1: student chooses the practice brand; every field incl. name
// is student work, so an untouched starter scores 0%.
export function businessScore(b:BusinessProfile){const studentFields=[b.name.trim().length>=3,!!b.category.trim(),b.products.trim().length>=3,b.location.trim().length>=3,!!b.priceRange.trim(),b.description.trim().length>=20,(b.positioning||'').trim().length>=10,(b.channels||[]).length>=3];return Math.round(studentFields.filter(Boolean).length/studentFields.length*100)}
