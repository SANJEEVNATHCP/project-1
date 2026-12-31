"""MetaLab — Module 7 Meta Ads & Social Media Advertising simulator.

Actual Ads Manager workflow, own MetaLab branding, SIMULATED: student
creates Campaign -> Ad sets (interest / lookalike / retargeting audiences)
-> Ads (creative), sets budget/placements, runs an A/B test, publishes and
reads simulated results (reach, impressions, CTR, CPC, CPA, ROAS).
Deterministic: same workspace = same results. No real ad account, budget
or customer data.

Workspace shape (frontend mirrors this)::

    {"mode": "guided"|"independent", "published": bool,
     "campaign": {"name", "objective": sales|leads|traffic|engagement,
                  "budget_type": daily|lifetime, "budget": ₹,
                  "days": int, "cbo": bool},
     "adsets": [{"name", "audience_type": interest|lookalike|retargeting|broad,
                 "location", "age_min", "age_max", "gender",
                 "interests": [...], "lookalike_source", "lookalike_percent",
                 "retarget_days", "placements": [...],
                 "optimization_event": purchase|lead|link_click,
                 "pixel": bool}],
     "ads": [{"name", "primary_text", "headline", "description", "cta",
              "format": image|video|carousel, "url", "utm": bool}],
     "ab_test": {"enabled", "variable": creative|audience, "split",
                 "winner_metric": cpa|ctr|roas}}

Parent wiring: add METALAB_URLPATTERNS to apps/simulators/urls.py.
"""
import copy
import hashlib
import json
import math
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "metalab-engine-v1"
LABEL = "SIMULATED educational data — no real Meta ad account or spend"
TOOL_NAME = "MetaLab Ads Manager Simulator"
BRAND = "Kavya Clothing (fictional practice brand)"
AOV = 1499
MAX_BUDGET = 20000  # scenario cap, ₹ total

OBJECTIVES = ["sales", "leads", "traffic", "engagement"]
INTERESTS = ["Online shopping", "Fashion", "Ethnic wear", "Sarees",
             "Kurtis", "College students", "Working women", "Festivals",
             "Instagram shopping", "Budget fashion", "Premium brands",
             "Coimbatore local"]
PLACEMENTS = ["Facebook Feed", "Instagram Feed", "Instagram Reels",
              "Stories", "Audience Network", "Search results"]
CTAS = ["Shop Now", "Learn More", "Send WhatsApp Message", "Sign Up",
        "Get Offer", "Book Now"]
PROHIBITED = ["guaranteed", "100% result", "before and after",
              "lose weight fast", "miracle", "free money"]


def _num(v, default=0.0):
    try:
        return float(v)
    except (TypeError, ValueError):
        return default


def _adsets(ws):
    return [a for a in (ws.get("adsets") or []) if isinstance(a, dict)]


def _ads(ws):
    return [a for a in (ws.get("ads") or []) if isinstance(a, dict)]


def audience_size(adset):
    """Estimated audience (people) like Ads Manager definition gauge."""
    base = {"interest": 420000, "lookalike": 680000,
            "retargeting": 18500, "broad": 2400000}.get(
                adset.get("audience_type"), 300000)
    age_span = max(1, int(_num(adset.get("age_max"), 45))
                   - int(_num(adset.get("age_min"), 18)) + 1)
    size = base * min(1.4, age_span / 28)
    if adset.get("gender") in ("women", "men"):
        size *= 0.52
    loc = str(adset.get("location") or "").lower()
    if "coimbatore" in loc and "tamil" in loc:
        size *= 0.55
    elif "coimbatore" in loc:
        size *= 0.16
    elif "tamil" in loc:
        size *= 0.55
    if adset.get("audience_type") == "interest":
        n = len(adset.get("interests") or [])
        size *= max(0.25, 1 - 0.11 * max(0, n - 2))
    if adset.get("audience_type") == "lookalike":
        size *= max(0.4, _num(adset.get("lookalike_percent"), 1))
    return int(size)


def creative_quality(ad):
    score = 0
    text = str(ad.get("primary_text") or "")
    head = str(ad.get("headline") or "")
    if len(text) >= 40:
        score += 30
    elif len(text) >= 15:
        score += 18
    if 8 <= len(head) <= 40:
        score += 25
    elif head:
        score += 12
    if ad.get("cta") in CTAS:
        score += 15
    if ad.get("format") in ("video", "carousel"):
        score += 15
    elif ad.get("format") == "image":
        score += 10
    if ad.get("utm"):
        score += 15
    return score  # 0..100


