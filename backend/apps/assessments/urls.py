from django.urls import path

from .views import (
    AssessmentStartView,
    AssessmentSubmitView,
    ModuleAssessmentDetailView,
    ModuleFeedbackHistoryView,
    ModuleRubricView,
    SimulationEvaluateView,
)

urlpatterns = [
    path("modules/<int:module_number>/", ModuleAssessmentDetailView.as_view(), name="assessment-detail"),
    path("modules/<int:module_number>/start/", AssessmentStartView.as_view(), name="assessment-start"),
    path("modules/<int:module_number>/submit/", AssessmentSubmitView.as_view(), name="assessment-submit"),
    # Prompt 28: simulation evaluation engine
    path("modules/<int:module_number>/rubric/", ModuleRubricView.as_view(), name="assessment-rubric"),
    path("modules/<int:module_number>/feedback-history/", ModuleFeedbackHistoryView.as_view(), name="assessment-feedback-history"),
    path("simulations/<str:execution_id>/evaluate/", SimulationEvaluateView.as_view(), name="simulation-evaluate"),
]
