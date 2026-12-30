# LASAK EDU — Merged Frontend

Fresh React + Vite + TypeScript frontend wired to the merged Django backend
(`../merged-backend/`). No code copied from either GitHub repo.

## Pages
- Login / Register (JWT, demo credentials pre-filled)
- Dashboard: 18-module course map by phase, locked/active/mastered, progress bar
- Module detail: topics, lessons (DRAFT badge), activities, Complete step (+XP)
- Boss assessment: server-scored, answers never sent to browser, pass ≥70 unlocks next
- Google Ads simulator (Module 06): budget/keywords+match types/headlines/negatives,
  deterministic simulated results, critical failures, mastery eligibility
- Leaderboard: opt-in toggle
- Staff review queue (staff/faculty/college_admin/admin only): approve / request revision

API base: `VITE_API_URL` (default `http://127.0.0.1:8000/api/v1`). JWT access/refresh
in localStorage, `Authorization: Bearer`, auto-refresh on 401, 403 locked-module message.

## Demo logins (local demo only — change before any real use)
- Student: `demo@lasak.local` / `DemoPass1234`
- Staff: `staff@lasak.local` / `StaffPass1234` (demo student assigned to this staff;
  one pending demo submission seeded)

## Run on your laptop (Windows PowerShell)
Terminal 1 — backend:
```powershell
cd merged-backend
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
python manage.py migrate
python manage.py seed_curriculum
python manage.py runserver 127.0.0.1:8000
```
Create demo users once (optional):
```powershell
python manage.py shell
```
```python
from django.contrib.auth import get_user_model
User = get_user_model()
staff, _ = User.objects.get_or_create(email='staff@lasak.local', defaults={'username':'demostaff','role':'staff'})
staff.set_password('StaffPass1234'); staff.role='staff'; staff.save()
stu, _ = User.objects.get_or_create(email='demo@lasak.local', defaults={'username':'demostudent','role':'student'})
stu.set_password('DemoPass1234'); stu.assigned_staff=staff; stu.leaderboard_opt_in=True; stu.save()
```

Terminal 2 — frontend:
```powershell
cd merged-frontend
npm install
Copy-Item .env.example .env
npm run dev
```
Open http://127.0.0.1:5173 — backend health: http://127.0.0.1:8000/api/v1/health/

## Build check
```powershell
npm run build
```

## Gaps
Lesson/assessment content is DRAFT placeholder pending trainer verification.
Simulators beyond Module 06, capstone/certificates, live AI provider, and
deployment (Render/Vercel) are not wired yet. This is a local-run website;
localhost URLs work only on the machine running both servers.
