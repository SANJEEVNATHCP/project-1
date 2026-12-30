"""Prompt 24 engine tests: registry, lifecycle, validation, history, perms."""
from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress
from apps.simulator_engine.registry import get_handler, registered_keys
from apps.simulator_engine.service import ensure_reference_simulation


def _register(client, email):
    reg = client.post("/api/v1/auth/register/", {
        "full_name": "Engine Tester", "email": email,
        "password": "StrongPassword#2026", "password_confirm": "StrongPassword#2026",
    }, format="json").json()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")
    return reg


def _unlock_module_6(client):
    overview = client.get("/api/v1/progress/overview/").json()
    mp = StudentModuleProgress.objects.get(enrollment_id=overview["enrollment_id"], module__number=6)
    mp.status = StudentModuleProgress.Status.IN_PROGRESS
    mp.save(update_fields=["status"])


VALID = {"monthly_budget": 20000, "aov": 1499, "avg_cpc": 25,
         "estimated_ctr_percent": 4, "estimated_cvr_percent": 4, "gross_margin_percent": 50}


class SimulationEngineTests(TestCase):
    def setUp(self):
        self.client = APIClient()

    def test_registry_and_reference_simulation(self):
        self.assertIn("budget_calculator", registered_keys())
        self.assertEqual(get_handler("budget_calculator").engine_key, "budget_calculator")
        sim = ensure_reference_simulation()
        self.assertEqual(sim.slug, "campaign-budget-calculator")
        self.assertEqual(sim.module.number, 6)
        self.assertEqual(sim.phase_number, 1)

    def test_full_lifecycle_and_history_preserved_on_rerun(self):
        _register(self.client, "engine1@example.com")
        _unlock_module_6(self.client)
        lst = self.client.get("/api/v1/simulators/engine/simulations/").json()
        self.assertTrue(any(s["slug"] == "campaign-budget-calculator" and s["is_accessible"] for s in lst["simulations"]))

        ex = self.client.post("/api/v1/simulators/engine/simulations/campaign-budget-calculator/execute/", VALID, format="json").json()
        self.assertEqual(ex["status"], "completed", ex)
        self.assertIn("estimated_roas", ex["output_snapshot"]["estimates"])

        # Rerun via execution id creates a NEW row; first row untouched.
        changed = {**VALID, "monthly_budget": 10000}
        ex2 = self.client.post(f"/api/v1/simulators/engine/executions/{ex['id']}/execute/", changed, format="json").json()
        self.assertEqual(ex2["run_number"], ex["run_number"] + 1)
        hist = self.client.get("/api/v1/simulators/engine/simulations/campaign-budget-calculator/history/").json()["executions"]
        self.assertEqual(len(hist), 2)
        self.assertEqual(hist[-1]["input_snapshot"]["monthly_budget"], 20000)

        cmp = self.client.get("/api/v1/simulators/engine/simulations/campaign-budget-calculator/compare/").json()
        self.assertIn("numeric_diff", cmp)

        sub = self.client.post(f"/api/v1/simulators/engine/executions/{ex2['id']}/submit/", {}, format="json").json()
        self.assertEqual(sub["status"], "submitted")

    def test_start_save_execute_draft(self):
        _register(self.client, "engine2@example.com")
        _unlock_module_6(self.client)
        started = self.client.post("/api/v1/simulators/engine/simulations/campaign-budget-calculator/start/", {}, format="json").json()
        self.assertEqual(started["status"], "in_progress")
        saved = self.client.put(f"/api/v1/simulators/engine/executions/{started['id']}/inputs/", VALID, format="json").json()
        self.assertEqual(saved["input_snapshot"]["monthly_budget"], 20000)
        done = self.client.post(f"/api/v1/simulators/engine/executions/{started['id']}/execute/", {}, format="json").json()
        self.assertEqual(done["status"], "completed")

    def test_invalid_inputs_record_failed_execution(self):
        _register(self.client, "engine3@example.com")
        _unlock_module_6(self.client)
        res = self.client.post("/api/v1/simulators/engine/simulations/campaign-budget-calculator/execute/",
                               {"monthly_budget": -5, "aov": 100, "avg_cpc": 10}, format="json")
        self.assertEqual(res.status_code, 422)
        self.assertEqual(res.json()["status"], "failed")
        self.assertTrue(res.json()["validation_errors"])

    def test_locked_module_and_other_student_and_unknown_slug(self):
        _register(self.client, "engine4@example.com")  # Module 6 still locked
        res = self.client.post("/api/v1/simulators/engine/simulations/campaign-budget-calculator/execute/", VALID, format="json")
        self.assertEqual(res.status_code, 403)
        # unknown slug
        self.assertEqual(self.client.get("/api/v1/simulators/engine/simulations/nope/").status_code, 400)
        # unauthenticated
        self.assertEqual(APIClient().get("/api/v1/simulators/engine/simulations/").status_code, 401)

        # other student cannot read execution
        _unlock_module_6(self.client)
        ex = self.client.post("/api/v1/simulators/engine/simulations/campaign-budget-calculator/execute/", VALID, format="json").json()
        c2 = APIClient(); _register(c2, "engine5@example.com")
        self.assertEqual(c2.get(f"/api/v1/simulators/engine/executions/{ex['id']}/").status_code, 400)

    def test_engine_exception_records_failed(self):
        from unittest.mock import patch
        _register(self.client, "engine6@example.com")
        _unlock_module_6(self.client)
        handler = get_handler("budget_calculator")
        with patch.object(type(handler), "run", side_effect=RuntimeError("boom")):
            res = self.client.post("/api/v1/simulators/engine/simulations/campaign-budget-calculator/execute/", VALID, format="json")
        self.assertEqual(res.status_code, 422)
        self.assertEqual(res.json()["status"], "failed")
        self.assertIn("boom", res.json()["error_message"])
