# Deploy merged backend on Vercel

Serverless Django: `api/index.py` exposes the WSGI `app`, `vercel.json`
rewrites all routes to it. No gunicorn needed on Vercel; WhiteNoise serves
static files.

## Vercel project settings
- Root Directory: `backend-merged` (the clean folder this backend is pushed to)
- Framework preset: Other. Build/install: default (pip installs `requirements.txt`).

## Environment variables (Vercel → backend project → Settings → Environment Variables)
Set these on the **backend** project, Production environment. Env changes only
apply after a redeploy.

| Variable | Value | Notes |
|---|---|---|
| `DATABASE_URL` | Postgres connection string (`postgresql://…`) | **Required in production.** Without it the backend falls back to ephemeral SQLite in `/tmp` (all data resets on cold start/redeploy) and `/api/v1/health/` returns **503** saying so. See the manual Postgres step below. |
| `SECRET_KEY` | 32+ char random secret | Required in production; health returns 503 without it. Never commit, never share in chat. |
| `DJANGO_ENV` | `production` | Turns off DEBUG; enables the production health checks. |
| `ALLOWED_HOSTS` | `127.0.0.1,localhost` | `.vercel.app` subdomains are auto-allowed in settings. |
| `CORS_ALLOWED_ORIGINS` | `https://lasak-edu-platform-git-merged-backend-sanjeevnath-c-ps-projects.vercel.app` | Frontend origin. Preview `lasak-edu-platform*.vercel.app` origins are also allowed by regex in settings. |
| `DEMO_SEED` | remove / `0` for real use | Only set `1` for a demo, and only together with the two password vars below. |
| `DEMO_STUDENT_PASSWORD` / `DEMO_STAFF_PASSWORD` | your chosen demo passwords | Required if `DEMO_SEED=1`; if either is missing, **no** demo/staff users are created (a warning is logged). There are no hardcoded passwords. Changing a value + redeploying rotates that user's password. |
| `DEMO_STUDENT_EMAIL` / `DEMO_STAFF_EMAIL` | optional | Default `demo@lasak.local` / `staff@lasak.local`. |
| `SEED_CURRICULUM` | optional, one deploy only | Set `1` to force a curriculum re-seed on the next cold start, then remove it. Normally curriculum seeds only on a fresh/empty database. |
| `AI_LIVE_PROVIDER_ENABLED` / `AI_PROVIDER_API_KEY` | optional | Demo AI works with no key. |

## MANUAL STEP REQUIRED — add Postgres (Sanjeev)
The Vercel connector available to Muse covers projects, deployments,
environment variables and purchases, but documents **no Postgres/database
provisioning operation** — so creating the database is a manual step in the
dashboard/provider. Do not skip it: without Postgres, production health is
503 and student data is lost on every cold start.

1. Create a Postgres database, either:
   - Vercel dashboard → backend project → **Storage** → Create Database →
     choose a Postgres provider, or
   - an external provider (e.g. Neon or Supabase): create a project/database
     there. (Check the free-tier limits/terms yourself before signing up;
     nothing has been provisioned or purchased for you.)
2. Copy the **pooled** connection string if the provider offers one
   (it looks like `postgresql://user:password@host/dbname?sslmode=require`).
   Treat it as a secret — paste it only into Vercel, never into chat or git.
3. Vercel → **backend** project → Settings → Environment Variables →
   Production: add `DATABASE_URL` = that connection string. In the same
   place confirm `DJANGO_ENV=production` and `SECRET_KEY` (32+ chars) are
   set, and either remove `DEMO_SEED` or set `DEMO_SEED=1` together with
   `DEMO_STUDENT_PASSWORD` and `DEMO_STAFF_PASSWORD`.
4. **Redeploy the backend** (Deployments → ⋯ → Redeploy, or push a commit).
   Existing deployments do not pick up new env vars.
5. Verify: open `https://<backend>.vercel.app/api/v1/health/` — it must
   return **200** with
   `{"status":"ok",…,"database":{"engine":"postgresql","persistent":true},…}`.
   If it returns 503 with `"engine":"sqlite","persistent":false`, the
   `DATABASE_URL` did not reach the running deployment (wrong project,
   wrong environment, or no redeploy yet). The first request on the fresh
   Postgres runs migrations and seeds the curriculum automatically.

## Cold-start behaviour
First request on a fresh instance: if tables are missing, migrations run.
Curriculum seeds only when tables were newly created, the modules table is
empty, or `SEED_CURRICULUM=1` — warm databases are not overwritten on every
cold start. Demo/staff users are created/rotated only when `DEMO_SEED=1`
**and** both `DEMO_STUDENT_PASSWORD` and `DEMO_STAFF_PASSWORD` are set;
otherwise no users are created and a warning is logged.

## Health endpoint
`GET /api/v1/health/`:
- Production/Vercel without Postgres `DATABASE_URL` → **503**
  `{"status":"error","service":"lasak-edu-merged-backend","database":{"engine":"sqlite","persistent":false},"detail":"DATABASE_URL (Postgres) required in production…"}`.
- Postgres configured and reachable (`SELECT 1`) → **200**
  `{"status":"ok",…,"database":{"engine":"postgresql","persistent":true}}`.
- Local development SQLite → **200** with `"environment":"development"` and
  `"persistent":false`.
- `media.persistent` is `false` on Vercel: uploads go to ephemeral
  `/tmp/media` and are lost on cold start — use object storage before real
  submissions.

## Local dev / E2E demo users
No passwords are hardcoded. To get demo users locally, set env vars and
serve through the same entry point, e.g.:

```bash
DEMO_SEED=1 \
DEMO_STUDENT_PASSWORD='<choose-a-local-only-password>' \
DEMO_STAFF_PASSWORD='<choose-a-local-only-password>' \
.venv/bin/gunicorn api.index:app
```

## After deploy
1. Check health as above (200, `postgresql`, `persistent:true`).
2. Set frontend env `VITE_API_URL=https://<backend>.vercel.app/api/v1`
   (match the path format the frontend expects) and redeploy the frontend.
