"""AI Marketing Analytics & Reporting Tool — Tool 25, Module 15.

Deterministic simulated analytics agent: Ask-AI insights over a seeded
12-week multi-channel dataset, anomaly detection, forecasting, and a
report builder with export. No real AI/API. Same inputs = same results.
Parent wiring: add AIANALYTICS_URLPATTERNS to apps/simulators/urls.py.
Mounted under api/v1/simulators/.
"""
import hashlib, json, re
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

ENGINE_VERSION = "aianalytics-engine-v1"
LABEL = "SIMULATED educational data — AI analytics agent, no real AI call"
BRAND = "Kavya Clothing (fictional practice brand)"

# 12 weeks: spend, revenue, orders per channel (seeded story: Meta CPA spike
# week 9 tracking break, Google steady growth, Email strong ROAS, WhatsApp dip w7)
WEEKS = list(range(1, 13))
CHANNELS = {
 "google_ads": {"label":"Google Ads","spend":[18200,18900,19400,20100,20800,21500,22100,22800,23400,24100,24800,25500],
   "revenue":[52100,54800,55900,58400,60300,62900,64100,66800,68200,70400,72600,75100],
   "orders":[35,37,37,39,40,42,43,45,45,47,48,50]},
 "meta_ads": {"label":"Meta Ads","spend":[12400,12900,13300,13800,14200,14700,15100,15600,19800,16900,16200,15800],
   "revenue":[29800,31200,32100,33600,34100,35600,36200,37100,28900,34800,36900,38400],
   "orders":[20,21,21,22,23,24,24,25,19,23,25,26]},
 "email": {"label":"Email","spend":[1800,1800,1900,1900,2000,2000,2100,2100,2200,2200,2300,2300],
   "revenue":[21400,22300,21800,23600,24100,25200,24700,26100,26800,27400,28300,29500],
   "orders":[14,15,15,16,16,17,16,17,18,18,19,20]},
 "whatsapp": {"label":"WhatsApp","spend":[2600,2700,2800,2900,3000,3100,3200,3300,3400,3500,3600,3700],
   "revenue":[9800,10200,10600,11100,11500,11900,7400,12800,13200,13700,14200,14800],
   "orders":[7,7,7,7,8,8,5,9,9,9,9,10]},
 "organic": {"label":"Organic / SEO","spend":[0]*12,
   "revenue":[18200,18900,19600,20400,21200,22100,22900,23800,24600,25500,26400,27400],
   "orders":[12,13,13,14,14,15,15,16,16,17,18,18]},
}
ANOMALIES = [
 {"id":"meta_w9_cpa","channel":"meta_ads","week":9,"type":"cpa_spike","severity":"high",
  "title":"Meta Ads CPA spiked in Week 9","detail":"Spend jumped to ₹19,800 while orders fell to 19 — CPA ₹1,042 vs ~₹620 normal. Likely tracking break or audience fatigue after budget increase.","action":"Check pixel/CAPI events, pause fatigued creative, cap daily budget."},
 {"id":"whatsapp_w7_dip","channel":"whatsapp","week":7,"type":"revenue_dip","severity":"medium",
  "title":"WhatsApp revenue dipped in Week 7","detail":"Revenue fell 38% to ₹7,400 with spend unchanged — template rejection or quality rating drop likely.","action":"Check template approval + quality rating, re-send to engaged segment only."},
 {"id":"email_roas_star","channel":"email","week":12,"type":"positive","severity":"low",
  "title":"Email is the ROAS star","detail":"Email ROAS ~12.8x on tiny spend — list is under-used; only 2 campaigns/week.","action":"Add cart-abandon + post-purchase flows, grow list with lead magnet."},
 {"id":"google_steady","channel":"google_ads","week":12,"type":"positive","severity":"low",
  "title":"Google Ads steady growth","detail":"Revenue +44% over 12 weeks, CPA stable ~₹510. Search demand growing.","action":"Increase budget 10-15% weekly while CPA stays under ₹600."},
]

def totals():
    out={}
    for k,c in CHANNELS.items():
        s=sum(c["spend"]); r=sum(c["revenue"]); o=sum(c["orders"])
        out[k]={"label":c["label"],"spend":s,"revenue":r,"orders":o,
                "roas":round(r/s,2) if s else None,"cpa":round(s/o) if o else None,
                "aov":round(r/o) if o else None}
    return out

