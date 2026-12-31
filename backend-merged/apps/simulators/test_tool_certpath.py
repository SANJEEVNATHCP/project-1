"""Certification Path tests. Views called directly (parent wires urls)."""
import copy

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .tool_certpath import (
    CERTPATH_URLPATTERNS, MONTHLY_CREDITS, SCENARIO, TASKS, TOTAL_XP,
    CertPathScenarioView, CertPathSimulateView, CertPathTaskGradeView,
    CertPathTasksView, critical_failures, earned_badges, grade_task,
    public_tasks, reference_workspace, simulate, starter_workspace, stats)


class EngineTests(SimpleTestCase):
    def test_deterministic_and_scenario(self):
        ws = reference_workspace()
        self.assertEqual(simulate(ws), simulate(ws))
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(len(CERTPATH_URLPATTERNS), 4)
        self.assertEqual([s["id"] for s in SCENARIO["stages"]],
                         ["learn", "labs", "badges", "exam", "certificate"])
        self.assertEqual({p["id"] for p in SCENARIO["paths"]},
                         {"associate", "professional"})
        self.assertEqual(TOTAL_XP, 380)
        self.assertEqual(len(TASKS), 5)

    def test_reference_ready_zero_criticals(self):
        result = simulate(reference_workspace())
        self.assertGreaterEqual(result["readiness_score"], 85)
        self.assertEqual(result["critical_failures"], [])
        self.assertTrue(result["mastery"])
        self.assertEqual(result["verdict"], "Certificate ready")
        self.assertTrue(all(s["done"] for s in result["stages"]))
        s = result["stats"]
        self.assertEqual(s["path_courses_done"], s["path_courses_total"])
        self.assertEqual(s["path_labs_done"], s["path_labs_total"])
        self.assertLessEqual(s["credits_spent"], MONTHLY_CREDITS)

    def test_starter_weak(self):
        result = simulate(starter_workspace())
        self.assertLess(result["readiness_score"], 40)
        self.assertFalse(result["mastery"])

    def test_badges_only_from_labs(self):
        ws = starter_workspace()
        ws["completed_labs"] = ["lab-adlab"]
        self.assertEqual(earned_badges(ws), [])
        ws["completed_labs"] = ["lab-adlab", "lab-taglab"]
        self.assertIn("badge-paid-search", earned_badges(ws))

    def test_criticals(self):
        ws = starter_workspace()
        ws["claimed_badges"] = ["badge-paid-search"]  # labs not done
        ws["credits_spent"] = MONTHLY_CREDITS + 5
        ws["exam_booked"] = True  # readiness far below 60
        codes = {c["code"] for c in critical_failures(ws)}
        self.assertTrue({"fake_badge_claim", "credits_overspent",
                         "exam_booked_not_ready"} <= codes)

        pro = starter_workspace()
        pro["path_id"] = "professional"
        self.assertIn("professional_without_foundation",
                      {c["code"] for c in critical_failures(pro)})

        no_learn = starter_workspace()
        no_learn["completed_courses"] = []
        no_learn["completed_labs"] = ["lab-adlab"]
        self.assertIn("labs_without_learn",
                      {c["code"] for c in critical_failures(no_learn)})

    def test_reference_passes_all_tasks_empty_fails(self):
        for t in TASKS:
            self.assertTrue(grade_task(t["id"], reference_workspace())["passed"],
                            f"task {t['id']}")
        empty = {"mode": "independent", "path_id": "associate",
                 "enrolled": False, "completed_courses": [],
                 "completed_labs": [], "claimed_badges": [],
                 "credits_spent": 0,
                 "practice_exam": {"attempts": 0, "best_score": 0},
                 "study_hours_week": 0, "portfolio_project": False,
                 "exam_booked": False}
        for t in TASKS:
            self.assertFalse(grade_task(t["id"], empty)["passed"],
                             f"task {t['id']}")

    def test_public_tasks_unlock_shape(self):
        data = public_tasks({1: {"passed": True, "best_score": 40}})
        self.assertEqual(data["tasks"][0]["status"], "passed")
        self.assertEqual(data["tasks"][1]["status"], "available")
        self.assertEqual(data["tasks"][2]["status"], "locked")
        self.assertEqual(data["xp_earned"], 50)


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="certstudent", email="cert@lasak.local",
            password="test-pass-123")

    def call(self, view, method, path, data=None):
        req = getattr(self.factory, method)(path, data or {}, format="json")
        force_authenticate(req, user=self.user)
        return view(req)

    def test_scenario_simulate_tasks(self):
        res = self.call(CertPathScenarioView.as_view(), "get",
                        "/certpath/scenario/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(len(res.data["badges"]), 7)
        res = self.call(CertPathSimulateView.as_view(), "post",
                        "/certpath/simulate/",
                        {"workspace": reference_workspace()})
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(res.data["readiness_score"], 85)
        res = self.call(CertPathTasksView.as_view(), "get",
                        "/certpath/tasks/")
        self.assertEqual(res.data["tasks"][0]["status"], "available")

    def test_lock_pass_unlock_and_unknown(self):
        grade = CertPathTaskGradeView.as_view()
        res = self.call(grade, "post", "/certpath/tasks/grade/",
                        {"task_id": 2, "workspace": reference_workspace()})
        self.assertEqual(res.status_code, 403)
        res = self.call(grade, "post", "/certpath/tasks/grade/",
                        {"task_id": 99, "workspace": {}})
        self.assertEqual(res.status_code, 400)
        res = self.call(grade, "post", "/certpath/tasks/grade/",
                        {"task_id": 1, "workspace": reference_workspace(),
                         "attempt_id": "certpath-test-1"})
        self.assertTrue(res.data["passed"])
        self.assertEqual(res.data["xp"], 50)
        res = self.call(grade, "post", "/certpath/tasks/grade/",
                        {"task_id": 2, "workspace": reference_workspace(),
                         "attempt_id": "certpath-test-2"})
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["passed"])
