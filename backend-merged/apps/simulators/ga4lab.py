"""GA4 Lab Simulator backend — deterministic simulated analytics dataset.

Own "GA4 Lab" branding for teaching only: fictional clothing practice
brand, simulated data, no real analytics property and no third-party
assets.  The dataset is generated from a fixed seed, so every call (and
every student) sees exactly the same 30 days; grading in
``ga4lab_tasks`` checks answers against truths computed from this data.

Planted insights (by construction, verified in test_ga4lab):
  * Organic Search brings the most sessions; Paid Search (google / cpc)
    has the best ROAS of the channels with spend.
  * Mobile is the majority of traffic but converts far below desktop.
  * Instagram (Organic Social) has the highest engagement, low purchase.
  * Funnel's biggest drop is add_to_cart -> begin_checkout.
  * Paid Search CPA rises sharply in the last 7 days (anomaly).

Parent wiring (do not edit urls.py here): add ``GA4LAB_URLPATTERNS``
to apps/simulators/urls.py urlpatterns.
"""
import hashlib
import json
import random
from datetime import date, timedelta

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

LABEL = "SIMULATED educational data — not a real analytics property"
BRAND = "Kavya Clothing (fictional practice brand)"
LAB_NAME = "GA4 Lab"
AOV_INR = 1499
SEED = 20261230
START_DATE = date(2026, 11, 1)
DEFAULT_DAYS = 30

# channel, source, medium, session share, purchase rate/session,
# engagement rate, spend per session (INR, 0 = no paid spend),
# avg engagement seconds
_CHANNELS = [
    ("Paid Search", "google", "cpc", 0.27, 0.048, 0.62, 26.0, 54),
    ("Organic Search", "google", "organic", 0.31, 0.032, 0.58, 0.0, 61),
    ("Direct", "(direct)", "(none)", 0.13, 0.027, 0.55, 0.0, 48),
    ("Organic Social", "instagram", "organic_social", 0.17, 0.008, 0.78, 9.0, 96),
    ("WhatsApp Referral", "whatsapp", "referral", 0.07, 0.030, 0.66, 22.0, 72),
    ("Email", "newsletter", "email", 0.05, 0.040, 0.64, 30.0, 68),
]
# device, session share, conversion factor, engagement factor
_DEVICES = [
    ("mobile", 0.68, 0.55, 0.94),
    ("desktop", 0.26, 1.75, 1.08),
    ("tablet", 0.06, 0.95, 1.0),
]
# city, session share, conversion factor
_CITIES = [
    ("Coimbatore", 0.34, 1.15),
    ("Chennai", 0.22, 1.00),
    ("Bengaluru", 0.18, 0.95),
    ("Madurai", 0.14, 0.90),
    ("Kochi", 0.12, 0.88),
]
_PAGES = [
    ("/", "Home", 0.30), ("/collections/kurtis", "Kurti Collection", 0.20),
    ("/products/cotton-kurti", "Cotton Kurti — Product", 0.14),
    ("/collections/sarees", "Saree Collection", 0.12),
    ("/sale", "Festive Sale", 0.09), ("/cart", "Cart", 0.07),
    ("/checkout", "Checkout", 0.05), ("/about", "About the Store", 0.03),
]
EVENT_NAMES = ["page_view", "view_item", "add_to_cart", "begin_checkout",
               "purchase", "generate_lead", "click_whatsapp", "scroll"]
# Funnel step ratios of sessions (purchase = real orders, ~2.9%).
_FUNNEL_RATIOS = [("session_start", 1.0), ("view_item", 0.55),
                  ("add_to_cart", 0.30), ("begin_checkout", 0.075)]
# campaign, channel, share of channel, conversion factor, spend factor
_CAMPAIGNS = [
    ("Search - Kurtis Core", "Paid Search", 0.55, 1.18, 0.92),
    ("Search - Saree Generic", "Paid Search", 0.45, 0.78, 1.10),
    ("Reels - Festive Looks", "Organic Social", 1.0, 1.0, 1.0),
    ("WhatsApp - Repeat Buyers", "WhatsApp Referral", 1.0, 1.0, 1.0),
    ("Email - New Collection", "Email", 1.0, 1.0, 1.0),
]


def _r2(x):
    return round(float(x), 2)