def critical_failures(ws):
    c = ws.get("campaign") or {}
    out = []
    budget, days = _num(c.get("budget")), max(1, int(_num(c.get("days"), 7)))
    total = budget if c.get("budget_type") == "lifetime" else budget * days
    if c.get("objective") not in OBJECTIVES:
        out.append({"code": "no_objective",
                    "detail": "Choose a campaign objective first — Sales, Leads, Traffic or Engagement."})
    if budget < 100:
        out.append({"code": "budget_too_low",
                    "detail": "Budget below ₹100/day cannot exit learning. Set at least ₹300/day for a test."})
    if total > MAX_BUDGET:
        out.append({"code": "budget_over_cap",
                    "detail": f"Total budget ₹{int(total):,} exceeds the ₹{MAX_BUDGET:,} scenario cap."})
    if not _adsets(ws):
        out.append({"code": "no_adset", "detail": "Create at least one ad set with an audience."})
    if not _ads(ws):
        out.append({"code": "no_ad", "detail": "Create at least one ad creative."})
    for a in _adsets(ws):
        name = a.get("name") or "Ad set"
        if int(_num(a.get("age_min"), 18)) >= int(_num(a.get("age_max"), 45)):
            out.append({"code": "age_range_invalid",
                        "detail": f"{name}: age minimum must be below age maximum."})
        if a.get("audience_type") == "interest" and not (a.get("interests") or []):
            out.append({"code": "interest_empty",
                        "detail": f"{name}: interest audience needs at least 2 interests."})
        if a.get("audience_type") == "lookalike" and not a.get("lookalike_source"):
            out.append({"code": "lookalike_no_source",
                        "detail": f"{name}: lookalike needs a source audience (purchasers / Instagram engagers)."})
        if a.get("audience_type") == "retargeting" and not a.get("pixel"):
            out.append({"code": "retargeting_no_pixel",
                        "detail": f"{name}: retargeting needs the pixel / website custom audience installed."})
        if c.get("objective") == "sales" and not a.get("pixel"):
            out.append({"code": "sales_no_pixel",
                        "detail": f"{name}: Sales objective without pixel cannot optimise for purchases."})
        if not (a.get("placements") or []):
            out.append({"code": "no_placements",
                        "detail": f"{name}: select at least one placement (Feed / Reels / Stories)."})
        if audience_size(a) < 20000 and a.get("audience_type") != "retargeting":
            out.append({"code": "audience_too_narrow",
                        "detail": f"{name}: audience under 20,000 is too narrow to deliver."})
    for ad in _ads(ws):
        blob = (str(ad.get("primary_text") or "") + " "
                + str(ad.get("headline") or "")).lower()
        hit = [p for p in PROHIBITED if p in blob]
        if hit:
            out.append({"code": "policy_claim",
                        "detail": f"Ad may be rejected: prohibited claim '{hit[0]}'. Remove guarantees/miracle claims."})
        if not str(ad.get("primary_text") or "").strip():
            out.append({"code": "empty_primary_text",
                        "detail": "Ad primary text is empty — write the hook in the first line."})
        url = str(ad.get("url") or "")
        if c.get("objective") in ("sales", "traffic") and not re.match(
                r"https?://[^\s]+\.[^\s]+", url):
            out.append({"code": "invalid_url",
                        "detail": "Destination URL is missing or invalid for a Sales/Traffic campaign."})
    return out


def rubric(ws):
    c, adsets, ads = ws.get("campaign") or {}, _adsets(ws), _ads(ws)
    objective = 15 if c.get("objective") in OBJECTIVES else 0
    aud = 0
    if adsets:
        types = {a.get("audience_type") for a in adsets}
        aud += 8
        aud += 6 if "interest" in types else 0
        aud += 6 if types & {"lookalike", "retargeting"} else 0
        aud += 5 if all(audience_size(a) >= 50000
                        or a.get("audience_type") == "retargeting"
                        for a in adsets) else 2
    creative = round(25 * (max([creative_quality(a) for a in ads], default=0) / 100))
    if len(ads) >= 2:
        creative = min(25, creative + 3)
    budget_days = _num(c.get("budget")) * max(1, int(_num(c.get("days"), 7)))
    total = _num(c.get("budget")) if c.get("budget_type") == "lifetime" else budget_days
    budget_pts = 15 if 3000 <= total <= MAX_BUDGET else 8 if total >= 1000 else 3 if total else 0
    ab = ws.get("ab_test") or {}
    tracking = (10 if adsets and all(a.get("pixel") for a in adsets) else
                5 if any(a.get("pixel") for a in adsets) else 0)
    tracking += 10 if ab.get("enabled") and ab.get("variable") in ("creative", "audience") else 0
    parts = {"objective": objective, "audience": aud, "creative": creative,
             "budget": budget_pts, "tracking_ab": tracking}
    return {"parts": parts, "total": min(100, sum(parts.values())),
            "max": {"objective": 15, "audience": 25, "creative": 25,
                    "budget": 15, "tracking_ab": 20}}


