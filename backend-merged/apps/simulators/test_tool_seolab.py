"""SeoLab tests. Views called directly (parent wires urls)."""
import copy

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .tool_seolab import (
    GAP_IDS, SCENARIO, SEOLAB_URLPATTERNS, TASKS, TOTAL_XP,
    SeoLabScenarioView, SeoLabSimulateView, SeoLabTaskGradeView,
    SeoLabTasksView, critical_failures, grade_task, page_score,
    public_tasks, rankings, reference_workspace, simulate,
    starter_workspace, stats)


class EngineTests(SimpleTestCase):
    def test_deterministic_and_scenario(self):
        ws = reference_workspace()
        self.assertEqual(simulate(ws), simulate(ws))
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(len(SEOLAB_URLPATTERNS), 4)
        self.assertEqual(len(TASKS), 6)
        self.assertEqual(TOTAL_XP, 520)
        self.assertGreaterEqual(len(GAP_IDS), 6)

    def test_reference_ranking_ready(self):
        result = simulate(reference_workspace())
        self.assertGreaterEqual(result["quality_score"], 85)
        self.assertEqual(result["critical_failures"], [])
        self.assertTrue(result["mastery"])
        self.assertGreaterEqual(result["traffic"]["top10_keywords"], 5)
        self.assertGreaterEqual(result["traffic"]["est_clicks_month"], 500)
        s = result["stats"]
        self.assertEqual(s["avg_page_score"], 100)
        self.assertEqual(s["technical_done"], s["technical_total"])
        self.assertEqual(s["aeo_done"], s["aeo_total"])

    def test_starter_weak_unpublished_no_climb(self):
        result = simulate(starter_workspace())
        self.assertLess(result["quality_score"], 40)
        self.assertFalse(result["mastery"])
        for row in result["rankings"]:
            expected = row["old_pos"] or 35
            self.assertEqual(row["new_pos"], expected)

    def test_page_score_checks(self):
        good = reference_workspace()["pages"]["home"]
        self.assertEqual(page_score(good)["score"], 100)
        bad = starter_workspace()["pages"]["home"]
        self.assertLessEqual(page_score(bad)["score"], 20)
        self.assertEqual(len(page_score(good)["checks"]), 10)

    def test_blackhat_and_publish_criticals(self):
        ws = reference_workspace()
        ws["blackhat"]["buy_backlinks"] = True
        ws["blackhat"]["keyword_stuffing"] = True
        codes = {c["code"] for c in critical_failures(ws)}
        self.assertTrue({"blackhat_buy_backlinks",
                         "blackhat_keyword_stuffing"} <= codes)
        # Penalty: rankings drop vs clean reference.
        clean = {r["id"]: r["new_pos"] for r in rankings(reference_workspace())}
        dirty = {r["id"]: r["new_pos"] for r in rankings(ws)}
        self.assertTrue(all(dirty[k] >= clean[k] for k in clean))

        ws2 = starter_workspace()
        ws2["published"] = True  # robots + noindex still broken
        codes2 = {c["code"] for c in critical_failures(ws2)}
        self.assertTrue({"robots_blocking", "noindex_live"} <= codes2)

        ws3 = reference_workspace()
        ws3["pages"]["summer-dresses"]["title"] = ws3["pages"]["home"]["title"]
        self.assertIn("duplicate_titles",
                      {c["code"] for c in critical_failures(ws3)})

    def test_reference_passes_all_tasks_starter_fails(self):
        for t in TASKS:
            self.assertTrue(grade_task(t["id"], reference_workspace())["passed"],
                            f"task {t['id']}")
            self.assertFalse(grade_task(t["id"], starter_workspace())["passed"],
                             f"starter task {t['id']}")

    def test_public_tasks_unlock_shape(self):
        data = public_tasks({1: {"passed": True, "best_score": 80}})
        self.assertEqual([t["status"] for t in data["tasks"]],
                         ["passed", "available", "locked", "locked",
                          "locked", "locked"])
        self.assertEqual(data["xp_earned"], TASKS[0]["xp"])


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="seo-student", email="seo@lasak.local",
            password="test-pass-123")

    def call(self, view, method, data=None):
        req = getattr(self.factory, method)("/x/", data or {}, format="json")
        force_authenticate(req, user=self.user)
        return view(req)

    def test_scenario_simulate_tasks_grade_flow(self):
        resp = self.call(SeoLabScenarioView.as_view(), "get")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["property"], "kavyaclothing.example")

        resp = self.call(SeoLabSimulateView.as_view(), "post",
                         {"workspace": reference_workspace()})
        self.assertEqual(resp.status_code, 200)
        self.assertGreaterEqual(resp.data["quality_score"], 85)

        resp = self.call(SeoLabTasksView.as_view(), "get")
        self.assertEqual(resp.data["tasks"][0]["status"], "available")
        self.assertEqual(resp.data["tasks"][1]["status"], "locked")

        # Locked task 2 -> 403, unknown -> 400.
        resp = self.call(SeoLabTaskGradeView.as_view(), "post",
                         {"task_id": 2, "workspace": reference_workspace()})
        self.assertEqual(resp.status_code, 403)
        resp = self.call(SeoLabTaskGradeView.as_view(), "post",
                         {"task_id": 99, "workspace": {}})
        self.assertEqual(resp.status_code, 400)

        # Pass task 1, task 2 unlocks.
        resp = self.call(SeoLabTaskGradeView.as_view(), "post",
                         {"task_id": 1, "workspace": reference_workspace(),
                          "attempt_id": "a1"})
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["passed"])
        self.assertEqual(resp.data["xp"], TASKS[0]["xp"])
        resp = self.call(SeoLabTasksView.as_view(), "get")
        self.assertEqual(resp.data["tasks"][1]["status"], "available")
