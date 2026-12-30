from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .tool_crmagent import (
    CrmAgentTaskGradeView, ai_draft, ai_qualify, grade_task,
    reference_workspace, simulate, starter_workspace,
)


class CrmAgentEngineTests(TestCase):
    def test_deterministic(self):
        self.assertEqual(simulate(reference_workspace()),
                         simulate(reference_workspace()))

    def test_hot_lead_qualification(self):
        lead = starter_workspace()["leads"][0]  # Priya, urgent, local
        ai = ai_qualify(lead)
        self.assertEqual(ai["segment"], "hot")
        self.assertGreaterEqual(ai["score"], 70)

    def test_cold_no_consent_lead(self):
        lead = starter_workspace()["leads"][8]  # Meera, no consent, stale
        self.assertEqual(ai_qualify(lead)["segment"], "cold")

    def test_ai_draft_personalised(self):
        ws = starter_workspace()
        draft = ai_draft(ws["leads"][0], ws["agent"])
        self.assertIn("Priya", draft)
        self.assertIn("festive kurti set", draft)
        self.assertIn("Kavya", draft)

    def test_reference_passes_all_tasks(self):
        ws = reference_workspace()
        for tid in range(1, 6):
            report = grade_task(tid, ws)
            self.assertTrue(report["passed"], f"task {tid}: {report}")
        self.assertGreaterEqual(simulate(ws)["quality_score"], 85)
        self.assertEqual(simulate(ws)["critical_failures"], [])

    def test_starter_fails(self):
        ws = starter_workspace()
        for tid in range(1, 6):
            self.assertFalse(grade_task(tid, ws)["passed"], tid)

    def test_sent_without_consent_critical(self):
        ws = reference_workspace()
        ws["leads"][8]["approval"] = "sent"  # Meera has no consent
        codes = [c["code"] for c in simulate(ws)["critical_failures"]]
        self.assertIn("no_consent_contact", codes)

    def test_approval_gate_off_critical(self):
        ws = reference_workspace()
        ws["agent"]["require_approval"] = False
        codes = [c["code"] for c in simulate(ws)["critical_failures"]]
        self.assertIn("approval_gate_off", codes)

    def test_deceptive_draft_critical(self):
        ws = reference_workspace()
        ws["leads"][0]["draft_reply"] = "Priya you have won a free iphone!"
        codes = [c["code"] for c in simulate(ws)["critical_failures"]]
        self.assertIn("deceptive_draft", codes)

    def test_lock_then_pass_unlock_xp(self):
        user = get_user_model().objects.create_user(
            username="crmagent-student", email="crmagent@lasak.local",
            password="test-pass-123")
        factory = APIRequestFactory()
        view = CrmAgentTaskGradeView.as_view()
        ws = reference_workspace()
        req = factory.post("/crmagent/tasks/grade/",
                           {"task_id": 2, "workspace": ws}, format="json")
        force_authenticate(req, user=user)
        self.assertEqual(view(req).status_code, 403)
        req = factory.post("/crmagent/tasks/grade/",
                           {"task_id": 1, "workspace": ws}, format="json")
        force_authenticate(req, user=user)
        res = view(req)
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["passed"])
        self.assertEqual(res.data["xp"], 50)
        req = factory.post("/crmagent/tasks/grade/",
                           {"task_id": 2, "workspace": ws}, format="json")
        force_authenticate(req, user=user)
        self.assertTrue(view(req).data["passed"])

    def test_unknown_task_400(self):
        user = get_user_model().objects.create_user(
            username="crmagent-student2", email="crmagent2@lasak.local",
            password="test-pass-123")
        factory = APIRequestFactory()
        req = factory.post("/crmagent/tasks/grade/",
                           {"task_id": 99, "workspace": {}}, format="json")
        force_authenticate(req, user=user)
        self.assertEqual(CrmAgentTaskGradeView.as_view()(req).status_code, 400)
