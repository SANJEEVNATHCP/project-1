from django.contrib.auth import get_user_model
from django.db.models import Sum
from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.curriculum.models import Topic
from .models import Note, StepCompletion, VideoProgress, XPLedger
from .services import award_xp, is_unlocked

class CompleteStepView(APIView):
    def post(self, request):
        topic = get_object_or_404(Topic.objects.select_related("module"), id=request.data.get("topic_id"))
        step = (request.data.get("step") or "learn")[:40]
        if not is_unlocked(request.user, topic.module.number):
            return Response({"detail": "Module locked."}, status=403)
        _, created = StepCompletion.objects.get_or_create(user=request.user, topic=topic, step=step)
        award_xp(request.user, 10, f"Step {step} topic {topic.id}",
                 f"step:{request.user.id}:{topic.id}:{step}")
        total = XPLedger.objects.filter(user=request.user).aggregate(s=Sum("amount"))["s"] or 0
        return Response({"completed": True, "new": created, "xp_total": total})

class LeaderboardView(APIView):
    def get(self, request):
        rows = (get_user_model().objects.filter(leaderboard_opt_in=True, role="student")
                .annotate(xp=Sum("xp_entries__amount")).order_by("-xp")[:50])
        return Response([{"username": u.username, "xp": u.xp or 0} for u in rows])

class NoteView(APIView):
    def put(self, request):
        topic = get_object_or_404(Topic, id=request.data.get("topic_id"))
        note, _ = Note.objects.update_or_create(user=request.user, topic=topic,
                                                defaults={"text": request.data.get("text", "")})
        return Response({"topic_id": topic.id, "text": note.text})

class VideoProgressView(APIView):
    def put(self, request):
        topic = get_object_or_404(Topic, id=request.data.get("topic_id"))
        vp, _ = VideoProgress.objects.update_or_create(
            user=request.user, topic=topic,
            defaults={"seconds_watched": int(request.data.get("seconds_watched", 0)),
                      "completed": bool(request.data.get("completed", False))})
        return Response({"topic_id": topic.id, "seconds_watched": vp.seconds_watched, "completed": vp.completed})
