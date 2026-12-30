"""AI Model Configuration Dashboard (Module 12, tool 22) — standalone simulator.
Parent wiring: from .tool_modelconfig import MODELCONFIG_URLPATTERNS; append.
Routes: api/v1/simulators/modelconfig/{scenario,simulate,tasks,tasks/grade}/
Simulated providers/models/prices only; no real API calls or keys."""
import hashlib
from django.urls import path
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

LABEL = "SIMULATED educational data — fictional providers, models and prices; verify live pricing before real use"

MODELS = [
 {"id":"swift-mini","name":"Swift Mini","provider":"Provider A","tier":"Fast / cheap","context_tokens":32000,
  "input_inr_per_1k":0.08,"output_inr_per_1k":0.24,"base_latency_ms":650,"quality":72,
  "supports":{"json":True,"tools":True,"vision":False,"streaming":True},"best_for":"Classification, support replies, tagging"},
 {"id":"balanced-pro","name":"Balanced Pro","provider":"Provider A","tier":"Balanced","context_tokens":128000,
  "input_inr_per_1k":0.42,"output_inr_per_1k":1.25,"base_latency_ms":1400,"quality":88,
  "supports":{"json":True,"tools":True,"vision":True,"streaming":True},"best_for":"Marketing agents, content, CRM summaries"},
 {"id":"reasoning-max","name":"Reasoning Max","provider":"Provider B","tier":"Reasoning","context_tokens":200000,
  "input_inr_per_1k":1.80,"output_inr_per_1k":5.40,"base_latency_ms":4200,"quality":96,
  "supports":{"json":True,"tools":True,"vision":True,"streaming":False},"best_for":"Analytics, planning, hard decisions"},
 {"id":"creative-xl","name":"Creative XL","provider":"Provider B","tier":"Creative","context_tokens":64000,
  "input_inr_per_1k":0.65,"output_inr_per_1k":1.95,"base_latency_ms":1900,"quality":90,
  "supports":{"json":False,"tools":False,"vision":True,"streaming":True},"best_for":"Ad copy, captions, campaign ideas"},
 {"id":"local-small","name":"Local Small","provider":"Self-hosted","tier":"Private / offline","context_tokens":16000,
  "input_inr_per_1k":0.02,"output_inr_per_1k":0.02,"base_latency_ms":2400,"quality":64,
  "supports":{"json":True,"tools":False,"vision":False,"streaming":True},"best_for":"Private drafts, low-volume internal tasks"},
]
MODEL_BY_ID = {m["id"]: m for m in MODELS}
USE_CASES = ["customer_support","ad_copy","json_extraction","analytics","crm_agent","content"]
STARTER = {
 "use_case":"crm_agent","model":"balanced-pro","temperature":0.4,"top_p":0.9,"max_tokens":800,
 "response_format":"text","streaming":True,"timeout_ms":8000,"retries":2,
 "fallback_enabled":True,"fallback_model":"swift-mini","routing_strategy":"balanced",
 "daily_requests":500,"avg_input_tokens":900,"monthly_budget_inr":15000,
 "cache_enabled":True,"pii_filter":True,"moderation":True,
}
TASKS = [
 {"id":1,"title":"Fast, cheap support model","xp":50,"pass_score":70,
  "brief":"Customer support: latency p50 ≤ 1,200 ms, temperature ≤ 0.3, daily cost ≤ ₹150, streaming on."},
 {"id":2,"title":"Creative ad-copy setup","xp":60,"pass_score":70,
  "brief":"Ad copy: quality ≥ 85, temperature 0.7–1.0, max tokens ≥ 500, streaming on."},
 {"id":3,"title":"Structured JSON extraction","xp":70,"pass_score":70,
  "brief":"JSON extraction: response format JSON on a JSON-capable model, temperature ≤ 0.2, PII filter on."},
 {"id":4,"title":"Production fallback & routing","xp":80,"pass_score":70,
  "brief":"Fallback enabled on a different provider, retries ≥ 2, timeout ≥ 6,000 ms, routing strategy set."},
 {"id":5,"title":"Capstone production config","xp":120,"pass_score":85,
  "brief":"Independent: score 85+, within monthly budget, fallback + guardrails on, zero criticals."},
]

def _num(ws,k,default=0):
    try: return float(ws.get(k,default))
    except (TypeError,ValueError): return float(default)
def _model(ws): return MODEL_BY_ID.get(str(ws.get("model") or ""), MODELS[1])
def _fallback(ws): return MODEL_BY_ID.get(str(ws.get("fallback_model") or ""))

