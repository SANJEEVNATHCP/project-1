from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_aianalytics import (AiAnalyticsTaskGradeView, AiAnalyticsTasksView,
    answer_question, forecast, grade_task, reference_workspace, simulate, totals)

class AiAnalyticsTests(TestCase):
    def test_dataset_story(self):
        t=totals(); self.assertGreater(t["email"]["roas"],10)
        self.assertGreater(t["google_ads"]["revenue"],700000)
    def test_ask_intents(self):
        self.assertEqual(answer_question("Why CPA spike?")["intent"],"cpa")
        self.assertEqual(answer_question("best ROAS channel")["intent"],"best_channel")
        self.assertIn("Meta",answer_question("cpa")["answer"])
    def test_forecast_deterministic(self):
        a=forecast("revenue",4,"trend"); b=forecast("revenue",4,"trend")
        self.assertEqual(a,b); self.assertEqual(len(a["points"]),4)
        self.assertGreater(a["points"][-1]["value"],a["points"][0]["value"])
    def test_reference_passes_all(self):
        ws=reference_workspace()
        for tid in range(1,6): self.assertTrue(grade_task(tid,ws)["passed"],tid)
        self.assertGreaterEqual(simulate(ws)["score"],85)
    def test_empty_fails(self):
        for tid in range(1,6): self.assertFalse(grade_task(tid,{})["passed"],tid)
    def test_guarantee_critical(self):
        ws=reference_workspace(); ws["report"]["recommendations"].append("We guarantee double revenue next month for sure.")
        self.assertFalse(grade_task(5,ws)["passed"])
    def test_lock_pass_unlock_xp(self):
        user=get_user_model().objects.create_user(username="ana",email="ana@test.local",password="x")
        f=APIRequestFactory(); ws=reference_workspace()
        req=f.post("/grade/",{"task_id":2,"workspace":ws},format="json"); force_authenticate(req,user=user)
        self.assertEqual(AiAnalyticsTaskGradeView.as_view()(req).status_code,403)
        req=f.post("/grade/",{"task_id":1,"workspace":ws},format="json"); force_authenticate(req,user=user)
        res=AiAnalyticsTaskGradeView.as_view()(req); self.assertTrue(res.data["passed"]); self.assertEqual(res.data["xp"],50)
        req=f.get("/tasks/"); force_authenticate(req,user=user)
        tasks=AiAnalyticsTasksView.as_view()(req).data
        self.assertFalse(tasks["tasks"][1]["locked"]); self.assertEqual(tasks["xp_earned"],50)
