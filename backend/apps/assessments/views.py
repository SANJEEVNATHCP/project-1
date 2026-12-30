from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.curriculum.models import Module
from apps.notifications.models import Notification
from apps.progress.services import is_unlocked, record_mastery
from .models import AssessmentAttempt

class QuestionsView(APIView):
    """Questions WITHOUT correct answers — scoring is server-side only."""
    def get(self, request, number):
        module = get_object_or_404(Module, number=number)
        if not is_unlocked(request.user, number):
            return Response({"detail": "Module locked."}, status=403)
        return Response([{"id": q.id, "text": q.text, "choices": q.choices}
                         for q in module.questions.all()])

class SubmitView(APIView):
    """Boss challenge / mastery assessment. Idempotent via idempotency_key."""
    def post(self, request, number):
        module = get_object_or_404(Module, number=number)
        if not is_unlocked(request.user, number):
            return Response({"detail": "Module locked."}, status=403)
        key = request.data.get("idempotency_key") or f"assess:{request.user.id}:{number}:{request.data.get('attempt_token','')}"
        existing = AssessmentAttempt.objects.filter(idempotency_key=key).first()
        if existing:
            return Response({"score": existing.score, "passed": existing.passed, "duplicate": True})
        answers = request.data.get("answers") or {}
        questions = list(module.questions.all())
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
        return Response({"score": score, "passed": passed, "pass_score": module.boss_pass_score})
