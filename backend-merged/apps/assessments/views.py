from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.curriculum.models import Module
from apps.notifications.models import Notification
from apps.progress.services import is_unlocked, record_mastery
from .models import AssessmentAttempt

class QuestionsView(APIView):
    """Questions WITHOUT correct answers — scoring is server-side only.

    Body stays a list (existing frontend): [{id, text, choices}].
    Pass threshold / count are explicit in X-Boss-Pass-Score and
    X-Boss-Question-Count headers, and in module detail + submit.
    """
    def get(self, request, number):
        module = get_object_or_404(Module, number=number)
        if not is_unlocked(request.user, number):
            return Response({"detail": "Module locked."}, status=403)
        questions = list(module.questions.order_by("id"))
        response = Response([{"id": q.id, "text": q.text, "choices": q.choices}
                             for q in questions])
        response["X-Boss-Pass-Score"] = str(module.boss_pass_score)
        response["X-Boss-Question-Count"] = str(len(questions))
        response["X-Boss-Module"] = str(module.number)
        return response

class SubmitView(APIView):
    """Boss challenge / mastery assessment. Idempotent via idempotency_key."""
    def post(self, request, number):
        module = get_object_or_404(Module, number=number)
        if not is_unlocked(request.user, number):
            return Response({"detail": "Module locked."}, status=403)
        key = request.data.get("idempotency_key") or f"assess:{request.user.id}:{number}:{request.data.get('attempt_token','')}"
        existing = AssessmentAttempt.objects.filter(idempotency_key=key).first()
        if existing:
            return Response({"score": existing.score, "passed": existing.passed,
                             "duplicate": True,
                             "pass_score": module.boss_pass_score,
                             "question_count": module.questions.count()})
        answers = request.data.get("answers") or {}
        if not isinstance(answers, dict):
            return Response({"detail": "answers must be an object of "
                                       "question_id -> choice_index."},
                            status=400)
        questions = list(module.questions.order_by("id"))
        if not questions:
            return Response({"detail": "No questions seeded for this module."}, status=400)
        correct = sum(1 for q in questions if str(answers.get(str(q.id), answers.get(q.id))) == str(q.correct_index))
        score = round(100 * correct / len(questions))
        with transaction.atomic():
            attempt = AssessmentAttempt.objects.create(
                user=request.user, module=module, score=score,
                passed=score >= module.boss_pass_score, answers=answers, idempotency_key=key)
            _, passed = record_mastery(request.user, module, score)
            if passed:
                Notification.objects.create(user=request.user, title=f"Module {number} mastered",
                                            body=f"Score {score}. Next module unlocked.")
        return Response({"score": score, "passed": passed,
                         "pass_score": module.boss_pass_score,
                         "correct_count": correct,
                         "question_count": len(questions)})