def simulate(ws):
    ws = copy.deepcopy(ws or {})
    c, adsets, ads = ws.get("campaign") or {}, _adsets(ws), _ads(ws)
    crit, rub = critical_failures(ws), rubric(ws)
    days = max(1, int(_num(c.get("days"), 7)))
    total_budget = (_num(c.get("budget")) if c.get("budget_type") == "lifetime"
                    else _num(c.get("budget")) * days)
    total_budget = min(total_budget, MAX_BUDGET)
    cq = max([creative_quality(a) for a in ads], default=0)
    rows, spend_total = [], 0.0
    per = total_budget / max(1, len(adsets))
    for a in adsets:
        size = audience_size(a)
        match = {"interest": 1.0, "lookalike": 1.15,
                 "retargeting": 1.45, "broad": 0.75}.get(
                     a.get("audience_type"), 0.9)
        placements = a.get("placements") or []
        place_bonus = 1 + 0.06 * max(0, len(placements) - 2)
        cpm = 145 / match * (1.25 if "coimbatore" in str(a.get("location") or "").lower() else 1)
        impressions = int(per / cpm * 1000 * place_bonus)
        reach = int(min(size, impressions * 0.72))
        frequency = round(impressions / max(1, reach), 2)
        ctr = (0.62 + cq / 100 * 1.15) * match  # %
        clicks = int(impressions * ctr / 100)
        conv_rate = {"purchase": 2.6, "lead": 6.5, "link_click": 0}.get(
            a.get("optimization_event"), 2.0) * match
        if c.get("objective") == "sales" and not a.get("pixel"):
            conv_rate *= 0.25
        conversions = round(clicks * conv_rate / 100, 1)
        spend = round(per, 2)
        spend_total += spend
        rows.append({
            "name": a.get("name") or "Ad set",
            "audience_type": a.get("audience_type"),
            "audience_size": size, "reach": reach,
            "impressions": impressions, "frequency": frequency,
            "ctr": round(ctr, 2), "clicks": clicks,
            "cpc": round(spend / clicks, 2) if clicks else 0,
            "cpm": round(cpm, 2), "spend": spend,
            "conversions": conversions,
            "cpa": round(spend / conversions, 2) if conversions else 0,
            "revenue": round(conversions * AOV, 2),
            "roas": round(conversions * AOV / spend, 2) if spend else 0,
            "learning": "Active" if conversions >= 50 / max(1, days) * 7 else "Learning limited",
        })
    agg = {k: round(sum(r[k] for r in rows), 2) for k in
           ("reach", "impressions", "clicks", "spend", "conversions", "revenue")}
    agg["ctr"] = round(agg["clicks"] / agg["impressions"] * 100, 2) if agg["impressions"] else 0
    agg["cpc"] = round(agg["spend"] / agg["clicks"], 2) if agg["clicks"] else 0
    agg["cpa"] = round(agg["spend"] / agg["conversions"], 2) if agg["conversions"] else 0
    agg["roas"] = round(agg["revenue"] / agg["spend"], 2) if agg["spend"] else 0
    agg["frequency"] = round(agg["impressions"] / max(1, agg["reach"]), 2)
    daily = [{"day": d + 1,
              "spend": round(agg["spend"] / days, 2),
              "conversions": round(agg["conversions"] / days
                                   * (0.75 + 0.5 * (1 - math.exp(-(d + 1) / 3))), 1)}
             for d in range(days)]
    ab = ws.get("ab_test") or {}
    ab_result = None
    if ab.get("enabled"):
        base = agg["ctr"] or 1.2
        ab_result = {"variable": ab.get("variable"),
                     "winner_metric": ab.get("winner_metric"),
                     "variant_a": {"ctr": round(base, 2),
                                   "cpa": agg["cpa"]},
                     "variant_b": {"ctr": round(base * 1.28, 2),
                                   "cpa": round(agg["cpa"] * 0.82, 2) if agg["cpa"] else 0},
                     "winner": "B",
                     "note": "Variant B wins on lower CPA. Move budget to B, keep A as control record."}
    return {"label": LABEL, "tool": TOOL_NAME, "engine_version": ENGINE_VERSION,
            "quality_score": rub["total"], "rubric": rub,
            "critical_failures": crit, "results": agg, "adsets": rows,
            "daily": daily, "ab_result": ab_result,
            "mastery": rub["total"] >= 70 and not crit,
            "feedback": _feedback(ws, agg, crit)}


