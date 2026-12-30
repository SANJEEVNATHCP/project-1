"""CrmLab Simulator — CRM / lead-management dashboard simulation.

Own CrmLab branding, simulated educational data only. Fictional practice
business: Kavya Clothing B2B retail (wholesale kurtis to boutiques) plus
course-enquiry leads (stitching / boutique-management course). No real
customer data, no real messages are sent, no vendor code/branding.
Deterministic: the same 120 seeded leads every run (8 planted duplicate
pairs), same workspace in = same dashboard out.

Parent wiring (do not edit urls.py here): add ``CRMLAB_URLPATTERNS`` to
apps/simulators/urls.py urlpatterns. Mounted under api/v1/simulators/.

WORKSPACE SCHEMA (frontend sends the whole workspace; every key is
optional — grading/apply is tolerant to missing keys and to int-or-str
lead ids):

    {
      "mode": "guided" | "independent",
      "scoring_rules": [            # lead-score model, points may be < 0
        {"field": "engagement", "operator": ">=", "value": 70,
         "points": 30}, ...],
        # fields: engagement, budget_inr (alias budget), deal_value_inr
        # (alias deal_value), recency_hours, response_hours, source,
        # city, language, lead_type, stage
        # operators: >=  >  <=  <  ==  !=  contains  in
        # score = clamp(sum of matched points, 0, 100)
        # temperature: hot >= 70, warm >= 40, else cold
      "assignment": {"mode": "manual" | "round_robin" | "city" |
                     "language", "sla_hours": 4},
        # manual keeps seeded owners (some leads unowned); other modes
        # auto-assign every unowned active lead. An enabled automation
        # new_lead -> assign_owner also auto-assigns (round robin).
      "automations": [
        {"id": "a1", "name": "...", "trigger": "new_lead",
         "action": "assign_owner", "enabled": true}, ...],
        # triggers: new_lead, hot_lead, untouched_48h, overdue_followup,
        #           cold_lead, stage_change, demo_booked
        # actions:  assign_owner, create_task, schedule_followup,
        #           send_whatsapp, send_email, send_reminder, escalate
      "pipeline_moves": {"<lead_id>": "<stage>", ...},
        # stages: New, Contacted, Qualified, Demo, Negotiation, Won, Lost
        # (a list of {"lead_id": .., "stage": ..} is also accepted)
      "merged_duplicate_ids": [<lead_id>, ...],
        # duplicate lead records merged away; excluded from all KPIs
      "followups_done": [<lead_id>, ...],
      "tasks": [{"id": "t1", "title": "...", "lead_id": 12,
                 "due_in_hours": 24, "done": false,
                 "owner_id": "owner-1"}, ...],
      "lost_reasons": {"<lead_id>": "<reason>", ...},
      "form": {"fields": ["name", "phone", "city"],
               "double_opt_in": true, "consent_text": "...",
               "consent_checkbox_preticked": false, "offer": "..."},
      "forecast": {"viewed": true, "period": "month",
                   "target_inr": 3500000},
      "reports_viewed": ["forecast", "source_roi", "funnel",
                         "lost_reasons", "response_vs_conversion"],
      "source_actions": {"Google Ads": "scale" | "keep" | "pause" |
                         "fix", ...},
      "outreach": {"target_segment": "cold", "channel": "WhatsApp",
                   "message": "Hi {{first_name}}, ...", "offer": "...",
                   "sent": true},
    }

Metric definitions: pipeline_value = sum(deal value, open stages);
weighted_pipeline = sum(deal x stage probability, open stages);
weighted_forecast = weighted_pipeline + won value;
conversion_pct = won / active leads; closed_win_rate_pct =
won / (won + lost); overdue = open lead, last activity > 48h ago, no
follow-up done; untouched = stage New, never responded to, created
> 48h ago, no follow-up done.
"""
import copy
import hashlib
import json
import random

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "crmlab-engine-v1"
LABEL = "SIMULATED educational data — fictional leads, no real CRM"
LAB_NAME = "CrmLab Simulator"
BRAND = "Kavya Clothing (fictional practice brand)"
LEAD_COUNT = 120
DUPLICATE_PAIRS = 8
HOT_THRESHOLD = 70
WARM_THRESHOLD = 40

STAGES = ["New", "Contacted", "Qualified", "Demo", "Negotiation",
          "Won", "Lost"]
OPEN_STAGES = STAGES[:5]
STAGE_PROBABILITY = {"New": 10, "Contacted": 20, "Qualified": 40,
                     "Demo": 60, "Negotiation": 80, "Won": 100,
                     "Lost": 0}
SOURCES = ["Google Ads", "Instagram", "WhatsApp", "Website form",
           "Referral"]
# Simulated monthly spend per source (for CPL / ROI report).
SOURCE_SPEND_INR = {"Google Ads": 90000, "Instagram": 30000,
                    "WhatsApp": 15000, "Website form": 15000,
                    "Referral": 8000}
_UTM = {"Google Ads": ("google", "cpc", "kurtis_wholesale_search"),
        "Instagram": ("instagram", "social", "festive_reel_lead"),
        "WhatsApp": ("whatsapp", "chat", "click_to_whatsapp"),
        "Website form": ("website", "organic", "contact_form"),
        "Referral": ("referral", "referral", "partner_referral")}
CITIES = ["Coimbatore", "Chennai", "Madurai", "Salem", "Erode",
          "Tiruppur", "Trichy"]
LANGUAGES = ["Tamil", "English"]
LEAD_TYPES = ["B2B retail", "Course enquiry"]
LOST_REASON_OPTIONS = ["Price too high", "Bought from competitor",
                       "No response after follow-ups", "Budget postponed",
                       "Wrong fit / not a retailer",
                       "Course timing clash", "Duplicate / spam"]
