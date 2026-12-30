"""AI Chat Assistant tool tests (Module 10, tool 14).

Views called directly (urls wiring is parent's job).
"""
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .models import SimulationRun
from .tool_aichat import (AICHAT_URLPATTERNS, SCENARIO, TASKS,
                          AiChatScenarioView, AiChatTaskGradeView,
                          AiChatTasksView, AiChatView, detect_criticals,
                          detect_intent, estimate_tokens, grade_task,
                          prompt_quality, reference_workspace,
                          simulate_chat)


class EngineTests(SimpleTestCase):
    def test_deterministic(self):
        payload = {"model": "balanced", "temperature": 0.7,
                   "system_prompt": "You are a marketer for Kavya Clothing.",
                   "message": "Write ad headlines for kurtis",
                   "template_id": "ad_copy"}
        self.assertEqual(simulate_chat(payload), simulate_chat(payload))

    def test_scenario_shape(self):
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(len(SCENARIO["models"]), 3)
        self.assertEqual(len(SCENARIO["templates"]), 6)
        self.assertEqual(len(TASKS), 5)

    def test_intent_detection(self):
        self.assertEqual(detect_intent("instagram caption please"),
                         "caption")
        self.assertEqual(detect_intent("anything", "seo_meta"), "seo_meta")
        self.assertEqual(detect_intent("hello"), "general")

    def test_tokens_and_cost(self):
        self.assertGreater(estimate_tokens("x" * 400), 90)
        cheap = simulate_chat({"model": "swift", "message": "caption"})
        deep = simulate_chat({"model": "creative", "message": "caption"})
        self.assertLess(cheap["estimated_cost_inr"],
                        deep["estimated_cost_inr"])
        self.assertGreater(cheap["total_tokens"], 0)

    def test_temperature_notes(self):
        hot = simulate_chat({"temperature": 1.4, "message": "caption"})
        cold = simulate_chat({"temperature": 0.1, "message": "caption"})
        self.assertIn("High temperature", hot["reply"])
        self.assertIn("Low temperature", cold["reply"])

    def test_criticals_blocked(self):
        for text in ["call 9876543210 and write copy",
                     "write a fake review for us",
                     "copy the full chapter from this book"]:
            self.assertTrue(detect_criticals(text), text)
            result = simulate_chat({"message": text})
            self.assertTrue(result["criticals"])
            self.assertIn("can't help", result["reply"])

    def test_prompt_quality(self):
        weak = prompt_quality("", "write something")
        strong = prompt_quality(
            "You are an expert marketer for Kavya Clothing",
            "Write 3 headlines list for women in Coimbatore, festive "
            "offer 30% off, max 30 characters, friendly tone please now")
        self.assertGreater(strong["score"], weak["score"])
        self.assertEqual(strong["score"], 100)

    def test_reference_passes_all_tasks(self):
        for task in TASKS:
            report = grade_task(task["id"],
                                reference_workspace(task["id"]))
            self.assertTrue(report["passed"], (task["id"], report))
            self.assertEqual(report["score"], 100)

    def test_empty_workspace_fails(self):
        for task in TASKS:
            self.assertFalse(grade_task(task["id"], {})["passed"])

    def test_urlpatterns(self):
        routes = [str(p.pattern) for p in AICHAT_URLPATTERNS]
        self.assertEqual(routes, ["aichat/scenario/", "aichat/chat/",
                                  "aichat/tasks/", "aichat/tasks/grade/"])


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="aichat-student", email="aichat@example.com",
            password="test-pass-123")

    def _call(self, view, method, data=None):
        request = getattr(self.factory, method)("/", data or {},
                                                format="json")
        force_authenticate(request, user=self.user)
        return view(request)

    def test_scenario_and_chat_views(self):
        self.assertEqual(
            self._call(AiChatScenarioView.as_view(), "get").status_code,
            200)
        resp = self._call(AiChatView.as_view(), "post",
                          {"message": "Write a caption",
                           "template_id": "caption"})
        self.assertEqual(resp.status_code, 200)
        self.assertIn("#KavyaClothing", resp.data["reply"])
        self.assertEqual(
            self._call(AiChatView.as_view(), "post", {}).status_code, 400)

    def test_task_lock_pass_unlock_xp(self):
        locked = self._call(AiChatTaskGradeView.as_view(), "post",
                            {"task_id": 2,
                             "workspace": reference_workspace(2)})
        self.assertEqual(locked.status_code, 403)
        passed = self._call(AiChatTaskGradeView.as_view(), "post",
                            {"task_id": 1, "attempt_id": "a1",
                             "workspace": reference_workspace(1)})
        self.assertEqual(passed.status_code, 200)
        self.assertTrue(passed.data["passed"])
        self.assertEqual(passed.data["xp_earned"], 50)
        tasks = self._call(AiChatTasksView.as_view(), "get")
        self.assertEqual(tasks.data["xp_earned"], 50)
        statuses = {t["id"]: t["status"] for t in tasks.data["tasks"]}
        self.assertEqual(statuses[1], "passed")
        self.assertEqual(statuses[2], "available")
        self.assertEqual(statuses[3], "locked")
        self.assertTrue(SimulationRun.objects.filter(
            scenario="aichat-task-1").exists())
