"""GA4 Lab tests: determinism, funnel math, grading, sequential views.

Views are called directly (urls.py wiring is the parent's job), using
APIRequestFactory + force_authenticate.
"""
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .ga4lab import (GA4LAB_URLPATTERNS, Ga4GradeView, Ga4ScenarioView,
                     Ga4TasksView, funnel, get_dataset, insights,
                     realtime_snapshot, summarise, truths)
from .ga4lab_tasks import TASKS, grade_task, public_tasks
from .models import SimulationRun


def correct_answers(task_id):
    t = truths()
    return {
        1: {"channel": t["top_channel_by_sessions"], "metric": "sessions"},
        2: {"channel": t["best_roas_channel"], "roas": t["best_roas"]},
        3: {"key_events": ["purchase", "generate_lead"]},
        4: {"audience": {"name": "Viewed or carted, no purchase — 30d",
                         "include": ["view_item", "add_to_cart"],
                         "exclude": ["purchase"], "membership_days": 30}},
        5: {"from_step": t["funnel_biggest_drop"]["from_step"],
            "to_step": t["funnel_biggest_drop"]["to_step"],
            "drop_pct": t["funnel_biggest_drop"]["drop_pct"]},
        6: {"device": "mobile",
            "cause": "mobile checkout friction and slow payment steps",
            "evidence_metric": "conversion_rate by device"},
        7: {"campaign": t["better_cpa_campaign"],
            "cpa": t["better_cpa_campaign_cpa"]},
        8: {"realtime_checked": True, "event_name": "purchase"},
        9: {"exploration": {"dimensions": ["device_category",
                                           "session_channel"],
                            "metrics": ["sessions", "conversion_rate",
                                        "revenue"]}},
        10: {"report": {
            "finding": "Paid Search earns the best ROAS of any paid "
                       "channel",
            "evidence_metric": f"ROAS {t['best_roas']} on Paid Search "
                               "spend",
            "recommendation": "Shift budget toward Paid Search, "
                              "especially Search - Kurtis Core",
            "roas": t["best_roas"],
            "utm": {"source": "google", "medium": "cpc",
                    "campaign": "kurtis_core_sale"}}},
    }[task_id]


class DatasetTests(SimpleTestCase):
    def test_deterministic(self):
        self.assertEqual(get_dataset(), get_dataset())
        self.assertEqual(summarise(), summarise())
        self.assertEqual(realtime_snapshot(3), realtime_snapshot(3))
        self.assertNotEqual(realtime_snapshot(3), realtime_snapshot(4))

    def test_shape_and_label(self):
        ds = get_dataset()
        self.assertIn("SIMULATED", ds["label"])
        self.assertEqual(ds["aov_inr"], 1499)
        self.assertEqual(len(ds["daily"]), 30)
        self.assertEqual({c["channel"] for c in ds["channels"]}, {
            "Paid Search", "Organic Search", "Direct", "Organic Social",
            "WhatsApp Referral", "Email"})
        paid = next(c for c in ds["channels"]
                    if c["channel"] == "Paid Search")
        self.assertEqual((paid["source"], paid["medium"]), ("google", "cpc"))
        social = next(c for c in ds["channels"]
                      if c["channel"] == "Organic Social")
        self.assertEqual(social["source"], "instagram")
        self.assertEqual(ds["cities"][0]["city"], "Coimbatore")
        self.assertEqual({e["event_name"] for e in ds["events"]}, {
            "page_view", "view_item", "add_to_cart", "begin_checkout",
            "purchase", "generate_lead", "click_whatsapp", "scroll"})
        self.assertEqual(ds["totals"]["revenue"],
                         ds["totals"]["orders"] * 1499)

    def test_planted_insights(self):
        t = truths()
        self.assertEqual(t["top_channel_by_sessions"], "Organic Search")
        self.assertEqual(t["best_roas_channel"], "Paid Search")
        self.assertGreater(t["mobile_session_share_pct"], 60)
        self.assertLess(t["mobile"]["conversion_rate"],
                        t["desktop"]["conversion_rate"] / 2)
        ds = get_dataset()
        social = next(c for c in ds["channels"]
                      if c["channel"] == "Organic Social")
        self.assertEqual(social["engagement_rate"],
                         max(c["engagement_rate"] for c in ds["channels"]))
        self.assertLess(social["conversion_rate"], 1.0)
        self.assertGreater(t["paid_search_cpa_rise_pct"], 25)
        self.assertEqual(len(insights()), 5)

    def test_funnel_math(self):
        f = funnel()
        counts = [s["count"] for s in f["steps"]]
        self.assertEqual(counts, sorted(counts, reverse=True))
        for prev, step in zip(f["steps"], f["steps"][1:]):
            self.assertAlmostEqual(
                step["drop_from_previous_pct"],
                100 * (1 - step["count"] / prev["count"]), places=1)
            self.assertEqual(step["drop_count"],
                             prev["count"] - step["count"])
        self.assertEqual(f["biggest_drop"]["from_step"], "add_to_cart")
        self.assertEqual(f["biggest_drop"]["to_step"], "begin_checkout")
        self.assertEqual(f["steps"][-1]["count"],
                         get_dataset()["totals"]["orders"])

    def test_summarise_filters(self):
        mobile = summarise({"device": "mobile"})
        desktop = summarise({"device": "desktop"})
        self.assertGreater(mobile["sessions"], desktop["sessions"])
        self.assertLess(mobile["conversion_rate"],
                        desktop["conversion_rate"])
        paid = summarise({"channel": "Paid Search"})
        self.assertIsNotNone(paid["roas"])
        self.assertAlmostEqual(paid["roas"],
                               paid["revenue"] / paid["spend"], places=1)
        self.assertIsNone(summarise({"channel": "Organic Search"})["roas"])


