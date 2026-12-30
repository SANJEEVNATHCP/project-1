from rest_framework.response import Response
from rest_framework.views import APIView
from .engine import SCENARIO, run_google_ads
from .models import SimulationRun
from .tasks import TASK_BY_ID, grade_task, public_tasks

class ScenarioView(APIView):
    """AdLab Simulator scenario (simulated educational data)."""
    def get(self, request):
        return Response(SCENARIO)

class SubmitView(APIView):
    def post(self, request):
        inputs = request.data.get("inputs") or {}
        # Engine-version prefix: stored runs from older engine versions must not
        # be returned after simulator logic changes.
        key = "adlab-engine-v2:" + (request.data.get("idempotency_key") or f"sim:{request.user.id}:{hash(str(sorted(inputs.items())))}")
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=key,
            defaults={"user": request.user, "scenario": "adlab-module-06",
                      "inputs": inputs, "result": run_google_ads(inputs)})
        return Response({"result": run.result, "duplicate": not created})

def _task_progress(user):
    """Best score / passed / XP per task from stored grading runs."""
    progress = {}
    runs = SimulationRun.objects.filter(
        user=user, scenario__startswith="adlab-task-").order_by("created_at")
    for run in runs:
        try:
            task_id = int(run.scenario.rsplit("-", 1)[1])
        except (ValueError, IndexError):
            continue
        report = run.result or {}
        entry = progress.setdefault(task_id, {"task_id": task_id, "attempts": 0,
                                              "best_score": 0, "passed": False, "xp": 0})
        entry["attempts"] += 1
        entry["best_score"] = max(entry["best_score"], report.get("score") or 0)
        if report.get("passed"):
            entry["passed"] = True
            entry["xp"] = TASK_BY_ID[task_id]["xp"] if task_id in TASK_BY_ID else 0
    return progress

class TaskListView(APIView):
    """10 sequential AdLab missions + this student's progress."""
    def get(self, request):
        data = public_tasks()
        progress = _task_progress(request.user)
        data["progress"] = [progress[k] for k in sorted(progress)]
        data["xp_earned"] = sum(p["xp"] for p in progress.values())
        data["passed_count"] = sum(1 for p in progress.values() if p["passed"])
        return Response(data)

class TaskGradeView(APIView):
    """Grade one task attempt; sequential unlock enforced server-side."""
    def post(self, request):
        task_id = request.data.get("task_id")
        inputs = request.data.get("inputs") or {}
        if str(task_id) not in {str(t) for t in TASK_BY_ID}:
            return Response({"detail": "Unknown task_id."}, status=400)
        task_id = int(task_id)
        if task_id > 1:
            progress = _task_progress(request.user)
            if not progress.get(task_id - 1, {}).get("passed"):
                return Response(
                    {"detail": f"Task {task_id} is locked. Pass task {task_id - 1} first."},
                    status=403)
        report = grade_task(task_id, inputs,
                            explanation_correct=bool(request.data.get("explanation_correct")))
        attempt = request.data.get("attempt_id") or hash(str(sorted(inputs.items())))
        SimulationRun.objects.get_or_create(
            idempotency_key=f"adlab-task:{request.user.id}:{task_id}:{attempt}",
            defaults={"user": request.user, "scenario": f"adlab-task-{task_id}",
                      "inputs": inputs,
                      "result": {k: v for k, v in report.items() if k != "result"}})
        return Response(report)