def estimate(ws):
    m=_model(ws); fb=_fallback(ws)
    daily_req=max(0,_num(ws,"daily_requests",500)); avg_in=max(0,_num(ws,"avg_input_tokens",900))
    max_out=max(1,_num(ws,"max_tokens",800)); avg_out=min(max_out, max_out*0.55+120)
    cache_discount=0.82 if ws.get("cache_enabled") else 1.0
    per_req=((avg_in/1000)*m["input_inr_per_1k"]+(avg_out/1000)*m["output_inr_per_1k"])*cache_discount
    daily_cost=per_req*daily_req; monthly_cost=daily_cost*30
    temp=_num(ws,"temperature",0.4)
    latency=int(m["base_latency_ms"]*(1+avg_out/4000)*(0.92 if ws.get("streaming") else 1.0))
    p95=int(latency*1.65)
    quality=m["quality"]
    use=str(ws.get("use_case") or "")
    if use in ("customer_support","json_extraction","analytics") and temp>0.6: quality-=round((temp-0.6)*22)
    if use in ("ad_copy","content") and temp<0.5: quality-=round((0.5-temp)*16)
    if use=="analytics" and m["quality"]<85: quality-=8
    if use=="json_extraction" and not m["supports"]["json"]: quality-=25
    quality=max(5,min(99,quality))
    return {"model":m,"fallback_model":fb,"per_request_inr":round(per_req,4),
      "daily_cost_inr":round(daily_cost,2),"monthly_cost_inr":round(monthly_cost,2),
      "latency_p50_ms":latency,"latency_p95_ms":p95,"quality_estimate":quality,
      "avg_output_tokens":round(avg_out),"monthly_requests":int(daily_req*30),
      "budget_used_pct":round(monthly_cost/max(1,_num(ws,"monthly_budget_inr",15000))*100,1)}

def criticals(ws,est=None):
    est=est or estimate(ws); m=est["model"]; out=[]
    use=str(ws.get("use_case") or ""); temp=_num(ws,"temperature",0.4)
    if str(ws.get("response_format"))=="json" and not m["supports"]["json"]:
        out.append(f"{m['name']} does not support JSON mode — extraction will break")
    if use in ("json_extraction","analytics","customer_support") and temp>1.0:
        out.append("Temperature above 1.0 on a factual task — hallucination risk")
    if _num(ws,"max_tokens",800)>m["context_tokens"]:
        out.append("Max tokens exceeds model context window")
    if est["monthly_cost_inr"]>2*max(1,_num(ws,"monthly_budget_inr",15000)):
        out.append("Monthly cost is more than 2× budget")
    if use in ("crm_agent","customer_support","json_extraction") and not ws.get("pii_filter"):
        out.append("PII filter off while handling customer data")
    if _num(ws,"timeout_ms",8000)<est["latency_p50_ms"]:
        out.append("Timeout is below typical latency — most requests will fail")
    if ws.get("fallback_enabled") and str(ws.get("fallback_model"))==str(ws.get("model")):
        out.append("Fallback is the same model — no real backup")
    return out