OWNERS = [
    {"id": "owner-1", "name": "Anitha R", "city": "Coimbatore",
     "language": "Tamil", "role": "Senior sales"},
    {"id": "owner-2", "name": "Rahul M", "city": "Chennai",
     "language": "English", "role": "Sales executive"},
    {"id": "owner-3", "name": "Divya S", "city": "Madurai",
     "language": "Tamil", "role": "Sales executive"},
    {"id": "owner-4", "name": "Karthik V", "city": "Salem",
     "language": "English", "role": "Sales executive"},
]
_OWNER_BY_ID = {o["id"]: o for o in OWNERS}
SCORING_FIELDS = ["engagement", "budget_inr", "deal_value_inr",
                  "recency_hours", "response_hours", "source", "city",
                  "language", "lead_type", "stage"]
OPERATORS = [">=", ">", "<=", "<", "==", "!=", "contains", "in"]
ASSIGNMENT_MODES = ["manual", "round_robin", "city", "language"]
AUTOMATION_TRIGGERS = ["new_lead", "hot_lead", "untouched_48h",
                       "overdue_followup", "cold_lead", "stage_change",
                       "demo_booked"]
AUTOMATION_ACTIONS = ["assign_owner", "create_task",
                      "schedule_followup", "send_whatsapp", "send_email",
                      "send_reminder", "escalate"]
BENCHMARKS = {
    "first_response": "Respond within 5 min–1 h; conversion falls "
                      "sharply after 24 h",
    "hot_lead": "Score >= 70 = hot; follow up same day",
    "pipeline_hygiene": "Every open lead: owner, next step, stage "
                        "updated weekly",
    "duplicates": "Merge duplicates before reporting — they inflate "
                  "lead counts and split history",
    "forecast": "Weighted forecast = deal value x stage probability",
}


def _r2(x):
    return round(float(x), 2)


def _clamp(x, lo, hi):
    return max(lo, min(hi, x))


# ------------------------------------------------------------ seeded data
_FIRST = ["Priya", "Anitha", "Divya", "Kavitha", "Meena", "Revathi",
          "Saranya", "Deepa", "Nithya", "Aishwarya", "Karthik", "Rahul",
          "Vijay", "Arun", "Manoj", "Suresh", "Rajesh", "Prakash",
          "Anand", "Vignesh", "Lakshmi", "Geetha", "Sharmila", "Padma",
          "Rani", "Malar", "Selvi", "Jayanthi", "Kokila", "Vasanthi",
          "Balaji", "Dinesh", "Gokul", "Harish", "Imran", "Joseph",
          "Kannan", "Logesh", "Mohan", "Naveen"]
_LAST = ["S", "R", "M", "K", "N", "P", "V", "T", "A", "D"]
_SHOP = ["Textiles", "Fashions", "Collections", "Garments", "Boutique",
         "Silks", "Traders", "Apparels"]
_INTEREST_B2B = ["Wholesale cotton kurtis", "Festive kurti bulk order",
                 "Boutique resale range", "Uniform stitching order",
                 "Seasonal collection stocking"]
_INTEREST_COURSE = ["Stitching course", "Boutique management course",
                    "Fashion design basics", "Embroidery course"]


def seeded_leads():
    """120 deterministic fictional leads; ids 113-120 are planted
    duplicates (same name/phone/email as an earlier lead)."""
    rng = random.Random(20261230)
    base_count = LEAD_COUNT - DUPLICATE_PAIRS  # 112
    stages = (["New"] * 27 + ["Contacted"] * 25 + ["Qualified"] * 20 +
              ["Demo"] * 15 + ["Negotiation"] * 10 + ["Won"] * 8 +
              ["Lost"] * 7)
    sources = (["Google Ads"] * 34 + ["Instagram"] * 28 +
               ["WhatsApp"] * 22 + ["Website form"] * 16 +
               ["Referral"] * 12)
    cities = (["Coimbatore"] * 34 + ["Chennai"] * 24 + ["Madurai"] * 16 +
              ["Salem"] * 12 + ["Erode"] * 10 + ["Tiruppur"] * 9 +
              ["Trichy"] * 7)
    types = ["B2B retail"] * 72 + ["Course enquiry"] * 40
    for lst in (stages, sources, cities, types):
        rng.shuffle(lst)
    engagement_range = {"New": (5, 75), "Contacted": (20, 85),
                        "Qualified": (45, 95), "Demo": (55, 98),
                        "Negotiation": (60, 99), "Won": (65, 100),
                        "Lost": (5, 60)}
    response_range = {"Contacted": (2, 60), "Qualified": (1, 36),
                      "Demo": (1, 18), "Negotiation": (0.5, 10),
                      "Won": (0.5, 6), "Lost": (10, 96)}
    lost_reasons = ["Price too high", "Bought from competitor",
                    "No response after follow-ups", "Budget postponed"]
    leads, lost_seen = [], 0
    for i in range(base_count):
        lead_id = i + 1
        stage, source = stages[i], sources[i]
        lead_type, city = types[i], cities[i]
        name = f"{rng.choice(_FIRST)} {rng.choice(_LAST)}"
        language = "Tamil" if rng.random() < 0.62 else "English"
        if lead_type == "B2B retail":
            budget = rng.randrange(25_000, 250_001, 5000)
            interest = rng.choice(_INTEREST_B2B)
            company = f"{name.split()[0]} {rng.choice(_SHOP)}"
        else:
            budget = rng.randrange(12_000, 50_001, 1000)
            interest = rng.choice(_INTEREST_COURSE)
            company = "—"
        deal_value = int(round(budget * rng.uniform(0.7, 1.1) / 500) * 500)
        lo, hi = engagement_range[stage]
        engagement = rng.randint(lo, hi)
        if stage == "New":
            created = rng.choice([rng.uniform(1, 23), rng.uniform(25, 72),
                                  rng.uniform(73, 240)])
            recency = created
            response = None  # untouched
        else:
            created = rng.uniform(48, 720)
            recency = rng.choice([rng.uniform(1, 24),
                                  rng.uniform(25, 96),
                                  rng.uniform(97, 336)])
            rlo, rhi = response_range[stage]
            response = _r2(rng.uniform(rlo, rhi))
        owner = None
        if stage in ("Won", "Negotiation") or rng.random() < 0.62:
            owner = OWNERS[i % len(OWNERS)]  # balanced seeded ownership
        lost_reason = None
        if stage == "Lost":
            lost_seen += 1
            # Planted hygiene gap: last 3 lost leads have no reason.
            if lost_seen <= 4:
                lost_reason = lost_reasons[lost_seen - 1]
        utm_source, utm_medium, utm_campaign = _UTM[source]
        leads.append({
            "id": lead_id, "name": name, "company": company,
            "lead_type": lead_type, "interest": interest,
            "phone": f"+91 9{800000000 + lead_id * 137 % 199999999:09d}",
            "email": f"{name.lower().replace(' ', '.')}{lead_id}"
                     "@example.in",
            "source": source, "city": city, "language": language,
            "budget_inr": budget, "deal_value_inr": deal_value,
            "engagement": engagement,
            "created_hours_ago": _r2(created),
            "recency_hours": _r2(recency),
            "stage": stage,
            "owner_id": owner["id"] if owner else None,
            "owner": owner["name"] if owner else None,
            "probability": STAGE_PROBABILITY[stage],
            "response_hours": response, "lost_reason": lost_reason,
            "is_duplicate": False, "duplicate_of": None,
            "utm": {"source": utm_source, "medium": utm_medium,
                    "campaign": utm_campaign},
        })
    # Planted duplicates: same person re-enquiring via another channel.
    originals = [leads[i] for i in (3, 17, 29, 41, 55, 68, 84, 101)]
    dup_sources = ["WhatsApp", "Instagram", "Website form", "Google Ads",
                   "WhatsApp", "Referral", "Instagram", "Website form"]
    for j, (orig, source) in enumerate(zip(originals, dup_sources)):
        dup = copy.deepcopy(orig)
        created = _r2(rng.uniform(2, 60))
        utm_source, utm_medium, utm_campaign = _UTM[source]
        dup.update({
            "id": base_count + j + 1, "source": source, "stage": "New",
            "owner_id": None, "owner": None, "response_hours": None,
            "lost_reason": None, "is_duplicate": True,
            "duplicate_of": orig["id"],
            "created_hours_ago": created, "recency_hours": created,
            "probability": STAGE_PROBABILITY["New"],
            "utm": {"source": utm_source, "medium": utm_medium,
                    "campaign": utm_campaign},
        })
        leads.append(dup)
    return leads


