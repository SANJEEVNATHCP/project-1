from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import math
from rest_framework.exceptions import ValidationError

TWO_PLACES = Decimal("0.01")
FOUR_PLACES = Decimal("0.0001")

MAX_BUDGET = Decimal("100000000")
MAX_AOV = Decimal("10000000")
MAX_CPC = Decimal("100000")

DEFAULT_SCENARIO = {
    "monthly_budget": 20000.00,
    "duration_days": 30,
    "aov": 1499.00,
    "gross_margin_percent": 50.00,
    "break_even_cpa": 749.50,
    "break_even_roas": 2.00,
    "healthy_target_cpa": 500.00,
    "avg_cpc": 25.00,
    "estimated_ctr_percent": 4.00,
    "estimated_cvr_percent": 4.00,
    "simulated_spend": 0.00,
    "bidding_strategy": "maximize_clicks",
}

BIDDING_STRATEGIES = [
    {
        "id": "manual_cpc",
        "name": "Manual CPC",
        "optimizes_for": "Granular human control over maximum cost-per-click bids.",
        "when_appropriate": "Early-stage accounts, tight budgets, or testing specific high-intent keywords.",
        "required_data": "No historical conversion data required.",
        "limitations": "Time-consuming to manage at scale and does not adjust bids automatically per auction.",
    },
    {
        "id": "maximize_clicks",
        "name": "Maximise clicks",
        "optimizes_for": "Driving the highest possible click volume within your daily budget.",
        "when_appropriate": "Brand awareness, traffic-building, or gathering initial search term data.",
        "required_data": "Minimal; works on new campaigns without conversion history.",
        "limitations": "May attract lower-intent clicks if keywords and negatives are not tightly curated.",
    },
    {
        "id": "maximize_conversions",
        "name": "Maximise conversions",
        "optimizes_for": "Generating as many conversions as possible within your budget.",
        "when_appropriate": "Lead generation or e-commerce campaigns with active conversion tracking.",
        "required_data": "Accurate conversion tracking and ideally steady recent conversion volume.",
        "limitations": "Can spend the full budget aggressively; CPA may fluctuate without a target cap.",
    },
    {
        "id": "target_cpa",
        "name": "Target CPA",
        "optimizes_for": "Achieving conversions at or below a specified average Cost Per Acquisition.",
        "when_appropriate": "Mature lead-gen or acquisition campaigns with a known break-even CPA.",
        "required_data": "Reliable conversion tracking and consistent historical conversion volume.",
        "limitations": "Setting a Target CPA too low can severely restrict impressions and clicks.",
    },
    {
        "id": "target_roas",
        "name": "Target ROAS",
        "optimizes_for": "Maximising conversion value to hit a target Return On Ad Spend.",
        "when_appropriate": "E-commerce or multi-tier businesses tracking revenue per conversion.",
        "required_data": "Conversion value tracking (e.g., order values) and sufficient conversion history.",
        "limitations": "Requires accurate revenue values; overly aggressive targets can choke traffic volume.",
    },
]


def _q2(val: Decimal) -> Decimal:
    return val.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def _to_decimal(raw, field_name: str, errors: dict[str, str]) -> Decimal | None:
    if raw is None or raw == "":
        errors[field_name] = f"{field_name} is required."
        return None
    try:
        if isinstance(raw, float) and (math.isnan(raw) or math.isinf(raw)):
            errors[field_name] = f"{field_name} must be a finite number."
            return None
        d = Decimal(str(raw))
        if not d.is_finite():
            errors[field_name] = f"{field_name} must be a finite number."
            return None
        return d
    except (InvalidOperation, ValueError):
        errors[field_name] = f"{field_name} must be a valid number."
        return None


