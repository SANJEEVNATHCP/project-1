"""AdLab Simulator engine (Module 06) — deterministic pure function.

Workflow-clone of a real search-ads console for teaching only: own
"AdLab Simulator" branding, simulated data, no real ad account, no I/O,
no randomness, no wall-clock. Same inputs always give same outputs
(hash-based per-keyword variation, golden-test friendly).

Accepts the nested campaign shape:

    {mode, objective, conversion,
     campaign:{name, network, locations[], radius_km, language,
               daily_budget_inr, bidding, target_cpa_inr},
     ad_groups:[{name, keywords:[{text, match_type, monthly_searches,
                 competition, cpc_low_inr, cpc_high_inr}],
                 ad:{final_url, path1, path2, headlines[], descriptions[]}}],
     negatives[], assets:{sitelinks[], callouts[], snippets[]},
     landing:{headline_match, cta, trust, mobile, speed},
     tracking_enabled}

and keeps the legacy flat shape working:

    {daily_budget_inr, keywords[{text, match_type}], headlines[], negatives[]}

Optional extended-console fields (all backward compatible; absent =
legacy behaviour): campaign_type "search"|"pmax",
settings{bidding_strategy (incl. maximize_value/target_roas/manual_cpc),
target_roas_percent, max_cpc}, keyword.max_cpc, conversion_actions[],
enhanced_conversions, consent_mode, audiences[], schedule{}, devices{},
assets{image_assets, call_asset, price_assets, promotion_asset},
pmax{asset_group{...}, audience_signals[]}. Results add
optimisation_score/recommendations, search_terms, per-keyword
quality_score/qs_components, device_segments, channel_breakdown +
asset_strength (PMax), policy_issues, impression_share/lost_is_*,
auction_insights and learning_status.
"""

import hashlib
import math
import re

LABEL = "SIMULATED educational data — not a real ads account"
BUDGET_CAP_INR_30D = 20000
AOV_INR = 1499

KEYWORD_BANK = [
    {"text": "cotton kurti for women", "monthly_searches": 18100, "competition": "high",
     "cpc_low_inr": 18, "cpc_high_inr": 42, "theme": "kurtis"},
    {"text": "kurti online india", "monthly_searches": 22200, "competition": "high",
     "cpc_low_inr": 20, "cpc_high_inr": 48, "theme": "kurtis"},
    {"text": "anarkali kurti online", "monthly_searches": 12100, "competition": "medium",
     "cpc_low_inr": 15, "cpc_high_inr": 35, "theme": "kurtis"},
    {"text": "buy saree online", "monthly_searches": 33100, "competition": "high",
     "cpc_low_inr": 22, "cpc_high_inr": 55, "theme": "sarees"},
    {"text": "silk saree online", "monthly_searches": 14800, "competition": "medium",
     "cpc_low_inr": 18, "cpc_high_inr": 40, "theme": "sarees"},
    {"text": "cotton saree for daily wear", "monthly_searches": 6600, "competition": "low",
     "cpc_low_inr": 10, "cpc_high_inr": 24, "theme": "sarees"},
    {"text": "wedding saree collection", "monthly_searches": 9900, "competition": "high",
     "cpc_low_inr": 25, "cpc_high_inr": 60, "theme": "sarees"},
    {"text": "mens cotton shirt online", "monthly_searches": 12100, "competition": "medium",
     "cpc_low_inr": 15, "cpc_high_inr": 36, "theme": "menswear"},
    {"text": "formal shirts for men", "monthly_searches": 9900, "competition": "medium",
     "cpc_low_inr": 14, "cpc_high_inr": 34, "theme": "menswear"},
    {"text": "linen shirt for men", "monthly_searches": 8100, "competition": "low",
     "cpc_low_inr": 13, "cpc_high_inr": 31, "theme": "menswear"},
    {"text": "mens t shirt online", "monthly_searches": 33100, "competition": "high",
     "cpc_low_inr": 16, "cpc_high_inr": 39, "theme": "menswear"},
    {"text": "women ethnic wear online", "monthly_searches": 8100, "competition": "medium",
     "cpc_low_inr": 16, "cpc_high_inr": 38, "theme": "ethnic wear"},
    {"text": "summer dresses for women", "monthly_searches": 27100, "competition": "high",
     "cpc_low_inr": 19, "cpc_high_inr": 45, "theme": "dresses"},
    {"text": "palazzo pants for women", "monthly_searches": 9900, "competition": "low",
     "cpc_low_inr": 11, "cpc_high_inr": 27, "theme": "dresses"},
    {"text": "buy jeans online india", "monthly_searches": 40500, "competition": "high",
     "cpc_low_inr": 21, "cpc_high_inr": 50, "theme": "jeans"},
    {"text": "kids clothing online", "monthly_searches": 14800, "competition": "medium",
     "cpc_low_inr": 12, "cpc_high_inr": 30, "theme": "kids"},
    {"text": "clothing sale online india", "monthly_searches": 18100, "competition": "high",
     "cpc_low_inr": 18, "cpc_high_inr": 44, "theme": "sale"},
    {"text": "discount clothes online", "monthly_searches": 14800, "competition": "medium",
     "cpc_low_inr": 14, "cpc_high_inr": 33, "theme": "sale"},
]

_BANK_BY_TEXT = {k["text"]: k for k in KEYWORD_BANK}

SCENARIO = {
    "label": LABEL,
    "simulator_name": "AdLab Simulator",
    "business": "Fictional clothing brand",
    "budget_inr_30d": BUDGET_CAP_INR_30D,
    "conversion": "purchase",
    "aov_inr": AOV_INR,
    "objectives": ["sales", "leads", "traffic"],
    "campaign_types": ["search", "pmax"],
    "networks": ["search", "search_partners", "search_and_display"],
    "bidding_strategies": ["maximize_clicks", "maximize_conversions",
                           "maximize_value", "target_cpa", "target_roas",
                           "manual_cpc"],
    "match_types": ["exact", "phrase", "broad"],
    "languages": ["en", "ta", "hi"],
    "locations": ["Coimbatore", "Chennai", "Madurai", "Tiruppur", "Kochi",
                  "Bengaluru", "Hyderabad", "Pune", "Mumbai", "Delhi", "All India"],
    "keyword_bank": KEYWORD_BANK,
    "asset_options": {
        "sitelinks": ["New Arrivals", "Kurtis Collection", "Sarees Collection",
                      "Menswear", "Sale & Offers", "Size Guide",
                      "Easy Returns", "Track Order"],
        "callouts": ["Free Shipping Over Rs.999", "Easy 7-Day Returns",
                     "Cash on Delivery", "Premium Cotton Fabrics",
                     "New Styles Weekly", "Secure Payments"],
        "snippets": ["Types: Kurtis, Sarees, Shirts, Dresses",
                     "Styles: Cotton, Silk, Linen, Ethnic",
                     "Occasions: Daily Wear, Office, Wedding, Festive"],
        "image_assets": ["Kurti collection photo", "Saree collection photo",
                         "Menswear photo", "Festive sale banner"],
        "call_asset": {"enabled": False, "phone": ""},
        "price_assets": ["Kurtis from Rs.699", "Sarees from Rs.999",
                         "Shirts from Rs.799", "Dresses from Rs.899"],
        "promotion_asset": {"enabled": False, "text": ""},
    },
    "audiences": [
        {"id": "in_market_womens_ethnic", "name": "In-market: women's ethnic wear",
         "type": "in_market", "mode": "observation", "bid_adjustment_percent": 0},
        {"id": "in_market_menswear", "name": "In-market: men's clothing",
         "type": "in_market", "mode": "observation", "bid_adjustment_percent": 0},
        {"id": "affinity_fashion", "name": "Affinity: fashion enthusiasts",
         "type": "affinity", "mode": "observation", "bid_adjustment_percent": 0},
        {"id": "affinity_festive_shoppers", "name": "Affinity: festive shoppers",
         "type": "affinity", "mode": "observation", "bid_adjustment_percent": 0},
        {"id": "remarketing_visitors_30d", "name": "Remarketing: website visitors (30 days)",
         "type": "remarketing", "mode": "observation", "bid_adjustment_percent": 0},
        {"id": "remarketing_cart_abandoners", "name": "Remarketing: cart abandoners (14 days)",
         "type": "remarketing", "mode": "observation", "bid_adjustment_percent": 0},
        {"id": "customer_list_past_buyers", "name": "Customer list: past purchasers",
         "type": "customer_list", "mode": "observation", "bid_adjustment_percent": 0},
    ],
    "conversion_actions": [
        {"id": "purchase", "name": "Purchase", "primary": True, "enabled": True,
         "counting": "one", "window_days": 30},
        {"id": "add_to_cart", "name": "Add to cart", "primary": False, "enabled": True,
         "counting": "every", "window_days": 30},
        {"id": "begin_checkout", "name": "Begin checkout", "primary": False,
         "enabled": True, "counting": "every", "window_days": 30},
        {"id": "lead_form", "name": "Lead form submit", "primary": False,
         "enabled": False, "counting": "one", "window_days": 30},
    ],
    "measurement_defaults": {"enhanced_conversions": False, "consent_mode": False},
    "schedule_defaults": {"days": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
                          "start_hour": 0, "end_hour": 24},
    "device_defaults": {"mobile_adjust_percent": 0, "desktop_adjust_percent": 0,
                        "tablet_adjust_percent": 0},
    "pmax_defaults": {
        "asset_group": {"headlines": [], "descriptions": [],
                        "images": ["Kurti collection photo", "Saree collection photo",
                                   "Menswear photo", "Festive sale banner",
                                   "Store front photo"],
                        "logo_text": "", "business_name": "", "final_url": ""},
        "audience_signals": ["Women interested in ethnic wear",
                             "Past website visitors",
                             "Festive season shoppers",
                             "Men interested in formal shirts"],
    },
    "landing_factors": ["headline_match", "cta", "trust", "mobile", "speed"],
    "landing_options": ["good", "average", "poor"],
}

# ---------------------------------------------------------------- helpers

def _num(value, default=0.0):
    try:
        if value is None or value == "":
            return default
        return float(value)
    except (TypeError, ValueError):
        return default


