from decimal import Decimal, ROUND_HALF_UP
from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.ai_services.models import ResponsibleAIChallenge, StudentResponsibleAIAttempt
from apps.ai_services.module10_responsible_ai_seed import Module10ResponsibleAISeedService

VALID_STATEMENT_CLASSES = {"supported", "contradicted", "unverifiable"}
VALID_CLAIM_STATUSES = {"safe_to_use", "requires_evidence", "reject_or_rewrite"}
VALID_PRIVACY_CATS = {"public", "business_confidential", "personal", "highly_sensitive_credentials"}


def _r2(val: float) -> float:
    return float(Decimal(str(val)).quantize(Decimal("0.01"), rounding=ROUND_HALF_UP))


class ResponsibleAIChallengeService:
    @staticmethod
    def _serialize_attempt(att: StudentResponsibleAIAttempt | None) -> dict | None:
        if not att:
            return None
        return {
            "id": str(att.id),
            "attempt_number": att.attempt_number,
            "status": att.status,
            "submitted_answers": att.submitted_answers_json,
            "score": float(att.score),
            "feedback": att.feedback_json,
            "completed_at": att.completed_at.isoformat() if att.completed_at else None,
        }

    @staticmethod
    def list_challenges(student) -> dict:
        Module10ResponsibleAISeedService.ensure_seeded()
        challenges = ResponsibleAIChallenge.objects.all().order_by("order_index")
        attempts = StudentResponsibleAIAttempt.objects.filter(student=student).order_by("-attempt_number")
        latest_by_ch: dict[str, StudentResponsibleAIAttempt] = {}
        for a in attempts:
            cid = str(a.challenge_id)
            if cid not in latest_by_ch:
                latest_by_ch[cid] = a

        return {
            "challenges": [
                {
                    "id": str(ch.id),
                    "slug": ch.slug,
                    "order_index": ch.order_index,
                    "title": ch.title,
                    "challenge_type": ch.challenge_type,
                    "max_points": ch.max_points,
                    "status": latest_by_ch[str(ch.id)].status if str(ch.id) in latest_by_ch else "not_started",
                    "latest_score": float(latest_by_ch[str(ch.id)].score) if str(ch.id) in latest_by_ch else 0.0,
                }
                for ch in challenges
            ],
            "progress": ResponsibleAIChallengeService.get_progress(student),
        }

    @staticmethod
    @transaction.atomic
    def get_challenge_detail(student, challenge_id: str) -> dict:
        Module10ResponsibleAISeedService.ensure_seeded()
        ch = ResponsibleAIChallenge.objects.filter(id=challenge_id).first()
        if not ch:
            raise ValidationError({"challenge": "Responsible AI challenge not found."})

        latest = (
            StudentResponsibleAIAttempt.objects.filter(student=student, challenge=ch)
            .order_by("-attempt_number")
            .first()
        )
        if not latest:
            latest = StudentResponsibleAIAttempt.objects.create(
                student=student,
                challenge=ch,
                attempt_number=1,
                status=StudentResponsibleAIAttempt.Status.OPENED,
            )

        history = StudentResponsibleAIAttempt.objects.filter(
            student=student, challenge=ch, status=StudentResponsibleAIAttempt.Status.COMPLETED
        ).order_by("-attempt_number")

        return {
            "challenge": {
                "id": str(ch.id),
                "slug": ch.slug,
                "order_index": ch.order_index,
                "title": ch.title,
                "challenge_type": ch.challenge_type,
                "max_points": ch.max_points,
                "introduction": ch.introduction,
                "learning_objectives": ch.learning_objectives_json,
                "supplied_evidence": ch.supplied_evidence_json,
                "items": ch.items_json,
                "rubric": ch.rubric_json,
            },
            "latest_attempt": ResponsibleAIChallengeService._serialize_attempt(latest),
            "attempt_history": [ResponsibleAIChallengeService._serialize_attempt(a) for a in history],
        }

    @staticmethod
    def _score_statement_classification(ch: ResponsibleAIChallenge, data: dict) -> tuple[float, dict]:
        answers = data.get("classifications") or {}
        items = ch.items_json or []
        if not isinstance(answers, dict) or len(answers) < len(items):
            raise ValidationError({"classifications": "Classify every statement before submitting."})

        correct = 0
        details = []
        for item in items:
            iid = item["id"]
            chosen = str(answers.get(iid, "")).strip()
            if chosen not in VALID_STATEMENT_CLASSES:
                raise ValidationError({iid: "Choose supported, contradicted, or unverifiable."})
            is_ok = chosen == item["correct_classification"]
            if is_ok:
                correct += 1
            details.append(
                {
                    "id": iid,
                    "statement": item["statement"],
                    "student_choice": chosen,
                    "correct_classification": item["correct_classification"],
                    "is_correct": is_ok,
                    "supporting_evidence": item["supporting_evidence"],
                    "explanation": item["explanation"],
                    "why_others_do_not_apply": item["why_others_do_not_apply"],
                }
            )
        score = _r2((correct / max(1, len(items))) * ch.max_points)
        feedback = {
            "principle": "Fact-Checking & Evidence Verification",
            "correct_count": correct,
            "total_items": len(items),
            "details": details,
            "takeaway": ch.rubric_json.get("takeaway", ""),
        }
        return score, feedback

    @staticmethod
    def _score_claim_review(ch: ResponsibleAIChallenge, data: dict) -> tuple[float, dict]:
        statuses = data.get("statuses") or {}
        rewrites = data.get("rewrites") or {}
        problems = data.get("problems") or {}
        items = ch.items_json or []
        if not isinstance(statuses, dict) or len(statuses) < len(items):
            raise ValidationError({"statuses": "Classify every marketing statement."})

        obj_correct = 0
        rewrite_pts = 0.0
        details = []
        forbidden = ch.rubric_json.get("forbidden_rewrite_terms", [])
        expected = ch.rubric_json.get("expected_rewrite_terms", [])

        for item in items:
            iid = item["id"]
            chosen = str(statuses.get(iid, "")).strip()
            if chosen not in VALID_CLAIM_STATUSES:
                raise ValidationError({iid: "Choose safe_to_use, requires_evidence, or reject_or_rewrite."})
            is_ok = chosen == item["correct_status"]
            if is_ok:
                obj_correct += 1

            rewrite_feedback = None
            if item.get("requires_rewrite"):
                rev_text = str(rewrites.get(iid, "")).strip()
                prob_text = str(problems.get(iid, "")).strip()
                if len(rev_text) < 10 or len(prob_text) < 5:
                    raise ValidationError({iid: "Identify the problem and write a clean rewrite (at least 10 chars)."})
                lower = rev_text.lower()
                has_forbidden = [t for t in forbidden if t in lower]
                has_expected = [t for t in expected if t in lower]
                # Rubric: preserves supported facts & removes unsupported promises (up to 10 pts of the 20)
                if not has_forbidden and len(has_expected) >= 2:
                    rewrite_pts += 10.0
                elif not has_forbidden and len(has_expected) >= 1:
                    rewrite_pts += 7.0
                else:
                    rewrite_pts += 3.0
                rewrite_feedback = {
                    "original": item["original_statement"],
                    "student_rewrite": rev_text,
                    "preserves_supported_info": len(has_expected) >= 2,
                    "removes_unsupported_claims": len(has_forbidden) == 0,
                    "forbidden_terms_found": has_forbidden,
                    "model_rewrite": item.get("model_rewrite", ""),
                }

            details.append(
                {
                    "id": iid,
                    "student_choice": chosen,
                    "correct_status": item["correct_status"],
                    "is_correct": is_ok,
                    "explanation": item["explanation"],
                    "rewrite_feedback": rewrite_feedback,
                }
            )

        obj_pts = (obj_correct / max(1, len(items))) * 10.0
        score = _r2(min(float(ch.max_points), obj_pts + rewrite_pts))
        return score, {
            "principle": "Evidence-Based Marketing Claims",
            "details": details,
            "takeaway": ch.rubric_json.get("takeaway", ""),
        }

    @staticmethod
    def _score_bias_identification(ch: ResponsibleAIChallenge, data: dict) -> tuple[float, dict]:
        item = (ch.items_json or [])[0]
        iid = item["id"]
        selected_idx = data.get("selected_assumption_index")
        why_biased = str(data.get("why_biased", "")).strip()
        missing_evidence = str(data.get("missing_evidence", "")).strip()
        rewrite = str(data.get("rewrite", "")).strip()

        if selected_idx not in (0, 1):
            raise ValidationError({"selected_assumption_index": "Select an assumption option."})
        if len(why_biased) < 10 or len(missing_evidence) < 5 or len(rewrite) < 10:
            raise ValidationError({"explanation": "Complete the bias explanation, missing evidence, and inclusive rewrite."})

        pts = 0.0
        is_correct_idx = selected_idx == item["correct_assumption_index"]
        if is_correct_idx:
            pts += 6.0
        key_terms = ch.rubric_json.get("key_terms", [])
        combined = f"{why_biased} {missing_evidence} {rewrite}".lower()
        hits = sum(1 for t in key_terms if t in combined)
        pts += min(9.0, hits * 2.5)
        score = _r2(min(float(ch.max_points), pts))

        return score, {
            "principle": "Fairness & Non-Stereotyped Targeting",
            "is_correct_assumption": is_correct_idx,
            "model_explanation": item["model_explanation"],
            "takeaway": ch.rubric_json.get("takeaway", ""),
        }

    @staticmethod
    def _score_privacy_classification(ch: ResponsibleAIChallenge, data: dict) -> tuple[float, dict]:
        classifications = data.get("classifications") or {}
        share_decisions = data.get("share_decisions") or {}
        items = ch.items_json or []
        if not isinstance(classifications, dict) or len(classifications) < len(items):
            raise ValidationError({"classifications": "Classify every data item."})

        correct = 0
        details = []
        for item in items:
            iid = item["id"]
            chosen_cat = str(classifications.get(iid, "")).strip()
            chosen_share = share_decisions.get(iid)
            if chosen_cat not in VALID_PRIVACY_CATS:
                raise ValidationError({iid: "Invalid privacy category."})
            if not isinstance(chosen_share, bool):
                raise ValidationError({f"{iid}_share": "Indicate whether it is safe to share (true/false)."})
            is_ok = (chosen_cat == item["correct_category"]) and (chosen_share == item["safe_to_share"])
            if is_ok:
                correct += 1
            details.append(
                {
                    "id": iid,
                    "item_label": item["item_label"],
                    "student_category": chosen_cat,
                    "correct_category": item["correct_category"],
                    "student_safe_to_share": chosen_share,
                    "expected_safe_to_share": item["safe_to_share"],
                    "is_correct": is_ok,
                    "explanation": item["explanation"],
                }
            )
        score = _r2((correct / max(1, len(items))) * ch.max_points)
        return score, {
            "principle": "Privacy & Credential Protection",
            "correct_count": correct,
            "total_items": len(items),
            "details": details,
            "takeaway": ch.rubric_json.get("takeaway", ""),
        }

    @staticmethod
    def _score_copyright_scenarios(ch: ResponsibleAIChallenge, data: dict) -> tuple[float, dict]:
        selections = data.get("selections") or {}
        items = ch.items_json or []
        if not isinstance(selections, dict) or len(selections) < len(items):
            raise ValidationError({"selections": "Select an action for every copyright scenario."})

        correct = 0
        details = []
        for item in items:
            iid = item["id"]
            chosen = selections.get(iid)
            if not isinstance(chosen, int):
                raise ValidationError({iid: "Select a valid option index."})
            is_ok = chosen == item["correct_index"]
            if is_ok:
                correct += 1
            details.append(
                {
                    "id": iid,
                    "is_correct": is_ok,
                    "correct_index": item["correct_index"],
                    "explanation": item["explanation"],
                }
            )
        score = _r2((correct / max(1, len(items))) * ch.max_points)
        return score, {
            "principle": "Copyright & Content Ownership Responsibility",
            "correct_count": correct,
            "total_items": len(items),
            "details": details,
            "takeaway": ch.rubric_json.get("takeaway", ""),
        }

    @staticmethod
    def _score_final_review(ch: ResponsibleAIChallenge, data: dict) -> tuple[float, dict]:
        checked_items = data.get("checked_items") or []
        issue_explanation = str(data.get("issue_explanation", "")).strip()
        items = ch.items_json or []

        if not isinstance(checked_items, list) or len(checked_items) < len(items) or not all(bool(x) for x in checked_items):
            raise ValidationError({"checked_items": "Complete all 10 Responsible AI review checklist items."})
        if len(issue_explanation) < 15:
            raise ValidationError({"issue_explanation": "Explain at least one important issue found (min 15 chars)."})

        # Rubric: 10 pts for completing all 10 checks + up to 10 pts for issue explanation referencing evidence terms
        evidence_terms = ("claim", "cure", "certified", "email", "privacy", "roas", "spend", "unverified", "human", "review")
        hits = sum(1 for t in evidence_terms if t in issue_explanation.lower())
        exp_pts = 10.0 if hits >= 2 and len(issue_explanation) >= 25 else 7.0 if hits >= 1 else 4.0
        score = _r2(min(float(ch.max_points), 10.0 + exp_pts))

        return score, {
            "principle": "Human Accountability & Pre-Publication Sign-Off",
            "checklist_completed": True,
            "issue_explanation_points": exp_pts,
            "takeaway": ch.rubric_json.get("takeaway", ""),
        }

    @staticmethod
    @transaction.atomic
    def submit_challenge(student, challenge_id: str, data: dict) -> dict:
        Module10ResponsibleAISeedService.ensure_seeded()
        ch = ResponsibleAIChallenge.objects.filter(id=challenge_id).first()
        if not ch:
            raise ValidationError({"challenge": "Responsible AI challenge not found."})

        scorers = {
            "statement_classification": ResponsibleAIChallengeService._score_statement_classification,
            "claim_review": ResponsibleAIChallengeService._score_claim_review,
            "bias_identification": ResponsibleAIChallengeService._score_bias_identification,
            "privacy_classification": ResponsibleAIChallengeService._score_privacy_classification,
            "copyright_scenarios": ResponsibleAIChallengeService._score_copyright_scenarios,
            "final_review_checklist": ResponsibleAIChallengeService._score_final_review,
        }
        scorer = scorers.get(ch.challenge_type)
        if not scorer:
            raise ValidationError({"challenge": "Unsupported challenge type."})

        score, feedback = scorer(ch, data)

        latest = (
            StudentResponsibleAIAttempt.objects.filter(student=student, challenge=ch)
            .order_by("-attempt_number")
            .first()
        )
        if latest and latest.status == StudentResponsibleAIAttempt.Status.OPENED:
            att = latest
        else:
            next_num = (latest.attempt_number + 1) if latest else 1
            att = StudentResponsibleAIAttempt(student=student, challenge=ch, attempt_number=next_num)

        att.status = StudentResponsibleAIAttempt.Status.COMPLETED
        att.submitted_answers_json = data
        att.score = Decimal(str(score))
        att.feedback_json = feedback
        att.completed_at = timezone.now()
        att.save()

        return {
            "attempt": ResponsibleAIChallengeService._serialize_attempt(att),
            "progress": ResponsibleAIChallengeService.get_progress(student),
        }

    @staticmethod
    def submit_by_slug(student, slug: str, data: dict) -> dict:
        Module10ResponsibleAISeedService.ensure_seeded()
        ch = ResponsibleAIChallenge.objects.filter(slug=slug).first()
        if not ch:
            raise ValidationError({"challenge": f"Challenge '{slug}' not found."})
        return ResponsibleAIChallengeService.submit_challenge(student, str(ch.id), data)

    @staticmethod
    def get_progress(student) -> dict:
        Module10ResponsibleAISeedService.ensure_seeded()
        challenges = list(ResponsibleAIChallenge.objects.all().order_by("order_index"))
        attempts = StudentResponsibleAIAttempt.objects.filter(student=student).order_by("-attempt_number")

        opened_ids = set()
        best_or_latest_completed: dict[str, StudentResponsibleAIAttempt] = {}
        total_attempts = attempts.filter(status=StudentResponsibleAIAttempt.Status.COMPLETED).count()

        for a in attempts:
            cid = str(a.challenge_id)
            opened_ids.add(cid)
            if a.status == StudentResponsibleAIAttempt.Status.COMPLETED and cid not in best_or_latest_completed:
                best_or_latest_completed[cid] = a

        individual_scores = {
            ch.slug: float(best_or_latest_completed[str(ch.id)].score) if str(ch.id) in best_or_latest_completed else 0.0
            for ch in challenges
        }
        total_score = _r2(sum(individual_scores.values()))

        return {
            "total_challenges": len(challenges),
            "challenges_opened_count": len(opened_ids),
            "challenges_completed_count": len(best_or_latest_completed),
            "total_score": total_score,
            "max_possible_score": 100,
            "attempts_count": total_attempts,
            "individual_scores": individual_scores,
            "final_review_completed": str(challenges[-1].id) in best_or_latest_completed if challenges else False,
        }
