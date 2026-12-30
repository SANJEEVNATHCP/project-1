"""MailLab Simulator — email + WhatsApp campaign console simulation (M08).

Own MailLab branding, simulated educational data only, fictional clothing
practice brand (same as AdLab/TagLab, AOV Rs 1,499). No real email is sent,
no real DNS is touched, no vendor code/branding. Deterministic engine:
subject quality, segment relevance, list hygiene, authentication,
frequency fatigue, personalization and send time drive open (labelled
Apple-MPP-inflated), click, CTOR, bounce, unsubscribe, spam, orders and
revenue. Same inputs = same results.

Parent wiring (do not edit urls.py here): add ``MAILLAB_URLPATTERNS``
to apps/simulators/urls.py urlpatterns. Mounted under api/v1/simulators/.
"""
import copy
import hashlib
import json
import re

from django.urls import path
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import SimulationRun

ENGINE_VERSION = "maillab-engine-v1"
LABEL = "SIMULATED educational data — no real email is sent"
LAB_NAME = "MailLab Simulator"
BRAND = "Kavya Clothing (fictional practice brand)"
AOV_INR = 1499
LIST_SIZE = 5000
WHATSAPP_MARKETING_COST_INR = 0.86

SPAM_WORDS = ["free money", "guaranteed", "act now", "limited time!!!",
              "winner", "cash prize", "no cost", "risk-free", "buy now!!!",
              "urgent", "100% free", "earn money", "lottery", "viagra",
              "click here now", "double your"]

# Seeded segment catalogue: size + engagement profile of the 5,000 list.
SEGMENT_CATALOG = [
    {"id": "all", "name": "Entire list (blast all)", "size": 5000,
     "open_rate": 0.24, "click_rate": 0.011, "order_rate": 0.030,
     "relevance": 0.45, "note": "Includes inactive + unengaged contacts"},
    {"id": "coimbatore_local", "name": "Coimbatore local", "size": 1200,
     "open_rate": 0.34, "click_rate": 0.024, "order_rate": 0.045,
     "relevance": 0.85, "note": "City = Coimbatore"},
    {"id": "festive_buyers", "name": "Festive buyers", "size": 850,
     "open_rate": 0.38, "click_rate": 0.029, "order_rate": 0.058,
     "relevance": 0.92, "note": "Purchased in a festive sale"},
    {"id": "cart_abandoners", "name": "Cart abandoners (30d)", "size": 420,
     "open_rate": 0.42, "click_rate": 0.056, "order_rate": 0.085,
     "relevance": 0.97, "note": "Added to cart, did not buy"},
    {"id": "new_leads", "name": "New leads (lead magnet)", "size": 630,
     "open_rate": 0.36, "click_rate": 0.021, "order_rate": 0.028,
     "relevance": 0.78, "note": "Downloaded the style guide"},
    {"id": "engaged_30d", "name": "Engaged last 30 days", "size": 2100,
     "open_rate": 0.40, "click_rate": 0.026, "order_rate": 0.048,
     "relevance": 0.88, "note": "Opened or clicked in 30 days"},
    {"id": "vip_repeat", "name": "VIP repeat buyers", "size": 300,
     "open_rate": 0.45, "click_rate": 0.038, "order_rate": 0.075,
     "relevance": 0.95, "note": "3+ orders"},
    {"id": "inactive_90d", "name": "Inactive 90+ days", "size": 1400,
     "open_rate": 0.08, "click_rate": 0.003, "order_rate": 0.008,
     "relevance": 0.25, "note": "No open/click in 90 days — sunset risk"},
]
_SEG_BY_ID = {s["id"]: s for s in SEGMENT_CATALOG}

