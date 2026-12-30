"""AdLab Simulator engine tests (Module 06). Simulated data only."""
import copy

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from apps.simulators.engine import SCENARIO, run_google_ads

BANK = {k["text"]: k for k in SCENARIO["keyword_bank"]}


def kw(text, match_type):
    return {**BANK[text], "match_type": match_type}


def good_campaign():
    return {
        "mode": "independent", "objective": "sales", "conversion": "purchase",
        "campaign": {"name": "Kurtis & Sarees - Search", "network": "search",
                     "locations": ["Coimbatore", "Chennai"], "radius_km": 25,
                     "language": "en", "daily_budget_inr": 650,
                     "bidding": "maximize_conversions", "target_cpa_inr": None},
        "ad_groups": [
            {"name": "Kurtis",
             "keywords": [kw("cotton kurti for women", "exact"),
                          kw("kurti online india", "phrase"),
                          kw("anarkali kurti online", "exact"),
                          kw("women ethnic wear online", "phrase")],
             "ad": {"final_url": "https://example-clothing.test/kurtis",
                    "path1": "kurtis", "path2": "sale",
                    "headlines": ["Cotton Kurti for Women", "Buy Kurti Online India",
                                  "Premium Cotton Kurtis", "Kurtis From Rs.699",
                                  "Free Shipping Over 999", "New Kurti Collection",
                                  "Easy 7-Day Returns", "Ethnic Wear Sale Live",
                                  "Comfortable Daily Kurtis", "Shop Kurtis Online"],
                    "descriptions": ["Soft cotton kurtis in sizes S-XXL.",
                                     "Easy returns and COD available."]}},
            {"name": "Sarees",
             "keywords": [kw("buy saree online", "exact"),
                          kw("silk saree online", "phrase"),
                          kw("cotton saree for daily wear", "exact"),
                          kw("wedding saree collection", "phrase")],
             "ad": {"final_url": "https://example-clothing.test/sarees",
                    "path1": "sarees", "path2": "new",
                    "headlines": ["Buy Saree Online India", "Silk Saree Collection",
                                  "Cotton Saree Daily Wear", "Wedding Sarees Online",
                                  "Sarees From Rs.999", "Free Shipping Over 999",
                                  "Easy 7-Day Returns", "New Saree Collection",
                                  "Premium Silk Sarees", "Shop Sarees Online"],
                    "descriptions": ["Silk and cotton sarees for every occasion.",
                                     "Easy returns, COD and secure payments."]}},
        ],
        "negatives": ["free", "jobs", "wholesale", "tailor"],
        "assets": {"sitelinks": SCENARIO["asset_options"]["sitelinks"][:4],
                   "callouts": SCENARIO["asset_options"]["callouts"][:4],
                   "snippets": SCENARIO["asset_options"]["snippets"][:1]},
        "landing": {"headline_match": "good", "cta": "good", "trust": "good",
                    "mobile": "good", "speed": "good"},
        "tracking_enabled": True,
    }


FLAT = {"daily_budget_inr": 650,
        "keywords": [{"text": "cotton kurti", "match_type": "exact"},
                     {"text": "kurti online", "match_type": "phrase"},
                     {"text": "women clothing", "match_type": "broad"}],
        "headlines": ["A", "B", "C", "D", "E"], "negatives": ["free"]}


