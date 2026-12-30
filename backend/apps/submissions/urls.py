from django.urls import path

from .views import (
    Module06ChecklistView,
    ProjectWorkspaceView,
    SubmissionAttachmentView,
    SubmissionDetailView,
    SubmissionDraftView,
    SubmissionReviewView,
    SubmissionSubmitView,
)

urlpatterns = [
    path("workspace/", ProjectWorkspaceView.as_view(), name="submissions-workspace"),
    path(
        "modules/<int:module_number>/<str:submission_type>/draft/",
        SubmissionDraftView.as_view(),
        name="submissions-draft",
    ),
    path(
        "modules/<int:module_number>/<str:submission_type>/submit/",
        SubmissionSubmitView.as_view(),
        name="submissions-submit",
    ),
    path(
        "<uuid:submission_id>/attachments/",
        SubmissionAttachmentView.as_view(),
        name="submissions-attachment",
    ),
    path("<uuid:submission_id>/", SubmissionDetailView.as_view(), name="submissions-detail"),
    path("<uuid:submission_id>/review/", SubmissionReviewView.as_view(), name="submissions-review"),
    path("module06/checklist/", Module06ChecklistView.as_view(), name="submissions-m06-checklist"),
]
