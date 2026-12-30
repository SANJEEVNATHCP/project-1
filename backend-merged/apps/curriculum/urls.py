from django.urls import path
from .views import ModuleDetailView, ModuleListView
urlpatterns = [path("modules/", ModuleListView.as_view()),
               path("modules/<int:number>/", ModuleDetailView.as_view())]
