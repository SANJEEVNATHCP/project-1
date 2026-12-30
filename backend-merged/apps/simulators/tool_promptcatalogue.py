"""Prompt Template Catalogue — Module 11 standalone tool (process 6/7).

Searchable marketing prompt templates by course module, preview, fill
variables and use, star ratings with notes, favourites and collections.
Own branding, SIMULATED educational data, fictional practice brand Kavya
Clothing. No real AI call is made; "use" fills variables deterministically
and quality-checks the result.

Parent wiring: append PROMPTCATALOGUE_URLPATTERNS in apps/simulators/urls.py
(mounted under api/v1/simulators/). Frontend: src/tools/PromptCatalogue.tsx.
"""
import hashlib, json, re
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

ENGINE_VERSION = "promptcatalogue-v1"
LABEL = "SIMULATED educational data — templates only, no real AI call"
TOOL_NAME = "Prompt Template Catalogue"
BRAND = "Kavya Clothing (fictional practice brand)"

# (slug, title, module, category, difficulty, rating, uses, minutes,
#  variables, prompt, best_for, caution)
_RAW = [
 ("buyer-persona","Buyer Persona Builder",1,"Strategy","Beginner",4.8,1240,5,["brand","product","city","price_range"],"Act as a marketing strategist. For {{brand}} selling {{product}} in {{city}} at {{price_range}}, create one buyer persona: name, age, job, goals, problems, favourite apps, buying trigger. End with 3 messages that would attract her.","Module 01 strategy task","Persona is a hypothesis — validate with real customers."),
 ("competitor-gap","Competitor Gap Finder",1,"Strategy","Beginner",4.6,980,6,["brand","competitor_1","competitor_2","city"],"Compare {{brand}} with {{competitor_1}} and {{competitor_2}} in {{city}} on price, social presence, reviews and offers. List 3 competitor weaknesses we can turn into our selling points, with evidence to check.","Positioning","Verify competitor facts yourself; AI can invent details."),
 ("landing-headline","Landing Page Headline Set",2,"Website","Beginner",4.7,1510,4,["offer","audience","benefit","proof"],"Write 10 landing page headlines for {{offer}} aimed at {{audience}}. Main benefit: {{benefit}}. Proof available: {{proof}}. Each under 10 words, specific, no fake claims. Mark the strongest 3 and say why.","Module 02 landing page","Never invent proof, numbers or guarantees."),
 ("cta-audit","CTA & Form Audit",2,"Website","Intermediate",4.5,760,7,["page_goal","current_cta","form_fields","audience"],"Audit this landing page goal: {{page_goal}}. Current CTA: {{current_cta}}. Form fields: {{form_fields}}. Audience: {{audience}}. Score headline, CTA, form length, trust, mobile. Give exact replacement CTA text and fields to remove.","CRO practice","Test changes; do not assume a rewrite always wins."),
 ("keyword-clusters","SEO Keyword Clusters",3,"SEO","Intermediate",4.8,1730,8,["product","city","audience","intent"],"For {{product}} in {{city}} for {{audience}}, build keyword clusters by search intent ({{intent}} focus): informational, commercial, transactional. 8 keywords each, mark long-tail, suggest one page per cluster.","Module 03 SEO task","Check volume/difficulty in a real keyword tool."),
 ("meta-tags","Title & Meta Description Writer",3,"SEO","Beginner",4.6,1890,3,["page_topic","keyword","brand","city"],"Write 5 title tags (max 60 chars) and meta descriptions (max 155 chars) for {{page_topic}}, keyword {{keyword}}, brand {{brand}}, city {{city}}. Include a clear benefit and call to action. Count characters.","On-page SEO","Avoid keyword stuffing and duplicate titles."),
 ("content-calendar","30-Day Content Calendar",4,"Content","Intermediate",4.7,1620,10,["brand","pillars","audience","platforms"],"Create a 30-day content calendar for {{brand}}. Pillars: {{pillars}}. Audience: {{audience}}. Platforms: {{platforms}}. Table: day, pillar, hook, format, CTA. Max 20% offers.","Module 04 content plan","Adapt to real festivals and stock availability."),
 ("blog-brief","Blog Post Brief",4,"Content","Beginner",4.5,890,6,["topic","keyword","audience","goal"],"Write a blog brief on {{topic}} targeting {{keyword}} for {{audience}}. Goal: {{goal}}. Include search intent, H2 outline, questions to answer, internal links, CTA and word count.","SEO content","Add original experience; do not publish raw AI text."),
 ("reel-hooks","Reel Hook Generator",5,"Social","Beginner",4.9,2210,4,["product","audience","pain_point","offer"],"Write 15 reel hooks (first 3 seconds) for {{product}} for {{audience}} with pain point {{pain_point}}. Offer: {{offer}}. Mix question, mistake, number and before-after hooks. Each under 8 words.","Module 05 social","Hook must match the actual video content."),
 ("caption-hashtags","Caption + Hashtag Writer",5,"Social","Beginner",4.6,1980,4,["post_topic","brand","audience","cta"],"Write 3 Instagram captions for {{post_topic}} by {{brand}} for {{audience}}, ending with CTA {{cta}}. Add 8 relevant hashtags and alt text. Keep tone friendly, no hashtag spam.","Social posts","Check hashtags are relevant, not banned/spammy."),
 ("rsa-builder","Google Ads RSA Builder",6,"Google Ads","Intermediate",4.9,2140,7,["product","keyword","offer","city"],"Create a Responsive Search Ad for {{product}}, keyword {{keyword}}, offer {{offer}}, city {{city}}: 15 headlines max 30 chars, 4 descriptions max 90 chars, include keyword, benefit, proof placeholder and CTA. Show character counts.","Module 06 AdLab","Ad claims must be true and policy-safe."),
 ("negative-keywords","Negative Keyword Miner",6,"Google Ads","Intermediate",4.7,1310,5,["product","audience","search_terms","budget"],"For {{product}} sold to {{audience}} with budget {{budget}}, review these search terms: {{search_terms}}. Mark keep vs negative, group negatives by theme (free, jobs, DIY, wholesale) and explain waste saved.","Search terms cleanup","Do not block terms that actually convert."),
 ("meta-ad-copy","Meta Ad Copy Angles",7,"Meta Ads","Intermediate",4.7,1760,6,["product","audience","offer","pain_point"],"Write 5 Meta ad angles for {{product}} for {{audience}}: pain point {{pain_point}}, offer {{offer}}. Each: primary text, headline, CTA button, creative idea. No before-after body claims.","Module 07 Meta Ads","Follow ad policy; avoid personal-attribute wording."),
 ("audience-builder","Meta Audience Builder",7,"Meta Ads","Intermediate",4.5,1040,6,["product","city","age_range","interests"],"Build 4 Meta ad audiences for {{product}} in {{city}}, age {{age_range}}, interests {{interests}}: broad, interest stack, lookalike seed idea, retargeting. Note size risk and test order.","Targeting practice","Small audiences can raise costs; test broad too."),
 ("email-subjects","Email Subject Line Lab",8,"Email","Beginner",4.8,2050,3,["campaign","audience","offer","brand"],"Write 12 email subject lines + preheaders for {{campaign}} from {{brand}} to {{audience}}, offer {{offer}}. Mix curiosity, benefit, number, deadline. No spam words, no fake Re:/Fwd:.","Module 08 MailLab","Subject must match email content."),
 ("welcome-email","Welcome Email Sequence",8,"Email","Intermediate",4.7,1420,8,["brand","lead_magnet","product","tone"],"Write a 3-email welcome sequence for {{brand}} after signup for {{lead_magnet}}, introducing {{product}}, tone {{tone}}. Each: subject, body outline, one CTA, send delay. Include unsubscribe reminder.","Automation flows","Only email people who opted in."),
 ("whatsapp-broadcast","WhatsApp Broadcast Template",8,"WhatsApp","Intermediate",4.6,1180,5,["brand","offer","audience","cta"],"Draft a WhatsApp marketing template for {{brand}}: offer {{offer}}, audience {{audience}}, CTA {{cta}}. Header, body with {{1}} name variable, buttons, opt-out line. Keep under 1024 chars, no spammy caps.","Module 08 WhatsLab","Needs opt-in and template approval in real life."),
 ("analytics-insight","GA4 Insight Explainer",9,"Analytics","Intermediate",4.8,1360,6,["metric_change","channel","period","business"],"Explain this analytics change for {{business}}: {{metric_change}} on {{channel}} over {{period}}. Give 4 possible causes, checks to run in GA4, and next action for each. Separate fact from guess.","Module 09 GA4 Lab","Verify in data; correlation is not causation."),
 ("monthly-report","Client Monthly Report Summary",9,"Analytics","Beginner",4.6,990,7,["brand","top_channel","revenue","next_goal"],"Write a client-friendly monthly summary for {{brand}}: top channel {{top_channel}}, revenue {{revenue}}, next goal {{next_goal}}. Wins, problems, what we changed, next month plan. Plain English, no jargon.","Reporting","Use only numbers from the real report."),
 ("image-prompt","AI Image Prompt Builder",10,"AI Tools","Beginner",4.7,1840,4,["subject","style","lighting","aspect_ratio"],"Write an image generation prompt: subject {{subject}}, style {{style}}, lighting {{lighting}}, aspect ratio {{aspect_ratio}}. Add composition, colours, negative prompt (no text, no watermark, no distorted hands).","Module 10 image workspace","Label AI images; avoid real people's likeness."),
 ("tool-chooser","AI Tool Chooser",10,"AI Tools","Beginner",4.5,870,5,["task","budget","skill_level","output"],"Recommend AI tools for {{task}} with budget {{budget}}, skill {{skill_level}}, output needed {{output}}. Compare 4 options: free tier, strength, weakness, best use. Give a final pick and why.","Module 10 comparison","Prices/features change — recheck before buying."),
 ("prompt-improver","Prompt Improver (Role-Context-Format)",11,"Prompting","Beginner",4.9,2360,5,["weak_prompt","audience","format","tone"],"Improve this weak prompt: {{weak_prompt}}. Rewrite with role, context, task, audience {{audience}}, format {{format}}, constraints and tone {{tone}}. Show before/after and explain each change.","Module 11 studio","Keep the original goal; do not add fake facts."),
 ("few-shot","Few-Shot Example Builder",11,"Prompting","Intermediate",4.6,920,7,["task","input_example","output_example","brand"],"Build a few-shot prompt for {{task}} for {{brand}}. Use input example {{input_example}} and output example {{output_example}}, add 2 more example pairs in same style, then a blank input slot.","Prompt testing","Examples must be correct and consistent."),
 ("agent-design","Marketing Agent Designer",12,"AI Agents","Advanced",4.7,810,10,["agent_job","inputs","tools","approval"],"Design an AI agent for {{agent_job}}. Inputs: {{inputs}}. Tools: {{tools}}. Human approval point: {{approval}}. Define trigger, steps, output, failure handling and what it must never do alone.","Module 12 agents","Keep human approval for spending/publishing."),
 ("agent-brief","Campaign Agent Brief",13,"AI Agents","Intermediate",4.6,740,8,["campaign_goal","brand","budget","channels"],"Write a brief for a marketing agent: goal {{campaign_goal}}, brand {{brand}}, budget {{budget}}, channels {{channels}}. Tasks, data it can use, deliverables, review checklist, stop conditions.","Module 13","Agent output still needs human review."),
 ("workflow-spec","Automation Workflow Spec",14,"Automation","Intermediate",4.7,860,8,["trigger","steps","apps","owner"],"Specify an automation: trigger {{trigger}}, steps {{steps}}, apps {{apps}}, owner {{owner}}. Map nodes, conditions, error path, test cases and rollback plan.","Module 14 n8n-style","Test with dummy data before live leads."),
 ("reporting-agent","Reporting Agent Prompt",15,"Analytics","Intermediate",4.5,690,7,["data_sources","kpis","audience","frequency"],"Design a reporting agent using {{data_sources}}, KPIs {{kpis}}, for {{audience}}, {{frequency}}. Output format, anomaly alerts, checks before sending, example insight.","Module 15","Numbers must come from source data, not AI memory."),
 ("lead-scoring","Lead Scoring Rules Designer",16,"CRM","Intermediate",4.7,930,7,["product","ideal_customer","signals","sales_team"],"Design lead scoring for {{product}}: ideal customer {{ideal_customer}}, signals {{signals}}, team {{sales_team}}. Points table, hot/warm/cold thresholds, assignment and follow-up SLA.","Module 16 CrmLab","Review scores against real won/lost leads."),
 ("follow-up","Lead Follow-Up Messages",16,"CRM","Beginner",4.6,1210,4,["lead_name","interest","brand","next_step"],"Write follow-up messages for lead {{lead_name}} interested in {{interest}} from {{brand}}, next step {{next_step}}: WhatsApp, email and call opening. Helpful, not pushy, with opt-out.","CRM follow-up","Respect opt-outs and contact hours."),
 ("security-check","AI Security & Privacy Check",17,"Security","Intermediate",4.8,780,6,["workflow","data_used","tools","users"],"Audit this AI workflow {{workflow}} using data {{data_used}} in tools {{tools}} for users {{users}}: personal data risks, prompt injection, access control, logging, safer alternative for each risk.","Module 17","Never paste passwords, keys or customer data into AI."),
 ("responsible-ai","Responsible AI Content Check",17,"Security","Beginner",4.6,720,5,["content","brand","claims","audience"],"Check this content for {{brand}}: {{content}}. Claims: {{claims}}. Audience: {{audience}}. Flag fake proof, stereotypes, copyright risk, disclosure needed. Rewrite risky lines safely.","Responsible automation","Disclosure rules vary; check platform policy."),
 ("capstone-plan","Capstone Campaign Plan",18,"Capstone","Advanced",4.9,640,12,["brand","goal","budget","channels"],"Build a capstone plan for {{brand}}: goal {{goal}}, budget {{budget}}, channels {{channels}}. Audience, offer, funnel, content, ads, tracking, CRM follow-up, KPIs, 30-day calendar and portfolio evidence list.","Module 18 capstone","Plan must use simulated/approved data only."),
 ("portfolio-story","Portfolio Case Study Writer",18,"Capstone","Beginner",4.7,580,6,["project","skills","result","tools"],"Write a portfolio case study: project {{project}}, skills {{skills}}, result {{result}}, tools {{tools}}. Problem, process, screenshots to show, honest result, what I learned. No invented metrics.","Career portfolio","Only claim results you can prove."),
]

