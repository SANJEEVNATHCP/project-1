from django.urls import path
from .views import (CertificateView, CompleteStepView, LeaderboardView,
                    NoteView, SummaryView, VideoProgressView)
urlpatterns = [path("steps/complete/", CompleteStepView.as_view()),
               path("certificate/", CertificateView.as_view()),
               path("summary/", SummaryView.as_view()),
               path("leaderboard/", LeaderboardView.as_view()),
               path("notes/", NoteView.as_view()),
               path("video-progress/", VideoProgressView.as_view())]
