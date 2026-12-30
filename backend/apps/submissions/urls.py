from django.urls import path
from .views import CreateView, ReviewView, StaffQueueView
urlpatterns = [path("", CreateView.as_view()), path("staff/queue/", StaffQueueView.as_view()),
               path("<int:pk>/review/", ReviewView.as_view())]
