"""Practice Exam + Certificate — digital marketing platform, Google-certification style.
Learn -> Labs -> Badges -> Practice Exam -> Certificate. SIMULATED, own branding.
Workspace: {mode, exam_type practice|mock, answers:{qid:option_index}, flagged:[qid],
 time_used_sec, student_name, modules_mastered, labs_completed, badges_earned}
Parent wiring: CERTEXAM_URLPATTERNS under api/v1/simulators/"""
import copy, hashlib, json
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun
ENGINE_VERSION="certexam-engine-v1"
LABEL="SIMULATED educational data — practice exam, not an official certification"
TOOL_NAME="Practice Exam & Certificate"
PASS_MARK=70
QUESTIONS=json.loads(r'''[{"id": 1, "module": "M01 Fundamentals", "domain": "Foundations", "question": "A clothing brand wants online sales. First step?", "options": ["Buy followers", "Define audience, offer and goal", "Post daily randomly", "Copy competitor logo"], "answer": 1, "explanation": "Strategy starts with audience, offer and a measurable goal."}, {"id": 2, "module": "M01 Fundamentals", "domain": "Foundations", "question": "Which is a SMART goal?", "options": ["Get famous", "More sales soon", "40 orders/month at CPA under \u20b9550 in 30 days", "Post more"], "answer": 2, "explanation": "Specific, measurable, time-bound with a cost limit."}, {"id": 3, "module": "M02 Website/Landing", "domain": "Foundations", "question": "Landing page converts poorly. First check?", "options": ["Logo colour only", "Message match, speed, CTA, trust proof", "Add popups", "Remove price"], "answer": 1, "explanation": "Relevance, speed, clear CTA and proof drive conversion."}, {"id": 4, "module": "M02 Website/Landing", "domain": "Foundations", "question": "Above-the-fold must show?", "options": ["Full company history", "Headline, benefit, CTA", "Only banner image", "Footer links"], "answer": 1, "explanation": "Visitor must know offer and next action immediately."}, {"id": 5, "module": "M03 SEO", "domain": "Organic", "question": "Search intent for 'best kurti under 999' is?", "options": ["Navigational", "Transactional/commercial", "Informational only", "Local job search"], "answer": 1, "explanation": "Price + best signals buying comparison intent."}, {"id": 6, "module": "M03 SEO", "domain": "Organic", "question": "Good title tag practice?", "options": ["Keyword stuffing", "Unique, keyword + benefit, readable", "Same title all pages", "Only brand name"], "answer": 1, "explanation": "Unique descriptive titles help ranking and clicks."}, {"id": 7, "module": "M04 Content", "domain": "Organic", "question": "Content pillar means?", "options": ["One viral post", "Core topic cluster supporting business goal", "Paid ad set", "Hashtag list"], "answer": 1, "explanation": "Pillars organise content around audience needs and offers."}, {"id": 8, "module": "M04 Content", "domain": "Organic", "question": "Best hook for a reel?", "options": ["Hello guys welcome", "Stop wasting ad budget on broad keywords", "Long intro logo", "No text"], "answer": 1, "explanation": "Specific pain-point hook in first seconds."}, {"id": 9, "module": "M05 Social", "domain": "Organic", "question": "Social calendar should balance?", "options": ["Only offers", "Educate, entertain, proof, offer", "Only memes", "Repost competitors"], "answer": 1, "explanation": "Balanced pillars build trust and sales."}, {"id": 10, "module": "M05 Social", "domain": "Organic", "question": "Caption CTA example?", "options": ["Nice post", "DM 'KURTI' for price and sizes", "Like please please", "No CTA ever"], "answer": 1, "explanation": "One clear keyword CTA drives enquiries."}, {"id": 11, "module": "M06 Google Ads", "domain": "Paid Ads", "question": "RSA minimum good practice?", "options": ["1 headline", "10+ varied headlines, keyword in copy", "Copy competitor ads", "No descriptions"], "answer": 1, "explanation": "Varied headlines improve relevance and ad strength."}, {"id": 12, "module": "M06 Google Ads", "domain": "Paid Ads", "question": "Negative keywords help by?", "options": ["Increasing CPC", "Blocking irrelevant searches and waste", "Hiding ads", "Raising budget"], "answer": 1, "explanation": "Negatives cut waste spend."}, {"id": 13, "module": "M07 Meta Ads", "domain": "Paid Ads", "question": "Meta campaign structure is?", "options": ["Ad > Campaign", "Campaign > Ad Set > Ad", "Only posts", "Page > Group"], "answer": 1, "explanation": "Objective at campaign, audience/budget at ad set, creative at ad."}, {"id": 14, "module": "M07 Meta Ads", "domain": "Paid Ads", "question": "Retargeting audience example?", "options": ["Cold lookalike only", "Website visitors last 30 days", "Random city", "Followers of competitor"], "answer": 1, "explanation": "Warm visitors retargeted with proof/offer."}, {"id": 15, "module": "M08 Email/WhatsApp", "domain": "Lifecycle", "question": "Email list rule in India (DPDP)?", "options": ["Buy lists", "Explicit opt-in, easy unsubscribe", "Pre-ticked consent", "Spam daily"], "answer": 1, "explanation": "Consent and withdrawal are required."}, {"id": 16, "module": "M08 Email/WhatsApp", "domain": "Lifecycle", "question": "WhatsApp marketing message needs?", "options": ["Any text anytime", "Opt-in + approved template outside 24h window", "Personal number blast", "No opt-out"], "answer": 1, "explanation": "Template + opt-in rules apply outside session window."}, {"id": 17, "module": "M09 GA4", "domain": "Analytics", "question": "GA4 key event for ecommerce?", "options": ["Page view only", "Purchase", "Scroll", "Session start"], "answer": 1, "explanation": "Purchase is primary revenue conversion."}, {"id": 18, "module": "M09 GA4", "domain": "Analytics", "question": "UTM parameters are used to?", "options": ["Speed site", "Track campaign source/medium/campaign", "Hide traffic", "Replace GA4"], "answer": 1, "explanation": "UTMs attribute traffic correctly."}, {"id": 19, "module": "M10 AI Fundamentals", "domain": "AI", "question": "LLM hallucination means?", "options": ["Fast answer", "Confident but wrong output", "Image generation", "Token limit"], "answer": 1, "explanation": "Verify facts; AI can invent."}, {"id": 20, "module": "M10 AI Fundamentals", "domain": "AI", "question": "Best AI use in marketing?", "options": ["Fake reviews", "Draft variants, human checks facts", "Auto-send spam", "Copy competitor site"], "answer": 1, "explanation": "AI drafts, human owns accuracy and ethics."}, {"id": 21, "module": "M11 Prompt Engineering", "domain": "AI", "question": "Strong prompt includes?", "options": ["Write something", "Role, context, task, format, constraints", "Only keyword", "No audience"], "answer": 1, "explanation": "Structure improves output quality."}, {"id": 22, "module": "M11 Prompt Engineering", "domain": "AI", "question": "Few-shot prompting means?", "options": ["Few words", "Give examples of desired output", "No examples", "Ask many times"], "answer": 1, "explanation": "Examples teach pattern/format."}, {"id": 23, "module": "M12 Agent Fundamentals", "domain": "Agents", "question": "AI agent differs from chatbot by?", "options": ["Bigger font", "Goal + tools + multi-step actions", "Only chat", "No memory ever"], "answer": 1, "explanation": "Agents plan and act with tools toward a goal."}, {"id": 24, "module": "M12 Agent Fundamentals", "domain": "Agents", "question": "Agent guardrail example?", "options": ["Unlimited spend", "Human approval before sending/paying", "Share passwords", "No logs"], "answer": 1, "explanation": "Approval gates prevent costly mistakes."}, {"id": 25, "module": "M13 Agents for Marketing", "domain": "Agents", "question": "Marketing agent task example?", "options": ["Delete CRM", "Research competitors and draft report", "Fake testimonials", "Buy followers"], "answer": 1, "explanation": "Research + draft with human review."}, {"id": 26, "module": "M13 Agents for Marketing", "domain": "Agents", "question": "Agent output must be?", "options": ["Trusted blindly", "Checked against source data", "Posted instantly", "Hidden"], "answer": 1, "explanation": "Verify before publishing."}, {"id": 27, "module": "M14 Workflow Automation", "domain": "Agents", "question": "Webhook is?", "options": ["Website logo", "HTTP callback when event happens", "Email subject", "Ad format"], "answer": 1, "explanation": "Webhooks push event data to another system."}, {"id": 28, "module": "M14 Workflow Automation", "domain": "Agents", "question": "Automation error handling should include?", "options": ["Ignore failures", "Retry, log, alert human", "Delete workflow", "Spam retry forever"], "answer": 1, "explanation": "Retries with limits + alerts."}, {"id": 29, "module": "M15 Analytics Agent", "domain": "Agents", "question": "CPA rises 46%. Agent should first?", "options": ["Double budget", "Check tracking, CPC, conversion rate, landing page", "Stop all ads", "Change logo"], "answer": 1, "explanation": "Diagnose funnel before spending more."}, {"id": 30, "module": "M15 Analytics Agent", "domain": "Agents", "question": "Good report insight format?", "options": ["Numbers only", "What happened, why, next action", "Long raw table", "Blame algorithm"], "answer": 1, "explanation": "Insight + cause + action."}, {"id": 31, "module": "M16 CRM/Lead Agent", "domain": "Agents", "question": "Hot lead SLA best practice?", "options": ["Reply next week", "Fast response, minutes not days", "Ignore duplicates", "No owner"], "answer": 1, "explanation": "Speed-to-lead improves conversion."}, {"id": 32, "module": "M16 CRM/Lead Agent", "domain": "Agents", "question": "Lead scoring uses?", "options": ["Name length", "Fit + intent signals", "Random", "Only city"], "answer": 1, "explanation": "Fit and behaviour predict quality."}, {"id": 33, "module": "M17 Security", "domain": "Agents", "question": "API key safety?", "options": ["Paste in chat", "Store in secret manager/env, rotate if exposed", "Share in screenshot", "Commit to GitHub"], "answer": 1, "explanation": "Secrets stay out of code/chat."}, {"id": 34, "module": "M17 Security", "domain": "Agents", "question": "Least privilege means?", "options": ["Owner for everyone", "Only access needed for the job", "No passwords", "Shared admin login"], "answer": 1, "explanation": "Minimum necessary access."}, {"id": 35, "module": "M18 Capstone", "domain": "Capstone", "question": "Capstone portfolio should show?", "options": ["Only certificate", "Strategy, campaigns, results, learnings with proof", "Copied work", "Fake metrics"], "answer": 1, "explanation": "Evidence of real work and honest numbers."}, {"id": 36, "module": "M18 Capstone", "domain": "Capstone", "question": "Client report ROAS 2.5 means?", "options": ["Profit guaranteed", "\u20b92.50 revenue per \u20b91 ad spend", "2.5% CTR", "250 orders"], "answer": 1, "explanation": "ROAS = revenue / ad spend."}]''')
EXAMS={"practice":{"questions":18,"minutes":25,"label":"Practice Exam — 18 questions / 25 min"},
       "mock":{"questions":36,"minutes":60,"label":"Mock Certification Exam — 36 questions / 60 min"}}
