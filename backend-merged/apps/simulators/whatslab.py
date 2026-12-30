"""WhatsLab Simulator — WhatsApp Marketing console simulation (M08).

Own WhatsLab branding, simulated educational data only, fictional clothing
practice brand (same as AdLab/TagLab/MailLab, AOV Rs 1,499). No real
WhatsApp message is sent, no real WABA/phone number is touched, no vendor
code/branding. Deterministic engine: template quality, segment
relevance/opt-in age, frequency fatigue, send time and personalization
drive delivered/read/replied/blocked/reported/orders/revenue, simulated
India template cost, quality rating (green/yellow/red) and messaging tier.
Same inputs = same results.

Parent wiring (do not edit urls.py here): add ``WHATSLAB_URLPATTERNS``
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

ENGINE_VERSION = "whatslab-engine-v1"
LABEL = "SIMULATED educational data — no real WhatsApp message is sent"
LAB_NAME = "WhatsLab Simulator"
BRAND = "Kavya Clothing (fictional practice brand)"
AOV_INR = 1499

# Simulated India per-delivered-template prices (approx, labelled simulated).
PRICING_INR = {"marketing": 0.86, "utility": 0.15, "authentication": 0.15}
TEMPLATE_CATEGORIES = ["marketing", "utility", "authentication"]
HEADER_TYPES = ["none", "text", "image", "video", "document"]
BUSINESS_CATEGORIES = ["Clothing store", "Shopping & Retail", "E-commerce",
                       "Restaurant", "Education", "Beauty & Salon",
                       "Electronics", "Other"]
GOOD_OPT_IN_SOURCES = ["checkout", "website_form", "store_qr",
                       "click_to_whatsapp", "instagram", "lead_form",
                       "in_store"]
BAD_OPT_IN_SOURCES = ["bought_list", "scraped", "none", "unknown", ""]
FLOW_KEYS = ["welcome", "cart_recovery", "order_updates",
             "cod_confirmation", "reengagement"]
MESSAGING_TIERS = [250, 1000, 10000, 100000]

PROMO_WORDS = ["sale", "offer", "discount", "% off", "buy now", "shop now",
               "deal", "free shipping", "limited period", "coupon",
               "festive collection", "new collection", "price drop"]
SPAM_WORDS = ["free money", "guaranteed income", "guaranteed", "lottery",
              "winner", "cash prize", "act now", "risk-free", "earn money",
              "double your", "100% free", "click here now"]

SEGMENT_CATALOG = [
    {"id": "all_opted_in", "name": "All opted-in contacts", "size": 3200,
     "relevance": 0.55, "note": "Everyone who opted in — broad"},
    {"id": "festive_buyers", "name": "Festive buyers", "size": 850,
     "relevance": 0.92, "note": "Purchased in a festive sale"},
    {"id": "cart_abandoners", "name": "Cart abandoners (7d)", "size": 420,
     "relevance": 0.97, "note": "Added to cart, did not buy"},
    {"id": "coimbatore_local", "name": "Coimbatore local", "size": 1200,
     "relevance": 0.85, "note": "City = Coimbatore"},
    {"id": "new_leads", "name": "New leads (click-to-WhatsApp)",
     "size": 630, "relevance": 0.78, "note": "Came from a WhatsApp ad"},
    {"id": "vip_repeat", "name": "VIP repeat buyers", "size": 300,
     "relevance": 0.95, "note": "3+ orders"},
    {"id": "cold_old_list", "name": "Cold old list (180d, no reply)",
     "size": 2000, "relevance": 0.25,
     "note": "Old opt-ins, no recent engagement — block risk"},
]

BENCHMARKS = {
    "read_rate_pct": "WhatsApp reads are high vs email, but vendor "
                     "98% claims are unverified — teach scepticism",
    "reply_rate_pct": "8%+ of delivered is a strong broadcast",
    "block_report_pct": "Keep block+report under ~0.4% to stay green",
    "marketing_cost_inr": "₹0.86/delivered marketing template (India, "
                          "simulated approx)",
    "utility_cost_inr": "₹0.15/delivered utility/auth template "
                        "(simulated approx)",
    "service_window": "Replies inside the 24h customer-service window "
                      "are free-form; outside it you need a template",
    "quality_rating": "Green/yellow/red follows block+report rate; "
                      "red can restrict your messaging tier",
}


def _r2(x):
    return round(float(x), 2)


def _clamp(x, lo, hi):
    return max(lo, min(hi, x))


def _num(value, default=0):
    try:
        return float(value)
    except (TypeError, ValueError):
        return float(default)


def _int(value, default=0):
    return int(_num(value, default))


# ------------------------------------------------------------- workspaces
def empty_workspace(mode="guided"):
    return {
        "mode": mode,
        "waba": {"business_name": "", "phone_number": "",
                 "display_name": "", "category": "", "verified": False,
                 "website": "", "about": ""},
        "contacts": {"total": 0, "opt_in_count": 0, "opt_in_source": "",
                     "opt_in_age_days": 0, "bought_list": False,
                     "segments": []},
        "templates": [],
        "broadcast": {"template_id": "", "segment_id": "",
                      "segment_size": 0, "segment_relevance": 0,
                      "audience_type": "warm", "send_hour": 10,
                      "frequency_per_week": 1},
        "inbox": {"reply_within_24h": False, "avg_response_minutes": 0,
                  "free_form_outside_24h": False, "quick_replies": [],
                  "catalog_sent": False, "greeting_message": "",
                  "away_message": ""},
        "flows": {key: {"enabled": False, "steps": [],
                        "exit_on_purchase": False} for key in FLOW_KEYS},
        "click_to_whatsapp": {"enabled": False, "ad_budget_inr": 0,
                              "opt_in_form": False, "headline": ""},
        "compliance": {"opt_out_honored": False,
                       "frequency_cap_per_week": 0,
                       "opt_out_keyword": ""},
    }


def guided_workspace():
    """Starter with sensible defaults; student still must do the work."""
    ws = empty_workspace("guided")
    ws["waba"] = {"business_name": "Kavya Clothing",
                  "phone_number": "+919000000000",
                  "display_name": "Kavya Clothing",
                  "category": "Clothing store", "verified": False,
                  "website": "https://kavyaclothing.example.in",
                  "about": "Cotton kurtis, stitched in Coimbatore."}
    ws["contacts"] = {
        "total": 5000, "opt_in_count": 3200, "opt_in_source": "checkout",
        "opt_in_age_days": 30, "bought_list": False,
        "segments": copy.deepcopy(SEGMENT_CATALOG[:4])}
    ws["templates"] = [{
        "id": "tpl-festive", "name": "festive_drop_v1",
        "category": "marketing", "language": "en",
        "header_type": "image", "header_text": "",
        "body": "Hi {{1}}, festive kurtis from ₹999 are live at Kavya "
                "Clothing. Your size is in stock — tap below to shop.",
        "variable_count": 1, "variable_samples": ["Priya"],
        "buttons": [{"type": "url", "text": "Shop the Collection"}],
        "footer": "Reply STOP to opt out", "status": "draft"}]
    ws["broadcast"] = {"template_id": "tpl-festive",
                       "segment_id": "festive_buyers", "segment_size": 850,
                       "segment_relevance": 0.92, "audience_type": "warm",
                       "send_hour": 10, "frequency_per_week": 2}
    ws["compliance"] = {"opt_out_honored": True,
                        "frequency_cap_per_week": 3,
                        "opt_out_keyword": "STOP"}
    return ws


def yellow_rescue_workspace():
    """Task 9 starter: quality rating has slipped to yellow."""
    ws = guided_workspace()
    ws["waba"]["verified"] = True
    ws["templates"][0]["status"] = "approved"
    ws["contacts"]["opt_in_age_days"] = 120
    ws["broadcast"] = {"template_id": "tpl-festive",
                       "segment_id": "cold_old_list", "segment_size": 2000,
                       "segment_relevance": 0.30, "audience_type": "cold",
                       "send_hour": 23, "frequency_per_week": 5}
    ws["compliance"] = {"opt_out_honored": False,
                        "frequency_cap_per_week": 0, "opt_out_keyword": ""}
    return ws



# ------------------------------------------------- frontend alias tolerance
# The WhatsLab frontend keeps its own UI-shaped workspace and maps it to
# this schema before calling the API (see WhatsLab.tsx
# toBackendWorkspace). These aliases are a safety net only: a raw
# frontend-shaped workspace (opted_in, grow, cart/order/cod flows,
# string buttons, human opt-in-source labels) is normalised to the
# canonical schema instead of silently scoring zero. Idempotent.
_OPT_IN_SOURCE_ALIASES = [
    ("bought", "bought_list"), ("scraped", "bought_list"),
    ("checkout", "checkout"), ("website", "website_form"),
    ("click-to-whatsapp", "click_to_whatsapp"),
    ("click_to_whatsapp", "click_to_whatsapp"),
    ("whatsapp ad", "click_to_whatsapp"), ("qr", "store_qr"),
    ("instagram", "instagram"), ("lead form", "lead_form"),
    ("lead_form", "lead_form"), ("in store", "in_store"),
    ("in_store", "in_store"), ("store_qr", "store_qr"),
    ("website_form", "website_form"),
]
_CATEGORY_ALIASES = {"Beauty salon": "Beauty & Salon",
                     "Electronics store": "Electronics"}
_FLOW_ALIASES = {"cart": "cart_recovery", "order": "order_updates",
                 "cod": "cod_confirmation"}
_BUTTON_TYPE_ALIASES = {"cta": "url", "link": "url", "call": "phone_number"}


def _slug(text):
    return re.sub(r"[^a-z0-9]+", "_", str(text or "").lower()).strip("_")


def _normalise_phone(phone):
    raw = re.sub(r"[\s-]", "", str(phone or ""))
    digits = re.sub(r"\D", "", raw)
    if raw.startswith("+"):
        return "+" + digits
    if len(digits) == 12 and digits.startswith("91"):
        return "+" + digits
    if len(digits) == 10:
        return "+91" + digits
    return raw


def normalize_workspace(ws):
    """Canonicalise a workspace, accepting frontend-shaped aliases."""
    if not isinstance(ws, dict):
        return {}
    ws = copy.deepcopy(ws)
    waba = ws.setdefault("waba", {})
    if not waba.get("phone_number") and waba.get("phone"):
        waba["phone_number"] = waba["phone"]
    if waba.get("phone_number"):
        waba["phone_number"] = _normalise_phone(waba["phone_number"])
    waba["category"] = _CATEGORY_ALIASES.get(waba.get("category"),
                                             waba.get("category", ""))
    contacts = ws.setdefault("contacts", {})
    if not contacts.get("opt_in_count") and contacts.get("opted_in"):
        contacts["opt_in_count"] = contacts["opted_in"]
    source = str(contacts.get("opt_in_source") or "")
    if source and source not in GOOD_OPT_IN_SOURCES + BAD_OPT_IN_SOURCES:
        low = source.lower()
        contacts["opt_in_source"] = next(
            (code for needle, code in _OPT_IN_SOURCE_ALIASES
             if needle in low), source)
    if not contacts.get("segments") and contacts.get("segment_name"):
        contacts["segments"] = [{
            "id": _slug(contacts["segment_name"]),
            "name": contacts["segment_name"],
            "size": _int(contacts.get("segment_size")),
            "relevance": _num(contacts.get("segment_relevance"), 0.6)}]
    for template in ws.get("templates") or []:
        if not isinstance(template, dict):
            continue
        template.setdefault("id", "tpl-" + _slug(template.get("name")))
        if "variable_count" not in template and "variables" in template:
            template["variable_count"] = _int(template["variables"])
        buttons = []
        for btn in template.get("buttons") or []:
            if isinstance(btn, dict):
                buttons.append(btn)
            elif isinstance(btn, str) and ":" in btn:
                kind, text = btn.split(":", 1)
                buttons.append({
                    "type": _BUTTON_TYPE_ALIASES.get(kind.strip(),
                                                     kind.strip()),
                    "text": text.strip()})
            elif isinstance(btn, str) and btn.strip():
                buttons.append({"type": "quick_reply", "text": btn.strip()})
        template["buttons"] = buttons
    broadcast = ws.setdefault("broadcast", {})
    if not broadcast.get("template_id") and broadcast.get("template_name"):
        match = next((t for t in ws.get("templates") or []
                      if t.get("name") == broadcast["template_name"]), None)
        broadcast["template_id"] = (match or {}).get(
            "id", broadcast["template_name"])
    if not broadcast.get("segment_id"):
        broadcast["segment_id"] = _slug(
            broadcast.get("segment_name")
            or contacts.get("segment_name") or "")
    if not broadcast.get("segment_relevance"):
        broadcast["segment_relevance"] = _num(
            contacts.get("segment_relevance"))
    if not broadcast.get("audience_type"):
        broadcast["audience_type"] = (
            "cold" if _num(broadcast.get("segment_relevance")) < 0.5
            else "warm")
    inbox = ws.setdefault("inbox", {})
    if "reply_within_24h" not in inbox \
            and "replied_inside_window" in inbox:
        inbox["reply_within_24h"] = bool(inbox["replied_inside_window"])
    if "free_form_outside_24h" not in inbox \
            and "free_form_outside_window" in inbox:
        inbox["free_form_outside_24h"] = bool(
            inbox["free_form_outside_window"])
    if inbox.get("reply_within_24h") \
            and not inbox.get("avg_response_minutes"):
        # Frontend boolean means "replied inside the window" and carries
        # no average; treat it as a prompt (<=60 min) reply.
        inbox["avg_response_minutes"] = 30
    flows = ws.setdefault("flows", {})
    for alias, canonical in _FLOW_ALIASES.items():
        if alias in flows and canonical not in flows:
            flows[canonical] = flows.pop(alias)
    for flow in flows.values():
        if not isinstance(flow, dict):
            continue
        steps = []
        for step in flow.get("steps") or []:
            if isinstance(step, dict):
                steps.append(step)
            elif isinstance(step, str) and ":" in step:
                kind, text = step.split(":", 1)
                steps.append({"type": kind.strip(),
                              "message": text.strip()})
            elif isinstance(step, str) and step.strip():
                steps.append({"type": "step", "message": step.strip()})
        flow["steps"] = steps
        if "exit_on_purchase" not in flow:
            flow["exit_on_purchase"] = any(
                step.get("type") == "condition" for step in steps)
    if not ws.get("click_to_whatsapp") and isinstance(ws.get("grow"), dict):
        grow = ws["grow"]
        ws["click_to_whatsapp"] = {
            "enabled": _num(grow.get("ctwa_budget")) > 0,
            "ad_budget_inr": _num(grow.get("ctwa_budget")),
            "opt_in_form": bool(grow.get("opt_in_form")),
            "headline": grow.get("ctwa_headline") or ""}
    compliance = ws.setdefault("compliance", {})
    if not compliance.get("frequency_cap_per_week") \
            and compliance.get("frequency_cap"):
        compliance["frequency_cap_per_week"] = compliance["frequency_cap"]
    if contacts.get("opt_out_honored"):
        compliance["opt_out_honored"] = True
    return ws


# ------------------------------------------------------- template review
def _body_variables(body):
    return sorted({int(n) for n in re.findall(r"\{\{(\d+)\}\}", body or "")})


def review_template(template):
    """Simulated template-approval review: approved/rejected + reasons."""
    t = template if isinstance(template, dict) else {}
    body = (t.get("body") or "").strip()
    category = (t.get("category") or "").lower()
    footer = (t.get("footer") or "").strip()
    reasons = []
    name = t.get("name") or ""
    if not re.fullmatch(r"[a-z0-9_]+", name or ""):
        reasons.append("Template name must be lowercase letters, numbers "
                       "and underscores only (e.g. festive_drop_v1).")
    if category not in TEMPLATE_CATEGORIES:
        reasons.append("Category must be marketing, utility or "
                       "authentication.")
    if not body:
        reasons.append("Template body is empty.")
    if len(body) > 1024:
        reasons.append("Template body is over 1,024 characters.")
    variables = _body_variables(body)
    declared = _int(t.get("variable_count"), len(variables))
    samples = t.get("variable_samples") or []
    if variables and variables != list(range(1, len(variables) + 1)):
        reasons.append("Variables must be numbered {{1}}, {{2}}… with no "
                       "gaps.")
    if declared != len(variables):
        reasons.append(f"Declared variable_count ({declared}) does not "
                       f"match variables in the body ({len(variables)}).")
    if len([s for s in samples if str(s).strip()]) < len(variables):
        reasons.append("Missing variable samples — give an example value "
                       "for every {{variable}} so reviewers can check it.")
    if re.match(r"^\{\{\d+\}\}", body) or re.search(r"\{\{\d+\}\}$", body):
        reasons.append("Body cannot start or end with a variable.")
    low = body.lower()
    promo = [w for w in PROMO_WORDS if w in low]
    if category in ("utility", "authentication") and promo:
        reasons.append("Promotional content (" + ", ".join(promo) + ") in "
                       f"a {category} template — resubmit as marketing. "
                       "Utility is for order/account updates only.")
    if category == "authentication" and not variables:
        reasons.append("Authentication template needs a {{1}} code "
                       "variable.")
    spam = [w for w in SPAM_WORDS if w in low]
    if spam:
        reasons.append("Spam/deceptive wording: " + ", ".join(spam) + ".")
    caps_words = [w for w in re.findall(r"[A-Za-z]{3,}", body)
                  if w.isupper()]
    if len(caps_words) >= 3:
        reasons.append("Too much ALL CAPS (" + ", ".join(caps_words[:4]) +
                       ") — looks spammy.")
    if "!!!" in body or body.count("!") >= 3:
        reasons.append("Too many exclamation marks — looks spammy.")
    header_type = (t.get("header_type") or "none").lower()
    if header_type not in HEADER_TYPES:
        reasons.append("Header type must be none/text/image/video/document.")
    if header_type == "text" and not (t.get("header_text") or "").strip():
        reasons.append("Text header selected but header_text is empty.")
    buttons = t.get("buttons") or []
    if len(buttons) > 3:
        reasons.append("At most 3 buttons per template.")
    for btn in buttons:
        text = (btn.get("text") or "") if isinstance(btn, dict) else ""
        if not text.strip():
            reasons.append("A button has no text.")
        elif len(text) > 25:
            reasons.append(f"Button text '{text}' is over 25 characters.")
    if category == "marketing" and not re.search(
            r"\b(stop|opt.?out|unsubscribe)\b", (footer + " " + body),
            re.I):
        reasons.append("Marketing template needs an opt-out line in the "
                       "footer (e.g. 'Reply STOP to opt out') — simulated "
                       "WhatsLab rule.")
    approved = not reasons
    return {"template_id": t.get("id"), "name": name, "category": category,
            "status": "approved" if approved else "rejected",
            "approved": approved, "reasons": reasons,
            "submitted_status": t.get("status") or "draft",
            "usable_for_broadcast": approved and
            (t.get("status") in ("submitted", "approved")),
            "quality_score": template_quality(t)}


def template_quality(template):
    """0-100 copy quality: personalization, CTA, header, length, spam."""
    t = template if isinstance(template, dict) else {}
    body = (t.get("body") or "").strip()
    if not body:
        return 0
    score = 35
    variables = _body_variables(body)
    if 1 <= len(variables) <= 3:
        score += 18  # personalization without variable soup
    elif len(variables) > 3:
        score += 6
    if 40 <= len(body) <= 320:
        score += 14
    elif len(body) > 600:
        score -= 10
    buttons = t.get("buttons") or []
    if len(buttons) == 1:
        score += 14
    elif 2 <= len(buttons) <= 3:
        score += 10
    if (t.get("header_type") or "none") in ("image", "video"):
        score += 8
    elif (t.get("header_type") or "none") == "text":
        score += 5
    if (t.get("footer") or "").strip():
        score += 5
    if "?" in body:
        score += 4  # invites a reply
    low = body.lower()
    score -= 15 * len([w for w in SPAM_WORDS if w in low])
    caps = [w for w in re.findall(r"[A-Za-z]{3,}", body) if w.isupper()]
    score -= 6 * min(3, len(caps))
    if "!!!" in body:
        score -= 10
    return int(_clamp(score, 0, 100))


def _find_template(ws, template_id):
    templates = ws.get("templates") or []
    for t in templates:
        if template_id and template_id in (t.get("id"), t.get("name")):
            return t
    return templates[0] if templates else None


def _resolve_broadcast(ws):
    """Segment size/relevance from broadcast fields or contacts.segments."""
    bc = ws.get("broadcast") or {}
    contacts = ws.get("contacts") or {}
    segment = next((s for s in contacts.get("segments") or []
                    if s.get("id") == bc.get("segment_id")), None)
    size = _int(bc.get("segment_size")) or _int(
        (segment or {}).get("size")) or _int(contacts.get("opt_in_count"))
    relevance = _num(bc.get("segment_relevance")) or _num(
        (segment or {}).get("relevance"), 0.6)
    return {"segment": segment, "segment_size": size,
            "relevance": _clamp(relevance, 0.05, 0.99),
            "audience_type": bc.get("audience_type") or "warm",
            "send_hour": _int(bc.get("send_hour"), 10),
            "frequency_per_week": _num(bc.get("frequency_per_week"), 1)}


def _broadcast_attempted(ws):
    bc = ws.get("broadcast") or {}
    return bool(bc.get("template_id") or _int(bc.get("segment_size")) > 0)


def critical_failures(ws):
    """Hard stops — mastery impossible while any is present."""
    ws = normalize_workspace(ws)
    crit = []
    contacts = ws.get("contacts") or {}
    compliance = ws.get("compliance") or {}
    inbox = ws.get("inbox") or {}
    resolved = _resolve_broadcast(ws)
    attempted = _broadcast_attempted(ws)
    opt_in = _int(contacts.get("opt_in_count"))
    if contacts.get("bought_list") or \
            contacts.get("opt_in_source") == "bought_list":
        crit.append({"key": "bought_list",
                     "label": "Bought / scraped contact list",
                     "fix": "Never buy lists — no WhatsApp opt-in, blocks "
                            "and reports destroy your quality rating. "
                            "Build opt-ins at checkout/QR/ads."})
    if attempted and (opt_in <= 0 or
                      resolved["segment_size"] > opt_in):
        crit.append({"key": "no_optin_broadcast",
                     "label": "Broadcasting beyond opted-in contacts "
                              f"({resolved['segment_size']:,} targeted, "
                              f"{opt_in:,} opted in)",
                     "fix": "WhatsApp marketing needs explicit "
                            "WhatsApp-specific opt-in. Target only "
                            "opted-in contacts."})
    for t in ws.get("templates") or []:
        category = (t.get("category") or "").lower()
        promo = [w for w in PROMO_WORDS if w in (t.get("body") or "").lower()]
        if category in ("utility", "authentication") and promo:
            crit.append({"key": "marketing_in_utility",
                         "label": f"Marketing content in {category} "
                                  f"template '{t.get('name')}' "
                                  f"({', '.join(promo)})",
                         "fix": "Utility/auth templates are for order and "
                                "account updates. Promotions must use "
                                "the marketing category (and its price)."})
            break
    freq = resolved["frequency_per_week"]
    cold = resolved["audience_type"] == "cold" or \
        resolved["relevance"] < 0.5
    if attempted and (freq >= 7 or (freq > 3 and cold)):
        crit.append({"key": "spam_blast",
                     "label": f"Spam blast: {freq:g} marketing "
                              "messages/week"
                              + (" to a cold audience" if cold else ""),
                     "fix": "Daily/cold blasting spikes blocks. Cap "
                            "marketing at 2–3/week to warm, relevant "
                            "segments."})
    if attempted and not compliance.get("opt_out_honored"):
        crit.append({"key": "opt_out_ignored",
                     "label": "Opt-outs (STOP) not honored",
                     "fix": "Honor opt-out immediately and suppress those "
                            "numbers from every future broadcast."})
    if inbox.get("free_form_outside_24h"):
        crit.append({"key": "free_form_outside_24h",
                     "label": "Free-form message outside the 24h window",
                     "fix": "Outside the 24h customer-service window you "
                            "must use an approved template, not free-form "
                            "text."})
    return crit


def _send_time_factor(hour):
    if 9 <= hour <= 11 or 19 <= hour <= 21:
        return 0.05
    if hour < 7 or hour >= 23:
        return -0.08
    if 13 <= hour <= 16:
        return -0.02
    return 0.0


def _quality_rating(block_report_pct):
    if block_report_pct < 0.4:
        return "green"
    if block_report_pct <= 2.5:
        return "yellow"
    return "red"


def _messaging_tier(ws, quality):
    """Simulated tier progression: quality gates the daily unique-user cap."""
    contacts = ws.get("contacts") or {}
    opt_in = _int(contacts.get("opt_in_count"))
    verified = bool((ws.get("waba") or {}).get("verified"))
    freq = _resolve_broadcast(ws)["frequency_per_week"]
    if quality == "red":
        tier = 250
    elif quality == "yellow":
        tier = 1000 if verified else 250
    elif opt_in >= 50000 and verified:
        tier = 100000
    elif opt_in >= 2000 and verified and freq <= 3:
        tier = 10000
    elif verified or opt_in >= 500:
        tier = 1000
    else:
        tier = 250
    idx = MESSAGING_TIERS.index(tier)
    next_tier = MESSAGING_TIERS[idx + 1] if idx + 1 < len(MESSAGING_TIERS) \
        else None
    hint = ("Keep quality green, verify the business and grow opt-ins "
            "to unlock the next tier." if next_tier else
            "Highest simulated tier reached.")
    if quality != "green":
        hint = ("Fix block/report rate to return to green — tier growth "
                "is blocked while quality is " + quality + ".")
    return {"tier_limit_per_24h": tier, "next_tier": next_tier,
            "hint": hint}


def simulate_broadcast(ws):
    ws = normalize_workspace(ws)
    contacts = ws.get("contacts") or {}
    inbox = ws.get("inbox") or {}
    flows = ws.get("flows") or {}
    bc = ws.get("broadcast") or {}
    resolved = _resolve_broadcast(ws)
    template = _find_template(ws, bc.get("template_id"))
    review = review_template(template) if template else None
    category = ((template or {}).get("category") or "marketing").lower()
    if category not in PRICING_INR:
        category = "marketing"
    quality_score = template_quality(template) if template else 0
    relevance = resolved["relevance"]
    freq = resolved["frequency_per_week"]
    age = _int(contacts.get("opt_in_age_days"))
    bought = bool(contacts.get("bought_list"))
    opt_in = _int(contacts.get("opt_in_count"))
    usable = bool(review and review["usable_for_broadcast"])
    sent = resolved["segment_size"] if usable else 0

    delivery_rate = 0.97
    if bought:
        delivery_rate = 0.82
    if age > 180:
        delivery_rate -= 0.05
    elif age > 90:
        delivery_rate -= 0.02
    delivered = int(round(sent * _clamp(delivery_rate, 0.5, 0.99)))

    fatigue_read = {0: 0, 1: 0, 2: -0.02, 3: -0.05}.get(
        int(freq), -0.12 if freq < 7 else -0.25)
    age_factor = -0.12 if age > 180 else -0.05 if age > 90 else \
        -0.02 if age > 30 else 0
    personal = 0.05 if template and _body_variables(
        template.get("body")) else 0
    read_rate = _clamp(0.55 + 0.25 * relevance + 0.15 * quality_score / 100
                       + personal + _send_time_factor(resolved["send_hour"])
                       + fatigue_read + age_factor, 0.05, 0.92)
    read = int(round(delivered * read_rate))

    buttons = (template or {}).get("buttons") or []
    reply_rate = 0.04 + 0.06 * relevance
    if any((b.get("type") == "quick_reply") for b in buttons
           if isinstance(b, dict)):
        reply_rate += 0.03
    elif buttons:
        reply_rate += 0.015
    if template and "?" in (template.get("body") or ""):
        reply_rate += 0.02
    if inbox.get("catalog_sent"):
        reply_rate += 0.01
    if freq >= 7:
        reply_rate *= 0.5
    elif freq >= 4:
        reply_rate *= 0.75
    reply_rate = _clamp(reply_rate, 0.005, 0.25)
    replied = int(round(read * reply_rate))

    click_rate = _clamp(0.04 + 0.08 * relevance + 0.05 * quality_score / 100
                        + (0.03 if buttons else -0.02), 0.005, 0.30)
    clicked = int(round(read * click_rate))

    block_rate = 0.001 + 0.01 * (1 - relevance)
    if freq >= 7:
        block_rate += 0.02
    elif freq >= 4:
        block_rate += 0.005
    if bought:
        block_rate += 0.03
    if sent > opt_in > 0 or (sent and opt_in <= 0):
        block_rate += 0.02
    if age > 90:
        block_rate += 0.004
    if quality_score < 40:
        block_rate += 0.004
    block_rate = _clamp(block_rate, 0.0005, 0.12)
    blocked = int(round(delivered * block_rate))
    report_rate = _clamp(block_rate * 0.35 + (0.01 if bought else 0),
                         0.0002, 0.08)
    reported = int(round(delivered * report_rate))
    block_report_pct = _r2((block_rate + report_rate) * 100)
    quality = _quality_rating(block_report_pct)

    order_rate_reply = 0.10 + 0.06 * relevance
    if inbox.get("catalog_sent"):
        order_rate_reply += 0.03
    if (flows.get("cart_recovery") or {}).get("enabled"):
        order_rate_reply += 0.02
    orders = int(round(replied * order_rate_reply + clicked * 0.04))
    revenue = orders * AOV_INR
    unit_cost = PRICING_INR[category]
    template_cost = _r2(delivered * unit_cost)
    return {
        "template_id": (template or {}).get("id"),
        "template_name": (template or {}).get("name"),
        "template_category": category,
        "template_review": review,
        "template_quality_score": quality_score,
        "segment_id": bc.get("segment_id"),
        "segment_size": resolved["segment_size"],
        "segment_relevance": _r2(relevance),
        "audience_type": resolved["audience_type"],
        "send_hour": resolved["send_hour"],
        "frequency_per_week": freq,
        "funnel": {"sent": sent, "delivered": delivered, "read": read,
                   "replied": replied, "clicked": clicked,
                   "blocked": blocked, "reported": reported,
                   "orders": orders, "revenue_inr": revenue},
        "rates": {
            "delivery_rate_pct": _r2(delivered / sent * 100) if sent else 0,
            "read_rate_pct": _r2(read / delivered * 100) if delivered else 0,
            "reply_rate_pct": _r2(replied / delivered * 100)
            if delivered else 0,
            "reply_of_read_pct": _r2(replied / read * 100) if read else 0,
            "click_rate_pct": _r2(clicked / delivered * 100)
            if delivered else 0,
            "block_rate_pct": _r2(block_rate * 100),
            "report_rate_pct": _r2(report_rate * 100),
            "block_report_pct": block_report_pct,
            "order_rate_pct": _r2(orders / delivered * 100)
            if delivered else 0},
        "cost": {"unit_cost_inr": unit_cost, "category": category,
                 "template_cost_inr": template_cost,
                 "cost_per_reply_inr": _r2(template_cost / replied)
                 if replied else None,
                 "cost_per_order_inr": _r2(template_cost / orders)
                 if orders else None,
                 "note": f"₹{unit_cost}/delivered {category} template "
                         "(India, simulated approx). Replies inside the "
                         "24h service window are free-form."},
        "quality_rating": quality,
        "messaging_tier": _messaging_tier(ws, quality),
        "revenue_inr": revenue, "orders": orders,
    }


def simulate_inbox(ws, broadcast):
    ws = normalize_workspace(ws)
    inbox = ws.get("inbox") or {}
    replied = broadcast["funnel"]["replied"]
    within = bool(inbox.get("reply_within_24h"))
    avg = _int(inbox.get("avg_response_minutes"))
    handled_pct = 92 if within and 0 < avg <= 60 else \
        80 if within else 35
    handled = int(round(replied * handled_pct / 100))
    return {"replies_received": replied, "handled_within_24h": handled,
            "handled_pct": handled_pct,
            "avg_response_minutes": avg,
            "quick_replies": len(inbox.get("quick_replies") or []),
            "catalog_sent": bool(inbox.get("catalog_sent")),
            "free_form_outside_24h": bool(
                inbox.get("free_form_outside_24h")),
            "note": "Answer inside the 24h window with free-form "
                    "messages + quick replies; outside it, templates only."}


_FLOW_BASE = {  # entrants/month + recovery profile
    "welcome": {"entrants": 630, "order_rate": 0.05},
    "cart_recovery": {"entrants": 420, "order_rate": 0.14},
    "order_updates": {"entrants": 380, "order_rate": 0.02},
    "cod_confirmation": {"entrants": 260, "order_rate": 0.06},
    "reengagement": {"entrants": 800, "order_rate": 0.03},
}


def simulate_flows(ws):
    ws = normalize_workspace(ws)
    flows = ws.get("flows") or {}
    rows, total_orders = {}, 0
    for key in FLOW_KEYS:
        flow = flows.get(key) or {}
        steps = flow.get("steps") or []
        enabled = bool(flow.get("enabled"))
        base = _FLOW_BASE[key]
        step_factor = _clamp(0.45 + 0.22 * len(steps), 0, 1.1) \
            if enabled else 0
        exit_bonus = 1.08 if flow.get("exit_on_purchase") else 1.0
        orders = int(round(base["entrants"] * base["order_rate"]
                           * step_factor * exit_bonus)) if enabled else 0
        total_orders += orders
        rows[key] = {"enabled": enabled, "steps": len(steps),
                     "exit_on_purchase": bool(flow.get("exit_on_purchase")),
                     "entrants": base["entrants"] if enabled else 0,
                     "orders": orders, "revenue_inr": orders * AOV_INR}
    return {"flows": rows,
            "enabled_count": sum(1 for r in rows.values() if r["enabled"]),
            "orders": total_orders, "revenue_inr": total_orders * AOV_INR}


def simulate_click_to_whatsapp(ws):
    ws = normalize_workspace(ws)
    ctwa = ws.get("click_to_whatsapp") or {}
    budget = _num(ctwa.get("ad_budget_inr"))
    if not ctwa.get("enabled") or budget <= 0:
        return {"enabled": bool(ctwa.get("enabled")), "ad_budget_inr": budget,
                "leads": 0, "cost_per_lead_inr": None,
                "opt_in_form": bool(ctwa.get("opt_in_form")),
                "note": "Click-to-WhatsApp ads open a chat; an opt-in "
                        "form/welcome flow turns chats into opted-in leads."}
    base_cpl = 85  # simulated India clothing CPL
    factor = 1.25 if ctwa.get("opt_in_form") else 0.7
    if len((ctwa.get("headline") or "").strip()) >= 15:
        factor *= 1.1
    leads = int(round(budget / base_cpl * factor))
    return {"enabled": True, "ad_budget_inr": budget, "leads": leads,
            "cost_per_lead_inr": _r2(budget / leads) if leads else None,
            "opt_in_form": bool(ctwa.get("opt_in_form")),
            "note": "Simulated CPL ~₹85; opt-in form lifts lead quality."}


def _phone_valid(phone):
    return bool(re.fullmatch(r"\+\d{10,15}",
                             re.sub(r"[\s-]", "", phone or "")))


def rubric(ws, broadcast=None):
    """Rubric /100: setup 15, audience 20, template 20, campaign 20,
    inbox/automation 15, compliance 10."""
    ws = normalize_workspace(ws)
    broadcast = broadcast or simulate_broadcast(ws)
    waba = ws.get("waba") or {}
    contacts = ws.get("contacts") or {}
    inbox = ws.get("inbox") or {}
    compliance = ws.get("compliance") or {}
    templates = ws.get("templates") or []
    reviews = [review_template(t) for t in templates]
    usable = [r for r in reviews if r["usable_for_broadcast"]]

    setup = sum([3 if (waba.get("business_name") or "").strip() else 0,
                 3 if _phone_valid(waba.get("phone_number")) else 0,
                 3 if (waba.get("display_name") or "").strip() else 0,
                 3 if waba.get("category") in BUSINESS_CATEGORIES else 0,
                 2 if waba.get("verified") else 0,
                 1 if (waba.get("website") or waba.get("about")) else 0])
    total = _int(contacts.get("total"))
    opt_in = _int(contacts.get("opt_in_count"))
    audience = 0
    audience += 6 if opt_in >= 1000 else 3 if opt_in >= 250 else 0
    audience += 4 if contacts.get("opt_in_source") in GOOD_OPT_IN_SOURCES \
        else 0
    audience += 3 if total and opt_in / total >= 0.4 else 0
    audience += 4 if len(contacts.get("segments") or []) >= 2 else \
        2 if contacts.get("segments") else 0
    audience += 3 if 0 < _int(contacts.get("opt_in_age_days")) <= 90 else 0
    if contacts.get("bought_list"):
        audience = 0
    template_pts = 0
    if any(r["category"] == "marketing" for r in usable):
        template_pts += 6
    if any(r["category"] in ("utility", "authentication") for r in usable):
        template_pts += 5
    if reviews:
        template_pts += round(5 * max(r["quality_score"] for r in reviews)
                              / 100)
    if any(_body_variables(t.get("body")) for t in templates):
        template_pts += 2
    if any(t.get("buttons") for t in templates):
        template_pts += 2
    rates = broadcast["rates"]
    campaign = 0
    campaign += 6 if rates["read_rate_pct"] >= 60 else \
        3 if rates["read_rate_pct"] >= 40 else 0
    campaign += 5 if rates["reply_rate_pct"] >= 8 else \
        2 if rates["reply_rate_pct"] >= 4 else 0
    campaign += 4 if broadcast["segment_relevance"] >= 0.7 else \
        2 if broadcast["segment_relevance"] >= 0.5 else 0
    campaign += 3 if broadcast["frequency_per_week"] <= 3 else 0
    campaign += 2 if _send_time_factor(broadcast["send_hour"]) > 0 else 0
    flow_sim = simulate_flows(ws)
    inbox_pts = 0
    inbox_pts += 4 if inbox.get("reply_within_24h") else 0
    inbox_pts += 3 if len(inbox.get("quick_replies") or []) >= 3 else \
        1 if inbox.get("quick_replies") else 0
    inbox_pts += 2 if inbox.get("catalog_sent") else 0
    inbox_pts += min(4, flow_sim["enabled_count"] * 2)
    inbox_pts += 2 if (inbox.get("greeting_message") and
                       inbox.get("away_message")) else 0
    compliance_pts = sum([
        3 if compliance.get("opt_out_honored") else 0,
        3 if 0 < _num(compliance.get("frequency_cap_per_week")) <= 3 else 0,
        2 if not contacts.get("bought_list") else 0,
        2 if not inbox.get("free_form_outside_24h") else 0])
    parts = {"setup": min(15, setup), "audience": min(20, audience),
             "template": min(20, template_pts),
             "campaign": min(20, campaign),
             "inbox_automation": min(15, inbox_pts),
             "compliance": min(10, compliance_pts)}
    return {"parts": parts, "total": sum(parts.values()),
            "max": {"setup": 15, "audience": 20, "template": 20,
                    "campaign": 20, "inbox_automation": 15,
                    "compliance": 10}}


def simulate(ws):
    ws = normalize_workspace(ws)
    broadcast = simulate_broadcast(ws)
    flows = simulate_flows(ws)
    ctwa = simulate_click_to_whatsapp(ws)
    crit = critical_failures(ws)
    rub = rubric(ws, broadcast)
    feedback = []
    review = broadcast["template_review"]
    if not review:
        feedback.append("Create a template and submit it for approval "
                        "before broadcasting.")
    elif not review["approved"]:
        feedback.append("Template rejected: " + " ".join(review["reasons"]))
    elif not review["usable_for_broadcast"]:
        feedback.append("Template passes review but is still a draft — "
                        "submit it (status submitted/approved) to send.")
    if broadcast["rates"]["read_rate_pct"] and \
            broadcast["rates"]["read_rate_pct"] < 60:
        feedback.append("Read rate under 60% — improve segment relevance, "
                        "opt-in freshness, send time and template quality.")
    if broadcast["quality_rating"] != "green":
        feedback.append(f"Quality rating is {broadcast['quality_rating']} "
                        f"(block+report "
                        f"{broadcast['rates']['block_report_pct']}%) — "
                        "slow frequency, target warm segments, honor "
                        "opt-outs.")
    if broadcast["frequency_per_week"] > 3:
        feedback.append("Frequency above 3/week causes fatigue and blocks.")
    total_cost = _r2(broadcast["cost"]["template_cost_inr"]
                     + ctwa["ad_budget_inr"])
    total_revenue = broadcast["revenue_inr"] + flows["revenue_inr"]
    return {
        "label": LABEL, "lab": LAB_NAME, "brand": BRAND, "simulated": True,
        "broadcast": broadcast, "funnel": broadcast["funnel"],
        "rates": broadcast["rates"], "cost": broadcast["cost"],
        "quality_rating": broadcast["quality_rating"],
        "messaging_tier": broadcast["messaging_tier"],
        "template_reviews": [review_template(t)
                             for t in ws.get("templates") or []],
        "inbox": simulate_inbox(ws, broadcast), "flows": flows,
        "click_to_whatsapp": ctwa, "rubric": rub, "score": rub["total"],
        "critical_failures": crit,
        "mastery": rub["total"] >= 70 and not crit,
        "feedback": feedback, "total_revenue_inr": total_revenue,
        "total_cost_inr": total_cost, "pricing_inr": PRICING_INR,
        "benchmarks": BENCHMARKS,
    }


SCENARIO = {
    "label": LABEL, "lab": LAB_NAME, "brand": BRAND, "simulated": True,
    "aov_inr": AOV_INR, "pricing_inr": PRICING_INR,
    "pricing_note": "Simulated approx India per-delivered-template "
                    "prices; replies in the 24h window are free-form.",
    "template_categories": TEMPLATE_CATEGORIES,
    "header_types": HEADER_TYPES,
    "business_categories": BUSINESS_CATEGORIES,
    "opt_in_sources": GOOD_OPT_IN_SOURCES,
    "flow_keys": FLOW_KEYS, "messaging_tiers": MESSAGING_TIERS,
    "segments": SEGMENT_CATALOG, "benchmarks": BENCHMARKS,
    "guided_workspace": guided_workspace(),
    "independent_workspace": empty_workspace("independent"),
    "yellow_rescue_workspace": yellow_rescue_workspace(),
    "template_rules": [
        "Name: lowercase letters, numbers, underscores only.",
        "Utility/authentication = order/account updates only; any "
        "promotional wording must be marketing category.",
        "Every {{variable}} needs a sample value; body cannot start or "
        "end with a variable.",
        "No ALL-CAPS spam, !!!, or deceptive claims.",
        "Marketing templates carry an opt-out footer (Reply STOP…).",
        "Max 3 buttons, button text ≤25 characters, body ≤1,024 chars.",
    ],
    "audience_health": {"total": 5000, "opted_in": 3200,
                        "opted_out": 140, "blocked_us": 25,
                        "cold_180d": 2000},
}


# ------------------------------------------------------------------ views
def _whatslab_payload(request):
    ws = request.data.get("workspace")
    if not isinstance(ws, dict):
        inputs = request.data.get("inputs") or {}
        ws = inputs.get("workspace") if isinstance(inputs, dict) else None
    return normalize_workspace(ws)


def _digest(payload):
    return hashlib.sha256(
        json.dumps(payload, sort_keys=True, default=str).encode()).hexdigest()


def _whatslab_progress(user):
    from .whatslab_tasks import TASK_BY_ID
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="whatslab-task-").order_by("created_at")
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


class WhatsLabScenarioView(APIView):
    """WhatsLab scenario: pricing, segments, rules, starters."""
    def get(self, request):
        return Response(SCENARIO)


class WhatsLabSimulateView(APIView):
    """Simulate broadcast/inbox/flows/CTWA + rubric; run persisted."""
    def post(self, request):
        ws = _whatslab_payload(request)
        attempt = (request.data.get("idempotency_key")
                   or request.data.get("attempt_id") or _digest(ws))
        key = f"{ENGINE_VERSION}:{request.user.id}:{attempt}"
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=key,
            defaults={"user": request.user, "scenario": "whatslab-broadcast",
                      "inputs": {"workspace": ws},
                      "result": simulate(ws)})
        return Response({**run.result, "duplicate": not created})


class WhatsLabTasksView(APIView):
    """10 sequential WhatsLab missions + this student's progress."""
    def get(self, request):
        from .whatslab_tasks import public_tasks
        return Response(public_tasks(_whatslab_progress(request.user)))


