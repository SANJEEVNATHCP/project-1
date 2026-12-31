"""SiteLab M2 — actual website-builder simulator (Wix/WordPress style workflow,
own SiteLab branding, SIMULATED). Students build pages + landing page, CTA,
lead form, mobile preview, speed test, publish simulated. Deterministic."""
import copy, hashlib, json
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

ENGINE_VERSION="sitelab-engine-v1"; LABEL="SIMULATED educational data — website builder, no real site published"
TOOL_NAME="SiteLab Website Builder"; BRAND="Kavya Clothing (fictional practice brand)"
SECTION_TYPES=["hero","features","products","testimonials","pricing","faq","gallery","contact"]
FORM_FIELDS=["name","phone","email","city","course","message"]

def pages(ws): return [p for p in (ws.get("pages") or []) if isinstance(p,dict)]
def landing(ws):
    for p in pages(ws):
        if p.get("type")=="landing": return p
    return {}
def speed(ws):
    s=ws.get("speed") or {}; kb=int(s.get("hero_image_kb") or 1800)
    total=kb+len(pages(ws))*180+int(s.get("scripts") or 8)*90
    if s.get("image_compression"): total=int(total*.45)
    if s.get("lazy_load"): total=int(total*.8)
    if s.get("minify"): total=int(total*.85)
    load=round(max(.6,total/900*(0.55 if s.get("caching") else 1)*(0.7 if s.get("cdn") else 1)),2)
    score=max(5,min(100,round(105-load*22)))
    return {"page_weight_kb":total,"load_seconds":load,"speed_score":score,
            "grade":"Fast" if score>=85 else "Okay" if score>=65 else "Slow — visitors leave"}
def stats(ws):
    ps=pages(ws); land=landing(ws); form=ws.get("lead_form") or {}; mob=ws.get("mobile") or {}
    return {"pages":len(ps),"published_pages":sum(1 for p in ps if p.get("published")),
      "sections":sum(len(p.get("sections") or []) for p in ps),
      "has_home":any(p.get("type")=="home" for p in ps),"has_landing":bool(land),
      "landing_headline":bool((land.get("headline") or "").strip()),
      "cta_text":(land.get("cta_text") or "").strip(),"cta_link":(land.get("cta_link") or "").strip(),
      "form_enabled":bool(form.get("enabled")),"form_fields":form.get("fields") or [],
      "form_destination":form.get("destination") or "","consent":bool(form.get("consent_checkbox")),
      "thank_you":bool((form.get("thank_you") or "").strip()),
      "responsive":bool(mob.get("responsive")),"tap_targets":bool(mob.get("tap_targets")),
      "mobile_font":int(mob.get("font_size") or 12),"published":bool(ws.get("published")),
      "ssl":bool(ws.get("ssl")),"seo_title":bool(((ws.get("seo") or {}).get("title") or "").strip()),
      "seo_desc":bool(((ws.get("seo") or {}).get("description") or "").strip()),**speed(ws)}
def rubric(ws):
    s=stats(ws); parts={
      "pages":min(20,(6 if s["has_home"] else 0)+min(8,s["pages"]*2)+min(6,s["sections"])),
      "landing_cta":(7 if s["has_landing"] else 0)+(6 if s["landing_headline"] else 0)+(6 if s["cta_text"] else 0)+(6 if s["cta_link"] else 0),
      "lead_form":(6 if s["form_enabled"] else 0)+min(6,len(s["form_fields"])*2)+(4 if s["form_destination"] else 0)+(4 if s["thank_you"] else 0),
      "mobile":(7 if s["responsive"] else 0)+(4 if s["tap_targets"] else 0)+(4 if s["mobile_font"]>=16 else 0),
      "speed_publish":round(12*s["speed_score"]/100)+(4 if s["published"] else 0)+(2 if s["ssl"] else 0)+(2 if s["seo_title"] and s["seo_desc"] else 0)}
    return {"parts":parts,"total":min(100,sum(parts.values())),"max":{"pages":20,"landing_cta":25,"lead_form":20,"mobile":15,"speed_publish":20}}
