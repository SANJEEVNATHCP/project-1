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
    "networks": ["search", "search_partners", "search_and_display"],
    "bidding_strategies": ["maximize_clicks", "maximize_conversions", "target_cpa"],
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
        }
    else:
        kw = {"text": str(raw).strip(), "match_type": "broad",
              "monthly_searches": 0, "competition": "",
              "cpc_low_inr": 0, "cpc_high_inr": 0}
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
    daily_budget = max(0.0, _num(
        campaign.get("daily_budget_inr", inputs.get("daily_budget_inr")), 650))
    budget_30d = daily_budget * 30
    network = str(campaign.get("network") or "").strip().lower()
    locations = _text_list(campaign.get("locations"))
    radius_km = _num(campaign.get("radius_km"), 0)
    bidding = str(campaign.get("bidding") or "maximize_clicks").strip().lower()
    if bidding not in ("maximize_clicks", "maximize_conversions", "target_cpa"):
        bidding = "maximize_clicks"
    target_cpa = _num(campaign.get("target_cpa_inr"), 0)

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

    negatives = _text_list(inputs.get("negatives"))
    assets_in = inputs.get("assets") if isinstance(inputs.get("assets"), dict) else {}
    assets = {k: _text_list(assets_in.get(k))
              for k in ("sitelinks", "callouts", "snippets")}
    asset_count = sum(len(v) for v in assets.values())

    landing_in = inputs.get("landing") if isinstance(inputs.get("landing"), dict) else {}
    landing = {}
    for factor in SCENARIO["landing_factors"]:
        value = str(landing_in.get(factor) or "").strip().lower()
        landing[factor] = value if value in ("good", "average", "poor") else ""
    if not nested and not any(landing.values()):
        landing = {f: "average" for f in landing}
    tracking = inputs.get("tracking_enabled")
    tracking_enabled = bool(tracking) if tracking is not None else not nested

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
        + min(len(assets["snippets"]), 2) * 0.01

    bidding_cpc, bidding_conv, bidding_volume = 1.0, 1.0, 1.0
    if bidding == "maximize_clicks":
        bidding_cpc, bidding_conv = 0.85, 0.9
    elif bidding == "maximize_conversions":
        bidding_cpc, bidding_conv = 1.15, 1.25
        if not tracking_enabled:
            bidding_conv = 0.7  # nothing to optimise towards
    elif bidding == "target_cpa":
        bidding_cpc, bidding_conv = 1.05, 1.15
        if not tracking_enabled:
            bidding_conv = 0.7
        if 0 < target_cpa < 300:
            bidding_volume = 0.6  # target too tight: system throttles volume
        elif target_cpa >= 1500:
            bidding_cpc = 1.2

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
            impressions = searches * _MATCH_REACH[kw["match_type"]] \
                * location_factor * network_impr * bidding_volume
            if negatives and kw["match_type"] == "broad":
                impressions *= 0.92  # waste filtered out
            ctr = _MATCH_CTR[kw["match_type"]] * strength_ctr \
                * headline_match_ctr * asset_ctr * network_ctr \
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

            words = set(re.findall(r"[a-z]+", kw["text"].lower()))
            intent = 1.3 if words & _BUY_INTENT else 1.0
            if words & _WEAK_INTENT:
                intent = 0.3
            conv_rate = base_conv_rate * _MATCH_CONV[kw["match_type"]] \
                * landing_conv * bidding_conv * network_conv * intent \
                * (0.85 + 0.3 * _hash_frac("conv:" + seed))
            if not tracking_enabled:
                conv_rate *= 0.35  # unmeasured / unoptimised conversions
            conv_rate = _clamp(conv_rate, 0.0, 0.25)
            simulated.append({
                "ad_group": group["name"], "keyword": kw["text"],
                "match_type": kw["match_type"],
                "impressions": impressions, "clicks": clicks, "cpc": cpc,
                "cost": clicks * cpc, "conversions": clicks * conv_rate,
            })

    potential_cost = sum(r["cost"] for r in simulated)
    scale = min(1.0, budget_30d / potential_cost) if potential_cost > 0 else 0.0
    keyword_results = []
    for row in simulated:
        impressions = int(round(row["impressions"] * scale))
        clicks = min(impressions, int(round(row["clicks"] * scale)))
        cost = round(clicks * row["cpc"], 2)
        conversions = round(row["conversions"] * scale, 2)
        keyword_results.append({
            "ad_group": row["ad_group"], "keyword": row["keyword"],
            "match_type": row["match_type"], "impressions": impressions,
            "clicks": clicks,
            "ctr_pct": round(100 * clicks / impressions, 2) if impressions else 0.0,
            "avg_cpc_inr": round(cost / clicks, 2) if clicks else round(row["cpc"], 2),
            "cost_inr": cost, "conversions": conversions,
        })
    # Rounding clicks up can nudge cost a few rupees over the cap: trim the
    # largest row so total cost never exceeds the 30-day budget.
    excess = round(sum(r["cost_inr"] for r in keyword_results) - budget_30d, 2)
    if excess > 0 and keyword_results:
        biggest = max(keyword_results, key=lambda r: r["cost_inr"])
        biggest["cost_inr"] = round(max(0.0, biggest["cost_inr"] - excess), 2)
        if biggest["clicks"]:
            biggest["avg_cpc_inr"] = round(biggest["cost_inr"] / biggest["clicks"], 2)

    impressions_total = sum(r["impressions"] for r in keyword_results)
    clicks_total = sum(r["clicks"] for r in keyword_results)
    cost_total = round(sum(r["cost_inr"] for r in keyword_results), 2)
    conversions_total = round(sum(r["conversions"] for r in keyword_results), 2)
    avg_cpc = round(cost_total / clicks_total, 2) if clicks_total else 0.0
    revenue = round(AOV_INR * conversions_total, 2) if conversion == "purchase" else 0.0

    ad_group_results = []
    for group in ad_groups:
        rows = [r for r in keyword_results if r["ad_group"] == group["name"]]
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
    if str(campaign.get("name") or "").strip():
        structure += 3
    else:
        feedback.append("campaign.name: give the campaign a clear name.")
    structure += 2  # objective always resolves to a valid value
    if network == "search":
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
    if str(campaign.get("language") or "").strip():
        structure += 2
    else:
        feedback.append("campaign.language: select the ad language.")
    structure += 1 if ad_groups else 0
    structure += 1 if len(ad_groups) >= 2 else 0
    if len(ad_groups) < 2:
        feedback.append("ad_groups: split keywords into themed ad groups (2+).")

    kw_texts = [k["text"].lower() for k in all_keywords]
    count = len(all_keywords)
    keywords_score = (7 if 5 <= count <= 20 else 5 if count >= 3
                      else 3 if count >= 1 else 0)
    if count < 5:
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
    else:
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
    if assets_score < 10:
        feedback.append("assets: add 4+ sitelinks, 4+ callouts and a structured snippet.")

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
    if bidding in ("maximize_conversions", "target_cpa"):
        budget_score += 2 if tracking_enabled else 0
        if not tracking_enabled:
            feedback.append("campaign.bidding: conversion bidding needs tracking enabled.")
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
    else:
        budget_score += 2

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
        {"key": "keywords", "label": "Keywords",
         "score": int(_clamp(keywords_score, 0, 15)), "max": 15,
         "feedback": "5-20 relevant, non-duplicate, mostly long-tail keywords."},
        {"key": "match_types", "label": "Match types & negatives",
         "score": int(_clamp(match_score, 0, 10)), "max": 10,
         "feedback": "Mix exact/phrase/broad and add negative keywords."},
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
    if not all_keywords:
        fail("no_keywords", "Add at least one keyword.", "ad_groups.keywords")
    if not tracking_enabled and (conversion == "purchase"
                                  or objective in ("sales", "leads")):
        fail("tracking_disabled",
             "Conversion tracking is off, so purchases cannot be measured.",
             "tracking_enabled")
    if total_headlines == 0:
        fail("no_headlines", "Write ad headlines for every ad group.",
             "ad_groups.ad.headlines")
    elif mode == "independent" and any(
            len(g["ad"]["headlines"]) < 3 for g in ad_groups):
        fail("insufficient_headlines",
             "Independent mode needs at least 3 headlines per ad group.",
             "ad_groups.ad.headlines")
    if nested and not any(landing.values()):
        fail("landing_not_selected",
             "Select the landing page quality for every factor.", "landing")
    if all_keywords and all(m == "broad" for m in match_types) and not negatives:
        fail("broad_only_no_negatives",
             "All keywords are broad match with no negatives to control waste.",
             "negatives")
    critical = [d["code"] for d in critical_details]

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
    }


# Own-branding alias; run_google_ads stays as the legacy import name.
run_adlab_simulation = run_google_ads
