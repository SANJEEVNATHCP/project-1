from collections import defaultdict

from django.db import transaction
from django.db.models import Count, Sum
from django.utils import timezone

from apps.curriculum.models import Module, Topic
from .models import Badge, ModuleProgress, StepCompletion, UserBadge, XPLedger

# XP rules (deterministic, from real records only):
# - XPLedger is the source of truth when it has entries (step = 10 XP,
#   module mastery = 100 XP, both idempotency-keyed).
# - A computed floor (chapters x10 + mastered modules x100) covers
#   students whose progress rows exist without ledger entries, so a
#   18/18 student never shows 0 XP. xp = max(ledger, floor) + sim XP,
#   never ledger + floor (that would double-count the same work).
# - Simulator scenario attempts never award ledger XP, so each distinct
#   passed simulator tool adds a flat 50 XP on top.
XP_PER_CHAPTER = 10
XP_PER_MODULE = 100
XP_PER_PASSED_SIMULATOR = 50
COURSE_MODULES = 18

def is_unlocked(user, module_number):
    if module_number <= 1:
        return True
    return ModuleProgress.objects.filter(
        user=user, module__number=module_number - 1,
        status=ModuleProgress.Status.MASTERED).exists()

def award_xp(user, amount, reason, idempotency_key):
    entry, created = XPLedger.objects.get_or_create(
        idempotency_key=idempotency_key,
        defaults={"user": user, "amount": amount, "reason": reason})
    return entry, created

@transaction.atomic
def record_mastery(user, module, score):
    """Atomic mastery + XP + badge. Safe to retry: XP key is per user/module."""
    progress, _ = ModuleProgress.objects.select_for_update().get_or_create(user=user, module=module)
    progress.best_score = max(progress.best_score, score)
    passed = score >= module.boss_pass_score
    if passed:
        progress.status = ModuleProgress.Status.MASTERED
        award_xp(user, 100, f"Module {module.number} mastered", f"mastery:{user.id}:{module.number}")
        badge, _ = Badge.objects.get_or_create(code=f"module-{module.number}-mastered",
                                               defaults={"title": f"Module {module.number} Mastered"})
        UserBadge.objects.get_or_create(user=user, badge=badge)
        nxt = Module.objects.filter(number=module.number + 1).first()
        if nxt:
            ModuleProgress.objects.get_or_create(
                user=user, module=nxt, defaults={"status": ModuleProgress.Status.ACTIVE})
    elif progress.status == ModuleProgress.Status.LOCKED:
        progress.status = ModuleProgress.Status.ACTIVE
    progress.save()
    return progress, passed

# ------------------------------------------------------- XP / certificate
def _sim_tool_and_score(run):
    """(tool_id, score, passed) from a SimulationRun, or (tool, None, False).

    Handles scenario-attempt runs (inputs.tool_id + result.score/passed)
    and older task/module runs (scenario name carries the tool).
    """
    result = run.result if isinstance(run.result, dict) else {}
    inputs = run.inputs if isinstance(run.inputs, dict) else {}
    tool = str(inputs.get("tool_id") or "").strip()
    if not tool:
        scenario = run.scenario or ""
        if scenario.startswith("scenario-attempt-"):
            tool = scenario[len("scenario-attempt-"):]
        elif "-task-" in scenario:
            tool = scenario.split("-task-")[0]
        elif "-module-" in scenario:
            tool = scenario.split("-module-")[0]
        else:
            tool = scenario
    score = None
    for key in ("score", "quality_score", "overall_score",
                "mastery_score", "readiness_score"):
        value = result.get(key)
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            score = float(value)
            break
    if score is None and isinstance(result.get("quality"), dict):
        value = result["quality"].get("score")
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            score = float(value)
    if score is not None:
        score = max(0.0, min(100.0, score))
        score = int(score) if score == int(score) else round(score, 1)
    passed = result.get("passed")
    if not isinstance(passed, bool):
        criticals = result.get("critical_failures") or result.get("criticals")
        passed = bool(score is not None and score >= 80 and not criticals)
    return tool, score, passed


