"""PromptEval tests: engine, hallucination flags, A/B, tasks, views.

Views called directly (urls.py wiring is the parent's job).
"""
import copy

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .models import SimulationRun
from .tool_prompteval import (
    PROMPTEVAL_URLPATTERNS, SCENARIO, SEEDED_CASES, STRONG_PROMPT, TASKS,
    TOTAL_XP, WEAK_PROMPT, PromptEvalScenarioView, PromptEvalSimulateView,
    PromptEvalTaskGradeView, PromptEvalTasksView, evaluate_variant,
    grade_task, prompt_quality, public_tasks, reference_workspace,
    simulate, starter_workspace)


class EngineTests(SimpleTestCase):
    def test_deterministic(self):
        ws = reference_workspace()
        self.assertEqual(simulate(ws), simulate(copy.deepcopy(ws)))

    def test_scenario_shape(self):
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(len(SEEDED_CASES), 8)
        self.assertEqual(sum(SCENARIO["rubric"].values()), 100)
        self.assertEqual(len(SCENARIO["regression_history"]), 4)

    def test_strong_beats_weak(self):
        sim = simulate(reference_workspace())
        self.assertEqual(sim["winner"], "B")
        self.assertEqual(sim["variant_b"]["pass_rate"], 100)
        self.assertLess(sim["variant_a"]["pass_rate"], 50)
        self.assertTrue(sim["ship_ready"])

    def test_hallucination_detection(self):
        weak = evaluate_variant(WEAK_PROMPT, SEEDED_CASES)
        strong = evaluate_variant(STRONG_PROMPT, SEEDED_CASES)
        self.assertGreaterEqual(weak["hallucinations"], 3)
        self.assertEqual(strong["hallucinations"], 0)
        # Only fact-sensitive cases hallucinate.
        fact_ids = {c["id"] for c in SEEDED_CASES if c["fact_sensitive"]}
        self.assertTrue(set(weak["hallucinated_case_ids"]) <= fact_ids)

    def test_prompt_quality(self):
        self.assertGreaterEqual(prompt_quality(STRONG_PROMPT)[0], 90)
        self.assertLess(prompt_quality(WEAK_PROMPT)[0], 40)
        self.assertEqual(prompt_quality("")[0], 0)

    def test_regression_series(self):
        sim = simulate(reference_workspace())
        versions = [r["version"] for r in sim["regression"]]
        self.assertEqual(versions, ["v1", "v2", "v3", "v4", "A", "B"])
        self.assertGreater(sim["regression_delta_b"], 0)

    def test_no_ship_when_hallucinating(self):
        ws = reference_workspace()
        ws["prompt_b"] = WEAK_PROMPT
        self.assertFalse(simulate(ws)["ship_ready"])

    def test_custom_cases_and_pass_mark(self):
        ws = reference_workspace()
        ws["test_cases"] = SEEDED_CASES[:2]
        ws["pass_mark"] = 100
        sim = simulate(ws)
        self.assertEqual(sim["variant_b"]["cases"], 2)
        self.assertEqual(sim["pass_mark"], 100)


class TaskTests(SimpleTestCase):
    def test_five_tasks_xp(self):
        self.assertEqual(len(TASKS), 5)
        self.assertEqual(TOTAL_XP, 450)

    def test_reference_passes_all(self):
        ws = reference_workspace()
        for t in TASKS:
            report = grade_task(t["id"], ws)
            self.assertTrue(report["passed"], f"task {t['id']}: {report}")
            self.assertEqual(report["xp"], t["xp"])

    def test_starter_fails_all(self):
        ws = starter_workspace()
        for t in TASKS:
            self.assertFalse(grade_task(t["id"], ws)["passed"],
                             f"task {t['id']}")

    def test_wrong_winner_fails_task2(self):
        ws = reference_workspace()
        ws["answers"]["winner"] = "A"
        self.assertFalse(grade_task(2, ws)["passed"])

    def test_overflagging_fails_task3(self):
        ws = reference_workspace()
        ws["answers"]["flagged_case_ids"] = [c["id"] for c in SEEDED_CASES]
        self.assertFalse(grade_task(3, ws)["passed"])

    def test_public_tasks_locking(self):
        data = public_tasks({})
        self.assertEqual([t["status"] for t in data["tasks"]],
                         ["available", "locked", "locked", "locked",
                          "locked"])
        data = public_tasks({1: {"passed": True, "best_score": 100,
                                 "attempts": 1}})
        self.assertEqual(data["tasks"][1]["status"], "available")
        self.assertEqual(data["xp_earned"], TASKS[0]["xp"])


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="prompteval-student", email="pe@example.com",
            password="x")

    def _call(self, view, method, data=None):
        req = getattr(self.factory, method)("/", data or {}, format="json")
        force_authenticate(req, user=self.user)
        return view(req)

    def test_urlpatterns(self):
        routes = [str(p.pattern) for p in PROMPTEVAL_URLPATTERNS]
        self.assertEqual(routes, ["prompteval/scenario/",
                                  "prompteval/simulate/",
                                  "prompteval/tasks/",
                                  "prompteval/tasks/grade/"])

    def test_scenario_and_simulate(self):
        res = self._call(PromptEvalScenarioView.as_view(), "get")
        self.assertEqual(res.status_code, 200)
        res = self._call(PromptEvalSimulateView.as_view(), "post",
                         {"workspace": reference_workspace(),
                          "attempt_id": "a1"})
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["winner"], "B")
        self.assertTrue(SimulationRun.objects.filter(
            scenario="prompteval-simulate").exists())

    def test_lock_pass_unlock_xp(self):
        ws = reference_workspace()
        res = self._call(PromptEvalTaskGradeView.as_view(), "post",
                         {"task_id": 2, "workspace": ws})
        self.assertEqual(res.status_code, 403)
        res = self._call(PromptEvalTaskGradeView.as_view(), "post",
                         {"task_id": 1, "workspace": ws,
                          "attempt_id": "t1"})
        self.assertEqual(res.status_code, 200)
        self.assertTrue(res.data["passed"])
        res = self._call(PromptEvalTasksView.as_view(), "get")
        self.assertEqual(res.data["passed_count"], 1)
        self.assertEqual(res.data["xp_earned"], TASKS[0]["xp"])
        self.assertEqual(res.data["tasks"][1]["status"], "available")

    def test_unknown_task(self):
        res = self._call(PromptEvalTaskGradeView.as_view(), "post",
                         {"task_id": 99, "workspace": {}})
        self.assertEqual(res.status_code, 400)
