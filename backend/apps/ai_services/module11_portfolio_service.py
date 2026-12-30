from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.ai_services.models import PromptLabPrompt, StudentPromptLibraryEntry
from apps.curriculum.models import LearningActivity
from apps.learning.models import StudentActivityAttempt
from apps.progress.services import ProgressionService
from apps.submissions.models import StudentSubmission, SubmissionFeedback

STRUCTURED_FORMATS = {
    PromptLabPrompt.OutputFormat.HEADINGS,
    PromptLabPrompt.OutputFormat.BULLETS,
    PromptLabPrompt.OutputFormat.TABLE,
    PromptLabPrompt.OutputFormat.JSON,
}


class Module11PortfolioService:
    @staticmethod
    def get_portfolio_status(student) -> dict:
        mp = ProgressionService._get_accessible_module_progress(student, 11)
        prompts = list(
            PromptLabPrompt.objects.filter(student=student).select_related("task").order_by("-created_at")
        )
        lib_entries = list(
            StudentPromptLibraryEntry.objects.filter(student=student, is_archived=False).order_by("-updated_at")
        )

        # Activity completion check (6 activities)
        m11_activities = list(LearningActivity.objects.filter(module__number=11).order_by("order_index"))
        completed_act_ids = set(
            StudentActivityAttempt.objects.filter(
                module_progress=mp,
                activity__module__number=11,
                status=StudentActivityAttempt.Status.COMPLETED,
            ).values_list("activity_id", flat=True)
        )
        activities_completed = len(completed_act_ids)
        total_activities = len(m11_activities)

        has_five_part = any(
            bool(p.role.strip() and p.task_instruction.strip() and p.context.strip() and p.constraints.strip())
            for p in prompts
        )
        zero_shot_prompt = next((p for p in prompts if p.prompting_method == PromptLabPrompt.PromptingMethod.ZERO_SHOT), None)
        few_shot_prompt = next((p for p in prompts if p.prompting_method == PromptLabPrompt.PromptingMethod.FEW_SHOT), None)
        has_zero_and_few = zero_shot_prompt is not None and few_shot_prompt is not None
        has_refinement = any(p.version_number >= 2 for p in prompts) and any(p.is_final_selected for p in prompts)
        structured_prompt = next((p for p in prompts if p.output_format in STRUCTURED_FORMATS), None)
        has_structured = structured_prompt is not None
        has_library = len(lib_entries) >= 1

        latest_sub = (
            StudentSubmission.objects.filter(
                module_progress=mp,
                submission_type="marketing_prompt_portfolio",
            )
            .order_by("-version")
            .first()
        )
        latest_payload = latest_sub.payload_json if latest_sub else {}
        has_responsible_review = bool(
            latest_sub
            and latest_sub.status in {StudentSubmission.Status.SUBMITTED, StudentSubmission.Status.RESUBMITTED, StudentSubmission.Status.APPROVED}
            and len(str(latest_payload.get("responsible_ai_review", "")).strip()) >= 25
            and bool(latest_payload.get("human_review_confirmed"))
        )

        deliverables = [
            {
                "key": "five_component_prompt",
                "title": "Deliverable 1 — Five-Component Prompt",
                "completed": has_five_part,
                "detail": "Complete prompt with Role, Task, Context, Constraints, and Output Format in Prompt Lab.",
            },
            {
                "key": "zero_vs_few_shot",
                "title": "Deliverable 2 — Zero-Shot & Few-Shot Comparison",
                "completed": has_zero_and_few,
                "detail": "Run at least 1 Zero-Shot and 1 Few-Shot prompt in Prompt Lab and explain the difference.",
            },
            {
                "key": "prompt_refinement",
                "title": "Deliverable 3 — Prompt Refinement Evidence",
                "completed": has_refinement,
                "detail": "Save at least 2 versions (initial + refined) and select 1 final prompt.",
            },
            {
                "key": "structured_output",
                "title": "Deliverable 4 — Structured Output Prompt",
                "completed": has_structured,
                "detail": "Run at least 1 prompt requesting headings, bullets, table, or JSON output.",
            },
            {
                "key": "reusable_library",
                "title": "Deliverable 5 — Reusable Prompt Library",
                "completed": has_library,
                "detail": "Save at least 1 reusable prompt in My Prompt Library.",
            },
            {
                "key": "responsible_ai_review",
                "title": "Deliverable 6 — Responsible AI Review",
                "completed": has_responsible_review,
                "detail": "Review final output for unsupported claims, accuracy, audience, brand consistency, privacy, and human sign-off.",
            },
        ]

        feedback_list = []
        if latest_sub:
            feedback_list = [
                {
                    "id": str(fb.id),
                    "source": fb.source,
                    "overall_feedback": fb.feedback_text,
                    "strengths": "; ".join(fb.strengths_json or []),
                    "improvement_areas": "; ".join(fb.improvement_areas_json or []),
                    "created_at": fb.created_at.isoformat(),
                }
                for fb in latest_sub.feedback_entries.order_by("-created_at")
            ]

        return {
            "activities_completed": activities_completed,
            "total_activities": total_activities,
            "all_activities_completed": total_activities > 0 and activities_completed >= total_activities,
            "deliverables": deliverables,
            "evidence_summary": {
                "total_prompts_count": len(prompts),
                "has_zero_shot": zero_shot_prompt is not None,
                "has_few_shot": few_shot_prompt is not None,
                "has_refinement": has_refinement,
                "has_structured_output": has_structured,
                "library_entries_count": len(lib_entries),
            },
            "submission": (
                {
                    "id": str(latest_sub.id),
                    "version": latest_sub.version,
                    "status": latest_sub.status,
                    "payload": latest_sub.payload_json,
                    "submitted_at": latest_sub.submitted_at.isoformat() if latest_sub.submitted_at else None,
                    "feedback": feedback_list,
                }
                if latest_sub
                else None
            ),
        }

    @staticmethod
    @transaction.atomic
    def submit_portfolio(student, payload: dict) -> dict:
        mp = ProgressionService._get_accessible_module_progress(student, 11)
        status_data = Module11PortfolioService.get_portfolio_status(student)
        ev = status_data["evidence_summary"]

        missing_evidence = []
        if ev["total_prompts_count"] == 0:
            missing_evidence.append("Deliverable 1 (Five-Component Prompt in Prompt Lab)")
        if not (ev["has_zero_shot"] and ev["has_few_shot"]):
            missing_evidence.append("Deliverable 2 (Both Zero-Shot and Few-Shot prompts in Prompt Lab)")
        if not ev["has_refinement"]:
            missing_evidence.append("Deliverable 3 (At least 2 versions + final selected prompt)")
        if not ev["has_structured_output"]:
            missing_evidence.append("Deliverable 4 (Structured output prompt: headings, bullets, table, or JSON)")
        if ev["library_entries_count"] < 1:
            missing_evidence.append("Deliverable 5 (At least 1 saved prompt in My Prompt Library)")

        if missing_evidence:
            raise ValidationError(
                {"deliverables": [f"Complete required Prompt Lab & Library work before submitting: {', '.join(missing_evidence)}."]}
            )

        zero_few_exp = str(payload.get("zero_shot_vs_few_shot_explanation") or "").strip()
        refinement_exp = str(payload.get("refinement_explanation") or "").strip()
        rai_review = str(payload.get("responsible_ai_review") or "").strip()
        human_confirmed = bool(payload.get("human_review_confirmed"))

        if len(zero_few_exp) < 20:
            raise ValidationError(
                {"zero_shot_vs_few_shot_explanation": ["Explain the difference between your Zero-Shot and Few-Shot outputs (at least 20 characters)."]}
            )
        if len(refinement_exp) < 20:
            raise ValidationError(
                {"refinement_explanation": ["Explain what you improved across your prompt versions (at least 20 characters)."]}
            )
        if len(rai_review) < 25 or not human_confirmed:
            raise ValidationError(
                {"responsible_ai_review": ["Complete the Responsible AI Review (at least 25 characters) and confirm human review."]}
            )

        prompts = list(PromptLabPrompt.objects.filter(student=student).order_by("-version_number"))
        lib_entries = list(StudentPromptLibraryEntry.objects.filter(student=student, is_archived=False))

        snapshot = {
            "prompt_versions": [
                {
                    "id": str(p.id),
                    "task_title": p.task.title,
                    "version_number": p.version_number,
                    "prompting_method": p.prompting_method,
                    "output_format": p.output_format,
                    "overall_score": p.overall_score,
                    "is_final_selected": p.is_final_selected,
                }
                for p in prompts[:10]
            ],
            "library_entries": [
                {"id": str(e.id), "title": e.title, "category": e.category}
                for e in lib_entries[:10]
            ],
            "explanations": {
                "zero_shot_vs_few_shot_explanation": zero_few_exp,
                "refinement_explanation": refinement_exp,
                "responsible_ai_review": rai_review,
                "human_review_confirmed": human_confirmed,
            },
        }

        max_ver = (
            StudentSubmission.objects.filter(module_progress=mp).aggregate(m=Max("version"))["m"] or 0
        )
        new_status = (
            StudentSubmission.Status.RESUBMITTED if max_ver >= 1 else StudentSubmission.Status.SUBMITTED
        )
        sub = StudentSubmission.objects.create(
            module_progress=mp,
            submission_type="marketing_prompt_portfolio",
            status=new_status,
            payload_json=snapshot["explanations"],
            snapshot_json=snapshot,
            version=max_ver + 1,
            submitted_at=timezone.now(),
        )

        SubmissionFeedback.objects.create(
            submission=sub,
            source=SubmissionFeedback.Source.SYSTEM,
            feedback_text=(
                "Marketing Prompt Engineering Portfolio submitted with verified Prompt Lab versions, "
                "Zero-Shot vs Few-Shot comparison, structured output evidence, reusable library entry, "
                "and Responsible AI human review."
            ),
            strengths_json=[
                "Demonstrated five-component prompt structure, iterative refinement, and human-in-the-loop verification."
            ],
            improvement_areas_json=[
                "Continue expanding your personal Prompt Library across all five marketing channels."
            ],
        )

        return Module11PortfolioService.get_portfolio_status(student)