CONTACT_SAMPLE = [
    {"name": "Priya S", "email": "priya.s@example.in", "city": "Coimbatore",
     "source": "Lead magnet form", "consent": "double opt-in",
     "tags": ["festive", "kurtis"], "engagement": "engaged",
     "orders": 3, "status": "subscribed"},
    {"name": "Anitha R", "email": "anitha.r@example.in", "city": "Madurai",
     "source": "Checkout", "consent": "single opt-in",
     "tags": ["new"], "engagement": "engaged", "orders": 1,
     "status": "subscribed"},
    {"name": "Divya M", "email": "divya.m@example.in", "city": "Coimbatore",
     "source": "Instagram lead ad", "consent": "double opt-in",
     "tags": ["cart"], "engagement": "engaged", "orders": 0,
     "status": "subscribed"},
    {"name": "Kavitha N", "email": "kavitha.n@example.in", "city": "Salem",
     "source": "Store signup", "consent": "single opt-in",
     "tags": [], "engagement": "inactive 90d+", "orders": 0,
     "status": "subscribed"},
    {"name": "Meena K", "email": "meena.k@example.in", "city": "Chennai",
     "source": "Lead magnet form", "consent": "double opt-in",
     "tags": ["vip"], "engagement": "engaged", "orders": 6,
     "status": "subscribed"},
    {"name": "Old Address", "email": "gone@example.in", "city": "—",
     "source": "Import 2024", "consent": "unknown", "tags": [],
     "engagement": "bounced", "orders": 0, "status": "hard bounce"},
    {"name": "Left List", "email": "left@example.in", "city": "Erode",
     "source": "Checkout", "consent": "withdrawn", "tags": [],
     "engagement": "unsubscribed", "orders": 1, "status": "unsubscribed"},
]

BENCHMARKS = {
    "click_rate_pct": "1.7–2.6% campaigns, ~5.6% flows",
    "open_rate_pct": "31–43% but Apple MPP inflates opens — trust clicks",
    "unsubscribe_pct": "keep under 0.5% per send",
    "bounce_pct": "keep under 2%",
    "spam_complaint_pct": "Gmail bulk rule: under 0.3%, aim under 0.1%",
    "ctor_pct": "clicks/opens, median ~6%",
    "whatsapp_marketing_inr": "₹0.86 per delivered marketing template (India)",
}


def _r2(x):
    return round(float(x), 2)


def _clamp(x, lo, hi):
    return max(lo, min(hi, x))


def empty_workspace(mode="guided"):
    return {
        "mode": mode,
        "audience": {"imported_bought_list": False, "hygiene_cleaned": False,
                     "sunset_inactive": False, "suppression_respected": True},
        "form": {"lead_magnet": "", "fields": ["email"],
                 "double_opt_in": False, "consent_text": "",
                 "consent_checkbox_preticked": False},
        "segments": [],
        "campaign": {
            "name": "", "segment_id": "all", "from_name": "",
            "from_email": "", "subject": "", "subject_b": "",
            "preheader": "", "blocks": [], "utm": {"source": "maillab",
            "medium": "email", "campaign": ""},
            "unsubscribe_footer": False, "physical_address": False,
            "send_day": "Tuesday", "send_hour": 10,
            "frequency_per_week": 1, "test_sent": False,
            "ab_test": {"enabled": False, "type": "subject",
                        "split_pct": 20, "winner_rule": "click_rate"},
        },
        "flows": [],
        "deliverability": {"custom_domain": False, "spf": False,
                           "dkim": False, "dmarc": False,
                           "dmarc_policy": "none"},
        "whatsapp": {"template_name": "", "category": "marketing",
                     "body": "", "segment_id": "engaged_30d",
                     "opt_in_confirmed": False, "approval_requested": False,
                     "greeting": "", "away_message": "",
                     "quick_replies": []},
    }


def guided_workspace():
    """Starter with sensible defaults; student still must do the work."""
    ws = empty_workspace("guided")
    ws["form"] = {"lead_magnet": "Free Festive Kurti Style Guide (PDF)",
                  "fields": ["email", "first_name"], "double_opt_in": True,
                  "consent_text": "Yes, email me offers and style tips. "
                                  "Unsubscribe anytime.",
                  "consent_checkbox_preticked": False}
    ws["campaign"].update({
        "name": "Festive Kurtis Launch", "segment_id": "festive_buyers",
        "from_name": "Kavya Clothing",
        "from_email": "hello@kavyaclothing.example.in",
        "subject": "{{first_name}}, festive kurtis from ₹999",
        "preheader": "New cotton collection + free shipping this week",
        "blocks": [
            {"id": "b1", "type": "heading",
             "text": "Festive Kurtis Are Here, {{first_name}}"},
            {"id": "b2", "type": "text",
             "text": "Soft cotton kurtis for the festive season, "
                     "stitched in Coimbatore."},
            {"id": "b3", "type": "product",
             "text": "Cotton Kurti — ₹999 (was ₹1,499)"},
            {"id": "b4", "type": "button", "text": "Shop the Collection"},
        ],
        "unsubscribe_footer": True, "physical_address": True,
        "test_sent": True,
    })
    ws["campaign"]["utm"]["campaign"] = "festive_kurtis_launch"
    return ws


