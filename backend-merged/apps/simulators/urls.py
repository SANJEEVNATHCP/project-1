from django.urls import path
from .views import ScenarioView, SubmitView, TaskGradeView, TaskListView

# AdLab Simulator routes; google-ads/* kept as legacy aliases.
urlpatterns = [path("adlab/scenario/", ScenarioView.as_view()),
               path("adlab/submit/", SubmitView.as_view()),
               path("adlab/tasks/", TaskListView.as_view()),
               path("adlab/tasks/grade/", TaskGradeView.as_view()),
               path("google-ads/scenario/", ScenarioView.as_view()),
               path("google-ads/submit/", SubmitView.as_view())]
