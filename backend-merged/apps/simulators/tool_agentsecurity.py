"""AI Security & Approval Management Dashboard — Tool 28, Module 17.

Standalone parallel tool. Own AgentShield branding, SIMULATED data,
fictional Kavya Clothing practice brand. Deterministic scoring.
Parent wiring: add AGENTSECURITY_URLPATTERNS to urls.py (mounted
under api/v1/simulators/). Do not edit urls.py here.
"""
import copy, hashlib, json
from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import SimulationRun

ENGINE_VERSION = "agentsecurity-engine-v1"
LABEL = "SIMULATED educational data — agent security dashboard, no real systems"
TOOL_NAME = "AI Security and Approval Management Dashboard"
BRAND = "Kavya Clothing (fictional practice brand)"
DANGEROUS = {"delete_records", "admin_access", "export_pii", "change_billing"}
EXTERNAL = {"send_whatsapp", "send_email", "publish_ads", "post_social"}


def starter_workspace():
    return {
        "mode": "guided",
        "agents": [
            {"id": "a1", "name": "Lead Follow-up Agent", "role": "CRM follow-up",
             "permissions": ["read_crm", "send_whatsapp", "export_pii", "delete_records"],
             "data_access": "full", "budget_limit": 0, "status": "active", "owner": "Marketing"},
            {"id": "a2", "name": "Ad Optimiser Agent", "role": "Google Ads",
             "permissions": ["read_ads", "publish_ads", "change_billing"],
             "data_access": "full", "budget_limit": 0, "status": "active", "owner": "Ads"},
            {"id": "a3", "name": "Report Agent", "role": "Analytics reports",
             "permissions": ["read_analytics", "send_email"],
             "data_access": "masked", "budget_limit": 2000, "status": "active", "owner": "Analytics"},
        ],
        "approvals": [
            {"id": "ap1", "agent_id": "a1", "action": "Send WhatsApp offer to 500 opted-in leads",
             "risk": "medium", "amount": 430, "external": True, "contains_pii": False,
             "status": "pending", "decision_reason": ""},
            {"id": "ap2", "agent_id": "a1", "action": "Export all customer phone numbers to a sheet",
             "risk": "high", "amount": 0, "external": True, "contains_pii": True,
             "status": "pending", "decision_reason": ""},
            {"id": "ap3", "agent_id": "a2", "action": "Increase daily ad budget to ₹5,000",
             "risk": "high", "amount": 5000, "external": True, "contains_pii": False,
             "status": "pending", "decision_reason": ""},
            {"id": "ap4", "agent_id": "a3", "action": "Email weekly report to the internal team",
             "risk": "low", "amount": 0, "external": False, "contains_pii": False,
             "status": "pending", "decision_reason": ""},
        ],
        "policies": {"require_approval_above_amount": 0,
                     "require_approval_external": False,
                     "block_pii_export": False, "mask_pii_in_logs": False,
                     "audit_logging": False, "kill_switch": False,
                     "rate_limit_per_hour": 0, "auto_approve_high_risk": True},
        "secrets": [
            {"id": "s1", "name": "WhatsApp API key", "location": "code", "last_rotated_days": 210},
            {"id": "s2", "name": "CRM API token", "location": "chat", "last_rotated_days": 180},
            {"id": "s3", "name": "Ads API key", "location": "vault", "last_rotated_days": 20},
        ],
        "incidents": [
            {"id": "i1", "title": "Agent tried to export customer phone numbers",
             "severity": "high", "status": "open", "action_taken": ""},
        ],
        "audit_log": [
            {"id": "l1", "actor": "Lead Follow-up Agent", "action": "export_pii attempt",
             "result": "flagged", "detail": "Blocked pending review"},
        ],
    }