class TaskGradingTests(SimpleTestCase):
    def test_ten_tasks_xp_total(self):
        self.assertEqual(len(TASKS), 10)
        self.assertEqual(sum(t["xp"] for t in TASKS), 870)
        for task in TASKS:
            self.assertEqual(sum(c["weight"] for c in task["criteria"]), 100)
            for field in ("id", "title", "brief", "client", "xp",
                          "criteria", "guided_hint"):
                self.assertIn(field, task)
            for crit in task["criteria"]:
                for field in ("key", "label", "target", "section", "hint"):
                    self.assertIn(field, crit)

    def test_each_task_passable_with_correct_answers(self):
        for task in TASKS:
            report = grade_task(task["id"], correct_answers(task["id"]))
            self.assertTrue(report["passed"], (task["id"], report))
            self.assertEqual(report["score"], 100)
            self.assertEqual(report["xp_earned"], task["xp"])
            self.assertTrue(all(r["met"]
                                for r in report["criteria_results"]))

    def test_wrong_and_empty_answers_fail(self):
        for task in TASKS:
            self.assertFalse(grade_task(task["id"], {})["passed"])
        self.assertFalse(grade_task(1, {"channel": "Email",
                                        "metric": "sessions"})["passed"])
        self.assertFalse(grade_task(
            3, {"key_events": ["page_view"]})["passed"])
        self.assertFalse(grade_task(
            4, {"audience": {"include": ["page_view"], "exclude": [],
                             "membership_days": 30}})["passed"])
        self.assertFalse(grade_task(
            6, {"device": "desktop", "cause": "low traffic"})["passed"])
        self.assertFalse(grade_task(
            9, {"exploration": {"dimensions": ["shoe_size"],
                                "metrics": ["vibes"]}})["passed"])

    def test_report_rubric_needs_85_and_utm_and_roas(self):
        good = correct_answers(10)
        self.assertTrue(grade_task(10, good)["passed"])
        no_utm = {"report": {**good["report"], "utm": {"source": "google"}}}
        report = grade_task(10, no_utm)
        self.assertFalse(report["passed"])
        self.assertLess(report["score"], 85)
        bad_roas = {"report": {**good["report"], "roas": 9.99}}
        self.assertFalse(grade_task(10, bad_roas)["passed"])

    def test_public_tasks_sequential_status(self):
        data = public_tasks()
        self.assertEqual(data["total_xp"], 870)
        self.assertEqual(data["tasks"][0]["status"], "available")
        self.assertEqual(data["tasks"][1]["status"], "locked")
        data = public_tasks({1: {"passed": True, "best_score": 100,
                                 "attempts": 1}})
        self.assertEqual(data["tasks"][0]["status"], "passed")
        self.assertEqual(data["tasks"][1]["status"], "available")
        self.assertEqual(data["xp_earned"], TASKS[0]["xp"])


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="ga4-student", password="test-pass-123")

    def _get(self, view, path="/"):
        request = self.factory.get(path)
        force_authenticate(request, user=self.user)
        return view.as_view()(request)

    def _grade(self, task_id, answers, attempt="a1"):
        request = self.factory.post(
            "/ga4lab/tasks/grade/",
            {"task_id": task_id, "answers": answers,
             "attempt_id": attempt}, format="json")
        force_authenticate(request, user=self.user)
        return Ga4GradeView.as_view()(request)

    def test_urlpatterns_for_parent(self):
        self.assertEqual([str(p.pattern) for p in GA4LAB_URLPATTERNS],
                         ["ga4lab/scenario/", "ga4lab/tasks/",
                          "ga4lab/tasks/grade/"])

    def test_scenario_and_tasks_views(self):
        response = self._get(Ga4ScenarioView)
        self.assertEqual(response.status_code, 200)
        for key in ("dataset", "summary", "funnel", "insights"):
            self.assertIn(key, response.data)
        response = self._get(Ga4TasksView)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["tasks"]), 10)
        self.assertEqual(response.data["passed_count"], 0)

    def test_sequential_unlock_and_storage(self):
        # Task 2 locked before task 1 passes.
        response = self._grade(2, correct_answers(2))
        self.assertEqual(response.status_code, 403)
        # Wrong task 1 attempt stored, still locked.
        response = self._grade(1, {"channel": "Email"}, attempt="wrong")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["passed"])
        self.assertEqual(self._grade(2, correct_answers(2)).status_code,
                         403)
        # Correct task 1 unlocks task 2; run stored as ga4lab-task-1.
        response = self._grade(1, correct_answers(1), attempt="right")
        self.assertTrue(response.data["passed"])
        self.assertTrue(SimulationRun.objects.filter(
            user=self.user, scenario="ga4lab-task-1").exists())
        response = self._grade(2, correct_answers(2), attempt="right")
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["passed"])
        tasks = self._get(Ga4TasksView).data
        self.assertEqual(tasks["passed_count"], 2)
        self.assertEqual(tasks["xp_earned"], 50 + 60)

    def test_unknown_task_400(self):
        self.assertEqual(self._grade(99, {}).status_code, 400)