class AdLabEngineTests(SimpleTestCase):
    def test_nested_deterministic(self):
        inputs = good_campaign()
        self.assertEqual(run_google_ads(inputs), run_google_ads(copy.deepcopy(inputs)))

    def test_totals_consistency_and_budget_cap(self):
        result = run_google_ads(good_campaign())
        self.assertEqual(sum(k["impressions"] for k in result["keyword_results"]),
                         result["impressions"])
        self.assertEqual(sum(k["clicks"] for k in result["keyword_results"]),
                         result["clicks"])
        self.assertAlmostEqual(sum(k["cost_inr"] for k in result["keyword_results"]),
                               result["cost_inr"], places=2)
        self.assertAlmostEqual(sum(k["conversions"] for k in result["keyword_results"]),
                               result["conversions"], places=2)
        self.assertEqual(sum(g["clicks"] for g in result["ad_group_results"]),
                         result["clicks"])
        self.assertLessEqual(result["cost_inr"], 650 * 30)
        self.assertLessEqual(result["cost_inr"], SCENARIO["budget_inr_30d"])
        self.assertEqual(result["spend_30d_inr"], result["cost_inr"])
        self.assertAlmostEqual(result["revenue_inr"],
                               1499 * result["conversions"], places=2)

    def test_daily_series_len_30_and_sums(self):
        result = run_google_ads(good_campaign())
        series = result["daily_series"]
        self.assertEqual(len(series), 30)
        self.assertEqual([d["day"] for d in series], list(range(1, 31)))
        self.assertEqual(sum(d["impressions"] for d in series), result["impressions"])
        self.assertEqual(sum(d["clicks"] for d in series), result["clicks"])
        self.assertAlmostEqual(sum(d["cost_inr"] for d in series),
                               result["cost_inr"], places=2)
        self.assertAlmostEqual(sum(d["conversions"] for d in series),
                               result["conversions"], places=2)

    def test_rubric_sums_to_quality_and_weak_skill(self):
        result = run_google_ads(good_campaign())
        self.assertEqual(sum(r["max"] for r in result["rubric"]), 100)
        self.assertEqual(sum(r["score"] for r in result["rubric"]),
                         result["quality_score"])
        self.assertIn(result["weak_skill"], [r["label"] for r in result["rubric"]])
        for group in result["ad_group_results"]:
            self.assertIn(group["ad_strength"],
                          ("Poor", "Average", "Good", "Excellent"))

    def test_good_campaign_mastery(self):
        result = run_google_ads(good_campaign())
        self.assertGreaterEqual(result["quality_score"], 70)
        self.assertEqual(result["critical_failures"], [])
        self.assertTrue(result["mastery_eligible"])
        self.assertGreater(result["conversions"], 0)
        self.assertGreater(result["roas"], 0)

    def test_flat_backward_compatible(self):
        result = run_google_ads(FLAT)
        for field in ("label", "spend_30d_inr", "quality_score", "cpc_inr",
                      "clicks", "orders", "revenue_inr", "cpa_inr",
                      "critical_failures", "mastery_eligible",
                      "impressions", "ctr_pct", "avg_cpc_inr", "cost_inr",
                      "conversions", "conv_rate_pct", "roas", "daily_series",
                      "ad_group_results", "keyword_results", "rubric",
                      "critical_failure_details", "weak_skill", "feedback"):
            self.assertIn(field, result)
        self.assertEqual(run_google_ads(FLAT), run_google_ads(copy.deepcopy(FLAT)))
        over = run_google_ads({**FLAT, "daily_budget_inr": 1000})
        self.assertIn("budget_over_cap", over["critical_failures"])
        self.assertTrue(all(isinstance(c, str) for c in over["critical_failures"]))
        self.assertFalse(over["mastery_eligible"])

    def test_critical_failures(self):
        base = good_campaign()

        over = copy.deepcopy(base)
        over["campaign"]["daily_budget_inr"] = 1000
        self.assertIn("budget_over_cap", run_google_ads(over)["critical_failures"])

        no_kw = copy.deepcopy(base)
        for group in no_kw["ad_groups"]:
            group["keywords"] = []
        self.assertIn("no_keywords", run_google_ads(no_kw)["critical_failures"])

        no_tracking = copy.deepcopy(base)
        no_tracking["tracking_enabled"] = False
        result = run_google_ads(no_tracking)
        self.assertIn("tracking_disabled", result["critical_failures"])
        self.assertFalse(result["mastery_eligible"])
        detail = [d for d in result["critical_failure_details"]
                  if d["code"] == "tracking_disabled"][0]
        self.assertEqual(detail["field"], "tracking_enabled")
        self.assertTrue(detail["message"])

        no_headlines = copy.deepcopy(base)
        for group in no_headlines["ad_groups"]:
            group["ad"]["headlines"] = []
        self.assertIn("no_headlines",
                      run_google_ads(no_headlines)["critical_failures"])

        few_headlines = copy.deepcopy(base)
        few_headlines["ad_groups"][0]["ad"]["headlines"] = ["Only One"]
        self.assertIn("insufficient_headlines",
                      run_google_ads(few_headlines)["critical_failures"])

        no_landing = copy.deepcopy(base)
        no_landing["landing"] = {k: "" for k in base["landing"]}
        self.assertIn("landing_not_selected",
                      run_google_ads(no_landing)["critical_failures"])

        broad_only = copy.deepcopy(base)
        for group in broad_only["ad_groups"]:
            for keyword in group["keywords"]:
                keyword["match_type"] = "broad"
        broad_only["negatives"] = []
        self.assertIn("broad_only_no_negatives",
                      run_google_ads(broad_only)["critical_failures"])

    def test_scenario_bank_and_branding(self):
        self.assertEqual(SCENARIO["label"],
                         "SIMULATED educational data — not a real ads account")
        self.assertEqual(SCENARIO["simulator_name"], "AdLab Simulator")
        self.assertEqual(SCENARIO["business"], "Fictional clothing brand")
        self.assertEqual(SCENARIO["budget_inr_30d"], 20000)
        self.assertEqual(SCENARIO["aov_inr"], 1499)
        self.assertEqual(len(SCENARIO["keyword_bank"]), 18)
        for keyword in SCENARIO["keyword_bank"]:
            for field in ("text", "monthly_searches", "competition",
                          "cpc_low_inr", "cpc_high_inr", "theme"):
                self.assertIn(field, keyword)
            self.assertLess(keyword["cpc_low_inr"], keyword["cpc_high_inr"])
        self.assertTrue(SCENARIO["asset_options"]["sitelinks"])
        self.assertTrue(SCENARIO["asset_options"]["callouts"])
        self.assertTrue(SCENARIO["asset_options"]["snippets"])
        self.assertIn("Coimbatore", SCENARIO["locations"])
        self.assertNotIn("Google", str(SCENARIO))


