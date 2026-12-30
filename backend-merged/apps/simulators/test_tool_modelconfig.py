from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_modelconfig import STARTER, GradeView, TasksView, estimate, grade, score, simulate

REF1=dict(STARTER,use_case="customer_support",model="swift-mini",temperature=0.2,max_tokens=400,
          fallback_model="balanced-pro")
REF2=dict(STARTER,use_case="ad_copy",model="creative-xl",temperature=0.85,max_tokens=700,
          fallback_model="balanced-pro")
REF3=dict(STARTER,use_case="json_extraction",model="swift-mini",temperature=0.1,
          response_format="json",fallback_model="balanced-pro")
REF4=dict(STARTER,fallback_model="reasoning-max")
class ModelConfigTests(TestCase):
    def test_starter_scores_high(self): self.assertGreaterEqual(score(STARTER)["score"],85)
    def test_weak_config_low(self):
        ws=dict(STARTER,model="reasoning-max",temperature=1.6,top_p=0.2,max_tokens=9000,
                fallback_enabled=False,retries=0,timeout_ms=500,pii_filter=False,moderation=False,
                daily_requests=5000,monthly_budget_inr=1000,cache_enabled=False)
        self.assertLess(score(ws)["score"],50)
    def test_simulate_deterministic(self): self.assertEqual(simulate(STARTER),simulate(STARTER))
    def test_cost_scales_with_requests(self):
        self.assertGreater(estimate(dict(STARTER,daily_requests=1000))["monthly_cost_inr"],
                           estimate(STARTER)["monthly_cost_inr"])
    def test_json_critical_on_creative(self):
        ws=dict(REF3,model="creative-xl")
        self.assertTrue(any("JSON" in c for c in score(ws)["critical_failures"]))
    def test_same_model_fallback_critical(self):
        ws=dict(STARTER,fallback_model="balanced-pro")
        self.assertTrue(any("same model" in c for c in score(ws)["critical_failures"]))
    def test_all_tasks_pass_reference(self):
        for tid,ws in [(1,REF1),(2,REF2),(3,REF3),(4,REF4),(5,STARTER)]:
            self.assertTrue(grade(tid,ws)["passed"],(tid,grade(tid,ws)))
    def test_starter_fails_support_task(self): self.assertFalse(grade(1,STARTER)["passed"])
    def test_unknown_task(self): self.assertIsNone(grade(99,STARTER))
    def test_api_lock_pass_unlock(self):
        u=get_user_model().objects.create_user(username="mc1",email="mc1@test.local",password="x-pass-123")
        f=APIRequestFactory()
        req=f.post("/grade/",{"task_id":2,"workspace":REF2},format="json"); force_authenticate(req,user=u)
        self.assertEqual(GradeView.as_view()(req).status_code,403)
        req=f.post("/grade/",{"task_id":1,"workspace":REF1},format="json"); force_authenticate(req,user=u)
        r=GradeView.as_view()(req); self.assertTrue(r.data["passed"]); self.assertEqual(r.data["xp_awarded"],50)
        req=f.get("/tasks/"); force_authenticate(req,user=u)
        self.assertEqual(TasksView.as_view()(req).data["tasks"][1]["status"],"available")