def exam_questions(exam_type):
    if exam_type=="mock": return QUESTIONS
    # one per module M01-M18 (first of each pair)
    return QUESTIONS[::2]
def public_questions(exam_type):
    return [{k:v for k,v in q.items() if k not in ("answer","explanation")} for q in exam_questions(exam_type)]
def simulate(ws):
    ws=ws or {}; exam_type=ws.get("exam_type") if ws.get("exam_type") in EXAMS else "practice"
    qs=exam_questions(exam_type); answers=ws.get("answers") or {}
    def ans(q):
        v=answers.get(str(q["id"]), answers.get(q["id"]))
        return v
    correct=sum(1 for q in qs if ans(q)==q["answer"])
    answered=sum(1 for q in qs if ans(q) is not None)
    score=round(correct*100/len(qs)) if qs else 0
    domains={}
    for q in qs:
        d=domains.setdefault(q["domain"],{"correct":0,"total":0}); d["total"]+=1
        if ans(q)==q["answer"]: d["correct"]+=1
    for d in domains.values(): d["score"]=round(d["correct"]*100/d["total"])
    modules=min(18,max(0,int(ws.get("modules_mastered") or 0)))
    labs=min(20,max(0,int(ws.get("labs_completed") or 0)))
    badges=min(10,max(0,int(ws.get("badges_earned") or 0)))
    readiness=round(score*0.4 + modules/18*30 + labs/20*20 + badges/10*10)
    passed=score>=PASS_MARK
    crit=[]
    if answered < len(qs): crit.append({"code":"unanswered","detail":f"{len(qs)-answered} questions unanswered."})
    if int(ws.get("time_used_sec") or 0) > EXAMS[exam_type]["minutes"]*60:
        crit.append({"code":"overtime","detail":"Time limit exceeded."})
    eligible=bool(passed and readiness>=85 and ws.get("student_name"))
    return {"label":LABEL,"tool":TOOL_NAME,"exam_type":exam_type,"score":score,
      "quality_score":score,"correct":correct,"total":len(qs),"answered":answered,
      "passed":passed,"pass_mark":PASS_MARK,"domains":domains,
      "flagged":ws.get("flagged") or [],"readiness":readiness,
      "certificate_eligible":eligible,
      "certificate":{"student_name":ws.get("student_name") or "Your Name",
        "title":"Digital Marketing with AI Agents — Certificate of Completion",
        "score":score,"readiness":readiness,"eligible":eligible,
        "note":"Preview only — issued after trainer verification."},
      "review":[{"id":q["id"],"module":q["module"],"domain":q["domain"],
        "question":q["question"],"options":q["options"],"your_answer":ans(q),
        "correct_answer":q["answer"],"explanation":q["explanation"],
        "is_correct":ans(q)==q["answer"]} for q in qs],
      "critical_failures":crit,
      "feedback":["PASS — certificate readiness next." if passed else f"Below {PASS_MARK}% — revise weak domains and retry.",
                  "Weakest domain: "+(min(domains,key=lambda k:domains[k]["score"]) if domains else "-")]}
