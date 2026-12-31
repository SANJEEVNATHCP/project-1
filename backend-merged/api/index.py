"""Vercel serverless entry point for the merged Django backend.

Vercel's Python runtime serves the WSGI callable named ``app``.

Cold-start bootstrap (once per process, never blocks serving):
- Migrations run only when the expected tables are missing.
- Curriculum seeds when tables were newly created, modules/topics are
  short, any module has <8 boss questions, or SEED_CURRICULUM=1 is set —
  so new boss questions reach an EXISTING Postgres on deploy, while warm
  up-to-date databases are not re-seeded every cold start. Seeding is
  idempotent and never touches student progress/attempts/XP. Set
  SEED_CURRICULUM=1 for one deploy to force a refresh, then remove it.
- Demo/staff users are created ONLY when DEMO_SEED=1 AND both
  DEMO_STUDENT_PASSWORD and DEMO_STAFF_PASSWORD env vars are set. There are
  no hardcoded passwords: if either password env var is missing, no users
  are created and a warning is logged. Emails come from DEMO_STUDENT_EMAIL /
  DEMO_STAFF_EMAIL (defaults demo@lasak.local / staff@lasak.local). Existing
  users get their password rotated from the env var and their role synced,
  so changing the env var + redeploying rotates the credential.
  Local dev E2E: set the same env vars and serve via this entry point
  (e.g. ``gunicorn api.index:app``).
"""
import logging
import os
import re
import sys
from pathlib import Path

logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

_bootstrapped = False


def _unique_username(User, email, base):
    candidate = base
    suffix = 1
    while User.objects.filter(username=candidate).exclude(email__iexact=email).exists():
        suffix += 1
        candidate = f"{base}-{suffix}"
    return candidate


def _ensure_demo_user(User, email, password, role, username_base, **create_defaults):
    """Create or update a demo/staff user from env-supplied credentials."""
    user = User.objects.filter(email__iexact=email).first()
    if user is None:
        user = User(email=email,
                    username=_unique_username(User, email, username_base),
                    **create_defaults)
    user.role = role
    user.set_password(password)  # env rotation on every DEMO_SEED bootstrap
    user.save()
    return user


def _seed_demo_users():
    student_password = os.environ.get("DEMO_STUDENT_PASSWORD", "")
    staff_password = os.environ.get("DEMO_STAFF_PASSWORD", "")
    if not student_password or not staff_password:
        logger.warning(
            "DEMO_SEED=1 but DEMO_STUDENT_PASSWORD and/or "
            "DEMO_STAFF_PASSWORD is not set; no demo/staff users created."
        )
        return
    from django.contrib.auth import get_user_model

    User = get_user_model()
    staff_email = os.environ.get("DEMO_STAFF_EMAIL", "staff@lasak.local")
    student_email = os.environ.get("DEMO_STUDENT_EMAIL", "demo@lasak.local")
    staff_base = re.sub(r"[^a-z0-9_.-]", "", staff_email.split("@")[0].lower()) or "demostaff"
    student_base = re.sub(r"[^a-z0-9_.-]", "", student_email.split("@")[0].lower()) or "demostudent"
    staff = _ensure_demo_user(User, staff_email, staff_password,
                              User.Role.STAFF, staff_base)
    _ensure_demo_user(User, student_email, student_password,
                      User.Role.STUDENT, student_base,
                      leaderboard_opt_in=True, assigned_staff=staff)


def _bootstrap_once():
    global _bootstrapped
    if _bootstrapped:
        return
    _bootstrapped = True  # set first: never retry-storm on failure
    try:
        from django.core.management import call_command
        from django.db import connection

        # Migrate whenever any migration is unapplied (a killed cold
        # start can leave a partial schema; checking two tables is not
        # enough).
        from django.db.migrations.executor import MigrationExecutor

        executor = MigrationExecutor(connection)
        plan = executor.migration_plan(executor.loader.graph.leaf_nodes())
        tables_newly_created = False
        if plan:
            call_command("migrate", run_syncdb=True, verbosity=0, interactive=False)
            tables_newly_created = True

        from apps.curriculum.management.commands.seed_curriculum import (
            curriculum_needs_seed,
        )

        if (tables_newly_created
                or os.environ.get("SEED_CURRICULUM") == "1"
                or curriculum_needs_seed()):
            call_command("seed_curriculum", verbosity=0)

        if os.environ.get("DEMO_SEED") == "1":
            _seed_demo_users()
    except Exception:  # noqa: BLE001 - bootstrap must never break serving
        logger.exception("Cold-start bootstrap failed")


_bootstrap_once()

from django.core.wsgi import get_wsgi_application  # noqa: E402

app = get_wsgi_application()
application = app
