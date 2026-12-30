"""AdLab Module 06 student missions (10 sequential real-console jobs).

Definitions are plain serialisable data so the frontend can render the
assignments inbox / brief / live checklist, while grading stays on the
backend (deterministic, from the submitted campaign + engine result).
Simulated educational data only; fictional clothing brand, INR.
"""
import copy
import re

from .engine import BUDGET_CAP_INR_30D, run_google_ads

# Criterion spec: metric evaluated by _metrics(), op in eq/gte/lte/between/true,
# target for display, step = builder step index for deep-linking.
def _c(key, label, metric, op, target, step, hint, fmt="num"):
    return {"key": key, "label": label, "metric": metric, "op": op,
            "target": target, "step": step, "hint": hint, "format": fmt}

TASKS = [
    {"id": 1, "slug": "launch-first-campaign", "xp": 50, "mode": "guided",
     "title": "Launch your first Search campaign",
     "client": "Kavya, owner of a fictional Coimbatore clothing store",
     "brief": "Kavya's new kurti collection is live on her website but nobody "
              "is finding it. Launch her first Search campaign for online "
              "purchases inside the Rs.20,000 / 30-day budget and bring in "
              "real simulated orders.",
     "objective": "Publish a Sales campaign within budget that gets conversions.",
     "criteria": [
         _c("objective_sales", "Objective is Sales (Purchase conversion)", "objective", "eq", "sales", 0,
            "Objective step: choose Sales — the conversion is a purchase."),
         _c("budget_cap", "30-day budget within Rs.20,000 cap", "budget_30d_inr", "lte", 20000, 1,
            "Settings: daily budget x 30 must stay at or under Rs.20,000 (Rs.650/day = Rs.19,500).", "inr"),
         _c("tracking_on", "Purchase tracking is ON", "tracking_enabled", "true", True, 5,
            "Landing & tracking step: switch purchase tracking on."),
         _c("conversions", "At least 10 simulated purchases", "conversions", "gte", 10, 6,
            "Publish from Review and check conversions in Reports."),
     ]},
    {"id": 2, "slug": "keyword-research", "xp": 60, "mode": "guided",
     "title": "Keyword research like a media buyer",
     "client": "Kavya (clothing store) — expanding the account",
     "brief": "The first campaign works, but it only covers a few searches. "
              "Use the keyword planner to widen coverage without buying "
              "expensive clicks: at least 8 keywords, a real match-type mix, "
              "and average CPC kept under control.",
     "objective": "8+ keywords, 2+ match types, avg CPC at or under Rs.30.",
     "criteria": [
         _c("kw_count", "At least 8 keywords in the campaign", "keyword_count", "gte", 8, 2,
            "Ad groups & keywords: tick more planner keywords or add your own."),
         _c("match_mix", "At least 2 match types used", "match_type_count", "gte", 2, 2,
            "Set some keywords to [Exact] and others to \"Phrase\" in the selected table."),
         _c("avg_cpc", "Average CPC at or under Rs.30", "avg_cpc_inr", "lte", 30, 2,
            "Prefer lower CPC-range, long-tail keywords over broad head terms.", "inr"),
         _c("conversions", "Still getting at least 10 purchases", "conversions", "gte", 10, 6,
            "Publish and confirm the wider keyword set still converts."),
     ]},
    {"id": 3, "slug": "strong-rsa", "xp": 60, "mode": "guided",
     "title": "Write an Excellent responsive search ad",
     "client": "Kavya (clothing store) — ad copy refresh",
     "brief": "Competitors are out-writing Kavya's ads. Rewrite the ads so "
              "the console rates ad strength Excellent: 10+ unique headlines "
              "per ad group, with the keyword inside the copy.",
     "objective": "Every ad group: 10+ headlines, Excellent strength, keyword in headlines.",
     "criteria": [
         _c("headlines", "10+ headlines in every ad group", "min_headlines_per_group", "gte", 10, 3,
            "Ads step: fill at least 10 headline fields in each ad group tab."),
         _c("strength", "Ad strength Excellent in every ad group", "min_ad_strength_score", "gte", 85, 3,
            "Unique headlines + keyword + 2 descriptions push the meter to Excellent."),
         _c("kw_in_headline", "Keyword appears in the headlines", "keyword_in_headlines", "true", True, 3,
            "Put a keyword word (kurti, saree, cotton...) into a headline."),
         _c("descriptions", "2+ descriptions in every ad group", "min_descriptions_per_group", "gte", 2, 3,
            "Ads step: write at least 2 descriptions per ad group."),
     ]},
    {"id": 4, "slug": "cut-waste", "xp": 70, "mode": "guided",
     "title": "Cut the waste: negative keywords",
     "client": "Kavya (clothing store) — search terms audit",
     "brief": "The search-terms report shows clicks for 'free kurti', 'kurti "
              "jobs' and 'wholesale'. Those people will never buy. Block the "
              "waste with negative keywords and lift CTR.",
     "objective": "5+ negative keywords and CTR of at least 5%.",
     "criteria": [
         _c("negatives", "At least 5 negative keywords", "negative_count", "gte", 5, 2,
            "Keywords step: add negatives like free, jobs, wholesale, diy, stitching."),
         _c("ctr", "CTR at least 5%", "ctr_pct", "gte", 5, 6,
            "Relevant keywords + strong headlines + negatives lift CTR.", "pct"),
         _c("broad_control", "Broad match is at most 60% of keywords", "broad_share_pct", "lte", 60, 2,
            "Change some Broad keywords to Phrase or Exact.", "pct"),
         _c("conversions", "At least 10 purchases kept", "conversions", "gte", 10, 6,
            "Cutting waste should protect conversions, not kill them."),
     ]},
    {"id": 5, "slug": "budget-pacing", "xp": 70, "mode": "guided",
     "title": "Budget pacing: use it, don't blow it",
     "client": "Kavya (clothing store) — month-end budget review",
     "brief": "Finance approved exactly Rs.20,000 for 30 days. Kavya wants "
              "the full budget working — spend 90-100% of the cap, never "
              "over it. Set the daily budget like a professional.",
     "objective": "Simulated spend between Rs.18,000 and Rs.20,000.",
     "criteria": [
         _c("spend_band", "Spend is 90-100% of the Rs.20,000 cap", "spend_pct_of_cap", "between", [90, 100], 1,
            "Settings: Rs.650/day projects Rs.19,500. Too low underspends, over Rs.666/day breaks the cap.", "pct"),
         _c("budget_cap", "30-day budget within cap", "budget_30d_inr", "lte", 20000, 1,
            "Daily budget x 30 must stay at or under Rs.20,000.", "inr"),
         _c("conversions", "At least 15 purchases", "conversions", "gte", 15, 6,
            "A fully-used budget should deliver real order volume."),
     ]},
    {"id": 6, "slug": "local-targeting", "xp": 80, "mode": "guided",
     "title": "Win Coimbatore: local targeting",
     "client": "Kavya (clothing store) — Coimbatore store push",
     "brief": "Kavya is opening a Coimbatore outlet and wants nearby "
              "shoppers only. Target Coimbatore with a sensible radius and "
              "keep cost per purchase at or under Rs.650.",
     "objective": "Coimbatore targeted, CPA at or under Rs.650.",
     "criteria": [
         _c("location", "Coimbatore is targeted", "targets_coimbatore", "true", True, 1,
            "Settings: select Coimbatore in Locations."),
         _c("radius", "Radius between 5 and 50 km", "radius_km", "between", [5, 50], 1,
            "Settings: a 10-30 km radius fits a city store."),
         _c("cpa", "CPA at or under Rs.650", "cpa_inr", "lte", 650, 6,
            "Cheaper relevant keywords, good landing page and tracking lower CPA.", "inr"),
         _c("conversions", "At least 10 purchases", "conversions", "gte", 10, 6,
            "Local targeting must still deliver orders."),
     ]},
    {"id": 7, "slug": "assets-that-sell", "xp": 80, "mode": "guided",
     "title": "Assets that sell: bigger ads, more clicks",
     "client": "Kavya (clothing store) — festive sale",
     "brief": "For the festive sale the ad must take up more space on the "
              "results page. Switch on sitelinks, callouts and structured "
              "snippets, and prove CTR improves versus the same campaign "
              "without assets.",
     "objective": "All asset types on, CTR beats the no-assets baseline.",
     "criteria": [
         _c("sitelinks", "At least 4 sitelinks", "sitelink_count", "gte", 4, 4,
            "Assets step: select 4+ sitelinks."),
         _c("callouts", "At least 3 callouts", "callout_count", "gte", 3, 4,
            "Assets step: select 3+ callouts (free shipping, COD, returns...)."),
         _c("snippets", "At least 1 structured snippet", "snippet_count", "gte", 1, 4,
            "Assets step: select a structured snippet."),
         _c("ctr_lift", "CTR higher than the same campaign without assets", "ctr_lift_pct", "gte", 1, 6,
            "Publish with assets on; we re-run your campaign without assets as the baseline.", "pct"),
     ]},
    {"id": 8, "slug": "fix-broken-campaign", "xp": 100, "mode": "guided",
     "title": "Fix the broken campaign",
     "client": "New client handover — account in trouble",
     "brief": "You inherited this campaign from another freelancer: all "
              "broad match, no negatives, weak ads, tracking off and the "
              "budget over the cap. Diagnose it in the console and fix it "
              "until it passes with no critical failures.",
     "objective": "Quality 70+, zero critical failures, waste controlled.",
     "criteria": [
         _c("quality", "Quality score at least 70/100", "quality_score", "gte", 70, 6,
            "Fix structure, keywords, copy, assets, landing and tracking — check the rubric."),
         _c("no_critical", "Zero critical failures", "critical_count", "lte", 0, 6,
            "Budget within cap, tracking on, headlines written, landing rated."),
         _c("negatives", "At least 3 negative keywords added", "negative_count", "gte", 3, 2,
            "Keywords step: block free / jobs / wholesale type searches."),
         _c("broad_control", "Broad match is at most 60% of keywords", "broad_share_pct", "lte", 60, 2,
            "Tighten Broad keywords to Phrase or Exact.", "pct"),
         _c("tracking_on", "Purchase tracking switched ON", "tracking_enabled", "true", True, 5,
            "Landing & tracking step: tracking was off — switch it on."),
     ]},
    {"id": 9, "slug": "scale-the-winner", "xp": 100, "mode": "guided",
     "title": "Scale the winner",
     "client": "Kavya (clothing store) — growth month",
     "brief": "One ad group is clearly winning. Duplicate it into its own "
              "themed ad group (3 ad groups total), push the budget up, and "
              "scale to 40+ purchases while holding CPA at or under Rs.550.",
     "objective": "3 ad groups, 40+ conversions, CPA at or under Rs.550.",
     "criteria": [
         _c("ad_groups", "3 ad groups (winner duplicated)", "ad_group_count", "gte", 3, 2,
            "Keywords step: + Ad group, copy the winning theme with its own keywords and ad."),
         _c("budget_up", "Daily budget at least Rs.600", "daily_budget_inr", "gte", 600, 1,
            "Settings: scaling needs budget — Rs.600-666/day stays inside the cap.", "inr"),
         _c("conversions", "At least 40 purchases", "conversions", "gte", 40, 6,
            "Cheap relevant keywords + strong ads + good landing page = volume."),
         _c("cpa", "CPA at or under Rs.550", "cpa_inr", "lte", 550, 6,
            "Scale efficiently: cut expensive keywords, keep exact/phrase control.", "inr"),
     ]},
    {"id": 10, "slug": "client-report", "xp": 150, "mode": "independent",
     "title": "Client report: independent mastery run",
     "client": "Kavya (clothing store) — final review meeting",
     "brief": "Final task, no template: build the whole campaign yourself "
              "in Independent mode and present results Kavya would renew "
              "for — quality 85+, CPA at or under Rs.550, ROAS at least "
              "2.5x — then answer the explanation question correctly.",
     "objective": "Independent run: quality 85+, CPA <= Rs.550, ROAS >= 2.5x, explanation correct.",
     "criteria": [
         _c("independent", "Built in Independent mode", "mode", "eq", "independent", 0,
            "Switch to Independent (top of the console) and build from scratch."),
         _c("quality", "Quality score at least 85/100", "quality_score", "gte", 85, 6,
            "Every rubric section matters at 85+: structure, keywords, copy, assets, landing, tracking."),
         _c("cpa", "CPA at or under Rs.550", "cpa_inr", "lte", 550, 6,
            "Efficient keywords and a strong landing page keep CPA down.", "inr"),
         _c("roas", "ROAS at least 2.5x", "roas", "gte", 2.5, 6,
            "Revenue (Rs.1,499/order) must be 2.5x the ad spend.", "x"),
         _c("no_critical", "Zero critical failures", "critical_count", "lte", 0, 6,
            "No over-cap budget, tracking on, landing rated."),
         _c("explanation", "Explanation question answered correctly", "explanation_correct", "true", True, 6,
            "After publishing, answer 'Explain your result' in Reports."),
     ]},
]