TASKS=[
 {"id":1,"xp":50,"title":"Complete a practice exam","brief":"Answer all 18 practice questions (M01-M18).","criteria":["18 answered"]},
 {"id":2,"xp":70,"title":"Pass practice at 70%+","brief":"Score 70% or more in practice exam.","criteria":["Score 70+"]},
 {"id":3,"xp":60,"title":"Flag and review","brief":"Flag 2+ questions and review explanations after submit.","criteria":["2+ flagged","Submitted"]},
 {"id":4,"xp":90,"title":"Complete full mock exam","brief":"Answer all 36 mock questions across all domains.","criteria":["36 answered","All domains"]},
 {"id":5,"xp":120,"title":"Certificate ready","brief":"Pass mock, readiness 85+, name on certificate preview.","criteria":["Mock pass 70+","Readiness 85+","Name set"]},
]
TASK_BY_ID={t["id"]:t for t in TASKS}; TOTAL_XP=sum(t["xp"] for t in TASKS)
def _c(label,target,achieved,met,hint): return {"label":label,"target":target,"achieved":achieved,"met":bool(met),"hint":hint}
def grade_task(task_id,ws):
    sim=simulate(ws); flagged=len(ws.get("flagged") or [])
    checks={
     1:[_c("Practice answered","18/18",sim["answered"],ws.get("exam_type")!="mock" and sim["answered"]>=18,"Finish practice exam")],
     2:[_c("Practice score","70+",sim["score"],ws.get("exam_type")!="mock" and sim["score"]>=70,"Revise weak domains")],
     3:[_c("Flagged","2+",flagged,flagged>=2,"Flag doubtful questions"),_c("Submitted","yes",sim["answered"],sim["answered"]>0,"Submit exam")],
     4:[_c("Mock answered","36/36",sim["answered"],ws.get("exam_type")=="mock" and sim["answered"]>=36,"Complete mock"),_c("Domains","8",len(sim["domains"]),len(sim["domains"])>=8,"Mock covers all")],
     5:[_c("Mock pass","70+",sim["score"],ws.get("exam_type")=="mock" and sim["passed"],"Pass mock"),_c("Readiness","85+",sim["readiness"],sim["readiness"]>=85,"Master modules, labs, badges"),_c("Name","set",bool(ws.get("student_name")),bool(ws.get("student_name")),"Enter name for certificate")],
    }
    rows=checks[int(task_id)]; passed=all(r["met"] for r in rows)
    t=TASK_BY_ID[int(task_id)]
    return {"task_id":int(task_id),"title":t["title"],"passed":passed,"xp":t["xp"] if passed else 0,
      "xp_available":t["xp"],"criteria":rows,"quality_score":sim["score"],
      "critical_failures":[],"feedback":sim["feedback"]}
