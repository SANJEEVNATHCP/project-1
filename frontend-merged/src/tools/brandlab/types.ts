export type BusinessProfile={name:string;category:string;products:string;location:string;priceRange:string;description:string};
export type CompetitorProfile={id:string;name:string;category:string;location:string;website:string;rating:number;reviews:number;priceRange:string;products:string[];services:string[];strengths:string[];weaknesses:string[];reviewSnippets:string[];channels:string[];relevant:boolean};
export type CompetitorSelection={competitorId:string;notes:string;opportunity:string};
export type SurveyQuestion={id:string;type:'multiple'|'short'|'rating';text:string;options:string[]};
export type SurveyResponse={id:string;answers:Record<string,string>};
export type Persona={name:string;ageGroup:string;occupation:string;location:string;interests:string[];goals:string[];challenges:string[];buyingBehaviour:string;platforms:string[]};
export type ObjectiveKpi={objective:string;audience:string;target:number;periodDays:number;kpis:{name:string;target:number}[]};
export type Module1State={business:BusinessProfile;competitors:CompetitorSelection[];survey:{title:string;questions:SurveyQuestion[];previewed?:boolean;published:boolean;responses:SurveyResponse[];insights:string[]};persona:Persona|null;objective:ObjectiveKpi|null};
export const emptyBusiness=():BusinessProfile=>({name:'',category:'Clothing & Fashion',products:'',location:'Coimbatore',priceRange:'₹500–₹2,000',description:''});
export function businessScore(b:BusinessProfile){const f=[b.name,b.category,b.products,b.location,b.priceRange,b.description];return Math.round(f.filter(x=>x.trim().length>=3).length/f.length*100)}
