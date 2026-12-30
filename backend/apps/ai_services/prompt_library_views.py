from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.ai_services.module11_portfolio_service import Module11PortfolioService
from apps.ai_services.prompt_lab_views import _get_student_for_m11
from apps.ai_services.prompt_library_service import PromptLibraryService


class PromptTemplateListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        _get_student_for_m11(request.user)
        return Response(
            PromptLibraryService.list_templates(
                category=request.query_params.get("category"),
                q=request.query_params.get("q"),
            ),
            status=status.HTTP_200_OK,
        )


class PromptTemplateDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, template_id):
        _get_student_for_m11(request.user)
        return Response(PromptLibraryService.get_template(str(template_id)), status=status.HTTP_200_OK)


class PromptTemplatePopulateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, template_id):
        _get_student_for_m11(request.user)
        populated = PromptLibraryService.populate_template(str(template_id), request.data.get("variables", {}))
        return Response(populated, status=status.HTTP_200_OK)


class StudentLibraryListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_for_m11(request.user)
        fav = request.query_params.get("favourites_only", "").lower() == "true"
        arch = request.query_params.get("archived", "").lower() == "true"
        return Response(
            PromptLibraryService.list_library(
                student,
                category=request.query_params.get("category"),
                q=request.query_params.get("q"),
                favourites_only=fav,
                archived=arch,
                sort=request.query_params.get("sort", "recent_updated"),
                page=int(request.query_params.get("page", 1)),
                page_size=int(request.query_params.get("page_size", 12)),
            ),
            status=status.HTTP_200_OK,
        )

    def post(self, request):
        student = _get_student_for_m11(request.user)
        entry = PromptLibraryService.save_to_library(student, request.data)
        return Response(
            {
                "entry": entry,
                "progress": PromptLibraryService.get_library_progress(student),
            },
            status=status.HTTP_201_CREATED,
        )


class StudentLibraryDetailUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, entry_id):
        student = _get_student_for_m11(request.user)
        return Response(
            PromptLibraryService.serialize_library_entry(
                PromptLibraryService._get_student_entry(student, str(entry_id))
            ),
            status=status.HTTP_200_OK,
        )

    def patch(self, request, entry_id):
        student = _get_student_for_m11(request.user)
        updated = PromptLibraryService.update_library_entry(student, str(entry_id), request.data)
        return Response({"entry": updated}, status=status.HTTP_200_OK)


class StudentLibraryDuplicateView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, entry_id):
        student = _get_student_for_m11(request.user)
        dup = PromptLibraryService.duplicate_library_entry(student, str(entry_id))
        return Response(
            {
                "entry": dup,
                "progress": PromptLibraryService.get_library_progress(student),
            },
            status=status.HTTP_201_CREATED,
        )


class StudentLibraryFavouriteView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, entry_id):
        student = _get_student_for_m11(request.user)
        val = request.data.get("is_favourite") if isinstance(request.data, dict) and "is_favourite" in request.data else None
        updated = PromptLibraryService.set_favourite(student, str(entry_id), is_favourite=val)
        return Response(
            {
                "entry": updated,
                "progress": PromptLibraryService.get_library_progress(student),
            },
            status=status.HTTP_200_OK,
        )


class StudentLibraryArchiveView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, entry_id):
        student = _get_student_for_m11(request.user)
        updated = PromptLibraryService.archive_entry(student, str(entry_id))
        return Response(
            {
                "entry": updated,
                "progress": PromptLibraryService.get_library_progress(student),
            },
            status=status.HTTP_200_OK,
        )


class StudentLibraryRestoreView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, entry_id):
        student = _get_student_for_m11(request.user)
        updated = PromptLibraryService.restore_entry(student, str(entry_id))
        return Response(
            {
                "entry": updated,
                "progress": PromptLibraryService.get_library_progress(student),
            },
            status=status.HTTP_200_OK,
        )


class StudentLibraryReuseView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, entry_id):
        student = _get_student_for_m11(request.user)
        return Response(PromptLibraryService.reuse_in_prompt_lab(student, str(entry_id)), status=status.HTTP_200_OK)


class Module11PortfolioView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        student = _get_student_for_m11(request.user)
        return Response(Module11PortfolioService.get_portfolio_status(student), status=status.HTTP_200_OK)

    def post(self, request):
        student = _get_student_for_m11(request.user)
        return Response(Module11PortfolioService.submit_portfolio(student, request.data), status=status.HTTP_201_CREATED)