def _text_list(value):
    """List of strings from strings or {text|title|label} dicts; blanks dropped."""
    out = []
    if isinstance(value, str):
        value = [value]
    for item in value or []:
        if isinstance(item, dict):
            item = item.get("text") or item.get("title") or item.get("label") or ""
        item = str(item).strip()
        if item:
            out.append(item)
    return out


def _hash_frac(seed):
    """Deterministic fraction in [0, 1) from a seed string."""
    return int(hashlib.sha256(seed.encode("utf-8")).hexdigest()[:8], 16) / 0xFFFFFFFF


def _clamp(value, low, high):
    return max(low, min(high, value))


_MATCH_REACH = {"exact": 0.55, "phrase": 0.8, "broad": 1.4}
_MATCH_CTR = {"exact": 0.065, "phrase": 0.045, "broad": 0.028}
_MATCH_CONV = {"exact": 1.25, "phrase": 1.0, "broad": 0.7}
_COMPETITION = {"low": -0.12, "medium": 0.0, "high": 0.12}
_LANDING_CONV = {
    "headline_match": {"good": 1.2, "average": 1.0, "poor": 0.65},
    "cta": {"good": 1.25, "average": 1.0, "poor": 0.6},
    "trust": {"good": 1.15, "average": 1.0, "poor": 0.7},
    "mobile": {"good": 1.15, "average": 1.0, "poor": 0.65},
    "speed": {"good": 1.2, "average": 1.0, "poor": 0.6},
}
_CLOTHING_WORDS = {
    "kurti", "saree", "shirt", "shirts", "dress", "dresses", "jeans", "clothes",
    "clothing", "ethnic", "cotton", "silk", "linen", "palazzo", "anarkali",
    "tshirt", "wear", "fashion", "kids", "women", "men", "mens", "womens",
}
_BUY_INTENT = {"buy", "online", "price", "sale", "offer", "offers", "shop",
               "discount", "order", "near"}
_WEAK_INTENT = {"free", "jobs", "job", "how", "what", "meaning", "images",
                "photos", "tailor", "stitching", "wholesale"}


def _norm_keyword(raw):
    if isinstance(raw, dict):
        text = str(raw.get("text") or raw.get("keyword") or "").strip()
        match = str(raw.get("match_type") or "broad").strip().lower()
        kw = {
            "text": text,
            "match_type": match if match in _MATCH_REACH else "broad",
            "monthly_searches": _num(raw.get("monthly_searches"), 0),
            "competition": str(raw.get("competition") or "").strip().lower(),
            "cpc_low_inr": _num(raw.get("cpc_low_inr"), 0),
            "cpc_high_inr": _num(raw.get("cpc_high_inr"), 0),
            "max_cpc": _num(raw.get("max_cpc"), 0),
        }
    else:
        kw = {"text": str(raw).strip(), "match_type": "broad",
              "monthly_searches": 0, "competition": "",
              "cpc_low_inr": 0, "cpc_high_inr": 0, "max_cpc": 0}
    bank = _BANK_BY_TEXT.get(kw["text"].lower())
    if bank:  # fill any missing market data from the simulated keyword bank
        kw["monthly_searches"] = kw["monthly_searches"] or bank["monthly_searches"]
        kw["competition"] = kw["competition"] or bank["competition"]
        kw["cpc_low_inr"] = kw["cpc_low_inr"] or bank["cpc_low_inr"]
        kw["cpc_high_inr"] = kw["cpc_high_inr"] or bank["cpc_high_inr"]
        kw["theme"] = bank["theme"]
    else:
        kw["theme"] = ""
    return kw


def _estimate_searches(kw):
    words = len(kw["text"].split())
    base = {0: 0, 1: 20000, 2: 8000, 3: 3500}.get(words, 1500)
    if kw["match_type"] == "broad":
        base *= 1.3
    elif kw["match_type"] == "exact":
        base *= 0.8
    return base * (0.7 + 0.6 * _hash_frac("searches:" + kw["text"].lower()))


def _ad_strength(ad, keywords, asset_count):
    """0-100 ad-strength score for one ad group, plus its label."""
    headlines = ad["headlines"]
    unique = {h.lower() for h in headlines}
    score = 0.0
    score += {0: 0, 1: 8, 2: 14, 3: 22, 4: 28, 5: 34}.get(
        min(len(headlines), 5), 34) + max(0, min(len(headlines) - 5, 10)) * 1.6
    if headlines:
        score += 12 * len(unique) / len(headlines)
        score += 6 * sum(1 for h in headlines if 10 <= len(h) <= 30) / len(headlines)
    score += {0: 0, 1: 6, 2: 11, 3: 14}.get(min(len(ad["descriptions"]), 3), 14)
    kw_words = {w for k in keywords for w in re.findall(r"[a-z]+", k["text"].lower())
                if w in _CLOTHING_WORDS}
    if kw_words and any(w in h.lower() for h in headlines for w in kw_words):
        score += 14
    if ad["final_url"]:
        score += 4
    if ad["path1"] or ad["path2"]:
        score += 2
    score += min(asset_count, 6) * 0.5
    score = round(_clamp(score, 0, 100))
    label = ("Excellent" if score >= 85 else "Good" if score >= 65
             else "Average" if score >= 40 else "Poor")
    return score, label


def _allocate_int(total, weights):
    """Split an int total across weights (largest remainder) summing exactly."""
    if total <= 0 or not weights:
        return [0] * len(weights)
    raw = [total * w for w in weights]
    out = [int(math.floor(r)) for r in raw]
    remainder = total - sum(out)
    order = sorted(range(len(weights)), key=lambda i: raw[i] - out[i], reverse=True)
    for i in order[:remainder]:
        out[i] += 1
    return out


def _allocate_money(total, weights):
    if total <= 0 or not weights:
        return [0.0] * len(weights)
    out = [round(total * w, 2) for w in weights]
    out[weights.index(max(weights))] = round(
        out[weights.index(max(weights))] + round(total - sum(out), 2), 2)
    return out


# ------------------------------------------------- extended console helpers

_BIDDING_ALIASES = {
    "maximize_clicks": "maximize_clicks", "max_clicks": "maximize_clicks",
    "maximize_conversions": "maximize_conversions",
    "max_conversions": "maximize_conversions",
    "maximize_value": "maximize_value",
    "maximize_conversion_value": "maximize_value",
    "maximize_conversions_value": "maximize_value",
    "max_value": "maximize_value",
    "target_cpa": "target_cpa", "tcpa": "target_cpa",
    "target_roas": "target_roas", "troas": "target_roas",
    "manual_cpc": "manual_cpc", "manual": "manual_cpc",
}
_SMART_BIDDING = {"maximize_conversions", "maximize_value",
                  "target_cpa", "target_roas"}
_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]


def _pick(sources, *keys):
    """First non-None value for any key across dict sources (in order)."""
    for src in sources:
        if isinstance(src, dict):
            for key in keys:
                if src.get(key) is not None:
                    return src[key]
    return None


def _bool_or_none(value):
    if value is None:
        return None
    if isinstance(value, str):
        return value.strip().lower() in ("true", "yes", "1", "on")
    return bool(value)


def _parse_conversion_actions(raw):
    actions = []
    for item in raw or []:
        if not isinstance(item, dict):
            continue
        cid = str(item.get("id") or "").strip().lower()
        if cid not in ("purchase", "add_to_cart", "begin_checkout", "lead_form"):
            continue
        actions.append({
            "id": cid, "name": str(item.get("name") or cid).strip(),
            "primary": bool(_bool_or_none(item.get("primary"))),
            "enabled": _bool_or_none(item.get("enabled")) is not False,
            "counting": "every" if str(item.get("counting") or "").lower() == "every" else "one",
            "window_days": int(_num(item.get("window_days"), 30)) or 30,
        })
    return actions


def _conversion_factor(actions, enhanced, consent, tracking_enabled):
    """Smart-bidding quality multiplier from measurement setup.

    No conversion_actions in the payload = legacy behaviour (factor 1.0),
    apart from the enhanced/consent boost when explicitly switched on.
    """
    factor, issues = 1.0, []
    if actions:
        by_id = {a["id"]: a for a in actions}
        purchase = by_id.get("purchase")
        if purchase and purchase["enabled"] and purchase["primary"]:
            factor *= 1.05
            if purchase["counting"] == "every":
                factor *= 1.02
            if purchase["window_days"] < 7:
                factor *= 0.92
                issues.append("purchase window under 7 days loses delayed orders")
            elif purchase["window_days"] >= 30:
                factor *= 1.02
        elif purchase and purchase["enabled"]:
            factor *= 0.65
            issues.append("purchase is secondary, so bidding optimises for a weaker signal")
        else:
            factor *= 0.55
            issues.append("purchase conversion action is missing or disabled")
        cart = by_id.get("add_to_cart")
        if cart and cart["enabled"] and cart["primary"] and not (
                purchase and purchase["primary"] and purchase["enabled"]):
            factor *= 0.8
            issues.append("add_to_cart is primary: bidding chases carts, not orders")
    if tracking_enabled:
        if enhanced:
            factor *= 1.06
        if consent:
            factor *= 1.04
    return factor, issues


def _parse_audiences(raw):
    audiences = []
    for item in raw or []:
        if not isinstance(item, dict):
            continue
        atype = str(item.get("type") or "in_market").strip().lower()
        if atype not in ("in_market", "affinity", "remarketing", "customer_list"):
            atype = "in_market"
        audiences.append({
            "id": str(item.get("id") or "").strip(),
            "name": str(item.get("name") or atype).strip(),
            "type": atype,
            "mode": "targeting" if str(item.get("mode") or "").lower() == "targeting"
                    else "observation",
            "bid_adjustment_percent": _clamp(
                _num(item.get("bid_adjustment_percent"), 0), -90, 900),
        })
    return audiences


