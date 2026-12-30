from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentProfile

from .services import ProgressionService, WorkspaceIncompleteError


def _get_student_profile(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class ProgressOverviewView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_profile(request.user)
        return Response(ProgressionService.get_overview(student), status=status.HTTP_200_OK)


class CurrentModuleView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_profile(request.user)
        overview = ProgressionService.get_overview(student)
        detail = ProgressionService.get_module_detail(student, overview["current_module_number"])
        return Response(detail, status=status.HTTP_200_OK)


class ModuleDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, module_number: int):
        student = _get_student_profile(request.user)
        return Response(
            ProgressionService.get_module_detail(student, module_number),
            status=status.HTTP_200_OK,
        )


class CurrentStepView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, module_number: int):
        student = _get_student_profile(request.user)
        detail = ProgressionService.get_module_detail(student, module_number)
        current = next(
            (s for s in detail["steps"] if s["step_type"] == detail["current_step"]),
            detail["steps"][0] if detail["steps"] else None,
        )
        return Response(
            {
                "module_number": module_number,
                "current_step": detail["current_step"],
                "step": current,
            },
            status=status.HTTP_200_OK,
        )


class CompleteStepView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, module_number: int, step_type: str):
        student = _get_student_profile(request.user)
        activity_state = request.data.get("activity_state")
        try:
            detail = ProgressionService.complete_step(
                student,
                module_number,
                step_type,
                activity_state=activity_state,
            )
            return Response(detail, status=status.HTTP_200_OK)
        except WorkspaceIncompleteError as exc:
            return Response(exc.payload, status=status.HTTP_409_CONFLICT)


class StartAssessmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, module_number: int):
        student = _get_student_profile(request.user)
        data = ProgressionService.start_assessment(student, module_number)
        return Response(data, status=status.HTTP_201_CREATED)


class SubmitAssessmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, module_number: int):
        student = _get_student_profile(request.user)
        data = ProgressionService.submit_assessment(
            student,
            module_number,
            attempt_id=request.data.get("attempt_id"),
            answers=request.data.get("answers"),
            score=request.data.get("score"),
            critical_failure=bool(request.data.get("critical_failure", False)),
            feedback_summary=request.data.get("feedback_summary", ""),
        )
        return Response(data, status=status.HTTP_200_OK)


class AssessmentAttemptsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, module_number: int):
        student = _get_student_profile(request.user)
        return Response(
            {"attempts": ProgressionService.get_attempts(student, module_number)},
            status=status.HTTP_200_OK,
        )


class RetryAssessmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, module_number: int):
        student = _get_student_profile(request.user)
        data = ProgressionService.start_assessment(student, module_number)
        return Response(data, status=status.HTTP_201_CREATED)


class CompleteModuleView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, module_number: int):
        student = _get_student_profile(request.user)
        overview = ProgressionService.complete_module(student, module_number)
        return Response(overview, status=status.HTTP_200_OK)


class UnlockedModulesView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_profile(request.user)
        return Response(
            {"modules": ProgressionService.get_unlocked_modules(student)},
            status=status.HTTP_200_OK,
        )
