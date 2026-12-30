from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentProfile

from .responsible_ai_service import ResponsibleAIChallengeService


def _get_student(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class ResponsibleAIChallengeListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(ResponsibleAIChallengeService.list_challenges(student), status=status.HTTP_200_OK)


class ResponsibleAIChallengeDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, challenge_id):
        student = _get_student(request.user)
        return Response(
            ResponsibleAIChallengeService.get_challenge_detail(student, str(challenge_id)),
            status=status.HTTP_200_OK,
        )


class ResponsibleAIChallengeSubmitView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, challenge_id):
        student = _get_student(request.user)
        return Response(
            ResponsibleAIChallengeService.submit_challenge(student, str(challenge_id), request.data),
            status=status.HTTP_200_OK,
        )


class ResponsibleAIClaimsReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        student = _get_student(request.user)
        return Response(
            ResponsibleAIChallengeService.submit_by_slug(student, "verify-marketing-claims", request.data),
            status=status.HTTP_200_OK,
        )


class ResponsibleAIBiasEvaluateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        student = _get_student(request.user)
        return Response(
            ResponsibleAIChallengeService.submit_by_slug(student, "identify-bias", request.data),
            status=status.HTTP_200_OK,
        )


class ResponsibleAIPrivacyEvaluateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        student = _get_student(request.user)
        return Response(
            ResponsibleAIChallengeService.submit_by_slug(student, "protect-privacy", request.data),
            status=status.HTTP_200_OK,
        )


class ResponsibleAIFinalReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        student = _get_student(request.user)
        return Response(
            ResponsibleAIChallengeService.submit_by_slug(
                student, "human-review-and-responsible-publishing", request.data
            ),
            status=status.HTTP_200_OK,
        )


class ResponsibleAIProgressView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(ResponsibleAIChallengeService.get_progress(student), status=status.HTTP_200_OK)
