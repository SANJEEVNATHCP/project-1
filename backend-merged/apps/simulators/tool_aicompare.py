"""AI Tool Comparison Workspace — Module 10, Tool 16 (standalone).

Own branding, SIMULATED educational data. Tool names are plain-text labels
for teaching; prices/scores are approximate simulated values for classroom
comparison — students must verify live pricing before buying. No vendor
code, logos or UI copied. Deterministic engine.

Parent wiring: append AICOMPARE_URLPATTERNS to apps/simulators/urls.py.
Mounted under api/v1/simulators/ -> aicompare/{scenario,recommend,compare,tasks,tasks/grade}/
"""
import hashlib, json
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

ENGINE_VERSION = "aicompare-v1"
LABEL = "SIMULATED educational data — approximate prices/scores, verify live before buying"
LAB_NAME = "AI Tool Comparison Workspace"
MODULE = 10

CATEGORIES = ["chat", "image", "video", "voice", "research", "automation"]
# scores 0-100: quality, ease, speed, india_fit (INR/UPI/local language), value
TOOLS = [
 # id, name, category, free, price_inr_mo, quality, ease, speed, india, strengths, weakness, best_for, tasks
 ("chatgpt","ChatGPT","chat",True,1999,92,90,85,80,"Versatile writing, analysis, images, voice","Free limits, facts need checking","All-round marketing assistant",["ad-copy","blog","captions","analysis"]),
 ("claude","Claude","chat",True,1700,93,88,80,70,"Long documents, careful writing, coding","No image generation","Long-form content & strategy",["blog","strategy","analysis"]),
 ("gemini","Gemini","chat",True,1950,88,87,90,90,"Google ecosystem, Tamil support, research","Output quality varies","Google Workspace users",["ad-copy","research","captions"]),
 ("copilot","Microsoft Copilot","chat",True,2000,82,85,82,75,"Office documents, enterprise","Less creative for ads","Office-heavy teams",["documents","analysis"]),
 ("midjourney","Midjourney","image",False,850,95,65,70,55,"Best artistic quality, style control","No free plan, learning curve","Premium campaign visuals",["poster","product","social"]),
 ("gpt-image","GPT Image (ChatGPT)","image",True,1999,88,92,75,80,"Easy prompting, edits, text in image","Style less artistic","Quick social creatives",["social","poster","product"]),
 ("ideogram","Ideogram","image",True,650,86,85,80,65,"Best text inside images/posters","People realism average","Posters with headlines",["poster","logo-text","social"]),
 ("leonardo","Leonardo AI","image",True,1000,87,78,78,60,"Product shots, consistency, canvas","Many settings to learn","E-commerce product images",["product","social"]),
 ("canva-ai","Canva AI","image",True,499,80,95,90,92,"Templates + AI, beginner friendly, INR","Less unique output","Fast social design",["social","poster"]),
 ("runway","Runway","video",True,1250,90,72,65,55,"Text-to-video quality, editing AI","Credits finish fast","Ad video concepts",["reel","ad-video"]),
 ("capcut","CapCut","video",True,600,84,90,88,85,"Reels editing, auto captions","AI generation limited","Reels & short video",["reel","captions-video"]),
 ("heygen","HeyGen","video",True,2400,88,86,70,65,"AI avatar presenter videos","Avatar looks synthetic","Explainer/UGC-style video",["avatar","ad-video"]),
 ("elevenlabs","ElevenLabs","voice",True,450,94,85,85,70,"Most natural AI voice, cloning","Credits, consent needed for cloning","Voiceover ads/reels",["voiceover","reel"]),
 ("descript","Descript","voice",True,2000,85,80,80,60,"Edit audio/video like a document","Pricey for beginners","Podcast/video editing",["podcast","voiceover"]),
 ("perplexity","Perplexity","research",True,1700,90,92,92,80,"Answers with sources cited","Not a writing assistant","Market/competitor research",["research","analysis"]),
 ("notebooklm","NotebookLM","research",True,0,87,88,85,85,"Chat with your own documents, audio overview","Only your sources","Studying reports/syllabus",["research","documents"]),
 ("n8n","n8n","automation",True,0,90,65,85,90,"Self-host free, flexible workflows, AI agents","Technical setup","AI automation builders",["automation","agents","leads"]),
 ("make","Make","automation",True,750,86,78,85,70,"Visual scenarios, many apps","Operations pricing confusing","Visual automation",["automation","leads"]),
 ("zapier","Zapier","automation",True,1600,84,92,90,65,"Easiest, 7000+ apps","Expensive at scale","Beginner app connections",["automation","leads"]),
]
TOOL_LIST = [dict(zip(["id","name","category","free_tier","price_inr_month","quality","ease","speed","india_fit","strengths","weakness","best_for","tasks"], t)) for t in TOOLS]
BY_ID = {t["id"]: t for t in TOOL_LIST}
for t in TOOL_LIST:
    t["value_score"] = round((t["quality"]*0.5 + t["ease"]*0.25 + t["india_fit"]*0.25) * (1.0 if t["price_inr_month"]==0 else max(0.55, 1 - t["price_inr_month"]/6000)), 1)

