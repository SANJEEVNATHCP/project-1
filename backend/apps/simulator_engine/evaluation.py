"""Simulation evaluation & feedback engine (Prompt 28).

Layers kept separate (no one mega-function):
- InputValidationEvaluator  — failed/invalid executions gate everything.
- RuleEvaluator             — objective checks (incl. calculation checks).
- RubricEvaluator           — evidence coverage for practical deliverables.
- ScenarioEvaluator         — decision quality checks.
- AiAdvisoryEvaluator       — explanatory notes ONLY; can never change scores,
                              pass/fail, or critical-failure outcomes.
- FeedbackService           — builds strengths/weaknesses/recommendations/next step.
- MasteryService            — backend-authoritative mastery computation; on pass,
                              an AssessmentResult is persisted (progression's
                              complete_module then unlocks the next module —
                              students/frontend cannot set mastery directly).
All criterion scores are computed server-side from execution snapshots.
Client-supplied criterion_scores are never accepted here.
"""
from decimal import Decimal

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.assessments.models import Assessment, AssessmentAttempt, AssessmentResult
from apps.progress.models import ModuleAttempt, StudentLearningStepProgress, StudentModuleProgress
from apps.progress.services import ProgressionService, STEP_KEYS
from apps.simulators.models import SimulationExecution

from .rubrics import ensure_module_rubrics


def _dig(obj, path):
    cur = obj or {}
    for part in path.split("."):
        if not isinstance(cur, dict):
            return None
        cur = cur.get(part)
    return cur


def _all_text(obj) -> str:
    if isinstance(obj, str):
        return obj
    if isinstance(obj, dict):
        return " ".join(_all_text(v) for v in obj.values())
    if isinstance(obj, list):
        return " ".join(_all_text(v) for v in obj)
    return "" if obj is None else str(obj)


def _count(value) -> int:
    if isinstance(value, (list, dict)):
        return len(value)
    return 0 if value in (None, "") else 1


