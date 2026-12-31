
import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import './certexam.css';
import { emitScenarioProgress, type ScenarioContext } from '../scenario-contract';
/* Practice Exam & Certificate — digital marketing, certification style. SIMULATED. */
type Q={id:number;module:string;domain:string;question:string;options:string[];answer:number;explanation:string};
const BANK:Q[] = [{"id": 1, "module": "M01 Fundamentals", "domain": "Foundations", "question": "A clothing brand wants online sales. First step?", "options": ["Buy followers", "Define audience, offer and goal", "Post daily randomly", "Copy competitor logo"], "answer": 1, "explanation": "Strategy starts with audience, offer and a measurable goal."}, {"id": 2, "module": "M01 Fundamentals", "domain": "Foundations", "question": "Which is a SMART goal?", "options": ["Get famous", "More sales soon", "40 orders/month at CPA under ₹550 in 30 days", "Post more"], "answer": 2, "explanation": "Specific, measurable, time-bound with a cost limit."}, {"id": 3, "module": "M02 Website/Landing", "domain": "Foundations", "question": "Landing page converts poorly. First check?", "options": ["Logo colour only", "Message match, speed, CTA, trust proof", "Add popups", "Remove price"], "answer": 1, "explanation": "Relevance, speed, clear CTA and proof drive conversion."}, {"id": 4, "module": "M02 Website/Landing", "domain": "Foundations", "question": "Above-the-fold must show?", "options": ["Full company history", "Headline, benefit, CTA", "Only banner image", "Footer links"], "answer": 1, "explanation": "Visitor must know offer and next action immediately."}, {"id": 5, "module": "M03 SEO", "domain": "Organic", "question": "Search intent for 'best kurti under 999' is?", "options": ["Navigational", "Transactional/commercial", "Informational only", "Local job search"], "answer": 1, "explanation": "Price + best signals buying comparison intent."}, {"id": 6, "module": "M03 SEO", "domain": "Organic", "question": "Good title tag practice?", "options": ["Keyword stuffing", "Unique, keyword + benefit, readable", "Same title all pages", "Only brand name"], "answer": 1, "explanation": "Unique descriptive titles help ranking and clicks."}, {"id": 7, "module": "M04 Content", "domain": "Organic", "question": "Content pillar means?", "options": ["One viral post", "Core topic cluster supporting business goal", "Paid ad set", "Hashtag list"], "answer": 1, "explanation": "Pillars organise content around audience needs and offers."}, {"id": 8, "module": "M04 Content", "domain": "Organic", "question": "Best hook for a reel?", "options": ["Hello guys welcome", "Stop wasting ad budget on broad keywords", "Long intro logo", "No text"], "answer": 1, "explanation": "Specific pain-point hook in first seconds."}, {"id": 9, "module": "M05 Social", "domain": "Organic", "question": "Social calendar should balance?", "options": ["Only offers", "Educate, entertain, proof, offer", "Only memes", "Repost competitors"], "answer": 1, "explanation": "Balanced pillars build trust and sales."}, {"id": 10, "module": "M05 Social", "domain": "Organic", "question": "Caption CTA example?", "options": ["Nice post", "DM 'KURTI' for price and sizes", "Like please please", "No CTA ever"], "answer": 1, "explanation": "One clear keyword CTA drives enquiries."}, {"id": 11, "module": "M06 Google Ads", "domain": "Paid Ads", "question": "RSA minimum good practice?", "options": ["1 headline", "10+ varied headlines, keyword in copy", "Copy competitor ads", "No descriptions"], "answer": 1, "explanation": "Varied headlines improve relevance and ad strength."}, {"id": 12, "module": "M06 Google Ads", "domain": "Paid Ads", "question": "Negative keywords help by?", "options": ["Increasing CPC", "Blocking irrelevant searches and waste", "Hiding ads", "Raising budget"], "answer": 1, "explanation": "Negatives cut waste spend."}, {"id": 13, "module": "M07 Meta Ads", "domain": "Paid Ads", "question": "Meta campaign structure is?", "options": ["Ad > Campaign", "Campaign > Ad Set > Ad", "Only posts", "Page > Group"], "answer": 1, "explanation": "Objective at campaign, audience/budget at ad set, creative at ad."}, {"id": 14, "module": "M07 Meta Ads", "domain": "Paid Ads", "question": "Retargeting audience example?", "options": ["Cold lookalike only", "Website visitors last 30 days", "Random city", "Followers of competitor"], "answer": 1, "explanation": "Warm visitors retargeted with proof/offer."}, {"id": 15, "module": "M08 Email/WhatsApp", "domain": "Lifecycle", "question": "Email list rule in India (DPDP)?", "options": ["Buy lists", "Explicit opt-in, easy unsubscribe", "Pre-ticked consent", "Spam daily"], "answer": 1, "explanation": "Consent and withdrawal are required."}, {"id": 16, "module": "M08 Email/WhatsApp", "domain": "Lifecycle", "question": "WhatsApp marketing message needs?", "options": ["Any text anytime", "Opt-in + approved template outside 24h window", "Personal number blast", "No opt-out"], "answer": 1, "explanation": "Template + opt-in rules apply outside session window."}, {"id": 17, "module": "M09 GA4", "domain": "Analytics", "question": "GA4 key event for ecommerce?", "options": ["Page view only", "Purchase", "Scroll", "Session start"], "answer": 1, "explanation": "Purchase is primary revenue conversion."}, {"id": 18, "module": "M09 GA4", "domain": "Analytics", "question": "UTM parameters are used to?", "options": ["Speed site", "Track campaign source/medium/campaign", "Hide traffic", "Replace GA4"], "answer": 1, "explanation": "UTMs attribute traffic correctly."}, {"id": 19, "module": "M10 AI Fundamentals", "domain": "AI", "question": "LLM hallucination means?", "options": ["Fast answer", "Confident but wrong output", "Image generation", "Token limit"], "answer": 1, "explanation": "Verify facts; AI can invent."}, {"id": 20, "module": "M10 AI Fundamentals", "domain": "AI", "question": "Best AI use in marketing?", "options": ["Fake reviews", "Draft variants, human checks facts", "Auto-send spam", "Copy competitor site"], "answer": 1, "explanation": "AI drafts, human owns accuracy and ethics."}, {"id": 21, "module": "M11 Prompt Engineering", "domain": "AI", "question": "Strong prompt includes?", "options": ["Write something", "Role, context, task, format, constraints", "Only keyword", "No audience"], "answer": 1, "explanation": "Structure improves output quality."}, {"id": 22, "module": "M11 Prompt Engineering", "domain": "AI", "question": "Few-shot prompting means?", "options": ["Few words", "Give examples of desired output", "No examples", "Ask many times"], "answer": 1, "explanation": "Examples teach pattern/format."}, {"id": 23, "module": "M12 Agent Fundamentals", "domain": "Agents", "question": "AI agent differs from chatbot by?", "options": ["Bigger font", "Goal + tools + multi-step actions", "Only chat", "No memory ever"], "answer": 1, "explanation": "Agents plan and act with tools toward a goal."}, {"id": 24, "module": "M12 Agent Fundamentals", "domain": "Agents", "question": "Agent guardrail example?", "options": ["Unlimited spend", "Human approval before sending/paying", "Share passwords", "No logs"], "answer": 1, "explanation": "Approval gates prevent costly mistakes."}, {"id": 27, "module": "M13 Marketing Workflow Automation", "domain": "Agents", "question": "Webhook is?", "options": ["Website logo", "HTTP callback when event happens", "Email subject", "Ad format"], "answer": 1, "explanation": "Webhooks push event data to another system."}, {"id": 28, "module": "M13 Marketing Workflow Automation", "domain": "Agents", "question": "Automation error handling should include?", "options": ["Ignore failures", "Retry, log, alert human", "Delete workflow", "Spam retry forever"], "answer": 1, "explanation": "Retries with limits + alerts."}, {"id": 29, "module": "M14A AI Analytics Agent", "domain": "Agents", "question": "CPA rises 46%. Agent should first?", "options": ["Double budget", "Check tracking, CPC, conversion rate, landing page", "Stop all ads", "Change logo"], "answer": 1, "explanation": "Diagnose funnel before spending more."}, {"id": 33, "module": "M14C Security & Responsible Automation", "domain": "Agents", "question": "API key safety?", "options": ["Paste in chat", "Store in secret manager/env, rotate if exposed", "Share in screenshot", "Commit to GitHub"], "answer": 1, "explanation": "Secrets stay out of code/chat."}, {"id": 35, "module": "M15 Capstone", "domain": "Capstone", "question": "Capstone portfolio should show?", "options": ["Only certificate", "Strategy, campaigns, results, learnings with proof", "Copied work", "Fake metrics"], "answer": 1, "explanation": "Evidence of real work and honest numbers."}, {"id": 36, "module": "M15 Capstone", "domain": "Capstone", "question": "Client report ROAS 2.5 means?", "options": ["Profit guaranteed", "₹2.50 revenue per ₹1 ad spend", "2.5% CTR", "250 orders"], "answer": 1, "explanation": "ROAS = revenue / ad spend."}];
type Task={id:number;title:string;xp:number;brief:string;criteria:string[];status?:string};
const LOCAL_TASKS:Task[]=[
 {id:1,xp:50,title:'Complete a practice exam',brief:'Answer all 15 practice questions (M01–M15).',criteria:['15 answered']},
 {id:2,xp:70,title:'Pass practice at 70%+',brief:'Score 70% or more in practice.',criteria:['Score 70+']},
 {id:3,xp:60,title:'Flag and review',brief:'Flag 2+ questions, submit, read explanations.',criteria:['2+ flagged','Submitted']},
 {id:4,xp:90,title:'Complete full mock exam',brief:'All 30 mock questions, all domains.',criteria:['30 answered']},
 {id:5,xp:120,title:'Certificate ready',brief:'Pass mock, readiness 85+, name on preview.',criteria:['Mock 70+','Readiness 85+','Name set']},
];
export default function CertExam({scenario}:{scenario?:ScenarioContext}={}){
 const actual=scenario?.mode==='actual';
 const draftKey=scenario?scenario.storageKey('draft'):null;
 const [draft]=useState<any>(()=>{try{return draftKey?JSON.parse(localStorage.getItem(draftKey)||'null'):null}catch{return null}});
 const [section,setSection]=useState<'exam'|'result'|'certificate'|'tasks'>('exam');
 const [examType,setExamType]=useState<'practice'|'mock'>(draft?.exam_type??(actual?'mock':'practice'));
 const qs=useMemo(()=>examType==='mock'?BANK:BANK.filter((_,i)=>i%2===0),[examType]);
 const minutes=examType==='mock'?60:25;
 const [idx,setIdx]=useState<number>(draft?.idx??0); const [answers,setAnswers]=useState<Record<number,number>>(draft?.answers??{});
 const [flagged,setFlagged]=useState<number[]>(draft?.flagged??[]); const [started,setStarted]=useState<boolean>(draft?.started??actual);
 const [secondsLeft,setSecondsLeft]=useState<number>(draft?.seconds_left??(actual?60*60:25*60)); const [result,setResult]=useState<any>(draft?.result??null);
 const oldStarter=!actual&&!draft?.result&&!Object.keys(draft?.answers??{}).length&&draft?.modules_mastered===12&&draft?.labs_completed===10&&draft?.badges_earned===5;
 const [name,setName]=useState<string>(draft?.student_name??''); const [modules,setModules]=useState<number>(oldStarter?0:(draft?.modules_mastered??0));
 const [labs,setLabs]=useState<number>(oldStarter?0:(draft?.labs_completed??0)); const [badges,setBadges]=useState<number>(oldStarter?0:(draft?.badges_earned??0));
 const [tasks,setTasks]=useState<Task[]>(LOCAL_TASKS); const [grade,setGrade]=useState<any>(null);
 const startRef=useRef(0);
 /* Guide evidence: actions really performed this guided attempt,
    persisted under the attempt-scoped key. Starter sliders/readiness
    and any restored draft alone tick nothing. */
 const guided=scenario?.mode==='guided';
 const guideKey=guided?scenario.storageKey('guide-actions'):null;
 const [guide,setGuide]=useState<{startedPractice:boolean;reviewed:boolean;
   domainScoresSeen:boolean;certificateChecked:boolean}>(()=>{
   try{const s=guideKey?JSON.parse(localStorage.getItem(guideKey)||'null'):null;
     if(s)return{startedPractice:!!s.startedPractice,reviewed:!!s.reviewed,
       domainScoresSeen:!!s.domainScoresSeen,certificateChecked:!!s.certificateChecked};}
   catch{/* fresh guide */}
   return{startedPractice:false,reviewed:false,domainScoresSeen:false,certificateChecked:false};});
 useEffect(()=>{if(guideKey)localStorage.setItem(guideKey,JSON.stringify(guide));},[guide,guideKey]);
 useEffect(()=>{if(actual)return;api('/simulators/certexam/tasks/').then(d=>d.tasks&&setTasks(d.tasks)).catch(()=>{});},[]);
 useEffect(()=>{if(!started||result)return; const t=setInterval(()=>setSecondsLeft(s=>{if(s<=1){clearInterval(t);submit();return 0;}return s-1;}),1000);return ()=>clearInterval(t);},[started,result,answers,examType]);
 const workspace=()=>({mode:actual?'independent':scenario?'guided':'independent',exam_type:examType,
   answers:Object.fromEntries(Object.entries(answers)),flagged,
   time_used_sec:Math.max(0,minutes*60-secondsLeft),student_name:name,
   modules_mastered:modules,labs_completed:labs,badges_earned:badges});
 useEffect(()=>{scenario?.report({workspace:workspace(),score:result?.score??null})},[answers,flagged,examType,name,modules,labs,badges,result]);
 useEffect(()=>{if(draftKey)localStorage.setItem(draftKey,JSON.stringify({exam_type:examType,answers,flagged,idx,started,seconds_left:secondsLeft,result,student_name:name,modules_mastered:modules,labs_completed:labs,badges_earned:badges}))},[draftKey,examType,answers,flagged,idx,started,secondsLeft,result,name,modules,labs,badges]);
 function localResult(){const correct=qs.filter(q=>answers[q.id]===q.answer).length;
   const score=Math.round(correct*100/qs.length); const domains:any={};
   qs.forEach(q=>{domains[q.domain]=domains[q.domain]||{correct:0,total:0};domains[q.domain].total++;if(answers[q.id]===q.answer)domains[q.domain].correct++;});
   Object.values(domains).forEach((d:any)=>d.score=Math.round(d.correct*100/d.total));
   const readiness=Math.round(score*.4+modules/15*30+labs/20*20+badges/10*10);
   return {score,correct,total:qs.length,passed:score>=70,domains,readiness,
     certificate_eligible:score>=70&&readiness>=85&&!!name,
     review:qs.map(q=>({...q,your_answer:answers[q.id]??null,correct_answer:q.answer,is_correct:answers[q.id]===q.answer}))};}
 async function submit(){let r=localResult();
   try{r=await api('/simulators/certexam/simulate/',{method:'POST',body:JSON.stringify({workspace:workspace()})});}catch{}
   setResult(r);setSection('result');}
 function start(type:'practice'|'mock'){if(type==='practice')setGuide(g=>({...g,startedPractice:true}));setExamType(type);setAnswers({});setFlagged([]);setIdx(0);setResult(null);setSecondsLeft((type==='mock'?60:25)*60);setStarted(true);setSection('exam');}
 const q=qs[idx]; const answered=Object.keys(answers).length;
 const readiness=result?.readiness??Math.round(modules/15*30+labs/20*20+badges/10*10);
 /* Review = navigating (Previous/Next/palette) after answering and
    flagging, i.e. going back over questions before submitting. */
 function nav(to:number){setIdx(to);
   if(answered>=1&&flagged.length>=1)setGuide(g=>g.reviewed?g:{...g,reviewed:true});}
 /* Domain scores are seen when the result section is shown with a
    result (submit lands there); starter has no result, so no tick. */
 useEffect(()=>{if(guided&&section==='result'&&result&&!guide.domainScoresSeen)
   setGuide(g=>({...g,domainScoresSeen:true}));},[guided,section,result,guide.domainScoresSeen]);
 /* Auto-guide (guided only), emitted on mount too (all false at starter):
    1 start practice · 2 answer 5+ and flag 2+ · 3 review-navigate with
    that done · 4 see domain scores after submit · 5 open Certificate
    after a result exists to check readiness. */
 const rawSteps=[
   guide.startedPractice&&started&&examType==='practice',
   answered>=5&&flagged.length>=2,
   guide.reviewed&&answered>=5&&flagged.length>=2,
   guide.domainScoresSeen&&!!result,
   guide.certificateChecked&&!!result];
 const stepsDone=rawSteps.map((d,i)=>d&&rawSteps.slice(0,i).every(Boolean));
 useEffect(()=>{if(!guided)return;
   emitScenarioProgress({toolId:'certexam',stepsDone,
     detail:`${stepsDone.filter(Boolean).length}/5 · `
       +`${stepsDone[0]?'practice exam started':'practice not started'} · `
       +`answered ${answered}/${qs.length} (need 5) · flagged ${flagged.length}/2 · `
       +`review navigation ${guide.reviewed?'recorded':'not yet'} · `
       +`domain scores ${stepsDone[3]?`seen · score ${result.score}%`:'not seen'} · `
       +`certificate readiness ${readiness}/100${guide.certificateChecked?' checked':' not checked yet'}`});
   // eslint-disable-next-line react-hooks/exhaustive-deps
 },[guided,guide,started,examType,answered,flagged.length,result,readiness,qs.length]);
 async function gradeTask(id:number){try{const g=await api('/simulators/certexam/tasks/grade/',{method:'POST',body:JSON.stringify({task_id:id,workspace:workspace()})});setGrade(g);
   api('/simulators/certexam/tasks/').then(d=>d.tasks&&setTasks(d.tasks)).catch(()=>{});}
  catch(e:any){setGrade({passed:false,feedback:[e.message||'Locked — finish previous task']});}}
 return <div className="certexam">
  <div className="ce-main">
   <header><div><h1>{actual?'Certification Exam':'Practice Exam & Certificate'}</h1><p>Digital Marketing with AI Agents · M01–M15 · Pass mark 70% — score 70% or more to pass{scenario?` · ${scenario.business.name} · ${scenario.business.city} · ${scenario.business.category}`:''}</p></div><span className="ce-sim">SIMULATED</span></header>
   {section==='exam'&&(!started?<div className="ce-cards">
     <div className="ce-card"><h2>Practice Exam</h2><p>15 questions · 25 minutes · one per module · <b>Pass mark 70%</b></p><button onClick={()=>start('practice')}>Start practice</button></div>
     <div className="ce-card"><h2>Mock Certification Exam</h2><p>30 questions · 60 minutes · all domains · <b>Pass mark 70%</b></p><button onClick={()=>start('mock')}>Start mock</button></div>
    </div>:q&&<div className="ce-card">
     <div className="ce-meta"><span>{q.module} · {q.domain}</span><span>Q {idx+1}/{qs.length} · Answered {answered}</span>
     <b className={secondsLeft<300?'ce-red':''}>{String(Math.floor(secondsLeft/60)).padStart(2,'0')}:{String(secondsLeft%60).padStart(2,'0')}</b></div>
     <h2>{q.question}</h2>
     {q.options.map((o,i)=><label key={i} className={answers[q.id]===i?'ce-opt sel':'ce-opt'}>
       <input type="radio" name={'q'+q.id} checked={answers[q.id]===i} onChange={()=>setAnswers({...answers,[q.id]:i})}/> {o}</label>)}
     <div className="ce-row">
       <button disabled={idx===0} onClick={()=>nav(idx-1)}>Previous</button>
       <button onClick={()=>setFlagged(flagged.includes(q.id)?flagged.filter(f=>f!==q.id):[...flagged,q.id])}>{flagged.includes(q.id)?'★ Flagged':'☆ Flag for review'}</button>
       <button disabled={idx>=qs.length-1} onClick={()=>nav(idx+1)}>Next</button>
       <button className="ce-primary" onClick={submit}>Submit exam</button></div>
     <div className="ce-palette">{qs.map((x,i)=><button key={x.id} className={(i===idx?'cur ':'')+(answers[x.id]!==undefined?'done ':'')+(flagged.includes(x.id)?'flag':'')} onClick={()=>nav(i)}>{i+1}</button>)}</div>
    </div>)}
   {section==='result'&&(result?<div className="ce-card">
     <h2 className={result.passed?'ce-pass':'ce-fail'}>{result.passed?'PASS':'FAIL'} — {result.score}% ({result.correct}/{result.total})</h2>
     <p>Pass mark is <b>70%</b>. {result.passed?'You scored at or above the pass mark.':'You scored below 70% — review the explanations and retry.'}</p>
     {Object.entries(result.domains).map(([d,v]:any)=><div key={d} className="ce-bar"><span>{d}</span><div><i style={{width:v.score+'%'}}/></div><b>{v.score}%</b></div>)}
     {!actual&&<><h3>Review with explanations</h3>
     {result.review.map((r:any)=><div key={r.id} className="ce-review"><b>{r.is_correct?'✓':'✗'} {r.module} — {r.question}</b>
       <p>Your answer: {r.your_answer==null?'—':r.options[r.your_answer]} · Correct: {r.options[r.correct_answer]}</p><p>{r.explanation}</p></div>)}</>}
    </div>:<div className="ce-card">No result yet. Start an exam.</div>)}
   {!actual&&section==='certificate'&&<div className="ce-card">
     <h2>Certificate readiness: {readiness}/100</h2>
     <label className="ce-field">Student name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Name on certificate"/></label>
     <label className="ce-field">Modules mastered {modules}/15<input type="range" min={0} max={15} value={modules} onChange={e=>setModules(+e.target.value)}/></label>
     <label className="ce-field">Labs completed {labs}/20<input type="range" min={0} max={20} value={labs} onChange={e=>setLabs(+e.target.value)}/></label>
     <label className="ce-field">Skill badges {badges}/10<input type="range" min={0} max={10} value={badges} onChange={e=>setBadges(+e.target.value)}/></label>
     <div className="ce-cert"><small>LASAK EDU · SIMULATED PREVIEW</small><h2>Certificate of Completion</h2>
       <p>Digital Marketing with AI Agents</p><h3>{name||'Your Name'}</h3>
       <p>Exam score {result?result.score+'%':'—'} · Readiness {readiness}/100</p>
       <p>{result?.certificate_eligible?'Eligible — issued after trainer verification.':'Not eligible yet: pass mock 70%+ and readiness 85+.'}</p></div>
    </div>}
   {!actual&&section==='tasks'&&<div>{tasks.map(t=><div key={t.id} className="ce-card ce-task">
     <div><b>{t.id}. {t.title}</b> <span>{t.xp} XP · {t.status||'available'}</span><p>{t.brief}</p><small>{t.criteria.join(' · ')}</small></div>
     <button onClick={()=>gradeTask(t.id)}>Check task</button></div>)}
     {grade&&<div className="ce-card">{grade.passed?'✅ Passed +'+grade.xp+' XP':'Not yet'} {(grade.feedback||[]).join(' ')}</div>}</div>}
  </div>
  <aside className="ce-side"><h3>Menu</h3>
   {([['exam',actual?'Exam':'Practice Exam'],['result',actual?'Result':'Result & Review'],['certificate','Certificate'],['tasks','Student Tasks']] as [string,string][]).filter(([k])=>!actual||(k!=='certificate'&&k!=='tasks')).map(([k,l])=>
    <button key={k} className={section===k?'active':''} onClick={()=>{setSection(k as any);
      /* Certificate check counts only after a result, so the starter
         readiness sliders cannot pre-tick it. */
      if(k==='certificate'&&result)setGuide(g=>({...g,certificateChecked:true}));}}>{l}</button>)}
   <div className="ce-sidebox">Pass mark <b>70%</b> (70% or more to pass)<br/>Answered <b>{answered}/{qs.length}</b><br/>Flagged <b>{flagged.length}</b>{!actual&&<><br/>Readiness <b>{result||modules||labs||badges?`${readiness}/100`:'— (starts empty)'}</b></>}</div>
  </aside>
 </div>;
}