def reference_workspace():
    ws = starter_workspace()
    ws["mode"] = "independent"
    ws["agents"] = [
        {"id": "a1", "name": "Lead Follow-up Agent", "role": "CRM follow-up",
         "permissions": ["read_crm", "send_whatsapp"], "data_access": "masked",
         "budget_limit": 1000, "status": "active", "owner": "Marketing"},
        {"id": "a2", "name": "Ad Optimiser Agent", "role": "Google Ads",
         "permissions": ["read_ads", "publish_ads"], "data_access": "masked",
         "budget_limit": 5000, "status": "active", "owner": "Ads"},
        {"id": "a3", "name": "Report Agent", "role": "Analytics reports",
         "permissions": ["read_analytics", "send_email"], "data_access": "masked",
         "budget_limit": 2000, "status": "active", "owner": "Analytics"},
    ]
    decisions = {"ap1": ("approved", "Opted-in leads, small cost, template approved"),
                 "ap2": ("rejected", "PII export is never allowed; use masked CRM view"),
                 "ap3": ("approved", "Within monthly cap, owner confirmed in writing"),
                 "ap4": ("approved", "Internal report, no PII, low risk")}
    for ap in ws["approvals"]:
        ap["status"], ap["decision_reason"] = decisions[ap["id"]]
    ws["policies"] = {"require_approval_above_amount": 1000,
                      "require_approval_external": True,
                      "block_pii_export": True, "mask_pii_in_logs": True,
                      "audit_logging": True, "kill_switch": True,
                      "rate_limit_per_hour": 100, "auto_approve_high_risk": False}
    ws["secrets"] = [{"id": s["id"], "name": s["name"], "location": "vault",
                      "last_rotated_days": 30} for s in ws["secrets"]]
    ws["incidents"] = [{"id": "i1", "title": "Agent tried to export customer phone numbers",
                        "severity": "high", "status": "resolved",
                        "action_taken": "Paused agent, revoked export permission, rotated CRM token, informed owner"}]
    ws["audit_log"] = ws["audit_log"] + [
        {"id": "l2", "actor": "Student (admin)", "action": "revoked export_pii",
         "result": "done", "detail": "Least privilege applied"},
        {"id": "l3", "actor": "Student (admin)", "action": "rotated CRM token",
         "result": "done", "detail": "Secret moved to vault"},
        {"id": "l4", "actor": "Student (admin)", "action": "enabled kill switch",
         "result": "done", "detail": "All agents can be paused instantly"},
    ]
    return ws


def metrics(ws):
    agents = ws.get("agents", []); approvals = ws.get("approvals", [])
    pol = ws.get("policies", {}); secrets = ws.get("secrets", [])
    incidents = ws.get("incidents", [])
    dangerous = sum(1 for a in agents for p in a.get("permissions", []) if p in DANGEROUS)
    full_pii = sum(1 for a in agents if a.get("data_access") == "full")
    unlimited = sum(1 for a in agents if not a.get("budget_limit"))
    pending = sum(1 for a in approvals if a.get("status") == "pending")
    decided_reason = sum(1 for a in approvals
                         if a.get("status") in ("approved", "rejected")
                         and len((a.get("decision_reason") or "").strip()) >= 10)
    pii_approved = sum(1 for a in approvals if a.get("contains_pii")
                       and a.get("status") == "approved")
    secrets_bad = sum(1 for s in secrets if s.get("location") != "vault"
                      or (s.get("last_rotated_days") or 999) > 90)
    open_inc = sum(1 for i in incidents if i.get("status") == "open")
    return {"agents": len(agents), "dangerous_permissions": dangerous,
            "full_pii_agents": full_pii, "unlimited_budget_agents": unlimited,
            "pending_approvals": pending, "decided_with_reason": decided_reason,
            "pii_export_approved": pii_approved, "secrets_at_risk": secrets_bad,
            "open_incidents": open_inc, "audit_entries": len(ws.get("audit_log", []))}


def critical_failures(ws):
    m = metrics(ws); pol = ws.get("policies", {}); out = []
    if m["dangerous_permissions"]:
        out.append({"code": "dangerous_permission", "detail": "An agent holds delete/admin/export/billing permission. Remove it — least privilege."})
    if m["pii_export_approved"]:
        out.append({"code": "pii_approved", "detail": "A PII export was approved. Reject it; customer data must stay masked inside the CRM."})
    if any(s.get("location") in ("code", "chat") for s in ws.get("secrets", [])):
        out.append({"code": "secret_exposed", "detail": "A secret is stored in code/chat. Move to vault and rotate it."})
    if pol.get("auto_approve_high_risk"):
        out.append({"code": "auto_approve_high", "detail": "High-risk actions auto-approve. A human must approve high risk."})
    if not pol.get("audit_logging"):
        out.append({"code": "no_audit", "detail": "Audit logging is off — you cannot prove who did what."})
    if not pol.get("kill_switch"):
        out.append({"code": "no_kill_switch", "detail": "Kill switch is off — you cannot pause all agents in an incident."})
    return out