def _feedback(ws, agg, crit):
    out = []
    if crit:
        out.append("Fix critical failures first — real Ads Manager would reject or starve this campaign.")
    if agg["ctr"] and agg["ctr"] < 1:
        out.append(f"CTR {agg['ctr']}% is weak. Stronger hook in primary text line 1 + video/carousel creative.")
    if agg["frequency"] > 3:
        out.append(f"Frequency {agg['frequency']} — audience seeing ad too often. Widen audience or refresh creative.")
    if agg["roas"] and agg["roas"] < 2:
        out.append(f"ROAS {agg['roas']}x below 2x. Retargeting + lookalike usually lift ROAS fastest.")
    if agg["roas"] >= 2.5:
        out.append(f"ROAS {agg['roas']}x is healthy for this practice brand. Scale budget 20% steps, watch CPA.")
    if not (ws.get("ab_test") or {}).get("enabled"):
        out.append("Run an A/B test (creative or audience) before scaling — one variable at a time.")
    if not out:
        out.append("Campaign structure is sound. Publish, wait for learning, then optimise by CPA not clicks.")
    return out


TASKS = [
    {"id": 1, "title": "Launch first Sales campaign", "xp": 50,
     "brief": "Kavya Clothing festival sale: Sales objective, pixel on, "
              "₹500+/day, one interest ad set, one ad with Shop Now. Publish.",
     "criteria": ["Sales objective + published", "Pixel on", "Conversions 10+"]},
    {"id": 2, "title": "Interest audience that converts", "xp": 60,
     "brief": "Build an interest audience: women 22–40, Coimbatore + "
              "Tamil Nadu, 3+ fashion interests, Feed + Reels placements.",
     "criteria": ["Interest ad set 3+ interests", "Audience 50k+", "CTR 1%+"]},
    {"id": 3, "title": "Lookalike + retargeting funnel", "xp": 80,
     "brief": "Add a 1% lookalike of purchasers and a 30-day website "
              "retargeting ad set. Full funnel, not one audience.",
     "criteria": ["Lookalike with source", "Retargeting with pixel", "2+ ad sets"]},
    {"id": 4, "title": "A/B test the creative", "xp": 80,
     "brief": "Two ads, A/B test on creative, winner by CPA. "
              "UTM on both ads so GA4 can verify.",
     "criteria": ["2+ ads", "A/B test enabled (creative)", "UTM on ads"]},
    {"id": 5, "title": "Profitable campaign capstone", "xp": 120,
     "brief": "Independent: quality 85+, ROAS 2.5x+, CPA ₹650 or less, "
              "zero critical failures, inside ₹20,000 cap.",
     "criteria": ["Quality 85+", "ROAS 2.5x+", "CPA ≤ ₹650", "Zero criticals"]},
]
TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def _c(label, target, achieved, met, hint):
    return {"label": label, "target": target, "achieved": achieved,
            "met": bool(met), "hint": hint}