def weekly_series():
    rows=[]
    for i,w in enumerate(WEEKS):
        s=sum(c["spend"][i] for c in CHANNELS.values()); r=sum(c["revenue"][i] for c in CHANNELS.values()); o=sum(c["orders"][i] for c in CHANNELS.values())
        rows.append({"week":w,"spend":s,"revenue":r,"orders":o,"roas":round(r/s,2),"cpa":round(s/o)})
    return rows

def forecast(metric="revenue", horizon=4, method="trend"):
    series=weekly_series(); vals=[r[metric] for r in series]
    n=len(vals); xs=list(range(n)); mx=sum(xs)/n; my=sum(vals)/n
    slope=sum((x-mx)*(y-my) for x,y in zip(xs,vals))/max(1,sum((x-mx)**2 for x in xs))
    intercept=my-slope*mx
    pts=[]
    for h in range(1,horizon+1):
        base=intercept+slope*(n-1+h)
        if method=="seasonal": base*=1+0.04*((h%4)-1.5)/1.5
        if method=="moving_average": base=sum(vals[-4:])/4*(1+0.01*h)
        pts.append({"week":12+h,"value":round(base),"low":round(base*0.92),"high":round(base*1.08)})
    return {"metric":metric,"horizon":horizon,"method":method,"points":pts,
            "note":"Forecast is a simulated estimate with ±8% band — never promise it to a client as guaranteed."}

def answer_question(q):
    q=(q or "").lower(); t=totals()
    if any(w in q for w in ("cpa","cost per","expensive","spike")):
        return {"intent":"cpa","answer":"Blended CPA rose in Week 9 because Meta spend jumped to ₹19,800 while orders fell to 19 (CPA ₹1,042 vs ~₹620 normal). Google CPA stayed ~₹510. Fix Meta tracking/creative first; do not cut Google.","evidence":["meta_w9_cpa","google_steady"]}
    if any(w in q for w in ("best","roas","channel","where","budget")):
        return {"intent":"best_channel","answer":"Email has the best ROAS (~12.8x) but small volume. Google Ads is the best scalable channel: ₹7.6L revenue, ROAS ~2.9x, stable CPA. Shift 10% of Meta budget to Google + email flows.","evidence":["email_roas_star","google_steady"]}
    if any(w in q for w in ("whatsapp","dip","drop","fall")):
        return {"intent":"whatsapp","answer":"WhatsApp revenue dipped 38% in Week 7 (₹7,400) with spend unchanged — likely template rejection or quality-rating drop. It recovered Week 8.","evidence":["whatsapp_w7_dip"]}
    if any(w in q for w in ("forecast","next","predict","future")):
        f=forecast("revenue",4,"trend")
        return {"intent":"forecast","answer":f"Revenue trend forecast next 4 weeks: "+" , ".join(f"W{p['week']} ₹{p['value']:,}" for p in f["points"])+". ±8% band, not a guarantee.","evidence":[]}
    if any(w in q for w in ("report","summary","client")):
        return {"intent":"summary","answer":"12-week summary: revenue grew every week except the Week 9 Meta incident. Email = efficiency star, Google = scale engine, Meta needs tracking/creative fix, WhatsApp recovered after Week 7 dip.","evidence":[a["id"] for a in ANOMALIES]}
    return {"intent":"general","answer":"Ask about CPA, best channel/ROAS, WhatsApp dip, forecast, or a client summary — I answer from the seeded 12-week data with evidence.","evidence":[]}

SECTIONS=["executive_summary","kpi_table","channel_breakdown","anomalies","forecast","recommendations","next_steps"]
CHARTS=["revenue_trend","channel_roas","spend_vs_revenue","cpa_trend","orders_by_channel"]

