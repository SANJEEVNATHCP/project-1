import copy
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_workflowbuilder import STARTER, TASKS, ExecuteView, GradeView, TasksView, execute, grade, score

CAPSTONE={"name":"Capstone","active":True,"nodes":[
 {"id":"a","type":"trigger","label":"Schedule Trigger Daily","x":0,"y":0,"config":"Every day 9 AM IST, fetch new leads"},
 {"id":"b","type":"agent","label":"AI Agent Qualify","x":0,"y":0,"config":"Score lead intent, no invented facts, retry on timeout"},
 {"id":"c","type":"condition","label":"IF Hot Lead","x":0,"y":0,"config":"score >= 70 hot else nurture"},
 {"id":"d","type":"tool","label":"CRM Create Lead","x":0,"y":0,"config":"Create CRM lead, assign counsellor, error fallback queue"},
 {"id":"e","type":"tool","label":"Email Content Tool","x":0,"y":0,"config":"Generate email content draft for nurture"},
 {"id":"f","type":"output","label":"WhatsApp Welcome","x":0,"y":0,"config":"Approved template, opt-in checked, consent honoured"},
 {"id":"g","type":"output","label":"Slack Alert Output","x":0,"y":0,"config":"Alert counsellor channel on hot lead, notify team"},
 {"id":"h","type":"agent","label":"AI Agent Summary","x":0,"y":0,"config":"Summarise execution, retry once on error"}],
 "edges":[{"from":"a","to":"b"},{"from":"b","to":"c"},{"from":"c","to":"d"},{"from":"c","to":"e"},
          {"from":"d","to":"f"},{"from":"d","to":"g"},{"from":"e","to":"h"}]}
class WorkflowBuilderTests(TestCase):
    def test_starter_scores_high(self):
        self.assertGreaterEqual(score(STARTER)["score"],85)
        self.assertEqual(score(STARTER)["critical_failures"],[])
    def test_execute_logs(self):
        r=execute(STARTER); self.assertTrue(r["success"]); self.assertEqual(len(r["logs"]),5)
    def test_empty_fails(self):
        r=score({"nodes":[],"edges":[]}); self.assertEqual(r["score"],0); self.assertTrue(r["critical_failures"])
    def test_cycle_critical(self):
        ws=copy.deepcopy(STARTER); ws["edges"].append({"from":"n5","to":"n1"})
        self.assertTrue(any("Cycle" in c for c in score(ws)["critical_failures"]))
    def test_whatsapp_no_optin_critical(self):
        ws=copy.deepcopy(STARTER); ws["nodes"][4]["label"]="WhatsApp Blast"; ws["nodes"][4]["config"]="Send WhatsApp blast to all"
        self.assertTrue(any("opt-in" in c for c in score(ws)["critical_failures"]))
    def test_reference_passes_tasks(self):
        for tid in (1,2,3):
            self.assertTrue(grade(tid,STARTER if tid<3 else CAPSTONE)["passed"],tid)
        self.assertTrue(grade(4,CAPSTONE)["passed"])
        self.assertTrue(grade(5,CAPSTONE)["passed"])
    def test_views_lock_unlock(self):
        user=get_user_model().objects.create_user(username="wb",email="wb@test.local",password="x")
        f=APIRequestFactory()
        req=f.post("/x",{"task_id":2,"workspace":STARTER},format="json"); force_authenticate(req,user=user)
        self.assertEqual(GradeView.as_view()(req).status_code,403)
        req=f.post("/x",{"task_id":1,"workspace":STARTER},format="json"); force_authenticate(req,user=user)
        r=GradeView.as_view()(req); self.assertTrue(r.data["passed"]); self.assertEqual(r.data["xp_awarded"],50)
        req=f.get("/x"); force_authenticate(req,user=user)
        tasks=TasksView.as_view()(req).data["tasks"]
        self.assertEqual(tasks[0]["status"],"passed"); self.assertEqual(tasks[1]["status"],"available")
        req=f.post("/x",{"workspace":STARTER},format="json"); force_authenticate(req,user=user)
        self.assertTrue(ExecuteView.as_view()(req).data["success"])
    def test_unknown_task(self): self.assertIsNone(grade(99,STARTER))
