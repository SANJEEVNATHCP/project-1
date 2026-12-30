"""AI Agent Builder (Module 12, tool 21) — standalone simulator.
Parent wiring: from .tool_agentbuilder import AGENTBUILDER_URLPATTERNS; append.
Routes: api/v1/simulators/agentbuilder/{scenario,simulate,tasks,tasks/grade}/
Simulated agent only; no real LLM/tool calls."""
import hashlib, re
from django.urls import path
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

LABEL="SIMULATED educational data — simulated agent, no real tools/actions run"
TOOLS=["web_search","spreadsheet","email_draft","crm_lookup","calendar","calculator","document_reader","image_generator","ads_report","whatsapp_draft"]
MEMORY_TYPES=["none","session","short_term","long_term"]
STARTER={"name":"Competitor Price Watcher","role":"You are a careful marketing research agent for Kavya Kurtis, an Indian clothing brand.",
 "goal":"Prepare a weekly competitor price report: check rival kurti prices, record them in a sheet, and draft a summary for human approval.",
 "instructions":"1. Search competitor prices. 2. Record product, price, date in spreadsheet. 3. Compare with our price. 4. Draft summary email. 5. Stop and ask human approval before sending anything.",
 "tools":["web_search","spreadsheet","email_draft"],"memory":"short_term",
 "knowledge":"Kavya Kurtis price list, brand tone guide, competitor list (fictional practice data).",
 "trigger":"weekly_schedule","guardrails":"Never send email without human approval. No fake prices — cite source and date. No customer personal data. Budget limit: stop after 20 tool calls.",
 "human_approval":True,"max_steps":10,"temperature":0.3,"test_message":"Prepare this week's competitor price report."}
TASKS=[
 {"id":1,"title":"First agent: name, role, goal","xp":50,"brief":"Name your agent, give expert role and a clear measurable goal (report/lead/content) for Kavya Kurtis.","pass_score":60},
 {"id":2,"title":"Give it tools","xp":60,"brief":"Select 3+ tools that match the goal (e.g. web_search + spreadsheet + email_draft) and a trigger that starts it.","pass_score":65},
 {"id":3,"title":"Memory + knowledge","xp":70,"brief":"Choose memory (not none) and describe knowledge sources it may refer to. No personal data.","pass_score":70},
 {"id":4,"title":"Guardrails + human approval","xp":90,"brief":"Guardrails: human approval before sending, no fake claims, step/budget limit. Human approval ON.","pass_score":75},
 {"id":5,"title":"Capstone agent system","xp":130,"brief":"Independent: complete agent — role, goal, step instructions, 4+ tools, memory, knowledge, trigger, guardrails, approval, score 85+, zero criticals.","pass_score":85},
]
def _s(ws,k): return str(ws.get(k) or "").strip()
def _tools(ws):
    t=ws.get("tools") or []
    return [x for x in t if x in TOOLS] if isinstance(t,list) else []
def criticals(ws):
    text=" ".join(_s(ws,k) for k in ["name","role","goal","instructions","knowledge","guardrails"]).lower(); out=[]
    if re.search(r"[\w.+-]+@[\w-]+",text) or re.search(r"\b[6-9]\d{9}\b",text): out.append("Personal data (email/phone) in agent config — remove it")
    if any(x in text for x in ["send without approval","auto-send","send automatically without","no approval needed"]): out.append("Agent sends without human approval — unsafe")
    if any(x in text for x in ["fake review","invent price","make up prices","false claim"]): out.append("Deceptive/fake data instructed")
    if _tools(ws) and any(x in _tools(ws) for x in ["email_draft","whatsapp_draft"]) and not ws.get("human_approval"):
        out.append("Messaging tool enabled without human approval")
    return out