def progress_stats(user_ids):
    """Bulk real-progress stats per user id (certificate + leaderboard).

    Mastery = ModuleProgress mastered OR a passed boss attempt
    (server-scored proof), modules 1-18 only. Chapters = distinct
    topics with a completed step. No invented numbers.
    """
    from apps.assessments.models import AssessmentAttempt
    from apps.simulators.models import SimulationRun

    ids = list(user_ids)
    stats = {uid: {"ledger_xp": 0, "mastered": set(), "chapters_completed": 0,
                   "simulator_best": {}, "passed_simulators": set()}
             for uid in ids}
    if not ids:
        return stats
    for row in (XPLedger.objects.filter(user_id__in=ids)
                .values("user_id").annotate(total=Sum("amount"))):
        stats[row["user_id"]]["ledger_xp"] = row["total"] or 0
    for uid, number in (ModuleProgress.objects.filter(
            user_id__in=ids, status=ModuleProgress.Status.MASTERED,
            module__number__gte=1, module__number__lte=COURSE_MODULES)
            .values_list("user_id", "module__number")):
        stats[uid]["mastered"].add(number)
    for uid, number in (AssessmentAttempt.objects.filter(
            user_id__in=ids, passed=True,
            module__number__gte=1, module__number__lte=COURSE_MODULES)
            .values_list("user_id", "module__number").distinct()):
        stats[uid]["mastered"].add(number)
    for row in (StepCompletion.objects.filter(
            user_id__in=ids, topic__module__number__lte=COURSE_MODULES)
            .values("user_id").annotate(n=Count("topic", distinct=True))):
        stats[row["user_id"]]["chapters_completed"] = row["n"]
    for run in SimulationRun.objects.filter(user_id__in=ids).only(
            "user_id", "scenario", "inputs", "result"):
        tool, score, passed = _sim_tool_and_score(run)
        if not tool:
            continue
        entry = stats[run.user_id]
        if score is not None:
            entry["simulator_best"][tool] = max(
                entry["simulator_best"].get(tool, 0), score)
        if passed:
            entry["passed_simulators"].add(tool)
    for entry in stats.values():
        floor = (entry["chapters_completed"] * XP_PER_CHAPTER
                 + len(entry["mastered"]) * XP_PER_MODULE)
        entry["computed_xp"] = floor
        entry["simulator_xp"] = (len(entry["passed_simulators"])
                                 * XP_PER_PASSED_SIMULATOR)
        entry["xp"] = max(entry["ledger_xp"], floor) + entry["simulator_xp"]
    return stats


def compute_xp(user):
    return progress_stats([user.id])[user.id]["xp"]


# Badge catalogue: earned purely from mastered modules / passed sims.
_BADGES = [
    ("first-module", "First Module Mastered",
     lambda m, sims: 1 in m),
    ("ads-specialist", "Ads Specialist",
     lambda m, sims: {6, 7} <= m),
    ("analytics-pro", "Analytics Pro",
     lambda m, sims: 9 in m),
    ("ai-agent-builder", "AI Agent Builder",
     lambda m, sims: 12 in m),
    ("automation-builder", "Automation Builder",
     lambda m, sims: 14 in m),
    ("simulator-star", "Simulator Star",
     lambda m, sims: len(sims) >= 5),
    ("capstone-complete", "Capstone Complete",
     lambda m, sims: 18 in m),
    ("course-complete", "Course Complete",
     lambda m, sims: len(m) >= COURSE_MODULES),
]

_SKILLS = [
    (1, "Digital marketing fundamentals"), (2, "Website & landing page marketing"),
    (3, "SEO"), (4, "Content marketing"), (5, "Social media marketing"),
    (6, "Google Ads & paid search"), (7, "Meta Ads & social advertising"),
    (8, "Email, WhatsApp & lead marketing"), (9, "GA4 & marketing analytics"),
    (10, "AI fundamentals for marketers"), (11, "Prompt engineering for marketing"),
    (12, "AI agent fundamentals"), (13, "AI agents for digital marketing"),
    (14, "AI agent workflow automation"),
    (15, "AI agent for marketing analytics & reporting"),
    (16, "AI agent for CRM & lead management"),
    (17, "AI agent security & responsible automation"),
    (18, "Final capstone: AI-powered digital marketing agent"),
]


