# LASAK EDU — Merged Django Backend

One backend for the Adaptive Digital Marketing / LASAK EDU platform:
project-1's Django structure + proj1's features (gamification, staff review,
roles, 18-module seed structure, deployment/security discipline). See
`MERGE_NOTES.md` for the full feature map.

## Stack
Django 5 + DRF + SimpleJWT · PostgreSQL via `DATABASE_URL` (SQLite fallback
for local dev) · CORS allowlist · pagination + throttling · demo-mode AI
(no API key needed to run).

## Setup (exact)
```bash
cd backend            # this folder, once merged into project-1
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # set SECRET_KEY (32+ chars)
python manage.py migrate
python manage.py seed_curriculum # 4 phases / 18 modules, DRAFT placeholder content
python manage.py runserver       # http://127.0.0.1:8000/api/v1/health/
```

## Tests
```bash
python manage.py check
python manage.py test
```

## Key endpoints (`/api/v1/`)
| Endpoint | Notes |
|---|---|
| `POST auth/register/` | Always creates `student`; client role ignored |
| `POST auth/login/` · `auth/refresh/` | SimpleJWT (email + password) |
| `GET/PATCH auth/me/` | Profile, leaderboard opt-in |
| `GET curriculum/modules/` | All 18 with locked/active/mastered status |
| `GET curriculum/modules/<n>/` | 403 until previous module mastered |
| `POST progress/steps/complete/` | Step completion + idempotent XP |
| `GET progress/leaderboard/` | Opt-in students only |
| `PUT progress/notes/` · `progress/video-progress/` | Per-topic |
| `GET assessments/modules/<n>/questions/` | Answers never included |
| `POST assessments/modules/<n>/submit/` | Server-scored boss/mastery, ≥70 unlocks next, idempotent |
| `GET simulators/google-ads/scenario/` | Labelled simulated, ₹20,000/30d |
| `POST simulators/google-ads/submit/` | Deterministic engine, idempotent |
| `POST submissions/` | pdf/png/jpg/jpeg/docx/txt/md, max 10 MB |
| `GET submissions/staff/queue/` | Staff see only assigned students; admin sees all |
| `POST submissions/<id>/review/` | Scoped the same way |
| `GET/POST notifications/` | List (paginated) / mark all read |
| `POST ai/chat/` | Demo mode; live provider env-gated, never scores |

## Production
Set `DJANGO_ENV=production`, a 32+ char `SECRET_KEY` (app refuses to start
without it), `DATABASE_URL=postgres://…`, `ALLOWED_HOSTS`,
`CORS_ALLOWED_ORIGINS`. Serve with gunicorn: `gunicorn config.wsgi`.
AI live mode: `AI_LIVE_PROVIDER_ENABLED=1` + `AI_PROVIDER_API_KEY`
(provider call still to be wired in `apps/ai_services/views.py`).