def grade_task(task_id, ws):
    ws = copy.deepcopy(ws or {})
    c, adsets, ads = ws.get("campaign") or {}, _adsets(ws), _ads(ws)
    sim, agg, crit = simulate(ws), simulate(ws)["results"], critical_failures(ws)
    types = {a.get("audience_type") for a in adsets}
    interest = [a for a in adsets if a.get("audience_type") == "interest"]
    checks = {
        1: [_c("Sales + published", "yes",
               f"{c.get('objective')}/{bool(ws.get('published'))}",
               c.get("objective") == "sales" and ws.get("published"),
               "Objective Sales, then Publish."),
            _c("Pixel on", "yes", any(a.get("pixel") for a in adsets),
               any(a.get("pixel") for a in adsets), "Turn pixel on in ad set."),
            _c("Conversions", "10+", agg["conversions"],
               agg["conversions"] >= 10, "₹500/day x 7 days, good creative.")],
        2: [_c("Interest ad set 3+ interests", "3+",
               max([len(a.get("interests") or []) for a in interest], default=0),
               any(len(a.get("interests") or []) >= 3 for a in interest),
               "Add Fashion, Ethnic wear, Online shopping."),
            _c("Audience size", "50k+",
               max([audience_size(a) for a in interest], default=0),
               any(audience_size(a) >= 50000 for a in interest),
               "Widen location/age if too narrow."),
            _c("CTR", "1%+", agg["ctr"], agg["ctr"] >= 1,
               "Hook first line, video/carousel.")],
        3: [_c("Lookalike with source", "yes",
               "lookalike" in types and any(a.get("lookalike_source") for a in adsets),
               "lookalike" in types and any(a.get("lookalike_source") for a in adsets),
               "Source: purchasers, 1%."),
            _c("Retargeting with pixel", "yes",
               "retargeting" in types and any(a.get("pixel") for a in adsets
                                              if a.get("audience_type") == "retargeting"),
               "retargeting" in types and any(a.get("pixel") for a in adsets
                                              if a.get("audience_type") == "retargeting"),
               "30-day website visitors."),
            _c("Ad sets", "2+", len(adsets), len(adsets) >= 2,
               "Interest + lookalike + retargeting.")],
        4: [_c("Ads", "2+", len(ads), len(ads) >= 2, "Duplicate ad, change hook."),
            _c("A/B creative test", "enabled",
               (ws.get("ab_test") or {}).get("variable"),
               (ws.get("ab_test") or {}).get("enabled")
               and (ws.get("ab_test") or {}).get("variable") == "creative",
               "A/B Test section: variable Creative."),
            _c("UTM on ads", "all", sum(1 for a in ads if a.get("utm")),
               ads and all(a.get("utm") for a in ads), "UTM toggle on each ad.")],
        5: [_c("Quality", "85+", sim["quality_score"],
               sim["quality_score"] >= 85, "Full funnel + A/B + tracking."),
            _c("ROAS", "2.5x+", agg["roas"], agg["roas"] >= 2.5,
               "Retargeting/lookalike lift ROAS."),
            _c("CPA", "≤ ₹650", agg["cpa"], 0 < agg["cpa"] <= 650,
               "Better audience + creative lowers CPA."),
            _c("Critical failures", "0", len(crit), not crit,
               "Fix every critical first.")],
    }
    rows = checks[int(task_id)]
    passed = all(r["met"] for r in rows) and not crit
    task = TASK_BY_ID[int(task_id)]
    return {"task_id": int(task_id), "title": task["title"], "passed": passed,
            "xp": task["xp"] if passed else 0, "xp_available": task["xp"],
            "criteria": rows, "quality_score": sim["quality_score"],
            "results": agg, "critical_failures": crit,
            "feedback": sim["feedback"]}


def public_tasks(progress=None):
    progress = progress or {}
    out, unlocked = [], True
    for t in TASKS:
        p = progress.get(t["id"], {})
        status = "passed" if p.get("passed") else "available" if unlocked else "locked"
        if not p.get("passed"):
            unlocked = False
        out.append({**t, "status": status, "best_score": p.get("best_score")})
    return {"label": LABEL, "tool": TOOL_NAME, "total_xp": TOTAL_XP,
            "xp_earned": sum(t["xp"] for t in TASKS
                             if progress.get(t["id"], {}).get("passed")),
            "tasks": out}


def starter_workspace():
    return {"mode": "guided", "published": False,
            "campaign": {"name": "Kavya Festival Sale — Sales",
                         "objective": "sales", "budget_type": "daily",
                         "budget": 500, "days": 7, "cbo": True},
            "adsets": [{"name": "Women 22-40 Interest",
                        "audience_type": "interest",
                        "location": "Coimbatore + Tamil Nadu",
                        "age_min": 22, "age_max": 40, "gender": "women",
                        "interests": ["Fashion", "Ethnic wear",
                                      "Online shopping"],
                        "lookalike_source": "", "lookalike_percent": 1,
                        "retarget_days": 30,
                        "placements": ["Instagram Feed", "Instagram Reels",
                                       "Facebook Feed"],
                        "optimization_event": "purchase", "pixel": True}],
            "ads": [{"name": "Festival Kurtis Video",
                     "primary_text": "Festival kurtis from ₹999 — soft cotton, "
                                     "sizes S to 3XL, COD available in Coimbatore.",
                     "headline": "Festival Kurtis ₹999 Onwards",
                     "description": "Free delivery over ₹1,499",
                     "cta": "Shop Now", "format": "video",
                     "url": "https://kavyaclothing.example/festival",
                     "utm": True}],
            "ab_test": {"enabled": False, "variable": "creative",
                        "split": 50, "winner_metric": "cpa"}}