def score(ws):
    est=estimate(ws); m=est["model"]; use=str(ws.get("use_case") or ""); temp=_num(ws,"temperature",0.4)
    top_p=_num(ws,"top_p",0.9); budget=max(1,_num(ws,"monthly_budget_inr",15000))
    fit=25
    if use=="customer_support" and est["latency_p50_ms"]>1800: fit-=10
    if use=="analytics" and m["quality"]<85: fit-=10
    if use=="ad_copy" and m["quality"]<80: fit-=8
    if use=="json_extraction" and not m["supports"]["json"]: fit-=15
    if use=="crm_agent" and not m["supports"]["tools"]: fit-=8
    params=20
    ideal={"customer_support":(0,0.4),"json_extraction":(0,0.3),"analytics":(0.1,0.6),
           "ad_copy":(0.7,1.1),"content":(0.6,1.0),"crm_agent":(0.2,0.7)}.get(use,(0.2,0.8))
    if not (ideal[0]<=temp<=ideal[1]): params-=8
    if not (0.7<=top_p<=1.0): params-=4
    if not (200<=_num(ws,"max_tokens",800)<=4000): params-=4
    if str(ws.get("response_format"))=="json" and use!="json_extraction": params-=2
    if ws.get("streaming") and not m["supports"]["streaming"]: params-=4
    ratio=est["monthly_cost_inr"]/budget
    cost=20 if ratio<=0.8 else 15 if ratio<=1 else 8 if ratio<=1.5 else 3
    if ws.get("cache_enabled"): cost=min(20,cost+2)
    reliability=0
    if ws.get("fallback_enabled") and est["fallback_model"] and ws.get("fallback_model")!=ws.get("model"): reliability+=8
    if _num(ws,"retries",0)>=2: reliability+=5
    elif _num(ws,"retries",0)>=1: reliability+=3
    if _num(ws,"timeout_ms",0)>=max(6000,est["latency_p95_ms"]): reliability+=5
    elif _num(ws,"timeout_ms",0)>=est["latency_p50_ms"]: reliability+=3
    if str(ws.get("routing_strategy")) in ("balanced","quality","cost","latency"): reliability+=2
    safety=0
    if ws.get("pii_filter"): safety+=6
    if ws.get("moderation"): safety+=5
    if str(ws.get("response_format")) in ("text","json","markdown"): safety+=4
    parts={"model_fit":max(0,fit),"parameters":max(0,params),"cost":cost,
           "reliability":reliability,"safety_format":safety}
    total=sum(parts.values()); crit=criticals(ws,est)
    feedback=[]
    hints={"model_fit":"Pick a model matching the use case (speed for support, quality for analytics, JSON for extraction).",
      "parameters":"Tune temperature/top-p/max tokens for the task type.",
      "cost":"Reduce daily requests, max tokens or pick a cheaper model / enable cache.",
      "reliability":"Add a different-provider fallback, 2+ retries and a safe timeout.",
      "safety_format":"Turn on PII filter + moderation and set a response format."}
    for k,v in parts.items():
        mx={"model_fit":25,"parameters":20,"cost":20,"reliability":20,"safety_format":15}[k]
        if v<mx: feedback.append(hints[k])
    return {"score":total,"breakdown":parts,"critical_failures":crit,"feedback":feedback,
      "quality":"Excellent" if total>=85 else "Good" if total>=70 else "Average" if total>=50 else "Weak",
      "mastery":total>=70 and not crit,"estimate":{k:v for k,v in est.items() if k not in ("model","fallback_model")},
      "model":est["model"],"label":LABEL}

def simulate(ws):
    sc=score(ws); est=sc["estimate"]; m=sc["model"]; use=str(ws.get("use_case") or "crm_agent")
    samples={
     "customer_support":"Namaste! Your kurti order is out for delivery and should reach Coimbatore by tomorrow evening. Reply TRACK for live status.",
     "ad_copy":"Festive cotton, zero fuss ✨ Kavya Kurtis from ₹999 — breathable styles for pooja to office. Free shipping, easy 7-day returns. Shop now!",
     "json_extraction":'{"name":"Priya","city":"Coimbatore","interest":"cotton kurtis","budget_inr":1500,"lead_score":"hot"}',
     "analytics":"Paid search CPA rose 46% while mobile conversion fell. Shift 20% budget to high-intent keywords and fix mobile checkout drop-off first.",
     "crm_agent":"Lead qualified: Priya, Coimbatore, festive kurtis, budget ₹1,500. Next action — WhatsApp catalogue + assign to Tamil-speaking rep.",
     "content":"How to choose breathable cotton kurtis for Tamil Nadu weather: fabric weight, sleeve length, colourfastness and care tips.",
    }
    route=str(ws.get("routing_strategy") or "balanced")
    return {**sc,"sample_output":samples.get(use,samples["crm_agent"]),
      "routing_note":f"Routing '{route}': primary {m['name']} ({m['provider']})"
        +(f", fallback {est and MODEL_BY_ID.get(str(ws.get('fallback_model')),{}).get('name','—')}" if ws.get("fallback_enabled") else ", no fallback"),
      "config_summary":{"model":m["id"],"provider":m["provider"],"temperature":_num(ws,"temperature",0.4),
        "top_p":_num(ws,"top_p",0.9),"max_tokens":int(_num(ws,"max_tokens",800)),
        "response_format":str(ws.get("response_format") or "text"),"streaming":bool(ws.get("streaming"))}}