TASK_BY_ID = {t["id"]: t for t in TASKS}
TOTAL_XP = sum(t["xp"] for t in TASKS)


def public_tasks():
    return {"label": "SIMULATED educational data — not a real ads account",
            "total_xp": TOTAL_XP, "tasks": TASKS}


def _num(value, default=0.0):
    try:
        return float(value) if value not in (None, "") else default
    except (TypeError, ValueError):
        return default


def _metrics(inputs, result, explanation_correct=False):
    campaign = inputs.get("campaign") or {}
    groups = inputs.get("ad_groups") or []
    keywords = [k for g in groups for k in (g.get("keywords") or [])]
    match_types = [str(k.get("match_type") or "broad").lower()
                   for k in keywords if isinstance(k, dict)]
    headlines = [[h for h in ((g.get("ad") or {}).get("headlines") or []) if str(h).strip()]
                 for g in groups]
    descriptions = [[d for d in ((g.get("ad") or {}).get("descriptions") or []) if str(d).strip()]
                    for g in groups]
    kw_words = {w for k in keywords if isinstance(k, dict)
                for w in re.findall(r"[a-z]+", str(k.get("text") or "").lower())
                if len(w) > 3}
    assets = inputs.get("assets") or {}
    locations = [str(x).lower() for x in (campaign.get("locations") or [])]
    daily = _num(campaign.get("daily_budget_inr"))
    cost = _num(result.get("cost_inr"))
    strengths = [g.get("ad_strength_score") or 0
                 for g in result.get("ad_group_results") or []]
    return {
        "objective": str(inputs.get("objective") or "").lower(),
        "mode": str(inputs.get("mode") or result.get("mode") or "").lower(),
        "budget_30d_inr": round(daily * 30, 2),
        "daily_budget_inr": daily,
        "tracking_enabled": bool(inputs.get("tracking_enabled")),
        "conversions": _num(result.get("conversions")),
        "keyword_count": len(keywords),
        "match_type_count": len(set(match_types)),
        "broad_share_pct": round(100 * match_types.count("broad") / len(match_types), 1)
                           if match_types else 0,
        "avg_cpc_inr": _num(result.get("avg_cpc_inr")),
        "min_headlines_per_group": min((len(h) for h in headlines), default=0),
        "min_descriptions_per_group": min((len(d) for d in descriptions), default=0),
        "min_ad_strength_score": min(strengths) if strengths else 0,
        "keyword_in_headlines": any(w in h.lower() for hs in headlines
                                    for h in hs for w in kw_words),
        "negative_count": len([n for n in inputs.get("negatives") or [] if str(n).strip()]),
        "ctr_pct": _num(result.get("ctr_pct")),
        "spend_pct_of_cap": round(100 * cost / BUDGET_CAP_INR_30D, 1),
        "targets_coimbatore": any("coimbatore" in loc for loc in locations),
        "radius_km": _num(campaign.get("radius_km")),
        "cpa_inr": _num(result.get("cpa_inr"), 999999),
        "sitelink_count": len(assets.get("sitelinks") or []),
        "callout_count": len(assets.get("callouts") or []),
        "snippet_count": len(assets.get("snippets") or []),
        "quality_score": _num(result.get("quality_score")),
        "critical_count": len(result.get("critical_failures") or []),
        "ad_group_count": len(groups),
        "roas": _num(result.get("roas")),
        "explanation_correct": bool(explanation_correct),
    }


