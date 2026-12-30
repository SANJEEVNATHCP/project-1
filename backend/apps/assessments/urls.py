from django.urls import path
from .views import QuestionsView, SubmitView
urlpatterns = [path("modules/<int:number>/questions/", QuestionsView.as_view()),
               path("modules/<int:number>/submit/", SubmitView.as_view())]
