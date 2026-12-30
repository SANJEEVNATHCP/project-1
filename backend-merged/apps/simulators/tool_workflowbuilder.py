"""Visual Workflow Automation Builder (Modules 13-14, tool 23) — standalone.
Parent wiring: from .tool_workflowbuilder import WORKFLOWBUILDER_URLPATTERNS; append.
Routes: workflowbuilder/{scenario,execute,tasks,tasks/grade}/ Simulated only."""
import hashlib, json, re
from collections import defaultdict, deque
from django.urls import path
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

LABEL="SIMULATED educational data — no real workflow, API or message is executed"
NODE_TYPES=["trigger","agent","tool","condition","output"]
STARTER={"name":"New Lead → CRM + WhatsApp Welcome","active":True,"nodes":[
 {"id":"n1","type":"trigger","label":"Webhook — New Lead Form","x":40,"y":160,"config":"POST /lead-form · name, phone, course, city"},
 {"id":"n2","type":"agent","label":"AI Agent — Qualify Lead","x":280,"y":160,"config":"Score intent 0-100, detect course, summarise need. No invented facts."},
 {"id":"n3","type":"condition","label":"IF score ≥ 70 (Hot)","x":520,"y":160,"config":"score >= 70 → hot branch, else nurture branch"},
 {"id":"n4","type":"tool","label":"CRM — Create Hot Lead","x":760,"y":60,"config":"Create lead, assign counsellor, SLA 30 min"},
 {"id":"n5","type":"output","label":"WhatsApp Welcome (opt-in)","x":760,"y":260,"config":"Approved template only, opt-in checked, STOP honoured"}],
 "edges":[{"id":"e1","from":"n1","to":"n2"},{"id":"e2","from":"n2","to":"n3"},
 {"id":"e3","from":"n3","to":"n4","label":"true"},{"id":"e4","from":"n3","to":"n5","label":"false"}]}
TASKS=[
 {"id":1,"title":"Lead capture workflow","xp":50,"brief":"Trigger → agent/tool → output, 4+ connected nodes, named workflow.","pass_score":60},
 {"id":2,"title":"Condition routing","xp":70,"brief":"Add a condition node with 2 outgoing branches (hot/cold, true/false).","pass_score":70},
 {"id":3,"title":"AI content automation","xp":80,"brief":"Schedule/webhook trigger + AI agent + a tool (email/social/image) + output.","pass_score":70},
 {"id":4,"title":"Error handling & alerts","xp":90,"brief":"Retry/error handling in a node config + alert output (email/Slack/WhatsApp) + condition.","pass_score":75},
 {"id":5,"title":"Capstone automation system","xp":140,"brief":"8+ nodes, all 5 node types, fully connected, score 85+, zero criticals, workflow active.","pass_score":85},
]
def _nodes(ws): return [n for n in (ws.get("nodes") or []) if isinstance(n,dict) and n.get("id")]
def _edges(ws): return [e for e in (ws.get("edges") or []) if isinstance(e,dict) and e.get("from") and e.get("to")]
def _text(ws): return " ".join(str(n.get("label",""))+" "+str(n.get("config","")) for n in _nodes(ws)).lower()
def _graph(ws):
    ids={n["id"] for n in _nodes(ws)}; adj=defaultdict(list); indeg={i:0 for i in ids}; valid=[]
    for e in _edges(ws):
        if e["from"] in ids and e["to"] in ids and e["from"]!=e["to"]:
            adj[e["from"]].append(e["to"]); indeg[e["to"]]+=1; valid.append(e)
    return ids,adj,indeg,valid
def _reachable(ws):
    ids,adj,indeg,_=_graph(ws); triggers=[n["id"] for n in _nodes(ws) if n.get("type")=="trigger"]
    seen=set(triggers); q=deque(triggers)
    while q:
        cur=q.popleft()
        for nxt in adj[cur]:
            if nxt not in seen: seen.add(nxt); q.append(nxt)
    return seen
def _has_cycle(ws):
    ids,adj,indeg,_=_graph(ws); q=deque([i for i,d in indeg.items() if d==0]); seen=0
    ind=dict(indeg)
    while q:
        cur=q.popleft(); seen+=1
        for nxt in adj[cur]:
            ind[nxt]-=1
            if ind[nxt]==0: q.append(nxt)
    return seen<len(ids)
