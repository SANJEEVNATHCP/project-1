from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_agentmonitor import (AGG, RUNS, AgentMonitorTaskGradeView,
                                AgentMonitorTasksView, grade_task, simulate)

REF = {"answers": {"failing_agent": "cart-recovery", "error_type": "webhook_timeout",
                   "failing_span": "tool_call:send_whatsapp", "root_cause_action": "fix_webhook_endpoint",
                   "latency_agent": "analytics-reporter", "latency_action": "reduce_context_cache",
                   "cost_agent": "seo-writer", "cost_action": "smaller_model_draft"},
       "alerts": {"error_rate_pct": 5, "latency_p95_ms": 8000, "daily_cost_inr": 500, "channel": "whatsapp"},
       "retry": {"max_retries": 3, "backoff": "exponential"},
       "incident_note": "Cart recovery webhook timeout caused errors; fixing endpoint and adding alerts."}

class AgentMonitorTests(TestCase):
    def test_dataset_incidents(self):
        self.assertEqual(len(RUNS), 60)
        worst = max(AGG, key=lambda a: a["error_rate"]); self.assertEqual(worst["id"], "cart-recovery")
        costly = max(AGG, key=lambda a: a["cost_inr"]); self.assertEqual(costly["id"], "seo-writer")
    def test_reference_passes_all(self):
        for tid in range(1, 6):
            r = grade_task(tid, REF); self.assertTrue(r["passed"], (tid, r))
    def test_empty_fails(self):
        for tid in range(1, 6): self.assertFalse(grade_task(tid, {})["passed"])
    def test_alerts_trigger(self):
        self.assertTrue(simulate(REF)["triggered_alerts"])
    def test_lock_pass_unlock(self):
        user = get_user_model().objects.create_user(username="am", email="am@test.local", password="x")
        f = APIRequestFactory()
        req = f.post("/", {"task_id": 2, "workspace": REF}, format="json"); force_authenticate(req, user)
        self.assertEqual(AgentMonitorTaskGradeView.as_view()(req).status_code, 403)
        req = f.post("/", {"task_id": 1, "workspace": REF}, format="json"); force_authenticate(req, user)
        self.assertTrue(AgentMonitorTaskGradeView.as_view()(req).data["passed"])
        req = f.get("/"); force_authenticate(req, user)
        tasks = AgentMonitorTasksView.as_view()(req).data["tasks"]
        self.assertTrue(tasks[0]["passed"]); self.assertFalse(tasks[1]["locked"])
