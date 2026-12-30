import hashlib
import json
import random
from decimal import Decimal, ROUND_HALF_UP

from apps.simulators.models import LandingPageAudit
from apps.students.models import PracticeBrand

SIMULATION_VERSION = "1.0.0"
ASSUMPTION_DATASET_VERSION = "edu-2026.1"

DEFAULT_AOV = 1499.0
DEFAULT_BREAK_EVEN_CPA = 750.0
DEFAULT_HEALTHY_CPA = 500.0


def _r2(val: float) -> float:
    return float(Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _extract_headline_text(item) -> str:
    if isinstance(item, dict):
        return str(item.get("text", "")).strip()
    return str(item).strip()


class CampaignSimulationEngine:
    """Deterministic educational Google Ads Search simulation engine."""

    @staticmethod
    def compute_seed(state: dict, explicit_seed: str | None = None) -> str:
        if explicit_seed:
            return str(explicit_seed)
        canonical = json.dumps(state, sort_keys=True, ensure_ascii=True)
        payload = f"{SIMULATION_VERSION}:{ASSUMPTION_DATASET_VERSION}:{canonical}"
        return hashlib.sha256(payload.encode("utf-8")).hexdigest()[:16]

    @staticmethod
    def run(student, state: dict, campaign_version: int = 1, explicit_seed: str | None = None) -> dict:
        seed = CampaignSimulationEngine.compute_seed(state, explicit_seed)
        rng = random.Random(int(seed, 16))

        daily_budget = float(state["daily_budget"])
        duration_days = int(state["duration_days"])
        total_planned_budget = _r2(daily_budget * duration_days)

        ad_groups = state.get("ad_groups", [])
        negatives = state.get("negative_keywords", [])
        rsas = state.get("responsive_search_ads", [])
        assets = state.get("assets", {})
        sitelinks = assets.get("sitelinks", [])
        callouts = assets.get("callouts", [])
        objective = str(state.get("objective", "leads")).strip()
        bidding_strategy = str(state.get("bidding_strategy", "maximize_clicks")).strip()
        conversion_goal = str(state.get("conversion_goal", "")).strip()

        latest_lp_audit = LandingPageAudit.objects.filter(student=student).order_by("-created_at").first()
        lp_score = float(latest_lp_audit.overall_score) if latest_lp_audit else 60.0
        lp_aligned = (
            bool(latest_lp_audit.evaluation_result_json.get("campaign_message_match", {}).get("is_aligned", True))
            if latest_lp_audit
            else False
        )
        lp_conv_event = latest_lp_audit.conversion_event if latest_lp_audit else ""

        brand = PracticeBrand.objects.filter(student=student).first()
        aov = DEFAULT_AOV

        # --- Educational Simulation Factors (documented, deterministic) ---
        total_keywords = sum(len(ag.get("keywords", [])) for ag in ad_groups)
        exact_or_phrase_count = sum(
            1
            for ag in ad_groups
            for kw in ag.get("keywords", [])
            if str(kw.get("match_type", "broad")).lower() in ("exact", "phrase")
        )
        keyword_relevance = min(
            1.25,
            0.75 + (0.02 * min(total_keywords, 20)) + (0.10 if exact_or_phrase_count >= 3 else 0.0),
        )
        intent_alignment = min(1.20, 0.80 + (0.04 * min(len(negatives), 10)))

        rsa_headlines = rsas[0].get("headlines", []) if rsas else []
        rsa_descriptions = rsas[0].get("descriptions", []) if rsas else []
        ad_relevance = min(
            1.25,
            0.80
            + (0.20 if len(rsa_headlines) >= 10 else 0.08 if len(rsa_headlines) >= 5 else 0.0)
            + (0.15 if len(rsa_descriptions) >= 4 else 0.05)
            + (0.10 if len(sitelinks) >= 4 and len(callouts) >= 4 else 0.0),
        )
        landing_page_relevance = round(0.65 + (lp_score / 100.0) * 0.55, 4)

        conversion_tracking_configured = bool(conversion_goal) and (
            bool(lp_conv_event) or conversion_goal in ("lead_form_submit", "call_click", "purchase")
        )
        conversion_tracking_factor = 1.0 if conversion_tracking_configured else 0.55

        # Budget & duration factors
        budget_availability_factor = 1.0 if daily_budget >= 300 else 0.82
        campaign_duration_factor = 1.0 if duration_days >= 14 else 0.90

        # Base assumptions modulated by educational factors + deterministic seeded variance
        seed_jitter_ctr = 1.0 + rng.uniform(-0.04, 0.04)
        seed_jitter_cpc = 1.0 + rng.uniform(-0.03, 0.03)
        seed_jitter_cvr = 1.0 + rng.uniform(-0.04, 0.04)

        base_ctr = 3.5 * keyword_relevance * ad_relevance * seed_jitter_ctr
        estimated_ctr = _r2(max(1.0, min(12.0, base_ctr)))

        base_cpc = 22.0 if bidding_strategy in ("target_cpa", "maximize_conversions") else 18.0
        avg_cpc = _r2(max(6.0, (base_cpc / (0.6 + 0.4 * keyword_relevance * landing_page_relevance)) * seed_jitter_cpc))

        base_cvr = 3.2 * intent_alignment * landing_page_relevance * conversion_tracking_factor * seed_jitter_cvr
        conversion_rate = _r2(max(0.5, min(15.0, base_cvr)))

        # Simulated spend: educational pacing (85%-98% of planned budget depending on relevance & duration)
        pacing_ratio = min(0.98, max(0.70, 0.78 + 0.12 * budget_availability_factor + 0.08 * campaign_duration_factor))
        simulated_spend = _r2(total_planned_budget * pacing_ratio)

        # Split performance across ad groups & keywords deterministically
        ad_group_performance: list[dict] = []
        keyword_performance: list[dict] = []

        group_weights = [max(1, len(ag.get("keywords", []))) for ag in ad_groups]
        total_weight = sum(group_weights) or 1

        total_clicks = 0
        total_impressions = 0
        total_conversions = 0
        total_cost = 0.0

        for idx, ag in enumerate(ad_groups):
            g_share = group_weights[idx] / total_weight
            g_budget = simulated_spend * g_share
            g_cpc = _r2(max(5.0, avg_cpc * rng.uniform(0.92, 1.08)))
            g_clicks = max(1, int(round(g_budget / g_cpc)))
            g_ctr = _r2(max(0.8, estimated_ctr * rng.uniform(0.90, 1.10)))
            g_impressions = max(g_clicks, int(round(g_clicks / (g_ctr / 100.0))))
            g_cost = _r2(min(g_budget, g_clicks * g_cpc))
            g_cvr = _r2(max(0.4, conversion_rate * rng.uniform(0.88, 1.12)))
            g_conversions = max(0, int(round(g_clicks * (g_cvr / 100.0))))

            ad_group_performance.append(
                {
                    "ad_group_name": ag.get("name", f"Ad Group {idx + 1}"),
                    "target_theme": ag.get("target_theme", ""),
                    "impressions": g_impressions,
                    "clicks": g_clicks,
                    "ctr_percent": _r2((g_clicks / g_impressions) * 100.0),
                    "average_cpc": _r2(g_cost / g_clicks),
                    "cost": g_cost,
                    "conversions": g_conversions,
                    "cpa": _r2(g_cost / g_conversions) if g_conversions > 0 else 0.0,
                }
            )

            kws = ag.get("keywords", [])
            kw_count = len(kws) or 1
            for k_idx, kw in enumerate(kws):
                k_share = 1.0 / kw_count
                k_clicks = max(1, int(round(g_clicks * k_share)))
                k_impressions = max(k_clicks, int(round(g_impressions * k_share)))
                k_cpc = _r2(max(4.0, g_cpc * (1.1 if kw.get("match_type") == "exact" else 0.95)))
                k_cost = _r2(k_clicks * k_cpc)
                k_conv = int(round(g_conversions * k_share))
                if k_idx == 0 and g_conversions > 0 and k_conv == 0:
                    k_conv = 1
                keyword_performance.append(
                    {
                        "ad_group": ag.get("name", f"Ad Group {idx + 1}"),
                        "keyword": kw.get("text", ""),
                        "match_type": kw.get("match_type", "phrase"),
                        "impressions": k_impressions,
                        "clicks": k_clicks,
                        "ctr_percent": _r2((k_clicks / k_impressions) * 100.0),
                        "average_cpc": k_cpc,
                        "cost": k_cost,
                        "conversions": k_conv,
                    }
                )

            total_clicks += g_clicks
            total_impressions += g_impressions
            total_conversions += g_conversions
            total_cost += g_cost

        total_cost = _r2(total_cost)
        overall_ctr = _r2((total_clicks / total_impressions) * 100.0) if total_impressions > 0 else 0.0
        overall_cpc = _r2(total_cost / total_clicks) if total_clicks > 0 else 0.0
        overall_cvr = _r2((total_conversions / total_clicks) * 100.0) if total_clicks > 0 else 0.0
        overall_cpa = _r2(total_cost / total_conversions) if total_conversions > 0 else 0.0
        estimated_revenue = _r2(total_conversions * aov)
        roas = _r2(estimated_revenue / total_cost) if total_cost > 0 else 0.0

        # Ad performance per RSA
        ad_performance: list[dict] = []
        for r_idx, rsa in enumerate(rsas, start=1):
            share = 1.0 / max(1, len(rsas))
            r_imp = max(1, int(round(total_impressions * share)))
            r_clicks = max(1, int(round(total_clicks * share)))
            r_conv = int(round(total_conversions * share))
            h_count = len([h for h in rsa.get("headlines", []) if _extract_headline_text(h)])
            d_count = len([d for d in rsa.get("descriptions", []) if str(d).strip()])
            ad_performance.append(
                {
                    "rsa_index": r_idx,
                    "headlines_count": h_count,
                    "descriptions_count": d_count,
                    "impressions": r_imp,
                    "clicks": r_clicks,
                    "ctr_percent": _r2((r_clicks / r_imp) * 100.0),
                    "conversions": r_conv,
                    "ad_strength_note": (
                        "Strong asset variety (10+ headlines, 4 descriptions)."
                        if h_count >= 10 and d_count >= 4
                        else "Add more unique headlines and descriptions to improve ad combinations."
                    ),
                }
            )

        # --- Simulation Warnings (with educational explanations) ---
        warnings: list[dict] = []
        if not conversion_tracking_configured:
            warnings.append(
                {
                    "code": "missing_conversion_tracking",
                    "severity": "critical",
                    "title": "Conversion tracking is incomplete",
                    "explanation": (
                        "Without a clear conversion goal and landing-page conversion event, the campaign cannot "
                        "distinguish meaningful actions (leads/purchases) from passive page visits."
                    ),
                }
            )
        if total_keywords < 6 or len(negatives) < 5:
            warnings.append(
                {
                    "code": "weak_keyword_relevance",
                    "severity": "high",
                    "title": "Keyword coverage or negative keyword filtering is weak",
                    "explanation": (
                        f"You have {total_keywords} keyword(s) and {len(negatives)} negative keyword(s). "
                        "Too few negatives can allow irrelevant searches to consume budget."
                    ),
                }
            )
        if len(rsa_headlines) < 10 or len(rsa_descriptions) < 4:
            warnings.append(
                {
                    "code": "poor_ad_relevance",
                    "severity": "medium",
                    "title": "Responsive Search Ad has fewer than recommended assets",
                    "explanation": (
                        f"Provided {len(rsa_headlines)}/10 headlines and {len(rsa_descriptions)}/4 descriptions. "
                        "More distinct headlines help match varied search queries."
                    ),
                }
            )
        if len(sitelinks) < 4 or len(callouts) < 4:
            warnings.append(
                {
                    "code": "incomplete_ad_assets",
                    "severity": "medium",
                    "title": "Ad assets are incomplete",
                    "explanation": (
                        f"Configured {len(sitelinks)}/4 sitelinks and {len(callouts)}/4 callouts. "
                        "Ad assets increase ad prominence and give searchers helpful shortcuts."
                    ),
                }
            )
        if not latest_lp_audit or not lp_aligned or lp_score < 70:
            warnings.append(
                {
                    "code": "weak_landing_page_match",
                    "severity": "high",
                    "title": "Landing-page message match or audit score needs attention",
                    "explanation": (
                        "Complete a Landing-Page Audit scoring 70+ with aligned ad-to-page messaging so clicked visitors "
                        "see the exact offer promised in your ad."
                    ),
                }
            )
        if daily_budget < 300:
            warnings.append(
                {
                    "code": "budget_constraint",
                    "severity": "medium",
                    "title": "Low daily budget may restrict click volume",
                    "explanation": (
                        f"A daily budget of ₹{daily_budget} may exhaust early in the day depending on CPC, limiting "
                        "consistent ad delivery."
                    ),
                }
            )
        if overall_cpa > DEFAULT_BREAK_EVEN_CPA or total_conversions == 0:
            warnings.append(
                {
                    "code": "expensive_acquisition",
                    "severity": "high",
                    "title": "Simulated CPA exceeds break-even threshold",
                    "explanation": (
                        f"Simulated CPA (₹{overall_cpa}) is above the ₹{DEFAULT_BREAK_EVEN_CPA} break-even CPA "
                        "assumption. Improve keyword relevance, negatives, and landing-page conversion rate."
                    ),
                }
            )

        # Quality & performance score (0-100)
        quality_score = _r2(
            min(
                10.0,
                5.0
                + (1.0 if len(ad_groups) >= 3 else 0.5 if len(ad_groups) >= 2 else 0.0)
                + (1.0 if len(negatives) >= 10 else 0.5 if len(negatives) >= 3 else 0.0)
                + (1.0 if len(sitelinks) >= 4 and len(callouts) >= 4 else 0.4 if (len(sitelinks) + len(callouts)) >= 2 else 0.0)
                + (1.0 if len(rsa_headlines) >= 10 else 0.5 if len(rsa_headlines) >= 5 else 0.0)
                + (1.0 if lp_score >= 70 else 0.0),
            )
        )
        performance_score = _r2(min(100.0, quality_score * 10.0))

        return {
            "is_simulated": True,
            "disclaimer": (
                "Educational simulated data only. Results use deterministic educational factors and do not reproduce "
                "Google's live auction algorithm or spend real money."
            ),
            "simulation_meta": {
                "simulation_version": SIMULATION_VERSION,
                "campaign_version": campaign_version,
                "assumption_dataset_version": ASSUMPTION_DATASET_VERSION,
                "seed": seed,
                "practice_brand": brand.brand_name if brand else state.get("practice_brand_name", ""),
            },
            "factors_applied": {
                "keyword_relevance": _r2(keyword_relevance),
                "search_intent_alignment": _r2(intent_alignment),
                "ad_relevance": _r2(ad_relevance),
                "landing_page_relevance": _r2(landing_page_relevance),
                "estimated_ctr_percent": estimated_ctr,
                "average_cpc_assumption": avg_cpc,
                "conversion_rate_assumption_percent": conversion_rate,
                "budget_availability_factor": budget_availability_factor,
                "campaign_duration_factor": campaign_duration_factor,
                "conversion_tracking_factor": conversion_tracking_factor,
            },
            "campaign_overview": {
                "campaign_status": "simulated_completed",
                "total_planned_budget": total_planned_budget,
                "simulated_spend": total_cost,
                "campaign_duration": duration_days,
                "total_impressions": total_impressions,
                "total_clicks": total_clicks,
                "total_conversions": total_conversions,
            },
            "performance_metrics": {
                "ctr_percent": overall_ctr,
                "average_cpc": overall_cpc,
                "total_cost": total_cost,
                "conversion_rate_percent": overall_cvr,
                "cpa": overall_cpa,
                "estimated_revenue": estimated_revenue,
                "roas": roas,
            },
            "ad_group_performance": ad_group_performance,
            "keyword_performance": keyword_performance,
            "ad_performance": ad_performance,
            "warnings": warnings,
            # Backward-compatible summary & metrics blocks
            "summary": {
                "campaign_name": state["campaign_name"],
                "objective": objective,
                "bidding_strategy": bidding_strategy,
                "total_budget": total_planned_budget,
                "duration_days": duration_days,
                "ad_groups_count": len(ad_groups),
                "keywords_count": total_keywords,
                "negative_keywords_count": len(negatives),
                "rsa_count": len(rsas),
                "assets_count": len(sitelinks) + len(callouts),
            },
            "metrics": {
                "estimated_impressions": total_impressions,
                "estimated_clicks": total_clicks,
                "estimated_ctr_percent": overall_ctr,
                "estimated_avg_cpc": overall_cpc,
                "estimated_conversions": total_conversions,
                "estimated_cpa": overall_cpa,
                "estimated_cvr_percent": overall_cvr,
                "simulated_quality_score": quality_score,
            },
            "performance_score": performance_score,
        }
