import os
import re
import uuid
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.administration.models import AuditLog
from apps.progress.models import StudentLearningStepProgress
from apps.progress.services import ProgressionService
from apps.simulators.models import LandingPageAudit, OptimisationChallenge, SimulatorResult, SimulatorSession
from apps.submissions.models import (
    StudentSubmission,
    SubmissionAttachment,
    SubmissionFeedback,
)

WORKSPACE_SECTIONS = [
    {"key": "marketing_strategy", "title": "Marketing Strategy", "module_number": 1},
    {"key": "customer_persona", "title": "Customer Persona", "module_number": 1},
    {"key": "competitor_research", "title": "Competitor Research", "module_number": 1},
    {"key": "website_audit", "title": "Website & Landing Page Audit", "module_number": 2},
    {"key": "seo_research", "title": "SEO Keyword & On-Page Research", "module_number": 3},
    {"key": "content_plan", "title": "Content Marketing Plan", "module_number": 4},
    {"key": "social_media_plan", "title": "Social Media Launch Plan", "module_number": 5},
    {"key": "google_ads_campaign", "title": "Google Ads Search Campaign", "module_number": 6},
    {"key": "meta_ads_campaign", "title": "Meta Ads Lead Campaign", "module_number": 7},
    {"key": "lead_nurturing", "title": "Email & WhatsApp Lead Nurturing", "module_number": 8},
    {"key": "marketing_analytics", "title": "GA4 & Marketing Analytics", "module_number": 9},
    {"key": "ai_agent_workflows", "title": "AI Agent Workflows & Security", "module_number": 14},
    {"key": "final_capstone", "title": "Final Capstone Project", "module_number": 18},
]

ALLOWED_MIME_TYPES = {
    "application/pdf",
    "image/png",
    "image/jpeg",
    "text/csv",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}
BLOCKED_EXTENSIONS = {".exe", ".bat", ".cmd", ".sh", ".ps1", ".js", ".msi", ".dll", ".scr", ".php", ".py", ".vbs"}
MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024  # 10 MB

MODULE06_RUBRIC_WEIGHTS = {
    "campaign_structure": 15,
    "keywords_match_types_negatives": 20,
    "rsa_message_relevance": 15,
    "budget_bidding_estimates": 15,
    "conversion_tracking": 10,
    "simulated_campaign_outcome": 10,
    "explanation_and_optimisation": 15,
}

EDITABLE_DRAFT_STATUSES = {
    StudentSubmission.Status.DRAFT,
    StudentSubmission.Status.READY_FOR_SUBMISSION,
}
REVISION_TRIGGER_STATUSES = {
    StudentSubmission.Status.REVISION_REQUESTED,
    StudentSubmission.Status.NEEDS_REVISION,
    StudentSubmission.Status.FEEDBACK_AVAILABLE,
}