def _audience_factors(audiences):
    """(impressions, ctr, conv) multipliers. Observation barely moves
    volume; targeting narrows reach but lifts intent."""
    impr, ctr, conv = 1.0, 1.0, 1.0
    type_conv = {"remarketing": 1.18, "customer_list": 1.15,
                 "in_market": 1.10, "affinity": 1.04}
    for aud in audiences:
        adj = aud["bid_adjustment_percent"] / 100.0
        if aud["mode"] == "targeting":
            impr *= _clamp(0.72 + 0.25 * adj, 0.35, 1.15)
            ctr *= 1.14
            conv *= type_conv[aud["type"]] * (1 + 0.08 * _clamp(adj, -0.9, 2))
        else:
            ctr *= 1.02
            conv *= 1 + (type_conv[aud["type"]] - 1) * 0.35
            if adj:
                impr *= 1 + 0.10 * _clamp(adj, -0.9, 2)
    return _clamp(impr, 0.15, 1.3), _clamp(ctr, 0.8, 1.6), _clamp(conv, 0.7, 1.8)


def _parse_schedule(raw):
    if not isinstance(raw, dict):
        return None
    days = [d for d in _text_list(raw.get("days"))
            if d[:3].title() in _DAYS]
    days = [d[:3].title() for d in days]
    start = int(_clamp(_num(raw.get("start_hour"), 0), 0, 23))
    end = int(_clamp(_num(raw.get("end_hour"), 24), 1, 24))
    if end <= start:
        end = min(24, start + 1)
    return {"days": days or list(_DAYS), "start_hour": start, "end_hour": end}


def _schedule_factor(schedule):
    """(impressions, ctr) multipliers for a restricted ad schedule."""
    if not schedule:
        return 1.0, 1.0
    day_frac = len(set(schedule["days"])) / 7.0
    hour_frac = (schedule["end_hour"] - schedule["start_hour"]) / 24.0
    impr = (day_frac ** 0.6) * (hour_frac ** 0.4)
    ctr = 1.05 if hour_frac <= 0.5 else 1.0  # peak-hours-only traffic
    return impr, ctr


def _parse_devices(raw):
    if not isinstance(raw, dict):
        return None
    return {
        "mobile": _clamp(_num(raw.get("mobile_adjust_percent"), 0), -100, 900),
        "desktop": _clamp(_num(raw.get("desktop_adjust_percent"), 0), -100, 900),
        "tablet": _clamp(_num(raw.get("tablet_adjust_percent"), 0), -100, 900),
    }


def _asset_flag(value):
    """image/price assets accept bool or a list of labels."""
    if isinstance(value, (list, tuple)):
        return _text_list(list(value))
    return ["enabled"] if _bool_or_none(value) else []


def _parse_extra_assets(assets_in):
    call = assets_in.get("call_asset") if isinstance(
        assets_in.get("call_asset"), dict) else {}
    promo = assets_in.get("promotion_asset") if isinstance(
        assets_in.get("promotion_asset"), dict) else {}
    return {
        "image_assets": _asset_flag(assets_in.get("image_assets")),
        "price_assets": _asset_flag(assets_in.get("price_assets")),
        "call_asset": {"enabled": bool(_bool_or_none(call.get("enabled"))),
                       "phone": str(call.get("phone") or "").strip()},
        "promotion_asset": {"enabled": bool(_bool_or_none(promo.get("enabled"))),
                            "text": str(promo.get("text") or "").strip()},
    }


def _extra_asset_count(extra):
    return (bool(extra["image_assets"]) + bool(extra["price_assets"])
            + extra["call_asset"]["enabled"] + extra["promotion_asset"]["enabled"])


def _quality_score(kw, group, landing):
    """Per-keyword Quality Score 1-10 + its three components."""
    headlines = group["ad"]["headlines"]
    kw_words = {w for w in re.findall(r"[a-z]+", kw["text"].lower())
                if w in _CLOTHING_WORDS or len(w) > 3}
    in_headline = bool(kw_words) and any(
        w in h.lower() for h in headlines for w in kw_words)
    strength = group.get("ad_strength_score", 50)
    landing_pts = {"good": 1.0, "average": 0.6, "poor": 0.25, "": 0.4}
    landing_avg = sum(landing_pts[landing[f]] for f in landing) / max(len(landing), 1)

    ctr_pts = ({"exact": 2.6, "phrase": 2.0, "broad": 1.2}[kw["match_type"]]
               + strength / 50.0 + (0.5 if in_headline else -0.3))
    rel_pts = (1.2 + (1.6 if in_headline else -0.6)
               + (0.5 if kw["theme"] else 0.0)
               + (0.4 if len(kw["text"].split()) >= 3 else 0.0))
    land_pts = landing_avg * 3.4
    jitter = (_hash_frac("qs:" + kw["text"].lower() + "|" + kw["match_type"]) - 0.5)

    def label(pts):
        return "above" if pts >= 3.1 else "average" if pts >= 1.9 else "below"

    score = 2.2 + ctr_pts * 0.45 + rel_pts * 0.4 + land_pts * 0.45 + jitter * 0.6
    score += {"low": 0.3, "medium": 0.0, "high": -0.3}.get(kw["competition"], 0.0)
    return int(_clamp(round(score), 1, 10)), {
        "expected_ctr": label(ctr_pts),
        "ad_relevance": label(rel_pts),
        "landing_experience": label(land_pts),
    }


_SUPERLATIVE = re.compile(
    r"(#\s?1\b|no\.?\s?1\b|\bbest\b|\bguaranteed\b|\b100\s?%|\bcheapest\b|"
    r"\blowest price\b)", re.IGNORECASE)
_PHONE = re.compile(r"(\+?\d[\d\s-]{8,}\d)")


def _policy_issues(texts):
    """Deterministic simulated policy review over (field, text) pairs."""
    issues = []
    for field, text in texts:
        if not text:
            continue
        alpha = [c for c in text if c.isalpha()]
        if len(alpha) >= 5 and sum(c.isupper() for c in alpha) / len(alpha) > 0.8:
            issues.append({
                "severity": "limited", "field": field, "text": text,
                "message": "Excessive capitalisation: ads must use normal sentence case.",
                "fix": "Rewrite in title or sentence case, e.g. 'Cotton Kurtis Online'."})
        if _SUPERLATIVE.search(text):
            issues.append({
                "severity": "limited", "field": field, "text": text,
                "message": "Unsubstantiated superlative claim (#1 / best / guaranteed / 100%).",
                "fix": "Remove the claim or replace it with a provable fact (price, range, delivery time)."})
        if _PHONE.search(text):
            issues.append({
                "severity": "disapproved", "field": field, "text": text,
                "message": "Phone number in ad text is not allowed.",
                "fix": "Remove the number from the headline and use a call asset instead."})
        if "!!!" in text or "???" in text or text.count("!") >= 3:
            issues.append({
                "severity": "limited", "field": field, "text": text,
                "message": "Excessive punctuation.",
                "fix": "Use at most one exclamation mark in the whole ad."})
        lowered = text.lower()
        if re.search(r"\bfree\b", lowered) and not re.search(
                r"(over|above|with|on orders|minimum|conditions|worth|shipping|delivery|returns|exchange)",
                lowered):
            issues.append({
                "severity": "limited", "field": field, "text": text,
                "message": "Misleading 'free' offer: conditions are not stated.",
                "fix": "State the condition, e.g. 'Free shipping over Rs.999'."})
    return issues[:12]


_WASTE_TEMPLATES = [
    ("free {core}", "Free-seeking search: no purchase intent."),
    ("{core} jobs", "Job-seeking search: not a shopper."),
    ("{core} wholesale", "Wholesale/B2B search: not a retail buyer."),
    ("how to stitch {core}", "DIY/how-to search: wants instructions, not a product."),
    ("{core} images", "Image browsing: research, not buying."),
    ("{core} near me shop address", "Offline store search: wants a physical shop."),
]
_RELEVANT_TEMPLATES = [
    ("{kw}", "Matches the keyword closely."),
    ("buy {core} online", "Strong purchase intent."),
    ("{core} price in india", "Price-checking shopper."),
    ("{core} sale offer", "Offer-seeking shopper."),
]


def _search_terms(keyword_results, negatives):
    """Simulated search-terms report derived deterministically from the
    keyword rows. Broad match pulls in waste; negatives suppress any term
    containing them."""
    neg = [n.lower() for n in negatives if n.strip()]
    terms = []
    for row in keyword_results:
        if row["impressions"] <= 0:
            continue
        kw_text, match = row["keyword"], row["match_type"]
        core = re.sub(r"\b(buy|online|india)\b", "", kw_text.lower())
        core = re.sub(r"\s+", " ", core).strip() or kw_text.lower()
        seed = kw_text.lower() + "|" + match
        if match == "exact":
            plan = [(_RELEVANT_TEMPLATES[0], 0.75, False),
                    (_RELEVANT_TEMPLATES[1], 0.25, False)]
        elif match == "phrase":
            plan = [(_RELEVANT_TEMPLATES[0], 0.5, False),
                    (_RELEVANT_TEMPLATES[2], 0.3, False),
                    (_WASTE_TEMPLATES[int(_hash_frac("w:" + seed) * len(_WASTE_TEMPLATES))],
                     0.2, True)]
        else:  # broad: messy, waste-heavy unless negatives control it
            waste_idx = [int(_hash_frac(f"w{i}:" + seed) * len(_WASTE_TEMPLATES))
                         for i in range(3)]
            plan = [(_RELEVANT_TEMPLATES[1], 0.3, False),
                    (_RELEVANT_TEMPLATES[3], 0.2, False)]
            plan += [(_WASTE_TEMPLATES[i], 0.5 / 3, True) for i in waste_idx]
        seen = set()
        for (template, reason), share, waste in plan:
            term = template.format(kw=kw_text.lower(), core=core).strip()
            if term in seen:
                continue
            seen.add(term)
            if any(n in term for n in neg):
                continue  # negative keyword blocks this query
            impr = int(round(row["impressions"] * share))
            if impr <= 0:
                continue
            ctr_factor = 0.45 if waste else 1.05
            clicks = min(impr, int(round(row["clicks"] * share * ctr_factor)))
            cost = round(clicks * row["avg_cpc_inr"] * (0.8 if waste else 1.0), 2)
            conversions = 0.0 if waste else round(
                row["conversions"] * share * 1.1, 2)
            ctr = round(100 * clicks / impr, 2) if impr else 0.0
            terms.append({
                "term": term, "keyword": kw_text, "match_type": match,
                "impressions": impr, "clicks": clicks, "ctr": ctr,
                "ctr_pct": ctr, "cost": cost, "cost_inr": cost,
                "conversions": conversions, "waste": waste,
                "reason": reason,
            })
    terms.sort(key=lambda t: (-t["cost"], t["term"]))
    return terms[:40]