class WhatsLabTaskGradeView(APIView):
    """Grade one WhatsLab task attempt; sequential unlock server-side."""
    def post(self, request):
        from .whatslab_tasks import TASK_BY_ID, grade_task
        task_id = request.data.get("task_id")
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1 and not _whatslab_progress(request.user).get(
                task_id - 1, {}).get("passed"):
            return Response(
                {"detail": f"Task {task_id} is locked. "
                           f"Pass task {task_id - 1} first."}, status=403)
        ws = _whatslab_payload(request)
        report = grade_task(task_id, ws)
        attempt = (request.data.get("attempt_id")
                   or request.data.get("idempotency_key") or _digest(ws))
        SimulationRun.objects.get_or_create(
            idempotency_key=f"whatslab-task:{request.user.id}:{task_id}:{attempt}",
            defaults={"user": request.user,
                      "scenario": f"whatslab-task-{task_id}",
                      "inputs": {"workspace": ws}, "result": report})
        return Response(report)


# Parent: extend urlpatterns in apps/simulators/urls.py with this list.
WHATSLAB_URLPATTERNS = [
    path("whatslab/scenario/", WhatsLabScenarioView.as_view()),
    path("whatslab/simulate/", WhatsLabSimulateView.as_view()),
    path("whatslab/tasks/", WhatsLabTasksView.as_view()),
    path("whatslab/tasks/grade/", WhatsLabTaskGradeView.as_view()),
]
