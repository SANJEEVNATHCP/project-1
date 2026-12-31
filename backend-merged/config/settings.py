import os
import secrets
from pathlib import Path
from urllib.parse import parse_qs, urlparse, unquote

BASE_DIR = Path(__file__).resolve().parent.parent

# Minimal .env loader (no extra dependency); real env vars win.
_env = BASE_DIR / ".env"
if _env.exists():
    for line in _env.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            os.environ.setdefault(k.strip(), v.strip())

ENV = os.environ.get("DJANGO_ENV", "development")
IS_PROD = ENV == "production"
IS_VERCEL = bool(os.environ.get("VERCEL"))
SECRET_KEY = os.environ.get("SECRET_KEY", "")
# Never hardcode a secret and never crash at import: if SECRET_KEY is
# missing (or too short in production), use an ephemeral per-process key so
# the app stays importable and /api/v1/health/ can report the problem (503).
# Sessions/JWTs signed with an ephemeral key do not survive a restart, and
# health flags this until a real SECRET_KEY env var is set.
SECRET_KEY_CONFIGURED = bool(SECRET_KEY) and (len(SECRET_KEY) >= 32 or not IS_PROD)
if not SECRET_KEY_CONFIGURED:
    SECRET_KEY = secrets.token_urlsafe(48)
DEBUG = os.environ.get("DEBUG", "0" if IS_PROD else "1") == "1" and not IS_PROD
ALLOWED_HOSTS = [h.strip() for h in os.environ.get("ALLOWED_HOSTS", "127.0.0.1,localhost").split(",") if h.strip()]
# Vercel preview/production domains (leading dot = any subdomain).
if ".vercel.app" not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(".vercel.app")
_vercel_url = os.environ.get("VERCEL_URL", "")
if _vercel_url and _vercel_url not in ALLOWED_HOSTS:
    ALLOWED_HOSTS.append(_vercel_url)
CSRF_TRUSTED_ORIGINS = [o.strip() for o in os.environ.get("CSRF_TRUSTED_ORIGINS", "").split(",") if o.strip()]
CSRF_TRUSTED_ORIGINS += ["https://*.vercel.app"]
if IS_PROD:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

INSTALLED_APPS = [
    "django.contrib.admin", "django.contrib.auth", "django.contrib.contenttypes",
    "django.contrib.sessions", "django.contrib.messages", "django.contrib.staticfiles",
    "corsheaders", "rest_framework",
    "apps.accounts", "apps.curriculum", "apps.progress", "apps.assessments",
    "apps.simulators", "apps.submissions", "apps.notifications", "apps.ai_services",
]
MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
]
ROOT_URLCONF = "config.urls"
TEMPLATES = [{"BACKEND": "django.template.backends.django.DjangoTemplates", "DIRS": [],
              "APP_DIRS": True, "OPTIONS": {"context_processors": [
                  "django.template.context_processors.request",
                  "django.contrib.auth.context_processors.auth",
                  "django.contrib.messages.context_processors.messages"]}}]
WSGI_APPLICATION = "config.wsgi.application"
AUTH_USER_MODEL = "accounts.User"

_db_url = os.environ.get("DATABASE_URL", "")
if _db_url.startswith(("postgres://", "postgresql://")):
    u = urlparse(_db_url)
    _db_options = {}
    _sslmode = parse_qs(u.query).get("sslmode", [""])[0]
    if _sslmode:
        _db_options["sslmode"] = _sslmode
    DATABASES = {"default": {"ENGINE": "django.db.backends.postgresql",
        "NAME": u.path.lstrip("/"), "USER": unquote(u.username or ""),
        "PASSWORD": unquote(u.password or ""), "HOST": u.hostname or "",
        "PORT": str(u.port or 5432), "CONN_MAX_AGE": 60,
        "OPTIONS": _db_options}}
    DATABASE_ENGINE_LABEL = "postgresql"
    DATABASE_PERSISTENT = True
else:
    # On Vercel the filesystem is read-only except /tmp, and /tmp is ephemeral:
    # SQLite there is demo-only and data resets on cold start / redeploy.
    # Set DATABASE_URL (Postgres) for any real data. Production/Vercel
    # without Postgres is reported honestly by /api/v1/health/ (503) rather
    # than silently pretending SQLite is a production database.
    # SQLITE_PATH is a local-dev/test override only; it does not make the
    # database persistent in production.
    _sqlite_path = (os.environ.get("SQLITE_PATH")
                    or ("/tmp/db.sqlite3" if IS_VERCEL else str(BASE_DIR / "db.sqlite3")))
    DATABASES = {"default": {"ENGINE": "django.db.backends.sqlite3", "NAME": _sqlite_path}}
    DATABASE_ENGINE_LABEL = "sqlite"
    DATABASE_PERSISTENT = False

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 10}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
]
LANGUAGE_CODE, TIME_ZONE, USE_I18N, USE_TZ = "en-us", "Asia/Kolkata", True, True
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STORAGES = {"default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
            "staticfiles": {"BACKEND": "whitenoise.storage.CompressedStaticFilesStorage"}}
MEDIA_URL = "media/"
MEDIA_ROOT = "/tmp/media" if IS_VERCEL else BASE_DIR / "media"
# Uploads on Vercel live in ephemeral /tmp and are lost on cold start;
# object storage is required before real submissions.
MEDIA_PERSISTENT = not IS_VERCEL
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

CORS_ALLOWED_ORIGINS = [o.strip() for o in os.environ.get(
    "CORS_ALLOWED_ORIGINS",
    "http://127.0.0.1:5173,http://localhost:5173,"
    "https://lasak-edu-platform-git-merged-backend-sanjeevnath-c-ps-projects.vercel.app").split(",") if o.strip()]
# Allow Vercel preview deployments of the frontend.
CORS_ALLOWED_ORIGIN_REGEXES = [r"^https://lasak-edu-platform.*\.vercel\.app$"]

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework_simplejwt.authentication.JWTAuthentication"],
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 25,
    "DEFAULT_THROTTLE_CLASSES": ["rest_framework.throttling.UserRateThrottle",
                                 "rest_framework.throttling.AnonRateThrottle"],
    "DEFAULT_THROTTLE_RATES": {"user": "600/hour", "anon": "60/hour", "auth": "10/min"},
}
from datetime import timedelta
SIMPLE_JWT = {"ACCESS_TOKEN_LIFETIME": timedelta(hours=8), "REFRESH_TOKEN_LIFETIME": timedelta(days=7)}

AI_LIVE_PROVIDER_ENABLED = os.environ.get("AI_LIVE_PROVIDER_ENABLED", "0") == "1"
AI_PROVIDER_API_KEY = os.environ.get("AI_PROVIDER_API_KEY", "")
MASTERY_PASS_SCORE = 70
