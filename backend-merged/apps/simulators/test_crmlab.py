"""CrmLab tests: determinism, seeded leads, scoring, assignment,
forecast math, criticals, 10 tasks, views.

Views are called directly (urls.py wiring is the parent's job), using
APIRequestFactory + force_authenticate.
"""
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .crmlab import (CRMLAB_URLPATTERNS, OPEN_STAGES, OWNERS, SCENARIO,
                     SOURCES, STAGES, CrmLabScenarioView,
                     CrmLabSimulateView, CrmLabTaskGradeView,
                     CrmLabTasksView, apply_workspace, duplicate_pairs,
                     empty_workspace, guided_workspace,
                     normalize_workspace, score_lead, seeded_leads,
                     temperature)
from .crmlab_tasks import TASKS, grade_task, public_tasks, \
    reference_workspace
from .models import SimulationRun


class EngineTests(SimpleTestCase):
    def test_deterministic(self):
        self.assertEqual(seeded_leads(), seeded_leads())
        ws = reference_workspace(10)
        self.assertEqual(apply_workspace(ws), apply_workspace(ws))

    def test_120_leads_shape(self):
        leads = seeded_leads()
        self.assertEqual(len(leads), 120)
        self.assertEqual([l["id"] for l in leads], list(range(1, 121)))
        for lead in leads:
            self.assertIn(lead["source"], SOURCES)
            self.assertIn(lead["stage"], STAGES)
            self.assertIn(lead["language"], ("Tamil", "English"))
            self.assertIn(lead["lead_type"],
                          ("B2B retail", "Course enquiry"))
            self.assertTrue(lead["utm"]["campaign"])
            self.assertGreater(lead["deal_value_inr"], 0)
        self.assertEqual(len(OWNERS), 4)
        pairs = duplicate_pairs(leads)
        self.assertEqual(len(pairs), 8)
        by_id = {l["id"]: l for l in leads}
        for pair in pairs:
            dup, orig = by_id[pair["duplicate_id"]], \
                by_id[pair["original_id"]]
            self.assertEqual(dup["phone"], orig["phone"])
            self.assertEqual(dup["email"], orig["email"])
            self.assertTrue(dup["is_duplicate"])

    def test_scenario_shape(self):
        self.assertEqual(SCENARIO["lead_count"], 120)
        self.assertEqual(len(SCENARIO["leads"]), 120)
        self.assertEqual(len(SCENARIO["owners"]), 4)
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertIn("guided_workspace", SCENARIO)
        self.assertIn("independent_workspace", SCENARIO)

    def test_scoring_hot_warm_cold(self):
        rules = reference_workspace(2)["scoring_rules"]
        hot_lead = {"engagement": 90, "budget_inr": 200000,
                    "recency_hours": 5, "source": "Referral",
                    "deal_value_inr": 180000, "lead_type": "B2B retail"}
        cold_lead = {"engagement": 10, "budget_inr": 15000,
                     "recency_hours": 400, "source": "Instagram",
                     "deal_value_inr": 12000,
                     "lead_type": "Course enquiry"}
        self.assertGreaterEqual(score_lead(hot_lead, rules), 70)
        self.assertEqual(temperature(score_lead(hot_lead, rules)), "hot")
        self.assertLess(score_lead(cold_lead, rules), 40)
        self.assertEqual(temperature(score_lead(cold_lead, rules)),
                         "cold")
        self.assertEqual(score_lead(hot_lead, []), 0)
        metrics = apply_workspace(reference_workspace(2))
        self.assertGreater(metrics["kpis"]["hot"], 0)
        self.assertGreater(metrics["kpis"]["cold"], 0)
        self.assertEqual(metrics["kpis"]["hot"] + metrics["kpis"]["warm"]
                         + metrics["kpis"]["cold"],
                         metrics["kpis"]["active_leads"])

    def test_assignment_no_unowned_each_mode(self):
        for mode in ("round_robin", "city", "language"):
            ws = guided_workspace()
            ws["assignment"] = {"mode": mode, "sla_hours": 4}
            metrics = apply_workspace(ws)
            self.assertEqual(metrics["kpis"]["unowned"], 0, mode)
            self.assertTrue(all(l["owner"] for l in metrics["leads"]))
        manual = apply_workspace(guided_workspace())
        self.assertGreater(manual["kpis"]["unowned"], 0)
        # Enabled new_lead -> assign_owner automation also assigns.
        ws = guided_workspace()
        ws["automations"][0]["enabled"] = True
        self.assertEqual(apply_workspace(ws)["kpis"]["unowned"], 0)

    def test_forecast_math(self):
        metrics = apply_workspace(reference_workspace(7))
        leads = metrics["leads"]
        pipeline = sum(l["deal_value_inr"] for l in leads
                       if l["stage"] in OPEN_STAGES)
        weighted = round(sum(l["deal_value_inr"] * l["probability"]
                             / 100 for l in leads
                             if l["stage"] in OPEN_STAGES), 2)
        won_value = sum(l["deal_value_inr"] for l in leads
                        if l["stage"] == "Won")
        kpis = metrics["kpis"]
        self.assertEqual(kpis["pipeline_value_inr"], pipeline)
        self.assertEqual(kpis["weighted_pipeline_inr"], weighted)
        self.assertEqual(kpis["won_value_inr"], won_value)
        self.assertEqual(kpis["weighted_forecast_inr"],
                         round(weighted + won_value, 2))
        self.assertLess(kpis["weighted_pipeline_inr"], pipeline)
        self.assertEqual(metrics["reports"]["forecast"]
                         ["weighted_forecast_inr"],
                         kpis["weighted_forecast_inr"])

    def test_dashboard_reports_and_funnel(self):
        metrics = apply_workspace(guided_workspace())
        kpis = metrics["kpis"]
        for key in ("total_leads", "new_today", "qualified",
                    "conversion_pct", "pipeline_value_inr",
                    "weighted_forecast_inr", "avg_response_hours",
                    "overdue_followups"):
            self.assertIn(key, kpis)
        self.assertEqual([f["stage"] for f in metrics["funnel"]], STAGES)
        self.assertEqual(sum(f["count"] for f in metrics["funnel"]), 120)
        self.assertEqual({r["source"] for r in metrics["by_source"]},
                         set(SOURCES))
        self.assertEqual(sum(r["leads"] for r in metrics["by_source"]),
                         120)
        reports = metrics["reports"]
        self.assertEqual(len(reports["by_owner"]), 4)
        self.assertTrue(reports["lost_reasons"])
        self.assertEqual(len(reports["response_vs_conversion"]), 6)
        fast = reports["response_vs_conversion"][1]   # 1-4h
        slow = reports["response_vs_conversion"][4]   # >48h
        self.assertGreater(fast["conversion_pct"],
                           slow["conversion_pct"])

    def test_criticals_planted_and_cleared(self):
        messy = apply_workspace(guided_workspace())
        counts = messy["critical_counts"]
        self.assertGreater(counts["untouched_48h"], 0)
        self.assertGreater(counts["no_owner"], 0)
        self.assertEqual(counts["duplicate_not_merged"], 8)
        self.assertEqual(counts["lost_no_reason"], 3)
        self.assertGreater(counts["hot_no_followup"], 0)
        self.assertFalse(messy["mastery"])
        clean = apply_workspace(reference_workspace(10))
        self.assertEqual(clean["criticals"], [])
        self.assertTrue(all(v == 0
                            for v in clean["critical_counts"].values()))
        self.assertGreaterEqual(clean["score"], 85)
        self.assertTrue(clean["mastery"])

    def test_tolerant_to_missing_keys(self):
        for ws in (None, {}, {"scoring_rules": "junk"},
                   {"pipeline_moves": [{"lead_id": "1",
                                        "stage": "Qualified"}],
                    "merged_duplicate_ids": ["113"],
                    "assignment": "round_robin"}):
            metrics = apply_workspace(ws)
            self.assertIn("kpis", metrics)
        normalized = normalize_workspace({"forecast_viewed": True})
        self.assertTrue(normalized["forecast"]["viewed"])


