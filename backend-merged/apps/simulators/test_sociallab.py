"""SocialLab tests: determinism, dataset, engine, criticals, tasks, views.

Views are called directly (urls.py wiring is the parent's job), using
APIRequestFactory + force_authenticate.
"""
import copy

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .models import SimulationRun
from .sociallab import (SCENARIO, SOCIALLAB_URLPATTERNS,
                        SocialLabScenarioView, SocialLabSimulateView,
                        SocialLabTaskGradeView, SocialLabTasksView,
                        best_time_factor, caption_quality,
                        critical_failures, dataset_summary,
                        empty_workspace, guided_workspace,
                        hashtag_assessment, media_factor, simulate,
                        simulate_post)
from .sociallab_tasks import (TASKS, grade_task, public_tasks,
                              reference_workspace)


class EngineTests(SimpleTestCase):
    def test_deterministic(self):
        ws = reference_workspace(10)
        self.assertEqual(simulate(ws), simulate(ws))
        self.assertEqual(simulate_post(ws["posts"][0], ws),
                         simulate_post(ws["posts"][0], ws))
        self.assertEqual(dataset_summary(), dataset_summary())

    def test_scenario_shape(self):
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(SCENARIO["aov_inr"], 1499)
        self.assertEqual(len(SCENARIO["accounts"]), 5)
        self.assertEqual({a["key"] for a in SCENARIO["accounts"]},
                         {"ig", "fb", "linkedin", "youtube", "x"})
        for account in SCENARIO["accounts"]:
            self.assertIn("followers", account)
            self.assertIn("status", account)
        self.assertEqual(len(SCENARIO["posts"]), 36)
        for post in SCENARIO["posts"]:
            for field in ("platform", "pillar", "media_type", "caption",
                          "reach", "engagement", "clicks"):
                self.assertIn(field, post)
        self.assertEqual(len(SCENARIO["daily_series"]), 30)
        for day in SCENARIO["daily_series"]:
            for field in ("followers", "reach", "engagement"):
                self.assertIn(field, day)
        self.assertTrue(SCENARIO["inbox"])
        for item in SCENARIO["inbox"]:
            for field in ("sentiment", "age_hours", "spam"):
                self.assertIn(field, item)
        self.assertTrue(any(i["sentiment"] == "negative"
                            and i["age_hours"] > 24
                            for i in SCENARIO["inbox"]))
        self.assertTrue(SCENARIO["listening"]["mentions"])
        self.assertTrue(SCENARIO["listening"]["hashtags"])
        self.assertEqual(len(SCENARIO["competitors"]), 3)
        demo = SCENARIO["demographics"]
        self.assertTrue(demo["age"] and demo["cities"])
        heatmap = demo["active_hours"]
        self.assertEqual(len(heatmap["values"]), 7)
        self.assertTrue(all(len(row) == len(heatmap["hour_blocks"])
                            for row in heatmap["values"]))
        self.assertEqual(sum(p["share_pct"] for p in SCENARIO["pillars"]),
                         100)
        summary = SCENARIO["analytics_summary"]
        self.assertEqual(summary["best_platform"], "ig")
        self.assertEqual(summary["worst_pillar"], "Offers")

    def test_workspace_shape(self):
        for ws in (guided_workspace(), empty_workspace("independent"),
                   reference_workspace(10)):
            for field in ("mode", "team_mode", "accounts", "pillars",
                          "posts", "inbox_actions", "report", "plan_30d"):
                self.assertIn(field, ws)
            self.assertEqual(set(ws["accounts"]),
                             {"ig", "fb", "linkedin", "youtube", "x"})
            for account in ws["accounts"].values():
                self.assertEqual(set(account),
                                 {"connected", "handle", "bio_link",
                                  "profile_complete"})
            self.assertEqual(set(ws["inbox_actions"]),
                             {"replied_ids", "hidden_spam_ids",
                              "assigned_ids"})
        post = guided_workspace()["posts"][0]
        for field in ("id", "caption", "hashtags", "first_comment",
                      "media_type", "platforms", "pillar",
                      "scheduled_day", "scheduled_hour", "status",
                      "copyrighted_media", "adapted_per_platform",
                      "hook_seconds"):
            self.assertIn(field, post)

    def test_caption_quality(self):
        good = caption_quality(
            "3 ways to style one cotton kurti — which is yours?\n"
            "Save this and tap link in bio to shop festive kurtis "
            "from Coimbatore.")
        bad = caption_quality("New collection available now.")
        self.assertGreaterEqual(good["score"], 85)
        self.assertTrue(good["hook_first_line"])
        self.assertTrue(good["has_question"] and good["has_number"]
                        and good["has_cta"])
        self.assertLess(bad["score"], 50)
        self.assertEqual(caption_quality("")["score"], 0)

    def test_hashtag_assessment(self):
        good = hashtag_assessment(
            ["KavyaClothing", "Coimbatore", "CottonKurti", "FestiveWear"])
        self.assertGreaterEqual(good["score"], 85)
        self.assertFalse(good["is_spam"])
        spam = hashtag_assessment([f"tag{i}" for i in range(31)])
        self.assertTrue(spam["is_spam"])
        self.assertEqual(spam["score"], 0)
        self.assertLess(hashtag_assessment([])["score"], good["score"])
        self.assertTrue(hashtag_assessment(
            ["followforfollow", "kurti"])["spam_tags"])

    def test_reel_best_time_beats_bad_time(self):
        ws = reference_workspace(4)
        reel = copy.deepcopy(ws["posts"][0])
        self.assertEqual(reel["media_type"], "reel")
        best = simulate_post(dict(reel, scheduled_hour=19), ws)
        bad = simulate_post(dict(reel, scheduled_hour=3), ws)
        self.assertGreater(best["reach"], bad["reach"] * 1.5)
        self.assertEqual(best_time_factor("ig", 19), 1.25)
        self.assertLess(best_time_factor("ig", 3), 0.8)
        image = simulate_post(dict(reel, media_type="image",
                                   scheduled_hour=19), ws)
        carousel = simulate_post(dict(reel, media_type="carousel",
                                      scheduled_hour=19), ws)
        self.assertGreater(best["reach"], carousel["reach"])
        self.assertGreater(carousel["reach"], image["reach"])
        self.assertGreater(media_factor("reel"), media_factor("carousel"))
        self.assertGreater(media_factor("carousel"),
                           media_factor("image"))

    def test_critical_failures_each(self):
        base = reference_workspace(10)
        self.assertEqual(critical_failures(base), [])
        self.assertEqual(critical_failures(guided_workspace()), [])

        ws = copy.deepcopy(base)
        ws["posts"][0]["approved"] = False  # team_mode + published
        self.assertIn("unapproved_publish",
                      {c["key"] for c in critical_failures(ws)})

        ws = copy.deepcopy(base)
        ws["posts"][0]["hashtags"] = [f"tag{i}" for i in range(31)]
        self.assertIn("hashtag_spam",
                      {c["key"] for c in critical_failures(ws)})

        ws = copy.deepcopy(base)
        ws["posts"][0]["platforms"] = ["ig", "fb", "x"]
        ws["posts"][0]["adapted_per_platform"] = False
        self.assertIn("same_caption_all_platforms",
                      {c["key"] for c in critical_failures(ws)})

        ws = copy.deepcopy(base)
        ws["inbox_actions"]["replied_ids"] = []
        self.assertIn("negative_ignored_24h",
                      {c["key"] for c in critical_failures(ws)})

        ws = copy.deepcopy(base)
        ws["posts"][0]["copyrighted_media"] = True
        self.assertIn("copyrighted_media",
                      {c["key"] for c in critical_failures(ws)})

    def test_rubric_reference_high_empty_low(self):
        sim = simulate(reference_workspace(10))
        self.assertGreaterEqual(sim["score"], 85)
        self.assertTrue(sim["mastery"])
        self.assertEqual(sim["critical_failures"], [])
        self.assertGreater(sim["totals"]["reach"], 0)
        self.assertGreater(sim["totals"]["follower_growth"], 0)
        empty = simulate(empty_workspace("independent"))
        self.assertLess(empty["score"], 30)
        self.assertFalse(empty["mastery"])
        self.assertEqual(empty["totals"]["posts_published"], 0)