# --------------------------------------------------------------- analysis
def subject_quality(subject, preheader=""):
    """Score 0-100 + issues. Deterministic, explainable."""
    s = (subject or "").strip()
    issues, score = [], 40
    if not s:
        return {"score": 0, "issues": ["Subject line is empty"],
                "length": 0, "spam_words": []}
    if 30 <= len(s) <= 50:
        score += 18
    elif 15 <= len(s) < 30 or 50 < len(s) <= 65:
        score += 8
        issues.append(f"Subject is {len(s)} chars — aim 30–50")
    else:
        issues.append(f"Subject is {len(s)} chars — aim 30–50, mobile "
                      "truncates long subjects")
    low = s.lower()
    hits = [w for w in SPAM_WORDS if w in low]
    if hits:
        score -= 22 * len(hits)
        issues.append("Spam-trigger words: " + ", ".join(hits))
    if s == s.upper() and any(c.isalpha() for c in s):
        score -= 15
        issues.append("ALL CAPS subject looks like spam")
    if "!!!" in s or s.count("!") >= 3:
        score -= 12
        issues.append("Too many exclamation marks")
    if "{{first_name}}" in s:
        score += 12
    if any(ch.isdigit() for ch in s):
        score += 8  # price / number / % specificity
    if any(w in low for w in ("sale", "offer", "new", "festive", "kurti",
                              "collection", "shipping", "style", "guide")):
        score += 10  # benefit / relevance words for this brand
    if (preheader or "").strip():
        score += 10
        if (preheader or "").strip().lower().startswith("view in browser"):
            score -= 8
            issues.append("Preheader wasted on 'View in browser'")
    else:
        issues.append("No preheader — inbox preview space wasted")
    return {"score": int(_clamp(score, 0, 100)), "issues": issues,
            "length": len(s), "spam_words": hits}


def resolve_segment(segment_id, custom_segments=None):
    """Catalog segment, or estimate a student-built rule segment."""
    if segment_id in _SEG_BY_ID:
        return dict(_SEG_BY_ID[segment_id])
    for seg in custom_segments or []:
        if seg.get("id") == segment_id:
            conds = seg.get("conditions") or []
            size = LIST_SIZE
            relevance = 0.5
            for c in conds:
                field = str(c.get("field", "")).lower()
                if field in ("city", "location"):
                    size = int(size * 0.24); relevance += 0.12
                elif field in ("purchase_history", "purchased", "orders"):
                    size = int(size * 0.35); relevance += 0.15
                elif field in ("engagement", "opened", "clicked"):
                    size = int(size * 0.42); relevance += 0.15
                elif field in ("source", "signup_source"):
                    size = int(size * 0.30); relevance += 0.08
                elif field in ("gender",):
                    size = int(size * 0.55); relevance += 0.05
                elif field in ("tag", "tags", "interest"):
                    size = int(size * 0.28); relevance += 0.10
                elif field in ("cart", "cart_abandoned"):
                    size = int(size * 0.09); relevance += 0.20
            relevance = _clamp(relevance, 0.3, 0.97)
            return {"id": segment_id, "name": seg.get("name", "Custom"),
                    "size": max(40, size),
                    "open_rate": _r2(0.14 + 0.30 * relevance),
                    "click_rate": round(0.004 + 0.030 * relevance, 4),
                    "order_rate": round(0.015 + 0.055 * relevance, 4),
                    "relevance": _r2(relevance),
                    "note": f"{len(conds)} rule(s)"}
    return dict(_SEG_BY_ID["all"])


def _auth_factor(dlv):
    """Inbox placement from authentication stack."""
    score = 0.62
    if dlv.get("custom_domain"):
        score += 0.05
    if dlv.get("spf"):
        score += 0.08
    if dlv.get("dkim"):
        score += 0.10
    if dlv.get("dmarc"):
        score += 0.06
        if dlv.get("dmarc_policy") in ("quarantine", "reject"):
            score += 0.02
    return _clamp(score, 0.5, 0.95)