class AdLabApiTests(APITestCase):
    def test_scenario_and_submit_endpoints(self):
        user = get_user_model().objects.create_user(
            username="adlab", email="adlab@test.com", password="StrongPass123!")
        self.client.force_authenticate(user)
        scenario = self.client.get("/api/v1/simulators/adlab/scenario/")
        self.assertEqual(scenario.status_code, 200)
        self.assertEqual(len(scenario.data["keyword_bank"]), 18)
        legacy = self.client.get("/api/v1/simulators/google-ads/scenario/")
        self.assertEqual(legacy.status_code, 200)
        submit = self.client.post(
            "/api/v1/simulators/adlab/submit/",
            {"inputs": good_campaign(), "idempotency_key": "adlab-test-1"},
            format="json")
        self.assertEqual(submit.status_code, 200)
        self.assertTrue(submit.data["result"]["mastery_eligible"])
        self.assertEqual(len(submit.data["result"]["daily_series"]), 30)


def cheap_campaign():
    """Efficient campaign that should pass every AdLab task."""
    c = good_campaign()
    c["campaign"].update(locations=["Coimbatore"], radius_km=25,
                         daily_budget_inr=650)
    c["ad_groups"][0]["keywords"] = [
        kw("cotton saree for daily wear", "exact"),
        kw("palazzo pants for women", "exact"),
        kw("kids clothing online", "exact"),
        kw("discount clothes online", "phrase")]
    c["ad_groups"][1]["keywords"] = [
        kw("linen shirt for men", "exact"),
        kw("formal shirts for men", "phrase"),
        kw("mens cotton shirt online", "exact"),
        kw("women ethnic wear online", "phrase")]
    c["negatives"] = ["free", "jobs", "wholesale", "diy", "stitching"]
    return c