def duplicate_pairs(leads=None):
    leads = leads if leads is not None else seeded_leads()
    return [{"original_id": l["duplicate_of"], "duplicate_id": l["id"],
             "name": l["name"]} for l in leads if l["is_duplicate"]]


# ---------------------------------------------------------------- scoring
_FIELD_ALIASES = {"budget": "budget_inr", "deal_value": "deal_value_inr",
                  "type": "lead_type", "last_activity_hours":
                  "recency_hours"}


def _rule_matches(lead, rule):
    if not isinstance(rule, dict):
        return False
    field = _FIELD_ALIASES.get(str(rule.get("field", "")).strip(),
                               str(rule.get("field", "")).strip())
    if field not in lead:
        return False
    actual = lead[field]
    if actual is None:
        return False
    op = str(rule.get("operator") or rule.get("op") or "==").strip()
    value = rule.get("value")
    try:
        if op in (">=", ">", "<=", "<"):
            a, v = float(actual), float(value)
            return {">=": a >= v, ">": a > v, "<=": a <= v,
                    "<": a < v}[op]
        if op in ("==", "="):
            if isinstance(actual, (int, float)) and \
                    not isinstance(actual, bool):
                return float(actual) == float(value)
            return str(actual).strip().lower() == \
                str(value).strip().lower()
        if op == "!=":
            return str(actual).strip().lower() != \
                str(value).strip().lower()
        if op == "contains":
            return str(value).strip().lower() in str(actual).lower()
        if op == "in":
            options = value if isinstance(value, (list, tuple)) else \
                [v.strip() for v in str(value).split(",")]
            return str(actual).strip().lower() in \
                [str(o).strip().lower() for o in options]
    except (TypeError, ValueError):
        return False
    return False


def _rule_points(rule):
    for key in ("points", "weight", "score"):
        try:
            return float(rule.get(key))
        except (TypeError, ValueError, AttributeError):
            continue
    return 0.0


def score_lead(lead, rules):
    """Lead score 0-100: sum of points of matched rules, clamped."""
    total = sum(_rule_points(r) for r in rules or []
                if _rule_matches(lead, r))
    return int(round(_clamp(total, 0, 100)))


def temperature(score):
    if score >= HOT_THRESHOLD:
        return "hot"
    if score >= WARM_THRESHOLD:
        return "warm"
    return "cold"


# ------------------------------------------------------------- workspaces
def empty_workspace(mode="independent"):
    return {
        "mode": mode, "scoring_rules": [],
        "assignment": {"mode": "manual", "sla_hours": 24},
        "automations": [], "pipeline_moves": {},
        "merged_duplicate_ids": [], "followups_done": [], "tasks": [],
        "lost_reasons": {},
        "form": {"fields": ["name", "phone"], "double_opt_in": False,
                 "consent_text": "", "consent_checkbox_preticked": False,
                 "offer": ""},
        "forecast": {"viewed": False, "period": "month",
                     "target_inr": None},
        "reports_viewed": [], "source_actions": {},
        "outreach": {"target_segment": "", "channel": "", "message": "",
                     "offer": "", "sent": False},
    }