def reference_workspace():
    ws = starter_workspace()
    ws.update({"mode": "independent", "published": True})
    ws["campaign"]["budget"] = 900
    ws["adsets"] += [
        {"name": "Lookalike Purchasers 1%", "audience_type": "lookalike",
         "location": "Tamil Nadu", "age_min": 22, "age_max": 45,
         "gender": "women", "interests": [],
         "lookalike_source": "Purchasers 180 days", "lookalike_percent": 1,
         "retarget_days": 30,
         "placements": ["Instagram Feed", "Instagram Reels", "Stories"],
         "optimization_event": "purchase", "pixel": True},
        {"name": "Website Visitors 30d", "audience_type": "retargeting",
         "location": "Tamil Nadu", "age_min": 18, "age_max": 55,
         "gender": "all", "interests": [], "lookalike_source": "",
         "lookalike_percent": 1, "retarget_days": 30,
         "placements": ["Instagram Feed", "Facebook Feed", "Stories"],
         "optimization_event": "purchase", "pixel": True}]
    ws["ads"].append(
        {"name": "Carousel Bestsellers",
         "primary_text": "Our 5 best-selling kurtis this month — real "
                         "customer photos, easy 7-day exchange.",
         "headline": "Bestsellers, COD Available",
         "description": "Sizes S to 3XL", "cta": "Shop Now",
         "format": "carousel",
         "url": "https://kavyaclothing.example/bestsellers", "utm": True})
    ws["ab_test"] = {"enabled": True, "variable": "creative",
                     "split": 50, "winner_metric": "cpa"}
    return ws


SCENARIO = {"label": LABEL, "tool": TOOL_NAME, "brand": BRAND,
            "module": "Module 7: Meta Ads & Social Media Advertising",
            "objectives": OBJECTIVES, "interests": INTERESTS,
            "placements": PLACEMENTS, "ctas": CTAS, "aov": AOV,
            "max_budget": MAX_BUDGET,
            "starter_workspace": starter_workspace(),
            "guidance": ["Campaign objective first, then audience, then ad",
                         "Interest finds new buyers, retargeting closes them",
                         "Pixel on for Sales — optimise purchase, not clicks",
                         "A/B test one variable, winner by CPA",
                         "Scale 20% steps after learning, watch frequency"]}


def _digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True,
                                     default=str).encode()).hexdigest()[:24]


def _progress(user):
    progress = {}
    for run in SimulationRun.objects.filter(
            user=user, scenario__startswith="metalab-task-"):
        try:
            tid = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        e = progress.setdefault(tid, {"passed": False, "best_score": 0})
        if run.result.get("passed"):
            e["passed"] = True
        e["best_score"] = max(e["best_score"],
                              run.result.get("quality_score", 0))
    return progress


class MetaLabScenarioView(APIView):
    def get(self, request):
        return Response(SCENARIO)


class MetaLabSimulateView(APIView):
    def post(self, request):
        ws = request.data.get("workspace") or request.data
        result = simulate(ws)
        SimulationRun.objects.get_or_create(
            idempotency_key=f"metalab-sim:{request.user.id}:"
                            f"{ENGINE_VERSION}:{_digest(ws)}",
            defaults={"user": request.user, "scenario": "metalab",
                      "inputs": {"workspace": ws}, "result": result})
        return Response(result)


class MetaLabTasksView(APIView):
    def get(self, request):
        return Response(public_tasks(_progress(request.user)))


class MetaLabTaskGradeView(APIView):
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
            idempotency_key=f"metalab-task:{request.user.id}:"
                            f"{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"metalab-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


METALAB_URLPATTERNS = [
    path("metalab/scenario/", MetaLabScenarioView.as_view()),
    path("metalab/simulate/", MetaLabSimulateView.as_view()),
    path("metalab/tasks/", MetaLabTasksView.as_view()),
    path("metalab/tasks/grade/", MetaLabTaskGradeView.as_view()),
]