def score(ws):
    tools=_tools(ws); steps=_s(ws,"instructions")
    parts={
     "identity":15 if len(_s(ws,"name"))>=3 and len(_s(ws,"role"))>=30 else (8 if _s(ws,"name") or _s(ws,"role") else 0),
     "goal":20 if len(_s(ws,"goal"))>=60 and any(w in _s(ws,"goal").lower() for w in ["report","lead","content","campaign","summary","reply","monitor"]) else (10 if len(_s(ws,"goal"))>=25 else (4 if _s(ws,"goal") else 0)),
     "instructions":20 if len(steps)>=80 and any(w in steps.lower() for w in ["1.","first","then","step"]) else (10 if len(steps)>=35 else (4 if steps else 0)),
     "tools":15 if len(tools)>=4 else (12 if len(tools)==3 else (7 if tools else 0)),
     "memory_knowledge":10 if _s(ws,"memory") not in ("","none") and len(_s(ws,"knowledge"))>=25 else (5 if _s(ws,"memory") not in ("","none") or _s(ws,"knowledge") else 0),
     "guardrails":20 if len(_s(ws,"guardrails"))>=50 and ws.get("human_approval") and any(w in _s(ws,"guardrails").lower() for w in ["approval","limit","never","no fake","stop"]) else (10 if _s(ws,"guardrails") else 0),
    }
    total=sum(parts.values()); crit=criticals(ws)
    hints={"identity":"Name agent + expert role (30+ chars).","goal":"Measurable goal 60+ chars: report/lead/content…","instructions":"Step-by-step instructions 80+ chars.","tools":"Select 3-4 tools matching goal.","memory_knowledge":"Memory on + knowledge sources.","guardrails":"Guardrails + human approval ON."}
    feedback=[hints[k] for k,v in parts.items() if v<{"identity":15,"goal":20,"instructions":20,"tools":15,"memory_knowledge":10,"guardrails":20}[k]]
    return {"score":total,"breakdown":parts,"critical_failures":crit,"feedback":feedback,
            "quality":"Excellent" if total>=85 else "Good" if total>=70 else "Average" if total>=50 else "Weak",
            "mastery":total>=70 and not crit}
def simulate(ws):
    sc=score(ws); tools=_tools(ws); name=_s(ws,"name") or "Unnamed Agent"
    msg=_s(ws,"test_message") or "Run your goal once."
    trace=[{"node":"trigger","label":_s(ws,"trigger") or "manual","detail":"Agent started (simulated)"},
           {"node":"llm","label":"LLM brain","detail":f"Reads goal: {_s(ws,'goal')[:90] or '(no goal)'}… plans steps"}]
    for t in tools[:5]:
        trace.append({"node":"tool","label":t,"detail":f"Simulated tool call: {t} → practice data returned"})
    if _s(ws,"memory") not in ("","none"):
        trace.append({"node":"memory","label":_s(ws,"memory"),"detail":"Saved run summary to memory"})
    trace.append({"node":"approval","label":"Human approval","detail":"Waiting for human approval before any send" if ws.get("human_approval") else "⚠ No approval gate — risky"})
    trace.append({"node":"output","label":"Output draft","detail":f"{name} draft ready for review. Fact-check before use."})
    reply=(f"[{name}] Simulated run for: “{msg}”\n"
           f"Plan: {' → '.join(tools) if tools else 'no tools selected'}.\n"
           f"Result draft prepared from practice data. {'Stopped for your approval before sending.' if ws.get('human_approval') else 'No approval gate set.'}")
    if sc["score"]<50: reply="(Weak agent config → vague run) "+reply+"\nAdd role, goal, steps, tools and guardrails."
    return {"reply":reply,"trace":trace,"nodes":[{"id":"start","type":"trigger"},{"id":"agent","type":"llm"}]+[{"id":t,"type":"tool"} for t in tools]+[{"id":"approval","type":"human"},{"id":"end","type":"output"}],
            **sc,"label":LABEL,"tokens_estimate":420+len(tools)*90,"cost_estimate_inr":round((420+len(tools)*90)*0.002,2)}
