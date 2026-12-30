"""GA4 Lab student missions (10 sequential analytics jobs, 870 XP).

Definitions are plain serialisable data for the frontend assignments
inbox / brief / live checklist; grading stays on the backend and is
deterministic: answers are checked against truths computed from the
seeded dataset in ``ga4lab`` (same data the student sees).  Answer
shapes are deliberately tolerant of key aliases so the frontend can
send natural field names; canonical shapes are in each brief.

Simulated educational data only; fictional clothing brand, INR, AOV
Rs.1,499.  Own GA4 Lab branding, no third-party assets.
"""
import copy
import re

from .ga4lab import EVENT_NAMES, truths

XP_SEQUENCE = [50, 60, 60, 80, 70, 100, 80, 60, 80, 230]  # total 870
PASS_SCORE = 70
REPORT_PASS_SCORE = 85


def _c(key, label, target, section, hint, weight, critical=False):
    return {"key": key, "label": label, "target": target,
            "section": section, "hint": hint, "weight": weight,
            "critical": critical}


TASKS = [
    {"id": 1, "slug": "read-traffic-source", "xp": 50, "mode": "guided",
     "title": "Read the traffic source report",
     "client": "Kavya, owner of a fictional Coimbatore clothing store",
     "brief": "Kavya asks a simple question: where do most visitors come "
              "from? Open Traffic acquisition and name the channel with "
              "the most sessions in the last 30 days. "
              "Send answers: {channel, metric: 'sessions'}.",
     "guided_hint": "Reports > Acquisition > Traffic acquisition, sort "
                    "by Sessions. Source / medium shows where each "
                    "channel comes from.",
     "criteria": [
         _c("top_channel", "Top channel by sessions named correctly",
            "Channel with the highest sessions", "acquisition",
            "Sort the channel table by Sessions, highest first.", 80, True),
         _c("metric_basis", "Judged on sessions (not users or revenue)",
            "metric = sessions", "acquisition",
            "The brief asks for sessions — say so in your answer.", 20),
     ]},
    {"id": 2, "slug": "best-roas-channel", "xp": 60, "mode": "guided",
     "title": "Which channel earns the best ROAS?",
     "client": "Kavya — deciding where the next rupee goes",
     "brief": "Traffic is not money. Among channels with spend, find the "
              "one with the best ROAS (revenue / spend) and report its "
              "ROAS. Send answers: {channel, roas}.",
     "guided_hint": "ROAS = purchase revenue / cost. Compare only "
                    "channels that actually spend money.",
     "criteria": [
         _c("best_roas_channel", "Best-ROAS channel named correctly",
            "Highest revenue / spend among paid channels", "acquisition",
            "Divide revenue by spend for Paid Search, Organic Social, "
            "WhatsApp Referral and Email.", 70, True),
         _c("roas_value", "ROAS value correct (within 10%)",
            "Revenue / spend for that channel", "acquisition",
            "Use the channel row's revenue and spend, e.g. 6,30,000 / "
            "2,80,000 = 2.25.", 30),
     ]},
    {"id": 3, "slug": "mark-key-event", "xp": 60, "mode": "guided",
     "title": "Mark purchase as a key event",
     "client": "Kavya — 'the dashboard shows everything, means nothing'",
     "brief": "Clean up measurement: mark purchase as a key event so "
              "reports highlight real orders. Do NOT mark page_view — "
              "every visit is not a conversion. "
              "Send answers: {key_events: [...]}.",
     "guided_hint": "Admin > Events: toggle 'Mark as key event' only for "
                    "events that mean business value.",
     "criteria": [
         _c("purchase_key", "purchase is marked as a key event",
            "key_events includes purchase", "admin",
            "purchase is the order event — it must be a key event.", 60, True),
         _c("page_view_not_key", "page_view is NOT a key event",
            "key_events excludes page_view", "admin",
            "page_view fires on every page; marking it inflates "
            "conversions.", 25, True),
         _c("focused_set", "Key-event set stays focused (3 or fewer)",
            "At most 3 key events", "admin",
            "purchase plus maybe generate_lead / click_whatsapp is "
            "enough.", 15),
     ]},
    {"id": 4, "slug": "remarketing-audience", "xp": 80, "mode": "guided",
     "title": "Build a remarketing audience",
     "client": "Kavya — festive sale, win back window shoppers",
     "brief": "Build an audience of people who showed buying intent but "
              "did not buy: include view_item and/or add_to_cart, "
              "exclude purchase, with a sensible membership duration. "
              "Send answers: {audience: {name, include: [...], "
              "exclude: [...], membership_days}}.",
     "guided_hint": "Admin > Audiences: include intent events, exclude "
                    "purchasers so you do not pay to chase buyers.",
     "criteria": [
         _c("intent_include", "Includes view_item and/or add_to_cart",
            "include contains view_item or add_to_cart", "audiences",
            "Intent = viewed a product or added to cart.", 35, True),
         _c("exclude_purchase", "Excludes purchase",
            "exclude contains purchase", "audiences",
            "People who already bought should leave the audience.", 35, True),
         _c("membership", "Membership duration 7-90 days",
            "membership_days between 7 and 90", "audiences",
            "30 days fits a clothing buying cycle.", 20),
         _c("named", "Audience has a clear name",
            "name is not empty", "audiences",
            "Name it like 'Viewed or carted, no purchase — 30d'.", 10),
     ]},
    {"id": 5, "slug": "funnel-drop-off", "xp": 70, "mode": "guided",
     "title": "Diagnose the funnel drop-off",
     "client": "Kavya — 'people add to cart, then vanish'",
     "brief": "Open the ecommerce funnel (session_start, view_item, "
              "add_to_cart, begin_checkout, purchase) and name the step "
              "transition with the biggest percentage drop. "
              "Send answers: {from_step, to_step, drop_pct}.",
     "guided_hint": "Explore > Funnel exploration. Compare each step "
                    "with the previous one, not with the first.",
     "criteria": [
         _c("drop_step", "Biggest drop-off transition named correctly",
            "Transition with the highest drop %", "explore",
            "Check add_to_cart -> begin_checkout carefully.", 80, True),
         _c("drop_pct", "Drop percentage correct (within 5 points)",
            "Drop % for that transition", "explore",
            "drop % = 100 x (1 - next step / this step).", 20),
     ]},
    {"id": 6, "slug": "mobile-problem", "xp": 100, "mode": "guided",
     "title": "Diagnose the mobile problem",
     "client": "Kavya — 'everyone is on phones, orders are not'",
     "brief": "Compare devices. Name the device that brings most traffic "
              "but converts worst, and pick the most likely cause: "
              "mobile checkout friction (slow pages, long forms, payment "
              "steps) — not 'low traffic'. "
              "Send answers: {device, cause, evidence_metric}.",
     "guided_hint": "Reports > Tech > Tech details, break down by device "
                    "category and compare conversion rate.",
     "criteria": [
         _c("device", "Problem device named correctly",
            "Device with most sessions, lowest conversion", "tech",
            "Mobile is the majority of sessions.", 50, True),
         _c("cause", "Likely cause is mobile checkout/UX friction",
            "cause mentions checkout, speed, form, payment or UX friction",
            "tech", "Think friction after add_to_cart on a small screen.",
            30, True),
         _c("evidence", "Evidence metric cited (conversion rate)",
            "evidence_metric mentions conversion", "tech",
            "Cite mobile vs desktop conversion rate as proof.", 20),
     ]},
    {"id": 7, "slug": "campaign-comparison", "xp": 80, "mode": "guided",
     "title": "Compare the two Search campaigns",
     "client": "Kavya — one campaign must lose budget",
     "brief": "Two Paid Search campaigns are running: 'Search - Kurtis "
              "Core' and 'Search - Saree Generic'. Name the one with the "
              "better (lower) CPA and report that CPA. "
              "Send answers: {campaign, cpa}.",
     "guided_hint": "CPA = spend / orders. Lower is better; ROAS moves "
                    "the opposite way.",
     "criteria": [
         _c("better_campaign", "Lower-CPA campaign named correctly",
            "Campaign with the lowest CPA", "acquisition",
            "Compare spend / orders for both Search campaigns.", 70, True),
         _c("cpa_value", "CPA value correct (within 10%)",
            "Spend / orders for that campaign (INR)", "acquisition",
            "Use the campaign row's spend and orders.", 30),
     ]},
    {"id": 8, "slug": "realtime-verification", "xp": 60, "mode": "guided",
     "title": "Verify tracking in Realtime",
     "client": "Kavya — 'is tracking even working today?'",
     "brief": "Open the Realtime report, confirm active users and events "
              "are flowing, and name one event you verified. "
              "Send answers: {realtime_checked: true, event_name}.",
     "guided_hint": "Reports > Realtime shows the last 30 minutes. Any "
                    "real event name from the stream counts.",
     "criteria": [
         _c("checked", "Realtime report was checked",
            "realtime_checked = true", "realtime",
            "Open Realtime and look at active users first.", 50, True),
         _c("event_verified", "A real event name was verified",
            "event_name is a tracked event", "realtime",
            "page_view, view_item, purchase etc. are tracked events.",
            50, True),
     ]},
    {"id": 9, "slug": "custom-exploration", "xp": 80, "mode": "guided",
     "title": "Build a custom exploration",
     "client": "Kavya — 'show me conversion by device and channel'",
     "brief": "Build a free-form exploration that can answer which "
              "device/channel combinations convert: pick valid dimensions "
              "(include device or channel) and valid metrics (include a "
              "conversion, orders or revenue metric). "
              "Send answers: {exploration: {dimensions: [...], "
              "metrics: [...]}}.",
     "guided_hint": "Explore > Free-form: rows are dimensions, values "
                    "are metrics. Names must be real fields.",
     "criteria": [
         _c("dimensions", "Valid dimension incl. device or channel",
            "dimensions contains device/channel (valid names only)",
            "explore", "Use device_category, session_channel, city...",
            35, True),
         _c("metrics", "Valid metric incl. conversion/orders/revenue",
            "metrics contains conversion_rate, orders or revenue",
            "explore", "Sessions alone cannot show conversion quality.",
            35, True),
         _c("valid_combo", "Dimension/metric combination is valid",
            "No unknown fields, at least 1 of each", "explore",
            "Every name must be a real dimension or metric.", 30, True),
     ]},
    {"id": 10, "slug": "client-insight-report", "xp": 230, "mode": "independent",
     "title": "Client insight report: where should budget go?",
     "client": "Kavya — monthly review, decision needed",
     "brief": "Write the monthly insight: state the finding (which "
              "channel earns the best ROAS), cite the evidence metric "
              "with its number, recommend the next budget move, give a "
              "correct ROAS calculation, and supply UTM parameters for "
              "the next campaign link. Score at least 85/100 to pass. "
              "Send answers: {report: {finding, evidence_metric, "
              "recommendation, roas, utm: {source, medium, campaign}}}.",
     "guided_hint": "Finding -> evidence number -> recommendation. "
                    "ROAS = revenue / spend. UTMs: utm_source, "
                    "utm_medium, utm_campaign, lowercase, no spaces.",
     "criteria": [
         _c("finding", "Finding names the best-ROAS channel",
            "finding mentions Paid Search and ROAS/revenue", "report",
            "Say plainly which channel earns best and why it matters.",
            20, True),
         _c("evidence", "Evidence metric cited with a number",
            "evidence_metric names a metric and a value", "report",
            "e.g. 'ROAS 2.3 on Rs.2.8 lakh spend'.", 20, True),
         _c("recommendation", "Recommendation is a clear budget action",
            "recommendation shifts/increases budget to the winner",
            "report", "Recommend moving budget toward what works.", 15),
         _c("roas_math", "ROAS maths correct (within 10%)",
            "report.roas = revenue / spend for Paid Search", "report",
            "Divide Paid Search revenue by its spend.", 25, True),
         _c("utm", "UTM source, medium and campaign all present",
            "utm.source, utm.medium, utm.campaign (no spaces)", "report",
            "e.g. source=google, medium=cpc, campaign=kurtis_core.",
            20, True),
     ]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}

_CHANNEL_ALIASES = {
    "paid search": "Paid Search", "google / cpc": "Paid Search",
    "google/cpc": "Paid Search", "google cpc": "Paid Search",
    "cpc": "Paid Search", "organic search": "Organic Search",
    "google / organic": "Organic Search", "google/organic": "Organic Search",
    "organic": "Organic Search", "direct": "Direct",
    "(direct) / (none)": "Direct", "organic social": "Organic Social",
    "instagram": "Organic Social", "instagram / organic_social":
    "Organic Social", "whatsapp referral": "WhatsApp Referral",
    "whatsapp": "WhatsApp Referral", "email": "Email",
    "newsletter / email": "Email",
}
_DIMENSIONS = {"device", "device_category", "channel", "session_channel",
               "session_default_channel_group", "source", "medium",
               "source_medium", "session_source", "session_medium",
               "city", "page", "page_path", "landing_page", "campaign",
               "session_campaign", "date", "event_name", "new_vs_returning"}
_METRICS = {"sessions", "users", "active_users", "new_users",
            "engaged_sessions", "engagement_rate", "orders", "purchases",
            "conversions", "key_events", "conversion_rate",
            "session_conversion_rate", "revenue", "purchase_revenue",
            "total_revenue", "event_count", "average_engagement_time",
            "bounce_rate"}


def public_tasks(progress=None):
    """Tasks + sequential status (locked/available/passed) + XP totals."""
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
                      "locked": status == "locked",
                      "passed": passed,
                      "best_score": entry.get("best_score", 0),
                      "attempts": entry.get("attempts", 0),
                      "xp_earned": task["xp"] if passed else 0})
    return {"lab": "GA4 Lab",
            "label": "SIMULATED educational data — not a real analytics "
                     "property",
            "tasks": tasks, "total_xp": sum(t["xp"] for t in TASKS),
            "xp_earned": sum(t["xp_earned"] for t in tasks),
            "passed_count": sum(1 for t in tasks if t["passed"]),
            "progress": [progress[k] for k in sorted(progress)]}


