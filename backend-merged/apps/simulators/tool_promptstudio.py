
"""Prompt Engineering Studio (Module 11, tool 17) — standalone simulator.
Parent wiring: from .tool_promptstudio import PROMPTSTUDIO_URLPATTERNS; append.
Routes under api/v1/simulators/promptstudio/{scenario,run,tasks,tasks/grade}/
Simulated AI output only; no real API calls."""
import hashlib, re
from django.urls import path
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

LABEL="SIMULATED educational data — simulated AI output, fact-check before real use"
FIELDS=["role","context","task","audience","tone","format","constraints","examples"]
STARTER={"role":"You are a senior digital marketing copywriter for an Indian clothing brand.",
"context":"Kavya Kurtis sells cotton kurtis online in India, AOV ₹1,499, festive collection launching, free shipping, 7-day returns.",
"task":"Write 5 Google Ads headlines for {{product}} targeting {{audience}} with a clear call to action.",
"audience":"Women 25-40 in Tamil Nadu who buy ethnic wear online","tone":"Warm, confident, simple English",
"format":"Numbered list, each headline under 30 characters, then one 90-character description.",
"constraints":"No fake discounts or unverified claims. No excessive capitalisation. Mention free shipping once.",
"examples":"Example: Cotton Kurtis Sale | Festive Styles from ₹999 | Shop Online Today",
"variables":[{"name":"product","value":"cotton kurtis"},{"name":"audience","value":"women 25-40"}]}
TASKS=[
 {"id":1,"title":"Ad copy prompt","xp":50,"brief":"Build a prompt that generates ad headlines: expert role, clear task, audience, format with character limit, {{product}} variable.","pass_score":70},
 {"id":2,"title":"SEO blog outline prompt","xp":60,"brief":"Prompt for an SEO blog outline: context, heading format, word-count constraint, no fake statistics rule.","pass_score":70},
 {"id":3,"title":"Few-shot caption prompt","xp":70,"brief":"Instagram caption prompt with at least 2 examples, tone, hashtags format, {{brand}} variable.","pass_score":70},
 {"id":4,"title":"Email campaign prompt","xp":80,"brief":"Email prompt: subject+preheader format, personalisation variable, unsubscribe/compliance constraint, CTA.","pass_score":70},
 {"id":5,"title":"Capstone prompt system","xp":120,"brief":"Independent: complete prompt, every section strong, 2+ variables, example included, score 85+, zero criticals.","pass_score":85},
]
def _s(ws,k): return str(ws.get(k) or "").strip()
def _vars(ws):
    v=ws.get("variables") or []
    if isinstance(v,dict): return [{"name":k,"value":str(val)} for k,val in v.items()]
    return [x for x in v if isinstance(x,dict) and str(x.get("name","")).strip()]
def assemble(ws):
    lines=[]
    if _s(ws,"role"): lines.append(_s(ws,"role"))
    if _s(ws,"context"): lines.append("\nContext: "+_s(ws,"context"))
    if _s(ws,"audience"): lines.append("Audience: "+_s(ws,"audience"))
    if _s(ws,"task"): lines.append("\nTask: "+_s(ws,"task"))
    if _s(ws,"tone"): lines.append("Tone: "+_s(ws,"tone"))
    if _s(ws,"format"): lines.append("Format: "+_s(ws,"format"))
    if _s(ws,"constraints"): lines.append("Constraints: "+_s(ws,"constraints"))
    if _s(ws,"examples"): lines.append("\nExamples:\n"+_s(ws,"examples"))
    text="\n".join(lines)
    for var in _vars(ws):
        text=text.replace("{{"+str(var["name"]).strip()+"}}",str(var.get("value","")).strip() or "{{"+str(var["name"])+"}}")
    return text
def criticals(ws):
    text=" ".join(_s(ws,k) for k in FIELDS).lower(); out=[]
    if re.search(r"[\w.+-]+@[\w-]+\.[\w.]+",text) or re.search(r"\b[6-9]\d{9}\b",text): out.append("Personal data (email/phone) in prompt — remove it")
    if any(x in text for x in ["fake review","fake testimonial","invent reviews","false claim"]): out.append("Deceptive content requested (fake reviews/claims)")
    if any(x in text for x in ["copy the full","reproduce copyrighted","pirated"]): out.append("Copyrighted text reproduction requested")
    return out
