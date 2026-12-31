from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_certexam import (CERTEXAM_URLPATTERNS, QUESTIONS, SCENARIO, TASKS,
    TOTAL_XP, CertExamTaskGradeView, grade_task, reference_workspace,
    simulate, starter_workspace)

class EngineTests(SimpleTestCase):
    def test_bank_and_no_answers_leaked(self):
        self.assertEqual(len(QUESTIONS), 36)
        self.assertEqual(len({q["module"] for q in QUESTIONS}), 18)
        for q in SCENARIO["mock_questions"]:
            self.assertNotIn("answer", q); self.assertNotIn("explanation", q)
        self.assertEqual(len(SCENARIO["practice_questions"]), 18)
        self.assertEqual(len(CERTEXAM_URLPATTERNS), 4); self.assertEqual(TOTAL_XP, 390)
    def test_reference_pass_certificate(self):
        r = simulate(reference_workspace())
        self.assertEqual(r["score"], 100); self.assertTrue(r["passed"])
        self.assertGreaterEqual(r["readiness"], 85); self.assertTrue(r["certificate_eligible"])
        self.assertEqual(len(r["domains"]), 8)
    def test_starter_fails(self):
        r = simulate(starter_workspace())
        self.assertFalse(r["passed"]); self.assertFalse(r["certificate_eligible"])
    def test_tasks_reference_and_starter(self):
        # task1-3 need practice workspace
        ws = reference_workspace(); ws["exam_type"] = "practice"
        ws["answers"] = {str(q["id"]): q["answer"] for q in QUESTIONS[::2]}
        for tid in (1, 2, 3): self.assertTrue(grade_task(tid, ws)["passed"], tid)
        for tid in (4, 5): self.assertTrue(grade_task(tid, reference_workspace())["passed"], tid)
        for t in TASKS: self.assertFalse(grade_task(t["id"], starter_workspace())["passed"])

class ViewTests(TestCase):
    def test_lock_then_pass(self):
        user = get_user_model().objects.create_user(username="ce", email="ce@x.local", password="x")
        f = APIRequestFactory()
        ws = reference_workspace(); ws["exam_type"] = "practice"
        ws["answers"] = {str(q["id"]): q["answer"] for q in QUESTIONS[::2]}
        req = f.post("/", {"task_id": 2, "workspace": ws}, format="json"); force_authenticate(req, user)
        self.assertEqual(CertExamTaskGradeView.as_view()(req).status_code, 403)
        req = f.post("/", {"task_id": 1, "workspace": ws}, format="json"); force_authenticate(req, user)
        self.assertTrue(CertExamTaskGradeView.as_view()(req).data["passed"])
        req = f.post("/", {"task_id": 2, "workspace": ws}, format="json"); force_authenticate(req, user)
        self.assertTrue(CertExamTaskGradeView.as_view()(req).data["passed"])
