"""Certification Path — Google Skills style for OUR digital marketing platform.

Learn -> Labs -> Skill Badges -> Practice Exam -> Certificate, applied to
the Lasak digital marketing curriculum (not a cloud course, not a console
simulator). Own CertPath branding, SIMULATED educational data. Deterministic:
same workspace = same readiness score.

Workspace shape (frontend mirrors this exactly)::

    {
      "mode": "guided" | "independent",
      "path_id": "associate" | "professional",
      "enrolled": bool,
      "completed_courses": [course_id, ...],   # Learn stage
      "completed_labs": [lab_id, ...],         # Labs stage (spends credits)
      "claimed_badges": [badge_id, ...],       # must be earned from labs
      "credits_spent": int,                    # of MONTHLY_CREDITS
      "practice_exam": {"attempts": int, "best_score": 0..100},
      "study_hours_week": number,
      "portfolio_project": bool,
      "exam_booked": bool,
    }

Parent wiring (do not edit urls.py here): add ``CERTPATH_URLPATTERNS``
to apps/simulators/urls.py urlpatterns. Mounted under api/v1/simulators/.
"""
import copy
import hashlib
import json

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "certpath-engine-v1"
LABEL = "SIMULATED educational data — certification path, no real exam"
TOOL_NAME = "Certification Path"
BRAND = "Kavya Clothing (fictional practice brand)"
MONTHLY_CREDITS = 35

STAGES = [
    {"id": "learn", "title": "Learn", "detail": "Courses and lessons, module by module."},
    {"id": "labs", "title": "Labs", "detail": "Hands-on simulator labs. Each lab costs credits."},
    {"id": "badges", "title": "Skill Badges", "detail": "Earned only by completing the labs behind them."},
    {"id": "exam", "title": "Practice Exam", "detail": "Timed mock. 70%+ means exam-ready pace."},
    {"id": "certificate", "title": "Certificate", "detail": "Readiness 85+ with badges and a portfolio project."},
]

PATHS = [
    {"id": "associate", "level": "Associate",
     "title": "Associate Digital Marketer",
     "best_for": "Students and freshers starting digital marketing jobs",
     "exam": "60 questions · 90 minutes · pass 70% (simulated)",
     "validity": "3 years (simulated)", "fee_note": "Fee set by institute — verify official"},
    {"id": "professional", "level": "Professional",
     "title": "Professional Digital Marketing Strategist",
     "best_for": "Associate holders running full-funnel campaigns and AI agents",
     "exam": "60 questions · 120 minutes · pass 70% (simulated)",
     "validity": "2 years (simulated)", "fee_note": "Fee set by institute — verify official"},
]

# Learn stage: courses mapped to platform modules.
COURSES = [
    {"id": "c-foundations", "title": "Digital Marketing Foundations", "module": "M01–M02", "path": "associate", "hours": 4},
    {"id": "c-seo-content", "title": "SEO & Content Marketing", "module": "M03–M04", "path": "associate", "hours": 5},
    {"id": "c-social", "title": "Social Media Marketing", "module": "M05", "path": "associate", "hours": 4},
    {"id": "c-google-ads", "title": "Google Ads Fundamentals", "module": "M06", "path": "associate", "hours": 6},
    {"id": "c-meta-ads", "title": "Meta Ads Fundamentals", "module": "M07", "path": "associate", "hours": 5},
    {"id": "c-email-whatsapp", "title": "Email, WhatsApp & Lead Generation", "module": "M08", "path": "associate", "hours": 5},
    {"id": "c-ga4", "title": "GA4 Analytics & Tag Manager", "module": "M09", "path": "associate", "hours": 6},
    {"id": "c-ai-prompt", "title": "AI Marketing Tools & Prompt Development", "module": "M10–M11", "path": "professional", "hours": 6},
    {"id": "c-agents", "title": "AI Agent Development & Workflow Automation", "module": "M12–M13", "path": "professional", "hours": 8},
    {"id": "c-analytics-agent", "title": "Analytics, CRM & Reporting Agents", "module": "M14A–M14B", "path": "professional", "hours": 7},
    {"id": "c-security", "title": "AI Security, Approvals & Governance", "module": "M14C", "path": "professional", "hours": 4},
    {"id": "c-capstone", "title": "Capstone: Complete AI-Powered Digital Marketing Project", "module": "M15", "path": "professional", "hours": 10},
]

