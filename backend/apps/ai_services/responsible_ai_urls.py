from django.urls import path

from .responsible_ai_views import (
    ResponsibleAIBiasEvaluateView,
    ResponsibleAIChallengeDetailView,
    ResponsibleAIChallengeListView,
    ResponsibleAIChallengeSubmitView,
    ResponsibleAIClaimsReviewView,
    ResponsibleAIFinalReviewView,
    ResponsibleAIPrivacyEvaluateView,
    ResponsibleAIProgressView,
)

urlpatterns = [
    path("challenges/", ResponsibleAIChallengeListView.as_view(), name="m10-rai-list"),
    path("challenges/<uuid:challenge_id>/", ResponsibleAIChallengeDetailView.as_view(), name="m10-rai-detail"),
    path("challenges/<uuid:challenge_id>/submit/", ResponsibleAIChallengeSubmitView.as_view(), name="m10-rai-submit"),
    path("claims/review/", ResponsibleAIClaimsReviewView.as_view(), name="m10-rai-claims"),
    path("bias/evaluate/", ResponsibleAIBiasEvaluateView.as_view(), name="m10-rai-bias"),
    path("privacy/evaluate/", ResponsibleAIPrivacyEvaluateView.as_view(), name="m10-rai-privacy"),
    path("final-review/", ResponsibleAIFinalReviewView.as_view(), name="m10-rai-final"),
    path("progress/", ResponsibleAIProgressView.as_view(), name="m10-rai-progress"),
]