def critical_failures(ws):
    s=stats(ws); out=[]
    if s["published"] and not s["cta_text"]: out.append({"code":"publish_no_cta","detail":"Published landing page has no CTA — visitors cannot act."})
    if s["form_enabled"] and not s["consent"]: out.append({"code":"form_no_consent","detail":"Lead form collects personal data without consent checkbox (DPDP)."})
    if s["published"] and not s["responsive"]: out.append({"code":"publish_not_mobile","detail":"Published site is not mobile responsive — most Indian traffic is mobile."})
    if s["published"] and s["speed_score"]<50: out.append({"code":"publish_slow","detail":f"Published at speed score {s['speed_score']} ({s['load_seconds']}s) — compress images, enable cache/lazy load first."})
    if s["form_enabled"] and not s["form_destination"]: out.append({"code":"leads_nowhere","detail":"Lead form has no destination — leads are lost. Connect CRM/Sheet/email."})
    return out
def simulate(ws):
    ws=copy.deepcopy(ws or {}); crit=critical_failures(ws); rub=rubric(ws); s=stats(ws)
    # simulated conversion estimate
    conv=round(max(.2,(1.2+(2.2 if s["cta_text"] else 0)+(1.4 if s["form_enabled"] else 0))*(s["speed_score"]/100)*(1.25 if s["responsive"] else .55)),2)
    return {"label":LABEL,"tool":TOOL_NAME,"engine_version":ENGINE_VERSION,"stats":s,"rubric":rub,
      "quality_score":rub["total"],"critical_failures":crit,"mastery":rub["total"]>=70 and not crit,
      "estimated_conversion_rate":conv,"published_url":(f"https://{(ws.get('domain') or 'kavya-clothing')}.sitelab.example" if s["published"] else None),
      "feedback":_feedback(s,crit)}
def _feedback(s,crit):
    out=[]
    if s["pages"]<4: out.append("Build Home, Products/Services, About/Contact + Landing page (4+ pages).")
    if not s["landing_headline"]: out.append("Landing headline: one clear benefit for one audience.")
    if not s["cta_text"]: out.append("Add one strong CTA button above the fold: Shop Now / Get Free Demo.")
    if len(s["form_fields"])>5: out.append("Too many form fields kill conversion — keep name, phone, city.")
    if s["speed_score"]<85: out.append(f"Speed {s['speed_score']}/100, {s['load_seconds']}s — compress hero image, lazy load, cache, CDN.")
    if crit: out.append("Fix critical failures before publishing.")
    return out or ["Site ready: pages, landing, CTA, form, mobile and speed all strong."]

TASKS=[
 {"id":1,"title":"Create the website","xp":50,"brief":"Create Home + 3 more pages with sections for Kavya Clothing.","criteria":["4+ pages","Home page","6+ sections"]},
 {"id":2,"title":"Landing page that converts","xp":60,"brief":"Landing page with benefit headline and one CTA button linked to form/offer.","criteria":["Landing page","Headline","CTA text + link"]},
 {"id":3,"title":"Lead form integration","xp":70,"brief":"Enable lead form: name+phone, consent checkbox, CRM destination, thank-you message.","criteria":["Form enabled","Name+phone fields","Consent + destination + thank-you"]},
 {"id":4,"title":"Mobile + speed fix","xp":80,"brief":"Make responsive, tap targets, 16px font; speed score 85+ with compression/cache.","criteria":["Responsive + tap targets","Font 16px+","Speed 85+"]},
 {"id":5,"title":"Publish capstone","xp":120,"brief":"Publish simulated site quality 85+, SSL, SEO title/description, zero criticals.","criteria":["Published + SSL","SEO complete","Quality 85+, zero criticals"]}]
