from django.conf import settings
from django.contrib import admin
from django.db import connection
from django.http import JsonResponse
from django.urls import include, path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

def health(request):
    """Honest health: never claim production is fine on ephemeral SQLite.

    - Production (DJANGO_ENV=production) or Vercel without a Postgres
      DATABASE_URL -> 503, database.persistent=false.
    - Postgres configured -> SELECT 1 check; 200 only if it answers.
    - Local development SQLite -> 200, labelled development/non-persistent.
    No secret or database URL values are ever included.
    """
    engine = getattr(settings, "DATABASE_ENGINE_LABEL", "sqlite")
    persistent = bool(getattr(settings, "DATABASE_PERSISTENT", False))
    prod_like = bool(getattr(settings, "IS_PROD", False)
                     or getattr(settings, "IS_VERCEL", False))
    payload = {
        "service": "lasak-edu-merged-backend",
        "environment": "production" if prod_like else "development",
        "database": {"engine": engine, "persistent": persistent},
        "media": {"persistent": bool(getattr(settings, "MEDIA_PERSISTENT", True))},
    }
    if prod_like and not persistent:
        payload.update({
            "status": "error",
            "detail": ("DATABASE_URL (Postgres) required in production: "
                       "SQLite here is ephemeral and data will be lost on "
                       "cold start/redeploy."),
        })
        return JsonResponse(payload, status=503)
    if prod_like and not getattr(settings, "SECRET_KEY_CONFIGURED", True):
        payload.update({
            "status": "error",
            "detail": "SECRET_KEY env var (32+ characters) required in production.",
        })
        return JsonResponse(payload, status=503)
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            cursor.fetchone()
    except Exception:  # noqa: BLE001 - report, never leak connection details
        payload.update({"status": "error",
                        "detail": "Database connection check failed."})
        return JsonResponse(payload, status=503)
    payload["status"] = "ok"
    if not persistent:
        payload["detail"] = "Development SQLite database (non-persistent)."
    return JsonResponse(payload)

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