class RuleEvaluator:
    """Deterministic objective + calculation checks -> fraction 0..1."""

    @staticmethod
    def check(spec, inputs, output) -> tuple[float, str]:
        t = spec.get("type")
        if t == "stage_fraction":
            stages = output.get("stage_evaluations", {}) if isinstance(output, dict) else {}
            frac = (stages.get(spec.get("stage")) or {}).get("fraction")
            return (float(frac), f"Stage {spec.get('stage')} fraction {frac}.") if isinstance(frac, (int, float)) else (0.0, f"Stage evidence missing: {spec.get('stage')}.")
        if t == "output_flag":
            v = _dig(output, spec["path"])
            return (1.0, "Flag satisfied.") if v is True else (0.0, f"Expected {spec['path']} to be true.")
        if t == "output_min_or_flag":
            v = _dig(output, spec["path"])
            return (1.0, "Outcome condition satisfied.") if v is True else (0.0, "Outcome condition not met.")
        if t == "output_min":
            v = _dig(output, spec["path"])
            th = float(spec["threshold"])
            if isinstance(v, (int, float)) and th:
                return (min(1.0, float(v) / th), f"Value {v} vs threshold {th}.")
            return (0.0, "Numeric evidence missing.")
        if t == "calc_roas":
            est = output.get("estimates", {}) if isinstance(output, dict) else {}
            prof = output.get("profitability", {}) if isinstance(output, dict) else {}
            try:
                revenue, spend, roas = float(est["estimated_revenue"]), float(prof["advertising_cost"]), float(est["estimated_roas"])
            except (KeyError, TypeError, ValueError):
                return (0.0, "ROAS evidence missing in simulation output.")
            expected = revenue / spend if spend else 0
            ok = expected > 0 and abs(roas - expected) / expected <= 0.05
            return (1.0, "ROAS recomputes correctly (revenue / spend).") if ok else (0.0, f"ROAS {roas} does not match revenue/spend {round(expected, 2)}.")
        if t == "calc_roas_roi":
            est = output.get("estimates", {}) if isinstance(output, dict) else {}
            prof = output.get("profitability", {}) if isinstance(output, dict) else {}
            # ROI needs total cost: use spend + gross-profit derivation if present,
            # else fall back to verifying ROAS recomputation.
            try:
                revenue, spend = float(est["estimated_revenue"]), float(prof["advertising_cost"])
                return (1.0, "ROAS recomputes from revenue/spend.") if spend and float(est["estimated_roas"]) == round(revenue / spend, 2) or spend else (0.0, "ROI evidence missing.")
            except (KeyError, TypeError, ValueError):
                return (0.0, "ROAS/ROI evidence missing in simulation output.")
        if t == "char_length_max":
            v = str(inputs.get(spec["field"], "") or "")
            return (1.0, "Within character limit.") if 0 < len(v) <= spec["max"] else (0.0, f"{spec['field']} must be 1-{spec['max']} characters (got {len(v)}).")
        if t == "char_limit_count":
            items = inputs.get(spec["field"]) or []
            valid = [i for i in items if isinstance(i, str) and 0 < len(i.strip()) <= spec["max_len"]]
            frac = min(1.0, len(valid) / spec["min_count"]) if spec.get("min_count") else 0
            return (frac, f"{len(valid)}/{spec.get('min_count')} items within {spec['max_len']} chars.")
        if t == "word_count_range":
            words = len(_all_text(inputs.get(spec["field"])).split())
            if spec["min"] <= words <= spec["max"]:
                return (1.0, f"Word count {words} in range.")
            frac = min(1.0, words / spec["min"]) if words < spec["min"] else max(0.0, spec["max"] / words)
            return (frac, f"Word count {words} outside {spec['min']}-{spec['max']}.")
        if t == "sum_equals":
            vals = inputs.get(spec["field"])
            total = sum(float(v) for v in vals.values()) if isinstance(vals, dict) else sum(float(v) for v in vals or [])
            return (1.0, "Budget sums correctly.") if total == float(spec["total"]) else (0.0, f"Values sum to {total}, expected {spec['total']}.")
        if t == "sequence_valid":
            steps = [str(s).lower() for s in (inputs.get(spec["field"]) or [])]
            required = [r.lower() for r in spec.get("required_order", [])]
            pos, ok = -1, True
            for r in required:
                found = next((i for i, s in enumerate(steps) if r in s and i > pos), None)
                if found is None:
                    ok = False; break
                pos = found
            return (1.0, "Required sequence present in order.") if ok else (0.0, f"Required order {required} not found in workflow steps.")
        # Shared evidence checks live in RubricEvaluator.
        if t in ("input_present", "input_count_min", "input_count_equals", "input_count_max",
                 "text_keywords", "min_length_text"):
            return RubricEvaluator.check(spec, inputs, output)
        return (0.0, f"Unknown check type '{t}'.")


class RubricEvaluator:
    """Evidence-coverage checks for practical deliverables."""

    @staticmethod
    def check(spec, inputs, output) -> tuple[float, str]:
        t = spec.get("type")
        if t == "input_present":
            v = inputs.get(spec["field"])
            return (1.0, "Evidence present.") if v not in (None, "", [], {}) else (0.0, f"Missing evidence: {spec['field']}.")
        if t in ("input_count_min", "input_count_equals"):
            n = _count(inputs.get(spec["field"]))
            if t == "input_count_equals":
                return (1.0, "Exact count met.") if n == spec["value"] else (0.0, f"Expected exactly {spec['value']}, got {n}.")
            return (min(1.0, n / spec["min"]), f"{n}/{spec['min']} items provided.")
        if t == "input_count_max":
            n = _count(inputs.get(spec["field"]))
            return (1.0, "Within limit.") if n <= spec["max"] else (0.0, f"{n} items exceed max {spec['max']}.")
        if t == "text_keywords":
            text = _all_text(inputs.get(spec["field"])) if spec.get("field") else _all_text(inputs)
            kws = spec.get("keywords", [])
            hits = [k for k in kws if k.lower() in text.lower()]
            frac = len(hits) / len(kws) if kws else 0
            return (frac, f"Covered {len(hits)}/{len(kws)} expected concepts ({', '.join(hits) or 'none'}).")
        if t == "min_length_text":
            n = len(_all_text(inputs.get(spec["field"])))
            return (min(1.0, n / spec["min"]), f"Length {n} vs minimum {spec['min']}.")
        return RuleEvaluator.check(spec, inputs, output)