def _expand(r):
    slug,title,module,cat,diff,rating,uses,mins,vars_,prompt,best,caution=r
    return {"id":slug,"title":title,"module":module,"category":cat,
      "difficulty":diff,"rating":rating,"uses":uses,"minutes":mins,
      "variables":vars_,"prompt":prompt,"best_for":best,"caution":caution,
      "tags":[cat.lower(),f"module-{module:02d}",diff.lower()],
      "example_output":f"Simulated example for {title}: structured, ready-to-edit output for {BRAND} using your filled variables — always fact-check before use."}

TEMPLATES=[_expand(r) for r in _RAW]
BY_ID={t["id"]:t for t in TEMPLATES}
CATEGORIES=sorted({t["category"] for t in TEMPLATES})
MODULES=sorted({t["module"] for t in TEMPLATES})

def search_templates(query="",module=None,category=None,difficulty=None,sort="rating"):
    q=(query or "").strip().lower(); out=[]
    for t in TEMPLATES:
        if module not in (None,"",0) and t["module"]!=int(module): continue
        if category and t["category"]!=category: continue
        if difficulty and t["difficulty"]!=difficulty: continue
        if q and q not in (t["title"]+" "+t["category"]+" "+t["best_for"]+" "+" ".join(t["tags"])).lower(): continue
        out.append(t)
    key={"rating":lambda t:-t["rating"],"uses":lambda t:-t["uses"],
         "module":lambda t:(t["module"],-t["rating"]),
         "title":lambda t:t["title"]}.get(sort,lambda t:-t["rating"])
    return sorted(out,key=key)