class CampaignBudgetCalculatorService:
    @staticmethod
    def validate_and_parse(data: dict) -> dict:
        errors: dict[str, str] = {}

        monthly_budget = _to_decimal(data.get("monthly_budget", DEFAULT_SCENARIO["monthly_budget"]), "monthly_budget", errors)
        duration_days = _to_decimal(data.get("duration_days", DEFAULT_SCENARIO["duration_days"]), "duration_days", errors)
        aov = _to_decimal(data.get("aov"), "aov", errors)
        gross_margin_percent = _to_decimal(
            data.get("gross_margin_percent", DEFAULT_SCENARIO["gross_margin_percent"]),
            "gross_margin_percent",
            errors,
        )
        avg_cpc = _to_decimal(data.get("avg_cpc", DEFAULT_SCENARIO["avg_cpc"]), "avg_cpc", errors)
        ctr_percent = _to_decimal(
            data.get("estimated_ctr_percent", DEFAULT_SCENARIO["estimated_ctr_percent"]),
            "estimated_ctr_percent",
            errors,
        )
        cvr_percent = _to_decimal(
            data.get("estimated_cvr_percent", DEFAULT_SCENARIO["estimated_cvr_percent"]),
            "estimated_cvr_percent",
            errors,
        )
        target_cpa = _to_decimal(
            data.get("target_cpa", DEFAULT_SCENARIO["healthy_target_cpa"]),
            "target_cpa",
            errors,
        )
        simulated_spend = _to_decimal(
            data.get("simulated_spend", DEFAULT_SCENARIO["simulated_spend"]),
            "simulated_spend",
            errors,
        )

        if monthly_budget is not None:
            if monthly_budget <= 0:
                errors["monthly_budget"] = "Monthly budget must be greater than zero."
            elif monthly_budget > MAX_BUDGET:
                errors["monthly_budget"] = f"Monthly budget cannot exceed {MAX_BUDGET}."

        if duration_days is not None:
            if duration_days < 1 or duration_days > 365 or duration_days != duration_days.to_integral_value():
                errors["duration_days"] = "Campaign duration must be a whole number between 1 and 365 days."

        if aov is not None:
            if aov <= 0:
                errors["aov"] = "Average order value (AOV) must be greater than zero."
            elif aov > MAX_AOV:
                errors["aov"] = f"AOV cannot exceed {MAX_AOV}."

        if gross_margin_percent is not None:
            if gross_margin_percent <= 0 or gross_margin_percent > 100:
                errors["gross_margin_percent"] = "Gross margin must be between 0.01% and 100%."

        if avg_cpc is not None:
            if avg_cpc <= 0:
                errors["avg_cpc"] = "Average CPC must be greater than zero."
            elif avg_cpc > MAX_CPC:
                errors["avg_cpc"] = f"Average CPC cannot exceed {MAX_CPC}."

        if ctr_percent is not None and (ctr_percent <= 0 or ctr_percent > 100):
            errors["estimated_ctr_percent"] = "Estimated CTR must be between 0.01% and 100%."

        if cvr_percent is not None and (cvr_percent <= 0 or cvr_percent > 100):
            errors["estimated_cvr_percent"] = "Estimated conversion rate must be between 0.01% and 100%."

        if target_cpa is not None and target_cpa <= 0:
            errors["target_cpa"] = "Target CPA must be greater than zero."

        if simulated_spend is not None and simulated_spend < 0:
            errors["simulated_spend"] = "Simulated spend cannot be negative."

        if errors:
            raise ValidationError({"validation_errors": errors})

        return {
            "monthly_budget": monthly_budget,
            "duration_days": duration_days,
            "aov": aov,
            "gross_margin_percent": gross_margin_percent,
            "avg_cpc": avg_cpc,
            "estimated_ctr_percent": ctr_percent,
            "estimated_cvr_percent": cvr_percent,
            "target_cpa": target_cpa,
            "simulated_spend": simulated_spend,
            "bidding_strategy": str(data.get("bidding_strategy", "maximize_clicks")),
        }

    @staticmethod
    def _compute_estimates(
        budget: Decimal,
        avg_cpc: Decimal,
        ctr_percent: Decimal,
        cvr_percent: Decimal,
        aov: Decimal,
        gross_margin_percent: Decimal,
        target_cpa: Decimal,
    ) -> dict:
        ctr_ratio = ctr_percent / Decimal("100")
        cvr_ratio = cvr_percent / Decimal("100")
        margin_ratio = gross_margin_percent / Decimal("100")

        est_clicks = budget / avg_cpc
        est_impressions = est_clicks / ctr_ratio
        est_conversions = est_clicks * cvr_ratio

        if est_conversions <= Decimal("0"):
            raise ValidationError(
                {"validation_errors": {"estimated_cvr_percent": "Estimated conversions are zero; adjust budget, CPC, or CVR."}}
            )

        est_cpa = budget / est_conversions
        est_revenue = est_conversions * aov
        est_roas = est_revenue / budget

        est_gross_profit = est_revenue * margin_ratio
        contribution_after_ad = est_gross_profit - budget
        break_even_cpa = aov * margin_ratio
        break_even_roas = Decimal("100") / gross_margin_percent

        return {
            "assumptions": {
                "budget": float(_q2(budget)),
                "avg_cpc": float(_q2(avg_cpc)),
                "estimated_ctr_percent": float(_q2(ctr_percent)),
                "estimated_cvr_percent": float(_q2(cvr_percent)),
                "aov": float(_q2(aov)),
                "gross_margin_percent": float(_q2(gross_margin_percent)),
                "target_cpa": float(_q2(target_cpa)),
            },
            "estimates": {
                "estimated_impressions": int(est_impressions.quantize(Decimal("1"), rounding=ROUND_HALF_UP)),
                "estimated_clicks": float(_q2(est_clicks)),
                "estimated_conversions": float(_q2(est_conversions)),
                "estimated_cpa": float(_q2(est_cpa)),
                "estimated_revenue": float(_q2(est_revenue)),
                "estimated_roas": float(_q2(est_roas)),
            },
            "profitability": {
                "revenue": float(_q2(est_revenue)),
                "estimated_gross_profit": float(_q2(est_gross_profit)),
                "advertising_cost": float(_q2(budget)),
                "estimated_contribution_after_advertising": float(_q2(contribution_after_ad)),
                "cpa": float(_q2(est_cpa)),
                "roas": float(_q2(est_roas)),
                "break_even_cpa": float(_q2(break_even_cpa)),
                "break_even_roas": float(_q2(break_even_roas)),
                "target_cpa": float(_q2(target_cpa)),
                "is_profitable": contribution_after_ad > 0,
                "within_healthy_target_cpa": est_cpa <= target_cpa,
            },
        }

    @staticmethod
    def calculate(data: dict) -> dict:
        parsed = CampaignBudgetCalculatorService.validate_and_parse(data)

        monthly_budget = parsed["monthly_budget"]
        duration_days = parsed["duration_days"]
        simulated_spend = parsed["simulated_spend"]

        daily_budget = _q2(monthly_budget / duration_days)
        total_planned_budget = _q2(daily_budget * duration_days)
        remaining_budget = _q2(total_planned_budget - simulated_spend)
        budget_utilisation_percent = (
            _q2((simulated_spend / total_planned_budget) * Decimal("100"))
            if total_planned_budget > 0
            else Decimal("0.00")
        )

        budget_summary = {
            "monthly_budget": float(_q2(monthly_budget)),
            "campaign_duration_days": int(duration_days),
            "daily_budget": float(daily_budget),
            "total_planned_budget": float(total_planned_budget),
            "simulated_spend": float(_q2(simulated_spend)),
            "remaining_budget": float(remaining_budget),
            "budget_utilisation_percent": float(budget_utilisation_percent),
        }

        base_calc = CampaignBudgetCalculatorService._compute_estimates(
            budget=monthly_budget,
            avg_cpc=parsed["avg_cpc"],
            ctr_percent=parsed["estimated_ctr_percent"],
            cvr_percent=parsed["estimated_cvr_percent"],
            aov=parsed["aov"],
            gross_margin_percent=parsed["gross_margin_percent"],
            target_cpa=parsed["target_cpa"],
        )

        # Scenario comparison (configurable or default illustrative multipliers)
        overrides = data.get("scenarios") or {}
        scenario_specs = {
            "conservative": {
                "label": "Conservative",
                "cpc": _to_decimal(overrides.get("conservative", {}).get("avg_cpc", parsed["avg_cpc"] * Decimal("1.25")), "conservative_cpc", {}) or parsed["avg_cpc"] * Decimal("1.25"),
                "ctr": min(Decimal("100"), parsed["estimated_ctr_percent"] * Decimal("0.75")),
                "cvr": min(Decimal("100"), parsed["estimated_cvr_percent"] * Decimal("0.70")),
            },
            "expected": {
                "label": "Expected",
                "cpc": parsed["avg_cpc"],
                "ctr": parsed["estimated_ctr_percent"],
                "cvr": parsed["estimated_cvr_percent"],
            },
            "optimistic": {
                "label": "Optimistic",
                "cpc": max(Decimal("1"), parsed["avg_cpc"] * Decimal("0.85")),
                "ctr": min(Decimal("100"), parsed["estimated_ctr_percent"] * Decimal("1.25")),
                "cvr": min(Decimal("100"), parsed["estimated_cvr_percent"] * Decimal("1.30")),
            },
        }

        scenarios = {}
        for key, spec in scenario_specs.items():
            custom = overrides.get(key, {})
            cpc_val = Decimal(str(custom["avg_cpc"])) if custom.get("avg_cpc") else spec["cpc"]
            ctr_val = Decimal(str(custom["estimated_ctr_percent"])) if custom.get("estimated_ctr_percent") else spec["ctr"]
            cvr_val = Decimal(str(custom["estimated_cvr_percent"])) if custom.get("estimated_cvr_percent") else spec["cvr"]
            if cpc_val <= 0 or ctr_val <= 0 or ctr_val > 100 or cvr_val <= 0 or cvr_val > 100:
                raise ValidationError({"validation_errors": {f"scenario_{key}": f"Invalid assumptions for {key} scenario."}})
            res = CampaignBudgetCalculatorService._compute_estimates(
                budget=monthly_budget,
                avg_cpc=cpc_val,
                ctr_percent=ctr_val,
                cvr_percent=cvr_val,
                aov=parsed["aov"],
                gross_margin_percent=parsed["gross_margin_percent"],
                target_cpa=parsed["target_cpa"],
            )
            scenarios[key] = {"label": spec["label"], **res}

        return {
            "is_educational_estimate": True,
            "disclaimer": (
                "Simplified educational estimates and illustrative scenarios only — not guaranteed business results "
                "or real market benchmarks. Selecting a bidding strategy does not guarantee performance."
            ),
            "default_scenario": DEFAULT_SCENARIO,
            "bidding_strategies": BIDDING_STRATEGIES,
            "selected_bidding_strategy": parsed["bidding_strategy"],
            "budget_summary": budget_summary,
            "estimates": base_calc["estimates"],
            "profitability": base_calc["profitability"],
            "assumptions": base_calc["assumptions"],
            "scenarios": scenarios,
        }