# Labs stage: platform simulators; each costs credits, feeds a badge.
LABS = [
    {"id": "lab-adlab", "title": "AdLab: Launch a Search Campaign", "tool": "AdLab Simulator", "credits": 7, "path": "associate"},
    {"id": "lab-taglab", "title": "TagLab: Track a Purchase Conversion", "tool": "TagLab Simulator", "credits": 6, "path": "associate"},
    {"id": "lab-ga4", "title": "GA4 Lab: Find the Funnel Leak", "tool": "GA4 Lab Simulator", "credits": 6, "path": "associate"},
    {"id": "lab-maillab", "title": "MailLab: Welcome + Cart Recovery Flow", "tool": "MailLab Simulator", "credits": 5, "path": "associate"},
    {"id": "lab-whatslab", "title": "WhatsLab: Template Broadcast Safely", "tool": "WhatsLab Simulator", "credits": 5, "path": "associate"},
    {"id": "lab-sociallab", "title": "SocialLab: 30-Day Content Calendar", "tool": "SocialLab Simulator", "credits": 5, "path": "associate"},
    {"id": "lab-crmlab", "title": "CrmLab: Score and Assign 120 Leads", "tool": "CrmLab Simulator", "credits": 6, "path": "professional"},
    {"id": "lab-prompt", "title": "Prompt Studio: Build a Tested Prompt Set", "tool": "Prompt Engineering Studio", "credits": 5, "path": "professional"},
    {"id": "lab-agent", "title": "Agent Builder: Lead Qualification Agent", "tool": "AI Agent Builder", "credits": 7, "path": "professional"},
    {"id": "lab-workflow", "title": "Workflow Builder: Lead-to-CRM Automation", "tool": "Visual Workflow Builder", "credits": 7, "path": "professional"},
    {"id": "lab-monitor", "title": "Agent Monitor: Fix a Failing Agent Run", "tool": "Agent Monitoring & Logs", "credits": 6, "path": "professional"},
    {"id": "lab-security", "title": "Agent Security: Approvals & Kill Switch", "tool": "Agent Security Dashboard", "credits": 6, "path": "professional"},
]

# Skill badges: earned ONLY when every lab behind the badge is complete.
BADGES = [
    {"id": "badge-paid-search", "title": "Paid Search Practitioner", "labs": ["lab-adlab", "lab-taglab"], "path": "associate"},
    {"id": "badge-analytics", "title": "Marketing Analytics Practitioner", "labs": ["lab-ga4", "lab-taglab"], "path": "associate"},
    {"id": "badge-lifecycle", "title": "Lifecycle Marketing Practitioner", "labs": ["lab-maillab", "lab-whatslab"], "path": "associate"},
    {"id": "badge-social", "title": "Social Media Practitioner", "labs": ["lab-sociallab"], "path": "associate"},
    {"id": "badge-crm-agent", "title": "CRM & Lead Agent Builder", "labs": ["lab-crmlab", "lab-agent"], "path": "professional"},
    {"id": "badge-automation", "title": "Marketing Automation Builder", "labs": ["lab-workflow", "lab-prompt"], "path": "professional"},
    {"id": "badge-agent-ops", "title": "AI Agent Operations & Safety", "labs": ["lab-monitor", "lab-security"], "path": "professional"},
]

COURSE_IDS = {c["id"] for c in COURSES}
LAB_BY_ID = {l["id"]: l for l in LABS}
BADGE_BY_ID = {b["id"]: b for b in BADGES}


def earned_badges(ws):
    done = set(ws.get("completed_labs") or [])
    return [b["id"] for b in BADGES if set(b["labs"]) <= done]