class SubmissionService:
    @staticmethod
    def _serialize_submission(sub: StudentSubmission) -> dict:
        return {
            "id": str(sub.id),
            "module_number": sub.module_progress.module.number,
            "module_title": sub.module_progress.module.title,
            "submission_type": sub.submission_type,
            "status": sub.status,
            "version": sub.version,
            "payload_json": sub.payload_json,
            "snapshot_json": sub.snapshot_json,
            "deadline_at": sub.deadline_at,
            "submitted_at": sub.submitted_at,
            "updated_at": sub.updated_at,
            "attachments": [
                {
                    "id": str(att.id),
                    "file_name": att.file_name,
                    "storage_key": att.storage_key,
                    "file_url": att.file_url,
                    "mime_type": att.mime_type,
                    "file_size_bytes": att.file_size_bytes,
                    "is_private": att.is_private,
                }
                for att in sub.attachments.all()
            ],
            "feedback": [
                {
                    "id": str(fb.id),
                    "source": fb.source,
                    "feedback_text": fb.feedback_text,
                    "criterion_scores": fb.criterion_scores_json,
                    "strengths": fb.strengths_json,
                    "improvement_areas": fb.improvement_areas_json,
                    "recommended_changes": fb.recommended_changes_json,
                    "review_status": fb.review_status,
                    "created_at": fb.created_at,
                }
                for fb in sub.feedback_entries.order_by("-created_at")
            ],
        }

    @staticmethod
    def get_module06_checklist(student, payload_json: dict | None = None) -> dict:
        payload = payload_json or {}
        session = (
            SimulatorSession.objects.filter(module_progress__enrollment__student=student)
            .order_by("-updated_at")
            .first()
        )
        state = (session.input_state_json if session else {}) or {}
        latest_sim = (
            SimulatorResult.objects.filter(session=session).order_by("-run_number").first()
            if session
            else None
        )
        latest_lp = LandingPageAudit.objects.filter(student=student).order_by("-created_at").first()
        latest_opt = OptimisationChallenge.objects.filter(student=student).order_by("-created_at").first()

        ad_groups = state.get("ad_groups", [])
        negatives = state.get("negative_keywords", [])
        rsas = state.get("responsive_search_ads", [])
        rsa0 = rsas[0] if rsas else {}
        headlines = [h for h in rsa0.get("headlines", []) if (h.get("text", "") if isinstance(h, dict) else str(h)).strip()]
        descriptions = [d for d in rsa0.get("descriptions", []) if str(d).strip()]
        assets = state.get("assets", {})
        sitelinks = [s for s in assets.get("sitelinks", []) if (s.get("text", "") if isinstance(s, dict) else str(s)).strip()]
        callouts = [c for c in assets.get("callouts", []) if str(c).strip()]

        items = [
            {
                "key": "campaign_objective_and_settings",
                "label": "1. Campaign objective and settings",
                "completed": bool(state.get("objective") and state.get("campaign_name") and state.get("target_location")),
            },
            {
                "key": "three_ad_groups",
                "label": "2. Three ad groups",
                "completed": len(ad_groups) >= 3,
            },
            {
                "key": "keyword_plan_with_match_types",
                "label": "3. Keyword plan with match types",
                "completed": any(len(ag.get("keywords", [])) > 0 for ag in ad_groups),
            },
            {
                "key": "ten_negative_keywords",
                "label": "4. Ten negative keywords",
                "completed": len(negatives) >= 10,
            },
            {
                "key": "rsa_10_headlines_4_descriptions",
                "label": "5. Responsive search ad with 10 headlines and 4 descriptions",
                "completed": len(headlines) >= 10 and len(descriptions) >= 4,
            },
            {
                "key": "four_sitelinks",
                "label": "6. Four sitelinks",
                "completed": len(sitelinks) >= 4,
            },
            {
                "key": "four_callouts",
                "label": "7. Four callouts",
                "completed": len(callouts) >= 4,
            },
            {
                "key": "budget_and_bidding_plan",
                "label": "8. Budget and bidding plan",
                "completed": float(state.get("daily_budget") or 0) > 0 and bool(state.get("bidding_strategy")),
            },
            {
                "key": "conversion_tracking_plan",
                "label": "9. Conversion tracking plan",
                "completed": bool(state.get("conversion_goal")) or bool(latest_lp and latest_lp.conversion_event),
            },
            {
                "key": "campaign_simulation_results",
                "label": "10. Campaign simulation results",
                "completed": latest_sim is not None,
            },
            {
                "key": "performance_analysis",
                "label": "11. Performance analysis",
                "completed": bool(str(payload.get("performance_analysis", "")).strip()) or (latest_opt is not None),
            },
            {
                "key": "optimisation_recommendations",
                "label": "12. Optimisation recommendations",
                "completed": bool(str(payload.get("optimisation_recommendations", "")).strip())
                or bool(latest_opt and latest_opt.decisions_json),
            },
        ]
        missing = [it["label"] for it in items if not it["completed"]]
        return {
            "items": items,
            "completed_count": len(items) - len(missing),
            "total_count": len(items),
            "all_completed": len(missing) == 0,
            "missing_items": missing,
            "campaign_state_snapshot": state,
            "latest_simulation_run": latest_sim.run_number if latest_sim else None,
            "latest_simulation_output": latest_sim.output_data_json if latest_sim else None,
        }

    @staticmethod
    def get_workspace_overview(student) -> dict:
        overview = ProgressionService.get_overview(student)
        subs = (
            StudentSubmission.objects.filter(module_progress__enrollment__student=student)
            .select_related("module_progress__module")
            .prefetch_related("attachments", "feedback_entries")
            .order_by("module_progress__module__number", "-version")
        )
        by_key: dict[tuple[int, str], list] = {}
        for s in subs:
            key = (s.module_progress.module.number, s.submission_type)
            by_key.setdefault(key, []).append(SubmissionService._serialize_submission(s))

        mod_unlock_map = {m["module_number"]: m["is_unlocked"] for m in overview["modules"]}
        sections = []
        for sec in WORKSPACE_SECTIONS:
            m_num = sec["module_number"]
            versions = by_key.get((m_num, sec["key"]), [])
            sections.append(
                {
                    **sec,
                    "is_unlocked": mod_unlock_map.get(m_num, False),
                    "latest_submission": versions[0] if versions else None,
                    "version_history": versions,
                }
            )
        return {
            "sections": sections,
            "module06_checklist": SubmissionService.get_module06_checklist(
                student,
                by_key.get((6, "google_ads_campaign"), [{}])[0].get("payload_json") if by_key.get((6, "google_ads_campaign")) else None,
            ),
            "module06_rubric_weights": MODULE06_RUBRIC_WEIGHTS,
        }

    @staticmethod
    @transaction.atomic
    def save_draft(student, module_number: int, submission_type: str, payload_json: dict) -> dict:
        mp = ProgressionService._get_accessible_module_progress(student, module_number)
        latest = (
            StudentSubmission.objects.filter(module_progress=mp, submission_type=submission_type)
            .order_by("-version")
            .first()
        )
        target_status = StudentSubmission.Status.DRAFT
        if module_number == 6 and submission_type == "google_ads_campaign":
            chk = SubmissionService.get_module06_checklist(student, payload_json)
            if chk["all_completed"]:
                target_status = StudentSubmission.Status.READY_FOR_SUBMISSION

        # Never overwrite an already submitted, under-review, or approved submission
        if latest and latest.status in EDITABLE_DRAFT_STATUSES:
            latest.payload_json = payload_json or {}
            latest.status = target_status
            latest.save(update_fields=["payload_json", "status", "updated_at"])
            sub = latest
        else:
            next_ver = (latest.version + 1) if latest else 1
            sub = StudentSubmission.objects.create(
                module_progress=mp,
                submission_type=submission_type,
                status=target_status,
                version=next_ver,
                payload_json=payload_json or {},
            )
        return SubmissionService._serialize_submission(sub)

    @staticmethod
    @transaction.atomic
    def submit_deliverable(student, module_number: int, submission_type: str, payload_json: dict) -> dict:
        mp = ProgressionService._get_accessible_module_progress(student, module_number)
        if not payload_json or not isinstance(payload_json, dict):
            raise ValidationError({"payload_json": ["Deliverable content cannot be empty."]})

        snapshot = {"submitted_content": payload_json}
        if module_number == 6 and submission_type == "google_ads_campaign":
            chk = SubmissionService.get_module06_checklist(student, payload_json)
            if not chk["all_completed"]:
                raise ValidationError(
                    {
                        "validation_errors": {
                            "checklist": f"Complete all 12 Module 06 deliverables before submitting. Missing: {', '.join(chk['missing_items'])}",
                            "missing_items": chk["missing_items"],
                        }
                    }
                )
            snapshot["campaign_configuration_version"] = chk["latest_simulation_run"]
            snapshot["campaign_state"] = chk["campaign_state_snapshot"]
            snapshot["simulation_result"] = chk["latest_simulation_output"]

        latest = (
            StudentSubmission.objects.filter(module_progress=mp, submission_type=submission_type)
            .order_by("-version")
            .first()
        )
        is_resubmission = bool(latest and latest.status in REVISION_TRIGGER_STATUSES)

        if latest and latest.status in EDITABLE_DRAFT_STATUSES:
            sub = latest
            sub.payload_json = payload_json
            prior = (
                StudentSubmission.objects.filter(module_progress=mp, submission_type=submission_type, version__lt=sub.version)
                .order_by("-version")
                .first()
            )
            if prior and prior.status in REVISION_TRIGGER_STATUSES:
                is_resubmission = True
        else:
            next_ver = (latest.version + 1) if latest else 1
            sub = StudentSubmission(
                module_progress=mp,
                submission_type=submission_type,
                version=next_ver,
                payload_json=payload_json,
            )

        now = timezone.now()
        snapshot["submitted_at"] = now.isoformat()
        sub.snapshot_json = snapshot
        sub.status = StudentSubmission.Status.RESUBMITTED if is_resubmission else StudentSubmission.Status.SUBMITTED
        sub.submitted_at = now
        sub.save()

        step_obj = mp.step_progress.filter(
            step_type=StudentLearningStepProgress.StepType.DELIVERABLE_SUBMISSION
        ).first()
        if step_obj and step_obj.status != StudentLearningStepProgress.Status.COMPLETED:
            step_obj.status = StudentLearningStepProgress.Status.COMPLETED
            step_obj.completed_at = now
            step_obj.save()

        SubmissionFeedback.objects.create(
            submission=sub,
            source=SubmissionFeedback.Source.SYSTEM,
            feedback_text=f"Deliverable v{sub.version} ({sub.status}) recorded for Module {module_number:02d}.",
            review_status=sub.status,
        )
        return SubmissionService._serialize_submission(sub)

    @staticmethod
    @transaction.atomic
    def add_attachment(user, submission_id: str, data: dict) -> dict:
        sub = StudentSubmission.objects.select_related("module_progress__enrollment__student__user").filter(
            id=submission_id
        ).first()
        if sub is None:
            raise ValidationError({"submission": ["Submission not found."]})
        if sub.module_progress.enrollment.student.user_id != user.id:
            raise PermissionDenied("You do not have permission to modify this submission.")
        if sub.status not in EDITABLE_DRAFT_STATUSES:
            raise ValidationError({"submission": ["Attachments can only be added to draft submissions."]})

        raw_name = str(data.get("file_name", "attachment")).strip()
        _, ext = os.path.splitext(raw_name.lower())
        if ext in BLOCKED_EXTENSIONS:
            raise ValidationError({"file_name": [f"Executable or script files ({ext}) are not permitted."]})

        mime = str(data.get("mime_type", "")).strip()
        size = int(data.get("file_size_bytes", 0))
        if mime not in ALLOWED_MIME_TYPES:
            raise ValidationError({"mime_type": ["Unsupported file type. Allowed: PDF, PNG, JPEG, CSV, DOCX."]})
        if size <= 0 or size > MAX_ATTACHMENT_BYTES:
            raise ValidationError({"file_size_bytes": ["File size must be between 1 byte and 10 MB."]})

        safe_name = re.sub(r"[^A-Za-z0-9._-]", "_", os.path.basename(raw_name)) or "attachment"
        storage_key = f"private/submissions/{sub.id}/{uuid.uuid4().hex}_{safe_name}"

        att = SubmissionAttachment.objects.create(
            submission=sub,
            file_name=safe_name,
            storage_key=storage_key,
            file_url=str(data.get("file_url", "")),
            mime_type=mime,
            file_size_bytes=size,
            is_private=True,
        )
        return {
            "id": str(att.id),
            "file_name": att.file_name,
            "storage_key": att.storage_key,
            "file_url": att.file_url,
            "mime_type": att.mime_type,
            "file_size_bytes": att.file_size_bytes,
            "is_private": att.is_private,
        }

    @staticmethod
    def get_submission_for_user(user, submission_id: str) -> dict:
        sub = (
            StudentSubmission.objects.select_related("module_progress__enrollment__student__user")
            .prefetch_related("attachments", "feedback_entries")
            .filter(id=submission_id)
            .first()
        )
        if sub is None:
            raise ValidationError({"submission": ["Submission not found."]})
        is_owner = sub.module_progress.enrollment.student.user_id == user.id
        is_reviewer = getattr(user, "role", "") in ("instructor", "admin") or user.is_staff
        if not (is_owner or is_reviewer):
            raise PermissionDenied("You do not have permission to access this submission.")
        return SubmissionService._serialize_submission(sub)

    @staticmethod
    @transaction.atomic
    def submit_review(reviewer_user, submission_id: str, data: dict) -> dict:
        is_reviewer = getattr(reviewer_user, "role", "") in ("instructor", "admin") or reviewer_user.is_staff
        if not is_reviewer:
            raise PermissionDenied("Only authorised reviewers can review and grade submissions.")

        sub = StudentSubmission.objects.select_related("module_progress__module").filter(id=submission_id).first()
        if sub is None:
            raise ValidationError({"submission": ["Submission not found."]})

        review_status = str(data.get("review_status", "")).strip()
        valid_review_statuses = {
            StudentSubmission.Status.UNDER_REVIEW,
            StudentSubmission.Status.FEEDBACK_AVAILABLE,
            StudentSubmission.Status.REVISION_REQUESTED,
            StudentSubmission.Status.APPROVED,
        }
        if review_status not in valid_review_statuses:
            raise ValidationError({"review_status": ["Invalid review status."]})

        feedback_text = str(data.get("feedback_text", "")).strip()
        if not feedback_text:
            raise ValidationError({"feedback_text": ["Overall feedback is required."]})

        criterion_scores = data.get("criterion_scores") or {}
        if sub.module_progress.module.number == 6 and criterion_scores:
            for key, max_w in MODULE06_RUBRIC_WEIGHTS.items():
                if key in criterion_scores:
                    val = float(criterion_scores[key])
                    if val < 0 or val > max_w:
                        raise ValidationError({key: [f"Criterion '{key}' score must be between 0 and {max_w}."]})

        SubmissionFeedback.objects.create(
            submission=sub,
            author=reviewer_user,
            source=SubmissionFeedback.Source.INSTRUCTOR,
            feedback_text=feedback_text,
            criterion_scores_json=criterion_scores,
            strengths_json=data.get("strengths") or [],
            improvement_areas_json=data.get("improvement_areas") or [],
            recommended_changes_json=data.get("recommended_changes") or [],
            review_status=review_status,
        )

        sub.status = review_status
        sub.save(update_fields=["status", "updated_at"])

        AuditLog.objects.create(
            actor=reviewer_user,
            action="submission_reviewed",
            target_model="StudentSubmission",
            target_id=str(sub.id),
            details_json={"review_status": review_status, "version": sub.version},
        )
        return SubmissionService._serialize_submission(sub)
