"""MailLab tests: determinism, engine, rubric/criticals, 10 tasks, views.

Views are called directly (urls.py wiring is the parent's job), using
APIRequestFactory + force_authenticate.
"""
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .maillab import (MAILLAB_URLPATTERNS, MailLabScenarioView,
                      MailLabSimulateView, MailLabTaskGradeView,
                      MailLabTasksView, SCENARIO, critical_failures,
                      empty_workspace, guided_workspace, resolve_segment,
                      simulate, simulate_campaign, subject_quality)
from .maillab_tasks import (TASKS, grade_task, public_tasks,
                            reference_workspace)
from .models import SimulationRun


class EngineTests(SimpleTestCase):
    def test_deterministic(self):
        ws = reference_workspace(10)
        self.assertEqual(simulate(ws), simulate(ws))
        self.assertEqual(simulate_campaign(ws), simulate_campaign(ws))

    def test_scenario_shape(self):
        self.assertEqual(SCENARIO["list_size"], 5000)
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(len(SCENARIO["segments"]), 8)

    def test_subject_quality(self):
        good = subject_quality("{{first_name}}, festive kurtis from ₹999",
                               "New collection inside")
        bad = subject_quality("FREE MONEY!!! ACT NOW WINNER!!!", "")
        self.assertGreaterEqual(good["score"], 70)
        self.assertLess(bad["score"], 30)
        self.assertTrue(bad["spam_words"])

    def test_segment_relevance_beats_blast(self):
        ws = reference_workspace(3)
        targeted = simulate_campaign(ws)
        blast = simulate_campaign(ws, segment_override="all")
        self.assertGreater(targeted["click_rate_pct"],
                           blast["click_rate_pct"])
        self.assertGreater(targeted["segment"]["relevance"],
                           blast["segment"]["relevance"])

    def test_authentication_lifts_inbox(self):
        ws = guided_workspace()
        before = simulate_campaign(ws)
        ws["deliverability"] = {"custom_domain": True, "spf": True,
                                "dkim": True, "dmarc": True,
                                "dmarc_policy": "reject"}
        after = simulate_campaign(ws)
        self.assertLess(before["inbox_placement_pct"], 70)
        self.assertGreaterEqual(after["inbox_placement_pct"], 88)
        self.assertLess(after["spam_rate_pct"], 0.3)

    def test_bought_list_disaster(self):
        ws = reference_workspace(3)
        ws["audience"]["imported_bought_list"] = True
        ws["audience"]["hygiene_cleaned"] = False
        m = simulate_campaign(ws)
        self.assertGreaterEqual(m["bounce_rate_pct"], 10)
        self.assertGreaterEqual(m["spam_rate_pct"], 0.3)
        keys = {c["key"] for c in critical_failures(ws)}
        self.assertIn("bought_list", keys)

    def test_critical_failures(self):
        ws = empty_workspace()
        ws["campaign"].update({"subject": "Hello festive kurtis sale",
                               "segment_id": "all",
                               "unsubscribe_footer": False,
                               "frequency_per_week": 7})
        ws["whatsapp"]["body"] = "Buy now"
        ws["form"]["consent_checkbox_preticked"] = True
        keys = {c["key"] for c in critical_failures(ws)}
        self.assertEqual(keys, {"no_unsubscribe", "unauthenticated_blast",
                                "daily_blasting", "whatsapp_no_optin",
                                "preticked_consent"})

    def test_ab_winner_by_clicks(self):
        sim = simulate(reference_workspace(4))
        self.assertIsNotNone(sim["ab_test"])
        self.assertIn(sim["ab_test"]["winner"], ("A", "B"))
        self.assertEqual(sim["ab_test"]["winner_rule"], "click_rate")

    def test_whatsapp_cost_and_approval(self):
        sim = simulate(reference_workspace(8))
        wa = sim["whatsapp"]
        self.assertTrue(wa["approved"])
        self.assertAlmostEqual(wa["cost_inr"],
                               round(wa["recipients"] * 0.86, 2))
        ws = reference_workspace(8)
        ws["whatsapp"]["opt_in_confirmed"] = False
        self.assertFalse(simulate(ws)["whatsapp"]["approved"])

    def test_custom_segment_resolution(self):
        seg = resolve_segment("seg-cbe", reference_workspace(2)["segments"])
        self.assertLess(seg["size"], 5000)
        self.assertGreater(seg["relevance"], 0.5)

    def test_rubric_reference_high(self):
        sim = simulate(reference_workspace(10))
        self.assertGreaterEqual(sim["score"], 85)
        self.assertTrue(sim["mastery"])
        self.assertEqual(sim["critical_failures"], [])
        self.assertGreaterEqual(sim["total_revenue_inr"], 25000)


class TaskTests(SimpleTestCase):
    def test_ten_tasks_870_xp(self):
        self.assertEqual(len(TASKS), 10)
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
            self.assertEqual(report["xp_earned"], task["xp"])

    def test_starters_do_not_pass(self):
        for task in TASKS:
            report = grade_task(task["id"], task["starter"])
            self.assertFalse(report["passed"],
                             f"starter T{task['id']} should not pass")

    def test_public_tasks_locking(self):
        data = public_tasks({})
        self.assertEqual(data["tasks"][0]["status"], "available")
        self.assertEqual(data["tasks"][1]["status"], "locked")
        data = public_tasks({1: {"passed": True, "best_score": 100,
                                 "attempts": 1}})
        self.assertEqual(data["tasks"][1]["status"], "available")
        self.assertEqual(data["xp_earned"], 50)


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="maillab-student", email="mail@example.in",
            password="x")

    def _call(self, view, method, data=None):
        request = getattr(self.factory, method)("/", data or {},
                                                format="json")
        force_authenticate(request, user=self.user)
        return view(request)

    def test_urlpatterns(self):
        routes = {str(p.pattern) for p in MAILLAB_URLPATTERNS}
        self.assertEqual(routes, {"maillab/scenario/", "maillab/simulate/",
                                  "maillab/tasks/",
                                  "maillab/tasks/grade/"})

    def test_scenario_and_simulate(self):
        resp = self._call(MailLabScenarioView.as_view(), "get")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["list_size"], 5000)
        resp = self._call(MailLabSimulateView.as_view(), "post",
                          {"workspace": reference_workspace(10),
                           "attempt_id": "a1"})
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["mastery"])
        resp2 = self._call(MailLabSimulateView.as_view(), "post",
                           {"workspace": reference_workspace(10),
                            "attempt_id": "a1"})
        self.assertTrue(resp2.data["duplicate"])

    def test_sequential_unlock_and_xp(self):
        locked = self._call(MailLabTaskGradeView.as_view(), "post",
                            {"task_id": 2,
                             "workspace": reference_workspace(2)})
        self.assertEqual(locked.status_code, 403)
        passed = self._call(MailLabTaskGradeView.as_view(), "post",
                            {"task_id": 1,
                             "workspace": reference_workspace(1),
                             "attempt_id": "t1"})
        self.assertEqual(passed.status_code, 200)
        self.assertTrue(passed.data["passed"])
        tasks = self._call(MailLabTasksView.as_view(), "get")
        self.assertEqual(tasks.data["xp_earned"], 50)
        self.assertEqual(tasks.data["tasks"][1]["status"], "available")
        self.assertTrue(SimulationRun.objects.filter(
            scenario="maillab-task-1").exists())
