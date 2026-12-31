"""MetaLab M7 tests. Views called directly (parent wires urls)."""
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .tool_metalab import (
    METALAB_URLPATTERNS, SCENARIO, TASKS, TOTAL_XP, MetaLabScenarioView,
    MetaLabSimulateView, MetaLabTaskGradeView, MetaLabTasksView,
    audience_size, critical_failures, grade_task, public_tasks,
    reference_workspace, simulate, starter_workspace)


class EngineTests(SimpleTestCase):
    def test_deterministic_scenario(self):
        ws = reference_workspace()
        self.assertEqual(simulate(ws), simulate(ws))
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(len(METALAB_URLPATTERNS), 4)
        self.assertEqual(TOTAL_XP, 390)
        self.assertEqual(len(TASKS), 5)

    def test_reference_profitable_zero_criticals(self):
        r = simulate(reference_workspace())
        self.assertEqual(r["critical_failures"], [])
        self.assertGreaterEqual(r["quality_score"], 85)
        self.assertGreaterEqual(r["results"]["roas"], 2.5)
        self.assertLessEqual(r["results"]["cpa"], 650)
        self.assertGreater(r["results"]["conversions"], 10)
        self.assertEqual(r["ab_result"]["winner"], "B")
        self.assertEqual(len(r["adsets"]), 3)

    def test_starter_reasonable_not_capstone(self):
        r = simulate(starter_workspace())
        self.assertEqual(r["critical_failures"], [])
        self.assertGreater(r["results"]["conversions"], 0)
        self.assertFalse(grade_task(5, starter_workspace())["passed"])

    def test_audience_sizes(self):
        ws = reference_workspace()
        sizes = {a["audience_type"]: audience_size(a) for a in ws["adsets"]}
        self.assertGreater(sizes["interest"], 20000)
        self.assertGreater(sizes["lookalike"], sizes["retargeting"])

    def test_criticals(self):
        ws = starter_workspace()
        ws["campaign"]["budget"] = 50
        ws["adsets"][0].update({"audience_type": "retargeting",
                                "pixel": False, "placements": []})
        ws["ads"][0]["primary_text"] = "Guaranteed results, miracle offer!"
        ws["ads"][0]["url"] = "not-a-url"
        codes = {c["code"] for c in critical_failures(ws)}
        self.assertTrue({"budget_too_low", "retargeting_no_pixel",
                         "sales_no_pixel", "no_placements", "policy_claim",
                         "invalid_url"} <= codes)

    def test_reference_passes_all_empty_fails(self):
        for t in TASKS:
            self.assertTrue(grade_task(t["id"], reference_workspace())["passed"],
                            f"task {t['id']}")
        empty = {"campaign": {}, "adsets": [], "ads": [], "ab_test": {}}
        for t in TASKS:
            self.assertFalse(grade_task(t["id"], empty)["passed"],
                             f"task {t['id']}")

    def test_public_tasks_unlock(self):
        d = public_tasks({1: {"passed": True, "best_score": 70}})
        self.assertEqual([t["status"] for t in d["tasks"][:3]],
                         ["passed", "available", "locked"])
        self.assertEqual(d["xp_earned"], 50)


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="metastudent", email="meta@lasak.local",
            password="test-pass-123")

    def call(self, view, method, path, data=None):
        req = getattr(self.factory, method)(path, data or {}, format="json")
        force_authenticate(req, user=self.user)
        return view(req)

    def test_scenario_simulate_tasks(self):
        res = self.call(MetaLabScenarioView.as_view(), "get",
                        "/metalab/scenario/")
        self.assertEqual(res.status_code, 200)
        self.assertIn("Module 7", res.data["module"])
        res = self.call(MetaLabSimulateView.as_view(), "post",
                        "/metalab/simulate/",
                        {"workspace": reference_workspace()})
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(res.data["results"]["roas"], 2.5)
        res = self.call(MetaLabTasksView.as_view(), "get", "/metalab/tasks/")
        self.assertEqual(res.data["tasks"][0]["status"], "available")

    def test_lock_pass_unlock_unknown(self):
        grade = MetaLabTaskGradeView.as_view()
        res = self.call(grade, "post", "/metalab/tasks/grade/",
                        {"task_id": 2, "workspace": reference_workspace()})
        self.assertEqual(res.status_code, 403)
        res = self.call(grade, "post", "/metalab/tasks/grade/",
                        {"task_id": 99, "workspace": {}})
        self.assertEqual(res.status_code, 400)
        res = self.call(grade, "post", "/metalab/tasks/grade/",
                        {"task_id": 1, "workspace": reference_workspace(),
                         "attempt_id": "metalab-test-1"})
        self.assertTrue(res.data["passed"])
        self.assertEqual(res.data["xp"], 50)
        res = self.call(grade, "post", "/metalab/tasks/grade/",
                        {"task_id": 2, "workspace": reference_workspace(),
                         "attempt_id": "metalab-test-2"})
        self.assertTrue(res.data["passed"])
