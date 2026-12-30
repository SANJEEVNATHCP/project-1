"""AgentMonitor — AI Agent Monitoring & Execution Logs (Module 17, tool 27).

LangSmith-style observability workflow, own branding, SIMULATED data.
Deterministic seeded runs for Kavya Clothing marketing agents: traces,
latency, token cost, errors, retries, alerts. No real agent is called.
Parent wiring: add AGENTMONITOR_URLPATTERNS to urls.py (api/v1/simulators/).
"""
import hashlib, json
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

ENGINE_VERSION = "agentmonitor-engine-v1"
LABEL = "SIMULATED educational data — no real agent runs"
AGENTS = [
    {"id": "lead-qualifier", "name": "Lead Qualifier Agent", "model": "balanced-1"},
    {"id": "cart-recovery", "name": "Cart Recovery Agent", "model": "balanced-1"},
    {"id": "seo-writer", "name": "SEO Writer Agent", "model": "creative-xl"},
    {"id": "support-reply", "name": "Support Reply Agent", "model": "swift-1"},
    {"id": "analytics-reporter", "name": "Analytics Reporter Agent", "model": "balanced-1"},
]

def _runs():
    runs = []
    # deterministic pattern: cart-recovery error spike (webhook timeout),
    # analytics-reporter slow, seo-writer expensive.
    for i in range(60):
        agent = AGENTS[i % 5]
        n = i // 5
        status, error, retries = "success", "", 0
        latency = 900 + (i * 137) % 1800
        tokens = 600 + (i * 211) % 1400
        if agent["id"] == "cart-recovery" and n % 2 == 0:
            status, error, retries, latency = "error", "webhook_timeout", 3, 30000
        elif agent["id"] == "cart-recovery" and n % 3 == 0:
            status, retries, latency = "retried_success", 2, 8400
        if agent["id"] == "analytics-reporter":
            latency = 6500 + (i * 311) % 5200
            if n == 4: status, error = "timeout", "context_too_large"
        if agent["id"] == "seo-writer":
            tokens = 4200 + (i * 733) % 3800
        if agent["id"] == "support-reply" and n == 7:
            status, error, retries = "error", "rate_limit_429", 1
        rate = 0.00045 if agent["model"] == "creative-xl" else 0.00012
        cost = round(tokens * rate * 83, 2)  # INR approx
        spans = [
            {"name": "receive_trigger", "ms": 120, "status": "ok"},
            {"name": "fetch_context", "ms": int(latency * 0.25), "status": "ok"},
            {"name": "llm_call", "ms": int(latency * 0.55), "status": "error" if error == "rate_limit_429" else "ok"},
            {"name": "tool_call:send_whatsapp" if agent["id"] == "cart-recovery" else "tool_call:save_output",
             "ms": int(latency * 0.2), "status": "error" if error == "webhook_timeout" else "ok"},
        ]
        runs.append({
            "id": f"run_{1000+i}", "agent_id": agent["id"], "agent": agent["name"],
            "model": agent["model"], "status": status, "error_type": error,
            "latency_ms": latency, "tokens": tokens, "cost_inr": cost,
            "retries": retries, "hour": f"{9 + (i % 10):02d}:{(i*7)%60:02d}",
            "input": f"{agent['name']} task #{n+1} for Kavya Clothing",
            "output": "FAILED — see trace" if status in ("error", "timeout") else "Completed marketing task output",
            "spans": spans,
        })
    return runs

RUNS = _runs()

def _pct(vals, p):
    if not vals: return 0
    s = sorted(vals); return s[min(len(s)-1, int(len(s) * p))]

def aggregates(runs=RUNS):
    out = []
    for a in AGENTS:
        rs = [r for r in runs if r["agent_id"] == a["id"]]
        errs = [r for r in rs if r["status"] in ("error", "timeout")]
        out.append({**a, "runs": len(rs), "errors": len(errs),
            "error_rate": round(100*len(errs)/len(rs), 1) if rs else 0,
            "p50_ms": _pct([r["latency_ms"] for r in rs], .5),
            "p95_ms": _pct([r["latency_ms"] for r in rs], .95),
            "avg_ms": int(sum(r["latency_ms"] for r in rs)/len(rs)),
            "tokens": sum(r["tokens"] for r in rs),
            "cost_inr": round(sum(r["cost_inr"] for r in rs), 2),
            "retries": sum(r["retries"] for r in rs)})
    return out

