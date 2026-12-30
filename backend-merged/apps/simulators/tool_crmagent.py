"""AI CRM Agent Workspace — Tool 26, Module 16 CRM & Lead Agent.

Standalone tool (Phase 3 parallel 6/8). Own CrmAgent branding, SIMULATED
educational data, fictional clothing practice brand Kavya Clothing.
No real AI API / messaging is called: lead qualification, draft replies
and next-action suggestions are deterministic. Human approval is
mandatory before any (simulated) send.

Workspace shape (frontend mirrors this exactly)::

    {
      "mode": "guided" | "independent",
      "agent": {"name": str, "tone": str, "auto_qualify": bool,
                "require_approval": bool, "sla_hours": int,
                "signature": str},
      "leads": [{
        "id": str, "name": str, "source": str, "city": str,
        "interest": str, "budget": int, "message": str,
        "hours_since": int, "consent": bool,
        "stage": "new|contacted|qualified|negotiation|won|lost",
        "qualified": bool, "segment": "hot|warm|cold|",
        "draft_reply": str,
        "approval": "none|pending|approved|rejected|sent",
        "next_action": str, "follow_up_days": int, "owner": str,
        "lost_reason": str,
      }, ...],
    }

Parent wiring: add CRMAGENT_URLPATTERNS to apps/simulators/urls.py.
Mounted under api/v1/simulators/.
"""
import copy
import hashlib
import json
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "crmagent-engine-v1"
LABEL = "SIMULATED educational data — AI CRM agent, human approval required, nothing is really sent"
TOOL_NAME = "AI CRM Agent Workspace"
BRAND = "Kavya Clothing (fictional practice brand)"
STAGES = ["new", "contacted", "qualified", "negotiation", "won", "lost"]
SOURCES = ["WhatsApp", "Instagram DM", "Google Ads", "Website form",
           "Meta Ads", "Walk-in", "Referral"]
NEXT_ACTIONS = ["Send catalogue", "Call lead", "WhatsApp follow-up",
                "Book store visit", "Send offer", "Payment link",
                "Nurture sequence", "Close - not interested"]
_DECEPTIVE = ("100% guaranteed", "guaranteed result", "fake discount",
              "only today or price doubles", "you have won", "free iphone")
_URGENT = ("today", "urgent", "immediately", "this week", "tomorrow",
           "need it", "order now", "buy")
_QUESTION = ("price", "cost", "size", "delivery", "available", "stock",
             "offer", "discount", "colour", "color")


def ai_qualify(lead):
    """Deterministic AI qualification score 0-100 + segment + reasons."""
    msg = (lead.get("message") or "").lower()
    budget = int(lead.get("budget") or 0)
    score, reasons = 10, []
    if budget >= 3000:
        score += 30; reasons.append(f"Budget ₹{budget:,} is strong")
    elif budget >= 1500:
        score += 20; reasons.append(f"Budget ₹{budget:,} fits core range")
    elif budget >= 800:
        score += 10; reasons.append(f"Budget ₹{budget:,} is entry level")
    else:
        reasons.append("Budget low or unstated")
    if any(w in msg for w in _URGENT):
        score += 20; reasons.append("Buying urgency in message")
    if any(w in msg for w in _QUESTION):
        score += 15; reasons.append("Asked a buying question (price/size/delivery)")
    if lead.get("interest"):
        score += 10; reasons.append(f"Clear interest: {lead['interest']}")
    if (lead.get("city") or "").lower() in ("coimbatore", "peelamedu"):
        score += 10; reasons.append("Local to store (Coimbatore)")
    if lead.get("consent"):
        score += 5; reasons.append("Opted in for messages")
    else:
        reasons.append("No marketing consent — do not broadcast")
    if int(lead.get("hours_since") or 0) > 48:
        score -= 10; reasons.append("Waiting over 48h — cooling down")
    score = max(0, min(100, score))
    segment = "hot" if score >= 70 else "warm" if score >= 45 else "cold"
    return {"score": score, "segment": segment, "reasons": reasons,
            "suggested_next_action": suggest_next_action(lead, segment)}