class TaskTests(SimpleTestCase):
    def test_ten_tasks_870_xp(self):
        self.assertEqual(len(TASKS), 10)
        self.assertEqual([t["xp"] for t in TASKS],
                         [50, 60, 70, 70, 90, 90, 100, 90, 100, 150])
        self.assertEqual(sum(t["xp"] for t in TASKS), 870)
        for task in TASKS:
            self.assertEqual(sum(c["weight"] for c in task["criteria"]),
                             100, task["title"])

    def test_reference_passes_every_task(self):
        for task in TASKS:
            report = grade_task(task["id"],
                                reference_workspace(task["id"]))
            self.assertTrue(report["passed"],
                            f"T{task['id']} {task['title']}: "
                            f"{report['feedback']}")
            self.assertEqual(report["xp"], task["xp"])
            self.assertEqual(report["xp_earned"], task["xp"])
            for criterion in report["criteria"]:
                for field in ("label", "target", "achieved", "met",
                              "hint"):
                    self.assertIn(field, criterion)

    def test_starters_fail_most(self):
        failures = sum(1 for task in TASKS
                       if not grade_task(task["id"],
                                         task["starter"])["passed"])
        self.assertGreaterEqual(failures, 8)

    def test_public_tasks_locking(self):
        data = public_tasks({})
        self.assertEqual(data["tasks"][0]["status"], "available")
        self.assertEqual(data["tasks"][1]["status"], "locked")
        self.assertEqual(data["total_xp"], 870)
        data = public_tasks({1: {"passed": True, "best_score": 100,
                                 "attempts": 1}})
        self.assertEqual(data["tasks"][1]["status"], "available")
        self.assertEqual(data["xp_earned"], 50)


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="sociallab-student", email="social@example.in",
            password="x")

    def _call(self, view, method, data=None):
        request = getattr(self.factory, method)("/", data or {},
                                                format="json")
        force_authenticate(request, user=self.user)
        return view(request)

    def test_urlpatterns(self):
        routes = {str(p.pattern) for p in SOCIALLAB_URLPATTERNS}
        self.assertEqual(routes, {"sociallab/scenario/",
                                  "sociallab/simulate/",
                                  "sociallab/tasks/",
                                  "sociallab/tasks/grade/"})

    def test_scenario_and_simulate(self):
        resp = self._call(SocialLabScenarioView.as_view(), "get")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(len(resp.data["posts"]), 36)
        self.assertIn("SIMULATED", resp.data["label"])
        resp = self._call(SocialLabSimulateView.as_view(), "post",
                          {"workspace": reference_workspace(10),
                           "attempt_id": "a1"})
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["mastery"])
        resp2 = self._call(SocialLabSimulateView.as_view(), "post",
                           {"workspace": reference_workspace(10),
                            "attempt_id": "a1"})
        self.assertTrue(resp2.data["duplicate"])

    def test_sequential_unlock_and_xp(self):
        locked = self._call(SocialLabTaskGradeView.as_view(), "post",
                            {"task_id": 2,
                             "workspace": reference_workspace(2)})
        self.assertEqual(locked.status_code, 403)
        passed = self._call(SocialLabTaskGradeView.as_view(), "post",
                            {"task_id": 1,
                             "workspace": reference_workspace(1),
                             "attempt_id": "t1"})
        self.assertEqual(passed.status_code, 200)
        self.assertTrue(passed.data["passed"])
        self.assertEqual(passed.data["xp"], 50)
        tasks = self._call(SocialLabTasksView.as_view(), "get")
        self.assertEqual(tasks.data["xp_earned"], 50)
        self.assertEqual(tasks.data["tasks"][1]["status"], "available")
        self.assertEqual(tasks.data["tasks"][2]["status"], "locked")
        self.assertTrue(SimulationRun.objects.filter(
            scenario="sociallab-task-1").exists())
        unknown = self._call(SocialLabTaskGradeView.as_view(), "post",
                             {"task_id": 99, "workspace": {}})
        self.assertEqual(unknown.status_code, 400)
