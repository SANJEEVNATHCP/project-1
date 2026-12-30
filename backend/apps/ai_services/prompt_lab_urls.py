from django.urls import path

from .prompt_lab_views import (
    PromptLabCompareView,
    PromptLabPreviewView,
    PromptLabProgressView,
    PromptLabPromptDetailView,
    PromptLabPromptListCreateView,
    PromptLabSelectFinalView,
    PromptLabTaskListView,
)
from .prompt_library_views import (
    PromptTemplateDetailView,
    PromptTemplateListView,
    PromptTemplatePopulateView,
    StudentLibraryArchiveView,
    StudentLibraryDetailUpdateView,
    StudentLibraryDuplicateView,
    StudentLibraryFavouriteView,
    StudentLibraryListCreateView,
    StudentLibraryRestoreView,
    StudentLibraryReuseView,
    Module11PortfolioView,
)

urlpatterns = [
    path("tasks/", PromptLabTaskListView.as_view(), name="prompt-lab-tasks"),
    path("preview/", PromptLabPreviewView.as_view(), name="prompt-lab-preview"),
    path("prompts/", PromptLabPromptListCreateView.as_view(), name="prompt-lab-prompts"),
    path("prompts/<uuid:prompt_id>/", PromptLabPromptDetailView.as_view(), name="prompt-lab-prompt-detail"),
    path("prompts/<uuid:prompt_id>/select-final/", PromptLabSelectFinalView.as_view(), name="prompt-lab-select-final"),
    path("compare/", PromptLabCompareView.as_view(), name="prompt-lab-compare"),
    path("progress/", PromptLabProgressView.as_view(), name="prompt-lab-progress"),
    path("templates/", PromptTemplateListView.as_view(), name="prompt-template-list"),
    path("templates/<uuid:template_id>/", PromptTemplateDetailView.as_view(), name="prompt-template-detail"),
    path("templates/<uuid:template_id>/populate/", PromptTemplatePopulateView.as_view(), name="prompt-template-populate"),
    path("library/", StudentLibraryListCreateView.as_view(), name="prompt-library-list-create"),
    path("library/<uuid:entry_id>/", StudentLibraryDetailUpdateView.as_view(), name="prompt-library-detail-update"),
    path("library/<uuid:entry_id>/duplicate/", StudentLibraryDuplicateView.as_view(), name="prompt-library-duplicate"),
    path("library/<uuid:entry_id>/favourite/", StudentLibraryFavouriteView.as_view(), name="prompt-library-favourite"),
    path("library/<uuid:entry_id>/archive/", StudentLibraryArchiveView.as_view(), name="prompt-library-archive"),
    path("library/<uuid:entry_id>/restore/", StudentLibraryRestoreView.as_view(), name="prompt-library-restore"),
    path("library/<uuid:entry_id>/reuse/", StudentLibraryReuseView.as_view(), name="prompt-library-reuse"),
    path("portfolio/", Module11PortfolioView.as_view(), name="module11-portfolio"),
]