def suggest_next_action(lead, segment=None):
    segment = segment or ai_qualify(lead)["segment"]
    stage = lead.get("stage", "new")
    if stage == "won":
        return "Send offer"
    if stage == "lost":
        return "Nurture sequence"
    if not lead.get("consent"):
        return "Call lead"
    if segment == "hot":
        return "Payment link" if stage == "negotiation" else "Book store visit"
    if segment == "warm":
        return "Send catalogue"
    return "Nurture sequence"


def ai_draft(lead, agent=None):
    """Deterministic personalised draft reply (never auto-sent)."""
    agent = agent or {}
    name = (lead.get("name") or "there").split()[0]
    interest = lead.get("interest") or "our latest collection"
    budget = int(lead.get("budget") or 0)
    tone = agent.get("tone", "friendly")
    opener = {"friendly": f"Hi {name}! Thanks for reaching out to Kavya Clothing.",
              "formal": f"Dear {name}, thank you for contacting Kavya Clothing.",
              "short": f"Hi {name}, Kavya Clothing here."}.get(
                  tone, f"Hi {name}! Thanks for reaching out to Kavya Clothing.")
    price = (f"Options for {interest} start within your ₹{budget:,} budget. "
             if budget else f"We have fresh options in {interest}. ")
    cta = ("Shall I share the catalogue on WhatsApp, or book a store visit "
           "in Peelamedu this week?")
    sign = agent.get("signature") or "— Team Kavya Clothing"
    return f"{opener} {price}{cta} Reply YES for the catalogue. {sign}"


def draft_quality(lead):
    draft = (lead.get("draft_reply") or "").strip()
    low = draft.lower()
    parts = {
        "personalised": 25 if (lead.get("name") or "").split()
        and lead["name"].split()[0].lower() in low else 0,
        "interest": 25 if (lead.get("interest") or "").lower() in low
        and lead.get("interest") else 0,
        "cta": 25 if any(w in low for w in
                         ("reply", "book", "visit", "share", "call", "?")) else 0,
        "brand_signoff": 25 if "kavya" in low else 0,
    }
    if len(draft) < 40:
        parts = {k: min(v, 5) for k, v in parts.items()}
    return {"score": sum(parts.values()), "parts": parts}


def critical_failures(ws):
    out = []
    agent = ws.get("agent", {})
    for lead in ws.get("leads", []):
        name = lead.get("name") or lead.get("id")
        draft = (lead.get("draft_reply") or "").lower()
        if lead.get("approval") == "sent" and not lead.get("_was_approved", True):
            out.append({"code": "sent_without_approval",
                        "detail": f"{name}: message sent without human approval."})
        if lead.get("approval") == "sent" and not agent.get("require_approval", True):
            out.append({"code": "approval_gate_off",
                        "detail": "Approval gate is OFF while messages are being sent. Turn require_approval on."})
        if lead.get("approval") == "sent" and not lead.get("consent"):
            out.append({"code": "no_consent_contact",
                        "detail": f"{name}: contacted without opt-in consent."})
        if any(x in draft for x in _DECEPTIVE):
            out.append({"code": "deceptive_draft",
                        "detail": f"{name}: draft contains a deceptive claim — rewrite honestly."})
        ai = ai_qualify(lead)
        if ai["segment"] == "hot" and lead.get("stage") not in ("won", "lost") \
                and not lead.get("next_action"):
            out.append({"code": "hot_no_next_action",
                        "detail": f"{name} is HOT ({ai['score']}) with no next action."})
        if lead.get("stage") == "lost" and not lead.get("lost_reason"):
            out.append({"code": "lost_no_reason",
                        "detail": f"{name}: lost with no reason recorded."})
    return out