def stats(ws):
    courses = [c for c in (ws.get("completed_courses") or []) if c in COURSE_IDS]
    labs = [l for l in (ws.get("completed_labs") or []) if l in LAB_BY_ID]
    earned = earned_badges(ws)
    claimed = [b for b in (ws.get("claimed_badges") or []) if b in BADGE_BY_ID]
    exam = ws.get("practice_exam") or {}
    path_id = ws.get("path_id") if ws.get("path_id") in ("associate", "professional") else "associate"
    path_courses = [c for c in COURSES if c["path"] == path_id]
    path_labs = [l for l in LABS if l["path"] == path_id]
    path_badges = [b for b in BADGES if b["path"] == path_id]
    return {
        "path_id": path_id, "enrolled": bool(ws.get("enrolled")),
        "courses_done": len(courses), "courses_total": len(COURSES),
        "path_courses_done": sum(1 for c in path_courses if c["id"] in courses),
        "path_courses_total": len(path_courses),
        "labs_done": len(labs), "labs_total": len(LABS),
        "path_labs_done": sum(1 for l in path_labs if l["id"] in labs),
        "path_labs_total": len(path_labs),
        "lab_credits_cost": sum(LAB_BY_ID[l]["credits"] for l in labs),
        "credits_total": MONTHLY_CREDITS,
        "credits_spent": int(ws.get("credits_spent") or 0),
        "credits_left": MONTHLY_CREDITS - int(ws.get("credits_spent") or 0),
        "badges_earned": earned, "badges_claimed": claimed,
        "path_badges_earned": sum(1 for b in path_badges if b["id"] in earned),
        "path_badges_total": len(path_badges),
        "practice_attempts": int(exam.get("attempts") or 0),
        "practice_best": max(0, min(100, int(exam.get("best_score") or 0))),
        "study_hours_week": float(ws.get("study_hours_week") or 0),
        "portfolio_project": bool(ws.get("portfolio_project")),
        "exam_booked": bool(ws.get("exam_booked")),
        "associate_labs_done": sum(1 for l in LABS
                                   if l["path"] == "associate" and l["id"] in labs),
    }


def rubric(ws):
    s = stats(ws)
    parts = {
        "learn": round(25 * s["path_courses_done"] / max(1, s["path_courses_total"])),
        "labs": round(30 * s["path_labs_done"] / max(1, s["path_labs_total"])),
        "badges": round(15 * s["path_badges_earned"] / max(1, s["path_badges_total"])),
        "practice_exam": round(20 * s["practice_best"] / 100),
        "consistency": (5 if s["study_hours_week"] >= 5 else
                        3 if s["study_hours_week"] >= 3 else
                        1 if s["study_hours_week"] > 0 else 0)
                       + (5 if s["portfolio_project"] else 0),
    }
    return {"parts": parts, "total": min(100, sum(parts.values())),
            "max": {"learn": 25, "labs": 30, "badges": 15,
                    "practice_exam": 20, "consistency": 10}}


def critical_failures(ws):
    s = stats(ws)
    out = []
    fake = [b for b in s["badges_claimed"] if b not in s["badges_earned"]]
    if fake:
        names = ", ".join(BADGE_BY_ID[b]["title"] for b in fake)
        out.append({"code": "fake_badge_claim",
                    "detail": f"Badge claimed without completing its labs: {names}. Badges are earned in labs, never claimed first."})
    if s["credits_spent"] > MONTHLY_CREDITS:
        out.append({"code": "credits_overspent",
                    "detail": f"Credits overspent: {s['credits_spent']}/{MONTHLY_CREDITS}. Plan labs inside the monthly credit budget."})
    if s["exam_booked"] and rubric(ws)["total"] < 60:
        out.append({"code": "exam_booked_not_ready",
                    "detail": "Exam booked below 60 readiness. Finish labs and a 70%+ practice exam first — exam fees are not refunded for guessing."})
    if s["path_id"] == "professional" and s["associate_labs_done"] < 3:
        out.append({"code": "professional_without_foundation",
                    "detail": "Professional path needs Associate foundation first: complete at least 3 Associate labs (AdLab, TagLab, GA4 Lab) before agent labs."})
    if s["labs_done"] and s["courses_done"] == 0:
        out.append({"code": "labs_without_learn",
                    "detail": "Labs attempted with zero courses learned. Learn the concept first, then practise it in the lab."})
    return out


def verdict(score):
    if score >= 85:
        return "Certificate ready"
    if score >= 70:
        return "Almost ready — polish weak stage"
    if score >= 50:
        return "On track"
    if score >= 25:
        return "Building foundation"
    return "Just started"


def simulate(ws):
    ws = copy.deepcopy(ws or {})
    crit = critical_failures(ws)
    rub = rubric(ws)
    s = stats(ws)
    stage_done = {
        "learn": s["path_courses_done"] == s["path_courses_total"],
        "labs": s["path_labs_done"] == s["path_labs_total"],
        "badges": s["path_badges_earned"] == s["path_badges_total"],
        "exam": s["practice_best"] >= 70,
        "certificate": rub["total"] >= 85 and not crit,
    }
    return {"label": LABEL, "tool": TOOL_NAME, "engine_version": ENGINE_VERSION,
            "stats": s, "rubric": rub, "readiness_score": rub["total"],
            "quality_score": rub["total"], "verdict": verdict(rub["total"]),
            "stages": [{**st, "done": stage_done[st["id"]]} for st in STAGES],
            "critical_failures": crit,
            "mastery": rub["total"] >= 70 and not crit,
            "feedback": _feedback(ws, crit)}


