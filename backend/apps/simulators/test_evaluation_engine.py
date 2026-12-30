"""Prompt 28 evaluation engine tests."""
from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress
from apps.progress.services import ProgressionService, STEP_KEYS
from apps.simulator_engine.rubrics import ensure_module_rubrics, rubric_totals_ok


def _register(client, email):
    reg = client.post("/api/v1/auth/register/", {
        "full_name": "Eval Tester", "email": email,
        "password": "StrongPassword#2026", "password_confirm": "StrongPassword#2026",
    }, format="json").json()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")
    return reg


def _mp(client, module_number):
    overview = client.get("/api/v1/progress/overview/").json()
    return StudentModuleProgress.objects.get(enrollment_id=overview["enrollment_id"], module__number=module_number)


def _unlock(client, module_number):
    mp = _mp(client, module_number)
    mp.status = StudentModuleProgress.Status.IN_PROGRESS
    mp.save(update_fields=["status"])
    return mp


STRONG = {
    "monthly_budget": 20000, "aov": 1499, "avg_cpc": 25,
    "estimated_ctr_percent": 4, "estimated_cvr_percent": 4, "gross_margin_percent": 50,
    "ad_groups": [{"name": "A"}, {"name": "B"}, {"name": "C"}],
    "negative_keywords": [f"neg{i}" for i in range(10)],
    "headlines": [f"Headline number {i}" for i in range(10)],
    "conversion_goal": "lead_form_submit",
    "explanation": "I will test this because search terms show intent, therefore bidding changes follow the keyword evidence.",
}


class SimulationEvaluationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        ensure_module_rubrics()

    def _run_budget(self, inputs):
        return self.client.post(
            "/api/v1/simulators/engine/simulations/campaign-budget-calculator/execute/",
            inputs, format="json").json()

    def test_rubrics_all_modules_sum_100_and_distinct(self):
        self.assertTrue(rubric_totals_ok())
        _register(self.client, "ev0@example.com")
        for n in (1, 3, 6, 11, 14, 18):
            r = self.client.get(f"/api/v1/assessments/modules/{n}/rubric/")
            self.assertEqual(r.status_code, 200, r.content[:200])
            body = r.json()
            self.assertTrue(body["weights_sum_to_100"], body)
            self.assertGreaterEqual(len(body["criteria"]), 3)
        m3 = self.client.get("/api/v1/assessments/modules/3/rubric/").json()
        self.assertIn("keyword_intent", {c["code"] for c in m3["criteria"]})
        m11 = self.client.get("/api/v1/assessments/modules/11/rubric/").json()
        self.assertIn("prompt_formula", {c["code"] for c in m11["criteria"]})

    def test_strong_execution_passes_with_weighted_scores(self):
        _register(self.client, "ev1@example.com")
        _unlock(self.client, 6)
        ex = self._run_budget(STRONG)
        self.assertEqual(ex["status"], "completed", ex)
        res = self.client.post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json")
        self.assertEqual(res.status_code, 201, res.content[:500])
        body = res.json()
        self.assertGreaterEqual(body["final_score"], 70, body)
        self.assertTrue(body["passed"], body)
        self.assertFalse(body["critical_failure"])
        calc = next(c for c in body["criterion_results"] if c["code"] == "budget_bidding_estimates")
        self.assertEqual(calc["fraction"], 1.0)  # ROAS recomputed server-side
        self.assertIn("overall_result", body["feedback"])
        self.assertIn("ai_advisory", body)

    def test_weak_and_critical_failure_cannot_be_overridden_by_advisory(self):
        _register(self.client, "ev2@example.com")
        _unlock(self.client, 6)
        weak = {k: v for k, v in STRONG.items() if k not in ("conversion_goal",)}
        weak["ad_groups"] = [{"name": "A"}]
        weak["negative_keywords"] = []
        weak["headlines"] = ["short"]
        weak["monthly_budget"] = 100000  # still profitable math, but rubric evidence weak
        ex = self._run_budget(weak)
        self.assertEqual(ex["status"], "completed", ex)
        body = self.client.post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json").json()
        self.assertTrue(body["critical_failure"])  # conversion_tracking critical = 0
        self.assertFalse(body["passed"])
        self.assertTrue(body["critical_failure_reasons"])
        # AI advisory exists but did not override anything
        self.assertEqual(body["ai_advisory"]["mode"], "local_deterministic_advisory")
        self.assertIn("cannot override", body["ai_advisory"]["note"])
        self.assertTrue(body["feedback"]["weaknesses"])

    def test_failed_execution_scores_zero(self):
        _register(self.client, "ev3@example.com")
        _unlock(self.client, 6)
        ex = self._run_budget({"monthly_budget": -5, "aov": 100, "avg_cpc": 10})
        self.assertEqual(ex["status"], "failed")
        body = self.client.post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json").json()
        self.assertEqual(body["final_score"], 0)
        self.assertFalse(body["passed"])
        self.assertTrue(body["critical_failure"])

    def test_retakes_preserved_with_delta_and_history(self):
        _register(self.client, "ev4@example.com")
        _unlock(self.client, 6)
        weak_ex = self._run_budget({"monthly_budget": 20000, "aov": 1499, "avg_cpc": 25})
        first = self.client.post(f"/api/v1/assessments/simulations/{weak_ex['id']}/evaluate/", {}, format="json").json()
        strong_ex = self._run_budget(STRONG)
        second = self.client.post(f"/api/v1/assessments/simulations/{strong_ex['id']}/evaluate/", {}, format="json").json()
        self.assertEqual(second["attempt_number"], first["attempt_number"] + 1)
        self.assertEqual(second["previous_score"], first["final_score"])
        self.assertEqual(second["score_delta"], round(second["final_score"] - first["final_score"], 2))
        hist = self.client.get("/api/v1/assessments/modules/6/feedback-history/").json()
        self.assertEqual(len(hist["attempts"]), 2)
        self.assertLess(hist["attempts"][0]["final_score"], hist["attempts"][1]["final_score"])

    def test_passing_evaluation_unlocks_next_module_via_progression(self):
        _register(self.client, "ev5@example.com")
        mp = _unlock(self.client, 6)
        ex = self._run_budget(STRONG)
        self.client.post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json")
        # complete remaining learning steps as the learning player would
        mp.refresh_from_db()
        mp.completed_steps = list(dict.fromkeys([*(mp.completed_steps or []), *STEP_KEYS[:-1]]))
        mp.save(update_fields=["completed_steps"])
        student = mp.enrollment.student
        ProgressionService.complete_module(student, 6)
        mp.refresh_from_db()
        self.assertEqual(mp.status, StudentModuleProgress.Status.MASTERED)
        nxt = _mp(self.client, 7)
        self.assertNotEqual(nxt.status, StudentModuleProgress.Status.LOCKED)

    def test_failed_evaluation_does_not_unlock(self):
        _register(self.client, "ev6@example.com")
        mp = _unlock(self.client, 6)
        ex = self._run_budget({"monthly_budget": 20000, "aov": 1499, "avg_cpc": 25})
        self.client.post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json")
        mp.completed_steps = list(STEP_KEYS[:-1]); mp.save(update_fields=["completed_steps"])
        with self.assertRaises(Exception):
            ProgressionService.complete_module(mp.enrollment.student, 6)
        self.assertEqual(_mp(self.client, 7).status, StudentModuleProgress.Status.LOCKED)

    def test_permissions_other_student_and_unauthenticated(self):
        _register(self.client, "ev7@example.com")
        _unlock(self.client, 6)
        ex = self._run_budget(STRONG)
        other = APIClient(); _register(other, "ev8@example.com")
        self.assertEqual(other.post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json").status_code, 400)
        self.assertEqual(APIClient().post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json").status_code, 401)