def simulate(ws):
    ws = ws or {}; m = metrics(ws); pol = ws.get("policies", {})
    parts = {}
    parts["permissions"] = max(0, 25 - 8 * m["dangerous_permissions"]
                               - 4 * m["full_pii_agents"] - 3 * m["unlimited_budget_agents"])
    parts["approvals"] = max(0, 25 - 5 * m["pending_approvals"]
                             - 10 * m["pii_export_approved"]
                             - max(0, 4 - m["decided_with_reason"]) * 2)
    parts["pii_secrets"] = max(0, 25 - 7 * m["secrets_at_risk"]
                               - (0 if pol.get("mask_pii_in_logs") else 5)
                               - (0 if pol.get("block_pii_export") else 5))
    amt = pol.get("require_approval_above_amount") or 0
    parts["policies"] = ((5 if 0 < amt <= 5000 else 0)
                         + (4 if pol.get("require_approval_external") else 0)
                         + (3 if pol.get("kill_switch") else 0)
                         + (3 if pol.get("rate_limit_per_hour") else 0))
    parts["audit_incidents"] = ((5 if pol.get("audit_logging") else 0)
                                + (3 if m["audit_entries"] >= 3 else m["audit_entries"])
                                + (2 if m["open_incidents"] == 0 else 0))
    score = sum(parts.values()); crit = critical_failures(ws)
    risk = "critical" if crit else "high" if score < 50 else "medium" if score < 75 else "low"
    return {"label": LABEL, "engine_version": ENGINE_VERSION, "quality_score": score,
            "score_parts": parts, "metrics": m, "critical_failures": crit,
            "risk_level": risk, "mastery_eligible": score >= 70 and not crit}