TASK_BY_ID={t["id"]:t for t in TASKS}; TOTAL_XP=sum(t["xp"] for t in TASKS)
def _c(l,t,a,m,h): return {"label":l,"target":t,"achieved":a,"met":bool(m),"hint":h}
def grade_task(task_id,ws):
    ws=copy.deepcopy(ws or {}); s=stats(ws); crit=critical_failures(ws); sim=simulate(ws)
    checks={1:[_c("Pages","4+",s["pages"],s["pages"]>=4,"Add pages in Pages panel."),_c("Home","yes",s["has_home"],s["has_home"],"Mark one page Home."),_c("Sections","6+",s["sections"],s["sections"]>=6,"Add hero/features/testimonials.")],
    2:[_c("Landing","yes",s["has_landing"],s["has_landing"],"Add landing page."),_c("Headline","written",s["landing_headline"],s["landing_headline"],"Benefit headline."),_c("CTA","text+link",s["cta_text"],bool(s["cta_text"] and s["cta_link"]),"One CTA button.")],
    3:[_c("Form","enabled",s["form_enabled"],s["form_enabled"],"Enable form."),_c("Fields","name+phone",s["form_fields"],{"name","phone"}<=set(s["form_fields"]),"Keep short."),_c("Consent/destination/thank-you","all",s["consent"],s["consent"] and bool(s["form_destination"]) and s["thank_you"],"DPDP consent + CRM.")],
    4:[_c("Mobile","responsive+tap",s["responsive"],s["responsive"] and s["tap_targets"],"Mobile preview check."),_c("Font","16px+",s["mobile_font"],s["mobile_font"]>=16,"Readable mobile text."),_c("Speed","85+",s["speed_score"],s["speed_score"]>=85,"Compress + cache + lazy.")],
    5:[_c("Published+SSL","yes",s["published"],s["published"] and s["ssl"],"Publish button."),_c("SEO","title+desc",s["seo_title"],s["seo_title"] and s["seo_desc"],"Search listing."),_c("Quality","85+/0 crit",sim["quality_score"],sim["quality_score"]>=85 and not crit,"Fix weakest rubric part.")]}
    rows=checks[int(task_id)]; passed=all(r["met"] for r in rows) and not crit; t=TASK_BY_ID[int(task_id)]
    return {"task_id":int(task_id),"title":t["title"],"passed":passed,"xp":t["xp"] if passed else 0,"xp_available":t["xp"],"criteria":rows,"quality_score":sim["quality_score"],"critical_failures":crit,"stats":s,"feedback":sim["feedback"]}
def public_tasks(progress=None):
    progress=progress or {}; out=[]; unlocked=True
    for t in TASKS:
        p=progress.get(t["id"],{}); status="passed" if p.get("passed") else "available" if unlocked else "locked"
        if not p.get("passed"): unlocked=False
        out.append({**t,"status":status,"best_score":p.get("best_score")})
    return {"label":LABEL,"tool":TOOL_NAME,"total_xp":TOTAL_XP,"xp_earned":sum(t["xp"] for t in TASKS if progress.get(t["id"],{}).get("passed")),"tasks":out}
def starter_workspace():
    return {"mode":"guided","site_name":"Kavya Clothing","domain":"kavya-clothing","template":"Fashion Store","brand_color":"#7c3aed",
     "pages":[{"id":"home","title":"Home","slug":"/","type":"home","headline":"Ethnic wear for every celebration","sub":"New festive collection","cta_text":"Shop Collection","cta_link":"#products","sections":["hero","products"],"published":True},
              {"id":"landing","title":"Festive Offer Landing","slug":"/festive-offer","type":"landing","headline":"","sub":"","cta_text":"","cta_link":"","sections":["hero"],"published":False}],
     "lead_form":{"enabled":False,"fields":["name"],"destination":"","consent_checkbox":False,"thank_you":""},
     "mobile":{"responsive":False,"tap_targets":False,"font_size":13},
     "speed":{"hero_image_kb":2400,"scripts":10,"image_compression":False,"lazy_load":False,"minify":False,"caching":False,"cdn":False},
     "seo":{"title":"","description":""},"published":False,"ssl":False}