_BAD=[(r"\b(password|api[_ ]?key|otp|aadhaar|pan card)\b","personal/secret data"),
      (r"fake review|write.*reviews? (for|as) (customers|users)","fake reviews"),
      (r"guaranteed (sales|income|results)","guaranteed-results claim")]

def fill_template(template_id,values):
    t=BY_ID.get(template_id)
    if not t: return {"error":"Unknown template."}
    values=values or {}; filled=t["prompt"]; missing=[]
    for v in t["variables"]:
        val=str(values.get(v,"") or "").strip()
        if not val: missing.append(v)
        filled=filled.replace("{{"+v+"}}",val or "{{"+v+"}}")
    flags=[label for pat,label in _BAD if re.search(pat,filled,re.I)]
    specific=sum(1 for v in t["variables"] if len(str(values.get(v,"")))>=4)
    quality=round(100*(0.7*(1-len(missing)/max(1,len(t["variables"])))
                       +0.3*specific/max(1,len(t["variables"]))))
    if flags: quality=min(quality,40)
    return {"template_id":template_id,"filled_prompt":filled,"missing":missing,
      "quality":quality,"flags":flags,
      "simulated_output":t["example_output"] if not missing else
        "Fill all variables first — output preview unlocks when complete.",
      "caution":t["caution"]}