def score_workspace(ws):
    ws=ws or {}; rep=ws.get("report") or {}; parts={}
    parts["questions"]=min(20,7*len(set(ws.get("asked") or [])))
    flagged=set(ws.get("anomalies_flagged") or [])
    parts["anomalies"]=round(20*len(flagged & {a["id"] for a in ANOMALIES})/len(ANOMALIES))
    fc=ws.get("forecast") or {}
    parts["forecast"]=15 if fc.get("metric") and int(fc.get("horizon") or 0)>=4 and fc.get("method") in ("trend","seasonal","moving_average") else (7 if fc.get("metric") else 0)
    parts["report"]=min(25,4*len(set(rep.get("sections") or []))+3*len(set(rep.get("charts") or []))+(3 if rep.get("audience") else 0)+(2 if (rep.get("title") or "").strip() else 0))
    parts["recommendations"]=min(20,7*len([r for r in (rep.get("recommendations") or []) if len(str(r).strip())>15]))
    crit=[]
    text=" ".join(str(r) for r in (rep.get("recommendations") or [])).lower()
    if any(w in text for w in ("guarantee","guaranteed","100% sure","promise")):
        crit.append({"code":"guaranteed_forecast","detail":"Never guarantee forecast results to a client."})
    if re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", json.dumps(ws)):
        crit.append({"code":"personal_data","detail":"Report contains an email/personal data — remove it."})
    return {"score":sum(parts.values()),"parts":parts,"critical_failures":crit}

def simulate(ws):
    ws=ws or {}; fc=ws.get("forecast") or {}
    return {"label":LABEL,"brand":BRAND,"engine_version":ENGINE_VERSION,
      "kpis":totals(),"weekly":weekly_series(),"channels":CHANNELS,
      "anomalies":ANOMALIES,"answer":answer_question(ws.get("question","")),
      "forecast":forecast(fc.get("metric","revenue"),int(fc.get("horizon") or 4),fc.get("method","trend")),
      **score_workspace(ws)}

TASKS=[
 {"id":1,"title":"Ask the AI why CPA spiked","xp":50,"brief":"Ask at least 1 question about CPA/cost spike and read the evidence.","criteria":"asked includes cpa intent"},
 {"id":2,"title":"Flag the anomalies","xp":70,"brief":"Flag at least 3 of the 4 detected anomalies (Meta W9, WhatsApp W7, Email star, Google growth).","criteria":"3+ correct flags"},
 {"id":3,"title":"Forecast next 4 weeks","xp":70,"brief":"Run a revenue forecast, horizon 4+ weeks, with a method (trend/seasonal/moving average).","criteria":"forecast configured"},
 {"id":4,"title":"Build the client report","xp":80,"brief":"Report with title, audience, 4+ sections and 2+ charts.","criteria":"report structure"},
 {"id":5,"title":"Capstone: export-ready insight report","xp":100,"brief":"Score 85+, 3+ real recommendations, no guaranteed-result claims, export the report.","criteria":"85+ and exported"},
]
TASK_BY_ID={t["id"]:t for t in TASKS}; TOTAL_XP=sum(t["xp"] for t in TASKS)

def grade_task(task_id, ws):
    ws=ws or {}; rep=ws.get("report") or {}; s=score_workspace(ws); checks=[]
    def c(name,target,achieved,ok): checks.append({"name":name,"target":target,"achieved":achieved,"passed":bool(ok)})
    if task_id==1:
        asked=set(ws.get("asked") or []); c("Questions asked","1+ incl. CPA",", ".join(sorted(asked)) or "none","cpa" in asked)
    elif task_id==2:
        flagged=set(ws.get("anomalies_flagged") or []); good=len(flagged & {a["id"] for a in ANOMALIES})
        c("Correct anomalies flagged","3+",good,good>=3)
    elif task_id==3:
        fc=ws.get("forecast") or {}; c("Forecast metric","revenue",fc.get("metric"),fc.get("metric")=="revenue")
        c("Horizon","4+ weeks",fc.get("horizon"),int(fc.get("horizon") or 0)>=4)
        c("Method","chosen",fc.get("method"),fc.get("method") in ("trend","seasonal","moving_average"))
    elif task_id==4:
        c("Sections","4+",len(set(rep.get("sections") or [])),len(set(rep.get("sections") or []))>=4)
        c("Charts","2+",len(set(rep.get("charts") or [])),len(set(rep.get("charts") or []))>=2)
        c("Audience + title","set",f"{rep.get('audience','')} / {rep.get('title','')}",bool(rep.get("audience") and (rep.get("title") or "").strip()))
    elif task_id==5:
        c("Score","85+",s["score"],s["score"]>=85)
        c("Recommendations","3+",len(rep.get("recommendations") or []),len([r for r in (rep.get("recommendations") or []) if len(str(r).strip())>15])>=3)
        c("Exported","yes",ws.get("exported"),bool(ws.get("exported")))
        c("No critical failures","0",len(s["critical_failures"]),not s["critical_failures"])
    passed=all(x["passed"] for x in checks) and not s["critical_failures"]
    return {"task_id":task_id,"passed":passed,"quality_score":s["score"],"checks":checks,
            "critical_failures":s["critical_failures"],"xp":TASK_BY_ID[task_id]["xp"] if passed else 0,"label":LABEL}