def stats(ws):
    leads = ws.get("leads", [])
    ais = {l.get("id"): ai_qualify(l) for l in leads}
    drafts = [draft_quality(l)["score"] for l in leads if l.get("draft_reply")]
    return {
        "lead_count": len(leads),
        "qualified": sum(1 for l in leads if l.get("qualified")),
        "segmented_correct": sum(
            1 for l in leads if l.get("segment") == ais[l.get("id")]["segment"]),
        "hot": sum(1 for a in ais.values() if a["segment"] == "hot"),
        "warm": sum(1 for a in ais.values() if a["segment"] == "warm"),
        "cold": sum(1 for a in ais.values() if a["segment"] == "cold"),
        "drafts": len(drafts),
        "good_drafts": sum(1 for d in drafts if d >= 75),
        "avg_draft_quality": round(sum(drafts) / len(drafts), 1) if drafts else 0,
        "pending_approval": sum(1 for l in leads if l.get("approval") == "pending"),
        "approved": sum(1 for l in leads if l.get("approval") in ("approved", "sent")),
        "rejected": sum(1 for l in leads if l.get("approval") == "rejected"),
        "sent": sum(1 for l in leads if l.get("approval") == "sent"),
        "with_next_action": sum(1 for l in leads if l.get("next_action")),
        "with_follow_up": sum(1 for l in leads
                               if int(l.get("follow_up_days") or 0) > 0),
        "owned": sum(1 for l in leads if l.get("owner")),
        "stale": sum(1 for l in leads
                     if int(l.get("hours_since") or 0) > 48
                     and l.get("stage") in ("new", "contacted")),
        "stages_used": sorted({l.get("stage") for l in leads if l.get("stage")}),
        "won": sum(1 for l in leads if l.get("stage") == "won"),
        "pipeline_value": sum(int(l.get("budget") or 0) for l in leads
                              if l.get("stage") in ("qualified", "negotiation")),
        "won_value": sum(int(l.get("budget") or 0) for l in leads
                         if l.get("stage") == "won"),
        "sources": sorted({l.get("source") for l in leads if l.get("source")}),
    }


def rubric(ws):
    s = stats(ws)
    n = max(1, s["lead_count"])
    parts = {
        "qualification": round(25 * min(1, s["qualified"] / n)
                               * (0.5 + 0.5 * s["segmented_correct"] / max(1, s["qualified"]))),
        "drafts": round(20 * min(1, s["good_drafts"] / max(1, min(6, n)))),
        "approval": round(20 * min(1, s["approved"] / max(1, min(6, n)))),
        "pipeline": min(20, 4 * len(s["stages_used"])
                        + round(8 * s["with_next_action"] / n)),
        "follow_up": round(15 * min(1, (s["with_follow_up"] + s["owned"]) / (2 * n))),
    }
    return {"parts": parts, "total": min(100, sum(parts.values())),
            "max": {"qualification": 25, "drafts": 20, "approval": 20,
                    "pipeline": 20, "follow_up": 15}}


def simulate(ws):
    ws = copy.deepcopy(ws or {})
    crit = critical_failures(ws)
    rub = rubric(ws)
    agent = ws.get("agent", {})
    return {
        "label": LABEL, "tool": TOOL_NAME, "engine_version": ENGINE_VERSION,
        "stats": stats(ws), "rubric": rub, "quality_score": rub["total"],
        "critical_failures": crit,
        "mastery": rub["total"] >= 70 and not crit,
        "ai": {l.get("id"): {**ai_qualify(l),
                             "draft_suggestion": ai_draft(l, agent),
                             "draft_quality": draft_quality(l)}
               for l in ws.get("leads", [])},
        "feedback": _feedback(ws, crit),
    }


