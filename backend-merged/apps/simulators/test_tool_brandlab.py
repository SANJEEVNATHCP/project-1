from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .tool_brandlab import (BRANDLAB_URLPATTERNS, MASTERY_THRESHOLD,
                            assessment, grade_task, reference_workspace,
                            simulate, starter_workspace)

User = get_user_model()
AREA_IDS = ["business_profile", "competitor_research", "survey_quality",
            "research_analysis", "buyer_persona", "objectives_kpi"]


class BrandLabAssessmentTests(TestCase):
    def test_six_areas_weights_sum_100(self):
        r = simulate(reference_workspace())
        self.assertEqual([a["id"] for a in r["activity_scores"]], AREA_IDS)
        self.assertEqual(sum(a["max"] for a in r["activity_scores"]), 100)
        for a in r["activity_scores"]:
            self.assertIn("mistakes", a)
            self.assertIn("missing_information", a)
            self.assertIn("improvement_suggestions", a)
            self.assertEqual(a["status"], "complete")

    def test_reference_mastery_80_unlocks_next_module(self):
        r = simulate(reference_workspace())
        self.assertGreaterEqual(r["quality_score"], MASTERY_THRESHOLD)
        self.assertEqual(r["completion_percentage"], 100)
        self.assertTrue(r["mastery"])
        self.assertTrue(r["next_module_unlocked"])
        self.assertEqual(r["next_module"]["number"], 2)
        self.assertIn("Module 2", r["module_completion_message"])
        self.assertFalse(r["retry_required"])
        self.assertIsNone(r["retry_scenario"])
        self.assertEqual(r["critical_failures"], [])

    def test_below_80_retry_scenario_and_weak_activities(self):
        r = simulate(starter_workspace())
        self.assertLess(r["quality_score"], MASTERY_THRESHOLD)
        self.assertGreater(r["quality_score"], 30)
        self.assertFalse(r["mastery"])
        self.assertFalse(r["next_module_unlocked"])
        self.assertIsNone(r["next_module"])
        self.assertTrue(r["retry_required"])
        self.assertIn("brief", r["retry_scenario"])
        self.assertTrue(r["retry_scenario"]["focus_areas"])
        self.assertTrue(r["assessment"]["incorrect_activities"])
        self.assertTrue(r["improvement_suggestions"])
        self.assertTrue(r["assessment"]["missing_information"])

    def test_retry_scenario_rotates_by_attempt(self):
        ws = starter_workspace()
        first = simulate(ws)["retry_scenario"]["id"]
        ws["attempt_number"] = 2
        second = simulate(ws)["retry_scenario"]["id"]
        self.assertNotEqual(first, second)

    def test_empty_workspace_zero_completion(self):
        r = simulate({})
        self.assertEqual(r["quality_score"], 0)
        self.assertEqual(r["completion_percentage"], 0)
        codes = [c["code"] for c in r["critical_failures"]]
        self.assertIn("no_business_name", codes)
        self.assertEqual(len(r["assessment"]["incorrect_activities"]), 6)

    def test_criticals_self_duplicate_persona_objective(self):
        ws = reference_workspace()
        ws["competitors"].append(dict(ws["competitors"][0]))
        ws["competitors"].append({"name": "Kavya Clothing", "selected": True})
        for p in ws["personas"]:
            p["challenges"] = []
            p["pains"] = []
        ws["marketing_objective"]["target"] = 0
        ws["marketing_objective"]["kpis"] = ws["marketing_objective"]["kpis"][:1]
        codes = [c["code"] for c in simulate(ws)["critical_failures"]]
        for code in ("duplicate_competitor", "self_as_competitor",
                     "persona_no_challenges", "objective_no_target",
                     "kpis_below_two"):
            self.assertIn(code, codes)
        self.assertFalse(simulate(ws)["next_module_unlocked"])

    def test_persona_grounding_mistake(self):
        ws = reference_workspace()
        ws["personas"][0]["challenges"] = ["No parking near office"]
        ws["personas"][0]["pains"] = ["No parking near office"]
        persona = assessment(ws)["areas"]["buyer_persona"]
        self.assertTrue(any("do not match" in m
                            for m in persona["mistakes"]))

    def test_deterministic(self):
        ws = reference_workspace()
        self.assertEqual(simulate(ws), simulate(ws))


class BrandLabTaskTests(TestCase):
    def test_tasks_align_five_stages(self):
        from .tool_brandlab import TASKS
        self.assertEqual([t["stage"] for t in TASKS], [1, 2, 3, 4, 5])
        self.assertIn("Google Search", TASKS[1]["title"])
        self.assertIn("Google Forms", TASKS[2]["title"])
        self.assertIn("ChatGPT", TASKS[3]["title"])
        self.assertIn("80%", TASKS[4]["brief"])

    def test_reference_passes_all_tasks_empty_fails(self):
        for tid in range(1, 6):
            report = grade_task(tid, reference_workspace())
            self.assertTrue(report["passed"], tid)
            self.assertEqual(report["stage"], tid)
            self.assertFalse(grade_task(tid, {})["passed"], tid)

    def test_task5_report_carries_unlock_and_retry(self):
        report = grade_task(5, reference_workspace())
        self.assertTrue(report["next_module_unlocked"])
        report = grade_task(5, starter_workspace())
        self.assertFalse(report["passed"])
        self.assertTrue(report["retry_required"])
        self.assertIsNotNone(report["retry_scenario"])

    def test_stage_criticals_do_not_block_earlier_stage(self):
        # Starter has only 1 KPI (Stage 5 critical) but Stage 1 is complete.
        self.assertTrue(grade_task(1, starter_workspace())["passed"])


class BrandLabApiTests(TestCase):
    def setUp(self):
        self.user = User.objects.create_user(
            username="brandstudent", email="brand@test.local",
            password="test-pass-123")
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        from django.test import override_settings
        self._urls = override_settings(ROOT_URLCONF=__name__)
        self._urls.enable()
        self.addCleanup(self._urls.disable)

    def test_scenario_and_tasks(self):
        r = self.client.get("/api/v1/simulators/brandlab/scenario/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("Module 1", r.data["module"])
        self.assertEqual(r.data["mastery_threshold"], 80)
        self.assertEqual(len(r.data["simulated_tools"]), 3)
        self.assertEqual(len(r.data["stages"]), 5)
        self.assertGreaterEqual(len(r.data["competitor_results"]), 5)
        self.assertGreaterEqual(
            len(r.data["sample_customer_responses"]), 10)
        r = self.client.get("/api/v1/simulators/brandlab/tasks/")
        self.assertEqual(len(r.data["tasks"]), 5)
        self.assertEqual(r.data["tasks"][0]["status"], "available")
        self.assertEqual(r.data["tasks"][1]["status"], "locked")

    def test_simulate_assessment_shape(self):
        r = self.client.post("/api/v1/simulators/brandlab/simulate/",
                             {"workspace": reference_workspace()},
                             format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(len(r.data["activity_scores"]), 6)
        self.assertTrue(r.data["next_module_unlocked"])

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
