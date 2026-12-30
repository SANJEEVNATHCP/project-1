from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_agentbuilder import STARTER, TASKS, grade, score, simulate, TasksView, GradeView

class AgentBuilderTests(TestCase):
    def test_starter_scores_high(self):
        self.assertGreaterEqual(score(STARTER)["score"],85)
        self.assertEqual(score(STARTER)["critical_failures"],[])
    def test_empty_weak(self):
        self.assertLess(score({})["score"],30)
    def test_simulate_deterministic_trace(self):
        a,b=simulate(STARTER),simulate(STARTER)
        self.assertEqual(a["reply"],b["reply"]); self.assertTrue(any(n["node"]=="tool" for n in a["trace"]))
    def test_messaging_without_approval_critical(self):
        ws={**STARTER,"human_approval":False}
        self.assertTrue(score(ws)["critical_failures"])
    def test_reference_passes_all_tasks(self):
        ws={**STARTER,"tools":["web_search","spreadsheet","email_draft","calculator"]}
        for t in TASKS: self.assertTrue(grade(t["id"],ws)["passed"],t)
    def test_empty_fails_all(self):
        for t in TASKS: self.assertFalse(grade(t["id"],{})["passed"])
    def test_lock_pass_unlock_xp(self):
        user=get_user_model().objects.create_user(username="ab1",email="ab1@test.local",password="x")
        f=APIRequestFactory()
        req=f.post("/grade/",{"task_id":2,"workspace":STARTER},format="json"); force_authenticate(req,user=user)
        self.assertEqual(GradeView.as_view()(req).status_code,403)
        req=f.post("/grade/",{"task_id":1,"workspace":STARTER},format="json"); force_authenticate(req,user=user)
        res=GradeView.as_view()(req); self.assertTrue(res.data["passed"]); self.assertEqual(res.data["xp_awarded"],50)
        req=f.get("/tasks/"); force_authenticate(req,user=user)
        data=TasksView.as_view()(req).data
        self.assertEqual(data["tasks"][1]["status"],"available"); self.assertEqual(data["xp_earned"],50)
