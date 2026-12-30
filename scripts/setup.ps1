# Fast local setup (SQLite, no Postgres needed)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path "$Root\backend\.env")) {
  @"
DJANGO_SECRET_KEY=dev-fast-setup-secret-change-me
DJANGO_DEBUG=True
DJANGO_ALLOWED_HOSTS=127.0.0.1,localhost
DB_ENGINE=sqlite
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
JWT_ACCESS_TOKEN_MINUTES=30
JWT_REFRESH_TOKEN_DAYS=7
"@ | Set-Content "$Root\backend\.env"
}
if (-not (Test-Path "$Root\backend\.venv\Scripts\python.exe")) { python -m venv "$Root\backend\.venv" }
& "$Root\backend\.venv\Scripts\python.exe" -m pip install -q -r "$Root\backend\requirements.txt"
& "$Root\backend\.venv\Scripts\python.exe" "$Root\backend\manage.py" migrate --noinput
& "$Root\backend\.venv\Scripts\python.exe" "$Root\backend\manage.py" shell -c "from apps.curriculum.services import CurriculumStructureService; CurriculumStructureService.ensure_default_course(); print('Seeded 4 phases / 18 modules')"
if (-not (Test-Path "$Root\frontend\node_modules")) { npm --prefix "$Root\frontend" install }
Write-Host "Setup done. Run: scripts\start.ps1"
Write-Host "Demo login: demo@student.local / demo1234 (create via README if DB reset: manage.py shell)"