def _device_segments(totals, devices):
    """Split totals across devices; bid adjustments shift the share."""
    base = {"mobile": 0.62, "desktop": 0.30, "tablet": 0.08}
    ctr_rel = {"mobile": 1.05, "desktop": 1.0, "tablet": 0.85}
    cpc_rel = {"mobile": 0.92, "desktop": 1.12, "tablet": 0.95}
    conv_rel = {"mobile": 0.9, "desktop": 1.2, "tablet": 0.85}
    weights = {}
    for device, share in base.items():
        adj = (devices or {}).get(device, 0)
        weights[device] = share * _clamp(1 + adj / 100.0, 0.02, 3.0)
    total_w = sum(weights.values())
    weights = {d: w / total_w for d, w in weights.items()}
    order = ["mobile", "desktop", "tablet"]
    impr = _allocate_int(totals["impressions"], [weights[d] for d in order])
    click_w = [weights[d] * ctr_rel[d] for d in order]
    click_w = [w / sum(click_w) for w in click_w]
    clicks = _allocate_int(totals["clicks"], click_w)
    cost_w = [click_w[i] * cpc_rel[d] for i, d in enumerate(order)]
    cost_w = [w / sum(cost_w) for w in cost_w]
    costs = _allocate_money(totals["cost_inr"], cost_w)
    conv_w = [click_w[i] * conv_rel[d] for i, d in enumerate(order)]
    conv_w = [w / sum(conv_w) for w in conv_w]
    convs = _allocate_money(totals["conversions"], conv_w)
    segments = []
    for i, device in enumerate(order):
        ctr = round(100 * clicks[i] / impr[i], 2) if impr[i] else 0.0
        segments.append({
            "device": device, "impressions": impr[i], "clicks": clicks[i],
            "ctr": ctr, "ctr_pct": ctr, "cost": costs[i],
            "cost_inr": costs[i], "conversions": convs[i],
        })
    return segments


_COMPETITORS = ["stylekart.example", "trendwear.example",
                "urbanthread.example", "fashionbazaar.example"]


def _auction_insights(impression_share, seed_base):
    rows = [{
        "domain": "You", "impression_share": impression_share,
        "overlap_rate": 100.0, "position_above_rate": 0.0,
        "outranking_share": impression_share,
    }]
    for i, domain in enumerate(_COMPETITORS):
        frac = _hash_frac(f"auction:{seed_base}:{domain}")
        comp_is = round(_clamp(impression_share * (0.55 + 0.8 * frac)
                               + (6 if i == 0 else 0), 4, 92), 1)
        overlap = round(_clamp(35 + 55 * _hash_frac("overlap:" + domain + seed_base),
                               5, 98), 1)
        above = round(_clamp(100 - impression_share * (0.6 + 0.5 * frac)
                             + 10 * frac, 3, 97), 1)
        outranking = round(_clamp(comp_is * overlap / 100.0, 1, 95), 1)
        rows.append({
            "domain": domain, "impression_share": comp_is,
            "overlap_rate": overlap, "position_above_rate": above,
            "outranking_share": outranking,
        })
    return rows


def _recommendations(ctx):
    """Optimisation recommendations: only what is actually missing/weak.
    Returns (optimisation_score, recommendations)."""
    recs = []

    def add(action, title, detail, impact):
        recs.append({"id": action, "title": title, "detail": detail,
                     "impact_percent": impact, "action": action})

    if not ctx["tracking_enabled"]:
        add("enable_tracking", "Turn on conversion tracking",
            "Purchases cannot be measured or optimised while tracking is off.", 18)
    elif ctx["conversion_issues"]:
        add("enable_tracking", "Fix conversion action setup",
            "Make Purchase the primary, enabled conversion action: "
            + ctx["conversion_issues"][0] + ".", 10)
    if ctx["policy_issues"]:
        add("fix_policy", "Fix policy issues in your ads",
            f"{len(ctx['policy_issues'])} simulated policy issue(s) limit or "
            "disapprove ads. Fix the flagged text.", 8)
    if ctx["min_headlines"] < 10:
        add("add_headlines", "Add more headlines",
            f"Your weakest ad group has {ctx['min_headlines']} headline(s); "
            "10-15 unique headlines give the system more combinations.", 7)
    if ctx["min_descriptions"] < 2:
        add("add_descriptions", "Add more descriptions",
            "Write at least 2 (ideally 4) descriptions per ad group.", 4)
    if ctx["campaign_type"] == "search":
        if ctx["negative_count"] < 3:
            add("add_negatives", "Add negative keywords",
                "Block waste searches like free, jobs and wholesale so budget "
                "goes to shoppers.", 8 if ctx["broad_share"] > 0.4 else 5)
        if ctx["broad_share"] > 0.6 and ctx["keyword_count"]:
            add("narrow_match", "Tighten match types",
                "Broad match dominates; move proven terms to phrase/exact for control.", 6)
        elif ctx["keyword_count"] and ctx["broad_share"] == 0 and ctx["exact_share"] > 0.8:
            add("broaden_match", "Broaden match types",
                "All-exact keywords cap your reach; test phrase/broad with negatives.", 4)
        if ctx["sitelink_count"] < 4:
            add("add_sitelinks", "Add sitelink assets",
                "4+ sitelinks make the ad bigger and lift CTR.", 5)
    if ctx["extra_asset_types"] < 2 and ctx["campaign_type"] == "search":
        add("add_assets", "Add more asset types",
            "Image, call, price and promotion assets make ads stand out "
            "on the results page.", 5)
    if not ctx["has_audiences"]:
        add("add_audience", "Add audience segments",
            "Observation audiences (in-market, remarketing) show who converts "
            "best before you narrow targeting.", 4)
    if ctx["landing_weak"]:
        add("improve_landing", "Improve the landing page",
            "Weak: " + ", ".join(ctx["landing_weak"])
            + ". Landing quality drives conversion rate and Quality Score.", 7)
    if ctx["lost_is_budget"] >= 20:
        add("fix_budget_cap", "Budget is capping your reach",
            f"You lose about {ctx['lost_is_budget']:.0f}% of impressions to "
            "budget. Raise the daily budget or narrow targeting.", 6)
    if ctx["bidding"] == "maximize_clicks" and ctx["objective"] in ("sales", "leads") \
            and ctx["tracking_enabled"]:
        add("switch_bidding", "Switch to conversion bidding",
            "Maximize clicks buys traffic, not orders. With tracking on, "
            "maximize conversions/value optimises for purchases.", 6)
    if ctx["campaign_type"] == "pmax" and ctx["pmax_images"] < 4:
        add("add_assets", "Add more images to the asset group",
            "Performance Max needs several images to build ads for every channel.", 6)
    # Dedupe by action (keep the larger impact), sort by impact desc.
    by_action = {}
    for rec in recs:
        if rec["action"] not in by_action or \
                rec["impact_percent"] > by_action[rec["action"]]["impact_percent"]:
            by_action[rec["action"]] = rec
    recs = sorted(by_action.values(), key=lambda r: -r["impact_percent"])
    score = int(_clamp(100 - sum(r["impact_percent"] for r in recs), 5, 100))
    return score, recs


# ------------------------------------------------------------------- engine