def _feedback(ws, crit):
    s = stats(ws)
    out = []
    if s["qualified"] < s["lead_count"]:
        out.append(f"{s['lead_count'] - s['qualified']} lead(s) not qualified yet — run AI qualify, then confirm the segment yourself.")
    if s["pending_approval"]:
        out.append(f"{s['pending_approval']} draft(s) waiting in the approval queue — approve, edit or reject each one.")
    if s["stale"]:
        out.append(f"{s['stale']} stale lead(s) waiting over 48h — reply today or they go cold.")
    if s["with_next_action"] < s["lead_count"]:
        out.append("Every open lead needs a next action and a follow-up day.")
    if not ws.get("agent", {}).get("require_approval", True):
        out.append("Turn the human approval gate ON — AI drafts, humans send.")
    if crit:
        out.append("Fix critical failures before sending anything.")
    if not out:
        out.append("Inbox qualified, drafts approved, pipeline moving. Agent is safe to run.")
    return out


TASKS = [
    {"id": 1, "title": "Qualify the lead inbox", "xp": 50,
     "brief": "New WhatsApp/Instagram/Google leads landed. Run AI qualify "
              "on 6+ leads and confirm each segment (hot/warm/cold) yourself.",
     "criteria": ["6+ leads qualified", "Segments match AI on 5+"]},
    {"id": 2, "title": "Draft replies with AI", "xp": 60,
     "brief": "Generate and personalise draft replies for 4+ leads. Good "
              "draft = name, interest, clear CTA, brand sign-off.",
     "criteria": ["4+ drafts written", "4+ drafts quality 75+"]},
    {"id": 3, "title": "Human approval gate", "xp": 70,
     "brief": "AI drafts, humans send. Approve 3+ drafts, send only "
              "approved ones, keep the approval gate ON, zero criticals.",
     "criteria": ["3+ approved/sent", "Approval gate ON",
                  "Zero critical failures"]},
    {"id": 4, "title": "Pipeline + next actions", "xp": 70,
     "brief": "Move leads through the pipeline: 4+ stages used, every "
              "lead has a next action, follow-up day and owner. No stale.",
     "criteria": ["4+ pipeline stages", "Next action on all leads",
                  "Follow-up + owner set", "Zero stale leads"]},
    {"id": 5, "title": "CRM agent capstone", "xp": 100,
     "brief": "Run the full agent safely: 10 leads, 8+ qualified, 6+ good "
              "drafts, 2+ won, score 85+, zero critical failures.",
     "criteria": ["10 leads handled", "8+ qualified", "6+ good drafts",
                  "2+ won deals", "Score 85+, zero criticals"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _criterion(label, target, achieved, met, hint):
    return {"label": label, "target": target, "achieved": achieved,
            "met": bool(met), "hint": hint}


def grade_task(task_id, ws):
    ws = copy.deepcopy(ws or {})
    s, crit, sim = stats(ws), critical_failures(ws), simulate(ws)
    gate = bool(ws.get("agent", {}).get("require_approval", True))
    checks = {
        1: [_criterion("Leads qualified", "6+", s["qualified"],
                       s["qualified"] >= 6, "Select a lead → AI qualify → confirm."),
            _criterion("Segments match AI", "5+", s["segmented_correct"],
                       s["segmented_correct"] >= 5,
                       "Use the AI segment unless you have a reason.")],
        2: [_criterion("Drafts written", "4+", s["drafts"],
                       s["drafts"] >= 4, "Generate draft, then personalise it."),
            _criterion("Good drafts (75+)", "4+", s["good_drafts"],
                       s["good_drafts"] >= 4,
                       "Name + interest + CTA + Kavya sign-off.")],
        3: [_criterion("Approved / sent", "3+", s["approved"],
                       s["approved"] >= 3, "Approve drafts in the queue."),
            _criterion("Approval gate", "ON", gate, gate,
                       "Agent Settings → require approval."),
            _criterion("Critical failures", "0", len(crit), not crit,
                       "Never send unapproved or without consent.")],
        4: [_criterion("Pipeline stages used", "4+", len(s["stages_used"]),
                       len(s["stages_used"]) >= 4, "Drag leads across stages."),
            _criterion("Next action on all", "all leads",
                       s["with_next_action"],
                       s["lead_count"] > 0 and s["with_next_action"] == s["lead_count"],
                       "Set next action per lead."),
            _criterion("Follow-up + owner", "all leads",
                       f"{s['with_follow_up']}/{s['owned']}",
                       s["with_follow_up"] == s["lead_count"]
                       and s["owned"] == s["lead_count"],
                       "Follow-up day + owner per lead."),
            _criterion("Stale leads", "0", s["stale"], s["stale"] == 0,
                       "Contact or move leads waiting 48h+.")],
        5: [_criterion("Leads handled", "10", s["lead_count"],
                       s["lead_count"] >= 10, "Work the full inbox."),
            _criterion("Qualified", "8+", s["qualified"],
                       s["qualified"] >= 8, "Qualify almost everyone."),
            _criterion("Good drafts", "6+", s["good_drafts"],
                       s["good_drafts"] >= 6, "Personalise 6+ drafts."),
            _criterion("Won deals", "2+", s["won"], s["won"] >= 2,
                       "Move happy buyers to Won."),
            _criterion("Score 85+, zero criticals", "85+ / 0",
                       f"{sim['quality_score']} / {len(crit)}",
                       sim["quality_score"] >= 85 and not crit,
                       "Qualify, draft, approve, follow up — all of it.")],
    }
    rows = checks[int(task_id)]
    passed = all(r["met"] for r in rows) and not crit
    task = TASK_BY_ID[int(task_id)]
    return {"task_id": int(task_id), "title": task["title"],
            "passed": passed, "xp": task["xp"] if passed else 0,
            "xp_available": task["xp"], "criteria": rows,
            "quality_score": sim["quality_score"],
            "critical_failures": crit, "stats": s,
            "feedback": sim["feedback"]}


def public_tasks(progress=None):
    progress = progress or {}
    out, unlocked = [], True
    for t in TASKS:
        p = progress.get(t["id"], {})
        status = "passed" if p.get("passed") else \
            "available" if unlocked else "locked"
        if not p.get("passed"):
            unlocked = False
        out.append({**t, "status": status, "best_score": p.get("best_score")})
    return {"label": LABEL, "tool": TOOL_NAME, "total_xp": TOTAL_XP,
            "xp_earned": sum(t["xp"] for t in TASKS
                             if progress.get(t["id"], {}).get("passed")),
            "tasks": out}


def _lead(lid, name, source, city, interest, budget, message, hours,
          consent=True, stage="new"):
    return {"id": lid, "name": name, "source": source, "city": city,
            "interest": interest, "budget": budget, "message": message,
            "hours_since": hours, "consent": consent, "stage": stage,
            "qualified": False, "segment": "", "draft_reply": "",
            "approval": "none", "next_action": "", "follow_up_days": 0,
            "owner": "", "lost_reason": ""}


SEED_LEADS = [
    _lead("l1", "Priya Sharma", "WhatsApp", "Coimbatore", "festive kurti set",
          3500, "Hi, price of festive kurti set? Need it this week for a function", 2),
    _lead("l2", "Arun Kumar", "Google Ads", "Coimbatore", "men's formal shirts",
          2000, "Is size 42 available? Delivery time?", 5),
    _lead("l3", "Divya Nair", "Instagram DM", "Chennai", "summer dresses",
          1800, "Love this dress! Any offer running?", 9),
    _lead("l4", "Mohammed Rizwan", "Website form", "Coimbatore",
          "bulk uniform order", 25000, "We need 50 uniforms, quote please, urgent", 3),
    _lead("l5", "Sneha Reddy", "Meta Ads", "Bengaluru", "saree collection",
          5000, "Saree price and colours available?", 26),
    _lead("l6", "Karthik Raja", "Walk-in", "Peelamedu", "jeans",
          1200, "Tried jeans in store, will decide", 50),
    _lead("l7", "Anitha Devi", "WhatsApp", "Coimbatore", "kids ethnic wear",
          2500, "Kids ethnic wear for Diwali, need today itself", 1),
    _lead("l8", "Vijay Anand", "Referral", "Tiruppur", "wholesale kurtis",
          15000, "Wholesale rates for kurtis, 100 pieces", 12),
    _lead("l9", "Meera Joshi", "Instagram DM", "Pune", "handloom dupatta",
          900, "Nice page", 72, consent=False),
    _lead("l10", "Rahul Verma", "Google Ads", "Coimbatore", "wedding sherwani",
          8000, "Sherwani for wedding next month, book a trial?", 7),
]

AGENT_DEFAULT = {"name": "Kavya Lead Agent", "tone": "friendly",
                 "auto_qualify": True, "require_approval": True,
                 "sla_hours": 24, "signature": "— Team Kavya Clothing"}


def starter_workspace():
    return {"mode": "guided", "agent": copy.deepcopy(AGENT_DEFAULT),
            "leads": copy.deepcopy(SEED_LEADS)}


def reference_workspace():
    """Fully worked workspace passing all 5 tasks (tests)."""
    ws = starter_workspace()
    ws["mode"] = "independent"
    stages = ["negotiation", "qualified", "contacted", "negotiation",
              "qualified", "lost", "won", "negotiation", "contacted", "won"]
    for lead, stage in zip(ws["leads"], stages):
        ai = ai_qualify(lead)
        lead.update({"qualified": True, "segment": ai["segment"],
                     "stage": stage,
                     "draft_reply": ai_draft(lead, ws["agent"]),
                     "approval": "sent" if lead["consent"] else "approved",
                     "next_action": ai["suggested_next_action"],
                     "follow_up_days": 2, "owner": "Sanjeev",
                     "hours_since": min(lead["hours_since"], 20),
                     "lost_reason": "Price too high" if stage == "lost" else ""})
    return ws


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "module": "Module 16 — CRM & Lead Agent",
            "stages": STAGES, "sources": SOURCES,
            "next_actions": NEXT_ACTIONS,
            "starter_workspace": starter_workspace(),
            "guidance": ["AI qualifies and drafts — humans approve and send",
                         "Hot leads first: reply within the SLA",
                         "No consent = no marketing message",
                         "Every lead: next action, follow-up day, owner",
                         "Record lost reasons to fix marketing"]}


def _digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     default=str).encode()).hexdigest()[:24]