def guided_workspace():
    """Starter with a small scoring model + decent form; the student
    still must clean duplicates, assign, qualify and follow up."""
    ws = empty_workspace("guided")
    ws["scoring_rules"] = [
        {"field": "engagement", "operator": ">=", "value": 70,
         "points": 35},
        {"field": "budget_inr", "operator": ">=", "value": 100000,
         "points": 25},
        {"field": "recency_hours", "operator": "<=", "value": 24,
         "points": 20},
    ]
    ws["automations"] = [
        {"id": "a1", "name": "Assign new leads", "trigger": "new_lead",
         "action": "assign_owner", "enabled": False},
    ]
    ws["form"] = {"fields": ["name", "phone", "city"],
                  "double_opt_in": True,
                  "consent_text": "Yes, contact me about Kavya Clothing "
                                  "offers and courses. Unsubscribe anytime.",
                  "consent_checkbox_preticked": False,
                  "offer": "Free wholesale price list (PDF)"}
    return ws


def _as_int_id(value):
    try:
        return int(value)
    except (TypeError, ValueError):
        return None


def _id_list(value):
    if not isinstance(value, (list, tuple)):
        return []
    out = []
    for item in value:
        lead_id = _as_int_id(item.get("lead_id") if isinstance(item, dict)
                             else item)
        if lead_id is not None and lead_id not in out:
            out.append(lead_id)
    return out


def normalize_workspace(ws):
    """Canonical workspace from whatever the frontend sent. Missing or
    malformed keys fall back to empty-workspace defaults."""
    ws = ws if isinstance(ws, dict) else {}
    base = empty_workspace(ws.get("mode") or "guided")
    rules = ws.get("scoring_rules") or ws.get("rules") or []
    base["scoring_rules"] = [r for r in rules if isinstance(r, dict)] \
        if isinstance(rules, list) else []
    assignment = ws.get("assignment") or {}
    if isinstance(assignment, str):
        assignment = {"mode": assignment}
    if isinstance(assignment, dict):
        mode = str(assignment.get("mode") or "manual").strip().lower()
        base["assignment"]["mode"] = mode if mode in ASSIGNMENT_MODES \
            else "manual"
        sla = assignment.get("sla_hours", assignment.get(
            "response_sla_hours", assignment.get("sla")))
        try:
            base["assignment"]["sla_hours"] = _clamp(float(sla), 0.25, 168)
        except (TypeError, ValueError):
            pass
    automations = ws.get("automations") or []
    base["automations"] = [
        {"id": a.get("id"), "name": a.get("name", ""),
         "trigger": str(a.get("trigger") or "").strip().lower(),
         "action": str(a.get("action") or "").strip().lower(),
         "enabled": bool(a.get("enabled", True))}
        for a in automations if isinstance(a, dict)] \
        if isinstance(automations, list) else []
    moves = ws.get("pipeline_moves") or {}
    if isinstance(moves, list):
        moves = {m.get("lead_id"): m.get("stage") or m.get("to_stage")
                 for m in moves if isinstance(m, dict)}
    if isinstance(moves, dict):
        for key, stage in moves.items():
            lead_id = _as_int_id(key)
            if lead_id is not None and stage in STAGES:
                base["pipeline_moves"][str(lead_id)] = stage
    base["merged_duplicate_ids"] = _id_list(
        ws.get("merged_duplicate_ids") or ws.get("merged_duplicates")
        or ws.get("merged_ids"))
    base["followups_done"] = _id_list(
        ws.get("followups_done") or ws.get("followup_done_ids")
        or ws.get("followups"))
    tasks = ws.get("tasks") or ws.get("followup_tasks") or []
    if isinstance(tasks, list):
        for t in tasks:
            if isinstance(t, dict):
                base["tasks"].append({
                    "id": t.get("id"), "title": t.get("title", ""),
                    "lead_id": _as_int_id(t.get("lead_id")),
                    "due_in_hours": t.get("due_in_hours"),
                    "done": bool(t.get("done")) or str(
                        t.get("status", "")).lower() in
                    ("done", "completed"),
                    "owner_id": t.get("owner_id")})
    lost = ws.get("lost_reasons") or {}
    if isinstance(lost, list):
        lost = {item.get("lead_id"): item.get("reason")
                for item in lost if isinstance(item, dict)}
    if isinstance(lost, dict):
        for key, reason in lost.items():
            lead_id = _as_int_id(key)
            if lead_id is not None and str(reason or "").strip():
                base["lost_reasons"][str(lead_id)] = str(reason).strip()
    form = ws.get("form") or {}
    if isinstance(form, dict):
        fields = form.get("fields") or []
        base["form"] = {
            "fields": [f.get("name") if isinstance(f, dict) else f
                       for f in fields] if isinstance(fields, list)
                      else [],
            "double_opt_in": bool(form.get("double_opt_in")),
            "consent_text": form.get("consent_text") or "",
            "consent_checkbox_preticked": bool(
                form.get("consent_checkbox_preticked")),
            "offer": form.get("offer") or form.get("lead_magnet") or "",
        }
    forecast = ws.get("forecast") or {}
    if isinstance(forecast, dict):
        base["forecast"] = {
            "viewed": bool(forecast.get("viewed")
                           or ws.get("forecast_viewed")),
            "period": forecast.get("period") or "month",
            "target_inr": forecast.get("target_inr",
                                       forecast.get("target")),
        }
    elif ws.get("forecast_viewed"):
        base["forecast"]["viewed"] = True
    reports = ws.get("reports_viewed") or []
    base["reports_viewed"] = [str(r) for r in reports] \
        if isinstance(reports, list) else []
    actions = ws.get("source_actions") or ws.get("roi_actions") or {}
    if isinstance(actions, list):
        actions = {a.get("source"): a.get("action")
                   for a in actions if isinstance(a, dict)}
    if isinstance(actions, dict):
        base["source_actions"] = {
            str(k): str(v).strip().lower() for k, v in actions.items()
            if v}
    outreach = ws.get("outreach") or ws.get("rescue") or {}
    if isinstance(outreach, dict):
        base["outreach"] = {
            "target_segment": str(outreach.get("target_segment")
                                  or outreach.get("segment") or ""),
            "channel": str(outreach.get("channel") or ""),
            "message": str(outreach.get("message") or ""),
            "offer": str(outreach.get("offer") or ""),
            "sent": bool(outreach.get("sent")),
        }
    return base


