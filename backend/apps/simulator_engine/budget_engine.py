"""Reference/test simulation: wraps the existing CampaignBudgetCalculatorService
(Prompts 14-23, unchanged) behind the generic handler contract."""
from apps.simulators.budget_calculator import (
    DEFAULT_SCENARIO,
    CampaignBudgetCalculatorService,
)
from rest_framework.exceptions import ValidationError

from .base import BaseSimulationHandler, SimulationResult

REQUIRED = ["monthly_budget", "aov", "avg_cpc"]
BOUNDS = {
    "monthly_budget": (0, 100_000_000),
    "avg_cpc": (0, 100_000),
    "aov": (0, 10_000_000),
    "estimated_ctr_percent": (0, 100),
    "estimated_cvr_percent": (0, 100),
    "gross_margin_percent": (0, 100),
}


class BudgetCalculatorHandler(BaseSimulationHandler):
    engine_key = "budget_calculator"

    def validate(self, inputs, config):
        errors = {}
        for f in REQUIRED:
            if inputs.get(f) in (None, ""):
                errors[f] = f"{f} is required."
        for f, (lo, hi) in BOUNDS.items():
            v = inputs.get(f)
            if v in (None, ""):
                continue
            try:
                v = float(v)
            except (TypeError, ValueError):
                errors[f] = f"{f} must be a number."
                continue
            if not (lo < v <= hi):
                errors[f] = f"{f} must be > {lo} and <= {hi}."
        return errors

    def run(self, inputs, config):
        try:
            output = CampaignBudgetCalculatorService.calculate({**DEFAULT_SCENARIO, **inputs})
        except ValidationError as exc:
            # Surface as field errors so the service can persist a FAILED execution.
            detail = exc.detail.get("validation_errors", {}) if isinstance(exc.detail, dict) else {}
            raise ValueError(str(detail)) from exc
        estimates = output.get("estimates", {})
        profit = output.get("profitability", {})
        score = 100.0 if profit.get("is_profitable") else 60.0
        return SimulationResult(
            output=output,
            score=score,
            passed=bool(profit.get("is_profitable")),
            evaluation={
                "summary": "Profitable at current assumptions" if profit.get("is_profitable")
                else "Not profitable: gross profit does not cover ad spend",
                "estimated_roas": estimates.get("estimated_roas"),
                "estimated_cpa": estimates.get("estimated_cpa"),
                "break_even_cpa": profit.get("break_even_cpa"),
            },
        )
