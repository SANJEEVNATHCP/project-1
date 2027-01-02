from django.contrib.auth import get_user_model
from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.curriculum.models import Topic
from .models import Note, StepCompletion, VideoProgress
from .services import (award_xp, certificate_payload, compute_xp, is_unlocked,
                       progress_stats)

class CompleteStepView(APIView):
    def post(self, request):
        topic = get_object_or_404(Topic.objects.select_related("module"), id=request.data.get("topic_id"))
        step = (request.data.get("step") or "learn")[:40]
        if not is_unlocked(request.user, topic.module.number):
            return Response({"detail": "Module locked."}, status=403)
        _, created = StepCompletion.objects.get_or_create(user=request.user, topic=topic, step=step)
        award_xp(request.user, 10, f"Step {step} topic {topic.id}",
                 f"step:{request.user.id}:{topic.id}:{step}")
        # xp_total is the same total certificate/leaderboard show
        # (ledger reconciled with real progress + simulator XP).
        return Response({"completed": True, "new": created,
                         "xp_total": compute_xp(request.user)})

class CertificateView(APIView):
    """GET /api/v1/progress/certificate/ (auth).

    Computed from real progress/attempts/simulator runs only.
    eligible is true only at 18/18 modules mastered; issued_date is
    null until then. Same payload serves the home XP/badges summary
    for in-progress students. See services.certificate_payload.
    """
    permission_classes = [IsAuthenticated]
    def get(self, request):
        return Response(certificate_payload(request.user))

# Home progress summary = same real payload (XP, badges, counts).
SummaryView = CertificateView

class LeaderboardView(APIView):
    """Opt-in students only, ranked by the same XP as the certificate.

    Body stays a list (existing frontend): [{rank, username, xp,
    modules_mastered, is_self}] top 50. Own rank/XP/opt-in are also in
    X-Own-Rank / X-Own-XP / X-Own-Opted-In headers so a student
    outside the top 50 (or not opted in) still sees where they stand
    without being listed publicly.
    """
    def get(self, request):
        students = list(get_user_model().objects.filter(
            leaderboard_opt_in=True, role="student"))
        stats = progress_stats([u.id for u in students])
        ranked = sorted(
            students,
            key=lambda u: (-stats[u.id]["xp"], -len(stats[u.id]["mastered"]),
                           u.username))
        rows, own_rank, own_xp = [], None, None
        for i, u in enumerate(ranked, start=1):
            if u.id == request.user.id:
                own_rank, own_xp = i, stats[u.id]["xp"]
            if i <= 50:
                rows.append({"rank": i, "username": u.username,
                             "xp": stats[u.id]["xp"],
                             "modules_mastered": len(stats[u.id]["mastered"]),
                             "is_self": u.id == request.user.id})
        if own_xp is None:  # not opted in / not a student: private XP only
            own_xp = compute_xp(request.user)
        response = Response(rows)
        response["X-Own-Rank"] = str(own_rank) if own_rank else ""
        response["X-Own-XP"] = str(own_xp)
        response["X-Own-Opted-In"] = (
            "true" if getattr(request.user, "leaderboard_opt_in", False)
            else "false")
        return response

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
