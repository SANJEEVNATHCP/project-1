"""CapstoneLab M15 — actual project workspace, SIMULATED. Parent wires CAPSTONELAB_URLPATTERNS."""
import copy, hashlib, json
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun
ENGINE_VERSION="capstonelab-v1"; LABEL="SIMULATED educational data — capstone project, no real spend or customers"; TOOL_NAME="CapstoneLab"
SECTIONS=[{"id":i,"title":t,"module":m} for i,t,m in [
 ("business","Business & Goal","M01"),("website","Website & Landing Page","M02"),("seo","SEO","M03"),
 ("social","Social Campaign","M04-M05"),("google_ads","Google Ads","M06"),("meta_ads","Meta Ads","M07"),
 ("lifecycle","Email & WhatsApp","M08"),("analytics","Analytics","M09"),("agent","AI Marketing Agent","M12"),
 ("automation","Lead Automation","M13-M14"),("report","Final Report & Portfolio","M15")]]
def g(ws,s,k,d=None): return (ws.get(s) or {}).get(k,d)
def num(v,d=0):
 try: return float(v)
 except: return d
def txt(v): return str(v or "").strip()
def section_scores(ws):
 b,w,s,so,ga,ma,l,a,ag,au,r=[ws.get(x) or {} for x in ["business","website","seo","social","google_ads","meta_ads","lifecycle","analytics","agent","automation","report"]]
 return {
 "business": (3 if len(txt(b.get("name")))>=3 else 0)+(2 if txt(b.get("category")) else 0)+(2 if txt(b.get("city")) else 0)+(3 if txt(b.get("goal")) in ("sales","leads","calls","visits") else 0),
 "website": (2 if txt(w.get("headline")) else 0)+(2 if txt(w.get("cta")) else 0)+(2 if w.get("lead_form") else 0)+(2 if w.get("mobile") else 0)+(2 if num(w.get("speed"))>=70 else 1 if num(w.get("speed"))>=50 else 0),
 "seo": (3 if len(txt(s.get("keyword")))>=8 else 0)+(2 if 30<=len(txt(s.get("title")))<=60 else 1 if txt(s.get("title")) else 0)+(2 if 80<=len(txt(s.get("meta")))<=160 else 1 if txt(s.get("meta")) else 0)+(2 if num(s.get("content_words"))>=600 else 1 if num(s.get("content_words"))>=300 else 0)+(1 if s.get("schema") else 0),
 "social": min(3,num(so.get("posts"))//4)+min(3,num(so.get("reels"))//2)+(2 if so.get("calendar") else 0)+(2 if len(txt(so.get("hook")))>=15 else 0),
 "google_ads": (2 if 3000<=num(ga.get("budget"))<=20000 else 1 if num(ga.get("budget"))>0 else 0)+min(3,num(ga.get("keywords"))//4)+min(2,num(ga.get("negatives"))//3)+min(2,num(ga.get("headlines"))//5)+(1 if ga.get("landing_match") else 0),
 "meta_ads": (2 if 3000<=num(ma.get("budget"))<=20000 else 1 if num(ma.get("budget"))>0 else 0)+(3 if txt(ma.get("audience")) else 0)+(2 if txt(ma.get("creative")) else 0)+(2 if ma.get("retargeting") else 0)+(1 if ma.get("ab_test") else 0),
 "lifecycle": (2 if txt(l.get("segment")) else 0)+min(3,num(l.get("emails")))+(2 if l.get("whatsapp_optin") else 0)+(3 if l.get("automation") else 0),
 "analytics": (3 if a.get("ga4") else 0)+(3 if a.get("utm") else 0)+(2 if a.get("conversion_tracking") else 0)+(2 if a.get("dashboard") else 0),
 "agent": (2 if txt(ag.get("name")) else 0)+(3 if txt(ag.get("role")) else 0)+min(2,len(ag.get("tools") or []))+(2 if ag.get("human_approval") else 0)+(1 if ag.get("knowledge") else 0),
 "automation": (2 if au.get("form") else 0)+(2 if au.get("sheet_crm") else 0)+(2 if au.get("classification") else 0)+(2 if au.get("followup") else 0)+(2 if au.get("error_alert") else 0),
 "report": (3 if len(txt(r.get("summary")))>=80 else 1 if txt(r.get("summary")) else 0)+(3 if len(txt(r.get("learnings")))>=50 else 1 if txt(r.get("learnings")) else 0)+(2 if len(txt(r.get("next_steps")))>=30 else 0)+(2 if r.get("portfolio") else 0)}
def critical_failures(ws):
 out=[]; ag=ws.get("agent") or {}; l=ws.get("lifecycle") or {}; r=ws.get("report") or {}
 if ag.get("auto_send") and not ag.get("human_approval"): out.append({"code":"agent_no_approval","detail":"AI agent sends without human approval."})
 if l.get("whatsapp_broadcast") and not l.get("whatsapp_optin"): out.append({"code":"whatsapp_no_optin","detail":"WhatsApp broadcast without opt-in."})
 if r.get("fake_results"): out.append({"code":"fake_results","detail":"Fake results claimed. Label simulated results honestly."})
 if r.get("exposed_api_key"): out.append({"code":"exposed_key","detail":"API key exposed in portfolio/report."})
 if l.get("bought_list"): out.append({"code":"bought_list","detail":"Bought/scraped contact list used."})
 return out
def simulate(ws):
 ws=copy.deepcopy(ws or {}); scores=section_scores(ws); total=sum(scores.values()); crit=critical_failures(ws)
 ga=ws.get("google_ads") or {}; ma=ws.get("meta_ads") or {}; b=ws.get("business") or {}
 spend=num(ga.get("budget"))+num(ma.get("budget")); quality=max(.25,total/100)
 clicks=int(spend/18*quality*1.4) if spend else 0; leads=int(clicks*(.04+.08*quality)); aov=num(b.get("aov"),1499)
 orders=int(leads*.35); revenue=orders*aov
 metrics={"spend":round(spend),"clicks":clicks,"leads":leads,"orders":orders,"revenue":round(revenue),
  "cpl":round(spend/leads) if leads else 0,"roas":round(revenue/spend,2) if spend else 0,
  "social_reach":int((num((ws.get('social') or {}).get('posts'))*900+num((ws.get('social') or {}).get('reels'))*2400)*quality),
  "seo_sessions":int(num((ws.get('seo') or {}).get('content_words'))*1.8*quality)}
 weak=[SECTIONS[i]["title"] for i,s in enumerate(SECTIONS) if scores[s["id"]]<7]
 return {"label":LABEL,"tool":TOOL_NAME,"engine_version":ENGINE_VERSION,"section_scores":scores,"quality_score":total,
  "mastery":total>=70 and not crit,"critical_failures":crit,"metrics":metrics,"weak_sections":weak,
  "verdict":"Portfolio ready" if total>=85 and not crit else "Strong capstone" if total>=70 and not crit else "Keep building",
  "feedback":([f"Improve: {', '.join(weak)}"] if weak else ["All sections strong — present portfolio."])+(["Fix critical failures."] if crit else [])}
TASKS=[{"id":1,"title":"Business + website + SEO foundation","xp":70,"brief":"Select business, build landing page, implement SEO basics.","criteria":["Business/website/SEO each 7+"]},
{"id":2,"title":"Social + Google + Meta campaigns","xp":90,"brief":"Create social calendar and both ad campaign simulations.","criteria":["Social/Google/Meta each 7+"]},
{"id":3,"title":"Email, WhatsApp & analytics","xp":80,"brief":"Configure lifecycle marketing and tracking/dashboard.","criteria":["Lifecycle/analytics each 7+"]},
{"id":4,"title":"AI agent + lead automation","xp":90,"brief":"Build approved AI agent and lead automation with alerts.","criteria":["Agent/automation each 7+","Zero criticals"]},
{"id":5,"title":"Final report & portfolio capstone","xp":150,"brief":"Complete project report, learnings, next steps, portfolio. Score 85+.","criteria":["Report 8+","Quality 85+","Zero criticals"]}]
TASK_BY_ID={t["id"]:t for t in TASKS}; TOTAL_XP=sum(t["xp"] for t in TASKS)
def _c(label,target,achieved,met,hint): return {"label":label,"target":target,"achieved":achieved,"met":bool(met),"hint":hint}
def grade_task(task_id,ws):
 sim=simulate(ws); s=sim["section_scores"]; crit=sim["critical_failures"]
 def sec(ids): return [_c(i,"7+",s[i],s[i]>=7,f"Complete {i} workspace.") for i in ids]
 checks={1:sec(["business","website","seo"]),2:sec(["social","google_ads","meta_ads"]),3:sec(["lifecycle","analytics"]),
 4:sec(["agent","automation"])+[_c("Criticals","0",len(crit),not crit,"Approval + opt-in required.")],
 5:[_c("Report","8+",s["report"],s["report"]>=8,"Write summary/learnings/next steps."),_c("Quality","85+",sim["quality_score"],sim["quality_score"]>=85,"Raise weak sections."),_c("Criticals","0",len(crit),not crit,"Fix safety issues.")]}
 rows=checks[int(task_id)]; passed=all(r["met"] for r in rows) and not crit; t=TASK_BY_ID[int(task_id)]
 return {"task_id":int(task_id),"title":t["title"],"passed":passed,"xp":t["xp"] if passed else 0,"xp_available":t["xp"],"criteria":rows,"quality_score":sim["quality_score"],"critical_failures":crit,"metrics":sim["metrics"],"feedback":sim["feedback"]}
def public_tasks(progress=None):
 progress=progress or {}; out=[]; unlocked=True
 for t in TASKS:
  p=progress.get(t["id"],{}); status="passed" if p.get("passed") else "available" if unlocked else "locked"
  if not p.get("passed"): unlocked=False
  out.append({**t,"status":status,"best_score":p.get("best_score")})
 return {"label":LABEL,"tool":TOOL_NAME,"total_xp":TOTAL_XP,"xp_earned":sum(t["xp"] for t in TASKS if progress.get(t["id"],{}).get("passed")),"tasks":out}
def starter_workspace():
 return {"mode":"guided","business":{"name":"Kavya Clothing","category":"Women clothing","city":"Coimbatore","goal":"sales","aov":1499},
 "website":{"headline":"Festive kurtis from ₹999","cta":"Shop Now","lead_form":True,"mobile":True,"speed":62},
 "seo":{"keyword":"kurti shop coimbatore","title":"","meta":"","content_words":300,"schema":False},
 "social":{"posts":4,"reels":2,"calendar":False,"hook":"3 festive looks under ₹1499"},
 "google_ads":{"budget":8000,"keywords":6,"negatives":3,"headlines":6,"landing_match":True},
 "meta_ads":{"budget":6000,"audience":"","creative":"","retargeting":False,"ab_test":False},
 "lifecycle":{"segment":"New leads","emails":1,"whatsapp_optin":True,"automation":False},
 "analytics":{"ga4":True,"utm":False,"conversion_tracking":False,"dashboard":False},
 "agent":{"name":"","role":"","tools":[],"human_approval":True,"knowledge":False},
 "automation":{"form":True,"sheet_crm":False,"classification":False,"followup":False,"error_alert":False},
 "report":{"summary":"","learnings":"","next_steps":"","portfolio":False}}
def reference_workspace():
 ws=starter_workspace(); ws.update({"mode":"independent",
 "website":{"headline":"Festive kurtis from ₹999 — Coimbatore","cta":"Shop Festive Collection","lead_form":True,"mobile":True,"speed":88},
 "seo":{"keyword":"best kurti shop in coimbatore","title":"Best Kurti Shop in Coimbatore | Kavya Clothing","meta":"Shop festive kurtis, cotton sets and daily wear in Coimbatore. Easy exchange, COD available and new designs every week at Kavya Clothing.","content_words":900,"schema":True},
 "social":{"posts":16,"reels":8,"calendar":True,"hook":"Stop scrolling: 3 festive kurtis under ₹1499"},
 "google_ads":{"budget":12000,"keywords":16,"negatives":9,"headlines":12,"landing_match":True},
 "meta_ads":{"budget":9000,"audience":"Women 22-44 Coimbatore, ethnic wear interest","creative":"Reel: festive try-on with price overlay","retargeting":True,"ab_test":True},
 "lifecycle":{"segment":"Cart abandoners + new leads","emails":4,"whatsapp_optin":True,"whatsapp_broadcast":True,"automation":True},
 "analytics":{"ga4":True,"utm":True,"conversion_tracking":True,"dashboard":True},
 "agent":{"name":"Lead Qualifier Agent","role":"Qualify leads, draft replies, suggest next action","tools":["CRM","Sheets","Email"],"human_approval":True,"knowledge":True},
 "automation":{"form":True,"sheet_crm":True,"classification":True,"followup":True,"error_alert":True},
 "report":{"summary":"Built a complete simulated funnel for Kavya Clothing: landing page, SEO, social, Google and Meta ads, email and WhatsApp, analytics, AI lead agent and automation, with honest simulated metrics.","learnings":"Landing-page match and retargeting improved lead quality; approval kept AI replies safe; UTMs showed which campaign created revenue.","next_steps":"Scale winning ad group, add reviews section, test new reel hooks weekly.","portfolio":True}})
 return ws
SCENARIO={"label":LABEL,"tool":TOOL_NAME,"module":"M15 Complete AI-Powered Digital Marketing Project","sections":SECTIONS,"starter_workspace":starter_workspace(),"guidance":["One practice business through every channel","Create ads like real consoles, results simulated","AI agent needs human approval","Final report labels simulated metrics honestly"]}
def _digest(o): return hashlib.sha256(json.dumps(o,sort_keys=True,default=str).encode()).hexdigest()[:24]
def _progress(user):
 p={}
 for run in SimulationRun.objects.filter(user=user,scenario__startswith="capstonelab-task-"):
  try: tid=int(run.scenario.rsplit("-",1)[1])
  except: continue
  e=p.setdefault(tid,{"passed":False,"best_score":0}); e["passed"]=e["passed"] or bool(run.result.get("passed")); e["best_score"]=max(e["best_score"],run.result.get("quality_score",0))
 return p
class CapstoneLabScenarioView(APIView):
 def get(self,request): return Response(SCENARIO)
class CapstoneLabSimulateView(APIView):
 def post(self,request):
  ws=request.data.get("workspace") or request.data; result=simulate(ws)
  SimulationRun.objects.get_or_create(idempotency_key=f"capstonelab-sim:{request.user.id}:{ENGINE_VERSION}:{_digest(ws)}",defaults={"user":request.user,"scenario":"capstonelab","inputs":{"workspace":ws},"result":result})
  return Response(result)
class CapstoneLabTasksView(APIView):
 def get(self,request): return Response(public_tasks(_progress(request.user)))
class CapstoneLabTaskGradeView(APIView):
 def post(self,request):
  if str(request.data.get("task_id")) not in {str(t) for t in TASK_BY_ID}: return Response({"detail":"Unknown task_id."},status=400)
  tid=int(request.data["task_id"])
  if tid>1 and not _progress(request.user).get(tid-1,{}).get("passed"): return Response({"detail":f"Task {tid} is locked. Pass task {tid-1} first."},status=403)
  ws=request.data.get("workspace") or {}; report=grade_task(tid,ws); attempt=request.data.get("attempt_id") or _digest(ws)
  SimulationRun.objects.get_or_create(idempotency_key=f"capstonelab-task:{request.user.id}:{tid}:{attempt}",defaults={"user":request.user,"scenario":f"capstonelab-task-{tid}","inputs":{"workspace":ws},"result":report})
  return Response(report)
CAPSTONELAB_URLPATTERNS=[path("capstonelab/scenario/",CapstoneLabScenarioView.as_view()),path("capstonelab/simulate/",CapstoneLabSimulateView.as_view()),path("capstonelab/tasks/",CapstoneLabTasksView.as_view()),path("capstonelab/tasks/grade/",CapstoneLabTaskGradeView.as_view())]
