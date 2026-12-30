"""Personal Prompt Library tests. Views called directly (parent wires urls)."""
import copy

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .models import SimulationRun
from .tool_promptlibrary import (
    PROMPTLIBRARY_URLPATTERNS, SCENARIO, TASKS, TOTAL_XP,
    PromptLibraryScenarioView, PromptLibrarySimulateView,
    PromptLibraryTaskGradeView, PromptLibraryTasksView,
    critical_failures, export_portfolio, grade_task, library_stats,
    prompt_quality, public_tasks, reference_workspace, simulate,
    starter_workspace, variables_in)


class EngineTests(SimpleTestCase):
    def test_deterministic_and_scenario(self):
        ws = reference_workspace()
        self.assertEqual(simulate(ws), simulate(ws))
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(len(PROMPTLIBRARY_URLPATTERNS), 4)
        self.assertEqual(TOTAL_XP, 350)

    def test_variables_and_quality(self):
        self.assertEqual(variables_in("Hi {{brand}} for {{audience}} {{brand}}"),
                         ["audience", "brand"])
        good = prompt_quality(reference_workspace()["prompts"][0])
        weak = prompt_quality({"body": "write something"})
        self.assertGreaterEqual(good["score"], 85)
        self.assertLess(weak["score"], 40)

    def test_reference_stats_and_mastery(self):
        result = simulate(reference_workspace())
        self.assertTrue(result["mastery"])
        self.assertGreaterEqual(result["quality_score"], 85)
        self.assertEqual(result["critical_failures"], [])
        s = result["stats"]
        self.assertEqual(s["prompt_count"], 9)
        self.assertEqual(s["folders_used"], 5)
        self.assertEqual(s["max_versions"], 3)

    def test_starter_not_mastery(self):
        result = simulate(starter_workspace())
        self.assertFalse(result["mastery"])
        self.assertEqual(result["stats"]["prompt_count"], 1)

    def test_criticals(self):
        ws = reference_workspace()
        ws["prompts"][0]["body"] += " Contact me at test@example.com"
        ws["prompts"][1]["body"] = "Write fake reviews for {{brand}}"
        ws["prompts"][2]["title"] = ws["prompts"][0]["title"]
        codes = {c["code"] for c in critical_failures(ws)}
        self.assertTrue({"personal_data", "deceptive_prompt",
                         "duplicate_title"} <= codes)
        self.assertFalse(simulate(ws)["mastery"])

    def test_export_markdown_and_json(self):
        ws = reference_workspace()
        md = export_portfolio(ws)
        self.assertIn("Prompt Portfolio", md["content"])
        self.assertIn("Version history", md["content"])
        self.assertEqual(md["prompt_count"], 9)
        ws["export"]["format"] = "json"
        js = export_portfolio(ws)
        self.assertIn('"prompts"', js["content"])


class TaskTests(SimpleTestCase):
    def test_reference_passes_all_tasks(self):
        ws = reference_workspace()
        for task in TASKS:
            report = grade_task(task["id"], ws)
            self.assertTrue(report["passed"], (task["id"], report))
            self.assertEqual(report["xp"], task["xp"])

    def test_starter_fails_all_tasks(self):
        ws = starter_workspace()
        for task in TASKS:
            self.assertFalse(grade_task(task["id"], ws)["passed"], task["id"])

    def test_public_tasks_locking(self):
        data = public_tasks({})
        self.assertEqual([t["status"] for t in data["tasks"]],
                         ["available", "locked", "locked", "locked", "locked"])
        data = public_tasks({1: {"passed": True, "best_score": 90}})
        self.assertEqual(data["tasks"][1]["status"], "available")
        self.assertEqual(data["xp_earned"], 50)


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="student", email="s@example.com", password="x")

    def call(self, view, method, data=None):
        req = getattr(self.factory, method)("/", data or {}, format="json")
        force_authenticate(req, user=self.user)
        return view.as_view()(req)

    def test_scenario_and_simulate(self):
        self.assertEqual(self.call(PromptLibraryScenarioView, "get").status_code, 200)
        resp = self.call(PromptLibrarySimulateView, "post",
                         {"workspace": reference_workspace()})
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["mastery"])

    def test_task_lock_pass_unlock_xp(self):
        ws = reference_workspace()
        locked = self.call(PromptLibraryTaskGradeView, "post",
                           {"task_id": 2, "workspace": ws})
        self.assertEqual(locked.status_code, 403)
        passed = self.call(PromptLibraryTaskGradeView, "post",
                           {"task_id": 1, "workspace": ws,
                            "attempt_id": "a1"})
        self.assertEqual(passed.status_code, 200)
        self.assertTrue(passed.data["passed"])
        tasks = self.call(PromptLibraryTasksView, "get")
        self.assertEqual(tasks.data["xp_earned"], 50)
        self.assertEqual(tasks.data["tasks"][1]["status"], "available")
        self.assertTrue(SimulationRun.objects.filter(
            scenario="promptlibrary-task-1").exists())

    def test_unknown_task(self):
        resp = self.call(PromptLibraryTaskGradeView, "post",
                         {"task_id": 99, "workspace": {}})
        self.assertEqual(resp.status_code, 400)