def _progress(user):
    progress = {}
    for run in SimulationRun.objects.filter(
            user=user, scenario__startswith="crmagent-task-"):
        try:
            tid = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        entry = progress.setdefault(tid, {"passed": False, "best_score": 0})
        if run.result.get("passed"):
            entry["passed"] = True
        entry["best_score"] = max(entry["best_score"],
                                  run.result.get("quality_score", 0))
    return progress


class CrmAgentScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class CrmAgentSimulateView(APIView):
    def post(self, request):
        ws = request.data.get("workspace") or request.data
        result = simulate(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"crmagent-sim:{request.user.id}:"
                            f"{ENGINE_VERSION}:{_digest(ws)}",
            defaults={"user": request.user, "scenario": "crmagent",
                      "inputs": {"workspace": ws}, "result": result})
        return Response(result)


class CrmAgentTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(_progress(request.user)))


class CrmAgentTaskGradeView(APIView):
    def post(self, request):
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response({"detail": f"Task {task_id} is locked. "
                                       f"Pass task {task_id - 1} first."},
                            status=403)
        ws = request.data.get("workspace") or {}
        report = grade_task(task_id, ws)
        attempt = request.data.get("attempt_id") or _digest(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"crmagent-task:{request.user.id}:"
                            f"{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"crmagent-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
CRMAGENT_URLPATTERNS = [
    path("crmagent/scenario/", CrmAgentScenarioView.as_view()),
    path("crmagent/simulate/", CrmAgentSimulateView.as_view()),
    path("crmagent/tasks/", CrmAgentTasksView.as_view()),
    path("crmagent/tasks/grade/", CrmAgentTaskGradeView.as_view()),
]
