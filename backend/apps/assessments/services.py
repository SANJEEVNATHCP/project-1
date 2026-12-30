from decimal import Decimal
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.assessments.models import (
    Assessment,
    AssessmentAnswer,
    AssessmentAttempt,
    AssessmentQuestion,
    AssessmentResult,
)
from apps.progress.models import ModuleAttempt, StudentLearningStepProgress, StudentModuleProgress
from apps.progress.services import ProgressionService


class AssessmentEngineService:
    @staticmethod
    def _get_or_create_assessment(module) -> Assessment:
        assessment, _ = Assessment.objects.get_or_create(
            module=module,
            defaults={
                "title": f"Module {module.number:02d} Mastery Assessment",
                "passing_score": module.passing_score or 70,
                "max_score": 100,
            },
        )
        return assessment

    @staticmethod
    def _serialize_attempt(attempt: AssessmentAttempt) -> dict:
        res = getattr(attempt, "result", None)
        answers = [
            {
                "question_id": str(ans.question_id),
                "question_text": ans.question.question_text,
                "question_type": ans.question.question_type,
                "selected_indices": ans.selected_indices_json,
                "text_answer": ans.text_answer,
                "marks_awarded": float(ans.marks_awarded),
                "max_marks": float(ans.question.marks),
                "is_correct": ans.is_correct,
                "explanation": ans.explanation,
            }
            for ans in attempt.answers.select_related("question").order_by("question__order_index")
        ]
        return {
            "attempt_id": str(attempt.id),
            "attempt_number": attempt.attempt_number,
            "status": attempt.status,
            "started_at": attempt.started_at,
            "submitted_at": attempt.submitted_at,
            "answers": answers,
            "result": (
                {
                    "quiz_score": float(res.quiz_score),
                    "criterion_score": float(res.criterion_score),
                    "final_score": float(res.final_score),
                    "passed": res.passed,
                    "critical_failure": res.critical_failure,
                    "critical_failure_reasons": res.critical_failure_reasons_json,
                    "criterion_scores": res.criterion_feedback_json,
                    "weak_criteria": res.weak_criteria_json,
                    "recommended_topics": res.recommended_topics_json,
                    "feedback_summary": res.feedback_summary,
                    "reviewer_feedback": res.reviewer_feedback,
                    "evaluated_at": res.evaluated_at,
                }
                if res
                else None
            ),
        }

    @staticmethod
    def get_assessment_detail(student, module_number: int) -> dict:
        mp = ProgressionService._get_accessible_module_progress(student, module_number)
        assessment = AssessmentEngineService._get_or_create_assessment(mp.module)
        questions = [
            {
                "id": str(q.id),
                "order_index": q.order_index,
                "question_type": q.question_type,
                "scenario_text": q.scenario_text,
                "question_text": q.question_text,
                "options": q.options_json,
                "marks": float(q.marks),
            }
            for q in assessment.questions.order_by("order_index")
        ]
        criteria = [
            {
                "code": c.code,
                "title": c.title,
                "description": c.description,
                "weight": c.weight,
                "is_required": c.is_required,
                "is_critical": c.is_critical,
                "recommended_topic": c.recommended_topic,
            }
            for c in assessment.criteria.all()
        ]
        attempts_qs = mp.assessment_attempts.select_related("result").order_by("attempt_number")
        attempts = [AssessmentEngineService._serialize_attempt(a) for a in attempts_qs]
        used = len(attempts)
        remaining = (
            max(0, assessment.max_attempts - used) if assessment.max_attempts is not None else None
        )

        return {
            "id": str(assessment.id),
            "module_number": module_number,
            "module_title": mp.module.title,
            "assessment_type": assessment.assessment_type,
            "title": assessment.title,
            "description": assessment.description,
            "instructions": assessment.instructions
            or "Answer all questions and review your responses before final submission.",
            "max_score": assessment.max_score,
            "passing_score": assessment.passing_score,
            "max_attempts": assessment.max_attempts,
            "remaining_attempts": remaining,
            "time_limit_minutes": assessment.time_limit_minutes,
            "critical_failure_rules": assessment.critical_failure_rules,
            "questions": questions,
            "criteria": criteria,
            "attempts": attempts,
            "is_read_only": mp.status == StudentModuleProgress.Status.MASTERED,
        }

    @staticmethod
    @transaction.atomic
    def start_attempt(student, module_number: int) -> dict:
        mp = ProgressionService._get_accessible_module_progress(student, module_number)
        assessment = AssessmentEngineService._get_or_create_assessment(mp.module)

        existing_count = mp.assessment_attempts.count()
        if assessment.max_attempts is not None and existing_count >= assessment.max_attempts:
            raise ValidationError(
                {"attempts": [f"Maximum attempts ({assessment.max_attempts}) reached for this assessment."]}
            )

        next_num = existing_count + 1
        attempt = AssessmentAttempt.objects.create(
            module_progress=mp,
            assessment=assessment,
            attempt_number=next_num,
            status=AssessmentAttempt.Status.IN_PROGRESS,
        )
        ModuleAttempt.objects.get_or_create(
            module_progress=mp,
            attempt_number=next_num,
            defaults={"status": ModuleAttempt.Status.IN_PROGRESS},
        )
        mp.attempt_count = next_num
        mp.save(update_fields=["attempt_count", "updated_at"])
        return {
            "attempt_id": str(attempt.id),
            "attempt_number": attempt.attempt_number,
            "module_number": module_number,
            "passing_score": assessment.passing_score,
        }

    @staticmethod
    def _evaluate_question(question: AssessmentQuestion, ans_payload: dict) -> tuple[Decimal, bool, str, list, str]:
        q_type = question.question_type
        max_marks = Decimal(str(question.marks))

        if q_type == AssessmentQuestion.QuestionType.SHORT_ANSWER:
            text = str(ans_payload.get("text_answer", "")).strip()
            if not text:
                return Decimal("0.00"), False, "No answer provided.", [], ""
            keywords = question.rubric_keywords_json or []
            if keywords:
                hits = sum(1 for kw in keywords if kw.lower() in text.lower())
                ratio = min(1.0, hits / len(keywords)) if hits > 0 else 0.5
            else:
                ratio = 1.0 if len(text) >= 15 else 0.5
            awarded = Decimal(str(round(float(max_marks) * ratio, 2)))
            is_correct = ratio >= 0.7
            exp = question.explanation or f"Evaluated against rubric keywords. Model guidance: {question.model_answer}"
            return awarded, is_correct, exp, [], text

        selected = ans_payload.get("selected_indices")
        if selected is None and ans_payload.get("selected_option_index") is not None:
            selected = [ans_payload["selected_option_index"]]
        selected_list = [int(i) for i in selected] if isinstance(selected, list) else []

        expected_list = (
            list(question.correct_indices_json)
            if question.correct_indices_json
            else ([question.correct_option_index] if question.correct_option_index is not None else [])
        )
        if not expected_list:
            return Decimal("0.00"), False, "Question has no configured answer key.", selected_list, ""

        selected_set = set(selected_list)
        expected_set = set(expected_list)

        if q_type == AssessmentQuestion.QuestionType.MULTIPLE_CHOICE:
            correct_hits = len(selected_set & expected_set)
            wrong_hits = len(selected_set - expected_set)
            ratio = max(0.0, (correct_hits - wrong_hits) / len(expected_set))
            awarded = Decimal(str(round(float(max_marks) * ratio, 2)))
            is_correct = selected_set == expected_set
        else:
            is_correct = selected_set == expected_set
            awarded = max_marks if is_correct else Decimal("0.00")

        exp = question.explanation or (
            "Correct answer selected." if is_correct else "Selected answer does not match the answer key."
        )
        return awarded, is_correct, exp, selected_list, ""

    @staticmethod
    @transaction.atomic
    def submit_attempt(
        student,
        module_number: int,
        *,
        attempt_id: str | None = None,
        answers: list[dict] | None = None,
        criterion_scores: dict | None = None,
        triggered_critical_failures: list[str] | None = None,
        score: float | None = None,
        critical_failure: bool = False,
        reviewer_feedback: str = "",
    ) -> dict:
        mp = ProgressionService._get_accessible_module_progress(student, module_number)
        assessment = AssessmentEngineService._get_or_create_assessment(mp.module)

        if attempt_id:
            attempt = mp.assessment_attempts.filter(id=attempt_id).first()
            if attempt is None:
                raise ValidationError({"attempt_id": ["Assessment attempt not found."]})
        else:
            attempt = (
                mp.assessment_attempts.filter(status=AssessmentAttempt.Status.IN_PROGRESS)
                .order_by("-attempt_number")
                .first()
            )
            if attempt is None:
                started = AssessmentEngineService.start_attempt(student, module_number)
                attempt = mp.assessment_attempts.get(id=started["attempt_id"])

        if attempt.status == AssessmentAttempt.Status.EVALUATED:
            raise ValidationError({"attempt": ["This attempt has already been evaluated. Start a retry."]})

        questions = list(assessment.questions.order_by("order_index"))
        criteria = list(assessment.criteria.all())

        quiz_score = Decimal("0.00")
        criterion_score = Decimal("0.00")
        criterion_feedback: dict = {}
        weak_criteria: list[str] = []
        recommended_topics: list[str] = []
        critical_reasons: list[str] = list(triggered_critical_failures or [])

        # 1. Server-side objective/short-answer question scoring
        if questions:
            ans_map = {str(a.get("question_id")): a for a in (answers or [])}
            total_possible = sum(Decimal(str(q.marks)) for q in questions) or Decimal("100.00")
            total_awarded = Decimal("0.00")
            for q in questions:
                payload = ans_map.get(str(q.id), {})
                awarded, is_correct, exp, sel_list, text_ans = AssessmentEngineService._evaluate_question(
                    q, payload
                )
                total_awarded += awarded
                if not is_correct and not criteria:
                    if assessment.module.number == 11:
                        m11_map = {
                            1: ("Prompt fundamentals", "Unit 1: Introduction to Prompt Engineering"),
                            2: ("Five components", "Unit 2: The Five Components of an Effective Prompt"),
                            3: ("Zero-shot", "Unit 3: Zero-Shot Prompting"),
                            4: ("Few-shot", "Unit 4: Few-Shot Prompting"),
                            5: ("Structured output", "Unit 5: Structured Output Prompting"),
                            6: ("Testing and refinement", "Unit 6: Prompt Testing and Refinement"),
                            7: ("Marketing applications", "Unit 7: Marketing Prompt Applications & Reusable Templates"),
                        }
                        weak_label, unit_rec = m11_map.get(
                            q.order_index,
                            (f"Question {q.order_index}", f"Unit {q.order_index}"),
                        )
                        if weak_label not in weak_criteria:
                            weak_criteria.append(weak_label)
                        if unit_rec not in recommended_topics:
                            recommended_topics.append(unit_rec)
                    else:
                        weak_criteria.append(f"Question {q.order_index}")
                AssessmentAnswer.objects.update_or_create(
                    attempt=attempt,
                    question=q,
                    defaults={
                        "selected_option_index": sel_list[0] if sel_list else None,
                        "selected_indices_json": sel_list,
                        "text_answer": text_ans,
                        "marks_awarded": awarded,
                        "is_correct": is_correct,
                        "explanation": exp,
                    },
                )
            quiz_score = Decimal(str(round((float(total_awarded) / float(total_possible)) * 100, 2)))

        # 2. Server-side weighted rubric criterion scoring
        if criteria and criterion_scores is not None:
            total_weight = sum(c.weight for c in criteria) or 100
            earned_weight = Decimal("0.00")
            for c in criteria:
                raw_val = criterion_scores.get(c.code, 0)
                if isinstance(raw_val, dict):
                    pts = Decimal(str(raw_val.get("score", 0)))
                    deduction = str(raw_val.get("deduction_reason", ""))
                else:
                    pts = Decimal(str(raw_val))
                    deduction = ""
                clamped = max(Decimal("0.00"), min(Decimal(str(c.weight)), pts))
                earned_weight += clamped
                pct = float(clamped) / c.weight if c.weight else 0
                if pct < 0.7:
                    weak_criteria.append(c.title)
                    if c.recommended_topic and c.recommended_topic not in recommended_topics:
                        recommended_topics.append(c.recommended_topic)
                if c.is_critical and clamped == Decimal("0.00"):
                    critical_reasons.append(f"Critical criterion failed: {c.title}")

                criterion_feedback[c.code] = {
                    "title": c.title,
                    "weight": c.weight,
                    "score": float(clamped),
                    "deduction_reason": deduction
                    or (f"Below mastery threshold ({float(clamped)}/{c.weight})." if pct < 0.7 else "Meets rubric expectations."),
                }
            criterion_score = Decimal(str(round((float(earned_weight) / total_weight) * 100, 2)))

        # 3. Combine final score deterministically
        if questions and criteria and criterion_scores is not None:
            final_score = Decimal(str(round((float(quiz_score) + float(criterion_score)) / 2, 2)))
        elif criteria and criterion_scores is not None:
            final_score = criterion_score
        elif questions:
            final_score = quiz_score
        elif score is not None:
            final_score = Decimal(str(score))
            quiz_score = final_score
            criterion_score = final_score
        else:
            raise ValidationError({"answers": ["Provide assessment answers or rubric scores."]})

        has_critical_failure = bool(critical_failure or len(critical_reasons) > 0)
        passing_threshold = Decimal(str(max(70, assessment.passing_score)))
        passed = (final_score >= passing_threshold) and (not has_critical_failure)

        if has_critical_failure:
            summary = f"Critical failure triggered ({'; '.join(critical_reasons) or 'policy violation'}). Score: {final_score}%."
        elif not passed:
            summary = f"Score {final_score}% is below the required {passing_threshold}% mastery threshold."
        else:
            summary = f"Passed with {final_score}%. All mastery criteria satisfied."

        attempt.status = AssessmentAttempt.Status.EVALUATED
        attempt.submitted_at = timezone.now()
        attempt.save()

        AssessmentResult.objects.create(
            attempt=attempt,
            quiz_score=quiz_score,
            criterion_score=criterion_score,
            final_score=final_score,
            passed=passed,
            critical_failure=has_critical_failure,
            critical_failure_reasons_json=critical_reasons,
            criterion_feedback_json=criterion_feedback,
            weak_criteria_json=weak_criteria,
            recommended_topics_json=recommended_topics,
            feedback_summary=summary,
            reviewer_feedback=reviewer_feedback,
        )

        mod_attempt = mp.attempts.filter(attempt_number=attempt.attempt_number).first()
        if mod_attempt:
            mod_attempt.status = ModuleAttempt.Status.PASSED if passed else ModuleAttempt.Status.FAILED
            mod_attempt.completed_at = timezone.now()
            mod_attempt.save()

        if passed:
            for key in ("assessment_feedback", "mastery_check"):
                step_obj = mp.step_progress.filter(step_type=key).first()
                if step_obj:
                    step_obj.status = StudentLearningStepProgress.Status.COMPLETED
                    step_obj.completed_at = timezone.now()
                    step_obj.save()
                if key not in mp.completed_steps:
                    mp.completed_steps = [*mp.completed_steps, key]
            mp.current_step = StudentModuleProgress.Step.MODULE_COMPLETION
            comp_step = mp.step_progress.filter(
                step_type=StudentLearningStepProgress.StepType.MODULE_COMPLETION
            ).first()
            if comp_step and comp_step.status == StudentLearningStepProgress.Status.NOT_STARTED:
                comp_step.status = StudentLearningStepProgress.Status.IN_PROGRESS
                comp_step.started_at = timezone.now()
                comp_step.save()
            mp.save()

        return AssessmentEngineService._serialize_attempt(attempt)