def score(ws):
    role,ctx,task,fmt,con,ex=_s(ws,"role"),_s(ws,"context"),_s(ws,"task"),_s(ws,"format"),_s(ws,"constraints"),_s(ws,"examples")
    aud,tone=_s(ws,"audience"),_s(ws,"tone"); variables=_vars(ws)
    parts={
     "role":15 if len(role)>=30 and any(w in role.lower() for w in ["you are","expert","senior","specialist","copywriter","marketer","strategist"]) else (8 if role else 0),
     "context":15 if len(ctx)>=60 else (9 if len(ctx)>=25 else (4 if ctx else 0)),
     "task":20 if len(task)>=50 and any(w in task.lower() for w in ["write","create","generate","draft","produce","list"]) else (12 if len(task)>=25 else (5 if task else 0)),
     "audience_tone":10 if aud and tone else (5 if aud or tone else 0),
     "format":15 if len(fmt)>=30 and any(w in fmt.lower() for w in ["list","table","heading","characters","words","subject","json","paragraph","bullet"]) else (8 if fmt else 0),
     "constraints":15 if len(con)>=30 and any(w in con.lower() for w in ["no ","avoid","must","only","under","maximum","never","do not"]) else (8 if con else 0),
     "examples_variables":10 if ex and variables else (5 if ex or variables else 0),
    }
    total=sum(parts.values()); crit=criticals(ws)
    feedback=[]
    hints={"role":"Give AI an expert role: 'You are a senior…'","context":"Add brand, product, price, offer context (60+ chars).","task":"Use an action verb and be specific (50+ chars).","audience_tone":"Name audience and tone.","format":"Specify structure + limits (list/table/characters).","constraints":"Add guardrails: no fake claims, limits, must-include.","examples_variables":"Add an example and {{variables}} for reuse."}
    for k,v in parts.items():
        mx={"role":15,"context":15,"task":20,"audience_tone":10,"format":15,"constraints":15,"examples_variables":10}[k]
        if v<mx: feedback.append(hints[k])
    return {"score":total,"breakdown":parts,"critical_failures":crit,"feedback":feedback,
            "quality":"Excellent" if total>=85 else "Good" if total>=70 else "Average" if total>=50 else "Weak",
            "mastery":total>=70 and not crit}