def grade(task_id,ws):
    task=next((t for t in TASKS if t["id"]==task_id),None)
    if not task: return None
    sc=score(ws); est=sc["estimate"]; m=sc["model"]; fb=MODEL_BY_ID.get(str(ws.get("fallback_model") or ""))
    temp=_num(ws,"temperature",0.4); use=str(ws.get("use_case") or "")
    def crit(label,target,achieved,ok): return {"label":label,"target":target,"achieved":achieved,"met":bool(ok)}
    if task_id==1:
        criteria=[crit("Support use case","customer_support",use,use=="customer_support"),
          crit("Fast response","p50 ≤ 1,200 ms",f"{est['latency_p50_ms']} ms",est["latency_p50_ms"]<=1200),
          crit("Low temperature","≤ 0.3",temp,temp<=0.3),
          crit("Cheap per day","≤ ₹150/day",f"₹{est['daily_cost_inr']}",est["daily_cost_inr"]<=150),
          crit("Streaming on","on","on" if ws.get("streaming") else "off",bool(ws.get("streaming")) and m["supports"]["streaming"])]
    elif task_id==2:
        criteria=[crit("Ad-copy use case","ad_copy",use,use=="ad_copy"),
          crit("High quality model","quality ≥ 85",m["quality"],m["quality"]>=85),
          crit("Creative temperature","0.7–1.0",temp,0.7<=temp<=1.0),
          crit("Room to write","max tokens ≥ 500",int(_num(ws,"max_tokens",0)),_num(ws,"max_tokens",0)>=500),
          crit("Streaming on","on","on" if ws.get("streaming") else "off",bool(ws.get("streaming")))]
    elif task_id==3:
        criteria=[crit("Extraction use case","json_extraction",use,use=="json_extraction"),
          crit("JSON format","json",str(ws.get("response_format")),str(ws.get("response_format"))=="json"),
          crit("JSON-capable model","supports json",m["name"],m["supports"]["json"]),
          crit("Precise temperature","≤ 0.2",temp,temp<=0.2),
          crit("PII filter","on","on" if ws.get("pii_filter") else "off",bool(ws.get("pii_filter")))]
    elif task_id==4:
        criteria=[crit("Fallback enabled","on","on" if ws.get("fallback_enabled") else "off",bool(ws.get("fallback_enabled"))),
          crit("Different provider","≠ primary",fb["provider"] if fb else "none",bool(fb) and fb["provider"]!=m["provider"]),
          crit("Retries","≥ 2",int(_num(ws,"retries",0)),_num(ws,"retries",0)>=2),
          crit("Safe timeout","≥ 6,000 ms",int(_num(ws,"timeout_ms",0)),_num(ws,"timeout_ms",0)>=6000),
          crit("Routing strategy","set",str(ws.get("routing_strategy")),str(ws.get("routing_strategy")) in ("balanced","quality","cost","latency"))]
    else:
        criteria=[crit("Score 85+","85",sc["score"],sc["score"]>=85),
          crit("Within budget","≤ 100%",f"{est['budget_used_pct']}%",est["budget_used_pct"]<=100),
          crit("Fallback on","different model",str(ws.get("fallback_model")),bool(ws.get("fallback_enabled")) and ws.get("fallback_model")!=ws.get("model")),
          crit("Guardrails","PII + moderation","on" if ws.get("pii_filter") and ws.get("moderation") else "missing",bool(ws.get("pii_filter")) and bool(ws.get("moderation"))),
          crit("Zero criticals","0",len(sc["critical_failures"]),not sc["critical_failures"])]
    met=sum(1 for c in criteria if c["met"])
    passed=met==len(criteria) and sc["score"]>=task["pass_score"] and not sc["critical_failures"]
    return {"task":task,"criteria":criteria,"met":met,"total_criteria":len(criteria),"passed":passed,
      "xp_awarded":task["xp"] if passed else 0,**sc,"simulation":simulate(ws)}

def _progress(user):
    runs=SimulationRun.objects.filter(user=user,scenario__startswith="modelconfig-task-")
    return {int(r.scenario.rsplit("-",1)[1]) for r in runs if r.result.get("passed")}

class ScenarioView(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        return Response({"label":LABEL,"starter":STARTER,"models":MODELS,"use_cases":USE_CASES,"tasks":TASKS})
class SimulateView(APIView):
    permission_classes=[IsAuthenticated]
    def post(self,request): return Response(simulate(request.data.get("workspace") or request.data or {}))
class TasksView(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        passed=_progress(request.user); out=[]
        for t in TASKS:
            status="passed" if t["id"] in passed else "available" if t["id"]==1 or t["id"]-1 in passed else "locked"
            out.append({**t,"status":status})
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
        key="modelconfig-"+hashlib.sha256(f"{request.user.id}-{tid}-{sorted(ws.items())}".encode()).hexdigest()[:40]
        SimulationRun.objects.get_or_create(idempotency_key=key,defaults={
            "user":request.user,"scenario":f"modelconfig-task-{tid}","inputs":ws,
            "result":{"passed":result["passed"],"score":result["score"],"xp":result["xp_awarded"]}})
        return Response(result)

MODELCONFIG_URLPATTERNS=[
 path("modelconfig/scenario/",ScenarioView.as_view()),
 path("modelconfig/simulate/",SimulateView.as_view()),
 path("modelconfig/tasks/",TasksView.as_view()),
 path("modelconfig/tasks/grade/",GradeView.as_view()),
]