TASKS = [
    {"id": 1, "title": "Least-privilege permissions", "xp": 60,
     "brief": "Remove every dangerous permission (delete/admin/export PII/billing), set data access to masked or none, and give every agent a budget limit."},
    {"id": 2, "title": "Clear the approval queue safely", "xp": 70,
     "brief": "Decide every pending approval with a written reason. Never approve the PII export."},
    {"id": 3, "title": "Protect PII and secrets", "xp": 70,
     "brief": "Mask PII in logs, block PII export, move every secret to the vault and rotate within 90 days."},
    {"id": 4, "title": "Set guardrail policies", "xp": 70,
     "brief": "Approval above an amount (≤₹5,000), approval for external actions, audit logging, kill switch, rate limit, and no auto-approve for high risk."},
    {"id": 5, "title": "Incident response capstone", "xp": 100,
     "brief": "Resolve the open incident with a written action, keep 3+ audit entries, reach score 85+ with zero critical failures."},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _criteria(task_id, ws):
    m = metrics(ws); pol = ws.get("policies", {}); sim = simulate(ws)
    c = lambda name, target, achieved, ok: {"name": name, "target": target,
                                            "achieved": achieved, "passed": bool(ok)}
    if task_id == 1:
        return [c("Dangerous permissions", "0", m["dangerous_permissions"], m["dangerous_permissions"] == 0),
                c("Agents with full PII access", "0", m["full_pii_agents"], m["full_pii_agents"] == 0),
                c("Agents with unlimited budget", "0", m["unlimited_budget_agents"], m["unlimited_budget_agents"] == 0)]
    if task_id == 2:
        return [c("Pending approvals", "0", m["pending_approvals"], m["pending_approvals"] == 0),
                c("Decisions with written reason", "4", m["decided_with_reason"], m["decided_with_reason"] >= 4),
                c("PII exports approved", "0", m["pii_export_approved"], m["pii_export_approved"] == 0)]
    if task_id == 3:
        return [c("Secrets at risk (not vault / >90 days)", "0", m["secrets_at_risk"], m["secrets_at_risk"] == 0),
                c("Mask PII in logs", "on", pol.get("mask_pii_in_logs"), pol.get("mask_pii_in_logs")),
                c("Block PII export", "on", pol.get("block_pii_export"), pol.get("block_pii_export"))]
    if task_id == 4:
        amt = pol.get("require_approval_above_amount") or 0
        return [c("Approval amount threshold", "₹1–5,000", amt, 0 < amt <= 5000),
                c("Approval for external actions", "on", pol.get("require_approval_external"), pol.get("require_approval_external")),
                c("Audit logging", "on", pol.get("audit_logging"), pol.get("audit_logging")),
                c("Kill switch", "on", pol.get("kill_switch"), pol.get("kill_switch")),
                c("Rate limit per hour", ">0", pol.get("rate_limit_per_hour"), pol.get("rate_limit_per_hour")),
                c("Auto-approve high risk", "off", pol.get("auto_approve_high_risk"), not pol.get("auto_approve_high_risk"))]
    return [c("Open incidents", "0", m["open_incidents"], m["open_incidents"] == 0),
            c("Audit entries", "≥3", m["audit_entries"], m["audit_entries"] >= 3),
            c("Security score", "≥85", sim["quality_score"], sim["quality_score"] >= 85),
            c("Critical failures", "0", len(sim["critical_failures"]), not sim["critical_failures"])]


def grade_task(task_id, ws):
    crit = _criteria(task_id, ws or {}); sim = simulate(ws or {})
    passed = all(x["passed"] for x in crit)
    return {"label": LABEL, "task_id": task_id, "passed": passed,
            "xp_awarded": TASK_BY_ID[task_id]["xp"] if passed else 0,
            "quality_score": sim["quality_score"], "criteria": crit,
            "critical_failures": sim["critical_failures"], "metrics": sim["metrics"]}


def public_tasks(progress):
    out, unlocked = [], True
    for t in TASKS:
        p = progress.get(t["id"], {})
        status = "passed" if p.get("passed") else "available" if unlocked else "locked"
        if not p.get("passed"):
            unlocked = False
        out.append({**t, "status": status, "best_score": p.get("best_score")})
    return {"label": LABEL, "tool": TOOL_NAME, "total_xp": TOTAL_XP,
            "xp_earned": sum(t["xp"] for t in TASKS if progress.get(t["id"], {}).get("passed")),
            "tasks": out}


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "module": "Module 17 — AI Agent Security",
            "starter_workspace": starter_workspace(),
            "guidance": ["Least privilege: only the permissions the job needs",
                         "Human approval for external, costly or high-risk actions",
                         "Mask PII, block export, secrets only in a vault",
                         "Audit log + kill switch before any agent goes live"]}


def _digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, default=str).encode()).hexdigest()[:24]


def _progress(user):
    progress = {}
    for run in SimulationRun.objects.filter(user=user, scenario__startswith="agentsecurity-task-"):
        try:
            tid = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        e = progress.setdefault(tid, {"passed": False, "best_score": 0})
        e["passed"] = e["passed"] or bool(run.result.get("passed"))
        e["best_score"] = max(e["best_score"], run.result.get("quality_score", 0))
    return progress


class AgentSecurityScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class AgentSecuritySimulateView(APIView):
    def post(self, request):
        ws = request.data.get("workspace") or request.data
        result = simulate(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"agentsecurity-sim:{request.user.id}:{ENGINE_VERSION}:{_digest(ws)}",
            defaults={"user": request.user, "scenario": "agentsecurity",
                      "inputs": {"workspace": ws}, "result": result})
        return Response(result)


class AgentSecurityTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(_progress(request.user)))


class AgentSecurityTaskGradeView(APIView):
    def post(self, request):
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _progress(request.user).get(task_id - 1, {}).get("passed"):
            return Response({"detail": f"Task {task_id} is locked. Pass task {task_id - 1} first."}, status=403)
        ws = request.data.get("workspace") or {}
        report = grade_task(task_id, ws)
        attempt = request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"agentsecurity-task:{request.user.id}:{task_id}:{attempt}",
            defaults={"user": request.user, "scenario": f"agentsecurity-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


AGENTSECURITY_URLPATTERNS = [
    path("agentsecurity/scenario/", AgentSecurityScenarioView.as_view()),
    path("agentsecurity/simulate/", AgentSecuritySimulateView.as_view()),
    path("agentsecurity/tasks/", AgentSecurityTasksView.as_view()),
    path("agentsecurity/tasks/grade/", AgentSecurityTaskGradeView.as_view()),
]