class TaskTests(SimpleTestCase):
    def test_ten_tasks_870_xp(self):
        self.assertEqual(len(TASKS), 10)
        self.assertEqual([t["xp"] for t in TASKS],
                         [50, 60, 70, 70, 90, 90, 100, 90, 100, 150])
        self.assertEqual(sum(t["xp"] for t in TASKS), 870)
        for task in TASKS:
            self.assertEqual(sum(c["weight"] for c in task["criteria"]),
                             100, task["title"])
            self.assertTrue(task["brief"])

    def test_reference_passes_every_task(self):
        for task in TASKS:
            report = grade_task(task["id"],
                                reference_workspace(task["id"]))
            self.assertTrue(report["passed"],
                            f"T{task['id']} {task['title']}: "
                            f"{report['feedback']}")
            self.assertEqual(report["xp_earned"], task["xp"])
            for result in report["criteria_results"]:
                self.assertIn("target", result)
                self.assertIn("achieved", result)

    def test_starters_do_not_pass(self):
        failed = 0
        for task in TASKS:
            report = grade_task(task["id"], task["starter"])
            self.assertFalse(report["passed"],
                             f"starter T{task['id']} should not pass")
            failed += 1
        self.assertGreaterEqual(failed, 8)  # spec: fails most
        self.assertFalse(grade_task(10, empty_workspace())["passed"])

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
            username="crmlab-student", email="crm@example.in",
            password="x")

    def _call(self, view, method, data=None):
        request = getattr(self.factory, method)("/", data or {},
                                                format="json")
        force_authenticate(request, user=self.user)
        return view(request)

    def test_urlpatterns(self):
        routes = {str(p.pattern) for p in CRMLAB_URLPATTERNS}
        self.assertEqual(routes, {"crmlab/scenario/", "crmlab/simulate/",
                                  "crmlab/tasks/",
                                  "crmlab/tasks/grade/"})

    def test_scenario_and_simulate(self):
        resp = self._call(CrmLabScenarioView.as_view(), "get")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["lead_count"], 120)
        self.assertEqual(len(resp.data["leads"]), 120)
        resp = self._call(CrmLabSimulateView.as_view(), "post",
                          {"workspace": reference_workspace(10),
                           "attempt_id": "a1"})
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["mastery"])
        self.assertEqual(resp.data["kpis"]["unowned"], 0)
        resp2 = self._call(CrmLabSimulateView.as_view(), "post",
                           {"workspace": reference_workspace(10),
                            "attempt_id": "a1"})
        self.assertTrue(resp2.data["duplicate"])

    def test_sequential_unlock_and_xp(self):
        locked = self._call(CrmLabTaskGradeView.as_view(), "post",
                            {"task_id": 2,
                             "workspace": reference_workspace(2)})
        self.assertEqual(locked.status_code, 403)
        passed = self._call(CrmLabTaskGradeView.as_view(), "post",
                            {"task_id": 1,
                             "workspace": reference_workspace(1),
                             "attempt_id": "t1"})
        self.assertEqual(passed.status_code, 200)
        self.assertTrue(passed.data["passed"])
        self.assertEqual(passed.data["xp_earned"], 50)
        tasks = self._call(CrmLabTasksView.as_view(), "get")
        self.assertEqual(tasks.data["xp_earned"], 50)
        self.assertEqual(tasks.data["tasks"][1]["status"], "available")
        self.assertTrue(SimulationRun.objects.filter(
            scenario="crmlab-task-1").exists())
        unknown = self._call(CrmLabTaskGradeView.as_view(), "post",
                             {"task_id": 99, "workspace": {}})
        self.assertEqual(unknown.status_code, 400)
