from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.students.models import StudentProfile

from .services import AIToolExplorationService


def _get_student(user):
    profile, _ = StudentProfile.objects.get_or_create(user=user)
    return profile


class AIToolCategoryListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(AIToolExplorationService.list_categories(student), status=status.HTTP_200_OK)


class AIToolCategoryDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, category_id):
        student = _get_student(request.user)
        return Response(
            AIToolExplorationService.get_category_detail(student, str(category_id)),
            status=status.HTTP_200_OK,
        )


class AIToolCatalogueListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        category_slug = request.query_params.get("category")
        return Response(AIToolExplorationService.list_catalogue(category_slug), status=status.HTTP_200_OK)


class AIToolCatalogueDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, tool_id):
        return Response(AIToolExplorationService.get_catalogue_entry(str(tool_id)), status=status.HTTP_200_OK)


class AIToolExploreView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        student = _get_student(request.user)
        return Response(AIToolExplorationService.explore_interaction(student, request.data), status=status.HTTP_200_OK)


class AIToolReflectionView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(AIToolExplorationService.list_reflections(student), status=status.HTTP_200_OK)

    def post(self, request):
        student = _get_student(request.user)
        return Response(AIToolExplorationService.save_reflection(student, request.data), status=status.HTTP_200_OK)


class AIToolProgressView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student(request.user)
        return Response(AIToolExplorationService.get_progress(student), status=status.HTTP_200_OK)
