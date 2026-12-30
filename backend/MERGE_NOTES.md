# Merge Notes — project-1 (Django) + proj1 (Flask) → one Django backend

Decision (Sanjeev, 2026-12-30): Django base, port proj1 features into it.
This code was written fresh from feature descriptions; no code was copied
from either repo.

## proj1 feature → where it landed
| proj1 feature | Merged backend |
|---|---|
| 18 modules / 4 phases seeded | `apps/curriculum` + `seed_curriculum` command (structure + DRAFT placeholder lesson/activity/2 questions/assignment per module; proj1's 378 draft lessons were NOT copied — trainer-verified content still needed) |
| XP | `apps/progress.XPLedger` — append-only, idempotency-key unique |
| Badges | `Badge`/`UserBadge`, awarded on mastery |
| Opt-in leaderboard | `User.leaderboard_opt_in` + `GET progress/leaderboard/` |
| Boss challenges (pass 70) | `Module.boss_pass_score` + assessment submit = boss/mastery gate |
| Staff review queue, assigned only | `apps/submissions` queue/review scoped by `User.assigned_staff`; admin sees all |
| Roles student/staff/admin/college_admin/faculty | `User.role` choices |
| Registration can't self-assign role | `RegisterView` ignores client role, always `student` (tested) |
| Server-scored activities, answers hidden | `apps/assessments` questions endpoint excludes `correct_index` (tested) |
| Notes + video progress | `Note`, `VideoProgress` + PUT endpoints |
| Notifications | `apps/notifications` |
| Module 06 Google Ads sim, ₹20,000/30d, labelled | `apps/simulators/engine.py` pure deterministic function (tested) |
| Assignment uploads pdf/png/jpg/docx/txt/md ≤10 MB | `apps/submissions` validation |
| No hardcoded secrets, prod refuses missing secret | `config/settings.py` env-based, production check |
| CORS allowlist, auth rate limit | django-cors-headers allowlist + DRF throttling (`auth` scope 10/min on register) |
| Render/Vercel deploy prep | Not copied; README documents gunicorn + env for Render; frontend stays separate |

## project-1 features kept
Django app layout (accounts/curriculum/progress/assessments/simulators/
submissions/notifications/ai_services), sequential progression with
mastery 70+, SimpleJWT, PostgreSQL, deterministic simulator, demo-mode AI
with live provider env-gated, UTF-8 `requirements.txt`, `.env.example`
(both were broken/missing in project-1).

## Intentionally dropped
- Flask/SQLAlchemy/Alembic stack and all legacy PadiMate routes
  (quiz/studyverse/codearena/communication-coach identity-fallback gaps
  disappear with them — every endpoint here uses JWT identity only).
- Duplicate root stacks from proj1 (`api/`, `app/`, `server/`, `prisma/`, `data/`).
- Legacy aptitude/coding content; mixed product identity.
- Per-process in-memory rate limiting (replaced by DRF throttling;
  use a shared cache/Redis when running multiple instances).
- Client-side XP/score trust — all scoring/XP is server-side, atomic,
  idempotent.

## Optimization choices
`select_related`/`prefetch_related` on module list/detail and staff queue,
indexes on role/status/FK lookup paths, pagination (25/page) on list
endpoints, `CONN_MAX_AGE=60` for Postgres, atomic transactions for
mastery+XP+badge+notification, idempotency keys on assessment/simulator/XP.

## Still to build (honest gaps)
Trainer-verified lesson content for all 18 modules (seed is placeholder),
simulators beyond Module 06, live AI provider wiring, capstone workspace,
certificates, frontend wiring to these endpoints, CI + actual deployment.