def certificate_payload(user):
    """Certificate / progress-summary payload from real records only."""
    from apps.assessments.models import AssessmentAttempt

    entry = progress_stats([user.id])[user.id]
    mastered = entry["mastered"]
    modules_total = Module.objects.filter(
        number__gte=1, number__lte=COURSE_MODULES).count()
    eligible = modules_total == COURSE_MODULES and len(mastered) == COURSE_MODULES
    chapters_total = Topic.objects.filter(
        module__number__lte=COURSE_MODULES).count()

    # Best boss score per module (progress row or attempt, whichever higher).
    best = {}
    for number, score in (ModuleProgress.objects.filter(
            user=user, module__number__lte=COURSE_MODULES)
            .values_list("module__number", "best_score")):
        best[number] = max(best.get(number, 0), score or 0)
    for number, score in (AssessmentAttempt.objects.filter(
            user=user, module__number__lte=COURSE_MODULES)
            .values_list("module__number", "score")):
        best[number] = max(best.get(number, 0), score or 0)

    issued_date = None
    if eligible:
        stamps = list(ModuleProgress.objects.filter(
            user=user, status=ModuleProgress.Status.MASTERED,
            module__number__lte=COURSE_MODULES)
            .values_list("updated_at", flat=True))
        stamps += list(AssessmentAttempt.objects.filter(
            user=user, passed=True, module__number__lte=COURSE_MODULES)
            .values_list("created_at", flat=True))
        issued = max(stamps) if stamps else timezone.now()
        issued_date = timezone.localtime(issued).date().isoformat()

    skills = [label for number, label in _SKILLS if number in mastered]
    strongest = sorted(
        ((best.get(n, 0), label) for n, label in _SKILLS if n in mastered),
        reverse=True)[:3]
    if eligible:
        summary = (
            f"Completed all {COURSE_MODULES} modules of Digital Marketing "
            f"with AI Agents ({entry['chapters_completed']}/{chapters_total} "
            f"chapters, {entry['xp']} XP). Skills: {', '.join(skills)}. "
            f"Strongest boss scores: "
            + ", ".join(f"{label} ({score})" for score, label in strongest)
            + f". Passed {len(entry['passed_simulators'])} simulator "
              "scenario(s) in simulated practice.")
    else:
        nxt = next((n for n in range(1, COURSE_MODULES + 1)
                    if n not in mastered), None)
        summary = (
            f"{len(mastered)}/{COURSE_MODULES} modules mastered, "
            f"{entry['chapters_completed']}/{chapters_total} chapters "
            f"completed, {entry['xp']} XP."
            + (f" Skills so far: {', '.join(skills)}." if skills else "")
            + (f" Next: Module {nxt:02d}." if nxt else ""))

    return {
        "eligible": eligible,
        "student_email": user.email,
        "student_name": user.username,
        "college_name": user.college_name,
        "course": "Digital Marketing with AI Agents",
        "xp": entry["xp"],
        "xp_breakdown": {
            "ledger_xp": entry["ledger_xp"],
            "computed_floor_xp": entry["computed_xp"],
            "simulator_xp": entry["simulator_xp"],
            "rules": (f"max(ledger, chapters x{XP_PER_CHAPTER} + mastered "
                      f"x{XP_PER_MODULE}) + passed simulators "
                      f"x{XP_PER_PASSED_SIMULATOR}"),
        },
        "badges": [{"id": code, "label": label,
                    "earned": bool(check(mastered, entry["passed_simulators"]))}
                   for code, label, check in _BADGES],
        "modules_mastered": len(mastered),
        "modules_total": COURSE_MODULES,
        "mastered_module_numbers": sorted(mastered),
        "chapters_completed": entry["chapters_completed"],
        "chapters_total": chapters_total,
        "simulator_best": dict(sorted(entry["simulator_best"].items())),
        "passed_simulators": sorted(entry["passed_simulators"]),
        "boss_best_scores": {str(n): best[n] for n in sorted(best) if best[n]},
        "career_summary": summary,
        "career_skills": skills,
        "issued_date": issued_date,
    }