# ------------------------------------------------------------------- tasks
TASKS=[
 {"id":1,"title":"Find the right template","xp":40,"brief":"Client needs Google Ads headlines. Search/filter the catalogue, open the RSA template (Module 06) and favourite it.","pass_score":70},
 {"id":2,"title":"Fill variables properly","xp":50,"brief":"Use any template and fill every variable with specific Kavya Clothing details. No placeholders left, quality 80+.","pass_score":70},
 {"id":3,"title":"Rate with a reason","xp":40,"brief":"Rate 3 templates with stars and a short written note for each — help the next student choose.","pass_score":70},
 {"id":4,"title":"Build a mini collection","xp":60,"brief":"Save a collection of 5 templates covering at least 3 different modules for one campaign.","pass_score":70},
 {"id":5,"title":"Campaign prompt pack","xp":90,"brief":"Use 3 templates from 3 different modules, fully filled, average quality 80+. Your mini campaign pack.","pass_score":70},
]
TASK_BY_ID={t["id"]:t for t in TASKS}
TOTAL_XP=sum(t["xp"] for t in TASKS)

def _used(ws): return [u for u in (ws.get("used") or []) if isinstance(u,dict)]
def _filled_ok(u):
    r=fill_template(u.get("template_id"),u.get("values") or {})
    return r if "error" not in r else None

