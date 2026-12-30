# Start backend (:8000) + frontend (:5173)
$Root = Split-Path -Parent $PSScriptRoot
Start-Process powershell -ArgumentList "-NoExit","-Command","& '$Root\backend\.venv\Scripts\python.exe' '$Root\backend\manage.py' runserver 127.0.0.1:8000"
Start-Process powershell -ArgumentList "-NoExit","-Command","Set-Location '$Root\frontend'; npm run dev -- --host 127.0.0.1"
Write-Host "Backend: http://127.0.0.1:8000/api/v1/health/"
Write-Host "Frontend: http://localhost:5173/"
