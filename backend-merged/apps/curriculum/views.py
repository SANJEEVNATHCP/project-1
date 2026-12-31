from django.shortcuts import get_object_or_404
from rest_framework.response import Response
from rest_framework.views import APIView
from apps.progress.models import ModuleProgress
from apps.progress.services import is_unlocked
from .models import Module

class ModuleListView(APIView):
    def get(self, request):
        modules = (Module.objects.select_related("phase")
                   .prefetch_related("topics").order_by("number"))
        progress = {p.module_id: p for p in ModuleProgress.objects.filter(user=request.user)}
        data = []
        for m in modules:
            p = progress.get(m.id)
            data.append({"number": m.number, "title": m.title, "phase": m.phase.number,
                         "boss_pass_score": m.boss_pass_score,
                         "status": p.status if p else ("active" if m.number == 1 else "locked"),
                         "best_score": p.best_score if p else 0,
                         "topics": [{"id": t.id, "title": t.title, "order": t.order} for t in m.topics.all()]})
        return Response(data)

class ModuleDetailView(APIView):
    def get(self, request, number):
        module = get_object_or_404(Module.objects.select_related("phase")
                                   .prefetch_related("topics__lessons", "topics__activities"), number=number)
        if not is_unlocked(request.user, number):
            return Response({"detail": "Module locked. Master the previous module first."}, status=403)
        return Response({
            "number": module.number, "title": module.title, "phase": module.phase.number,
            "boss_pass_score": module.boss_pass_score,
            "boss_question_count": module.questions.count(),
            "topics": [{"id": t.id, "title": t.title,
                        "lessons": [{"id": l.id, "title": l.title, "body": l.body, "is_draft": l.is_draft}
                                    for l in t.lessons.all()],
                        "activities": [{"id": a.id, "title": a.title, "xp": a.xp} for a in t.activities.all()]}
                       for t in module.topics.all()]})
