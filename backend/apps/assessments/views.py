from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentProfile

from .services import AssessmentEngineService


def _get_student(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class ModuleAssessmentDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, module_number: int):
        student = _get_student(request.user)
        return Response(
            AssessmentEngineService.get_assessment_detail(student, module_number),
            status=status.HTTP_200_OK,
        )


class AssessmentStartView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, module_number: int):
        student = _get_student(request.user)
        return Response(
            AssessmentEngineService.start_attempt(student, module_number),
            status=status.HTTP_201_CREATED,
        )


class SimulationEvaluateView(APIView):
    """Prompt 28: server-side evaluation of a simulation execution.
    Scores are computed from execution evidence — client criterion_scores
    are deliberately not accepted here."""
    permission_classes = [IsAuthenticated]

    def post(self, request, execution_id: str):
        from apps.simulator_engine.evaluation import SimulationEvaluationService
        result = SimulationEvaluationService.evaluate_execution(_get_student(request.user), execution_id)
        return Response(result, status=status.HTTP_201_CREATED)


class ModuleRubricView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, module_number: int):
        from apps.simulator_engine.evaluation import SimulationEvaluationService
        return Response(SimulationEvaluationService.get_rubric(module_number))


class ModuleFeedbackHistoryView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, module_number: int):
        from apps.simulator_engine.evaluation import SimulationEvaluationService
        return Response(SimulationEvaluationService.feedback_history(_get_student(request.user), module_number))


class AssessmentSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, module_number: int):
        student = _get_student(request.user)
        result = AssessmentEngineService.submit_attempt(
            student,
            module_number,
            attempt_id=request.data.get("attempt_id"),
            answers=request.data.get("answers"),
            criterion_scores=request.data.get("criterion_scores"),
            triggered_critical_failures=request.data.get("triggered_critical_failures"),
            score=request.data.get("score"),
            critical_failure=bool(request.data.get("critical_failure", False)),
            reviewer_feedback=request.data.get("reviewer_feedback", ""),
        )
        return Response(result, status=status.HTTP_200_OK)