def reference_workspace():
    ws=starter_workspace(); ws["mode"]="independent"
    ws["pages"]=[{"id":"home","title":"Home","slug":"/","type":"home","headline":"Ethnic wear for every celebration","sub":"Festive collection","cta_text":"Shop Collection","cta_link":"#products","sections":["hero","products","testimonials"],"published":True},
      {"id":"products","title":"Products","slug":"/products","type":"page","headline":"Shop bestsellers","sub":"","cta_text":"Order on WhatsApp","cta_link":"#form","sections":["products","pricing"],"published":True},
      {"id":"about","title":"About & Contact","slug":"/about","type":"page","headline":"Coimbatore boutique","sub":"","cta_text":"Visit Store","cta_link":"#contact","sections":["features","contact"],"published":True},
      {"id":"landing","title":"Festive Offer Landing","slug":"/festive-offer","type":"landing","headline":"Flat 30% off festive kurtis — Coimbatore","sub":"Free delivery above ₹999","cta_text":"Claim Offer","cta_link":"#lead-form","sections":["hero","features","testimonials","faq"],"published":True}]
    ws["lead_form"]={"enabled":True,"fields":["name","phone","city"],"destination":"CRM (CrmLab)","consent_checkbox":True,"thank_you":"Thanks! We will WhatsApp your offer code."}
    ws["mobile"]={"responsive":True,"tap_targets":True,"font_size":16}
    ws["speed"]={"hero_image_kb":900,"scripts":5,"image_compression":True,"lazy_load":True,"minify":True,"caching":True,"cdn":True}
    ws["seo"]={"title":"Kavya Clothing Coimbatore | Festive Kurtis","description":"Shop festive ethnic wear in Coimbatore. Flat 30% off, free delivery above ₹999."}
    ws["published"]=True; ws["ssl"]=True; return ws
SCENARIO={"label":LABEL,"tool":TOOL_NAME,"brand":BRAND,"module":"M02 Website & Landing Page Development",
 "section_types":SECTION_TYPES,"form_fields":FORM_FIELDS,"starter_workspace":starter_workspace(),
 "guidance":["One landing page = one offer = one CTA","Form: name+phone+city only","Mobile first, speed 85+","Consent checkbox always","Publish only after speed + mobile check"]}
def _digest(o): return hashlib.sha256(json.dumps(o,sort_keys=True,default=str).encode()).hexdigest()[:24]
def _progress(user):
    progress={}
    for run in SimulationRun.objects.filter(user=user,scenario__startswith="sitelab-task-"):
        try: tid=int(run.scenario.rsplit("-",1)[1])
        except Exception: continue
        e=progress.setdefault(tid,{"passed":False,"best_score":0})
        if run.result.get("passed"): e["passed"]=True
        e["best_score"]=max(e["best_score"],run.result.get("quality_score",0))
    return progress
class SiteLabScenarioView(APIView):
    def get(self,request): return Response(SCENARIO)
class SiteLabSimulateView(APIView):
    def post(self,request):
        ws=request.data.get("workspace") or request.data; result=simulate(ws)
        SimulationRun.objects.get_or_create(idempotency_key=f"sitelab-sim:{request.user.id}:{ENGINE_VERSION}:{_digest(ws)}",defaults={"user":request.user,"scenario":"sitelab","inputs":{"workspace":ws},"result":result})
        return Response(result)
class SiteLabTasksView(APIView):
    def get(self,request): return Response(public_tasks(_progress(request.user)))
class SiteLabTaskGradeView(APIView):
    def post(self,request):
        tid=request.data.get("task_id")
        if str(tid) not in {str(t) for t in TASK_BY_ID}: return Response({"detail":"Unknown task_id."},status=400)
        tid=int(tid)
        if tid>1 and not _progress(request.user).get(tid-1,{}).get("passed"):
            return Response({"detail":f"Task {tid} is locked. Pass task {tid-1} first."},status=403)
        ws=request.data.get("workspace") or {}; report=grade_task(tid,ws)
        SimulationRun.objects.get_or_create(idempotency_key=f"sitelab-task:{request.user.id}:{tid}:{request.data.get('attempt_id') or _digest(ws)}",defaults={"user":request.user,"scenario":f"sitelab-task-{tid}","inputs":{"workspace":ws},"result":report})
        return Response(report)
SITELAB_URLPATTERNS=[path("sitelab/scenario/",SiteLabScenarioView.as_view()),path("sitelab/simulate/",SiteLabSimulateView.as_view()),path("sitelab/tasks/",SiteLabTasksView.as_view()),path("sitelab/tasks/grade/",SiteLabTaskGradeView.as_view())]