def filter_tools(category=None, task=None, max_budget=None, free_only=False):
    out=[]
    for t in TOOL_LIST:
        if category and t["category"]!=category: continue
        if task and task not in t["tasks"]: continue
        if free_only and not t["free_tier"]: continue
        if max_budget is not None and not (t["free_tier"] or t["price_inr_month"]<=max_budget): continue
        out.append(t)
    return sorted(out, key=lambda x:-x["value_score"])

def recommend(needs):
    """needs: {category, task, budget_inr, skill: beginner|intermediate|advanced, priority: quality|ease|speed|value}"""
    cands = filter_tools(needs.get("category"), needs.get("task"), needs.get("budget_inr"))
    if not cands: cands = filter_tools(needs.get("category"))
    prio = needs.get("priority","value")
    skill = needs.get("skill","beginner")
    def score(t):
        s = t["quality"]*0.35 + t["ease"]*0.25 + t["speed"]*0.15 + t["india_fit"]*0.15 + t["value_score"]*0.10
        if prio=="quality": s += t["quality"]*0.3
        elif prio=="ease": s += t["ease"]*0.3
        elif prio=="speed": s += t["speed"]*0.3
        elif prio=="value": s += t["value_score"]*0.3
        if skill=="beginner": s += t["ease"]*0.25
        if skill=="advanced": s += t["quality"]*0.15
        budget = needs.get("budget_inr")
        if budget is not None and t["price_inr_month"]>budget and not t["free_tier"]: s -= 40
        return round(s,1)
    ranked = sorted(cands, key=lambda t:-score(t))
    return [{"tool":t, "match_score":score(t),
             "why": f"{t['strengths']}. Best for: {t['best_for']}. Watch out: {t['weakness']}."} for t in ranked[:3]]

PROMPTS = {
 "ad-copy": "Write a Google ad headline set for cotton kurtis, ₹999, free shipping",
 "poster": "Poster: 'Festive Sale 40% OFF' text clearly readable, woman in kurti",
 "research": "What are current ethnic-wear trends in India? Cite sources",
 "reel": "15-second reel script + voiceover for kurti launch",
}
def compare_outputs(tool_ids, prompt_key="ad-copy"):
    outs=[]
    for tid in tool_ids[:3]:
        t=BY_ID.get(tid)
        if not t: continue
        outs.append({"tool_id":tid,"tool_name":t["name"],"prompt":PROMPTS.get(prompt_key,prompt_key),
          "simulated_output": f"[{t['name']} simulated output] Strong option for {t['best_for'].lower()}: {t['strengths'].lower()}.",
          "scores":{"quality":t["quality"],"ease":t["ease"],"speed":t["speed"],"value":t["value_score"]},
          "strength":t["strengths"],"weakness":t["weakness"]})
    winner = max(outs, key=lambda o:o["scores"]["quality"]+o["scores"]["value"])["tool_id"] if outs else None
    return {"outputs":outs,"winner_by_score":winner}