def _feedback(ws, crit):
    s = stats(ws)
    out = []
    if not s["enrolled"]:
        out.append("Enrol in a path first — Associate for students, Professional after Associate labs.")
    if s["path_courses_done"] < s["path_courses_total"]:
        out.append(f"Learn stage: {s['path_courses_done']}/{s['path_courses_total']} courses done. Finish the next course before its lab.")
    if s["path_labs_done"] < s["path_labs_total"]:
        out.append(f"Labs stage: {s['path_labs_done']}/{s['path_labs_total']} labs done, {s['credits_left']} credits left this month. Spend credits on badge labs first.")
    unclaimed = [b for b in s["badges_earned"] if b not in s["badges_claimed"]]
    if unclaimed:
        out.append("Badge earned in labs — claim it and share it on LinkedIn: "
                   + ", ".join(BADGE_BY_ID[b]["title"] for b in unclaimed))
    if s["practice_best"] < 70:
        out.append(f"Practice exam best is {s['practice_best']}%. Reach 70%+ before booking the real exam.")
    if not s["portfolio_project"]:
        out.append("Add one portfolio project (capstone campaign) — employers ask for proof, not only a certificate.")
    if crit:
        out.append("Fix critical failures before claiming badges or booking the exam.")
    if not out:
        out.append("All five stages complete — certificate ready.")
    return out


