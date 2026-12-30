from decimal import Decimal, ROUND_HALF_UP
from django.db import transaction
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.simulators.models import (
    OptimisationChallenge,
    OptimisationDecisionRecord,
    SimulatorResult,
)
from apps.simulators.services import GoogleAdsSimulatorService

TARGET_CPA = 500.0
BREAK_EVEN_CPA = 750.0
TARGET_ROAS = 2.0

ACTION_CATALOG = {
    "refine_keywords": {
        "id": "refine_keywords",
        "label": "Refine keyword selection & match types",
        "explanation": "Focus on specific, high-intent phrase and exact match keywords instead of overly broad terms.",
        "educational_purpose": "Improves keyword-to-search relevance and reduces wasted clicks.",
    },
    "add_negative_keywords": {
        "id": "add_negative_keywords",
        "label": "Add relevant negative keywords",
        "explanation": "Exclude irrelevant queries (e.g., free, jobs, diy, pdf) from triggering ads.",
        "educational_purpose": "Filters out non-converting traffic so budget concentrates on qualified buyers.",
    },
    "improve_ad_headlines": {
        "id": "improve_ad_headlines",
        "label": "Improve ad headlines (10 unique headlines)",
        "explanation": "Include target keywords, clear value propositions, and calls-to-action in headlines.",
        "educational_purpose": "Increases ad relevance and click-through rate (CTR).",
    },
    "improve_ad_descriptions": {
        "id": "improve_ad_descriptions",
        "label": "Improve ad descriptions (4 unique descriptions)",
        "explanation": "Highlight customer benefits, proof points, and next steps.",
        "educational_purpose": "Strengthens message clarity and encourages qualified clicks.",
    },
    "improve_ad_assets": {
        "id": "improve_ad_assets",
        "label": "Improve sitelinks and callouts (4 each)",
        "explanation": "Add 4 relevant sitelinks with URLs and 4 concise callout highlights.",
        "educational_purpose": "Expands ad real estate and directs searchers to high-intent pages.",
    },
    "improve_landing_page_match": {
        "id": "improve_landing_page_match",
        "label": "Improve landing-page message match",
        "explanation": "Align landing-page headline, offer, and CTA with your ad promises and audit score >= 70.",
        "educational_purpose": "Reduces post-click drop-off and increases simulated conversion rate.",
    },
    "adjust_budget_allocation": {
        "id": "adjust_budget_allocation",
        "label": "Adjust budget allocation & pacing",
        "explanation": "Ensure daily budget supports sustainable click volume within total monthly budget.",
        "educational_purpose": "Prevents premature daily budget exhaustion while respecting spend caps.",
    },
    "review_bidding_strategy": {
        "id": "review_bidding_strategy",
        "label": "Review bidding strategy",
        "explanation": "Select a bidding strategy aligned with your conversion data readiness and CPA/ROAS targets.",
        "educational_purpose": "Balances traffic volume against acquisition cost discipline.",
    },
    "improve_conversion_tracking": {
        "id": "improve_conversion_tracking",
        "label": "Improve conversion tracking configuration",
        "explanation": "Configure a meaningful business conversion goal (e.g., lead form, booking, purchase).",
        "educational_purpose": "Ensures campaign optimisation targets real business outcomes, not just clicks.",
    },
}