def reference_workspace():
    return {"mode":"guided","question":"Why did CPA spike?","asked":["cpa","best_channel","forecast"],
      "anomalies_flagged":[a["id"] for a in ANOMALIES],
      "forecast":{"metric":"revenue","horizon":4,"method":"trend"},"exported":True,
      "report":{"title":"Kavya Clothing — 12 Week Marketing Report","audience":"client",
        "sections":SECTIONS[:6],"charts":CHARTS[:3],
        "recommendations":["Fix Meta pixel/CAPI tracking and refresh fatigued creative before scaling spend.",
          "Shift 10% of Meta budget to Google Ads while CPA stays under ₹600.",
          "Add email cart-abandon and post-purchase flows to use the 12.8x ROAS channel."]}}

SCENARIO={"label":LABEL,"brand":BRAND,"tool":"AI Marketing Analytics and Reporting Tool","module":15,
  "kpis":totals(),"weekly":weekly_series(),"anomalies":ANOMALIES,"sections":SECTIONS,"charts":CHARTS,
  "sample_questions":["Why did CPA spike?","Which channel has best ROAS?","What happened to WhatsApp?","Forecast next 4 weeks revenue","Give client summary"]}

def public_tasks(progress):
    out=[]
    for t in TASKS:
        p=progress.get(t["id"],{})
        out.append({**t,"passed":bool(p.get("passed")),"best_score":p.get("best_score",0),
                    "locked":t["id"]>1 and not progress.get(t["id"]-1,{}).get("passed")})
    return {"label":LABEL,"tasks":out,"total_xp":TOTAL_XP,
            "xp_earned":sum(t["xp"] for t in TASKS if progress.get(t["id"],{}).get("passed"))}

def _digest(o): return hashlib.sha256(json.dumps(o,sort_keys=True,default=str).encode()).hexdigest()[:24]
def _progress(user):
    prog={}
    for run in SimulationRun.objects.filter(user=user,scenario__startswith="aianalytics-task-"):
        try: tid=int(run.scenario.rsplit("-",1)[1])
        except (ValueError,IndexError): continue
        e=prog.setdefault(tid,{"passed":False,"best_score":0})
        e["passed"]=e["passed"] or bool(run.result.get("passed"))
        e["best_score"]=max(e["best_score"],run.result.get("quality_score",0))
    return prog

class AiAnalyticsScenarioView(APIView):
    def get(self,request): return Response(SCENARIO)
class AiAnalyticsSimulateView(APIView):
    def post(self,request):
        ws=request.data.get("workspace") or request.data; result=simulate(ws)
        SimulationRun.objects.get_or_create(
          idempotency_key=f"aianalytics-sim:{request.user.id}:{ENGINE_VERSION}:{_digest(ws)}",
          defaults={"user":request.user,"scenario":"aianalytics","inputs":{"workspace":ws},"result":result})
        return Response(result)
class AiAnalyticsTasksView(APIView):
    def get(self,request): return Response(public_tasks(_progress(request.user)))
class AiAnalyticsTaskGradeView(APIView):
    def post(self,request):
        tid=request.data.get("task_id")
        if str(tid) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail":"Unknown task_id."},status=400)
        tid=int(tid)
        if tid>1 and not _progress(request.user).get(tid-1,{}).get("passed"):
            return Response({"detail":f"Task {tid} is locked. Pass task {tid-1} first."},status=403)
        ws=request.data.get("workspace") or {}; report=grade_task(tid,ws)
        attempt=request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(
          idempotency_key=f"aianalytics-task:{request.user.id}:{tid}:{attempt}",
          defaults={"user":request.user,"scenario":f"aianalytics-task-{tid}","inputs":{"workspace":ws},"result":report})
        return Response(report)

AIANALYTICS_URLPATTERNS=[
 path("aianalytics/scenario/",AiAnalyticsScenarioView.as_view()),
 path("aianalytics/simulate/",AiAnalyticsSimulateView.as_view()),
 path("aianalytics/tasks/",AiAnalyticsTasksView.as_view()),
 path("aianalytics/tasks/grade/",AiAnalyticsTaskGradeView.as_view()),
]