AGG = aggregates()
TOTAL_COST = round(sum(r["cost_inr"] for r in RUNS), 2)

SCENARIO = {"tool": "AgentMonitor — Monitoring & Execution Logs", "module": "Module 17: AI Security, Monitoring & Governance",
    "label": LABEL, "agents": AGENTS, "runs": RUNS, "aggregates": AGG,
    "summary": {"total_runs": len(RUNS), "errors": sum(1 for r in RUNS if r["status"] in ("error","timeout")),
                "error_rate": round(100*sum(1 for r in RUNS if r["status"] in ("error","timeout"))/len(RUNS),1),
                "total_cost_inr": TOTAL_COST, "total_tokens": sum(r["tokens"] for r in RUNS),
                "p95_ms": _pct([r["latency_ms"] for r in RUNS], .95)}}

TASKS = [
    {"id": 1, "title": "Find the failing agent", "xp": 60, "brief": "From Overview, identify the agent with the highest error rate and its main error type.",
     "criteria": ["Failing agent correct", "Error type correct"]},
    {"id": 2, "title": "Trace the root cause", "xp": 80, "brief": "Open a failed trace. Which span fails, and what is the root cause action?",
     "criteria": ["Failing span correct", "Fix action correct"]},
    {"id": 3, "title": "Fix the latency breach", "xp": 80, "brief": "Identify the slowest agent by p95 latency (excluding errors) and choose the best fix.",
     "criteria": ["Slow agent correct", "Latency fix correct"]},
    {"id": 4, "title": "Control the cost", "xp": 90, "brief": "Identify the most expensive agent and the best cost action without killing quality.",
     "criteria": ["Expensive agent correct", "Cost action correct"]},
    {"id": 5, "title": "Incident response capstone", "xp": 140, "brief": "Set alert thresholds, retry policy with backoff, escalation channel and an incident note. Score 85+.",
     "criteria": ["Error alert ≤10%", "Latency alert set", "Daily cost alert set", "Retries 2–3 with backoff", "Escalation channel", "Incident note"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}

def simulate(ws):
    alerts = ws.get("alerts") or {}
    triggered = []
    for a in AGG:
        if alerts.get("error_rate_pct") and a["error_rate"] > float(alerts["error_rate_pct"]):
            triggered.append(f"{a['name']} error rate {a['error_rate']}% > {alerts['error_rate_pct']}%")
        if alerts.get("latency_p95_ms") and a["p95_ms"] > float(alerts["latency_p95_ms"]):
            triggered.append(f"{a['name']} p95 {a['p95_ms']}ms > {alerts['latency_p95_ms']}ms")
    if alerts.get("daily_cost_inr") and TOTAL_COST > float(alerts["daily_cost_inr"]):
        triggered.append(f"Daily cost ₹{TOTAL_COST} > ₹{alerts['daily_cost_inr']}")
    return {"label": LABEL, "summary": SCENARIO["summary"], "aggregates": AGG,
            "triggered_alerts": triggered, "engine_version": ENGINE_VERSION}

def _check(label, target, achieved, ok):
    return {"label": label, "target": target, "achieved": achieved, "passed": bool(ok)}

def grade_task(task_id, ws):
    ans = ws.get("answers") or {}; alerts = ws.get("alerts") or {}
    retry = ws.get("retry") or {}; checks = []
    if task_id == 1:
        checks = [_check("Failing agent", "cart-recovery", ans.get("failing_agent",""), ans.get("failing_agent")=="cart-recovery"),
                  _check("Error type", "webhook_timeout", ans.get("error_type",""), ans.get("error_type")=="webhook_timeout")]
    elif task_id == 2:
        checks = [_check("Failing span", "tool_call:send_whatsapp", ans.get("failing_span",""), "whatsapp" in str(ans.get("failing_span",""))),
                  _check("Fix action", "fix_webhook_endpoint", ans.get("root_cause_action",""), ans.get("root_cause_action")=="fix_webhook_endpoint")]
    elif task_id == 3:
        checks = [_check("Slow agent", "analytics-reporter", ans.get("latency_agent",""), ans.get("latency_agent")=="analytics-reporter"),
                  _check("Latency fix", "reduce_context_cache", ans.get("latency_action",""), ans.get("latency_action")=="reduce_context_cache")]
    elif task_id == 4:
        checks = [_check("Expensive agent", "seo-writer", ans.get("cost_agent",""), ans.get("cost_agent")=="seo-writer"),
                  _check("Cost action", "smaller_model_draft", ans.get("cost_action",""), ans.get("cost_action")=="smaller_model_draft")]
    elif task_id == 5:
        def num(v):
            try: return float(v)
            except Exception: return 0
        checks = [
            _check("Error alert", "≤10%", alerts.get("error_rate_pct",""), 0 < num(alerts.get("error_rate_pct")) <= 10),
            _check("Latency alert", "3000–15000ms", alerts.get("latency_p95_ms",""), 3000 <= num(alerts.get("latency_p95_ms")) <= 15000),
            _check("Cost alert", "₹100–5000/day", alerts.get("daily_cost_inr",""), 100 <= num(alerts.get("daily_cost_inr")) <= 5000),
            _check("Retry policy", "2–3 retries, exponential backoff", f"{retry.get('max_retries','')}/{retry.get('backoff','')}",
                   num(retry.get("max_retries")) in (2,3) and retry.get("backoff")=="exponential"),
            _check("Escalation", "whatsapp/email/slack", alerts.get("channel",""), alerts.get("channel") in ("whatsapp","email","slack")),
            _check("Incident note", "≥40 chars, mentions cause+action", f"{len(str(ws.get('incident_note','')))} chars",
                   len(str(ws.get("incident_note",""))) >= 40),
        ]
    score = round(100 * sum(c["passed"] for c in checks) / len(checks)) if checks else 0
    passed = score >= 85 if task_id == 5 else score == 100
    return {"task_id": task_id, "score": score, "passed": passed,
            "xp": TASK_BY_ID[task_id]["xp"] if passed else 0, "checks": checks, "label": LABEL}

def public_tasks(progress):
    out = []
    for t in TASKS:
        p = progress.get(t["id"], {})
        out.append({**t, "passed": bool(p.get("passed")), "best_score": p.get("best_score",0),
                    "attempts": p.get("attempts",0),
                    "locked": t["id"] > 1 and not progress.get(t["id"]-1, {}).get("passed")})
    return {"label": LABEL, "tasks": out, "total_xp": sum(t["xp"] for t in TASKS)}

def _payload(request):
    ws = request.data.get("workspace")
    return ws if isinstance(ws, dict) else {}

def _digest(p): return hashlib.sha256(json.dumps(p, sort_keys=True, default=str).encode()).hexdigest()

def _progress(user):
    progress = {}
    for run in SimulationRun.objects.filter(user=user, scenario__startswith="agentmonitor-task-"):
        try: tid = int(run.scenario.rsplit("-",1)[1])
        except Exception: continue
        e = progress.setdefault(tid, {"attempts":0,"best_score":0,"passed":False})
        e["attempts"] += 1; e["best_score"] = max(e["best_score"], (run.result or {}).get("score") or 0)
        e["passed"] = e["passed"] or bool((run.result or {}).get("passed"))
    return progress

class AgentMonitorScenarioView(APIView):
    def get(self, request): return Response(SCENARIO)
class AgentMonitorSimulateView(APIView):
    def post(self, request):
        ws = _payload(request); attempt = request.data.get("attempt_id") or _digest(ws)
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=f"{ENGINE_VERSION}:{request.user.id}:{attempt}",
            defaults={"user": request.user, "scenario": "agentmonitor-simulate",
                      "inputs": {"workspace": ws}, "result": simulate(ws)})
        return Response({**run.result, "duplicate": not created})
class AgentMonitorTasksView(APIView):
    def get(self, request): return Response(public_tasks(_progress(request.user)))
class AgentMonitorTaskGradeView(APIView):
    def post(self, request):
        if str(request.data.get("task_id")) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        tid = int(request.data["task_id"])
        if tid > 1 and not _progress(request.user).get(tid-1, {}).get("passed"):
            return Response({"detail": f"Task {tid} is locked. Pass task {tid-1} first."}, status=403)
        ws = _payload(request); report = grade_task(tid, ws)
        attempt = request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"agentmonitor-task:{request.user.id}:{tid}:{attempt}",
            defaults={"user": request.user, "scenario": f"agentmonitor-task-{tid}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)

AGENTMONITOR_URLPATTERNS = [
    path("agentmonitor/scenario/", AgentMonitorScenarioView.as_view()),
    path("agentmonitor/simulate/", AgentMonitorSimulateView.as_view()),
    path("agentmonitor/tasks/", AgentMonitorTasksView.as_view()),
    path("agentmonitor/tasks/grade/", AgentMonitorTaskGradeView.as_view()),
]