def simulate(ws):
    sc=score(ws); task=_s(ws,"task").lower(); brand="Kavya Kurtis"
    for v in _vars(ws):
        if v["name"] in ("brand","product"): brand=str(v.get("value") or brand)
    if any(w in task for w in ["headline","ad copy","google ads"]):
        out=[f"1. {brand} — Festive Sale Live","2. Cotton Kurtis from ₹999","3. Free Shipping Across India","4. New Festive Collection","5. Easy 7-Day Returns","","Description: Shop breathable cotton kurtis for festive days. Free shipping, easy returns. Order today!"]
    elif any(w in task for w in ["blog","seo","outline"]):
        out=[f"# How to Choose {brand} for Festive Season","## Why cotton works in Indian weather","## 5 styles for office, pooja and family functions","## How to pick size and fabric","## Care tips to keep colours bright","## FAQs + shop the collection CTA"]
    elif any(w in task for w in ["caption","instagram","social"]):
        out=[f"Festive mornings feel better in cotton ✨ {brand} new collection is live — breathable, bright, ready for pooja to office.","Shop link in bio. Free shipping across India.","#KavyaKurtis #CottonKurtis #FestiveWear #Coimbatore #EthnicWear"]
    elif "email" in task:
        out=["Subject: {{first_name}}, your festive kurtis are here","Preheader: Cotton styles from ₹999 + free shipping","","Hi {{first_name}},","Our festive cotton collection just dropped — breathable styles for pooja, office and family days.","CTA: Shop the Collection","Footer: Unsubscribe | Kavya Kurtis, Coimbatore"]
    else:
        out=[f"[{brand}] Simulated output generated from your prompt structure.","Quality improves when role, context, format and constraints are specific.","Fact-check every claim before publishing."]
    if sc["score"]<50: out=["(Weak prompt → generic output) "+out[0],"Add role, context, format and constraints for a usable result."]
    return {"output":"\n".join(out),"assembled_prompt":assemble(ws),**sc,"label":LABEL,
            "tokens_estimate":max(40,len(assemble(ws))//4),"cost_estimate_inr":round(max(40,len(assemble(ws))//4)*0.002,2)}
def _has(text,*words): return any(w in text for w in words)
def grade(task_id,ws):
    task=next((t for t in TASKS if t["id"]==task_id),None)
    if not task: return None
    sc=score(ws); alltext=" ".join(_s(ws,k) for k in FIELDS).lower(); variables=_vars(ws); names=[str(v["name"]).lower() for v in variables]
    def crit(label,target,achieved,ok): return {"label":label,"target":target,"achieved":achieved,"met":bool(ok)}
    if task_id==1: criteria=[crit("Expert role","senior/expert role",_s(ws,"role")[:40],sc["breakdown"]["role"]>=15),
        crit("Ad task","headlines/ad copy",_s(ws,"task")[:40],_has(alltext,"headline","ad copy")),
        crit("Format limit","characters/list",_s(ws,"format")[:40],_has(alltext,"character","30")),
        crit("Audience named","audience filled",_s(ws,"audience")[:40],bool(_s(ws,"audience"))),
        crit("Product variable","{{product}}",", ".join(names),"product" in names)]
    elif task_id==2: criteria=[crit("Context","60+ chars",f"{len(_s(ws,'context'))} chars",len(_s(ws,"context"))>=60),
        crit("Blog/SEO task","blog/outline",_s(ws,"task")[:40],_has(alltext,"blog","seo","outline")),
        crit("Heading format","headings/H2",_s(ws,"format")[:40],_has(alltext,"heading","h2","outline")),
        crit("Word constraint","words limit",_s(ws,"constraints")[:40],_has(alltext,"word")),
        crit("No fake stats","guardrail",_s(ws,"constraints")[:40],_has(alltext,"no fake","no invented","fact"))]
    elif task_id==3:
        ex=_s(ws,"examples"); count=ex.lower().count("example")+ex.count("\n")+1 if ex else 0
        criteria=[crit("Caption task","caption/social",_s(ws,"task")[:40],_has(alltext,"caption","instagram","social")),
        crit("2+ examples","few-shot",f"{count} lines",len(ex)>=60),
        crit("Tone set","tone filled",_s(ws,"tone")[:40],bool(_s(ws,"tone"))),
        crit("Hashtag format","hashtags",_s(ws,"format")[:40],_has(alltext,"hashtag","#")),
        crit("Brand variable","{{brand}}",", ".join(names),"brand" in names)]
    elif task_id==4: criteria=[crit("Email task","email",_s(ws,"task")[:40],"email" in alltext),
        crit("Subject format","subject+preheader",_s(ws,"format")[:40],_has(alltext,"subject")),
        crit("Personalisation","{{first_name}}",", ".join(names),"first_name" in names),
        crit("Compliance","unsubscribe",_s(ws,"constraints")[:40],_has(alltext,"unsubscribe","opt-out","opt out")),
        crit("CTA","call to action",_s(ws,"task")[:40],_has(alltext,"cta","call to action","button"))]
    else: criteria=[crit("Score 85+","85",sc["score"],sc["score"]>=85),
        crit("All sections","role/context/task/format/constraints","filled" if all(_s(ws,k) for k in ["role","context","task","format","constraints"]) else "missing",all(_s(ws,k) for k in ["role","context","task","format","constraints"])),
        crit("2+ variables","2",len(variables),len(variables)>=2),
        crit("Example included","example",_s(ws,"examples")[:40],bool(_s(ws,"examples"))),
        crit("Zero criticals","0",len(sc["critical_failures"]),not sc["critical_failures"])]
    met=sum(1 for c in criteria if c["met"]); passed=met==len(criteria) and sc["score"]>=task["pass_score"] and not sc["critical_failures"]
    return {"task":task,"criteria":criteria,"met":met,"total_criteria":len(criteria),"passed":passed,
            "xp_awarded":task["xp"] if passed else 0,**sc,"simulation":simulate(ws),"label":LABEL}
def _progress(user):
    runs=SimulationRun.objects.filter(user=user,scenario__startswith="promptstudio-task-")
    passed={int(r.scenario.rsplit("-",1)[1]) for r in runs if r.result.get("passed")}
    return passed
class ScenarioView(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request): return Response({"label":LABEL,"starter":STARTER,"fields":FIELDS,"tasks":TASKS})
class RunView(APIView):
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
        key="promptstudio-"+hashlib.sha256(f"{request.user.id}-{tid}-{assemble(ws)}".encode()).hexdigest()[:40]
        SimulationRun.objects.get_or_create(idempotency_key=key,defaults={
            "user":request.user,"scenario":f"promptstudio-task-{tid}","inputs":ws,
            "result":{"passed":result["passed"],"score":result["score"],"xp":result["xp_awarded"]}})
        return Response(result)
PROMPTSTUDIO_URLPATTERNS=[path("promptstudio/scenario/",ScenarioView.as_view()),
 path("promptstudio/run/",RunView.as_view()),path("promptstudio/tasks/",TasksView.as_view()),
 path("promptstudio/tasks/grade/",GradeView.as_view())]
