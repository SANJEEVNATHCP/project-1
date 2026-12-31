from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_capstonelab import *
class Engine(SimpleTestCase):
 def test_reference(self):
  r=simulate(reference_workspace()); self.assertGreaterEqual(r["quality_score"],85); self.assertEqual(r["critical_failures"],[]); self.assertTrue(r["mastery"]); self.assertGreater(r["metrics"]["leads"],0)
 def test_starter_weak_deterministic(self):
  self.assertEqual(simulate(starter_workspace()),simulate(starter_workspace())); self.assertLess(simulate(starter_workspace())["quality_score"],70)
 def test_criticals(self):
  ws=reference_workspace(); ws["agent"]["human_approval"]=False; ws["agent"]["auto_send"]=True; ws["lifecycle"]["whatsapp_optin"]=False; ws["report"]["fake_results"]=True
  self.assertTrue({"agent_no_approval","whatsapp_no_optin","fake_results"}<={c["code"] for c in critical_failures(ws)})
 def test_tasks(self):
  self.assertEqual(TOTAL_XP,480)
  for t in TASKS: self.assertTrue(grade_task(t["id"],reference_workspace())["passed"],t)
  self.assertFalse(grade_task(5,starter_workspace())["passed"])
class Views(TestCase):
 def test_lock_pass(self):
  u=get_user_model().objects.create_user(username="cap",email="cap@test.local",password="x"); f=APIRequestFactory()
  req=f.post("/",{"task_id":2,"workspace":reference_workspace()},format="json"); force_authenticate(req,user=u)
  self.assertEqual(CapstoneLabTaskGradeView.as_view()(req).status_code,403)
  req=f.post("/",{"task_id":1,"workspace":reference_workspace()},format="json"); force_authenticate(req,user=u)
  self.assertTrue(CapstoneLabTaskGradeView.as_view()(req).data["passed"])
