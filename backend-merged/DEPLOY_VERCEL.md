# Deploy merged backend on Vercel

Serverless Django: `api/index.py` exposes the WSGI `app`, `vercel.json`
rewrites all routes to it. No gunicorn needed on Vercel; WhiteNoise serves
static files.

## Vercel project settings
- Root Directory: `backend-merged` (the clean folder this backend is pushed to)
- Framework preset: Other. Build/install: default (pip installs `requirements.txt`).

## Environment variables (Vercel → Project → Settings → Environment Variables)
| Variable | Value | Notes |
|---|---|---|
| `SECRET_KEY` | 32+ char random secret | Required; production refuses to start without it. Never commit. |
| `DJANGO_ENV` | `production` | Turns off DEBUG. |
| `ALLOWED_HOSTS` | `127.0.0.1,localhost` | `.vercel.app` subdomains are auto-allowed in settings. |
| `CORS_ALLOWED_ORIGINS` | `https://lasak-edu-platform-git-merged-backend-sanjeevnath-c-ps-projects.vercel.app` | Frontend origin. Preview `lasak-edu-platform*.vercel.app` origins are also allowed by regex in settings. |
| `DEMO_SEED` | `1` | Cold start migrates + seeds curriculum + demo users (idempotent). Set `0`/remove for real use. |
| `DATABASE_URL` | optional Postgres URL | **Strongly recommended.** Without it, SQLite lives in `/tmp`: ephemeral demo only, **all data resets on cold start/redeploy**, no concurrent writes. |
| `AI_LIVE_PROVIDER_ENABLED` / `AI_PROVIDER_API_KEY` | optional | Demo AI works with no key. |

## Cold-start behaviour
First request on a fresh instance: if tables are missing, migrations run;
with `DEMO_SEED=1`, curriculum seeds if empty and demo users are created if
missing (`demo@lasak.local / DemoPass1234`, `staff@lasak.local / StaffPass1234`
— demo only, change/remove before real students). Guarded by existence
checks, so warm requests do no seeding work.

## After deploy
1. Check `https://<backend>.vercel.app/api/v1/health/` → `{"status":"ok",...}`
2. Set frontend env `VITE_API_URL=https://<backend>.vercel.app/api/v1`
   (match the path format the frontend expects) and redeploy the frontend.
3. For real data: provision Postgres (Neon/Supabase/Vercel Postgres), set
   `DATABASE_URL`, redeploy. Uploads go to `/tmp/media` on Vercel and are
   ephemeral — use object storage before real submissions.
