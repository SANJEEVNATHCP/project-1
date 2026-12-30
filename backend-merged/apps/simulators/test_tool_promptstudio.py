
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_promptstudio import GradeView, TasksView
from .tool_promptstudio import STARTER, grade, score, simulate
REF2=dict(STARTER,task="Write an SEO blog outline about choosing cotton kurtis for festive season",
 format="H2 headings with sub-bullets, introduction and FAQ section",
 constraints="Maximum 1200 words. No fake statistics, fact-check all claims.")
REF3=dict(STARTER,task="Write an Instagram caption for {{brand}} festive launch",
 format="Caption under 150 words plus 5 hashtags",
 examples="Example 1: Cotton mornings, festive colours ✨ Shop link in bio #KavyaKurtis\nExample 2: Pooja-ready in breathable cotton 🌼 #FestiveWear",
 variables=[{"name":"brand","value":"Kavya Kurtis"}])
REF4=dict(STARTER,task="Write a promotional email with clear CTA button for festive collection",
 format="Subject line, preheader, body paragraphs, CTA button text",
 constraints="Include unsubscribe footer, no fake discounts, maximum 180 words.",
 variables=[{"name":"first_name","value":"Priya"}])
class PromptStudioTests(TestCase):
    def test_starter_scores_high(self): self.assertGreaterEqual(score(STARTER)["score"],85)
    def test_weak_prompt_low(self): self.assertLess(score({"task":"write ad"})["score"],50)
    def test_simulate_deterministic(self): self.assertEqual(simulate(STARTER),simulate(STARTER))
    def test_variables_substituted(self): self.assertIn("cotton kurtis",simulate(STARTER)["assembled_prompt"])
    def test_critical_personal_data(self):
        ws=dict(STARTER,context="Email priya@example.com about kurtis for festive season launch campaign")
        self.assertTrue(score(ws)["critical_failures"])
    def test_all_tasks_pass_reference(self):
        for tid,ws in [(1,STARTER),(2,REF2),(3,REF3),(4,REF4),(5,STARTER)]:
            self.assertTrue(grade(tid,ws)["passed"],tid)
    def test_starter_fails_wrong_task(self): self.assertFalse(grade(4,STARTER)["passed"])
    def test_api_lock_pass_unlock(self):
        u=get_user_model().objects.create_user(username="ps1",email="ps1@test.local",password="Pass12345")
        f=APIRequestFactory()
        req=f.post("/grade/",{"task_id":2,"workspace":REF2},format="json"); force_authenticate(req,user=u)
        self.assertEqual(GradeView.as_view()(req).status_code,403)
        req=f.post("/grade/",{"task_id":1,"workspace":STARTER},format="json"); force_authenticate(req,user=u)
        r=GradeView.as_view()(req); self.assertTrue(r.data["passed"]); self.assertEqual(r.data["xp_awarded"],50)
        req=f.get("/tasks/"); force_authenticate(req,user=u)
        self.assertEqual(TasksView.as_view()(req).data["tasks"][1]["status"],"available")