# ------------------------------------------------------------ apply / KPI
def _automation_on(ws, triggers, actions):
    return any(a["enabled"] and a["trigger"] in triggers
               and a["action"] in actions for a in ws["automations"])


def _assign_owners(leads, ws):
    """Auto-assign unowned leads per assignment mode (or an enabled
    new_lead -> assign_owner automation). Seeded owners are kept."""
    mode = ws["assignment"]["mode"]
    if mode == "manual" and _automation_on(
            ws, {"new_lead"}, {"assign_owner"}):
        mode = "round_robin"
    if mode == "manual":
        return mode
    loads = {o["id"]: 0 for o in OWNERS}
    for lead in leads:
        if lead["owner_id"] in loads:
            loads[lead["owner_id"]] += 1
    cursor = 0
    for lead in leads:  # id order = deterministic
        if lead["owner_id"]:
            continue
        if mode == "city":
            pool = [o for o in OWNERS if o["city"] == lead["city"]] \
                or OWNERS
        elif mode == "language":
            pool = [o for o in OWNERS
                    if o["language"] == lead["language"]] or OWNERS
        else:  # round_robin: least loaded, owner order breaks ties
            pool = OWNERS
        if mode == "round_robin":
            owner = OWNERS[cursor % len(OWNERS)]
            cursor += 1
            # Skip ahead if that owner is already far ahead of the rest.
            if loads[owner["id"]] > min(loads.values()) + 2:
                owner = min(OWNERS, key=lambda o: loads[o["id"]])
        else:
            owner = min(pool, key=lambda o: loads[o["id"]])
        lead["owner_id"], lead["owner"] = owner["id"], owner["name"]
        loads[owner["id"]] += 1
    return mode


def _avg(values):
    values = [v for v in values if v is not None]
    return _r2(sum(values) / len(values)) if values else None


def _source_rows(leads):
    rows = []
    for source in SOURCES:
        group = [l for l in leads if l["source"] == source]
        won = [l for l in group if l["stage"] == "Won"]
        qualified = [l for l in group if l["stage"] in
                     ("Qualified", "Demo", "Negotiation", "Won")]
        spend = SOURCE_SPEND_INR[source]
        won_value = sum(l["deal_value_inr"] for l in won)
        rows.append({
            "source": source, "leads": len(group),
            "qualified": len(qualified), "won": len(won),
            "lost": sum(1 for l in group if l["stage"] == "Lost"),
            "conversion_pct": _r2(len(won) / len(group) * 100)
                              if group else 0,
            "pipeline_value_inr": sum(l["deal_value_inr"] for l in group
                                      if l["stage"] in OPEN_STAGES),
            "won_value_inr": won_value, "spend_inr": spend,
            "cost_per_lead_inr": _r2(spend / len(group)) if group
                                 else None,
            "cost_per_qualified_inr": _r2(spend / len(qualified))
                                      if qualified else None,
            "roi_pct": _r2((won_value - spend) / spend * 100),
            "avg_response_hours": _avg([l["response_hours"]
                                        for l in group]),
        })
    return rows


def rubric(ws, metrics):
    """Rubric /100: data hygiene 15, scoring 20, assignment/SLA 15,
    pipeline 20, follow-up/automation 15, reporting/form 15."""
    ws = normalize_workspace(ws)
    kpis = metrics["kpis"]
    rules = ws["scoring_rules"]
    pos = sum(1 for r in rules if _rule_points(r) > 0)
    neg = sum(1 for r in rules if _rule_points(r) < 0)
    fields = {str(r.get("field", "")) for r in rules}
    active = max(1, kpis["active_leads"])
    hot_share = kpis["hot"] / active

    dup_total = DUPLICATE_PAIRS
    merged_valid = metrics["merged_valid_count"]
    lost_total = kpis["lost"]
    lost_with_reason = lost_total - kpis["lost_without_reason"]
    hygiene = 9 * merged_valid / dup_total + \
        (6 * lost_with_reason / lost_total if lost_total else 6)
    scoring = (8 * min(pos, 6) / 6 + 4 * min(neg, 2) / 2 +
               4 * min(len(fields), 5) / 5 +
               (4 if 0.03 <= hot_share <= 0.40 else
                2 if kpis["hot"] else 0))
    coverage = 1 - kpis["unowned"] / active
    sla = ws["assignment"]["sla_hours"]
    assignment = (8 * coverage +
                  (3 if metrics["assignment"]["effective_mode"]
                   != "manual" else 0) +
                  (4 if sla <= 4 else 3 if sla <= 24 else
                   1 if sla <= 72 else 0))
    hot_open = metrics["hot_open_count"]
    hot_progressed = hot_open - metrics["hot_stuck_new_count"]
    qualified_plus = kpis["qualified_plus"] / active
    pipeline = (8 * hot_progressed / hot_open if hot_open else 4) + \
        4 * min(len(ws["pipeline_moves"]), 10) / 10 + \
        8 * min(1.0, qualified_plus / 0.45)
    overdue_base = metrics["overdue_baseline_count"]
    overdue_covered = 1 - kpis["overdue_followups"] / overdue_base \
        if overdue_base else 1
    hot_covered = 1 - metrics["critical_counts"]["hot_no_followup"] \
        / hot_open if hot_open else 1
    enabled = sum(1 for a in ws["automations"] if a["enabled"])
    followup = (6 * overdue_covered + 4 * hot_covered +
                5 * min(enabled, 2) / 2)
    form = ws["form"]
    form_fields = [str(f).lower() for f in form["fields"]]
    form_score = ((2 if form["double_opt_in"] else 0) +
                  (2 if 3 <= len(form_fields) <= 5 and
                   "phone" in form_fields else 0) +
                  (1 if len(form["consent_text"].strip()) >= 20 else 0) +
                  (0 if form["consent_checkbox_preticked"] else 1))
    reports_seen = set(ws["reports_viewed"])
    if ws["forecast"]["viewed"]:
        reports_seen.add("forecast")
    reporting = ((3 if ws["forecast"]["viewed"] else 0) +
                 (3 if len(reports_seen) >= 2 else
                  1.5 if reports_seen else 0) +
                 (3 if len(ws["source_actions"]) >= 2 else
                  1.5 if ws["source_actions"] else 0) + form_score)
    parts = {"data_hygiene": _r2(min(15, hygiene)),
             "scoring_model": _r2(min(20, scoring)),
             "assignment_sla": _r2(min(15, assignment)),
             "pipeline_hygiene": _r2(min(20, pipeline)),
             "followup_automation": _r2(min(15, followup)),
             "reporting_form": _r2(min(15, reporting))}
    return {"parts": parts, "total": _r2(sum(parts.values())),
            "max": {"data_hygiene": 15, "scoring_model": 20,
                    "assignment_sla": 15, "pipeline_hygiene": 20,
                    "followup_automation": 15, "reporting_form": 15}}


