"""Thin DRF views for the generic engine. Business logic lives in service.py."""
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentProfile

from .service import (
    SimulationExecutionService,
    serialize_execution,
    serialize_simulation,
)


def _student(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class SimulationListView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        return Response({"simulations": SimulationExecutionService.list_simulations(_student(request.user))})


class AdminSimulationCatalogueView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request):
        return Response(SimulationExecutionService.admin_catalogue(request.user))


class AdminExecutionsView(APIView):
    """Prompt 29 §12: administrators inspect execution records/errors.
    Students are rejected (403) — private records stay private."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.simulators.models import SimulationExecution
        role = getattr(request.user, "role", "student")
        if not (getattr(request.user, "is_staff", False) or role in ("admin", "instructor")):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied(detail="ADMIN_ONLY")
        qs = SimulationExecution.objects.select_related("simulation", "student").order_by("-created_at")
        if request.query_params.get("module_number"):
            qs = qs.filter(simulation__module__number=request.query_params["module_number"])
        if request.query_params.get("slug"):
            qs = qs.filter(simulation__slug=request.query_params["slug"])
        rows = []
        for ex in qs[:200]:
            row = serialize_execution(ex)
            row["student_email"] = ex.student.user.email
            rows.append(row)
        return Response({"executions": rows})


class SimulationDetailView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request, slug):
        student = _student(request.user)
        sim = SimulationExecutionService.get_simulation(student, slug)
        mp = SimulationExecutionService._progress_for(student, sim)
        accessible = bool(mp and mp.status != "locked")
        return Response({**serialize_simulation(sim, accessible),
                         "history": SimulationExecutionService.history(student, slug)})


class SimulationStartView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request, slug):
        ex = SimulationExecutionService.start(_student(request.user), slug)
        return Response(serialize_execution(ex), status=status.HTTP_201_CREATED)


class SimulationExecuteDirectView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request, slug):
        ex = SimulationExecutionService.execute(_student(request.user), slug=slug, inputs=request.data)
        code = status.HTTP_201_CREATED if ex.status == "completed" else status.HTTP_422_UNPROCESSABLE_ENTITY
        return Response(serialize_execution(ex), status=code)


class SimulationHistoryView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request, slug):
        return Response({"executions": SimulationExecutionService.history(_student(request.user), slug)})


class SimulationCompareView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request, slug):
        result = SimulationExecutionService.compare(
            _student(request.user), slug,
            request.query_params.get("from_run"), request.query_params.get("to_run"))
        return Response(result)


class ExecutionDetailView(APIView):
    permission_classes = [IsAuthenticated]
    def get(self, request, execution_id):
        ex = SimulationExecutionService._own_execution(_student(request.user), execution_id)
        return Response(serialize_execution(ex))


class ExecutionInputsView(APIView):
    permission_classes = [IsAuthenticated]
    def put(self, request, execution_id):
        ex = SimulationExecutionService.save_inputs(_student(request.user), execution_id, request.data)
        return Response(serialize_execution(ex))


class ExecutionExecuteView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request, execution_id):
        ex = SimulationExecutionService.execute(_student(request.user), execution_id=execution_id, inputs=request.data)
        code = status.HTTP_200_OK if ex.status == "completed" else status.HTTP_422_UNPROCESSABLE_ENTITY
        return Response(serialize_execution(ex), status=code)


class ExecutionSubmitView(APIView):
    permission_classes = [IsAuthenticated]
    def post(self, request, execution_id):
        ex = SimulationExecutionService.submit_for_assessment(_student(request.user), execution_id)
        return Response(serialize_execution(ex))