def _send_time_factor(day, hour):
    try:
        hour = int(hour)
    except (TypeError, ValueError):
        hour = 10
    factor = 1.0
    if day in ("Tuesday", "Wednesday", "Thursday"):
        factor += 0.06
    elif day in ("Saturday", "Sunday"):
        factor -= 0.05
    if 9 <= hour <= 11 or 19 <= hour <= 21:
        factor += 0.06
    elif hour < 6 or hour > 23:
        factor -= 0.12
    return factor


def critical_failures(ws):
    """Hard stops — mastery impossible while any is present."""
    crit = []
    camp = ws.get("campaign") or {}
    aud = ws.get("audience") or {}
    dlv = ws.get("deliverability") or {}
    wa = ws.get("whatsapp") or {}
    seg = resolve_segment(camp.get("segment_id", "all"), ws.get("segments"))
    if camp.get("subject") and not camp.get("unsubscribe_footer"):
        crit.append({"key": "no_unsubscribe",
                     "label": "No unsubscribe link in footer",
                     "fix": "Every marketing email needs one-click "
                            "unsubscribe (DPDP/Gmail bulk rules)."})
    if aud.get("imported_bought_list"):
        crit.append({"key": "bought_list",
                     "label": "Bought / scraped list imported",
                     "fix": "Never buy lists — no consent, spam traps, "
                            "reputation damage. Build with opt-in forms."})
    authenticated = dlv.get("spf") and dlv.get("dkim")
    if camp.get("subject") and seg["size"] > 1000 and not authenticated:
        crit.append({"key": "unauthenticated_blast",
                     "label": f"Sending to {seg['size']:,} contacts without "
                              "SPF+DKIM authentication",
                     "fix": "Set up SPF, DKIM and DMARC on your sending "
                            "domain before bulk sends (Gmail bulk rules)."})
    if (camp.get("frequency_per_week") or 1) >= 7:
        crit.append({"key": "daily_blasting",
                     "label": "Daily blasting the same segment",
                     "fix": "Fatigue kills lists — 1–3 emails/week with a "
                            "preference centre, watch unsubscribes."})
    if wa.get("body") and not wa.get("opt_in_confirmed"):
        crit.append({"key": "whatsapp_no_optin",
                     "label": "WhatsApp marketing without opt-in",
                     "fix": "WhatsApp needs specific opt-in + approved "
                            "template. Confirm opt-in first."})
    form = ws.get("form") or {}
    if form.get("consent_checkbox_preticked"):
        crit.append({"key": "preticked_consent",
                     "label": "Pre-ticked consent checkbox",
                     "fix": "DPDP/GDPR: consent must be a clear affirmative "
                            "action — never pre-ticked."})
    return crit