TASKS = [
 {"id":1,"title":"Free chat tool for ad copy","xp":50,"brief":"Client budget ₹0. Filter chat tools and pick one with a free tier good for ad copy.","criteria":["Pick a chat tool","It has a free tier","It supports ad-copy task"]},
 {"id":2,"title":"Poster with readable text","xp":60,"brief":"Festive poster needs headline text inside the image. Pick the image tool strongest at text-in-image.","criteria":["Pick an image tool","Tool is Ideogram or GPT Image (text strength)"]},
 {"id":3,"title":"Quiz: research with sources","xp":70,"brief":"Use the recommendation quiz: research category, beginner, priority quality. Pick the top recommended tool.","criteria":["Run quiz for research","Pick a research tool with sources/documents strength"]},
 {"id":4,"title":"Side-by-side judgement","xp":80,"brief":"Compare 2+ tools on the same prompt, choose a winner and justify with a reason mentioning quality/value/ease/speed.","criteria":["Compare at least 2 tools","Choose winner from compared set","Justification mentions a scoring factor"]},
 {"id":5,"title":"Build a ₹2,000/month AI stack","xp":100,"brief":"Pick chat + image + automation tools. Total paid price must fit ₹2,000/month (free tiers count ₹0 if you choose free use). Justify the stack.","criteria":["One chat, one image, one automation tool","Total cost within ₹2,000","Justification written"]},
]
TASK_BY_ID={t["id"]:t for t in TASKS}

def _crit(label,target,achieved,met,feedback=""):
    return {"criterion":label,"target":target,"achieved":achieved,"met":bool(met),"feedback":feedback}

def grade_task(task_id, ws):
    ws=ws or {}; a=ws.get("answers") or ws
    crits=[]
    if task_id==1:
        t=BY_ID.get(a.get("tool_id",""),{})
        crits=[_crit("Chat tool","category=chat",t.get("name","none"),t.get("category")=="chat"),
               _crit("Free tier","free_tier=true",t.get("free_tier"),t.get("free_tier")),
               _crit("Ad copy support","ad-copy task",t.get("tasks"),"ad-copy" in t.get("tasks",[]))]
    elif task_id==2:
        t=BY_ID.get(a.get("tool_id",""),{})
        crits=[_crit("Image tool","category=image",t.get("name","none"),t.get("category")=="image"),
               _crit("Text-in-image strength","Ideogram/GPT Image",t.get("name"),a.get("tool_id") in ("ideogram","gpt-image"),"Ideogram is known for readable poster text")]
    elif task_id==3:
        t=BY_ID.get(a.get("tool_id",""),{})
        crits=[_crit("Research tool","category=research",t.get("name","none"),t.get("category")=="research"),
               _crit("Sources/documents","Perplexity/NotebookLM",t.get("name"),a.get("tool_id") in ("perplexity","notebooklm"))]
    elif task_id==4:
        compared=a.get("compared_ids") or []; winner=a.get("winner_id",""); just=(a.get("justification") or "").lower()
        crits=[_crit("Compared 2+ tools","≥2",len(compared),len(compared)>=2),
               _crit("Winner in compared set","winner ∈ compared",winner,winner in compared),
               _crit("Justification factor","quality/value/ease/speed",just[:60],any(k in just for k in ["quality","value","ease","speed","price","cost","easy","fast"]))]
    elif task_id==5:
        stack=a.get("stack") or {}; free_use=a.get("free_use") or {}
        cats={}; total=0
        for cat,tid in stack.items():
            t=BY_ID.get(tid)
            if t: cats[cat]=t; total += 0 if (free_use.get(cat) and t["free_tier"]) else t["price_inr_month"]
        just=(a.get("justification") or "").strip()
        crits=[_crit("Chat+image+automation","3 categories",list(cats),all(c in cats and cats[c]["category"]==c for c in ["chat","image","automation"])),
               _crit("Budget ₹2,000/month","≤2000",total,total<=2000,f"Total ₹{total}/month"),
               _crit("Justification","≥20 chars",len(just),len(just)>=20)]
    else:
        return {"passed":False,"score":0,"criteria":[],"detail":"Unknown task"}
    score=round(100*sum(c["met"] for c in crits)/len(crits)) if crits else 0
    passed=all(c["met"] for c in crits)
    return {"task_id":task_id,"title":TASK_BY_ID[task_id]["title"],"passed":passed,"score":score,
            "xp":TASK_BY_ID[task_id]["xp"] if passed else 0,"criteria":crits,
            "feedback":"Passed. Good tool judgement." if passed else "Check unmet criteria and retry."}

