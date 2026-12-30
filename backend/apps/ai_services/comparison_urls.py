from django.urls import path

from .comparison_views import (
    ComparisonCriteriaView,
    ComparisonEvaluateView,
    ComparisonOutputsView,
    ComparisonProgressView,
    ComparisonScenarioDetailView,
    ComparisonScenarioListView,
    ComparisonSubmitView,
    ComparisonVerifyClaimsView,
)

urlpatterns = [
    path("", ComparisonScenarioListView.as_view(), name="m10-comp-list"),
    path("criteria/", ComparisonCriteriaView.as_view(), name="m10-comp-criteria"),
    path("progress/", ComparisonProgressView.as_view(), name="m10-comp-progress"),
    path("<uuid:scenario_id>/", ComparisonScenarioDetailView.as_view(), name="m10-comp-detail"),
    path("<uuid:scenario_id>/outputs/", ComparisonOutputsView.as_view(), name="m10-comp-outputs"),
    path("<uuid:scenario_id>/evaluate/", ComparisonEvaluateView.as_view(), name="m10-comp-evaluate"),
    path("<uuid:scenario_id>/verify-claims/", ComparisonVerifyClaimsView.as_view(), name="m10-comp-verify"),
    path("<uuid:scenario_id>/submit/", ComparisonSubmitView.as_view(), name="m10-comp-submit"),
]