def criticals(ws):
    nodes=_nodes(ws); types=[n.get("type") for n in nodes]; text=_text(ws); out=[]
    if "trigger" not in types: out.append("No trigger node — workflow can never start")
    if "output" not in types: out.append("No output node — workflow produces nothing")
    reach=_reachable(ws)
    if any(n.get("type")=="output" and n["id"] not in reach for n in nodes):
        out.append("An output node is disconnected from the trigger")
    if _has_cycle(ws): out.append("Cycle detected — workflow would loop forever")
    if re.search(r"(api[_-]?key|secret|password)\s*[:=]\s*\S+",text): out.append("Hardcoded secret in node config — use credentials vault")
    if re.search(r"[\w.+-]+@[\w-]+\.[\w.]+",text) or re.search(r"\b[6-9]\d{9}\b",text):
        out.append("Personal email/phone hardcoded in workflow")
    if "whatsapp" in text and not any(w in text for w in ["opt-in","opt in","consent","template"]):
        out.append("WhatsApp send without opt-in/template check")
    return out
def score(ws):
    nodes=_nodes(ws); types=[n.get("type") for n in nodes]; _,_,_,valid=_graph(ws); reach=_reachable(ws)
    connected_ratio=(len(reach)/len(nodes)) if nodes else 0
    parts={
     "trigger":15 if "trigger" in types else 0,
     "connectivity":25 if nodes and connected_ratio==1 and len(valid)>=len(nodes)-1 else round(25*connected_ratio) if valid else 0,
     "agent_tool":20 if "agent" in types and "tool" in types else (10 if "agent" in types or "tool" in types else 0),
     "condition":15 if "condition" in types else 0,
     "output":15 if "output" in types else 0,
     "config":10 if nodes and all(len(str(n.get("label","")))>=8 and len(str(n.get("config","")))>=15 for n in nodes) else (5 if nodes else 0),
    }
    total=sum(parts.values()); crit=criticals(ws)
    feedback=[]
    hints={"trigger":"Add a trigger (webhook, schedule, form).","connectivity":"Connect every node from trigger to output.",
     "agent_tool":"Add both an AI agent node and a tool node.","condition":"Add an IF condition for branching.",
     "output":"Add an output (CRM, email, WhatsApp, sheet).","config":"Give every node a clear name + config detail."}
    for k,v in parts.items():
        if v<{"trigger":15,"connectivity":25,"agent_tool":20,"condition":15,"output":15,"config":10}[k]: feedback.append(hints[k])
    return {"score":total,"breakdown":parts,"critical_failures":crit,"feedback":feedback,
            "quality":"Excellent" if total>=85 else "Good" if total>=70 else "Average" if total>=50 else "Weak",
            "mastery":total>=70 and not crit,"node_count":len(nodes),"edge_count":len(valid)}
def execute(ws):
    sc=score(ws); nodes={n["id"]:n for n in _nodes(ws)}; ids,adj,indeg,valid=_graph(ws)
    # topological order
    ind=dict(indeg); q=deque(sorted([i for i,d in ind.items() if d==0],
        key=lambda i:0 if nodes[i].get("type")=="trigger" else 1)); order=[]
    while q:
        cur=q.popleft(); order.append(cur)
        for nxt in adj[cur]:
            ind[nxt]-=1
            if ind[nxt]==0: q.append(nxt)
    logs=[]; items=1
    samples={"trigger":"Received 1 item: {name:'Priya', course:'Digital Marketing', city:'Coimbatore'}",
     "agent":"AI agent processed item · intent score 82 · summary generated (simulated)",
     "tool":"Tool call simulated · record created id SIM-1001",
     "condition":"Condition evaluated · score 82 ≥ 70 → TRUE branch",
     "output":"Output sent (simulated) · delivery status: accepted"}
    for i,nid in enumerate(order):
        n=nodes[nid]
        logs.append({"step":i+1,"node_id":nid,"node":n.get("label",""),"type":n.get("type"),
                     "status":"success","items_in":items,"items_out":items,
                     "duration_ms":120+((hash(nid)%7)*90),"message":samples.get(n.get("type"),"Node executed (simulated)")})
    disconnected=[nodes[i].get("label") for i in ids if i not in order]
    success=bool(order) and not sc["critical_failures"]
    return {"success":success,"execution_id":"exec-sim-"+hashlib.sha256(json.dumps(ws,sort_keys=True,default=str).encode()).hexdigest()[:8],
            "logs":logs,"disconnected":disconnected,"total_duration_ms":sum(l["duration_ms"] for l in logs),
            **sc,"label":LABEL}