REFERENCE={"answers_list":[
 {"tool_id":"chatgpt"},{"tool_id":"ideogram"},{"tool_id":"perplexity"},
 {"compared_ids":["chatgpt","claude"],"winner_id":"claude","justification":"Better quality long-form writing and value"},
 {"stack":{"chat":"gemini","image":"canva-ai","automation":"n8n"},"free_use":{"chat":True,"image":True,"automation":True},"justification":"Free tiers cover chat, design and automation for a small clothing brand"}]}

SCENARIO={"lab":LAB_NAME,"label":LABEL,"module":MODULE,"categories":CATEGORIES,"tools":TOOL_LIST,"prompts":PROMPTS,
          "note":"Prices/scores simulated approximate for teaching. Verify live pricing, free limits and India payment options before buying."}

def _digest(x): return hashlib.sha256(json.dumps(x,sort_keys=True,default=str).encode()).hexdigest()[:24]
def _progress(user):
    prog={}
    for run in SimulationRun.objects.filter(user=user,scenario__startswith="aicompare-task-").order_by("created_at"):
        try: tid=int(run.scenario.rsplit("-",1)[1])
        except Exception: continue
        r=run.result or {}
        if r.get("passed"): prog[tid]={"passed":True,"score":r.get("score",100),"xp_earned":TASK_BY_ID.get(tid,{}).get("xp",0)}
    return prog
def public_tasks(progress=None):
    progress=progress or {}; tasks=[]
    for t in TASKS:
        status="passed" if progress.get(t["id"],{}).get("passed") else ("available" if t["id"]==1 or progress.get(t["id"]-1,{}).get("passed") else "locked")
        tasks.append({**t,"status":status,"best_score":progress.get(t["id"],{}).get("score")})
    return {"lab":LAB_NAME,"label":LABEL,"total_xp":sum(t["xp"] for t in TASKS),
            "xp_earned":sum(v.get("xp_earned",0) for v in progress.values()),"tasks":tasks}

class ScenarioView(APIView):
    def get(self,request): return Response(SCENARIO)
class RecommendView(APIView):
    def post(self,request): return Response({"recommendations":recommend(request.data or {})})
class CompareView(APIView):
    def post(self,request):
        d=request.data or {}
        return Response(compare_outputs(d.get("tool_ids") or [], d.get("prompt_key","ad-copy")))
class TasksView(APIView):
    def get(self,request): return Response(public_tasks(_progress(request.user)))
class GradeView(APIView):
    def post(self,request):
        tid=request.data.get("task_id")
        if str(tid) not in {str(t) for t in TASK_BY_ID}: return Response({"detail":"Unknown task_id."},status=400)
        tid=int(tid)
        if tid>1 and not _progress(request.user).get(tid-1,{}).get("passed"):
            return Response({"detail":f"Task {tid} is locked. Pass task {tid-1} first."},status=403)
        ws=request.data.get("workspace") or request.data
        report=grade_task(tid,ws)
        attempt=request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(idempotency_key=f"aicompare-task:{request.user.id}:{tid}:{attempt}",
            defaults={"user":request.user,"scenario":f"aicompare-task-{tid}","inputs":{"workspace":ws},"result":report})
        return Response(report)

AICOMPARE_URLPATTERNS=[
 path("aicompare/scenario/",ScenarioView.as_view()),
 path("aicompare/recommend/",RecommendView.as_view()),
 path("aicompare/compare/",CompareView.as_view()),
 path("aicompare/tasks/",TasksView.as_view()),
 path("aicompare/tasks/grade/",GradeView.as_view()),
]
