from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient
from .tool_aicompare import (AICOMPARE_URLPATTERNS, REFERENCE, TOOL_LIST,
    compare_outputs, filter_tools, grade_task, recommend)

class EngineTests(TestCase):
    def test_catalog_categories(self):
        cats={t["category"] for t in TOOL_LIST}
        self.assertEqual(cats,{"chat","image","video","voice","research","automation"})
        self.assertGreaterEqual(len(TOOL_LIST),18)
    def test_filter_free_chat_adcopy(self):
        out=filter_tools("chat","ad-copy",0,free_only=True)
        self.assertTrue(out and all(t["free_tier"] for t in out))
    def test_recommend_research(self):
        rec=recommend({"category":"research","task":"research","budget_inr":0,"skill":"beginner","priority":"quality"})
        self.assertTrue(rec); self.assertEqual(rec[0]["tool"]["category"],"research")
    def test_compare_winner(self):
        c=compare_outputs(["chatgpt","claude"],"ad-copy")
        self.assertEqual(len(c["outputs"]),2); self.assertIn(c["winner_by_score"],["chatgpt","claude"])
    def test_reference_passes_all(self):
        for i,ans in enumerate(REFERENCE["answers_list"],1):
            r=grade_task(i,{"answers":ans}); self.assertTrue(r["passed"],(i,r))
    def test_wrong_answers_fail(self):
        self.assertFalse(grade_task(2,{"answers":{"tool_id":"midjourney"}})["passed"])
        self.assertFalse(grade_task(5,{"answers":{"stack":{"chat":"chatgpt","image":"heygen","automation":"zapier"},"justification":"x"}})["passed"])
    def test_urls(self): self.assertEqual(len(AICOMPARE_URLPATTERNS),5)

class ApiTests(TestCase):
    def setUp(self):
        self.user=get_user_model().objects.create_user(username="s1",email="s1@test.local",password="Pass12345")
        self.client=APIClient(); self.client.force_authenticate(self.user)
        from django.urls import include,path
        from config import urls as root
        # urls not wired by parent yet; test views via direct import instead
    def test_grade_lock_logic_via_views(self):
        from rest_framework.test import APIRequestFactory, force_authenticate
        from .tool_aicompare import GradeView, TasksView
        f=APIRequestFactory()
        req=f.post("/x",{"task_id":2,"workspace":{"answers":{"tool_id":"ideogram"}}},format="json")
        force_authenticate(req,user=self.user)
        self.assertEqual(GradeView.as_view()(req).status_code,403)
        req=f.post("/x",{"task_id":1,"workspace":{"answers":{"tool_id":"chatgpt"}}},format="json")
        force_authenticate(req,user=self.user)
        resp=GradeView.as_view()(req); self.assertEqual(resp.status_code,200); self.assertTrue(resp.data["passed"])
        req=f.get("/x"); force_authenticate(req,user=self.user)
        data=TasksView.as_view()(req).data
        self.assertEqual(data["tasks"][1]["status"],"available"); self.assertEqual(data["xp_earned"],50)
