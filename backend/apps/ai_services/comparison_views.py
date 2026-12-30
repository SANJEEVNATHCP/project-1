from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentProfile

from .comparison_service import AIOutputComparisonService
from .module10_comparisons_seed import EVALUATION_CRITERIA


def _get_student(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class ComparisonScenarioListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(AIOutputComparisonService.list_scenarios(student), status=status.HTTP_200_OK)


class ComparisonScenarioDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, scenario_id):
        student = _get_student(request.user)
        return Response(
            AIOutputComparisonService.get_scenario_detail(student, str(scenario_id)),
            status=status.HTTP_200_OK,
        )


class ComparisonOutputsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, scenario_id):
        return Response(AIOutputComparisonService.get_outputs(str(scenario_id)), status=status.HTTP_200_OK)


class ComparisonCriteriaView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"criteria": EVALUATION_CRITERIA}, status=status.HTTP_200_OK)


class ComparisonEvaluateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, scenario_id):
        student = _get_student(request.user)
        return Response(
            AIOutputComparisonService.evaluate_outputs(student, str(scenario_id), request.data),
            status=status.HTTP_200_OK,
        )


class ComparisonVerifyClaimsView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, scenario_id):
        student = _get_student(request.user)
        return Response(
            AIOutputComparisonService.verify_claims(student, str(scenario_id), request.data),
            status=status.HTTP_200_OK,
        )


class ComparisonSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, scenario_id):
        student = _get_student(request.user)
        return Response(
            AIOutputComparisonService.submit_decision(student, str(scenario_id), request.data),
            status=status.HTTP_200_OK,
        )


class ComparisonProgressView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(AIOutputComparisonService.get_progress(student), status=status.HTTP_200_OK)