def _r2(val: float) -> float:
    return float(Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


def _actions(*ids: str) -> list[dict]:
    return [ACTION_CATALOG[i] for i in ids if i in ACTION_CATALOG]


class OptimisationChallengeService:
    @staticmethod
    def generate_problems_from_result(result: SimulatorResult) -> list[dict]:
        output = result.output_data_json or {}
        overview = output.get("campaign_overview", {})
        metrics = output.get("performance_metrics", {})
        summary = output.get("summary", {})
        warnings = output.get("warnings", [])
        warning_codes = {w.get("code") for w in warnings}

        cpa = float(metrics.get("cpa", 0.0))
        ctr = float(metrics.get("ctr_percent", 0.0))
        cpc = float(metrics.get("average_cpc", 0.0))
        cvr = float(metrics.get("conversion_rate_percent", 0.0))
        roas = float(metrics.get("roas", 0.0))
        total_planned = float(overview.get("total_planned_budget", 0.0))
        spend = float(overview.get("simulated_spend", 0.0))
        utilisation = (spend / total_planned * 100.0) if total_planned > 0 else 0.0

        problems: list[dict] = []

        if cpa > TARGET_CPA or "expensive_acquisition" in warning_codes:
            problems.append(
                {
                    "code": "high_cpa",
                    "title": "High Cost Per Acquisition (CPA)",
                    "problem_description": f"Simulated CPA (₹{cpa}) exceeds the ₹{TARGET_CPA} healthy target CPA.",
                    "evidence": f"Simulated CPA = ₹{cpa}, Target CPA = ₹{TARGET_CPA}, Break-even CPA = ₹{BREAK_EVEN_CPA}, ROAS = {roas}x.",
                    "possible_causes": [
                        "Broad or irrelevant keywords driving non-converting clicks",
                        "Weak landing-page message match lowering conversion rate",
                        "Missing negative keywords allowing wasted spend",
                    ],
                    "available_actions": _actions("add_negative_keywords", "refine_keywords", "improve_landing_page_match", "review_bidding_strategy"),
                }
            )

        if ctr < 4.5:
            problems.append(
                {
                    "code": "low_ctr",
                    "title": "Low Click-Through Rate (CTR)",
                    "problem_description": f"Simulated CTR ({ctr}%) has room to improve for stronger ad engagement.",
                    "evidence": f"CTR = {ctr}% across {overview.get('total_impressions', 0)} impressions and {overview.get('total_clicks', 0)} clicks.",
                    "possible_causes": [
                        "Headlines do not mirror searcher keywords clearly",
                        "Fewer than 10 headlines or incomplete sitelink/callout assets",
                    ],
                    "available_actions": _actions("improve_ad_headlines", "improve_ad_descriptions", "improve_ad_assets", "refine_keywords"),
                }
            )

        if cpc > 18.0:
            problems.append(
                {
                    "code": "high_cpc",
                    "title": "Elevated Average CPC",
                    "problem_description": f"Average CPC (₹{cpc}) is higher than the ₹18.00 baseline assumption.",
                    "evidence": f"Simulated Average CPC = ₹{cpc} with {summary.get('keywords_count', 0)} keywords.",
                    "possible_causes": [
                        "Lower keyword and landing-page relevance scores",
                        "Aggressive bidding strategy without strong quality signals",
                    ],
                    "available_actions": _actions("refine_keywords", "improve_ad_headlines", "improve_landing_page_match", "review_bidding_strategy"),
                }
            )

        if "weak_keyword_relevance" in warning_codes or summary.get("negative_keywords_count", 0) < 5:
            problems.append(
                {
                    "code": "weak_keyword_relevance",
                    "title": "Weak Keyword & Negative Keyword Filtering",
                    "problem_description": "Keyword coverage or negative keyword filtering is insufficient to block irrelevant searches.",
                    "evidence": f"Keywords: {summary.get('keywords_count', 0)}, Negative keywords: {summary.get('negative_keywords_count', 0)}.",
                    "possible_causes": [
                        "Fewer than 5 negative keywords configured",
                        "Limited phrase/exact match keyword structure across ad groups",
                    ],
                    "available_actions": _actions("add_negative_keywords", "refine_keywords"),
                }
            )

        if "weak_landing_page_match" in warning_codes or cvr < 3.5:
            problems.append(
                {
                    "code": "poor_landing_page_match",
                    "title": "Weak Landing-Page Message Match / Conversion Rate",
                    "problem_description": f"Simulated conversion rate ({cvr}%) is constrained by landing-page alignment.",
                    "evidence": f"Conversion rate = {cvr}%, total conversions = {overview.get('total_conversions', 0)}.",
                    "possible_causes": [
                        "Landing-page headline or CTA does not match ad promises",
                        "Landing-page audit not completed or scored below 70",
                    ],
                    "available_actions": _actions("improve_landing_page_match", "improve_ad_descriptions"),
                }
            )

        if "missing_conversion_tracking" in warning_codes:
            problems.append(
                {
                    "code": "missing_conversion_tracking",
                    "title": "Incomplete Conversion Tracking",
                    "problem_description": "Campaign conversion tracking is not fully aligned with a meaningful conversion event.",
                    "evidence": "Missing or unaligned conversion tracking reduced the simulated conversion factor.",
                    "possible_causes": ["No landing-page conversion event selected"],
                    "available_actions": _actions("improve_conversion_tracking"),
                }
            )

        if "budget_constraint" in warning_codes or utilisation < 85.0:
            problems.append(
                {
                    "code": "budget_allocation",
                    "title": "Budget Allocation & Pacing Opportunity",
                    "problem_description": f"Budget utilisation is { _r2(utilisation) }% across {overview.get('campaign_duration', 0)} days.",
                    "evidence": f"Simulated spend ₹{spend} vs planned budget ₹{total_planned}.",
                    "possible_causes": ["Daily budget too low relative to CPC or short campaign duration"],
                    "available_actions": _actions("adjust_budget_allocation", "review_bidding_strategy"),
                }
            )

        # Ensure at least 1 data-backed problem if campaign already looks strong
        if not problems:
            problems.append(
                {
                    "code": "efficiency_optimisation",
                    "title": "Incremental Efficiency & ROAS Optimisation",
                    "problem_description": f"Campaign is performing well (CPA ₹{cpa}, ROAS {roas}x), with room to test tighter targeting.",
                    "evidence": f"CTR {ctr}%, CPC ₹{cpc}, Conversions {overview.get('total_conversions', 0)}.",
                    "possible_causes": ["Opportunity to refine top-performing ad copy and match types"],
                    "available_actions": _actions("refine_keywords", "improve_ad_headlines", "improve_ad_assets"),
                }
            )

        return problems

    @staticmethod
    def _serialize_challenge(challenge: OptimisationChallenge) -> dict:
        baseline_out = challenge.baseline_result.output_data_json or {}
        overview = baseline_out.get("campaign_overview", {})
        metrics = baseline_out.get("performance_metrics", {})
        summary = baseline_out.get("summary", {})

        return {
            "id": str(challenge.id),
            "status": challenge.status,
            "baseline_run_number": challenge.baseline_result.run_number,
            "resimulated_run_number": challenge.resimulated_result.run_number if challenge.resimulated_result else None,
            "challenge_intro": {
                "task_explanation": (
                    "Analyse your simulated campaign results, identify root causes backed by evidence, choose "
                    "targeted improvements while respecting your available budget, and re-simulate to compare outcomes."
                ),
                "business_objective": summary.get("objective", "leads"),
                "budget_constraints": {
                    "total_planned_budget": overview.get("total_planned_budget", 0),
                    "simulated_spend": overview.get("simulated_spend", 0),
                    "campaign_duration_days": overview.get("campaign_duration", 30),
                },
                "targets": {
                    "target_cpa": TARGET_CPA,
                    "break_even_cpa": BREAK_EVEN_CPA,
                    "target_roas": TARGET_ROAS,
                },
                "baseline_performance": {
                    "overview": overview,
                    "metrics": metrics,
                },
            },
            "problems": challenge.problems_json,
            "decisions": challenge.decisions_json,
            "comparison": challenge.comparison_json,
            "evaluation": challenge.evaluation_json,
            "evaluation_score": float(challenge.evaluation_score),
            "created_at": challenge.created_at.isoformat(),
        }

    @staticmethod
    @transaction.atomic
    def get_or_create_challenge(student) -> dict:
        session = GoogleAdsSimulatorService._get_or_create_session(student)
        latest_result = session.results.order_by("-run_number").first()
        if not latest_result:
            raise ValidationError({"simulation": "Run a Google Ads campaign simulation before starting the optimisation challenge."})

        existing = (
            OptimisationChallenge.objects.filter(
                student=student,
                baseline_result=latest_result,
                status__in=[OptimisationChallenge.Status.OPEN, OptimisationChallenge.Status.DECISIONS_SAVED],
            )
            .order_by("-created_at")
            .first()
        )
        if existing:
            return OptimisationChallengeService._serialize_challenge(existing)

        problems = OptimisationChallengeService.generate_problems_from_result(latest_result)
        challenge = OptimisationChallenge.objects.create(
            student=student,
            simulator_session=session,
            baseline_result=latest_result,
            problems_json=problems,
            status=OptimisationChallenge.Status.OPEN,
        )
        return OptimisationChallengeService._serialize_challenge(challenge)

    @staticmethod
    def _get_owned_challenge(student, challenge_id: str) -> OptimisationChallenge:
        challenge = OptimisationChallenge.objects.filter(id=challenge_id).first()
        if not challenge:
            raise ValidationError({"challenge": "Optimisation challenge not found."})
        if challenge.student_id != student.id:
            raise PermissionDenied("You do not have permission to access another student's optimisation challenge.")
        return challenge

    @staticmethod
    @transaction.atomic
    def save_decisions(student, challenge_id: str, decisions: list[dict]) -> dict:
        challenge = OptimisationChallengeService._get_owned_challenge(student, challenge_id)
        if not isinstance(decisions, list) or len(decisions) == 0:
            raise ValidationError({"decisions": "Provide at least one optimisation decision with a written explanation."})

        problem_map = {p["code"]: p for p in (challenge.problems_json or [])}
        errors: dict[str, str] = {}
        cleaned: list[dict] = []

        for idx, d in enumerate(decisions, start=1):
            p_code = str(d.get("problem_code", "")).strip()
            action = str(d.get("selected_action", "")).strip()
            reason = str(d.get("reason", "")).strip()

            if p_code not in problem_map:
                errors[f"decision_{idx}_problem"] = f"Invalid problem code '{p_code}'."
                continue
            valid_actions = {a["id"] for a in problem_map[p_code]["available_actions"]}
            if action not in valid_actions:
                errors[f"decision_{idx}_action"] = f"Action '{action}' is not valid for problem '{p_code}'."
            if len(reason) < 10:
                errors[f"decision_{idx}_reason"] = "Provide a brief explanation (at least 10 characters) for your decision."

            cleaned.append({"problem_code": p_code, "selected_action": action, "reason": reason})

        if errors:
            raise ValidationError({"validation_errors": errors})

        OptimisationDecisionRecord.objects.filter(challenge=challenge).delete()
        for item in cleaned:
            OptimisationDecisionRecord.objects.create(
                challenge=challenge,
                problem_code=item["problem_code"],
                selected_action=item["selected_action"],
                reason=item["reason"],
            )

        challenge.decisions_json = cleaned
        challenge.status = OptimisationChallenge.Status.DECISIONS_SAVED
        challenge.save(update_fields=["decisions_json", "status", "updated_at"])
        return OptimisationChallengeService._serialize_challenge(challenge)

    @staticmethod
    def compute_comparison(baseline_out: dict, after_out: dict) -> dict:
        b_over = baseline_out.get("campaign_overview", {})
        a_over = after_out.get("campaign_overview", {})
        b_met = baseline_out.get("performance_metrics", {})
        a_met = after_out.get("performance_metrics", {})

        b_util = _r2((b_over.get("simulated_spend", 0) / b_over["total_planned_budget"]) * 100) if b_over.get("total_planned_budget") else 0.0
        a_util = _r2((a_over.get("simulated_spend", 0) / a_over["total_planned_budget"]) * 100) if a_over.get("total_planned_budget") else 0.0

        def row(key: str, label: str, before: float, after: float, lower_is_better: bool = False) -> dict:
            delta = _r2(after - before)
            if delta == 0:
                direction = "unchanged"
            elif (delta < 0 and lower_is_better) or (delta > 0 and not lower_is_better):
                direction = "improved"
            else:
                direction = "declined"
            return {"metric": key, "label": label, "before": before, "after": after, "delta": delta, "direction": direction}

        rows = [
            row("ctr_percent", "CTR (%)", float(b_met.get("ctr_percent", 0)), float(a_met.get("ctr_percent", 0)), False),
            row("average_cpc", "Average CPC (₹)", float(b_met.get("average_cpc", 0)), float(a_met.get("average_cpc", 0)), True),
            row("total_conversions", "Conversions", float(b_over.get("total_conversions", 0)), float(a_over.get("total_conversions", 0)), False),
            row("cpa", "CPA (₹)", float(b_met.get("cpa", 0)), float(a_met.get("cpa", 0)), True),
            row("roas", "ROAS (x)", float(b_met.get("roas", 0)), float(a_met.get("roas", 0)), False),
            row("budget_utilisation_percent", "Budget Utilisation (%)", b_util, a_util, False),
        ]

        improved = [r["label"] for r in rows if r["direction"] == "improved"]
        declined = [r["label"] for r in rows if r["direction"] == "declined"]

        return {
            "rows": rows,
            "improved_metrics": improved,
            "declined_metrics": declined,
            "tradeoff_note": (
                "Not every optimisation improves every metric simultaneously. For example, tightening keywords or lowering "
                "CPA may reduce total click volume while improving efficiency."
            ),
        }

    @staticmethod
    def evaluate_decisions(challenge: OptimisationChallenge, comparison: dict, updated_state: dict) -> dict:
        decisions = challenge.decisions_json or []
        problems = challenge.problems_json or []
        problem_map = {p["code"]: p for p in problems}
        baseline_budget = float((challenge.baseline_result.output_data_json or {}).get("campaign_overview", {}).get("total_planned_budget", 0))
        new_budget = float(updated_state.get("daily_budget", 0)) * int(updated_state.get("duration_days", 1))

        # 1. Problem understanding (15): addressed key detected problems
        coverage = min(1.0, len(decisions) / max(1, min(len(problems), 3)))
        prob_score = _r2(15.0 * coverage)

        # 2. Evidence-based reasoning (20): reason references metrics/evidence terms
        evidence_terms = ("ctr", "cpc", "cpa", "roas", "budget", "keyword", "negative", "headline", "landing", "conversion", "click", "cost", "relevance")
        ev_hits = sum(1 for d in decisions if any(t in d["reason"].lower() for t in evidence_terms))
        ev_score = _r2(20.0 * min(1.0, ev_hits / max(1, len(decisions))))

        # 3. Relevance of selected action (25): selected actions match problem's valid action list
        rel_hits = sum(
            1
            for d in decisions
            if d["problem_code"] in problem_map
            and d["selected_action"] in {a["id"] for a in problem_map[d["problem_code"]]["available_actions"]}
        )
        rel_score = _r2(25.0 * min(1.0, rel_hits / max(1, len(decisions))))

        # 4. Budget awareness (15): stayed within 125% of planned budget without extreme overspending
        budget_ok = baseline_budget == 0 or new_budget <= baseline_budget * 1.25
        budget_score = 15.0 if budget_ok else 7.0

        # 5. Business objective alignment (15): campaign has valid objective & conversion goal
        obj_ok = bool(updated_state.get("objective")) and bool(updated_state.get("conversion_goal"))
        obj_score = 15.0 if obj_ok else 6.0

        # 6. Explanation quality (10): substantive explanations (>= 25 chars average)
        avg_len = sum(len(d["reason"]) for d in decisions) / max(1, len(decisions))
        exp_score = 10.0 if avg_len >= 25 else 6.0 if avg_len >= 10 else 2.0

        criteria = [
            {"criterion": "problem_understanding", "label": "Problem Understanding", "weight": 15, "score": prob_score},
            {"criterion": "evidence_based_reasoning", "label": "Evidence-Based Reasoning", "weight": 20, "score": ev_score},
            {"criterion": "action_relevance", "label": "Relevance of Selected Action", "weight": 25, "score": rel_score},
            {"criterion": "budget_awareness", "label": "Budget Awareness", "weight": 15, "score": budget_score},
            {"criterion": "objective_alignment", "label": "Business Objective Alignment", "weight": 15, "score": obj_score},
            {"criterion": "explanation_quality", "label": "Explanation Quality", "weight": 10, "score": exp_score},
        ]
        total = _r2(sum(c["score"] for c in criteria))

        return {
            "overall_score": total,
            "max_score": 100,
            "grading_note": (
                "Decisions are evaluated on reasoning, evidence, action relevance, budget awareness, and objective "
                "alignment — not solely on whether a metric increased."
            ),
            "criteria": criteria,
            "improved_metrics_count": len(comparison.get("improved_metrics", [])),
        }

    @staticmethod
    @transaction.atomic
    def resimulate(student, challenge_id: str, updated_state: dict | None = None) -> dict:
        challenge = OptimisationChallengeService._get_owned_challenge(student, challenge_id)
        if not challenge.decisions_json:
            raise ValidationError({"decisions": "Save your optimisation decisions before running re-simulation."})

        # Submit creates a new SimulatorResult (new campaign version) without overwriting baseline
        sim_res = GoogleAdsSimulatorService.submit_simulation(student, updated_state)
        new_result = SimulatorResult.objects.get(
            session=challenge.simulator_session,
            run_number=sim_res["run_number"],
        )

        comparison = OptimisationChallengeService.compute_comparison(
            challenge.baseline_result.output_data_json or {},
            new_result.output_data_json or {},
        )
        evaluation = OptimisationChallengeService.evaluate_decisions(
            challenge,
            comparison,
            new_result.validated_input_json or {},
        )

        challenge.resimulated_result = new_result
        challenge.comparison_json = comparison
        challenge.evaluation_json = evaluation
        challenge.evaluation_score = Decimal(str(evaluation["overall_score"]))
        challenge.status = OptimisationChallenge.Status.COMPLETED
        challenge.save(
            update_fields=[
                "resimulated_result",
                "comparison_json",
                "evaluation_json",
                "evaluation_score",
                "status",
                "updated_at",
            ]
        )
        return OptimisationChallengeService._serialize_challenge(challenge)
