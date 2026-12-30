from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

def health(request):
    return JsonResponse({"status": "ok", "service": "lasak-edu-merged-backend"})

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/health/", health),
    path("api/v1/auth/login/", TokenObtainPairView.as_view()),
    path("api/v1/auth/refresh/", TokenRefreshView.as_view()),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/curriculum/", include("apps.curriculum.urls")),
    path("api/v1/progress/", include("apps.progress.urls")),
    path("api/v1/assessments/", include("apps.assessments.urls")),
    path("api/v1/simulators/", include("apps.simulators.urls")),
    path("api/v1/submissions/", include("apps.submissions.urls")),
    path("api/v1/notifications/", include("apps.notifications.urls")),
    path("api/v1/ai/", include("apps.ai_services.urls")),
]