def simulate_campaign(ws, subject_override=None, segment_override=None):
    camp = copy.deepcopy(ws.get("campaign") or {})
    if subject_override is not None:
        camp["subject"] = subject_override
    seg = resolve_segment(segment_override or camp.get("segment_id", "all"),
                          ws.get("segments"))
    aud = ws.get("audience") or {}
    dlv = ws.get("deliverability") or {}
    sq = subject_quality(camp.get("subject", ""), camp.get("preheader", ""))
    sent = seg["size"]
    if aud.get("sunset_inactive") and seg["id"] == "all":
        sent = int(sent * 0.72)  # inactive sunset removed
    bounce_rate = 0.008 if aud.get("hygiene_cleaned") else 0.035
    if aud.get("imported_bought_list"):
        bounce_rate = 0.12
    if seg["id"] == "inactive_90d":
        bounce_rate += 0.03
    bounced = int(round(sent * bounce_rate))
    delivered = max(0, sent - bounced)
    inbox = _auth_factor(dlv)
    inboxed = int(round(delivered * inbox))
    subj_factor = 0.55 + 0.65 * (sq["score"] / 100)
    time_factor = _send_time_factor(camp.get("send_day", "Tuesday"),
                                    camp.get("send_hour", 10))
    fatigue = 1.0
    freq = camp.get("frequency_per_week") or 1
    if freq >= 7:
        fatigue = 0.45
    elif freq >= 4:
        fatigue = 0.75
    personal = 1.12 if "{{first_name}}" in (camp.get("subject", "") +
                                            " ".join(b.get("text", "")
                                                     for b in
                                                     camp.get("blocks", []))) \
        else 1.0
    blocks = camp.get("blocks") or []
    ctas = [b for b in blocks if b.get("type") == "button"]
    design_factor = 1.0
    if len(ctas) == 1:
        design_factor += 0.10
    elif len(ctas) == 0:
        design_factor -= 0.35
    elif len(ctas) > 2:
        design_factor -= 0.12
    if any(b.get("type") == "product" for b in blocks):
        design_factor += 0.06
    if any(b.get("type") == "image" for b in blocks):
        design_factor += 0.04
    open_rate = _clamp(seg["open_rate"] * subj_factor * time_factor *
                       fatigue, 0.01, 0.75)
    opens = int(round(inboxed * open_rate))
    click_rate = _clamp(seg["click_rate"] * design_factor * personal *
                        time_factor * fatigue *
                        (0.7 + 0.45 * sq["score"] / 100), 0.0005, 0.12)
    clicks = int(round(inboxed * click_rate))
    orders = int(round(clicks * seg["order_rate"] * 2.2))
    revenue = orders * AOV_INR
    unsub_rate = 0.0022 * (2.2 if freq >= 7 else 1.4 if freq >= 4 else 1.0)
    if seg["id"] == "all":
        unsub_rate *= 1.5
    if aud.get("imported_bought_list"):
        unsub_rate *= 4
    unsubs = int(round(delivered * unsub_rate))
    spam_rate = 0.0004
    if not (dlv.get("spf") and dlv.get("dkim")):
        spam_rate += 0.0018
    if aud.get("imported_bought_list"):
        spam_rate += 0.012
    if sq["spam_words"]:
        spam_rate += 0.002 * len(sq["spam_words"])
    if seg["id"] == "inactive_90d":
        spam_rate += 0.0015
    spam = int(round(delivered * spam_rate))
    return {
        "segment": seg, "sent": sent, "bounced": bounced,
        "bounce_rate_pct": _r2(bounce_rate * 100), "delivered": delivered,
        "inbox_placement_pct": _r2(inbox * 100), "inboxed": inboxed,
        "opens": opens,
        "open_rate_pct": _r2(opens / delivered * 100) if delivered else 0,
        "open_rate_note": "Inflated by Apple Mail Privacy Protection — "
                          "judge by clicks and revenue, not opens.",
        "clicks": clicks,
        "click_rate_pct": _r2(clicks / delivered * 100) if delivered else 0,
        "ctor_pct": _r2(clicks / opens * 100) if opens else 0,
        "orders": orders, "revenue_inr": revenue,
        "unsubscribes": unsubs,
        "unsubscribe_rate_pct": _r2(unsub_rate * 100),
        "spam_complaints": spam, "spam_rate_pct": _r2(spam_rate * 100),
        "subject_quality": sq,
        "utm_url": _utm_url(camp),
    }


def _utm_url(camp):
    utm = camp.get("utm") or {}
    if not utm.get("campaign"):
        return None
    return ("https://kavyaclothing.example.in/collection"
            f"?utm_source={utm.get('source', 'maillab')}"
            f"&utm_medium={utm.get('medium', 'email')}"
            f"&utm_campaign={utm['campaign']}")


def simulate_ab_test(ws):
    camp = ws.get("campaign") or {}
    ab = camp.get("ab_test") or {}
    if not ab.get("enabled"):
        return None
    a = simulate_campaign(ws)
    b = simulate_campaign(ws, subject_override=camp.get("subject_b", ""))
    split = _clamp(ab.get("split_pct") or 20, 5, 50)
    # Winner judged by click rate (never opens — Apple MPP).
    winner = "A" if a["click_rate_pct"] >= b["click_rate_pct"] else "B"
    return {"split_pct_each": split, "winner_rule": ab.get("winner_rule"),
            "variant_a": {"subject": camp.get("subject", ""),
                          "click_rate_pct": a["click_rate_pct"],
                          "open_rate_pct": a["open_rate_pct"],
                          "subject_quality": a["subject_quality"]["score"]},
            "variant_b": {"subject": camp.get("subject_b", ""),
                          "click_rate_pct": b["click_rate_pct"],
                          "open_rate_pct": b["open_rate_pct"],
                          "subject_quality": b["subject_quality"]["score"]},
            "winner": winner,
            "lesson": "Winner picked by click rate — open rate is "
                      "Apple-MPP-inflated and unreliable."}