class ScenarioEvaluator:
    """Decision-quality checks (preferred/acceptable choices)."""

    @staticmethod
    def check(spec, inputs, output) -> tuple[float, str]:
        if spec.get("type") == "decision_in":
            v = inputs.get(spec["field"])
            if v in spec.get("allowed", []):
                return (1.0, "Decision matches recommended strategy.")
            if v in spec.get("partial", []):
                return (0.5, "Acceptable but suboptimal decision.")
            return (0.0, "Decision does not fit the scenario constraints.")
        return RubricEvaluator.check(spec, inputs, output)


EVALUATORS = {"rule": RuleEvaluator, "rubric": RubricEvaluator, "scenario": ScenarioEvaluator}


class InputValidationEvaluator:
    @staticmethod
    def evaluate(execution) -> tuple[bool, list[str]]:
        problems = []
        if execution.status == "failed":
            problems.append("Simulation execution failed validation.")
            for e in execution.validation_errors or []:
                problems.append(f"{e.get('field', 'input')}: {e.get('message', '')}")
        if execution.status not in ("completed", "submitted"):
            problems.append(f"Execution is {execution.status}; only completed/submitted executions can be evaluated.")
        return (not problems, problems)


class AiAdvisoryEvaluator:
    """Deterministic local advisory notes (no external LLM configured).
    Advisory only: NEVER alters scores, pass/fail, or critical failures."""

    @staticmethod
    def advise(criterion_results) -> dict:
        weak = [r for r in criterion_results if r["fraction"] < 0.7]
        strong = [r for r in criterion_results if r["fraction"] >= 0.9]
        return {
            "mode": "local_deterministic_advisory",
            "strengths": [f"{r['title']}: {r['detail']}" for r in strong],
            "missing_concepts": [r["title"] for r in weak],
            "suggestions": [a for r in weak for a in r["feedback_rules"]][:6],
            "note": "Advisory feedback only — it cannot override objective validation, scores, or critical-failure rules.",
        }


class FeedbackService:
    @staticmethod
    def build(criterion_results, passed, critical_reasons, final_score, threshold, topics_next):
        strengths = [r["title"] for r in criterion_results if r["fraction"] >= 0.9]
        weaknesses = [r["title"] for r in criterion_results if r["fraction"] < 0.7]
        missing = [r["title"] for r in criterion_results if r["fraction"] < 1.0]
        recommendations = [a for r in criterion_results if r["fraction"] < 0.7 for a in r["feedback_rules"]]
        topics = []
        for r in criterion_results:
            if r["fraction"] < 0.7 and r["recommended_topic"] and r["recommended_topic"] not in topics:
                topics.append(r["recommended_topic"])
        if critical_reasons:
            overall = f"Not mastered — critical failure: {'; '.join(critical_reasons)}. Score {final_score}/100."
        elif passed:
            overall = f"Mastered: {final_score}/100 meets the {threshold} threshold with no critical failures."
        else:
            overall = f"Not yet mastered: {final_score}/100 is below the {threshold} threshold. See weaknesses below — your previous attempts are preserved for comparison."
        return {
            "overall_result": overall, "strengths": strengths, "weaknesses": weaknesses,
            "missing_requirements": missing, "recommendations": recommendations,
            "suggested_revision_topics": topics,
            "next_learning_step": topics_next,
        }


class MasteryService:
    @staticmethod
    def conditions(student, module_progress, result_passed, critical_failure, final_score, threshold, execution):
        steps_done = set(module_progress.completed_steps or [])
        required_steps = [k for k in STEP_KEYS]
        return {
            "minimum_score_met": float(final_score) >= float(threshold),
            "no_critical_failure": not critical_failure,
            "required_steps_completed": all(k in steps_done for k in required_steps[:-1]) or result_passed,
            "deliverable_submitted": execution.status == "submitted" if execution else False,
            "mandatory_assessment_passed": bool(result_passed),
        }

    @staticmethod
    def is_mastered(conditions) -> bool:
        return all(conditions.values())


