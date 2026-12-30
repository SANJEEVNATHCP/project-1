import copy, json
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_apitester import STARTER, grade, score, simulate, webhook_test, GradeView, TasksView

def ws(**kw):
    w = copy.deepcopy(STARTER); w.update(kw); return w

class ApiTesterTests(TestCase):
    def test_starter_scores_high_no_criticals(self):
        s = score(STARTER)
        self.assertGreaterEqual(s["score"], 85); self.assertEqual(s["critical_failures"], [])
    def test_post_lead_201_deterministic(self):
        a, b = simulate(STARTER), simulate(STARTER)
        self.assertEqual(a["status"], 201); self.assertEqual(a["body"], b["body"])
        self.assertIn("idempotency_key", a["body"]["data"])
    def test_get_leads_200(self):
        r = simulate(ws(method="GET", url="https://api.kavyaclothing.example/v1/leads", body=""))
        self.assertEqual(r["status"], 200); self.assertEqual(len(r["body"]["data"]), 3)
    def test_no_auth_401(self):
        r = simulate(ws(auth={"type": "none", "token": ""}))
        self.assertEqual(r["status"], 401)
    def test_invalid_json_400(self):
        self.assertEqual(simulate(ws(body="{not json"))["status"], 400)
    def test_missing_fields_422(self):
        self.assertEqual(simulate(ws(body=json.dumps({"name": "X"})))["status"], 422)
    def test_unknown_endpoint_404(self):
        r = simulate(ws(method="GET", url="https://api.kavyaclothing.example/v1/nope", body=""))
        self.assertEqual(r["status"], 404); self.assertIn("available", r["body"])
    def test_secret_in_url_critical(self):
        s = score(ws(url="https://api.kavyaclothing.example/v1/leads?api_key=abc123"))
        self.assertTrue(any("Secret in URL" in c for c in s["critical_failures"]))
    def test_http_webhook_and_no_signing_criticals(self):
        w = ws(); w["webhook"].update(url="http://hooks.example.com/x", signing=False)
        crit = score(w)["critical_failures"]
        self.assertTrue(any("http" in c for c in crit))
        self.assertTrue(any("signing OFF" in c for c in crit))
    def test_webhook_signing_and_retry(self):
        r = webhook_test(STARTER)
        self.assertTrue(r["signature"].startswith("sha256="))
        self.assertTrue(r["delivered"]); self.assertEqual(len(r["attempts"]), 2)
        self.assertEqual(r["attempts"][1]["wait_before_s"], 10)
    def test_reference_passes_all_tasks(self):
        t1 = ws(method="GET", url="https://api.kavyaclothing.example/v1/leads", body="")
        for tid, w in [(1, t1), (2, STARTER), (3, STARTER), (4, STARTER), (5, STARTER)]:
            g = grade(tid, w)
            self.assertTrue(g["passed"], f"task {tid}: {g['criteria']} score={g['score']}")
    def test_empty_fails(self):
        empty = {"method": "GET", "url": "", "params": [], "headers": [],
                 "auth": {"type": "none", "token": ""}, "body": "", "webhook": {}}
        for tid in range(1, 6):
            self.assertFalse(grade(tid, empty)["passed"])
    def test_lock_pass_unlock_xp(self):
        user = get_user_model().objects.create_user(username="api1", email="a@x.in", password="x")
        f = APIRequestFactory()
        req = f.post("/", {"task_id": 2, "workspace": STARTER}, format="json")
        force_authenticate(req, user=user)
        self.assertEqual(GradeView.as_view()(req).status_code, 403)
        t1 = ws(method="GET", url="https://api.kavyaclothing.example/v1/leads", body="")
        req = f.post("/", {"task_id": 1, "workspace": t1}, format="json")
        force_authenticate(req, user=user)
        res = GradeView.as_view()(req); self.assertTrue(res.data["passed"])
        self.assertEqual(res.data["xp_awarded"], 50)
        req = f.get("/"); force_authenticate(req, user=user)
        tasks = TasksView.as_view()(req).data
        self.assertEqual(tasks["xp_earned"], 50)
        self.assertEqual(tasks["tasks"][1]["status"], "available")
