"""CrmLab student missions (10 sequential CRM jobs, 870 XP).

Definitions are plain serialisable data for the assignments inbox / brief /
live checklist; grading stays on the backend — deterministic criteria
checked from the submitted workspace plus apply_workspace() metrics.
Each task grades only its own skill area (a student fixing duplicates in
T1 is not failed for still-unowned leads); only the capstone requires
rubric >= 85 with zero critical failures. The reference workspace passes
every task; the guided starter fails every task and the independent
(capstone) starter scores near zero. Simulated educational data only;
fictional Kavya Clothing B2B retail + course-enquiry leads.
"""
import copy

from .crmlab import (LABEL, apply_workspace, empty_workspace,
                     guided_workspace, normalize_workspace, seeded_leads)

XP_SEQUENCE = [50, 60, 70, 70, 90, 90, 100, 90, 100, 150]  # total 870
PASS_SCORE = 70
CAPSTONE_PASS_SCORE = 85


def _c(key, label, target, section, hint, weight, critical=False):
    return {"key": key, "label": label, "target": target,
            "section": section, "hint": hint, "weight": weight,
            "critical": critical}


def _starter(task_id):
    """Guided starter (small scoring model + form, CRM still messy);
    capstone starts independent/empty."""
    if task_id == 10:
        return empty_workspace("independent")
    return guided_workspace()