def _rows(days=DEFAULT_DAYS):
    """Internal channel x device x city x day cells (seeded, stable)."""
    rng = random.Random(SEED)
    rows = []
    for day in range(days):
        d = START_DATE + timedelta(days=day)
        dow_factor = {4: 1.08, 5: 1.18, 6: 1.14}.get(d.weekday(), 1.0)
        base = 1120 * (1 + 0.006 * day) * dow_factor
        last7 = day >= days - 7
        anomaly_step = (day - (days - 7) + 1) if last7 else 0
        for ch, src, med, share, conv, eng, spend_ps, eng_sec in _CHANNELS:
            for dev, dshare, dconv, deng in _DEVICES:
                for city, cshare, cconv in _CITIES:
                    jitter = rng.uniform(0.94, 1.06)
                    sessions = base * share * dshare * cshare * jitter
                    rate = conv * dconv * cconv
                    spend_rate = spend_ps
                    if ch == "Paid Search" and last7:
                        # Anomaly: clicks get pricier, conversion slips.
                        spend_rate *= 1 + 0.09 * anomaly_step
                        rate *= 1 - 0.015 * anomaly_step
                    orders = sessions * rate
                    rows.append({
                        "day": day, "date": d.isoformat(), "channel": ch,
                        "source": src, "medium": med, "device": dev,
                        "city": city, "sessions": sessions,
                        "users": sessions * 0.82,
                        "new_users": sessions * 0.51,
                        "engaged_sessions": sessions * min(0.95, eng * deng),
                        "orders": orders, "spend": sessions * spend_rate,
                        "engagement_seconds": eng_sec * deng,
                    })
    return rows


def _aggregate(rows):
    sessions = sum(r["sessions"] for r in rows)
    orders = int(round(sum(r["orders"] for r in rows)))
    spend = sum(r["spend"] for r in rows)
    engaged = sum(r["engaged_sessions"] for r in rows)
    revenue = orders * AOV_INR
    return {
        "users": int(round(sum(r["users"] for r in rows))),
        "new_users": int(round(sum(r["new_users"] for r in rows))),
        "sessions": int(round(sessions)),
        "engaged_sessions": int(round(engaged)),
        "engagement_rate": _r2(engaged / sessions) if sessions else 0,
        "orders": orders, "purchases": orders,
        "conversion_rate": _r2(100 * orders / sessions) if sessions else 0,
        "revenue": revenue, "revenue_inr": revenue,
        "items": int(round(orders * 1.35)),
        "spend": _r2(spend), "spend_inr": _r2(spend),
        "cpa": _r2(spend / orders) if orders and spend else None,
        "cpa_inr": _r2(spend / orders) if orders and spend else None,
        "roas": _r2(revenue / spend) if spend else None,
        "aov": AOV_INR, "aov_inr": AOV_INR,
    }


def _events(totals):
    s, orders = totals["sessions"], totals["orders"]
    counts = {
        "page_view": int(round(s * 3.2)),
        "view_item": int(round(s * 0.55)),
        "add_to_cart": int(round(s * 0.30)),
        "begin_checkout": int(round(s * 0.075)),
        "purchase": orders,
        "generate_lead": int(round(s * 0.012)),
        "click_whatsapp": int(round(s * 0.035)),
        "scroll": int(round(s * 0.48)),
    }
    return [{"event_name": name, "event_count": counts[name],
             "users": int(round(counts[name] * 0.86)),
             "value_inr": counts[name] * AOV_INR if name == "purchase" else 0}
            for name in EVENT_NAMES]


def funnel(filters=None, days=DEFAULT_DAYS):
    """Ecommerce funnel steps with step-to-step drop-off."""
    totals = summarise(filters, days=days)
    s = totals["sessions"]
    steps = [{"step": name, "event_name": name,
              "count": int(round(s * ratio))} for name, ratio in _FUNNEL_RATIOS]
    steps.append({"step": "purchase", "event_name": "purchase",
                  "count": totals["orders"]})
    for i, step in enumerate(steps):
        if i == 0:
            step.update({"conversion_from_previous_pct": 100.0,
                         "drop_from_previous_pct": 0.0, "drop_count": 0})
        else:
            prev = steps[i - 1]["count"] or 1
            step.update({
                "conversion_from_previous_pct": _r2(100 * step["count"] / prev),
                "drop_from_previous_pct": _r2(100 * (1 - step["count"] / prev)),
                "drop_count": steps[i - 1]["count"] - step["count"],
            })
        step["share_of_sessions_pct"] = _r2(100 * step["count"] / s) if s else 0
    drops = [(steps[i - 1]["step"], steps[i]["step"],
              steps[i]["drop_from_previous_pct"]) for i in range(1, len(steps))]
    biggest = max(drops, key=lambda x: x[2]) if drops else (None, None, 0)
    return {"steps": steps,
            "biggest_drop": {"from_step": biggest[0], "to_step": biggest[1],
                             "drop_pct": biggest[2]},
            "overall_conversion_rate": totals["conversion_rate"]}


