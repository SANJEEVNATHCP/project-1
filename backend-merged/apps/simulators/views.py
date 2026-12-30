from rest_framework.response import Response
from rest_framework.views import APIView
from .engine import SCENARIO, run_google_ads
from .models import SimulationRun

class ScenarioView(APIView):
    """AdLab Simulator scenario (simulated educational data)."""
    def get(self, request):
        return Response(SCENARIO)

class SubmitView(APIView):
    def post(self, request):
        inputs = request.data.get("inputs") or {}
        key = request.data.get("idempotency_key") or f"sim:{request.user.id}:{hash(str(sorted(inputs.items())))}"
        run, created = SimulationRun.objects.get_or_create(
            idempotency_key=key,
            defaults={"user": request.user, "scenario": "adlab-module-06",
                      "inputs": inputs, "result": run_google_ads(inputs)})
        return Response({"result": run.result, "duplicate": not created})
