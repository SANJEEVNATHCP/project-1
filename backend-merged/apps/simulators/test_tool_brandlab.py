from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .tool_brandlab import (BRANDLAB_URLPATTERNS, grade_task,
                            reference_workspace, simulate,
                            starter_workspace)

User = get_user_model()


class BrandLabEngineTests(TestCase):
    def test_reference_scores_85_plus_no_criticals(self):
        r = simulate(reference_workspace())
        self.assertGreaterEqual(r["quality_score"], 85)
        self.assertEqual(r["critical_failures"], [])
        self.assertTrue(r["mastery"])

    def test_empty_workspace_weak_with_critical(self):
        r = simulate({})
        self.assertLess(r["quality_score"], 25)
        codes = [c["code"] for c in r["critical_failures"]]
        self.assertIn("no_business_name", codes)

    def test_starter_partial(self):
        r = simulate(starter_workspace())
        self.assertGreater(r["quality_score"], 30)
        self.assertLess(r["quality_score"], 85)

    def test_criticals_self_duplicate_persona_kpi(self):
        ws = reference_workspace()
        ws["competitors"].append(dict(ws["competitors"][0]))
        ws["competitors"].append({"name": "Kavya Clothing"})
        ws["personas"][0]["pains"] = []
        ws["objectives"][0]["target"] = 0
        codes = [c["code"] for c in simulate(ws)["critical_failures"]]
        for code in ("duplicate_competitor", "self_as_competitor",
                     "persona_no_pains", "kpi_no_target"):
            self.assertIn(code, codes)

    def test_deterministic(self):
        ws = reference_workspace()
        self.assertEqual(simulate(ws), simulate(ws))

    def test_reference_passes_all_tasks_empty_fails(self):
        for tid in range(1, 6):
            self.assertTrue(grade_task(tid, reference_workspace())["passed"], tid)
            self.assertFalse(grade_task(tid, {})["passed"], tid)


class BrandLabApiTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="brandstudent", email="brand@test.local",
            password="test-pass-123")
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        from django.urls import include, path
        from django.test import override_settings
        self._urls = override_settings(ROOT_URLCONF=__name__)
        self._urls.enable()
        self.addCleanup(self._urls.disable)

    def test_scenario_and_tasks(self):
        r = self.client.get("/api/v1/simulators/brandlab/scenario/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("Module 1", r.data["module"])
        r = self.client.get("/api/v1/simulators/brandlab/tasks/")
        self.assertEqual(len(r.data["tasks"]), 5)
        self.assertEqual(r.data["tasks"][0]["status"], "available")
        self.assertEqual(r.data["tasks"][1]["status"], "locked")

    def test_lock_then_pass_unlocks(self):
        ws = reference_workspace()
        r = self.client.post("/api/v1/simulators/brandlab/tasks/grade/",
                             {"task_id": 2, "workspace": ws}, format="json")
        self.assertEqual(r.status_code, 403)
        r = self.client.post("/api/v1/simulators/brandlab/tasks/grade/",
                             {"task_id": 1, "workspace": ws}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.data["passed"])
        self.assertEqual(r.data["xp"], 50)
        r = self.client.post("/api/v1/simulators/brandlab/tasks/grade/",
                             {"task_id": 99, "workspace": ws}, format="json")
        self.assertEqual(r.status_code, 400)


from django.urls import include, path  # noqa: E402
urlpatterns = [path("api/v1/simulators/", include(
    (BRANDLAB_URLPATTERNS, "brandlab")))]