def _norm(value):
    return re.sub(r"\s+", " ", str(value or "").strip().lower())


def _channel(value):
    return _CHANNEL_ALIASES.get(_norm(value))


def _get(answers, *keys):
    for key in keys:
        if isinstance(answers, dict) and answers.get(key) not in (None, ""):
            return answers[key]
    return None


def _number(value):
    if isinstance(value, (int, float)):
        return float(value)
    match = re.search(r"-?\d[\d,]*\.?\d*", str(value or ""))
    return float(match.group().replace(",", "")) if match else None


def _close(value, target, tol_pct=10):
    num = _number(value)
    return num is not None and target and abs(num - target) <= \
        abs(target) * tol_pct / 100


def _str_list(value):
    if isinstance(value, (list, tuple)):
        out = []
        for item in value:
            if isinstance(item, dict):
                out.append(_norm(item.get("event_name") or item.get("event")
                                 or item.get("name") or item.get("condition")
                                 or ""))
            else:
                out.append(_norm(item))
        return [x for x in out if x]
    if isinstance(value, str):
        return [_norm(x) for x in re.split(r"[,;]", value) if x.strip()]
    return []


def _checks(task_id, answers, t):
    """Return {criterion_key: (met, achieved, feedback)}."""
    a = answers if isinstance(answers, dict) else {}
    if task_id == 1:
        ch = _channel(_get(a, "channel", "top_channel", "traffic_source",
                           "source_medium", "answer"))
        metric = _norm(_get(a, "metric", "metric_basis", "basis"))
        return {
            "top_channel": (ch == t["top_channel_by_sessions"], ch,
                            f"{t['top_channel_by_sessions']} has the most "
                            f"sessions ({t['top_channel_sessions']:,})."),
            "metric_basis": (metric == "sessions", metric or None,
                             "Judge traffic volume on sessions."),
        }
    if task_id == 2:
        ch = _channel(_get(a, "channel", "best_channel", "answer"))
        roas = _get(a, "roas", "roas_value", "value")
        return {
            "best_roas_channel": (ch == t["best_roas_channel"], ch,
                                  f"{t['best_roas_channel']} has the best "
                                  f"ROAS ({t['best_roas']})."),
            "roas_value": (_close(roas, t["best_roas"]), roas,
                           f"Paid Search ROAS is about {t['best_roas']} "
                           "(revenue / spend)."),
        }
    if task_id == 3:
        events = _str_list(_get(a, "key_events", "keyEvents", "events"))
        return {
            "purchase_key": ("purchase" in events, events,
                             "purchase must be a key event."),
            "page_view_not_key": (bool(events) and "page_view" not in events,
                                  events,
                                  "page_view is not a conversion."),
            "focused_set": (0 < len(events) <= 3, len(events),
                            "Keep key events to 3 or fewer."),
        }
    if task_id == 4:
        aud = a.get("audience") if isinstance(a.get("audience"), dict) else a
        include = _str_list(_get(aud, "include", "include_events",
                                 "conditions", "include_conditions"))
        exclude = _str_list(_get(aud, "exclude", "exclude_events",
                                 "exclude_conditions", "exclusions"))
        days = _number(_get(aud, "membership_days", "membership_duration",
                            "duration_days", "days"))
        name = _get(aud, "name", "audience_name")
        intent = [e for e in include if "view_item" in e
                  or "add_to_cart" in e]
        return {
            "intent_include": (bool(intent), include,
                               "Include view_item and/or add_to_cart."),
            "exclude_purchase": (any("purchase" in e for e in exclude),
                                 exclude, "Exclude purchasers."),
            "membership": (days is not None and 7 <= days <= 90, days,
                           "Membership of 7-90 days (30 is ideal)."),
            "named": (bool(_norm(name)), name,
                      "Give the audience a clear name."),
        }
    if task_id == 5:
        drop = t["funnel_biggest_drop"]
        text = _norm(_get(a, "step", "drop_step", "transition", "answer"))
        from_step = _norm(_get(a, "from_step", "from", "step_from"))
        to_step = _norm(_get(a, "to_step", "to", "step_to"))
        correct = (from_step == drop["from_step"]
                   and to_step == drop["to_step"]) or (
                       drop["from_step"] in text
                       and drop["to_step"] in text)
        pct = _get(a, "drop_pct", "drop_percentage", "drop_percent", "value")
        num = _number(pct)
        return {
            "drop_step": (correct, text or f"{from_step} -> {to_step}",
                          f"Biggest drop is {drop['from_step']} -> "
                          f"{drop['to_step']} ({drop['drop_pct']}%)."),
            "drop_pct": (num is not None
                         and abs(num - drop["drop_pct"]) <= 5, pct,
                         f"Drop is about {drop['drop_pct']}%."),
        }
    if task_id == 6:
        device = _norm(_get(a, "device", "device_category", "answer"))
        cause = _norm(_get(a, "cause", "reason", "diagnosis"))
        evidence = _norm(_get(a, "evidence_metric", "evidence", "metric"))
        cause_ok = any(w in cause for w in (
            "checkout", "slow", "speed", "form", "payment", "friction",
            "ux", "loading", "mobile experience", "usability"))
        return {
            "device": (device == "mobile", device,
                       f"Mobile is {t['mobile_session_share_pct']}% of "
                       f"sessions but converts at "
                       f"{t['mobile']['conversion_rate']}% vs desktop "
                       f"{t['desktop']['conversion_rate']}%."),
            "cause": (cause_ok, cause or None,
                      "Likely cause: mobile checkout/UX friction."),
            "evidence": ("conversion" in evidence, evidence or None,
                         "Cite conversion rate by device as evidence."),
        }
    if task_id == 7:
        campaign = _norm(_get(a, "campaign", "better_campaign",
                              "selected_campaign", "answer"))
        target = _norm(t["better_cpa_campaign"])
        correct = campaign == target or (
            "kurtis" in campaign and "kurtis" in target) or (
            "saree" in campaign and "saree" in target)
        cpa = _get(a, "cpa", "cpa_inr", "value")
        return {
            "better_campaign": (correct, campaign or None,
                                f"{t['better_cpa_campaign']} has the lower "
                                f"CPA (Rs.{t['better_cpa_campaign_cpa']})."),
            "cpa_value": (_close(cpa, t["better_cpa_campaign_cpa"]), cpa,
                          f"Its CPA is about "
                          f"Rs.{t['better_cpa_campaign_cpa']}."),
        }
    if task_id == 8:
        checked = _get(a, "realtime_checked", "checked", "verified")
        event = _norm(_get(a, "event_name", "event", "verified_event"))
        return {
            "checked": (checked is True or _norm(checked) in ("true", "yes"),
                        checked, "Confirm you opened Realtime."),
            "event_verified": (event in EVENT_NAMES, event or None,
                               "Name a tracked event, e.g. page_view or "
                               "purchase."),
        }
    if task_id == 9:
        exp = a.get("exploration") if isinstance(
            a.get("exploration"), dict) else a
        dims = [_norm(d).replace(" ", "_")
                for d in _str_list(_get(exp, "dimensions", "dimension",
                                        "rows"))]
        mets = [_norm(m).replace(" ", "_")
                for m in _str_list(_get(exp, "metrics", "metric",
                                        "values", "columns"))]
        dim_ok = bool(dims) and all(d in _DIMENSIONS for d in dims) and any(
            d in ("device", "device_category", "channel", "session_channel",
                  "session_default_channel_group") for d in dims)
        met_ok = bool(mets) and all(m in _METRICS for m in mets) and any(
            m in ("conversion_rate", "session_conversion_rate", "orders",
                  "purchases", "conversions", "revenue", "purchase_revenue",
                  "total_revenue") for m in mets)
        valid = bool(dims and mets) and all(
            d in _DIMENSIONS for d in dims) and all(
            m in _METRICS for m in mets)
        return {
            "dimensions": (dim_ok, dims,
                           "Include a valid device/channel dimension."),
            "metrics": (met_ok, mets,
                        "Include conversion_rate, orders or revenue."),
            "valid_combo": (valid, {"dimensions": dims, "metrics": mets},
                            "Use only real dimension/metric names."),
        }
    # Task 10 — client insight report rubric (pass >= 85).
    report = a.get("report") if isinstance(a.get("report"), dict) else a
    finding = _norm(_get(report, "finding", "insight", "headline"))
    evidence = _get(report, "evidence_metric", "evidence", "metric")
    evidence_text = _norm(evidence if isinstance(evidence, str)
                          else jsonish(evidence))
    recommendation = _norm(_get(report, "recommendation", "action",
                                "next_step"))
    utm = report.get("utm") if isinstance(report.get("utm"), dict) else {}
    utm = {**utm,
           "source": utm.get("source") or _get(report, "utm_source"),
           "medium": utm.get("medium") or _get(report, "utm_medium"),
           "campaign": utm.get("campaign") or _get(report, "utm_campaign")}
    roas = _get(report, "roas", "roas_value", "calculated_roas")
    if roas is None:
        revenue = _number(_get(report, "revenue", "revenue_inr"))
        spend = _number(_get(report, "spend", "spend_inr", "cost"))
        roas = revenue / spend if revenue and spend else None
    finding_ok = ("paid search" in finding or "google / cpc" in finding
                  or "google/cpc" in finding) and any(
                      w in finding for w in ("roas", "revenue", "return"))
    evidence_ok = any(w in evidence_text for w in (
        "roas", "revenue", "cpa", "conversion", "spend")) and bool(
            re.search(r"\d", evidence_text))
    rec_ok = any(w in recommendation for w in (
        "budget", "shift", "increase", "scale", "allocate", "move",
        "invest")) and any(w in recommendation for w in (
            "paid search", "search", "kurtis", "winner", "best"))
    utm_ok = all(_norm(utm[k]) and " " not in _norm(utm[k])
                 for k in ("source", "medium", "campaign"))
    return {
        "finding": (finding_ok, finding or None,
                    "Finding: Paid Search earns the best ROAS."),
        "evidence": (evidence_ok, evidence,
                     "Cite a metric with its number, e.g. ROAS "
                     f"{t['best_roas']}."),
        "recommendation": (rec_ok, recommendation or None,
                           "Recommend shifting budget to Paid Search / "
                           "the winning campaign."),
        "roas_math": (_close(roas, t["best_roas"]), roas,
                      f"Paid Search ROAS is about {t['best_roas']} "
                      "(revenue / spend)."),
        "utm": (utm_ok, utm,
                "UTM needs source, medium and campaign, no spaces."),
    }


