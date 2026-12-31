"""Vercel serverless entry point for the merged Django backend.

Vercel's Python runtime serves the WSGI callable named ``app``.
On cold start with an empty database (ephemeral SQLite in /tmp, or a fresh
Postgres), run migrations + seed once, guarded by table/user existence so
warm requests do no extra work. Demo seeding only when DEMO_SEED=1.
"""
import os
import sys
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

import django  # noqa: E402

django.setup()

_bootstrapped = False


def _bootstrap_once():
    global _bootstrapped
    if _bootstrapped:
        return
    _bootstrapped = True  # set first: never retry-storm on failure
    try:
        from django.db import connection

        tables = connection.introspection.table_names()
        if "accounts_user" not in tables:
            from django.core.management import call_command

            call_command("migrate", run_syncdb=True, verbosity=0, interactive=False)
            tables = connection.introspection.table_names()

        if os.environ.get("DEMO_SEED") == "1":
            from django.contrib.auth import get_user_model

            from apps.curriculum.models import Module

            # Always sync curriculum: seed is idempotent and removes
            # superseded modules, so curriculum updates reach warm DBs.
            from django.core.management import call_command

            call_command("seed_curriculum", verbosity=0)

            User = get_user_model()
            staff, _ = User.objects.get_or_create(
                email="staff@lasak.local",
                defaults={"username": "demostaff", "role": User.Role.STAFF},
            )
            if not staff.password or not staff.has_usable_password():
                staff.set_password("StaffPass1234")
                staff.save(update_fields=["password"])
            demo, _ = User.objects.get_or_create(
                email="demo@lasak.local",
                defaults={
                    "username": "demostudent",
                    "role": User.Role.STUDENT,
                    "leaderboard_opt_in": True,
                    "assigned_staff": staff,
                },
            )
            if not demo.password or not demo.has_usable_password():
                demo.set_password("DemoPass1234")
                demo.save(update_fields=["password"])
    except Exception:  # noqa: BLE001 - bootstrap must never break serving
        import logging

        logging.getLogger(__name__).exception("Vercel cold-start bootstrap failed")


_bootstrap_once()

from django.core.wsgi import get_wsgi_application  # noqa: E402

app = get_wsgi_application()
application = app