def grade(task_id,ws):
    task=next((t for t in TASKS if t["id"]==task_id),None)
    if not task: return None
    sc=score(ws); nodes=_nodes(ws); types=[n.get("type") for n in nodes]; text=_text(ws)
    _,adj,_,valid=_graph(ws); reach=_reachable(ws)
    cond_out=max([len(adj[n["id"]]) for n in nodes if n.get("type")=="condition"] or [0])
    def crit(label,target,achieved,ok): return {"label":label,"target":target,"achieved":achieved,"met":bool(ok)}
    if task_id==1: criteria=[crit("Trigger node","1+",types.count("trigger"),"trigger" in types),
        crit("Agent or tool","1+",types.count("agent")+types.count("tool"),"agent" in types or "tool" in types),
        crit("Output node","1+",types.count("output"),"output" in types),
        crit("4+ nodes","4",len(nodes),len(nodes)>=4),
        crit("All connected","100%",f"{len(reach)}/{len(nodes)}",nodes and len(reach)==len(nodes))]
    elif task_id==2: criteria=[crit("Condition node","1+",types.count("condition"),"condition" in types),
        crit("2 branches","2 outgoing",cond_out,cond_out>=2),
        crit("Trigger + output","both",f"{types.count('trigger')}/{types.count('output')}","trigger" in types and "output" in types),
        crit("5+ nodes","5",len(nodes),len(nodes)>=5),
        crit("All connected","100%",f"{len(reach)}/{len(nodes)}",nodes and len(reach)==len(nodes))]
    elif task_id==3: criteria=[crit("Trigger","schedule/webhook",types.count("trigger"),"trigger" in types),
        crit("AI agent node","1+",types.count("agent"),"agent" in types),
        crit("Tool node","1+",types.count("tool"),"tool" in types),
        crit("Content tool","email/social/image/content",text[:60],any(w in text for w in ["email","social","image","content","caption","blog"])),
        crit("Output node","1+",types.count("output"),"output" in types)]
    elif task_id==4: criteria=[crit("Retry/error config","retry/error in config",text[:60],any(w in text for w in ["retry","error","fallback","timeout"])),
        crit("Alert output","email/slack/whatsapp alert",text[:60],any(w in text for w in ["alert","slack","notify","notification"])),
        crit("Condition node","1+",types.count("condition"),"condition" in types),
        crit("6+ nodes","6",len(nodes),len(nodes)>=6),
        crit("Zero criticals","0",len(sc["critical_failures"]),not sc["critical_failures"])]
    else: criteria=[crit("8+ nodes","8",len(nodes),len(nodes)>=8),
        crit("All 5 node types","trigger/agent/tool/condition/output",", ".join(sorted(set(types))),set(NODE_TYPES)<=set(types)),
        crit("Score 85+","85",sc["score"],sc["score"]>=85),
        crit("All connected","100%",f"{len(reach)}/{len(nodes)}",nodes and len(reach)==len(nodes)),
        crit("Active + zero criticals","active, 0 criticals",f"active={bool(ws.get('active'))}, {len(sc['critical_failures'])} criticals",bool(ws.get("active")) and not sc["critical_failures"])]
    met=sum(1 for c in criteria if c["met"])
    passed=met==len(criteria) and sc["score"]>=task["pass_score"] and not sc["critical_failures"]
    return {"task":task,"criteria":criteria,"met":met,"total_criteria":len(criteria),"passed":passed,
            "xp_awarded":task["xp"] if passed else 0,**sc,"execution":execute(ws),"label":LABEL}
def _progress(user):
    runs=SimulationRun.objects.filter(user=user,scenario__startswith="workflowbuilder-task-")
    return {int(r.scenario.rsplit("-",1)[1]) for r in runs if r.result.get("passed")}
class ScenarioView(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request): return Response({"label":LABEL,"starter":STARTER,"node_types":NODE_TYPES,"tasks":TASKS})
class ExecuteView(APIView):
    permission_classes=[IsAuthenticated]
    def post(self,request): return Response(execute(request.data.get("workspace") or request.data or {}))
class TasksView(APIView):
    permission_classes=[IsAuthenticated]
    def get(self,request):
        passed=_progress(request.user)
        out=[{**t,"status":"passed" if t["id"] in passed else "available" if t["id"]==1 or t["id"]-1 in passed else "locked"} for t in TASKS]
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
        key="workflowbuilder-"+hashlib.sha256(f"{request.user.id}-{tid}-{json.dumps(ws,sort_keys=True,default=str)}".encode()).hexdigest()[:40]
        SimulationRun.objects.get_or_create(idempotency_key=key,defaults={
            "user":request.user,"scenario":f"workflowbuilder-task-{tid}","inputs":ws,
            "result":{"passed":result["passed"],"score":result["score"],"xp":result["xp_awarded"]}})
        return Response(result)
WORKFLOWBUILDER_URLPATTERNS=[path("workflowbuilder/scenario/",ScenarioView.as_view()),
 path("workflowbuilder/execute/",ExecuteView.as_view()),path("workflowbuilder/tasks/",TasksView.as_view()),
 path("workflowbuilder/tasks/grade/",GradeView.as_view())]