def summarise(filters=None, days=DEFAULT_DAYS):
    """Totals, optionally filtered by channel/device/city/source/medium."""
    filters = filters or {}
    rows = _rows(days)
    for key in ("channel", "device", "city", "source", "medium"):
        wanted = filters.get(key)
        if wanted:
            rows = [r for r in rows
                    if str(r[key]).lower() == str(wanted).lower()]
    if filters.get("last_days"):
        cutoff = days - int(filters["last_days"])
        rows = [r for r in rows if r["day"] >= cutoff]
    result = _aggregate(rows)
    result["filters"] = {k: v for k, v in filters.items() if v}
    result["events"] = {e["event_name"]: e["event_count"]
                        for e in _events(result)}
    return result


def _breakdown(rows, key, extra_fields=()):
    groups = {}
    for r in rows:
        groups.setdefault(r[key], []).append(r)
    out = []
    for name, grp in groups.items():
        row = {key: name, **_aggregate(grp)}
        for f in extra_fields:
            row[f] = grp[0][f]
        secs = (sum(r["engagement_seconds"] * r["sessions"] for r in grp)
                / max(1.0, sum(r["sessions"] for r in grp)))
        row["avg_engagement_time_sec"] = _r2(secs)
        out.append(row)
    return sorted(out, key=lambda x: -x["sessions"])


def _campaigns(channels):
    by_channel = {c["channel"]: c for c in channels}
    out = []
    for name, channel, share, conv_f, spend_f in _CAMPAIGNS:
        ch = by_channel[channel]
        sessions = int(round(ch["sessions"] * share))
        # Normalise within channel so campaign orders/spend sum to channel.
        siblings = [c for c in _CAMPAIGNS if c[1] == channel]
        ord_w = share * conv_f / sum(c[2] * c[3] for c in siblings)
        spend_w = share * spend_f / sum(c[2] * c[4] for c in siblings)
        orders = int(round(ch["orders"] * ord_w))
        spend = _r2(ch["spend"] * spend_w)
        revenue = orders * AOV_INR
        out.append({
            "campaign": name, "channel": channel, "source": ch["source"],
            "medium": ch["medium"], "sessions": sessions,
            "users": int(round(sessions * 0.82)), "orders": orders,
            "conversion_rate": _r2(100 * orders / sessions) if sessions else 0,
            "revenue": revenue, "spend": spend,
            "cpa": _r2(spend / orders) if orders else None,
            "roas": _r2(revenue / spend) if spend else None,
        })
    return sorted(out, key=lambda x: -x["sessions"])


def get_dataset(days=DEFAULT_DAYS):
    """Full deterministic dataset (same object values on every call)."""
    days = max(1, min(int(days or DEFAULT_DAYS), 90))
    rows = _rows(days)
    totals = _aggregate(rows)
    channels = _breakdown(rows, "channel", ("source", "medium"))
    devices = _breakdown(rows, "device")
    cities = _breakdown(rows, "city")
    daily = []
    for day in range(days):
        grp = [r for r in rows if r["day"] == day]
        agg = _aggregate(grp)
        daily.append({"date": grp[0]["date"], "day": day + 1, **agg,
                      "channel_sessions": {
                          c["channel"]: c["sessions"]
                          for c in _breakdown(grp, "channel")}})
    pages = []
    for path_, title, share in _PAGES:
        views = int(round(totals["sessions"] * 3.2 * share))
        pages.append({"page_path": path_, "page_title": title,
                      "views": views,
                      "users": int(round(views * 0.72)),
                      "engagement_rate": _r2(0.45 + share),
                      "avg_engagement_time_sec": int(20 + share * 160)})
    return {
        "label": LABEL, "lab": LAB_NAME, "brand": BRAND,
        "simulated": True, "currency": "INR", "aov_inr": AOV_INR,
        "property": {"name": "Kavya Clothing — GA4 Lab (simulated)",
                     "currency": "INR", "timezone": "Asia/Kolkata"},
        "date_range": {"start": START_DATE.isoformat(),
                       "end": (START_DATE + timedelta(days=days - 1)).isoformat(),
                       "days": days},
        "totals": totals, "daily": daily, "channels": channels,
        "devices": devices, "cities": cities, "pages": pages,
        "events": _events(totals), "campaigns": _campaigns(channels),
        "funnel": funnel(days=days),
    }