def public_tasks(progress=None):
    progress=progress or {}; out=[]; unlocked=True
    for t in TASKS:
        p=progress.get(t["id"],{})
        status="passed" if p.get("passed") else "available" if unlocked else "locked"
        if not p.get("passed"): unlocked=False
        out.append({**t,"status":status,"best_score":p.get("best_score")})
    return {"label":LABEL,"tool":TOOL_NAME,"total_xp":TOTAL_XP,
      "xp_earned":sum(t["xp"] for t in TASKS if progress.get(t["id"],{}).get("passed")),"tasks":out}
def reference_workspace():
    return {"mode":"independent","exam_type":"mock",
      "answers":{str(q["id"]):q["answer"] for q in QUESTIONS},
      "flagged":[1,6,12],"time_used_sec":1800,"student_name":"Demo Student",
      "modules_mastered":18,"labs_completed":20,"badges_earned":10}
def starter_workspace():
    return {"mode":"guided","exam_type":"practice","answers":{},"flagged":[],
      "time_used_sec":0,"student_name":"","modules_mastered":0,"labs_completed":0,"badges_earned":0}
SCENARIO={"label":LABEL,"tool":TOOL_NAME,"pass_mark":PASS_MARK,"exams":EXAMS,
  "domains":sorted({q["domain"] for q in QUESTIONS}),
  "modules":[f"M{i:02d}" for i in range(1,19)],
  "practice_questions":public_questions("practice"),
  "mock_questions":public_questions("mock"),
  "starter_workspace":starter_workspace()}