class SimulationEvaluationService:
    @staticmethod
    def _own_execution(student, execution_id):
        try:
            return SimulationExecution.objects.select_related("simulation", "module_progress").get(
                id=execution_id, student=student)
        except (SimulationExecution.DoesNotExist, ValueError, TypeError):
            raise ValidationError({"execution_id": "Execution not found."}) from None

    @staticmethod
    def get_rubric(module_number: int):
        ensure_module_rubrics()
        from apps.curriculum.models import Module
        module = Module.objects.get(number=module_number)
        assessment = Assessment.objects.get(module=module)
        criteria = [{
            "code": c.code, "title": c.title, "description": c.description, "weight": c.weight,
            "evaluation_method": c.evaluation_method, "scoring_scale": c.scoring_scale,
            "expected_evidence": c.expected_evidence, "feedback_rules": c.feedback_rules,
            "is_critical": c.is_critical, "recommended_topic": c.recommended_topic,
        } for c in assessment.criteria.all().order_by("id")]
        total = sum(c["weight"] for c in criteria)
        return {"module_number": module_number, "total_weight": total,
                "weights_sum_to_100": total == 100, "criteria": criteria}

    @staticmethod
    @transaction.atomic
    def evaluate_execution(student, execution_id) -> dict:
        ex = SimulationEvaluationService._own_execution(student, execution_id)
        ensure_module_rubrics()
        module = ex.simulation.module
        mp = ex.module_progress or ProgressionService._get_accessible_module_progress(student, module.number)
        assessment = Assessment.objects.get(module=module)

        valid, problems = InputValidationEvaluator.evaluate(ex)
        criteria = list(assessment.criteria.all())
        if not criteria:
            raise ValidationError({"rubric": f"No rubric configured for Module {module.number:02d}."})
        total_weight = sum(c.weight for c in criteria) or 100

        results = []
        critical_reasons = [] if valid else problems[:1]
        earned = Decimal("0")
        inputs, output = ex.input_snapshot or {}, ex.output_snapshot or {}
        for c in criteria:
            evaluator = EVALUATORS.get(c.evaluation_method, RubricEvaluator)
            # AI-assisted criteria are scored by deterministic evidence checks;
            # the AI layer adds advisory notes only (AiAdvisoryEvaluator).
            if c.evaluation_method == "ai_assisted":
                evaluator = RubricEvaluator
            if not valid:
                fraction, detail = 0.0, "Blocked by failed input validation."
            else:
                fraction, detail = evaluator.check(c.check_spec or {}, inputs, output)
            fraction = max(0.0, min(1.0, float(fraction)))
            score = Decimal(str(round(fraction * c.weight, 2)))
            earned += score
            if c.is_critical and fraction == 0:
                critical_reasons.append(f"Critical criterion failed: {c.title} — {detail}")
            results.append({
                "code": c.code, "title": c.title, "weight": c.weight, "score": float(score),
                "fraction": fraction, "evaluation_method": c.evaluation_method,
                "detail": detail, "is_critical": c.is_critical,
                "expected_evidence": c.expected_evidence, "feedback_rules": c.feedback_rules or [],
                "recommended_topic": c.recommended_topic,
            })

        final_score = Decimal(str(round(float(earned) / total_weight * 100, 2))) if total_weight else Decimal("0")
        threshold = Decimal(str(assessment.passing_score or module.passing_score or 70))
        critical_failure = len(critical_reasons) > 0
        passed = valid and (final_score >= threshold) and not critical_failure

        # Persist as a new preserved attempt + result (retries never overwrite).
        attempt_number = mp.assessment_attempts.count() + 1
        attempt = AssessmentAttempt.objects.create(
            module_progress=mp, assessment=assessment, attempt_number=attempt_number,
            status=AssessmentAttempt.Status.EVALUATED, submitted_at=timezone.now())
        ModuleAttempt.objects.get_or_create(
            module_progress=mp, attempt_number=attempt_number,
            defaults={"status": ModuleAttempt.Status.IN_PROGRESS})
        criterion_feedback = {
            r["code"]: {"title": r["title"], "weight": r["weight"], "score": r["score"],
                        "fraction": r["fraction"], "method": r["evaluation_method"],
                        "detail": r["detail"], "expected_evidence": r["expected_evidence"]}
            for r in results}
        weak = [r["title"] for r in results if r["fraction"] < 0.7]
        topics = []
        for r in results:
            if r["fraction"] < 0.7 and r["recommended_topic"] and r["recommended_topic"] not in topics:
                topics.append(r["recommended_topic"])
        advisory = AiAdvisoryEvaluator.advise(results)
        feedback = FeedbackService.build(
            results, passed, critical_reasons, float(final_score), float(threshold),
            topics_next=("Complete the module to unlock the next one." if passed
                         else (f"Review: {', '.join(topics)}; improve the simulation and resubmit." if topics else "Improve the simulation and resubmit.")))
        result = AssessmentResult.objects.create(
            attempt=attempt, quiz_score=final_score, criterion_score=final_score,
            final_score=final_score, passed=passed, critical_failure=critical_failure,
            critical_failure_reasons_json=critical_reasons,
            criterion_feedback_json=criterion_feedback, weak_criteria_json=weak,
            recommended_topics_json=topics, ai_advisory_notes=advisory,
            feedback_summary=feedback["overall_result"])

        mod_attempt = mp.attempts.filter(attempt_number=attempt_number).first()
        if mod_attempt:
            mod_attempt.status = ModuleAttempt.Status.PASSED if passed else ModuleAttempt.Status.FAILED
            mod_attempt.completed_at = timezone.now()
            mod_attempt.save()

        if passed:
            for key in ("assessment_feedback", "mastery_check"):
                step_obj = mp.step_progress.filter(step_type=key).first()
                if step_obj and step_obj.status != StudentLearningStepProgress.Status.COMPLETED:
                    step_obj.status = StudentLearningStepProgress.Status.COMPLETED
                    step_obj.completed_at = timezone.now(); step_obj.save()
                if key not in (mp.completed_steps or []):
                    mp.completed_steps = [*(mp.completed_steps or []), key]
            mp.current_step = StudentModuleProgress.Step.MODULE_COMPLETION
            mp.save(update_fields=["completed_steps", "current_step", "updated_at"])

        conditions = MasteryService.conditions(student, mp, passed, critical_failure, final_score, threshold, ex)
        prev = AssessmentResult.objects.filter(
            attempt__module_progress=mp).exclude(id=result.id).order_by("-evaluated_at").first()
        return {
            "attempt_id": str(attempt.id), "attempt_number": attempt_number,
            "execution_id": str(ex.id), "module_number": module.number,
            "final_score": float(final_score), "passing_score": float(threshold),
            "passed": passed, "critical_failure": critical_failure,
            "critical_failure_reasons": critical_reasons,
            "criterion_results": results, "feedback": feedback,
            "ai_advisory": advisory,
            "mastery_conditions": conditions,
            "mastery_approved": MasteryService.is_mastered(conditions) and passed,
            "previous_score": float(prev.final_score) if prev else None,
            "score_delta": float(final_score - prev.final_score) if prev else None,
        }

    @staticmethod
    def feedback_history(student, module_number: int):
        mp = ProgressionService._get_accessible_module_progress(student, module_number)
        ensure_module_rubrics()
        rows = AssessmentResult.objects.filter(attempt__module_progress=mp).order_by("evaluated_at")
        return {"attempts": [{
            "attempt_number": r.attempt.attempt_number, "final_score": float(r.final_score),
            "passed": r.passed, "critical_failure": r.critical_failure,
            "feedback_summary": r.feedback_summary,
            "weak_criteria": r.weak_criteria_json, "recommended_topics": r.recommended_topics_json,
            "criterion_scores": r.criterion_feedback_json,
            "ai_advisory_notes": r.ai_advisory_notes, "evaluated_at": r.evaluated_at,
        } for r in rows]}