def apply_workspace(ws):
    """Apply a student workspace to the seeded leads; return enriched
    leads + dashboard KPIs + reports + criticals + rubric."""
    ws = normalize_workspace(ws)
    all_leads = seeded_leads()
    by_id = {l["id"]: l for l in all_leads}
    merged_ids = [i for i in ws["merged_duplicate_ids"] if i in by_id]
    merged_valid = [i for i in merged_ids if by_id[i]["is_duplicate"]]
    leads = [copy.deepcopy(l) for l in all_leads
             if l["id"] not in set(merged_ids)]
    followups = set(ws["followups_done"])
    sla = ws["assignment"]["sla_hours"]
    for lead in leads:
        stage = ws["pipeline_moves"].get(str(lead["id"]), lead["stage"])
        lead["stage"] = stage
        lead["probability"] = STAGE_PROBABILITY[stage]
        if stage == "Lost":
            lead["lost_reason"] = ws["lost_reasons"].get(
                str(lead["id"]), lead["lost_reason"])
        lead["score"] = score_lead(lead, ws["scoring_rules"])
        lead["temperature"] = temperature(lead["score"])
        lead["followup_done"] = lead["id"] in followups
        lead["overdue"] = bool(stage in OPEN_STAGES
                               and lead["recency_hours"] > 48
                               and not lead["followup_done"])
        lead["untouched"] = bool(stage == "New"
                                 and lead["response_hours"] is None
                                 and lead["created_hours_ago"] > 48
                                 and not lead["followup_done"])
        lead["sla_breach"] = bool(
            (lead["response_hours"] is not None
             and lead["response_hours"] > sla)
            or (lead["response_hours"] is None
                and lead["created_hours_ago"] > sla
                and stage in OPEN_STAGES))
    effective_mode = _assign_owners(leads, ws)
    hot_automation = _automation_on(
        ws, {"hot_lead"}, {"create_task", "schedule_followup"})
    cold_automation = _automation_on(
        ws, {"cold_lead"}, {"send_whatsapp", "send_email"})

    active = len(leads)
    open_leads = [l for l in leads if l["stage"] in OPEN_STAGES]
    won = [l for l in leads if l["stage"] == "Won"]
    lost = [l for l in leads if l["stage"] == "Lost"]
    pipeline_value = sum(l["deal_value_inr"] for l in open_leads)
    weighted_pipeline = _r2(sum(l["deal_value_inr"] * l["probability"]
                                / 100 for l in open_leads))
    won_value = sum(l["deal_value_inr"] for l in won)
    hot = [l for l in leads if l["temperature"] == "hot"]
    hot_open = [l for l in hot if l["stage"] in OPEN_STAGES]
    owner_counts = {o["id"]: sum(1 for l in leads
                                 if l["owner_id"] == o["id"])
                    for o in OWNERS}
    critical_defs = [
        ("untouched_48h", "New leads untouched > 48h",
         [l for l in leads if l["untouched"]],
         "Call/WhatsApp them or move them out of New with a follow-up."),
        ("no_owner", "Leads with no owner",
         [l for l in leads if not l["owner_id"]],
         "Turn on auto-assignment (round robin / city / language)."),
        ("duplicate_not_merged", "Duplicate records not merged",
         [l for l in leads if l["is_duplicate"]],
         "Merge each duplicate into its original lead."),
        ("lost_no_reason", "Lost leads with no lost reason",
         [l for l in lost if not l["lost_reason"]],
         "Record why each deal was lost — it feeds the lost report."),
        ("hot_no_followup", "Hot leads with no follow-up",
         [l for l in hot_open if not l["followup_done"]
          and not hot_automation],
         "Follow up hot leads today, or automate hot -> create task."),
    ]
    criticals = [{"key": key, "label": label, "count": len(group),
                  "lead_ids": [l["id"] for l in group],
                  "fix": fix}
                 for key, label, group, fix in critical_defs if group]
    critical_counts = {key: len(group)
                       for key, _, group, _ in critical_defs}
    kpis = {
        "total_leads": LEAD_COUNT, "active_leads": active,
        "total": active,
        "new_today": sum(1 for l in leads
                         if l["created_hours_ago"] <= 24),
        "qualified": sum(1 for l in leads if l["stage"] == "Qualified"),
        "qualified_plus": sum(1 for l in leads if l["stage"] in
                              ("Qualified", "Demo", "Negotiation",
                               "Won")),
        "open_leads": len(open_leads), "won": len(won),
        "lost": len(lost),
        "conversion_pct": _r2(len(won) / active * 100) if active else 0,
        "closed_win_rate_pct": _r2(len(won) / (len(won) + len(lost))
                                   * 100) if won or lost else 0,
        "pipeline_value_inr": pipeline_value,
        "weighted_pipeline_inr": weighted_pipeline,
        "won_value_inr": won_value,
        "weighted_forecast_inr": _r2(weighted_pipeline + won_value),
        "avg_response_hours": _avg([l["response_hours"] for l in leads]),
        "overdue_followups": sum(1 for l in leads if l["overdue"]),
        "untouched_48h": critical_counts["untouched_48h"],
        "unowned": critical_counts["no_owner"],
        "duplicates_remaining": critical_counts["duplicate_not_merged"],
        "lost_without_reason": critical_counts["lost_no_reason"],
        "hot": len(hot),
        "warm": sum(1 for l in leads if l["temperature"] == "warm"),
        "cold": sum(1 for l in leads if l["temperature"] == "cold"),
        "sla_breaches": sum(1 for l in leads if l["sla_breach"]),
    }
    funnel = [{"stage": stage,
               "count": sum(1 for l in leads if l["stage"] == stage),
               "pct_of_total": _r2(
                   sum(1 for l in leads if l["stage"] == stage)
                   / active * 100) if active else 0,
               "value_inr": sum(l["deal_value_inr"] for l in leads
                                if l["stage"] == stage),
               "weighted_inr": _r2(sum(
                   l["deal_value_inr"] * l["probability"] / 100
                   for l in leads if l["stage"] == stage)),
               "probability": STAGE_PROBABILITY[stage]}
              for stage in STAGES]
    by_source = _source_rows(leads)
    by_owner = []
    for owner in OWNERS:
        group = [l for l in leads if l["owner_id"] == owner["id"]]
        owner_won = [l for l in group if l["stage"] == "Won"]
        by_owner.append({
            **owner, "leads": len(group),
            "open_leads": sum(1 for l in group
                              if l["stage"] in OPEN_STAGES),
            "qualified_plus": sum(1 for l in group if l["stage"] in
                                  ("Qualified", "Demo", "Negotiation",
                                   "Won")),
            "won": len(owner_won),
            "conversion_pct": _r2(len(owner_won) / len(group) * 100)
                              if group else 0,
            "pipeline_value_inr": sum(l["deal_value_inr"] for l in group
                                      if l["stage"] in OPEN_STAGES),
            "weighted_inr": _r2(sum(
                l["deal_value_inr"] * l["probability"] / 100
                for l in group if l["stage"] in OPEN_STAGES)),
            "won_value_inr": sum(l["deal_value_inr"] for l in owner_won),
            "avg_response_hours": _avg([l["response_hours"]
                                        for l in group]),
            "overdue_followups": sum(1 for l in group if l["overdue"]),
        })
    lost_reason_counts = {}
    for lead in lost:
        reason = lead["lost_reason"] or "Not recorded"
        lost_reason_counts[reason] = lost_reason_counts.get(reason, 0) + 1
    buckets = [("<=1h", lambda h: h is not None and h <= 1),
               ("1-4h", lambda h: h is not None and 1 < h <= 4),
               ("4-24h", lambda h: h is not None and 4 < h <= 24),
               ("24-48h", lambda h: h is not None and 24 < h <= 48),
               (">48h", lambda h: h is not None and h > 48),
               ("No response", lambda h: h is None)]
    response_rows = []
    for label, test in buckets:
        group = [l for l in leads if test(l["response_hours"])]
        group_won = sum(1 for l in group if l["stage"] == "Won")
        response_rows.append({
            "bucket": label, "leads": len(group), "won": group_won,
            "qualified_plus": sum(1 for l in group if l["stage"] in
                                  ("Qualified", "Demo", "Negotiation",
                                   "Won")),
            "conversion_pct": _r2(group_won / len(group) * 100)
                              if group else 0})
    target = ws["forecast"]["target_inr"]
    try:
        target = float(target) if target is not None else None
    except (TypeError, ValueError):
        target = None
    metrics = {
        "label": LABEL, "lab": LAB_NAME, "brand": BRAND,
        "simulated": True, "engine_version": ENGINE_VERSION,
        "leads": leads, "kpis": kpis, "dashboard": kpis,
        "by_source": by_source, "funnel": funnel,
        "reports": {
            "by_source": by_source, "source_roi": by_source,
            "by_owner": by_owner, "by_stage": funnel, "funnel": funnel,
            "lost_reasons": [{"reason": r, "count": c} for r, c in
                             sorted(lost_reason_counts.items(),
                                    key=lambda kv: -kv[1])],
            "response_vs_conversion": response_rows,
            "forecast": {
                "pipeline_value_inr": pipeline_value,
                "weighted_pipeline_inr": weighted_pipeline,
                "won_value_inr": won_value,
                "weighted_forecast_inr": kpis["weighted_forecast_inr"],
                "target_inr": target,
                "gap_to_target_inr": _r2(target
                                         - kpis["weighted_forecast_inr"])
                                     if target is not None else None,
                "period": ws["forecast"]["period"],
                "viewed": ws["forecast"]["viewed"],
            },
        },
        "owners": by_owner,
        "assignment": {"mode": ws["assignment"]["mode"],
                       "effective_mode": effective_mode,
                       "sla_hours": sla, "unowned": kpis["unowned"],
                       "owner_counts": owner_counts,
                       "balance_spread": (max(owner_counts.values())
                                          - min(owner_counts.values()))
                                         if owner_counts else 0},
        "scoring": {
            "positive_rules": sum(1 for r in ws["scoring_rules"]
                                  if _rule_points(r) > 0),
            "negative_rules": sum(1 for r in ws["scoring_rules"]
                                  if _rule_points(r) < 0),
            "hot": kpis["hot"], "warm": kpis["warm"],
            "cold": kpis["cold"], "hot_threshold": HOT_THRESHOLD,
            "warm_threshold": WARM_THRESHOLD},
        "automations": {"total": len(ws["automations"]),
                        "enabled": sum(1 for a in ws["automations"]
                                       if a["enabled"]),
                        "hot_followup_automation": hot_automation,
                        "cold_outreach_automation": cold_automation},
        "merged_duplicate_ids": merged_ids,
        "merged_valid_count": len(merged_valid),
        "removed_count": len(merged_ids),
        "duplicate_pairs": duplicate_pairs(all_leads),
        "criticals": criticals, "critical_failures": criticals,
        "critical_counts": critical_counts,
        "hot_open_count": len(hot_open),
        "hot_stuck_new_count": sum(1 for l in hot_open
                                   if l["stage"] == "New"),
        "overdue_baseline_count": sum(
            1 for l in leads if l["stage"] in OPEN_STAGES
            and l["recency_hours"] > 48),
        "benchmarks": BENCHMARKS,
    }
    rub = rubric(ws, metrics)
    metrics["rubric"] = rub
    metrics["score"] = rub["total"]
    metrics["mastery"] = rub["total"] >= 70 and not criticals
    metrics["feedback"] = [f"{c['label']}: {c['count']}. {c['fix']}"
                           for c in criticals] or \
        ["CRM is clean: every lead owned, followed up and deduplicated."]
    return metrics


