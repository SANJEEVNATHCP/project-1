from django.urls import path
from .views import CompleteStepView, LeaderboardView, NoteView, VideoProgressView
urlpatterns = [path("steps/complete/", CompleteStepView.as_view()),
               path("leaderboard/", LeaderboardView.as_view()),
               path("notes/", NoteView.as_view()),
               path("video-progress/", VideoProgressView.as_view())]