def _digest(o): return hashlib.sha256(json.dumps(o,sort_keys=True,default=str).encode()).hexdigest()[:24]
def _progress(user):
    progress={}
    for run in SimulationRun.objects.filter(user=user,scenario__startswith="certexam-task-"):
        try: tid=int(run.scenario.rsplit("-",1)[1])
        except Exception: continue
        e=progress.setdefault(tid,{"passed":False,"best_score":0})
        if run.result.get("passed"): e["passed"]=True
        e["best_score"]=max(e["best_score"],run.result.get("quality_score",0))
    return progress
class CertExamScenarioView(APIView):
    def get(self,request): return Response(SCENARIO)
class CertExamSimulateView(APIView):
    def post(self,request):
        ws=request.data.get("workspace") or request.data; result=simulate(ws)
        SimulationRun.objects.get_or_create(
          idempotency_key=f"certexam-sim:{request.user.id}:{ENGINE_VERSION}:{_digest(ws)}",
          defaults={"user":request.user,"scenario":"certexam","inputs":{"workspace":ws},"result":result})
        return Response(result)
class CertExamTasksView(APIView):
    def get(self,request): return Response(public_tasks(_progress(request.user)))
class CertExamTaskGradeView(APIView):
    def post(self,request):
        task_id=request.data.get("task_id"); ws=request.data.get("workspace") or {}
        if task_id not in TASK_BY_ID: return Response({"detail":"Unknown task"},status=400)
        prog=_progress(request.user)
        if task_id>1 and not prog.get(task_id-1,{}).get("passed"):
            return Response({"detail":"Previous task locked"},status=403)
        result=grade_task(task_id,ws)
        SimulationRun.objects.get_or_create(
          idempotency_key=f"certexam-task:{request.user.id}:{task_id}:{_digest(ws)}",
          defaults={"user":request.user,"scenario":f"certexam-task-{task_id}",
                    "inputs":{"workspace":ws},"result":result})
        return Response(result)
CERTEXAM_URLPATTERNS=[
 path("certexam/scenario/",CertExamScenarioView.as_view()),
 path("certexam/simulate/",CertExamSimulateView.as_view()),
 path("certexam/tasks/",CertExamTasksView.as_view()),
 path("certexam/tasks/grade/",CertExamTaskGradeView.as_view()),
]