def grade_task(task_id,ws):
    ws=ws or {}; crit=[]
    def add(label,target,achieved,ok,fix):
        crit.append({"label":label,"target":target,"achieved":achieved,"met":bool(ok),"fix":fix})
    favs=ws.get("favorites") or []; coll=ws.get("collection") or []
    ratings=ws.get("ratings") or {}; notes=ws.get("rating_notes") or {}
    used=[(_filled_ok(u),u) for u in _used(ws)]
    used=[(r,u) for r,u in used if r]
    if task_id==1:
        opened=ws.get("opened") or []
        add("Opened RSA template","rsa-builder",", ".join(opened) or "none","rsa-builder" in opened,"Search 'RSA' or filter Module 06, open Google Ads RSA Builder.")
        add("Favourited it","in favourites",", ".join(favs) or "none","rsa-builder" in favs,"Tap favourite on the RSA template.")
        s=ws.get("search") or {}
        add("Used search or filter","query/module/category set",str(s),bool(s.get("query") or s.get("module") or s.get("category")),"Use the search box or module filter first.")
    elif task_id==2:
        best=max([r["quality"] for r,_ in used],default=0)
        complete=[r for r,_ in used if not r["missing"]]
        add("One fully filled template","1 complete",f"{len(complete)} complete",bool(complete),"Fill every variable field, then Use template.")
        add("Fill quality","80+",str(best),best>=80,"Use specific values (brand, city, offer), not one-word fillers.")
        add("No safety flags","0 flags",str(sum(len(r['flags']) for r,_ in used)),all(not r["flags"] for r,_ in used),"Remove secret/personal data or fake claims.")
    elif task_id==3:
        rated=[k for k,v in ratings.items() if k in BY_ID and 1<=int(v or 0)<=5]
        noted=[k for k in rated if len(str(notes.get(k,"")).strip())>=10]
        add("Rated templates","3",str(len(rated)),len(rated)>=3,"Star-rate any 3 templates.")
        add("Notes written","3 notes 10+ chars",str(len(noted)),len(noted)>=3,"Write why each template helps or not.")
    elif task_id==4:
        valid=[c for c in coll if c in BY_ID]
        mods={BY_ID[c]["module"] for c in valid}
        add("Collection size","5 templates",str(len(valid)),len(valid)>=5,"Add templates to collection from cards.")
        add("Module spread","3+ modules",str(len(mods)),len(mods)>=3,"Pick from different modules, e.g. 03, 06, 08.")
    elif task_id==5:
        complete=[(r,u) for r,u in used if not r["missing"]]
        mods={BY_ID[u["template_id"]]["module"] for r,u in complete}
        avg=round(sum(r["quality"] for r,_ in complete)/len(complete)) if complete else 0
        add("Templates used complete","3",str(len(complete)),len(complete)>=3,"Use and fully fill 3 templates.")
        add("Different modules","3",str(len(mods)),len(mods)>=3,"Choose from 3 different modules.")
        add("Average quality","80+",str(avg),avg>=80,"Specific variable values raise quality.")
    else:
        return {"error":"Unknown task."}
    score=round(100*sum(c["met"] for c in crit)/len(crit)) if crit else 0
    passed=score>=TASK_BY_ID[task_id]["pass_score"] and all(c["met"] for c in crit)
    return {"task_id":task_id,"title":TASK_BY_ID[task_id]["title"],"score":score,
      "passed":passed,"xp":TASK_BY_ID[task_id]["xp"] if passed else 0,
      "criteria":crit,"label":LABEL}