def _check(spec, value):
    op, target = spec["op"], spec["target"]
    if op == "eq":
        return value == target
    if op == "true":
        return value is True
    if op == "gte":
        return _num(value) >= _num(target)
    if op == "lte":
        return _num(value) <= _num(target)
    if op == "between":
        return _num(target[0]) <= _num(value) <= _num(target[1])
    return False


def _target_text(spec):
    t, fmt = spec["target"], spec["format"]
    if spec["op"] == "true":
        return "Yes"
    if spec["op"] == "eq":
        return str(t).title()
    if spec["op"] == "between":
        lo, hi = t
        return f"{lo}-{hi}%" if fmt == "pct" else f"{lo}-{hi}"
    prefix = {"gte": ">= ", "lte": "<= "}.get(spec["op"], "")
    if fmt == "inr":
        return f"{prefix}Rs.{t:,}"
    if fmt == "pct":
        return f"{prefix}{t}%"
    if fmt == "x":
        return f"{prefix}{t}x"
    return f"{prefix}{t}"


def grade_task(task_id, inputs, explanation_correct=False):
    """Deterministic grading. Returns report dict or None for unknown task."""
    task = TASK_BY_ID.get(int(task_id)) if str(task_id).isdigit() else None
    if task is None:
        return None
    inputs = inputs if isinstance(inputs, dict) else {}
    result = run_google_ads(inputs)
    metrics = _metrics(inputs, result, explanation_correct)
    if task["id"] == 7:  # counterfactual baseline: same campaign, no assets
        bare = copy.deepcopy(inputs)
        bare["assets"] = {"sitelinks": [], "callouts": [], "snippets": []}
        base_ctr = _num(run_google_ads(bare).get("ctr_pct"))
        metrics["ctr_lift_pct"] = round(
            100 * (metrics["ctr_pct"] - base_ctr) / base_ctr, 1) if base_ctr else 0
        metrics["baseline_ctr_pct"] = base_ctr
    criteria = []
    for spec in task["criteria"]:
        value = metrics.get(spec["metric"])
        passed = _check(spec, value)
        criteria.append({
            "key": spec["key"], "label": spec["label"], "step": spec["step"],
            "hint": spec["hint"], "format": spec["format"],
            "target": spec["target"], "target_text": _target_text(spec),
            "achieved": value, "passed": passed,
            "feedback": "Done." if passed else spec["hint"],
        })
    passed_count = sum(1 for c in criteria if c["passed"])
    passed_all = passed_count == len(criteria)
    return {
        "task_id": task["id"], "slug": task["slug"], "title": task["title"],
        "passed": passed_all,
        "score": round(100 * passed_count / len(criteria)) if criteria else 0,
        "xp": task["xp"], "xp_awarded": task["xp"] if passed_all else 0,
        "criteria": criteria,
        "metrics": {k: v for k, v in metrics.items()},
        "result": result,
        "next_task_id": task["id"] + 1 if passed_all and task["id"] < len(TASKS) else None,
        "message": (f"Task passed — +{task['xp']} XP. "
                    + (f"Task {task['id'] + 1} unlocked." if task["id"] < len(TASKS)
                       else "All 10 AdLab tasks complete!"))
                   if passed_all else
                   f"{passed_count}/{len(criteria)} criteria met. Fix the items below and retry.",
    }