def truths(days=DEFAULT_DAYS):
    """Dataset ground truths used by grading + frontend alignment."""
    ds = get_dataset(days)
    channels, devices = ds["channels"], ds["devices"]
    paid = [c for c in channels if c["spend"]]
    best_roas = max(paid, key=lambda c: c["roas"])
    mobile = next(d for d in devices if d["device"] == "mobile")
    desktop = next(d for d in devices if d["device"] == "desktop")
    social = next(c for c in channels if c["channel"] == "Organic Social")
    search_campaigns = [c for c in ds["campaigns"]
                        if c["channel"] == "Paid Search"]
    better_campaign = min(search_campaigns, key=lambda c: c["cpa"])
    # CPA before the last 7 days vs the anomaly window, from rows.
    rows = [r for r in _rows(days) if r["channel"] == "Paid Search"]
    cpa_early = _aggregate([r for r in rows if r["day"] < days - 7])["cpa"]
    cpa_last7 = _aggregate([r for r in rows if r["day"] >= days - 7])["cpa"]
    return {
        "top_channel_by_sessions": channels[0]["channel"],
        "top_channel_sessions": channels[0]["sessions"],
        "best_roas_channel": best_roas["channel"],
        "best_roas": best_roas["roas"],
        "paid_search": next(c for c in channels
                            if c["channel"] == "Paid Search"),
        "mobile": mobile, "desktop": desktop,
        "mobile_session_share_pct": _r2(
            100 * mobile["sessions"] / ds["totals"]["sessions"]),
        "instagram_engagement_rate": social["engagement_rate"],
        "instagram_conversion_rate": social["conversion_rate"],
        "funnel_biggest_drop": ds["funnel"]["biggest_drop"],
        "better_cpa_campaign": better_campaign["campaign"],
        "better_cpa_campaign_cpa": better_campaign["cpa"],
        "paid_search_cpa_before_last7": cpa_early,
        "paid_search_cpa_last7": cpa_last7,
        "paid_search_cpa_rise_pct": _r2(100 * (cpa_last7 / cpa_early - 1))
        if cpa_early else None,
        "totals": ds["totals"],
    }


def insights(days=DEFAULT_DAYS):
    t = truths(days)
    drop = t["funnel_biggest_drop"]
    return [
        {"id": "best_roas", "severity": "opportunity",
         "title": "Paid Search earns the best ROAS",
         "detail": "google / cpc returns the most revenue per rupee of "
                   "spend, even though Organic Search brings more sessions.",
         "metric": "roas", "value": t["best_roas"],
         "evidence": {"channel": t["best_roas_channel"],
                      "roas": t["best_roas"],
                      "top_channel_by_sessions":
                          t["top_channel_by_sessions"]}},
        {"id": "mobile_problem", "severity": "problem",
         "title": "Mobile traffic is high, mobile buying is low",
         "detail": "Most sessions are mobile but mobile conversion rate "
                   "is far below desktop — check mobile checkout friction, "
                   "speed and payment steps.",
         "metric": "conversion_rate",
         "value": t["mobile"]["conversion_rate"],
         "evidence": {"mobile_session_share_pct":
                          t["mobile_session_share_pct"],
                      "mobile_conversion_rate":
                          t["mobile"]["conversion_rate"],
                      "desktop_conversion_rate":
                          t["desktop"]["conversion_rate"]}},
        {"id": "instagram_engagement", "severity": "observation",
         "title": "Instagram engages, rarely sells directly",
         "detail": "Organic Social (instagram) has the highest engagement "
                   "rate but a very low purchase rate — use it for "
                   "discovery and remarketing pools.",
         "metric": "engagement_rate",
         "value": t["instagram_engagement_rate"],
         "evidence": {"engagement_rate": t["instagram_engagement_rate"],
                      "conversion_rate": t["instagram_conversion_rate"]}},
        {"id": "funnel_drop", "severity": "problem",
         "title": "Biggest funnel drop: add_to_cart to begin_checkout",
         "detail": "Most shoppers who add to cart never start checkout — "
                   "shipping cost surprise, forced login and slow cart "
                   "pages are the usual causes.",
         "metric": "drop_pct", "value": drop["drop_pct"],
         "evidence": drop},
        {"id": "cpa_anomaly", "severity": "anomaly",
         "title": "Paid Search CPA jumped in the last 7 days",
         "detail": "Cost per purchase rose sharply versus the earlier "
                   "period — check auction competition, budgets and "
                   "landing page changes before scaling spend.",
         "metric": "cpa", "value": t["paid_search_cpa_last7"],
         "evidence": {"cpa_before_last7": t["paid_search_cpa_before_last7"],
                      "cpa_last7": t["paid_search_cpa_last7"],
                      "rise_pct": t["paid_search_cpa_rise_pct"]}},
    ]