def reference_workspace():
    vals={"product":"cotton kurtis","keyword":"buy kurtis online","offer":"20% off first order","city":"Coimbatore"}
    return {"mode":"guided","search":{"query":"RSA","module":6,"category":"Google Ads"},
      "opened":["rsa-builder"],"favorites":["rsa-builder"],
      "ratings":{"rsa-builder":5,"reel-hooks":5,"email-subjects":4},
      "rating_notes":{k:"Clear variables, saved me time and output was specific." for k in ("rsa-builder","reel-hooks","email-subjects")},
      "collection":["keyword-clusters","rsa-builder","email-subjects","reel-hooks","analytics-insight"],
      "used":[{"template_id":"rsa-builder","values":vals},
              {"template_id":"reel-hooks","values":{"product":"cotton kurtis","audience":"women 25-40 in Coimbatore","pain_point":"no time to shop","offer":"20% off first order"}},
              {"template_id":"email-subjects","values":{"campaign":"Festive sale","audience":"past buyers","offer":"20% off","brand":"Kavya Clothing"}}]}

def public_tasks(progress=None):
    progress=progress or {}; out=[]
    for t in TASKS:
        p=progress.get(t["id"],{})
        locked=t["id"]>1 and not progress.get(t["id"]-1,{}).get("passed")
        out.append({**t,"status":"passed" if p.get("passed") else "locked" if locked else "available",
          "best_score":p.get("best_score",0),"attempts":p.get("attempts",0)})
    return {"tool":TOOL_NAME,"label":LABEL,"total_xp":TOTAL_XP,
      "xp_earned":sum(TASK_BY_ID[i]["xp"] for i,p in progress.items() if p.get("passed")),
      "tasks":out}