TASKS = [
    {"id": 1, "xp": 50, "title": "Clean the duplicates",
     "client": "Kavya (brand owner)",
     "brief": "The lead count looks inflated: 8 people enquired twice "
              "through different channels and exist as duplicate records. "
              "Merge every duplicate into its original so reports tell "
              "the truth. Do not delete original leads.",
     "section": "leads", "starter": _starter(1),
     "criteria": [
         _c("merged_six", "At least 6 duplicate records merged", ">=6 of 8",
            "leads", "Duplicates share phone/email with an original.",
            40, True),
         _c("duplicates_zero", "No duplicates left in the CRM", "0 left",
            "leads", "Merge all 8 planted duplicate pairs.", 30),
         _c("no_originals_deleted", "Only duplicates merged, originals kept",
            "112 active leads", "leads",
            "Merging removes the copy, never the original.", 30)]},
    {"id": 2, "xp": 60, "title": "Build the lead scoring model",
     "client": "Kavya (brand owner)",
     "brief": "Sales cannot call 120 leads first. Build a scoring model: "
              "at least 6 positive rules (engagement, budget, recency, "
              "source...) and at least 2 negative rules (stale, "
              "unengaged...). Hot = 70+, warm = 40+.",
     "section": "scoring", "starter": _starter(2),
     "criteria": [
         _c("six_positive", "At least 6 positive scoring rules", ">=6",
            "scoring", "Engagement, budget, recency, source, deal value.",
            30, True),
         _c("two_negative", "At least 2 negative scoring rules", ">=2",
            "scoring", "Penalise stale recency and low engagement.",
            25, True),
         _c("field_diversity", "Rules use at least 4 different fields",
            ">=4 fields", "scoring", "One field alone is not a model.",
            15),
         _c("hot_band", "Hot band is usable (5-40 hot leads)", "5-40 hot",
            "scoring", "Too many hot = no prioritisation.", 20),
         _c("cold_exists", "Cold leads identified too", ">=10 cold",
            "scoring", "Scoring must separate, not just inflate.", 10)]},
    {"id": 3, "xp": 70, "title": "Assign owners + response SLA",
     "client": "Kavya (brand owner)",
     "brief": "37 leads have no owner — nobody is responsible for them. "
              "Turn on auto-assignment (round robin, city or language) "
              "for the 4 owners and set a first-response SLA of 24h or "
              "less. Fast response is the biggest conversion lever.",
     "section": "assignment", "starter": _starter(3),
     "criteria": [
         _c("auto_assignment", "Auto-assignment mode ON",
            "round_robin/city/language", "assignment",
            "Manual mode leaves new leads unowned.", 25, True),
         _c("no_unowned", "Zero unowned leads", "0 unowned",
            "assignment", "Every lead needs a named owner.", 35, True),
         _c("sla_set", "First-response SLA <= 24h", "<=24h",
            "assignment", "Aim 1-4h; conversion collapses after 24h.",
            20),
         _c("owner_balance", "Owner load balanced (spread <= 10 leads)",
            "spread <=10", "assignment",
            "Round robin balances best; city/language match skills.",
            20)]},
    {"id": 4, "xp": 70, "title": "Qualify the pipeline",
     "client": "Kavya (brand owner)",
     "brief": "Hot leads are sitting in New while the pipeline stages "
              "are stale. Move leads to their true stage: hot New/"
              "Contacted leads to Qualified, strong Qualified to Demo, "
              "and record a lost reason for every lost deal.",
     "section": "pipeline", "starter": _starter(4),
     "criteria": [
         _c("moves_made", "At least 8 pipeline moves made", ">=8 moves",
            "pipeline", "Drag leads to their true stage.", 25),
         _c("hot_not_stuck", "No hot lead stuck in New", "0 hot in New",
            "pipeline", "Hot + New = money ignored.", 30, True),
         _c("qualified_growth", "Qualified-or-better leads >= 55",
            ">=55", "pipeline", "Qualification grows the real pipeline.",
            25),
         _c("lost_reasons_done", "Every lost lead has a lost reason",
            "0 missing", "pipeline",
            "Lost reasons teach you why deals die.", 20)]},
    {"id": 5, "xp": 90, "title": "Clear the follow-up backlog",
     "client": "Kavya (brand owner)",
     "brief": "Dozens of open leads have had no activity for 48h+ and "
              "hot leads have no follow-up at all. Work the backlog: "
              "mark follow-ups done until almost nothing is overdue.",
     "section": "followups", "starter": _starter(5),
     "criteria": [
         _c("overdue_cleared", "Overdue follow-ups down to <= 5",
            "<=5 overdue", "followups",
            "Open lead + 48h silence = overdue.", 40, True),
         _c("overdue_coverage", "At least 80% of the backlog followed up",
            ">=80%", "followups", "Work oldest/hottest first.", 25),
         _c("hot_followed", "Every hot lead followed up (or automated)",
            "0 hot waiting", "followups",
            "Hot leads decay fastest.", 20),
         _c("tasks_worked", "Follow-up tasks created and worked",
            ">=5 tasks or >=20 follow-ups", "followups",
            "Tasks make follow-up a system, not memory.", 15)]},
    {"id": 6, "xp": 90, "title": "Automate the busywork",
     "client": "Kavya (brand owner)",
     "brief": "Manual CRM hygiene does not scale. Switch on automations: "
              "new lead -> assign owner, hot/untouched lead -> create "
              "task or reminder, and one nurture automation for cold "
              "leads. At least 2 must be enabled.",
     "section": "automations", "starter": _starter(6),
     "criteria": [
         _c("two_enabled", "At least 2 automations enabled", ">=2 enabled",
            "automations", "Disabled rules do nothing.", 30),
         _c("assign_automation", "New lead -> assign owner automation",
            "Enabled", "automations",
            "No lead should ever wait unowned.", 30, True),
         _c("followup_automation",
            "Hot/untouched lead -> task or reminder automation",
            "Enabled", "automations",
            "The system chases, humans sell.", 25, True),
         _c("nurture_automation", "Cold-lead nurture automation",
            "Enabled", "automations",
            "Cold today is not cold forever.", 15)]},
    {"id": 7, "xp": 100, "title": "Forecast the pipeline",
     "client": "Kavya (brand owner)",
     "brief": "Kavya asks: how much revenue is really coming? Open the "
              "forecast report, read the weighted forecast (deal value x "
              "stage probability, not the inflated raw pipeline), and "
              "set a sane monthly target against it.",
     "section": "reports", "starter": _starter(7),
     "criteria": [
         _c("forecast_viewed", "Forecast report opened", "Viewed",
            "reports", "Weighted forecast, not raw pipeline.", 25, True),
         _c("target_set", "Forecast target set", "Target > Rs 0",
            "reports", "A forecast without a target is trivia.", 25),
         _c("reports_explored", "At least 2 reports explored",
            ">=2 reports", "reports",
            "Forecast + funnel / source / lost / response.", 15),
         _c("weighted_sane", "Weighted forecast below raw pipeline",
            "Weighted < pipeline", "reports",
            "Probability weighting is the honest number.", 20),
         _c("target_sane", "Target within 0.5x-2x of weighted forecast",
            "0.5x-2x", "reports",
            "Targets must stretch, not fantasise.", 15)]},
    {"id": 8, "xp": 90, "title": "Source ROI: scale winners, fix losers",
     "client": "Kavya (brand owner)",
     "brief": "Five lead sources, five very different returns. Open the "
              "source ROI report (spend, cost per lead, won value, ROI), "
              "scale the best-ROI source and pause/fix the worst. "
              "Cheapest leads are not always the best leads.",
     "section": "reports", "starter": _starter(8),
     "criteria": [
         _c("roi_viewed", "Source ROI report opened", "Viewed",
            "reports", "Compare CPL and ROI per source.", 20),
         _c("scale_best", "Best-ROI source set to scale", "Scale best",
            "reports", "Put budget where won value per rupee is highest.",
            35, True),
         _c("fix_worst", "Worst-ROI source paused or fixed",
            "Pause/fix worst", "reports",
            "Stop feeding the weakest source blindly.", 30, True),
         _c("three_actions", "Actions set for at least 3 sources",
            ">=3 sources", "reports",
            "Decide for every major source.", 15)]},
    {"id": 9, "xp": 100, "title": "Rescue the cold leads",
     "client": "Kavya (brand owner)",
     "brief": "Cold leads are not dead leads. Build a rescue outreach "
              "for the cold segment: right channel (WhatsApp/email), a "
              "personalised message with a real offer, and send it.",
     "section": "outreach", "starter": _starter(9),
     "criteria": [
         _c("cold_identified", "Cold segment identified by scoring",
            ">=10 cold leads", "scoring",
            "You need the scoring model to find them.", 15),
         _c("target_cold", "Outreach targets the cold segment", "Cold",
            "outreach", "Rescue is for cold, not everyone.", 20, True),
         _c("channel_set", "Channel is WhatsApp or email", "Channel set",
            "outreach", "WhatsApp for urgency, email for depth.", 15),
         _c("message_quality",
            "Personalised message with an offer (40+ chars)",
            "{{first_name}} + offer", "outreach",
            "Generic blasts get ignored.", 25),
         _c("sent", "Rescue outreach sent", "Sent", "outreach",
            "A draft rescues nobody.", 25, True)]},
    {"id": 10, "xp": 150, "title": "CRM capstone: clean, scored, owned",
     "client": "Kavya (brand owner)",
     "brief": "Independent, from scratch: deduplicate, build the "
              "scoring model, assign every lead with an SLA, qualify "
              "the pipeline, clear follow-ups, automate, forecast and "
              "act on source ROI. Rubric >= 85, zero critical failures.",
     "section": "dashboard", "starter": _starter(10),
     "criteria": [
         _c("rubric_85", "Rubric score >= 85/100", ">=85", "dashboard",
            "Every rubric area must be strong.", 35, True),
         _c("no_critical", "Zero critical failures", "0 critical",
            "dashboard",
            "Untouched, unowned, duplicates, lost reasons, hot waiting.",
            30, True),
         _c("scoring_model", "Scoring model: 6+ positive, 2+ negative",
            "6+/2+", "scoring", "The full model, not a token rule.", 10),
         _c("owned_sla", "Every lead owned + SLA <= 24h", "0 unowned",
            "assignment", "Ownership plus speed.", 10),
         _c("forecast_roi", "Forecast viewed + source actions set",
            "Both done", "reports",
            "Manage by numbers, not gut feel.", 15)]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}


def public_tasks(progress=None):
    progress = progress or {}
    tasks = []
    for task in TASKS:
        entry = progress.get(task["id"], {})
        passed = bool(entry.get("passed"))
        unlocked = task["id"] == 1 or bool(
            progress.get(task["id"] - 1, {}).get("passed"))
        status = "passed" if passed else ("available" if unlocked
                                           else "locked")
        tasks.append({**copy.deepcopy(task), "status": status,
                      "locked": status == "locked", "passed": passed,
                      "best_score": entry.get("best_score", 0),
                      "attempts": entry.get("attempts", 0),
                      "xp_earned": task["xp"] if passed else 0})
    return {"lab": "CrmLab Simulator", "label": LABEL, "tasks": tasks,
            "total_xp": sum(t["xp"] for t in TASKS),
            "xp_earned": sum(t["xp_earned"] for t in tasks),
            "passed_count": sum(1 for t in tasks if t["passed"]),
            "progress": [progress[k] for k in sorted(progress)]}


def _checks(ws, metrics):
    """key -> (met, achieved, feedback). Deterministic."""
    ws = normalize_workspace(ws)
    kpis = metrics["kpis"]
    crit = metrics["critical_counts"]
    rules = ws["scoring_rules"]
    pos = metrics["scoring"]["positive_rules"]
    neg = metrics["scoring"]["negative_rules"]
    fields = {str(r.get("field", "")) for r in rules}
    automations = [a for a in ws["automations"] if a["enabled"]]

    def has_auto(triggers, actions):
        return any(a["trigger"] in triggers and a["action"] in actions
                   for a in automations)

    overdue_base = metrics["overdue_baseline_count"]
    coverage = 1 - kpis["overdue_followups"] / overdue_base \
        if overdue_base else 1
    done_tasks = sum(1 for t in ws["tasks"] if t["done"])
    forecast = metrics["reports"]["forecast"]
    weighted = forecast["weighted_forecast_inr"]
    target = forecast["target_inr"]
    reports_seen = set(ws["reports_viewed"])
    if ws["forecast"]["viewed"]:
        reports_seen.add("forecast")
    by_roi = sorted(metrics["by_source"], key=lambda r: r["roi_pct"])
    worst, best = by_roi[0], by_roi[-1]
    actions = ws["source_actions"]
    outreach = ws["outreach"]
    message = outreach["message"]
    return {
        # T1
        "merged_six": (metrics["merged_valid_count"] >= 6,
                       f"{metrics['merged_valid_count']} of 8 merged",
                       "Merge at least 6 of the 8 duplicate records."),
        "duplicates_zero": (kpis["duplicates_remaining"] == 0,
                            f"{kpis['duplicates_remaining']} duplicates left",
                            "Merge every remaining duplicate."),
        "no_originals_deleted": (
            metrics["merged_valid_count"] == metrics["removed_count"]
            and metrics["removed_count"] > 0
            and kpis["active_leads"] >= 112,
            f"{kpis['active_leads']} active leads",
            "Only merge duplicate copies — keep all 112 originals."),
        # T2
        "six_positive": (pos >= 6, f"{pos} positive rules",
                         "Add positive rules: engagement, budget, "
                         "recency, source, deal value, lead type."),
        "two_negative": (neg >= 2, f"{neg} negative rules",
                         "Penalise stale recency and low engagement."),
        "field_diversity": (len(fields) >= 4, f"{len(fields)} fields",
                            "Use at least 4 different lead fields."),
        "hot_band": (5 <= kpis["hot"] <= 40, f"{kpis['hot']} hot leads",
                     "Tune points so hot means truly prioritised."),
        "cold_exists": (kpis["cold"] >= 10, f"{kpis['cold']} cold leads",
                        "The model should also identify cold leads."),
        # T3
        "auto_assignment": (
            metrics["assignment"]["effective_mode"] != "manual",
            metrics["assignment"]["effective_mode"],
            "Switch assignment to round_robin, city or language."),
        "no_unowned": (kpis["unowned"] == 0,
                       f"{kpis['unowned']} unowned",
                       "Auto-assign so every lead has an owner."),
        "sla_set": (ws["assignment"]["sla_hours"] <= 24,
                    f"{ws['assignment']['sla_hours']:g}h SLA",
                    "Set the first-response SLA to 24h or less."),
        "owner_balance": (metrics["assignment"]["balance_spread"] <= 10,
                          f"spread {metrics['assignment']['balance_spread']}",
                          "Balance load across the 4 owners."),
        # T4
        "moves_made": (len(ws["pipeline_moves"]) >= 8,
                       f"{len(ws['pipeline_moves'])} moves",
                       "Move at least 8 leads to their true stage."),
        "hot_not_stuck": (metrics["hot_stuck_new_count"] == 0,
                          f"{metrics['hot_stuck_new_count']} hot in New",
                          "Qualify every hot lead out of New."),
        "qualified_growth": (kpis["qualified_plus"] >= 55,
                             f"{kpis['qualified_plus']} qualified+",
                             "Qualify hot/warm leads into the pipeline."),
        "lost_reasons_done": (kpis["lost_without_reason"] == 0,
                              f"{kpis['lost_without_reason']} missing",
                              "Record a reason for every lost lead."),
        # T5
        "overdue_cleared": (kpis["overdue_followups"] <= 5,
                            f"{kpis['overdue_followups']} overdue",
                            "Follow up overdue leads until <= 5 remain."),
        "overdue_coverage": (coverage >= 0.8,
                             f"{round(coverage * 100)}% covered",
                             "Work at least 80% of the overdue backlog."),
        "hot_followed": (crit["hot_no_followup"] == 0,
                         f"{crit['hot_no_followup']} hot waiting",
                         "Follow up hot leads or automate hot -> task."),
        "tasks_worked": (done_tasks >= 5
                         or len(ws["followups_done"]) >= 20,
                         f"{done_tasks} tasks done, "
                         f"{len(ws['followups_done'])} follow-ups",
                         "Create and complete follow-up tasks."),
        # T6
        "two_enabled": (len(automations) >= 2,
                        f"{len(automations)} enabled",
                        "Enable at least 2 automations."),
        "assign_automation": (
            has_auto({"new_lead"}, {"assign_owner"}),
            "enabled" if has_auto({"new_lead"}, {"assign_owner"})
            else "missing",
            "Add new_lead -> assign_owner, enabled."),
        "followup_automation": (
            has_auto({"hot_lead", "untouched_48h", "overdue_followup"},
                     {"create_task", "schedule_followup",
                      "send_reminder", "escalate"}),
            "enabled" if has_auto(
                {"hot_lead", "untouched_48h", "overdue_followup"},
                {"create_task", "schedule_followup", "send_reminder",
                 "escalate"}) else "missing",
            "Add hot/untouched -> create task or reminder, enabled."),
        "nurture_automation": (
            has_auto({"cold_lead", "stage_change", "demo_booked"},
                     {"send_whatsapp", "send_email"}),
            "enabled" if has_auto(
                {"cold_lead", "stage_change", "demo_booked"},
                {"send_whatsapp", "send_email"}) else "missing",
            "Add cold_lead -> send WhatsApp/email nurture, enabled."),
        # T7
        "forecast_viewed": (ws["forecast"]["viewed"],
                            "viewed" if ws["forecast"]["viewed"]
                            else "not viewed",
                            "Open the forecast report."),
        "target_set": (bool(target and target > 0),
                       f"Rs {int(target):,}" if target else "no target",
                       "Set a monthly forecast target."),
        "reports_explored": (len(reports_seen) >= 2,
                             f"{len(reports_seen)} reports",
                             "Explore at least 2 reports."),
        "weighted_sane": (0 < weighted < kpis["pipeline_value_inr"]
                          + kpis["won_value_inr"],
                          f"weighted Rs {int(weighted):,} vs pipeline "
                          f"Rs {kpis['pipeline_value_inr']:,}",
                          "Weighted forecast must discount raw pipeline."),
        "target_sane": (bool(target and 0.5 * weighted <= target
                             <= 2 * weighted),
                        f"target Rs {int(target):,} vs weighted "
                        f"Rs {int(weighted):,}" if target else "no target",
                        "Keep the target within 0.5x-2x of weighted "
                        "forecast."),
        # T8
        "roi_viewed": ("source_roi" in reports_seen,
                       "viewed" if "source_roi" in reports_seen
                       else "not viewed",
                       "Open the source ROI report."),
        "scale_best": (actions.get(best["source"]) == "scale",
                       f"{best['source']} ROI {best['roi_pct']}% -> "
                       f"{actions.get(best['source'], 'no action')}",
                       f"Scale {best['source']}, the best-ROI source."),
        "fix_worst": (actions.get(worst["source"]) in ("pause", "fix"),
                      f"{worst['source']} ROI {worst['roi_pct']}% -> "
                      f"{actions.get(worst['source'], 'no action')}",
                      f"Pause or fix {worst['source']}, the worst-ROI "
                      "source."),
        "three_actions": (len(actions) >= 3,
                          f"{len(actions)} source actions",
                          "Set actions for at least 3 sources."),
        # T9
        "cold_identified": (len(rules) >= 3 and kpis["cold"] >= 10,
                            f"{kpis['cold']} cold leads",
                            "Scoring must identify the cold segment."),
        "target_cold": (outreach["target_segment"].strip().lower()
                        == "cold",
                        outreach["target_segment"] or "not set",
                        "Target the cold segment."),
        "channel_set": (outreach["channel"].strip().lower()
                        in ("whatsapp", "email"),
                        outreach["channel"] or "not set",
                        "Pick WhatsApp or email."),
        "message_quality": (len(message.strip()) >= 40
                            and ("{{first_name}}" in message
                                 or bool(outreach["offer"].strip())),
                            f"{len(message.strip())} chars"
                            + (", personalised"
                               if "{{first_name}}" in message else ""),
                            "Write 40+ chars with {{first_name}} and "
                            "a real offer."),
        "sent": (outreach["sent"], "sent" if outreach["sent"]
                 else "not sent", "Send the rescue outreach."),
        # T10
        "rubric_85": (metrics["score"] >= CAPSTONE_PASS_SCORE,
                      f"{metrics['score']}/100",
                      "Lift every rubric area: " + ", ".join(
                          f"{k} {v}" for k, v in
                          metrics["rubric"]["parts"].items())),
        "no_critical": (not metrics["criticals"],
                        f"{len(metrics['criticals'])} critical types, "
                        f"{sum(crit.values())} leads",
                        "; ".join(f"{c['label']}: {c['count']}"
                                  for c in metrics["criticals"])
                        or "clean"),
        "scoring_model": (pos >= 6 and neg >= 2,
                          f"{pos} positive / {neg} negative",
                          "Build the full 6+/2+ scoring model."),
        "owned_sla": (kpis["unowned"] == 0
                      and ws["assignment"]["sla_hours"] <= 24,
                      f"{kpis['unowned']} unowned, "
                      f"{ws['assignment']['sla_hours']:g}h SLA",
                      "Own every lead with an SLA of 24h or less."),
        "forecast_roi": (ws["forecast"]["viewed"]
                         and len(actions) >= 2,
                         f"forecast {'viewed' if ws['forecast']['viewed'] else 'not viewed'}, "
                         f"{len(actions)} source actions",
                         "View the forecast and act on source ROI."),
    }


def grade(task_id, workspace, metrics=None):
    """Grade one task: criteria target vs achieved. ``metrics`` may be
    passed in (apply_workspace output) to avoid recomputing."""
    task = TASK_BY_ID[int(task_id)]
    ws = normalize_workspace(workspace)
    metrics = metrics if metrics is not None else apply_workspace(ws)
    checks = _checks(ws, metrics)
    results, score = [], 0
    for crit in task["criteria"]:
        met, achieved, feedback = checks.get(
            crit["key"], (False, None, crit["hint"]))
        if met:
            score += crit["weight"]
        results.append({"key": crit["key"], "label": crit["label"],
                        "target": crit["target"], "achieved": achieved,
                        "met": bool(met), "passed": bool(met),
                        "weight": crit["weight"], "section": crit["section"],
                        "hint": crit["hint"],
                        "feedback": f"Correct — {achieved}" if met
                        else feedback})
    threshold = CAPSTONE_PASS_SCORE if task["id"] == 10 else PASS_SCORE
    critical_ok = all(r["met"] for r, c in zip(results, task["criteria"])
                      if c["critical"])
    passed = score >= threshold and critical_ok
    return {
        "task_id": task["id"], "title": task["title"], "score": score,
        "passed": passed, "pass_threshold": threshold,
        "criteria_results": results,
        "critical_failures": metrics["criticals"],
        "critical_counts": metrics["critical_counts"],
        "rubric": metrics["rubric"], "kpis": metrics["kpis"],
        "by_source": metrics["by_source"], "funnel": metrics["funnel"],
        "xp_earned": task["xp"] if passed else 0,
        "xp_awarded": task["xp"] if passed else 0,
        "feedback": (f"Task passed — +{task['xp']} XP. "
                     + ("Capstone meets the 85/100 standard."
                        if task["id"] == 10 else "Next task is unlocked.")
                     if passed else
                     f"Not yet ({score}/100, need {threshold} and every "
                     "critical criterion). " +
                     " ".join(r["feedback"] for r in results
                              if not r["met"])),
        "next_task_id": task["id"] + 1 if passed and task["id"] < 10
        else None,
    }


def grade_task(task_id, workspace, metrics=None):
    return grade(task_id, workspace, metrics)


def reference_workspace(task_id=None):
    """A correct full-CRM solution; passes every task (tests + hints)."""
    leads = seeded_leads()
    ws = guided_workspace()
    ws["mode"] = "independent" if task_id == 10 else "guided"
    ws["scoring_rules"] = [
        {"field": "engagement", "operator": ">=", "value": 70,
         "points": 30},
        {"field": "budget_inr", "operator": ">=", "value": 100000,
         "points": 25},
        {"field": "recency_hours", "operator": "<=", "value": 24,
         "points": 20},
        {"field": "source", "operator": "==", "value": "Referral",
         "points": 15},
        {"field": "deal_value_inr", "operator": ">=", "value": 100000,
         "points": 10},
        {"field": "lead_type", "operator": "==", "value": "B2B retail",
         "points": 10},
        {"field": "recency_hours", "operator": ">", "value": 168,
         "points": -20},
        {"field": "engagement", "operator": "<", "value": 30,
         "points": -15},
    ]
    ws["assignment"] = {"mode": "round_robin", "sla_hours": 4}
    ws["automations"] = [
        {"id": "a1", "name": "Assign new leads", "trigger": "new_lead",
         "action": "assign_owner", "enabled": True},
        {"id": "a2", "name": "Hot lead task", "trigger": "hot_lead",
         "action": "create_task", "enabled": True},
        {"id": "a3", "name": "Untouched reminder",
         "trigger": "untouched_48h", "action": "send_reminder",
         "enabled": True},
        {"id": "a4", "name": "Cold nurture", "trigger": "cold_lead",
         "action": "send_whatsapp", "enabled": True},
    ]
    ws["merged_duplicate_ids"] = [l["id"] for l in leads
                                  if l["is_duplicate"]]
    reasons = ["No response after follow-ups", "Price too high",
               "Budget postponed"]
    ws["lost_reasons"] = {
        str(l["id"]): l["lost_reason"] or reasons[i % len(reasons)]
        for i, l in enumerate(l for l in leads if l["stage"] == "Lost")}
    ws["reports_viewed"] = ["forecast", "source_roi", "funnel",
                            "lost_reasons", "response_vs_conversion"]
    ws["outreach"] = {
        "target_segment": "cold", "channel": "WhatsApp",
        "message": "Vanakkam {{first_name}}, festive wholesale kurtis "
                   "from Kavya Clothing are ready — reply for the free "
                   "price list and a first-order offer.",
        "offer": "Free wholesale price list + first-order offer",
        "sent": True,
    }
    metrics = apply_workspace(ws)
    by_roi = sorted(metrics["by_source"], key=lambda r: r["roi_pct"])
    ws["source_actions"] = {by_roi[-1]["source"]: "scale",
                            by_roi[-2]["source"]: "scale",
                            by_roi[0]["source"]: "fix"}
    weighted = metrics["kpis"]["weighted_forecast_inr"]
    ws["forecast"] = {"viewed": True, "period": "month",
                      "target_inr": int(round(weighted * 1.05 / 50000)
                                        * 50000)}
    moves = {}
    for lead in metrics["leads"]:
        if lead["temperature"] == "hot" and lead["stage"] in (
                "New", "Contacted"):
            moves[str(lead["id"])] = "Qualified"
        elif lead["stage"] == "Qualified" and lead["engagement"] >= 80:
            moves[str(lead["id"])] = "Demo"
        elif lead["stage"] == "Demo" and lead["engagement"] >= 90:
            moves[str(lead["id"])] = "Negotiation"
        elif lead["untouched"]:
            moves[str(lead["id"])] = "Contacted"
    ws["pipeline_moves"] = moves
    followups = sorted({l["id"] for l in metrics["leads"]
                        if l["overdue"] or (l["temperature"] == "hot"
                                            and l["stage"] in
                                            ("New", "Contacted",
                                             "Qualified", "Demo",
                                             "Negotiation"))})
    ws["followups_done"] = followups
    ws["tasks"] = [{"id": f"t{i + 1}", "title": "Follow up lead",
                    "lead_id": lead_id, "due_in_hours": 24, "done": True,
                    "owner_id": None}
                   for i, lead_id in enumerate(followups[:8])]
    return ws
