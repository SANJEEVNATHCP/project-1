from django.urls import path
from .views import ScenarioView, SubmitView
urlpatterns = [path("google-ads/scenario/", ScenarioView.as_view()),
               path("google-ads/submit/", SubmitView.as_view())]