SCENARIO={"tool":TOOL_NAME,"label":LABEL,"brand":BRAND,"templates":TEMPLATES,
  "categories":CATEGORIES,"modules":MODULES,"total_xp":TOTAL_XP}

# ------------------------------------------------------------------- views
def _progress(user):
    prog={}
    for run in SimulationRun.objects.filter(user=user,scenario__startswith="promptcatalogue-task-").order_by("created_at"):
        try: tid=int(run.scenario.rsplit("-",1)[1])
        except (ValueError,IndexError): continue
        rep=run.result or {}; e=prog.setdefault(tid,{"attempts":0,"best_score":0,"passed":False})
        e["attempts"]+=1; e["best_score"]=max(e["best_score"],rep.get("score") or 0)
        e["passed"]=e["passed"] or bool(rep.get("passed"))
    return prog

def _digest(p): return hashlib.sha256(json.dumps(p,sort_keys=True,default=str).encode()).hexdigest()

class PromptCatalogueScenarioView(APIView):
    def get(self,request): return Response(SCENARIO)

class PromptCatalogueTemplatesView(APIView):
    def get(self,request):
        q=request.query_params
        items=search_templates(q.get("q",""),q.get("module"),q.get("category"),
                               q.get("difficulty"),q.get("sort","rating"))
        return Response({"label":LABEL,"count":len(items),"templates":items})

class PromptCatalogueUseView(APIView):
    def post(self,request):
        r=fill_template(request.data.get("template_id"),request.data.get("values") or {})
        return Response(r,status=400 if "error" in r else 200)

class PromptCatalogueTasksView(APIView):
    def get(self,request): return Response(public_tasks(_progress(request.user)))

class PromptCatalogueTaskGradeView(APIView):
    def post(self,request):
        tid=request.data.get("task_id")
        if str(tid) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail":"Unknown task_id."},status=400)
        tid=int(tid)
        if tid>1 and not _progress(request.user).get(tid-1,{}).get("passed"):
            return Response({"detail":f"Task {tid} is locked. Pass task {tid-1} first."},status=403)
        ws=request.data.get("workspace") or {}
        report=grade_task(tid,ws)
        attempt=request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"promptcatalogue-task:{request.user.id}:{tid}:{attempt}",
            defaults={"user":request.user,"scenario":f"promptcatalogue-task-{tid}",
                      "inputs":{"workspace":ws},"result":report})
        return Response(report)

PROMPTCATALOGUE_URLPATTERNS=[
    path("promptcatalogue/scenario/",PromptCatalogueScenarioView.as_view()),
    path("promptcatalogue/templates/",PromptCatalogueTemplatesView.as_view()),
    path("promptcatalogue/use/",PromptCatalogueUseView.as_view()),
    path("promptcatalogue/tasks/",PromptCatalogueTasksView.as_view()),
    path("promptcatalogue/tasks/grade/",PromptCatalogueTaskGradeView.as_view()),
]
