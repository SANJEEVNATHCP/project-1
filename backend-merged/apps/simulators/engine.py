"""Deterministic Google Ads simulator — pure function, no I/O, no randomness.
Same inputs always give same outputs (golden-test friendly). Simulated data only."""

SCENARIO = {
    "label": "SIMULATED educational data — not a real Google Ads account",
    "business": "Fictional clothing brand",
    "budget_inr_30d": 20000, "conversion": "purchase", "aov_inr": 1499,
}

def run_google_ads(inputs):
    daily_budget = max(0, float(inputs.get("daily_budget_inr", 650)))
    keywords = inputs.get("keywords") or []
    headlines = inputs.get("headlines") or []
    negatives = inputs.get("negatives") or []
    match_types = {k.get("match_type") for k in keywords if isinstance(k, dict)}
    spend_30d = daily_budget * 30
    # Quality score from checkable structure signals only.
    quality = 0
    quality += 25 if 3 <= len(keywords) <= 20 else (10 if keywords else 0)
    quality += 20 if len(match_types) >= 2 else 0
    quality += 20 if len(headlines) >= 5 else (10 if headlines else 0)
    quality += 15 if negatives else 0
    quality += 20 if spend_30d <= SCENARIO["budget_inr_30d"] else 0
    cpc = round(30 - (quality / 100) * 18, 2)          # ₹12–₹30, better quality = cheaper
    clicks = int(spend_30d // cpc) if cpc else 0
    conv_rate = 0.008 + (quality / 100) * 0.012        # 0.8%–2.0%
    orders = int(clicks * conv_rate)
    revenue = orders * SCENARIO["aov_inr"]
    cpa = round(spend_30d / orders, 2) if orders else None
    critical = []
    if spend_30d > SCENARIO["budget_inr_30d"]:
        critical.append("budget_over_cap")
    if not keywords:
        critical.append("no_keywords")
    return {"label": SCENARIO["label"], "spend_30d_inr": spend_30d, "quality_score": quality,
            "cpc_inr": cpc, "clicks": clicks, "orders": orders, "revenue_inr": revenue,
            "cpa_inr": cpa, "critical_failures": critical,
            "mastery_eligible": quality >= 70 and not critical}