def run_google_ads(inputs):
    inputs = inputs if isinstance(inputs, dict) else {}
    nested = isinstance(inputs.get("campaign"), dict) or isinstance(
        inputs.get("ad_groups"), list)
    mode = str(inputs.get("mode") or "guided").strip().lower()
    if mode not in ("guided", "independent"):
        mode = "guided"
    objective = str(inputs.get("objective") or "sales").strip().lower()
    if objective not in ("sales", "leads", "traffic"):
        objective = "sales"
    conversion = str(inputs.get("conversion") or "purchase").strip().lower()

    campaign = inputs.get("campaign") if isinstance(inputs.get("campaign"), dict) else {}
    if not nested:  # legacy flat shape: sensible defaults for fields it cannot carry
        campaign = {"name": "AdLab Campaign", "network": "search",
                    "locations": ["Coimbatore"], "language": "en",
                    "bidding": "maximize_clicks"}
    # Extended console fields may arrive under settings{}, campaign{} or
    # top-level; the agreed contract names are settings.bidding_strategy,
    # settings.target_roas_percent, settings.max_cpc, campaign_type,
    # conversion_actions, audiences, schedule, devices, pmax.
    settings = {}
    for src in (campaign.get("settings"), inputs.get("settings")):
        if isinstance(src, dict):
            settings.update(src)
    sources = [settings, campaign, inputs]
    campaign_type = str(_pick(sources, "campaign_type") or "search").strip().lower()
    if campaign_type in ("performance_max", "performance max", "p_max"):
        campaign_type = "pmax"
    if campaign_type not in ("search", "pmax"):
        campaign_type = "search"
    is_pmax = campaign_type == "pmax"
    daily_budget = max(0.0, _num(_pick(
        sources, "daily_budget_inr", "daily_budget"), 650))
    budget_30d = daily_budget * 30
    network = str(_pick(sources, "network") or "").strip().lower()
    locations = _text_list(_pick(sources, "locations"))
    radius_km = _num(_pick(sources, "radius_km"), 0)
    bidding = _BIDDING_ALIASES.get(
        str(_pick(sources, "bidding_strategy", "bidding")
            or "maximize_clicks").strip().lower(), "maximize_clicks")
    target_cpa = _num(_pick(sources, "target_cpa_inr", "target_cpa"), 0)
    target_roas_percent = _num(_pick(sources, "target_roas_percent"), 0)
    max_cpc_default = _num(_pick(sources, "max_cpc"), 0)
    conversion_actions = _parse_conversion_actions(
        _pick(sources, "conversion_actions"))
    enhanced_conversions = bool(_bool_or_none(
        _pick(sources, "enhanced_conversions")))
    consent_mode = bool(_bool_or_none(_pick(sources, "consent_mode")))
    audiences = _parse_audiences(_pick(sources, "audiences"))
    schedule = _parse_schedule(_pick(sources, "schedule"))
    devices = _parse_devices(_pick(sources, "devices"))
    pmax_in = _pick(sources, "pmax")
    pmax_in = pmax_in if isinstance(pmax_in, dict) else {}
    asset_group_in = pmax_in.get("asset_group") \
        if isinstance(pmax_in.get("asset_group"), dict) else {}
    pmax_asset_group = {
        "headlines": _text_list(asset_group_in.get("headlines")),
        "descriptions": _text_list(asset_group_in.get("descriptions")),
        "images": _text_list(asset_group_in.get("images")),
        "logo_text": str(asset_group_in.get("logo_text") or "").strip(),
        "business_name": str(asset_group_in.get("business_name") or "").strip(),
        "final_url": str(asset_group_in.get("final_url") or "").strip(),
    }
    pmax_signals = _text_list(pmax_in.get("audience_signals"))

    raw_groups = inputs.get("ad_groups") if isinstance(inputs.get("ad_groups"), list) else []
    if not raw_groups:
        raw_groups = [{
            "name": "Ad group 1",
            "keywords": inputs.get("keywords") or [],
            "ad": {"final_url": inputs.get("final_url") or "",
                   "path1": inputs.get("path1") or "", "path2": inputs.get("path2") or "",
                   "headlines": inputs.get("headlines") or [],
                   "descriptions": inputs.get("descriptions") or []},
        }]
    ad_groups = []
    for i, group in enumerate(raw_groups):
        group = group if isinstance(group, dict) else {}
        ad = group.get("ad") if isinstance(group.get("ad"), dict) else {}
        keywords = [_norm_keyword(k) for k in group.get("keywords") or []]
        keywords = [k for k in keywords if k["text"]]
        ad_groups.append({
            "name": str(group.get("name") or f"Ad group {i + 1}").strip(),
            "keywords": keywords,
            "ad": {"final_url": str(ad.get("final_url") or "").strip(),
                   "path1": str(ad.get("path1") or "").strip(),
                   "path2": str(ad.get("path2") or "").strip(),
                   "headlines": _text_list(ad.get("headlines")),
                   "descriptions": _text_list(ad.get("descriptions"))},
        })

    negatives = _text_list(_pick(sources, "negatives"))
    assets_in = inputs.get("assets") if isinstance(inputs.get("assets"), dict) else {}
    assets = {k: _text_list(assets_in.get(k))
              for k in ("sitelinks", "callouts", "snippets")}
    extra_assets = _parse_extra_assets(assets_in)
    asset_count = sum(len(v) for v in assets.values()) \
        + _extra_asset_count(extra_assets)

    landing_in = inputs.get("landing") if isinstance(inputs.get("landing"), dict) else {}
    landing = {}
    for factor in SCENARIO["landing_factors"]:
        value = str(landing_in.get(factor) or "").strip().lower()
        landing[factor] = value if value in ("good", "average", "poor") else ""
    landing_selected = any(landing.values())
    if (not nested or is_pmax) and not landing_selected:
        landing = {f: "average" for f in landing}
    tracking = _pick(sources, "tracking_enabled")
    tracking_enabled = bool(_bool_or_none(tracking)) \
        if tracking is not None else not nested

    if is_pmax:
        # No keywords in Performance Max: one asset group drives every
        # channel. Represent it as a single synthetic ad group so totals,
        # daily series and rubric reuse the Search pipeline.
        ad_groups = [{
            "name": "Asset group 1", "keywords": [],
            "ad": {"final_url": pmax_asset_group["final_url"],
                   "path1": "", "path2": "",
                   "headlines": pmax_asset_group["headlines"],
                   "descriptions": pmax_asset_group["descriptions"]},
        }]
    all_keywords = [k for g in ad_groups for k in g["keywords"]]
    total_headlines = sum(len(g["ad"]["headlines"]) for g in ad_groups)

    # ---------------------------------------------------------- simulation
    if any(loc.lower() in ("all india", "india") for loc in locations):
        location_factor = 1.2
    elif len(locations) >= 4:
        location_factor = 1.0
    elif len(locations) >= 2:
        location_factor = 0.7
    elif len(locations) == 1:
        location_factor = 0.45
    else:
        location_factor = 1.0
    if 0 < radius_km < 10:
        location_factor *= 0.7
    elif radius_km > 50:
        location_factor *= 1.1

    network_impr, network_ctr, network_cpc, network_conv = 1.0, 1.0, 1.0, 1.0
    if network == "search_partners":
        network_impr, network_ctr = 1.3, 0.85
    elif network in ("search_and_display", "display"):
        network_impr, network_ctr, network_cpc, network_conv = 3.0, 0.3, 0.5, 0.5

    landing_conv = 1.0
    for factor, table in _LANDING_CONV.items():
        landing_conv *= table.get(landing[factor], 0.85)  # unselected = unknown
    landing_conv = _clamp(landing_conv, 0.25, 1.6)
    headline_match_ctr = {"good": 1.15, "average": 1.0, "poor": 0.8}.get(
        landing["headline_match"], 0.95)
    asset_ctr = 1 + min(len(assets["sitelinks"]), 4) * 0.02 \
        + min(len(assets["callouts"]), 4) * 0.01 \
        + min(len(assets["snippets"]), 2) * 0.01 \
        + (0.03 if extra_assets["image_assets"] else 0) \
        + (0.02 if extra_assets["call_asset"]["enabled"] else 0) \
        + (0.025 if extra_assets["price_assets"] else 0) \
        + (0.025 if extra_assets["promotion_asset"]["enabled"] else 0)

    bidding_cpc, bidding_conv, bidding_volume = 1.0, 1.0, 1.0
    if bidding == "maximize_clicks":
        bidding_cpc, bidding_conv = 0.85, 0.9
    elif bidding == "maximize_conversions":
        bidding_cpc, bidding_conv = 1.15, 1.25
        if not tracking_enabled:
            bidding_conv = 0.7  # nothing to optimise towards
    elif bidding == "maximize_value":
        # Chases revenue: pays up for high-intent clicks (per-keyword
        # intent weighting below), so ROAS rises faster than volume.
        bidding_cpc, bidding_conv = 1.25, 1.3
        if not tracking_enabled:
            bidding_conv = 0.7
    elif bidding == "target_cpa":
        bidding_cpc, bidding_conv = 1.05, 1.15
        if not tracking_enabled:
            bidding_conv = 0.7
        if 0 < target_cpa < 300:
            bidding_volume = 0.6  # target too tight: system throttles volume
        elif target_cpa >= 1500:
            bidding_cpc = 1.2
    elif bidding == "target_roas":
        # Higher ROAS target = pickier auctions: less volume, better
        # conversion quality, cheaper clicks.
        target = target_roas_percent or 300
        if not tracking_enabled:
            bidding_conv = 0.7
        if target >= 500:
            bidding_volume, bidding_conv, bidding_cpc = 0.45, 1.45, 0.9
        elif target >= 400:
            bidding_volume, bidding_conv, bidding_cpc = 0.6, 1.35, 0.95
        elif target >= 300:
            bidding_volume, bidding_conv, bidding_cpc = 0.78, 1.25, 1.0
        elif target >= 200:
            bidding_volume, bidding_conv, bidding_cpc = 0.92, 1.15, 1.05
        else:
            bidding_volume, bidding_conv, bidding_cpc = 1.0, 1.05, 1.12
        if not tracking_enabled:
            bidding_conv = 0.7
    elif bidding == "manual_cpc":
        bidding_cpc, bidding_conv = 1.0, 1.0  # per-keyword bid caps below

    conversion_factor, conversion_issues = _conversion_factor(
        conversion_actions, enhanced_conversions, consent_mode,
        tracking_enabled)
    audience_impr, audience_ctr, audience_conv = _audience_factors(audiences)
    schedule_impr, schedule_ctr = _schedule_factor(schedule)

    base_conv_rate = {"sales": 0.016, "leads": 0.045, "traffic": 0.008}[objective]
    if conversion != "purchase":
        base_conv_rate *= 1.5

    simulated = []  # per-keyword float rows before budget capping
    for group in ad_groups:
        strength_score, strength_label = _ad_strength(
            group["ad"], group["keywords"], asset_count)
        group["ad_strength_score"] = strength_score
        group["ad_strength"] = strength_label
        strength_ctr = 0.65 + 0.55 * strength_score / 100
        for kw in group["keywords"]:
            seed = kw["text"].lower() + "|" + kw["match_type"]
            searches = kw["monthly_searches"] or _estimate_searches(kw)
            # Bidding/audience/schedule volume throttling is applied
            # post-budget-scale below, otherwise the budget cap would
            # silently compensate and hide the effect.
            impressions = searches * _MATCH_REACH[kw["match_type"]] \
                * location_factor * network_impr
            if negatives and kw["match_type"] == "broad":
                impressions *= 0.92  # waste filtered out
            ctr = _MATCH_CTR[kw["match_type"]] * strength_ctr \
                * headline_match_ctr * asset_ctr * network_ctr \
                * audience_ctr * schedule_ctr \
                * (0.85 + 0.3 * _hash_frac("ctr:" + seed))
            if kw["competition"] == "high":
                ctr *= 0.92
            if negatives:
                ctr *= 1.05
            ctr = _clamp(ctr, 0.001, 0.12)
            clicks = impressions * ctr

            low, high = kw["cpc_low_inr"], kw["cpc_high_inr"]
            if not (0 < low < high):
                words = len(kw["text"].split())
                mid = 14 + 5 * min(words, 4) + {"low": -3, "medium": 2,
                                                 "high": 8}.get(kw["competition"], 2)
                low, high = max(5.0, mid * 0.6), mid * 1.5
            position = 0.25 + 0.5 * _hash_frac("cpc:" + seed) \
                + _COMPETITION.get(kw["competition"], 0.0) \
                - (strength_score - 50) / 250 \
                - (0.05 if landing["headline_match"] == "good" else 0.0)
            cpc = low + (high - low) * _clamp(position, 0.05, 0.95)
            cpc = _clamp(cpc * bidding_cpc * network_cpc, low, high) \
                if network_cpc == 1.0 else cpc * bidding_cpc * network_cpc
            # Quality Score: higher QS pays less for the same position.
            qs, qs_components = _quality_score(kw, group, landing)
            cpc *= 1 + (7 - qs) * 0.045
            if bidding == "manual_cpc":
                bid = kw["max_cpc"] or max_cpc_default or (low + high) / 2
                market_mid = (low + high) / 2
                # Low bid loses auctions (much less volume, budget
                # underspends); high bid wins more volume but pays closer
                # to the bid. When the budget binds, higher CPC then
                # trades clicks for position, as in a real account.
                impressions *= _clamp(
                    0.9 * (bid / market_mid) ** 1.5, 0.04, 1.7)
                clicks = impressions * ctr
                cpc = min(bid, cpc + max(0.0, bid - cpc) * 0.25)
                cpc = max(1.0, cpc)
            kw["quality_score"] = qs
            kw["qs_components"] = qs_components

            words = set(re.findall(r"[a-z]+", kw["text"].lower()))
            intent = 1.3 if words & _BUY_INTENT else 1.0
            if words & _WEAK_INTENT:
                intent = 0.3
            if bidding == "maximize_value":
                intent *= 1.2 if words & _BUY_INTENT else 0.8
            conv_rate = base_conv_rate * _MATCH_CONV[kw["match_type"]] \
                * landing_conv * bidding_conv * network_conv * intent \
                * conversion_factor * audience_conv \
                * (0.85 + 0.3 * _hash_frac("conv:" + seed))
            if not tracking_enabled:
                conv_rate *= 0.35  # unmeasured / unoptimised conversions
            conv_rate = _clamp(conv_rate, 0.0, 0.25)
            simulated.append({
                "ad_group": group["name"], "keyword": kw["text"],
                "match_type": kw["match_type"],
                "impressions": impressions, "clicks": clicks, "cpc": cpc,
                "cost": clicks * cpc, "conversions": clicks * conv_rate,
                "quality_score": qs, "qs_components": qs_components,
                "max_cpc": kw["max_cpc"] or None,
            })

    asset_strength = None
    asset_strength_score = None
    if is_pmax:
        ag = pmax_asset_group
        asset_strength_score = int(_clamp(round(
            min(len(ag["headlines"]), 15) / 15 * 30
            + min(len(ag["descriptions"]), 5) / 5 * 20
            + min(len(ag["images"]), 10) / 10 * 25
            + (5 if ag["logo_text"] else 0)
            + (5 if ag["business_name"] else 0)
            + (5 if ag["final_url"] else 0)
            + min(len(pmax_signals), 4) / 4 * 10), 0, 100))
        asset_strength = ("excellent" if asset_strength_score >= 85
                          else "good" if asset_strength_score >= 65
                          else "average" if asset_strength_score >= 40
                          else "poor")
        ad_groups[0]["ad_strength_score"] = asset_strength_score
        ad_groups[0]["ad_strength"] = asset_strength.capitalize()
        # Channel mix: share of impressions, CTR, CPC (INR), conv rate.
        channels = [
            ("Search", 0.28, 0.045, 28.0, 0.020),
            ("YouTube", 0.22, 0.008, 12.0, 0.004),
            ("Display", 0.20, 0.006, 8.0, 0.003),
            ("Discover", 0.15, 0.012, 15.0, 0.008),
            ("Gmail", 0.08, 0.010, 10.0, 0.006),
            ("Maps", 0.07, 0.030, 18.0, 0.025),
        ]
        strength_factor = 0.55 + asset_strength_score / 100.0
        signal_factor = 1 + min(len(pmax_signals), 4) * 0.04
        # Stronger asset groups can spend past the budget (then capped);
        # weak ones underspend because the system cannot build good ads.
        potential = budget_30d * (0.55 + 0.95 * asset_strength_score / 100.0) \
            * bidding_volume * audience_impr * schedule_impr
        blended = sum(share * ctr * cpc for _, share, ctr, cpc, _ in channels)
        total_impr = potential / blended if blended else 0.0
        for channel, share, ch_ctr, ch_cpc, ch_conv in channels:
            jitter = 0.9 + 0.2 * _hash_frac("pmax:" + channel + ":"
                                             + (campaign.get("name") or ""))
            impressions = total_impr * share * location_factor * jitter
            ctr = _clamp(ch_ctr * strength_factor * audience_ctr
                         * schedule_ctr, 0.0005, 0.12)
            clicks = impressions * ctr
            cpc = ch_cpc * bidding_cpc * (1.1 - asset_strength_score / 500.0)
            conv_rate = _clamp(
                base_conv_rate / 0.016 * ch_conv * landing_conv
                * bidding_conv * conversion_factor * audience_conv
                * signal_factor * (0.7 + asset_strength_score / 200.0),
                0.0, 0.25)
            if not tracking_enabled:
                conv_rate *= 0.35
            simulated.append({
                "ad_group": "Asset group 1", "keyword": channel,
                "match_type": "pmax", "channel": channel,
                "impressions": impressions, "clicks": clicks, "cpc": cpc,
                "cost": clicks * cpc, "conversions": clicks * conv_rate,
                "quality_score": None, "qs_components": None,
                "max_cpc": None,
            })

    potential_cost = sum(r["cost"] for r in simulated)
    scale = min(1.0, budget_30d / potential_cost) if potential_cost > 0 else 0.0
    result_rows = []
    for row in simulated:
        impressions = int(round(row["impressions"] * scale))
        clicks = min(impressions, int(round(row["clicks"] * scale)))
        cost = round(clicks * row["cpc"], 2)
        conversions = round(row["conversions"] * scale, 2)
        ctr_pct = round(100 * clicks / impressions, 2) if impressions else 0.0
        result_rows.append({
            "ad_group": row["ad_group"], "keyword": row["keyword"],
            "match_type": row["match_type"], "impressions": impressions,
            "clicks": clicks, "ctr_pct": ctr_pct,
            "avg_cpc_inr": round(cost / clicks, 2) if clicks else round(row["cpc"], 2),
            "cost_inr": cost, "conversions": conversions,
            "quality_score": row.get("quality_score"),
            "qs_components": row.get("qs_components"),
            "max_cpc": row.get("max_cpc"),
            "channel": row.get("channel"),
        })
    if not is_pmax:
        # Volume throttling (tight target ROAS/CPA, targeting audiences,
        # restricted schedule) underspends the budget instead of being
        # compensated by the budget cap.
        volume_factor = min(1.0, bidding_volume * audience_impr
                            * schedule_impr)
        if volume_factor < 1.0:
            for row in result_rows:
                row["impressions"] = int(round(row["impressions"] * volume_factor))
                row["clicks"] = min(row["impressions"],
                                    int(round(row["clicks"] * volume_factor)))
                row["cost_inr"] = round(row["cost_inr"] * volume_factor, 2)
                row["conversions"] = round(row["conversions"] * volume_factor, 2)
                row["ctr_pct"] = round(100 * row["clicks"] / row["impressions"], 2) \
                    if row["impressions"] else 0.0
    # Rounding clicks up can nudge cost a few rupees over the cap: trim the
    # largest row so total cost never exceeds the 30-day budget.
    excess = round(sum(r["cost_inr"] for r in result_rows) - budget_30d, 2)
    if excess > 0 and result_rows:
        biggest = max(result_rows, key=lambda r: r["cost_inr"])
        biggest["cost_inr"] = round(max(0.0, biggest["cost_inr"] - excess), 2)
        if biggest["clicks"]:
            biggest["avg_cpc_inr"] = round(biggest["cost_inr"] / biggest["clicks"], 2)

    impressions_total = sum(r["impressions"] for r in result_rows)
    clicks_total = sum(r["clicks"] for r in result_rows)
    cost_total = round(sum(r["cost_inr"] for r in result_rows), 2)
    conversions_total = round(sum(r["conversions"] for r in result_rows), 2)
    if is_pmax:
        keyword_results = []
        channel_breakdown = [{
            "channel": r["channel"], "impressions": r["impressions"],
            "clicks": r["clicks"], "ctr": r["ctr_pct"],
            "ctr_pct": r["ctr_pct"], "cost": r["cost_inr"],
            "cost_inr": r["cost_inr"], "conversions": r["conversions"],
        } for r in result_rows]
    else:
        keyword_results = [{k: v for k, v in r.items() if k != "channel"}
                           for r in result_rows]
        channel_breakdown = []
    avg_cpc = round(cost_total / clicks_total, 2) if clicks_total else 0.0
    revenue = round(AOV_INR * conversions_total, 2) if conversion == "purchase" else 0.0

    ad_group_results = []
    for group in ad_groups:
        rows = [r for r in result_rows if r["ad_group"] == group["name"]]
        g_impr = sum(r["impressions"] for r in rows)
        g_clicks = sum(r["clicks"] for r in rows)
        g_cost = round(sum(r["cost_inr"] for r in rows), 2)
        g_conv = round(sum(r["conversions"] for r in rows), 2)
        ad_group_results.append({
            "name": group["name"], "impressions": g_impr, "clicks": g_clicks,
            "ctr_pct": round(100 * g_clicks / g_impr, 2) if g_impr else 0.0,
            "avg_cpc_inr": round(g_cost / g_clicks, 2) if g_clicks else 0.0,
            "cost_inr": g_cost, "conversions": g_conv,
            "cpa_inr": round(g_cost / g_conv, 2) if g_conv else None,
            "ad_strength": group["ad_strength"],
            "ad_strength_score": group["ad_strength_score"],
        })

    # 30-day series: deterministic daily weights, sums exactly to totals.
    seed_base = campaign.get("name") or ",".join(k["text"] for k in all_keywords)
    weights = []
    for day in range(1, 31):
        w = 0.8 + 0.4 * _hash_frac(f"day:{seed_base}:{day}")
        if day % 7 in (0, 6):  # weekend shopping bump
            w *= 1.12
        weights.append(w)
    weight_sum = sum(weights)
    weights = [w / weight_sum for w in weights]
    daily_impr = _allocate_int(impressions_total, weights)
    daily_clicks = _allocate_int(clicks_total, weights)
    daily_cost = _allocate_money(cost_total, weights)
    daily_conv = _allocate_money(conversions_total, weights)
    daily_series = [{
        "day": day + 1, "impressions": daily_impr[day],
        "clicks": min(daily_clicks[day], daily_impr[day]) if daily_impr[day] else daily_clicks[day],
        "cost_inr": daily_cost[day], "conversions": daily_conv[day],
    } for day in range(30)]

    # --------------------------------------------------------------- rubric
    match_types = [k["match_type"] for k in all_keywords]
    feedback = []

    structure = 0
    if str(_pick(sources, "name") or "").strip():
        structure += 3
    else:
        feedback.append("campaign.name: give the campaign a clear name.")
    structure += 2  # objective always resolves to a valid value
    if network == "search" or is_pmax:
        structure += 3
    elif network:
        structure += 1
        feedback.append("campaign.network: search network fits purchase intent best here.")
    else:
        feedback.append("campaign.network: choose a network (search recommended).")
    if locations:
        structure += 3
    else:
        feedback.append("campaign.locations: target at least one location.")
    if str(_pick(sources, "language") or "").strip():
        structure += 2
    else:
        feedback.append("campaign.language: select the ad language.")
    structure += 1 if ad_groups else 0
    structure += 1 if len(ad_groups) >= 2 or is_pmax else 0
    if len(ad_groups) < 2 and not is_pmax:
        feedback.append("ad_groups: split keywords into themed ad groups (2+).")

    kw_texts = [k["text"].lower() for k in all_keywords]
    count = len(all_keywords)
    keywords_score = (7 if 5 <= count <= 20 else 5 if count >= 3
                      else 3 if count >= 1 else 0)
    if count < 5 and not is_pmax:
        feedback.append("keywords: use 5-20 relevant keywords.")
    elif count > 20:
        feedback.append("keywords: too many keywords; keep 5-20 focused terms.")
    relevant = sum(1 for k in all_keywords if k["theme"] or
                   set(re.findall(r"[a-z]+", k["text"].lower())) & _CLOTHING_WORDS)
    keywords_score += round(4 * relevant / count) if count else 0
    if count and relevant < count:
        feedback.append("keywords: some keywords are not relevant to the clothing store.")
    long_tail = sum(1 for k in all_keywords if len(k["text"].split()) >= 2)
    keywords_score += round(2 * long_tail / count) if count else 0
    themes = {k["theme"] for k in all_keywords if k["theme"]}
    keywords_score += 2 if len(themes) >= 2 else 1 if themes else 0
    if len(set(kw_texts)) < len(kw_texts):
        keywords_score -= 2
        feedback.append("keywords: remove duplicate keywords.")

    match_score = 0
    if len(set(match_types)) >= 2:
        match_score += 3
    elif match_types:
        feedback.append("keywords.match_type: mix match types instead of using only one.")
    if any(m in ("exact", "phrase") for m in match_types):
        match_score += 2
    broad_share = match_types.count("broad") / count if count else 0
    if count and broad_share <= 0.6:
        match_score += 2
    elif count:
        feedback.append("keywords.match_type: broad match dominates; add exact/phrase terms.")
    if negatives:
        match_score += 3
    elif not is_pmax:
        feedback.append("negatives: add negative keywords (e.g. free, jobs, wholesale).")

    ad_copy_parts = []
    for group in ad_groups:
        ad, headlines = group["ad"], group["ad"]["headlines"]
        part = (7 if len(headlines) >= 10 else 6 if len(headlines) >= 8
                else 5 if len(headlines) >= 5 else 3 if len(headlines) >= 3
                else 1 if headlines else 0)
        if headlines:
            part += round(3 * len({h.lower() for h in headlines}) / len(headlines))
        part += (3 if len(ad["descriptions"]) >= 4 else 2 if len(ad["descriptions"]) >= 2
                 else 1 if ad["descriptions"] else 0)
        kw_words = {w for k in group["keywords"]
                    for w in re.findall(r"[a-z]+", k["text"].lower())
                    if w in _CLOTHING_WORDS}
        if kw_words and any(w in h.lower() for h in headlines for w in kw_words):
            part += 4
        part += 2 if ad["final_url"] else 0
        part += 1 if (ad["path1"] or ad["path2"]) else 0
        ad_copy_parts.append(part)
    ad_copy = round(sum(ad_copy_parts) / len(ad_copy_parts)) if ad_copy_parts else 0
    if total_headlines < 5 * max(len(ad_groups), 1):
        feedback.append("ad.headlines: write at least 5 headlines per ad group (10+ is stronger).")
    if not any(g["ad"]["descriptions"] for g in ad_groups):
        feedback.append("ad.descriptions: add at least 2 descriptions per ad group.")
    if not any(g["ad"]["final_url"] for g in ad_groups):
        feedback.append("ad.final_url: set the landing page URL.")

    assets_score = (4 if len(assets["sitelinks"]) >= 4 else len(assets["sitelinks"]))
    assets_score += (3 if len(assets["callouts"]) >= 4
                     else round(3 * len(assets["callouts"]) / 4))
    assets_score += 3 if assets["snippets"] else 0
    # Extra asset types (image/call/price/promotion) earn partial credit.
    assets_score = min(10, assets_score + _extra_asset_count(extra_assets))
    if assets_score < 10 and not is_pmax:
        feedback.append("assets: add 4+ sitelinks, 4+ callouts and a structured snippet.")

    if is_pmax:
        # Same rubric keys/maxima; scores come from the asset group and
        # audience signals instead of keywords/match types.
        ag = pmax_asset_group
        keywords_score = (7 if len(pmax_signals) >= 3
                          else 4 if pmax_signals else 0)
        keywords_score += 4 if audiences else 2 if pmax_signals else 0
        keywords_score += 2 if len(pmax_signals) >= 2 else 0
        keywords_score += 2 if locations else 0
        if not pmax_signals:
            feedback.append("pmax.audience_signals: add audience signals to guide the system.")
        match_score = (4 if len(ag["images"]) >= 4 else len(ag["images"]))
        match_score += 3 if len(ag["headlines"]) >= 5 else len(ag["headlines"])
        match_score += 3 if ag["logo_text"] and ag["business_name"] else \
            1 if (ag["logo_text"] or ag["business_name"]) else 0
        if len(ag["images"]) < 4:
            feedback.append("pmax.asset_group.images: add at least 4 images.")
        ad_copy = (7 if len(ag["headlines"]) >= 10
                   else 5 if len(ag["headlines"]) >= 5
                   else 3 if len(ag["headlines"]) >= 3
                   else 1 if ag["headlines"] else 0)
        ad_copy += (4 if len(ag["descriptions"]) >= 4
                    else 2 if len(ag["descriptions"]) >= 2
                    else 1 if ag["descriptions"] else 0)
        ad_copy += 4 if ag["business_name"] else 0
        ad_copy += 3 if ag["final_url"] else 0
        ad_copy += 2 if ag["logo_text"] else 0
        assets_score = min(10, (4 if len(ag["images"]) >= 4 else len(ag["images"]))
                           + (3 if ag["logo_text"] else 0)
                           + (3 if ag["business_name"] else 0)
                           + _extra_asset_count(extra_assets))
        if assets_score < 10:
            feedback.append("pmax.asset_group: add images, logo text and business name.")

    budget_score = 0
    if budget_30d <= BUDGET_CAP_INR_30D:
        budget_score += 4
    else:
        feedback.append("campaign.daily_budget_inr: 30-day budget exceeds the Rs.20,000 cap.")
    if daily_budget >= 300:
        budget_score += 2
    elif daily_budget > 0:
        budget_score += 1
        feedback.append("campaign.daily_budget_inr: budget is very low for learning volume.")
    else:
        feedback.append("campaign.daily_budget_inr: set a daily budget.")
    if bidding in _SMART_BIDDING:
        budget_score += 2 if tracking_enabled else 0
        if not tracking_enabled:
            feedback.append("campaign.bidding: conversion bidding needs tracking enabled.")
    elif bidding == "manual_cpc":
        budget_score += 1
        feedback.append("campaign.bidding: manual CPC gives control but no "
                        "auction-time optimisation; smart bidding usually wins for sales.")
    else:
        budget_score += 1 if objective == "traffic" else 2
    if bidding == "target_cpa":
        if 300 <= target_cpa <= 1500:
            budget_score += 2
        elif target_cpa > 0:
            budget_score += 1
            feedback.append("campaign.target_cpa_inr: target CPA looks unrealistic for a Rs.1,499 product.")
        else:
            feedback.append("campaign.target_cpa_inr: set a target CPA for target-CPA bidding.")
    elif bidding == "target_roas":
        if 150 <= target_roas_percent <= 600:
            budget_score += 2
        elif target_roas_percent > 0:
            budget_score += 1
            feedback.append("settings.target_roas_percent: target ROAS looks unrealistic (150-600% fits this store).")
        else:
            feedback.append("settings.target_roas_percent: set a target ROAS for target-ROAS bidding.")
    elif bidding == "manual_cpc":
        if max_cpc_default > 0 or any(k["max_cpc"] for k in all_keywords):
            budget_score += 2
        else:
            budget_score += 1
            feedback.append("settings.max_cpc: set a max CPC bid for manual CPC bidding.")
    else:
        budget_score += 2
    if conversion_issues:
        feedback.append("conversion_actions: " + conversion_issues[0] + ".")

    landing_points = {"good": 1.0, "average": 0.6, "poor": 0.25, "": 0.0}
    landing_score = round(12 * sum(landing_points[landing[f]]
                                   for f in SCENARIO["landing_factors"]) / 5)
    weak_landing = [f for f in SCENARIO["landing_factors"]
                    if landing[f] in ("poor", "")]
    if weak_landing:
        feedback.append("landing: improve " + ", ".join(weak_landing) +
                        " on the landing page.")
    tracking_score = 8 if tracking_enabled else 0
    if not tracking_enabled:
        feedback.append("tracking_enabled: enable conversion tracking to measure purchases.")

    rubric = [
        {"key": "structure", "label": "Campaign structure",
         "score": int(_clamp(structure, 0, 15)), "max": 15,
         "feedback": "Name, objective, network, locations, language and themed ad groups."},
        {"key": "keywords",
         "label": "Audience signals" if is_pmax else "Keywords",
         "score": int(_clamp(keywords_score, 0, 15)), "max": 15,
         "feedback": "Audience signals and locations guide Performance Max."
                     if is_pmax else
                     "5-20 relevant, non-duplicate, mostly long-tail keywords."},
        {"key": "match_types",
         "label": "Asset variety" if is_pmax else "Match types & negatives",
         "score": int(_clamp(match_score, 0, 10)), "max": 10,
         "feedback": "Images, headlines, logo and business name build every ad format."
                     if is_pmax else
                     "Mix exact/phrase/broad and add negative keywords."},
        {"key": "ad_copy", "label": "Ad copy",
         "score": int(_clamp(ad_copy, 0, 20)), "max": 20,
         "feedback": "Many unique headlines with the keyword, descriptions, URL and paths."},
        {"key": "assets", "label": "Assets",
         "score": int(_clamp(assets_score, 0, 10)), "max": 10,
         "feedback": "Sitelinks, callouts and structured snippets enlarge the ad."},
        {"key": "budget", "label": "Budget & bidding",
         "score": int(_clamp(budget_score, 0, 10)), "max": 10,
         "feedback": "Stay within the Rs.20,000/30-day cap with a fitting bidding strategy."},
        {"key": "landing", "label": "Landing page",
         "score": int(_clamp(landing_score, 0, 12)), "max": 12,
         "feedback": "Headline match, CTA, trust, mobile and speed drive conversions."},
        {"key": "tracking", "label": "Conversion tracking",
         "score": int(tracking_score), "max": 8,
         "feedback": "Tracking must be on to measure and optimise purchases."},
    ]
    quality = sum(r["score"] for r in rubric)
    weakest = min(rubric, key=lambda r: r["score"] / r["max"])

    # ----------------------------------------------------- critical failures
    critical_details = []

    def fail(code, message, field):
        critical_details.append({"code": code, "message": message, "field": field})

    if budget_30d > BUDGET_CAP_INR_30D:
        fail("budget_over_cap",
             "30-day budget exceeds the Rs.20,000 scenario cap.",
             "campaign.daily_budget_inr")
    if not all_keywords and not is_pmax:
        fail("no_keywords", "Add at least one keyword.", "ad_groups.keywords")
    if not tracking_enabled and (conversion == "purchase"
                                  or objective in ("sales", "leads")):
        fail("tracking_disabled",
             "Conversion tracking is off, so purchases cannot be measured.",
             "tracking_enabled")
    if total_headlines == 0:
        fail("no_headlines",
             "Add headlines to the asset group." if is_pmax
             else "Write ad headlines for every ad group.",
             "pmax.asset_group.headlines" if is_pmax
             else "ad_groups.ad.headlines")
    elif mode == "independent" and any(
            len(g["ad"]["headlines"]) < 3 for g in ad_groups):
        fail("insufficient_headlines",
             "Independent mode needs at least 3 headlines per ad group.",
             "pmax.asset_group.headlines" if is_pmax
             else "ad_groups.ad.headlines")
    if nested and not is_pmax and not landing_selected:
        fail("landing_not_selected",
             "Select the landing page quality for every factor.", "landing")
    if all_keywords and all(m == "broad" for m in match_types) and not negatives:
        fail("broad_only_no_negatives",
             "All keywords are broad match with no negatives to control waste.",
             "negatives")
    critical = [d["code"] for d in critical_details]

    # ------------------------------------------- extended console reporting
    policy_texts = []
    for gi, group in enumerate(ad_groups):
        base = "pmax.asset_group" if is_pmax else f"ad_groups[{gi}].ad"
        policy_texts += [(f"{base}.headlines[{i}]", h)
                         for i, h in enumerate(group["ad"]["headlines"])]
        policy_texts += [(f"{base}.descriptions[{i}]", d)
                         for i, d in enumerate(group["ad"]["descriptions"])]
    if extra_assets["promotion_asset"]["enabled"]:
        policy_texts.append(("assets.promotion_asset.text",
                             extra_assets["promotion_asset"]["text"]))
    policy_issues = _policy_issues(policy_texts)
    if policy_issues:
        feedback.append("policy: fix simulated policy issues in the flagged ad text.")

    avg_qs = (sum(r["quality_score"] for r in keyword_results
                  if r["quality_score"]) / len(keyword_results)
              if keyword_results else 7.0)
    lost_is_budget = round(_clamp((1 - scale) * 45, 0, 70), 1) \
        if potential_cost > 0 else 0.0
    if scale >= 1.0:
        lost_is_budget = round(2 + 4 * _hash_frac("lostbudget:" + str(seed_base)), 1)
    rank_base = (asset_strength_score if is_pmax
                 else sum(g["ad_strength_score"] for g in ad_groups)
                 / max(len(ad_groups), 1))
    lost_is_rank = round(_clamp(
        42 - rank_base * 0.32 - (avg_qs - 5) * 2.2
        + (6 if bidding == "manual_cpc" else 0), 3, 70), 1)
    impression_share = round(_clamp(
        100 - lost_is_budget - lost_is_rank, 2, 97), 1)
    # Keep the three numbers summing to 100 for teaching clarity.
    lost_is_rank = round(100 - impression_share - lost_is_budget, 1)
    if lost_is_rank < 0:
        lost_is_budget = round(100 - impression_share, 1)
        lost_is_rank = 0.0

    search_terms = [] if is_pmax else _search_terms(keyword_results, negatives)
    device_segments = _device_segments(
        {"impressions": impressions_total, "clicks": clicks_total,
         "cost_inr": cost_total, "conversions": conversions_total}, devices)
    auction_insights = _auction_insights(impression_share, str(seed_base))

    min_headlines = min((len(g["ad"]["headlines"]) for g in ad_groups),
                        default=0)
    min_descriptions = min((len(g["ad"]["descriptions"]) for g in ad_groups),
                           default=0)
    optimisation_score, recommendations = _recommendations({
        "tracking_enabled": tracking_enabled,
        "conversion_issues": conversion_issues,
        "policy_issues": policy_issues,
        "min_headlines": min_headlines,
        "min_descriptions": min_descriptions,
        "campaign_type": campaign_type,
        "negative_count": len(negatives),
        "broad_share": broad_share,
        "exact_share": match_types.count("exact") / count if count else 0,
        "keyword_count": count,
        "sitelink_count": len(assets["sitelinks"]),
        "extra_asset_types": _extra_asset_count(extra_assets),
        "has_audiences": bool(audiences) or bool(pmax_signals),
        "landing_weak": [f for f in SCENARIO["landing_factors"]
                         if landing[f] == "poor"],
        "lost_is_budget": lost_is_budget,
        "bidding": bidding, "objective": objective,
        "pmax_images": len(pmax_asset_group["images"]),
    })

    if bidding in _SMART_BIDDING:
        learning_status = {
            "status": "learning",
            "message": ("Smart bidding is learning from early conversion data. "
                        "Avoid big changes until about 30 conversions in "
                        "30 days; judge results after the learning period."),
        }
    elif bidding == "manual_cpc":
        learning_status = {
            "status": "eligible",
            "message": ("Manual CPC has no learning period: your bids apply "
                        "immediately, and you own every adjustment."),
        }
    else:
        learning_status = {
            "status": "eligible",
            "message": ("Click-based bidding settles quickly; switch to "
                        "conversion bidding once tracking data builds up."),
        }

    return {
        # legacy flat fields (kept for backward compatibility)
        "label": LABEL,
        "spend_30d_inr": cost_total,
        "quality_score": quality,
        "cpc_inr": avg_cpc,
        "clicks": clicks_total,
        "orders": int(round(conversions_total)),
        "revenue_inr": revenue,
        "cpa_inr": round(cost_total / conversions_total, 2) if conversions_total else None,
        "critical_failures": critical,
        "mastery_eligible": quality >= 70 and not critical,
        # extended simulated report
        "simulator_name": "AdLab Simulator",
        "mode": mode,
        "objective": objective,
        "campaign_type": campaign_type,
        "bidding_strategy": bidding,
        "impressions": impressions_total,
        "ctr_pct": round(100 * clicks_total / impressions_total, 2)
                   if impressions_total else 0.0,
        "avg_cpc_inr": avg_cpc,
        "cost_inr": cost_total,
        "budget_30d_inr": round(budget_30d, 2),
        "conversions": conversions_total,
        "conv_rate_pct": round(100 * conversions_total / clicks_total, 2)
                         if clicks_total else 0.0,
        "roas": round(revenue / cost_total, 2) if cost_total else 0.0,
        "daily_series": daily_series,
        "ad_group_results": ad_group_results,
        "keyword_results": keyword_results,
        "rubric": rubric,
        "critical_failure_details": critical_details,
        "weak_skill": weakest["label"],
        "weak_skill_key": weakest["key"],
        "feedback": feedback,
        # extended console reporting (deterministic, simulated)
        "optimisation_score": optimisation_score,
        "recommendations": recommendations,
        "search_terms": search_terms,
        "device_segments": device_segments,
        "channel_breakdown": channel_breakdown,
        "asset_strength": asset_strength,
        "asset_strength_score": asset_strength_score,
        "policy_issues": policy_issues,
        "impression_share": impression_share,
        "lost_is_budget": lost_is_budget,
        "lost_is_rank": lost_is_rank,
        "auction_insights": auction_insights,
        "learning_status": learning_status,
    }


# Own-branding alias; run_google_ads stays as the legacy import name.
run_adlab_simulation = run_google_ads