def realtime_snapshot(tick=0):
    """Deterministic 'active in last 30 minutes' snapshot per tick."""
    try:
        tick = int(tick or 0)
    except (TypeError, ValueError):
        tick = 0
    rng = random.Random(SEED + 7919 * tick)
    active = rng.randint(18, 46)
    devices = [{"device": d, "active_users": max(1, int(round(active * s)))}
               for d, s, _, _ in _DEVICES]
    cities = [{"city": c, "active_users": max(1, int(round(active * s)))}
              for c, s, _ in _CITIES]
    pages = [{"page_path": p, "active_users": max(1, int(round(active * s)))}
             for p, _, s in _PAGES[:5]]
    events = [{"event_name": name,
               "count_last_30_min": rng.randint(1, max(2, active))}
              for name in EVENT_NAMES]
    events.sort(key=lambda e: -e["count_last_30_min"])
    return {"label": LABEL, "tick": tick, "active_users": active,
            "window": "last 30 minutes", "devices": devices,
            "cities": cities, "pages": pages, "events": events,
            "top_event": events[0]["event_name"] if events else None}


# ------------------------------------------------------------------ views
def _ga4_progress(user):
    """Best score / passed / XP per GA4 Lab task from stored runs."""
    from .ga4lab_tasks import TASK_BY_ID
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="ga4lab-task-").order_by("created_at")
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
        entry["best_score"] = max(entry["best_score"], report.get("score") or 0)
        if report.get("passed"):
            entry["passed"] = True
            entry["xp"] = TASK_BY_ID[task_id]["xp"] \
                if task_id in TASK_BY_ID else 0
            entry["xp_earned"] = entry["xp"]
    return progress


class Ga4ScenarioView(APIView):
    """GA4 Lab scenario: dataset + summary + funnel + insights."""
    def get(self, request):
        days = request.query_params.get("days") or DEFAULT_DAYS
        try:
            days = int(days)
        except (TypeError, ValueError):
            return Response({"detail": "days must be an integer."}, status=400)
        filters = {k: request.query_params.get(k)
                   for k in ("channel", "device", "city", "source", "medium")
                   if request.query_params.get(k)}
        dataset = get_dataset(days)
        return Response({
            "label": LABEL, "lab": LAB_NAME, "brand": BRAND,
            "simulated": True, "aov_inr": AOV_INR,
            "dataset": dataset,
            "summary": summarise(filters, days=days),
            "funnel": funnel(filters, days=days),
            "insights": insights(days),
            "realtime": realtime_snapshot(
                request.query_params.get("tick") or 0),
        })


class Ga4TasksView(APIView):
    """10 sequential GA4 Lab missions + this student's progress."""
    def get(self, request):
        from .ga4lab_tasks import public_tasks
        return Response(public_tasks(_ga4_progress(request.user)))


class Ga4GradeView(APIView):
    """Grade one task attempt; sequential unlock enforced server-side."""
    def post(self, request):
        from .ga4lab_tasks import TASK_BY_ID, grade_task
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _ga4_progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response(
                {"detail": f"Task {task_id} is locked. "
                           f"Pass task {task_id - 1} first."}, status=403)
        answers = request.data.get("answers")
        if not isinstance(answers, dict):
            answers = request.data.get("inputs") or {}
        if not isinstance(answers, dict):
            answers = {}
        report = grade_task(task_id, answers)
        attempt = (request.data.get("attempt_id")
                   or request.data.get("idempotency_key")
                   or hashlib.sha256(json.dumps(
                       answers, sort_keys=True, default=str)
                       .encode()).hexdigest())
        SimulationRun.objects.get_or_create(
            idempotency_key=f"ga4lab-task:{request.user.id}:{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"ga4lab-task-{task_id}",
                      "inputs": answers, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
GA4LAB_URLPATTERNS = [
    path("ga4lab/scenario/", Ga4ScenarioView.as_view()),
    path("ga4lab/tasks/", Ga4TasksView.as_view()),
    path("ga4lab/tasks/grade/", Ga4GradeView.as_view()),
]