TASKS = [
    {"id": 1, "title": "Enrol and start learning", "xp": 50,
     "brief": "Pick the Associate path, enrol, and complete your first "
              "2 courses in the Learn stage.",
     "criteria": ["Enrolled in a path", "2+ courses completed"]},
    {"id": 2, "title": "Spend credits on labs", "xp": 60,
     "brief": "Complete 3 hands-on labs inside the 35 monthly credits. "
              "Credits are limited — choose badge labs first.",
     "criteria": ["3+ labs completed", "Credits within budget"]},
    {"id": 3, "title": "Earn your first skill badge", "xp": 70,
     "brief": "Badges come from labs, not claims. Complete both labs "
              "behind one badge and claim it.",
     "criteria": ["1+ badge earned from labs", "Badge claimed"]},
    {"id": 4, "title": "Pass a practice exam", "xp": 80,
     "brief": "Take the timed practice exam and score 70%+. Review "
              "every wrong answer before the next attempt.",
     "criteria": ["Practice exam attempted", "Best score 70%+"]},
    {"id": 5, "title": "Certificate ready capstone", "xp": 120,
     "brief": "Full path: all Associate courses and labs, 3+ badges, "
              "practice 80%+, portfolio project, readiness 85+, "
              "zero critical failures.",
     "criteria": ["All path courses done", "All path labs done",
                  "3+ badges earned", "Practice best 80%+",
                  "Portfolio project done", "Readiness 85+, zero criticals"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _c(label, target, achieved, met, hint):
    return {"label": label, "target": target, "achieved": achieved,
            "met": bool(met), "hint": hint}


def grade_task(task_id, ws):
    ws = copy.deepcopy(ws or {})
    s, crit, sim = stats(ws), critical_failures(ws), simulate(ws)
    checks = {
        1: [_c("Enrolled", "yes", s["enrolled"], s["enrolled"],
               "Choose Associate and enrol."),
            _c("Courses completed", "2+", s["courses_done"],
               s["courses_done"] >= 2, "Finish Foundations + one more.")],
        2: [_c("Labs completed", "3+", s["labs_done"], s["labs_done"] >= 3,
               "AdLab, TagLab and GA4 Lab unlock two badges."),
            _c("Credits within budget", f"≤{MONTHLY_CREDITS}",
               s["credits_spent"], s["credits_spent"] <= MONTHLY_CREDITS,
               "Plan lab credits before starting.")],
        3: [_c("Badges earned from labs", "1+", len(s["badges_earned"]),
               len(s["badges_earned"]) >= 1,
               "Complete both labs behind one badge."),
            _c("Badge claimed", "1+", len(s["badges_claimed"]),
               len(s["badges_claimed"]) >= 1, "Claim the earned badge.")],
        4: [_c("Practice attempts", "1+", s["practice_attempts"],
               s["practice_attempts"] >= 1, "Start the timed practice exam."),
            _c("Best practice score", "70%+", s["practice_best"],
               s["practice_best"] >= 70, "Revise weak modules, retry.")],
        5: [_c("Path courses done", f"{s['path_courses_total']}/{s['path_courses_total']}",
               s["path_courses_done"],
               s["path_courses_done"] == s["path_courses_total"],
               "Finish every course in the path."),
            _c("Path labs done", f"{s['path_labs_total']}/{s['path_labs_total']}",
               s["path_labs_done"],
               s["path_labs_done"] == s["path_labs_total"],
               "Complete every lab in the path."),
            _c("Badges earned", "3+", len(s["badges_earned"]),
               len(s["badges_earned"]) >= 3, "Badge labs first."),
            _c("Practice best", "80%+", s["practice_best"],
               s["practice_best"] >= 80, "Mock until 80% is stable."),
            _c("Portfolio project", "done", s["portfolio_project"],
               s["portfolio_project"], "Ship the capstone campaign."),
            _c("Readiness 85+, zero criticals", "85+ / 0",
               f"{sim['readiness_score']} / {len(crit)}",
               sim["readiness_score"] >= 85 and not crit,
               "Raise the weakest stage in the rubric.")],
    }
    rows = checks[int(task_id)]
    passed = all(r["met"] for r in rows) and not crit
    task = TASK_BY_ID[int(task_id)]
    return {"task_id": int(task_id), "title": task["title"],
            "passed": passed, "xp": task["xp"] if passed else 0,
            "xp_available": task["xp"], "criteria": rows,
            "quality_score": sim["readiness_score"],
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


def starter_workspace():
    return {"mode": "guided", "path_id": "associate", "enrolled": True,
            "completed_courses": ["c-foundations"],
            "completed_labs": [], "claimed_badges": [],
            "credits_spent": 0,
            "practice_exam": {"attempts": 0, "best_score": 0},
            "study_hours_week": 5, "portfolio_project": False,
            "exam_booked": False}


def reference_workspace():
    """Complete Associate path passing all 5 tasks (used in tests)."""
    labs = [l["id"] for l in LABS if l["path"] == "associate"]
    return {"mode": "independent", "path_id": "associate", "enrolled": True,
            "completed_courses": [c["id"] for c in COURSES
                                  if c["path"] == "associate"],
            "completed_labs": labs,
            "claimed_badges": [b["id"] for b in BADGES
                               if b["path"] == "associate"],
            "credits_spent": sum(LAB_BY_ID[l]["credits"] for l in labs),
            "practice_exam": {"attempts": 3, "best_score": 86},
            "study_hours_week": 6, "portfolio_project": True,
            "exam_booked": True}


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "module": "Certification Path — Learn → Labs → Badges → Exam → Certificate",
            "stages": STAGES, "paths": PATHS, "courses": COURSES,
            "labs": LABS, "badges": BADGES,
            "monthly_credits": MONTHLY_CREDITS,
            "starter_workspace": starter_workspace(),
            "guidance": ["Learn the course, then do its lab",
                         "Badges are earned in labs, never claimed first",
                         "35 credits a month — badge labs first",
                         "Practice 70%+ before booking the exam",
                         "Certificate + portfolio project wins interviews"]}


def _digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     default=str).encode()).hexdigest()[:24]


def _progress(user):
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="certpath-task-")
    for run in runs:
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


class CertPathScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class CertPathSimulateView(APIView):
    def post(self, request):
        ws = request.data.get("workspace") or request.data
        result = simulate(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"certpath-sim:{request.user.id}:"
                            f"{ENGINE_VERSION}:{_digest(ws)}",
            defaults={"user": request.user, "scenario": "certpath",
                      "inputs": {"workspace": ws}, "result": result})
        return Response(result)


class CertPathTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(_progress(request.user)))


class CertPathTaskGradeView(APIView):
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
            idempotency_key=f"certpath-task:{request.user.id}:"
                            f"{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"certpath-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
CERTPATH_URLPATTERNS = [
    path("certpath/scenario/", CertPathScenarioView.as_view()),
    path("certpath/simulate/", CertPathSimulateView.as_view()),
    path("certpath/tasks/", CertPathTasksView.as_view()),
    path("certpath/tasks/grade/", CertPathTaskGradeView.as_view()),
]
