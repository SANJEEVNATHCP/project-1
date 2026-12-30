from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.ai_services.prompt_lab_service import PromptLabService
from apps.progress.services import ProgressionService
from apps.students.models import StudentProfile


def _get_student_for_m11(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    ProgressionService._get_accessible_module_progress(profile, 11)
    return profile


class PromptLabTaskListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_for_m11(request.user)
        return Response(PromptLabService.list_tasks(student), status=status.HTTP_200_OK)


class PromptLabPreviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        _get_student_for_m11(request.user)
        preview = PromptLabService.validate_and_build_preview(request.data)
        return Response(preview, status=status.HTTP_200_OK)


class PromptLabPromptListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_for_m11(request.user)
        task_id = request.query_params.get("task_id")
        return Response(
            {
                "prompts": PromptLabService.list_versions(student, task_id=task_id),
                "progress": PromptLabService.get_progress(student),
            },
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        student = _get_student_for_m11(request.user)
        created = PromptLabService.create_and_run_prompt(student, request.data)
        return Response(
            {
                "prompt": created,
                "progress": PromptLabService.get_progress(student),
            },
            status=status.HTTP_201_CREATED,
        )


class PromptLabPromptDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, prompt_id):
        student = _get_student_for_m11(request.user)
        return Response(PromptLabService.get_prompt(student, str(prompt_id)), status=status.HTTP_200_OK)


class PromptLabSelectFinalView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, prompt_id):
        student = _get_student_for_m11(request.user)
        updated = PromptLabService.select_final_prompt(student, str(prompt_id))
        return Response(
            {
                "prompt": updated,
                "progress": PromptLabService.get_progress(student),
            },
            status=status.HTTP_200_OK,
        )


class PromptLabCompareView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_for_m11(request.user)
        v1 = request.query_params.get("v1")
        v2 = request.query_params.get("v2")
        if not v1 or not v2:
            raise ValidationError({"detail": ["Both v1 and v2 prompt IDs are required."]})
        return Response(PromptLabService.compare_versions(student, v1, v2), status=status.HTTP_200_OK)


class PromptLabProgressView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_for_m11(request.user)
        return Response(PromptLabService.get_progress(student), status=status.HTTP_200_OK)