_FLOW_BASE = {  # entrants/month + per-email click/order profile
    "signup": {"entrants": 630, "click_rate": 0.045, "order_rate": 0.05},
    "abandoned_cart": {"entrants": 420, "click_rate": 0.085,
                       "order_rate": 0.11},
    "purchase": {"entrants": 380, "click_rate": 0.038, "order_rate": 0.06},
    "inactive_60d": {"entrants": 1400, "click_rate": 0.012,
                     "order_rate": 0.02},
    "lead_magnet": {"entrants": 630, "click_rate": 0.040,
                    "order_rate": 0.04},
}


def simulate_flow(flow, ws):
    base = _FLOW_BASE.get(flow.get("trigger"), _FLOW_BASE["signup"])
    dlv = ws.get("deliverability") or {}
    inbox = _auth_factor(dlv)
    steps = flow.get("steps") or []
    emails = [s for s in steps if s.get("type") in ("email", "whatsapp")]
    has_condition = any(s.get("type") == "condition" for s in steps)
    has_exit = bool(flow.get("exit_on_purchase"))
    audience = base["entrants"]
    rows, total_orders, total_clicks = [], 0, 0
    for i, step in enumerate(emails):
        decay = 0.82 ** i
        sent = int(round(audience * decay))
        delivered = int(round(sent * 0.99 * inbox / 0.93))
        sq = subject_quality(step.get("subject", ""), step.get("preheader", ""))
        click_rate = base["click_rate"] * decay * (0.7 + 0.45 * sq["score"] / 100)
        if has_condition and i > 0:
            click_rate *= 1.15  # branch relevance
        clicks = int(round(delivered * click_rate))
        orders = int(round(clicks * base["order_rate"] * 2.4))
        if has_exit and i > 0:
            orders = int(round(orders * 1.05))
        total_clicks += clicks
        total_orders += orders
        rows.append({"step": i + 1, "channel": step.get("type"),
                     "subject": step.get("subject", ""), "sent": sent,
                     "clicks": clicks, "orders": orders,
                     "revenue_inr": orders * AOV_INR})
    return {"id": flow.get("id"), "name": flow.get("name", "Flow"),
            "trigger": flow.get("trigger"), "email_steps": len(emails),
            "has_condition": has_condition, "exit_on_purchase": has_exit,
            "entrants": audience, "clicks": total_clicks,
            "orders": total_orders, "revenue_inr": total_orders * AOV_INR,
            "steps": rows}


def simulate_whatsapp(ws):
    wa = ws.get("whatsapp") or {}
    if not wa.get("body"):
        return None
    seg = resolve_segment(wa.get("segment_id", "engaged_30d"),
                          ws.get("segments"))
    body = wa.get("body", "")
    issues = []
    if len(body) > 1024:
        issues.append("Template body over 1,024 characters")
    if re.search(r"\b(free money|guaranteed income|lottery)\b", body, re.I):
        issues.append("Deceptive claim — template will be rejected")
    if wa.get("category") == "marketing" and not wa.get("opt_in_confirmed"):
        issues.append("Marketing template needs WhatsApp-specific opt-in")
    approved = bool(wa.get("approval_requested")) and not issues
    recipients = seg["size"] if approved else 0
    read_rate = 0.72 if wa.get("opt_in_confirmed") else 0.30
    reads = int(round(recipients * read_rate))
    clicks = int(round(reads * 0.18))
    orders = int(round(clicks * 0.09))
    cost = _r2(recipients * WHATSAPP_MARKETING_COST_INR)
    return {"segment": seg, "template_name": wa.get("template_name"),
            "category": wa.get("category"), "approved": approved,
            "approval_issues": issues, "recipients": recipients,
            "reads": reads, "clicks": clicks, "orders": orders,
            "revenue_inr": orders * AOV_INR, "cost_inr": cost,
            "cost_note": f"₹{WHATSAPP_MARKETING_COST_INR}/delivered "
                         "marketing template vs ~₹0.05/email — use "
                         "WhatsApp for urgency, email for depth."}