def simulate(ws):
    """Alias following the other labs' simulate(workspace) pattern."""
    return apply_workspace(ws)


SCENARIO = {
    "label": LABEL, "lab": LAB_NAME, "brand": BRAND, "simulated": True,
    "lead_count": LEAD_COUNT, "owners": OWNERS, "sources": SOURCES,
    "source_spend_inr": SOURCE_SPEND_INR, "stages": STAGES,
    "stage_probability": STAGE_PROBABILITY, "cities": CITIES,
    "languages": LANGUAGES, "lead_types": LEAD_TYPES,
    "lost_reason_options": LOST_REASON_OPTIONS,
    "scoring_fields": SCORING_FIELDS, "operators": OPERATORS,
    "assignment_modes": ASSIGNMENT_MODES,
    "automation_triggers": AUTOMATION_TRIGGERS,
    "automation_actions": AUTOMATION_ACTIONS,
    "hot_threshold": HOT_THRESHOLD, "warm_threshold": WARM_THRESHOLD,
    "benchmarks": BENCHMARKS, "leads": seeded_leads(),
    "duplicate_pairs": duplicate_pairs(),
    "guided_workspace": guided_workspace(),
    "independent_workspace": empty_workspace("independent"),
}


# ------------------------------------------------------------------ views
def _crmlab_payload(request):
    ws = request.data.get("workspace")
    if not isinstance(ws, dict):
        inputs = request.data.get("inputs") or {}
        ws = inputs.get("workspace") if isinstance(inputs, dict) else None
    return ws if isinstance(ws, dict) else {}