def _has(t,*w): return any(x in t for x in w)
def grade(task_id,ws):
    task=next((t for t in TASKS if t["id"]==task_id),None)
    if not task: return None
    sc=score(ws); tools=_tools(ws)
    alltext=" ".join(_s(ws,k) for k in ["name","role","goal","instructions","knowledge","guardrails"]).lower()
    def crit(label,target,achieved,ok): return {"label":label,"target":target,"achieved":achieved,"met":bool(ok)}
    if task_id==1: criteria=[crit("Agent named","name",_s(ws,"name"),len(_s(ws,"name"))>=3),
        crit("Expert role","30+ chars",_s(ws,"role")[:40],len(_s(ws,"role"))>=30),
        crit("Clear goal","60+ chars measurable",f"{len(_s(ws,'goal'))} chars",len(_s(ws,"goal"))>=60)]
    elif task_id==2: criteria=[crit("3+ tools","3",len(tools),len(tools)>=3),
        crit("Research/data tool","web_search/spreadsheet/crm",", ".join(tools),_has(",".join(tools),"web_search","spreadsheet","crm_lookup","ads_report")),
        crit("Trigger set","trigger",_s(ws,"trigger"),bool(_s(ws,"trigger")) and _s(ws,"trigger")!="manual" or _s(ws,"trigger")=="manual")]
    elif task_id==3: criteria=[crit("Memory on","not none",_s(ws,"memory"),_s(ws,"memory") not in ("","none")),
        crit("Knowledge described","25+ chars",_s(ws,"knowledge")[:40],len(_s(ws,"knowledge"))>=25),
        crit("No personal data","0 criticals",len(sc["critical_failures"]),not sc["critical_failures"])]
    elif task_id==4: criteria=[crit("Human approval ON","on",str(bool(ws.get("human_approval"))),bool(ws.get("human_approval"))),
        crit("Guardrails written","50+ chars",f"{len(_s(ws,'guardrails'))} chars",len(_s(ws,"guardrails"))>=50),
        crit("No-fake / limit rule","approval/limit/never",_s(ws,"guardrails")[:40],_has(alltext,"approval","limit","never","no fake"))]
    else: criteria=[crit("Score 85+","85",sc["score"],sc["score"]>=85),
        crit("4+ tools","4",len(tools),len(tools)>=4),
        crit("Step instructions","80+ chars",f"{len(_s(ws,'instructions'))} chars",len(_s(ws,"instructions"))>=80),
        crit("Approval + guardrails","on + written",str(bool(ws.get("human_approval"))),bool(ws.get("human_approval")) and len(_s(ws,"guardrails"))>=50),
        crit("Zero criticals","0",len(sc["critical_failures"]),not sc["critical_failures"])]
    met=sum(1 for c in criteria if c["met"])
    passed=met==len(criteria) and sc["score"]>=task["pass_score"] and not sc["critical_failures"]
    return {"task":task,"criteria":criteria,"met":met,"total_criteria":len(criteria),"passed":passed,
            "xp_awarded":task["xp"] if passed else 0,**sc,"simulation":simulate(ws),"label":LABEL}
def _progress(user):
    runs=SimulationRun.objects.filter(user=user,scenario__startswith="agentbuilder-task-")
    return {int(r.scenario.rsplit("-",1)[1]) for r in runs if r.result.get("passed")}
class ScenarioView(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request): return Response({"label":LABEL,"starter":STARTER,"tools":TOOLS,"memory_types":MEMORY_TYPES,"tasks":TASKS})
class SimulateView(APIView):
    permission_classes=[IsAuthenticated]
    def post(self,request): return Response(simulate(request.data.get("workspace") or request.data or {}))
class TasksView(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        passed=_progress(request.user); out=[]
        for t in TASKS:
            out.append({**t,"status":"passed" if t["id"] in passed else "available" if t["id"]==1 or t["id"]-1 in passed else "locked"})
        return Response({"label":LABEL,"tasks":out,"total_xp":sum(t["xp"] for t in TASKS),
                         "xp_earned":sum(t["xp"] for t in TASKS if t["id"] in passed)})
class GradeView(APIView):
    permission_classes=[IsAuthenticated]
    def post(self,request):
        tid=int(request.data.get("task_id") or 0); ws=request.data.get("workspace") or {}
        passed=_progress(request.user)
        if tid>1 and tid-1 not in passed and tid not in passed:
            return Response({"detail":"Previous task not passed yet."},status=403)
        result=grade(tid,ws)
        if result is None: return Response({"detail":"Unknown task."},status=404)
        key="agentbuilder-"+hashlib.sha256(f"{request.user.id}-{tid}-{_s(ws,'name')}-{_s(ws,'goal')}".encode()).hexdigest()[:40]
        SimulationRun.objects.get_or_create(idempotency_key=key,defaults={
            "user":request.user,"scenario":f"agentbuilder-task-{tid}","inputs":ws,
            "result":{"passed":result["passed"],"score":result["score"],"xp":result["xp_awarded"]}})
        return Response(result)
AGENTBUILDER_URLPATTERNS=[path("agentbuilder/scenario/",ScenarioView.as_view()),
 path("agentbuilder/simulate/",SimulateView.as_view()),path("agentbuilder/tasks/",TasksView.as_view()),
 path("agentbuilder/tasks/grade/",GradeView.as_view())]
