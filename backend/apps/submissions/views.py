from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentProfile

from .services import SubmissionService


def _get_student(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class ProjectWorkspaceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(SubmissionService.get_workspace_overview(student), status=status.HTTP_200_OK)


class SubmissionDraftView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request, module_number: int, submission_type: str):
        student = _get_student(request.user)
        sub = SubmissionService.save_draft(
            student, module_number, submission_type, request.data.get("payload_json", {})
        )
        return Response(sub, status=status.HTTP_200_OK)


class SubmissionSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, module_number: int, submission_type: str):
        student = _get_student(request.user)
        sub = SubmissionService.submit_deliverable(
            student, module_number, submission_type, request.data.get("payload_json", {})
        )
        return Response(sub, status=status.HTTP_200_OK)


class SubmissionAttachmentView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, submission_id):
        att = SubmissionService.add_attachment(request.user, str(submission_id), request.data)
        return Response(att, status=status.HTTP_201_CREATED)


class SubmissionDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, submission_id):
        sub = SubmissionService.get_submission_for_user(request.user, str(submission_id))
        return Response(sub, status=status.HTTP_200_OK)


class SubmissionReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, submission_id):
        sub = SubmissionService.submit_review(request.user, str(submission_id), request.data)
        return Response(sub, status=status.HTTP_200_OK)


class Module06ChecklistView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(SubmissionService.get_module06_checklist(student), status=status.HTTP_200_OK)