def _digest(payload):
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest()


def _crmlab_progress(user):
    from .crmlab_tasks import TASK_BY_ID
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="crmlab-task-").order_by("created_at")
    for run in runs:
        try:
            task_id = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        report = run.result or {}
        entry = progress.setdefault(task_id, {
            "task_id": task_id, "attempts": 0, "best_score": 0,
            "passed": False, "xp": 0, "xp_earned": 0})
        entry["attempts"] += 1
        entry["best_score"] = max(entry["best_score"],
                                  report.get("score") or 0)
        if report.get("passed"):
            entry["passed"] = True
            entry["xp"] = TASK_BY_ID[task_id]["xp"] \
                if task_id in TASK_BY_ID else 0
            entry["xp_earned"] = entry["xp"]
    return progress


class CrmLabScenarioView(APIView):
    """CrmLab scenario: seeded leads, owners, catalogues, starters."""
    def get(self, request):
        return Response(SCENARIO)


class CrmLabSimulateView(APIView):
    """Apply workspace -> dashboard KPIs/reports/rubric; run persisted."""
    def post(self, request):
        ws = _crmlab_payload(request)
        attempt = (request.data.get("idempotency_key")
                   or request.data.get("attempt_id") or _digest(ws))
        key = f"{ENGINE_VERSION}:{request.user.id}:{attempt}"
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=key,
            defaults={"user": request.user, "scenario": "crmlab-crm",
                      "inputs": {"workspace": ws},
                      "result": apply_workspace(ws)})
        return Response({**run.result, "duplicate": not created})


class CrmLabTasksView(APIView):
    """10 sequential CrmLab missions + this student's progress."""
    def get(self, request):
        from .crmlab_tasks import public_tasks
        return Response(public_tasks(_crmlab_progress(request.user)))


class CrmLabTaskGradeView(APIView):
    """Grade one CrmLab task attempt; sequential unlock server-side."""
    def post(self, request):
        from .crmlab_tasks import TASK_BY_ID, grade_task
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _crmlab_progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response(
                {"detail": f"Task {task_id} is locked. "
                           f"Pass task {task_id - 1} first."}, status=403)
        ws = _crmlab_payload(request)
        report = grade_task(task_id, ws)
        attempt = (request.data.get("attempt_id")
                   or request.data.get("idempotency_key") or _digest(ws))
        SimulationRun.objects.get_or_create(
            idempotency_key=f"crmlab-task:{request.user.id}:{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"crmlab-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
CRMLAB_URLPATTERNS = [
    path("crmlab/scenario/", CrmLabScenarioView.as_view()),
    path("crmlab/simulate/", CrmLabSimulateView.as_view()),
    path("crmlab/tasks/", CrmLabTasksView.as_view()),
    path("crmlab/tasks/grade/", CrmLabTaskGradeView.as_view()),
]