def jsonish(value):
    if isinstance(value, dict):
        return " ".join(f"{k} {v}" for k, v in value.items())
    return str(value or "")


def grade_task(task_id, answers):
    """Grade one attempt deterministically against dataset truths."""
    task = TASK_BY_ID[int(task_id)]
    checks = _checks(task["id"], answers or {}, truths())
    results, score = [], 0
    for crit in task["criteria"]:
        met, achieved, feedback = checks.get(
            crit["key"], (False, None, crit["hint"]))
        if met:
            score += crit["weight"]
        results.append({"key": crit["key"], "label": crit["label"],
                        "target": crit["target"], "achieved": achieved,
                        "met": bool(met), "passed": bool(met),
                        "weight": crit["weight"],
                        "feedback": feedback if not met else
                        f"Correct — {feedback}"})
    threshold = REPORT_PASS_SCORE if task["id"] == 10 else PASS_SCORE
    critical_ok = all(r["met"] for r, c in zip(results, task["criteria"])
                      if c["critical"])
    passed = score >= threshold and critical_ok
    return {
        "task_id": task["id"], "title": task["title"], "score": score,
        "passed": passed, "pass_threshold": threshold,
        "criteria_results": results,
        "xp_earned": task["xp"] if passed else 0,
        "xp_awarded": task["xp"] if passed else 0,
        "feedback": (f"Task passed — +{task['xp']} XP. "
                     + ("Report meets the 85/100 client standard."
                        if task["id"] == 10 else
                        "Next task is unlocked.")
                     if passed else
                     f"Not yet ({score}/100, need {threshold} and every "
                     "critical criterion). " + " ".join(
                         r["feedback"] for r in results if not r["met"])),
        "next_task_id": task["id"] + 1 if passed and task["id"] < 10
        else None,
    }
