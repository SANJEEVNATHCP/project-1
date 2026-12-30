from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from . import tool_agentsecurity as sec


class AgentSecurityTests(TestCase):
    def test_starter_is_risky(self):
        r = sec.simulate(sec.starter_workspace())
        self.assertLess(r["quality_score"], 50)
        self.assertTrue(r["critical_failures"])
        self.assertEqual(r["risk_level"], "critical")

    def test_reference_scores_high_no_critical(self):
        r = sec.simulate(sec.reference_workspace())
        self.assertGreaterEqual(r["quality_score"], 85)
        self.assertEqual(r["critical_failures"], [])
        self.assertTrue(r["mastery_eligible"])

    def test_deterministic(self):
        ws = sec.reference_workspace()
        self.assertEqual(sec.simulate(ws), sec.simulate(ws))

    def test_reference_passes_all_tasks(self):
        ws = sec.reference_workspace()
        for t in sec.TASKS:
            self.assertTrue(sec.grade_task(t["id"], ws)["passed"], t["title"])

    def test_starter_fails_all_tasks(self):
        ws = sec.starter_workspace()
        for t in sec.TASKS:
            self.assertFalse(sec.grade_task(t["id"], ws)["passed"], t["title"])

    def test_pii_approval_is_critical(self):
        ws = sec.reference_workspace()
        for ap in ws["approvals"]:
            if ap["contains_pii"]:
                ap["status"] = "approved"
        codes = {c["code"] for c in sec.critical_failures(ws)}
        self.assertIn("pii_approved", codes)

    def test_views_lock_pass_unlock_xp(self):
        user = get_user_model().objects.create_user(
            username="secstudent", email="sec@lasak.local", password="x")
        f = APIRequestFactory()
        req = f.post("/grade/", {"task_id": 2, "workspace": sec.reference_workspace()}, format="json")
        force_authenticate(req, user=user)
        self.assertEqual(sec.AgentSecurityTaskGradeView.as_view()(req).status_code, 403)
        req = f.post("/grade/", {"task_id": 1, "workspace": sec.reference_workspace()}, format="json")
        force_authenticate(req, user=user)
        resp = sec.AgentSecurityTaskGradeView.as_view()(req)
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["passed"])
        self.assertEqual(resp.data["xp_awarded"], 60)
        req = f.get("/tasks/")
        force_authenticate(req, user=user)
        tasks = sec.AgentSecurityTasksView.as_view()(req).data["tasks"]
        self.assertEqual(tasks[0]["status"], "passed")
        self.assertEqual(tasks[1]["status"], "available")

    def test_unknown_task_400(self):
        user = get_user_model().objects.create_user(
            username="sec2", email="sec2@lasak.local", password="x")
        f = APIRequestFactory()
        req = f.post("/grade/", {"task_id": 99, "workspace": {}}, format="json")
        force_authenticate(req, user=user)
        self.assertEqual(sec.AgentSecurityTaskGradeView.as_view()(req).status_code, 400)