def rubric(ws, campaign_metrics=None):
    """Rubric /100: audience 20, subject 15, design 20, automation 20,
    deliverability 10, compliance 15."""
    camp = ws.get("campaign") or {}
    aud = ws.get("audience") or {}
    form = ws.get("form") or {}
    dlv = ws.get("deliverability") or {}
    seg = resolve_segment(camp.get("segment_id", "all"), ws.get("segments"))
    sq = subject_quality(camp.get("subject", ""), camp.get("preheader", ""))
    blocks = camp.get("blocks") or []
    flows = ws.get("flows") or []

    audience = 0
    if seg["id"] != "all":
        audience += 9
    if len(ws.get("segments") or []) >= 2:
        audience += 5
    if aud.get("hygiene_cleaned"):
        audience += 3
    if aud.get("sunset_inactive"):
        audience += 3
    if aud.get("imported_bought_list"):
        audience = 0
    subject = round(15 * sq["score"] / 100)
    design = 0
    types = [b.get("type") for b in blocks]
    if "heading" in types:
        design += 4
    if "text" in types:
        design += 4
    if types.count("button") == 1:
        design += 6
    elif types.count("button") > 1:
        design += 2
    if "product" in types or "image" in types:
        design += 3
    if "{{first_name}}" in json.dumps(blocks):
        design += 3
    automation = 0
    for flow in flows:
        emails = [s for s in flow.get("steps", [])
                  if s.get("type") in ("email", "whatsapp")]
        waits = [s for s in flow.get("steps", []) if s.get("type") == "wait"]
        automation += min(8, len(emails) * 2)
        if waits:
            automation += 2
        if any(s.get("type") == "condition" for s in flow.get("steps", [])):
            automation += 3
        if flow.get("exit_on_purchase"):
            automation += 2
    automation = min(20, automation)
    deliverability = sum([2 if dlv.get("custom_domain") else 0,
                          3 if dlv.get("spf") else 0,
                          3 if dlv.get("dkim") else 0,
                          2 if dlv.get("dmarc") else 0])
    compliance = 0
    if form.get("double_opt_in"):
        compliance += 4
    if form.get("consent_text"):
        compliance += 3
    if camp.get("unsubscribe_footer"):
        compliance += 4
    if camp.get("physical_address"):
        compliance += 2
    if not form.get("consent_checkbox_preticked"):
        compliance += 2
    parts = {"audience_segmentation": min(20, audience),
             "subject_preheader": subject,
             "email_design_cta": min(20, design),
             "automation_logic": automation,
             "deliverability": deliverability,
             "compliance": min(15, compliance)}
    return {"parts": parts, "total": sum(parts.values()),
            "max": {"audience_segmentation": 20, "subject_preheader": 15,
                    "email_design_cta": 20, "automation_logic": 20,
                    "deliverability": 10, "compliance": 15}}


def simulate(ws):
    ws = ws if isinstance(ws, dict) else {}
    metrics = simulate_campaign(ws)
    flows = [simulate_flow(f, ws) for f in ws.get("flows") or []]
    wa = simulate_whatsapp(ws)
    crit = critical_failures(ws)
    rub = rubric(ws, metrics)
    feedback = list(metrics["subject_quality"]["issues"])
    if metrics["segment"]["id"] == "all":
        feedback.append("Blasting the entire list: relevance is low, "
                        "unsubscribes and spam complaints rise. Segment.")
    if metrics["inbox_placement_pct"] < 85:
        feedback.append("Inbox placement is weak — finish SPF/DKIM/DMARC "
                        "authentication before bulk sending.")
    if metrics["bounce_rate_pct"] >= 2:
        feedback.append("Bounce rate above 2% — clean the list "
                        "(remove hard bounces, sunset inactive).")
    if metrics["spam_rate_pct"] >= 0.3:
        feedback.append("Spam complaint rate at/above Gmail's 0.3% bulk "
                        "limit — sending reputation at risk.")
    if not (ws.get("campaign") or {}).get("test_sent"):
        feedback.append("Send a test email to yourself before the real send.")
    total_revenue = metrics["revenue_inr"] + sum(f["revenue_inr"]
                                                 for f in flows) + \
        (wa["revenue_inr"] if wa else 0)
    return {
        "label": LABEL, "lab": LAB_NAME, "brand": BRAND, "simulated": True,
        "campaign": metrics, "ab_test": simulate_ab_test(ws),
        "flows": flows, "whatsapp": wa, "rubric": rub,
        "score": rub["total"], "critical_failures": crit,
        "mastery": rub["total"] >= 70 and not crit,
        "feedback": feedback, "total_revenue_inr": total_revenue,
        "benchmarks": BENCHMARKS,
    }