class AdLabTaskTests(SimpleTestCase):
    def test_ten_sequential_tasks_defined(self):
        from apps.simulators.tasks import TASKS, TOTAL_XP, public_tasks
        self.assertEqual([t["id"] for t in TASKS], list(range(1, 11)))
        self.assertEqual(TOTAL_XP, sum(t["xp"] for t in TASKS))
        self.assertEqual(public_tasks()["total_xp"], TOTAL_XP)
        for task in TASKS:
            self.assertTrue(task["brief"] and task["objective"])
            self.assertGreater(task["xp"], 0)
            self.assertGreaterEqual(len(task["criteria"]), 3)
            for crit in task["criteria"]:
                self.assertIn(crit["step"], range(7))
                self.assertTrue(crit["hint"])

    def test_good_campaign_passes_all_tasks(self):
        from apps.simulators.tasks import grade_task
        for task_id in range(1, 11):
            campaign = cheap_campaign()
            if task_id == 9:
                winner = copy.deepcopy(campaign["ad_groups"][0])
                winner["name"] = "Cotton Sarees (scaled)"
                campaign["ad_groups"].append(winner)
            report = grade_task(task_id, campaign, explanation_correct=True)
            self.assertTrue(report["passed"],
                            f"task {task_id}: {report['criteria']}")
            self.assertEqual(report["score"], 100)
            self.assertEqual(report["xp_awarded"], report["xp"])
            self.assertTrue(all(c["passed"] for c in report["criteria"]))

    def test_broken_campaign_fails_task_8_with_feedback(self):
        from apps.simulators.tasks import grade_task
        broken = cheap_campaign()
        broken["campaign"]["daily_budget_inr"] = 1000
        broken["tracking_enabled"] = False
        broken["negatives"] = []
        for group in broken["ad_groups"]:
            for keyword in group["keywords"]:
                keyword["match_type"] = "broad"
            group["ad"]["headlines"] = ["Sale"]
        report = grade_task(8, broken)
        self.assertFalse(report["passed"])
        self.assertEqual(report["xp_awarded"], 0)
        failed = [c for c in report["criteria"] if not c["passed"]]
        self.assertTrue(failed)
        self.assertTrue(all(c["feedback"] for c in failed))

    def test_task10_needs_explanation_and_independent(self):
        from apps.simulators.tasks import grade_task
        no_explain = grade_task(10, cheap_campaign())
        self.assertFalse(no_explain["passed"])
        guided = cheap_campaign()
        guided["mode"] = "guided"
        self.assertFalse(grade_task(10, guided, explanation_correct=True)["passed"])
        self.assertIsNone(grade_task(99, cheap_campaign()))


class AdLabTaskApiTests(APITestCase):
    def test_task_list_grade_unlock_and_progress(self):
        user = get_user_model().objects.create_user(
            username="tasks", email="tasks@test.com", password="StrongPass123!")
        self.client.force_authenticate(user)
        listing = self.client.get("/api/v1/simulators/adlab/tasks/")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(len(listing.data["tasks"]), 10)
        self.assertEqual(listing.data["xp_earned"], 0)
        # Task 2 locked before task 1 passes.
        locked = self.client.post("/api/v1/simulators/adlab/tasks/grade/",
                                  {"task_id": 2, "inputs": cheap_campaign()},
                                  format="json")
        self.assertEqual(locked.status_code, 403)
        # Pass task 1, then task 2 unlocks and progress/XP persist.
        graded = self.client.post("/api/v1/simulators/adlab/tasks/grade/",
                                  {"task_id": 1, "inputs": cheap_campaign(),
                                   "attempt_id": "t1-a"},
                                  format="json")
        self.assertEqual(graded.status_code, 200)
        self.assertTrue(graded.data["passed"])
        self.assertEqual(graded.data["next_task_id"], 2)
        graded2 = self.client.post("/api/v1/simulators/adlab/tasks/grade/",
                                   {"task_id": 2, "inputs": cheap_campaign(),
                                    "attempt_id": "t2-a"},
                                   format="json")
        self.assertEqual(graded2.status_code, 200)
        self.assertTrue(graded2.data["passed"])
        listing = self.client.get("/api/v1/simulators/adlab/tasks/")
        self.assertEqual(listing.data["passed_count"], 2)
        self.assertEqual(listing.data["xp_earned"], 50 + 60)
        bad = self.client.post("/api/v1/simulators/adlab/tasks/grade/",
                               {"task_id": 99, "inputs": {}}, format="json")
        self.assertEqual(bad.status_code, 400)