SCENARIO = {
    "label": LABEL, "lab": LAB_NAME, "brand": BRAND, "simulated": True,
    "aov_inr": AOV_INR, "list_size": LIST_SIZE,
    "whatsapp_marketing_cost_inr": WHATSAPP_MARKETING_COST_INR,
    "segments": SEGMENT_CATALOG, "contacts_sample": CONTACT_SAMPLE,
    "benchmarks": BENCHMARKS, "spam_words": SPAM_WORDS,
    "guided_workspace": guided_workspace(),
    "independent_workspace": empty_workspace("independent"),
    "audience_health": {"total": LIST_SIZE, "subscribed": 4610,
                        "unsubscribed": 210, "hard_bounces": 95,
                        "inactive_90d": 1400, "suppressed": 85},
    "flow_triggers": [
        {"id": "signup", "label": "Signs up (welcome)"},
        {"id": "lead_magnet", "label": "Downloads lead magnet (drip)"},
        {"id": "abandoned_cart", "label": "Abandons cart"},
        {"id": "purchase", "label": "Makes a purchase"},
        {"id": "inactive_60d", "label": "Inactive 60 days (win-back)"},
    ],
}


# ------------------------------------------------------------------ views
def _maillab_payload(request):
    ws = request.data.get("workspace")
    if not isinstance(ws, dict):
        inputs = request.data.get("inputs") or {}
        ws = inputs.get("workspace") if isinstance(inputs, dict) else None
    return ws if isinstance(ws, dict) else {}


def _digest(payload):
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest()


def _maillab_progress(user):
    from .maillab_tasks import TASK_BY_ID
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="maillab-task-").order_by("created_at")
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


class MailLabScenarioView(APIView):
    """MailLab scenario: seeded list, segments, benchmarks, starters."""
    def get(self, request):
        return Response(SCENARIO)


class MailLabSimulateView(APIView):
    """Simulate campaign/flows/WhatsApp + rubric; run persisted."""
    def post(self, request):
        ws = _maillab_payload(request)
        attempt = (request.data.get("idempotency_key")
                   or request.data.get("attempt_id") or _digest(ws))
        key = f"{ENGINE_VERSION}:{request.user.id}:{attempt}"
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=key,
            defaults={"user": request.user, "scenario": "maillab-email",
                      "inputs": {"workspace": ws},
                      "result": simulate(ws)})
        return Response({**run.result, "duplicate": not created})


class MailLabTasksView(APIView):
    """10 sequential MailLab missions + this student's progress."""
    def get(self, request):
        from .maillab_tasks import public_tasks
        return Response(public_tasks(_maillab_progress(request.user)))


class MailLabTaskGradeView(APIView):
    """Grade one MailLab task attempt; sequential unlock server-side."""
    def post(self, request):
        from .maillab_tasks import TASK_BY_ID, grade_task
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _maillab_progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response(
                {"detail": f"Task {task_id} is locked. "
                           f"Pass task {task_id - 1} first."}, status=403)
        ws = _maillab_payload(request)
        report = grade_task(task_id, ws)
        attempt = (request.data.get("attempt_id")
                   or request.data.get("idempotency_key") or _digest(ws))
        SimulationRun.objects.get_or_create(
            idempotency_key=f"maillab-task:{request.user.id}:{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"maillab-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
MAILLAB_URLPATTERNS = [
    path("maillab/scenario/", MailLabScenarioView.as_view()),
    path("maillab/simulate/", MailLabSimulateView.as_view()),
    path("maillab/tasks/", MailLabTasksView.as_view()),
    path("maillab/tasks/grade/", MailLabTaskGradeView.as_view()),
]
