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


def pmax_campaign():
    return {
        "mode": "independent", "objective": "sales", "conversion": "purchase",
        "campaign_type": "pmax",
        "campaign": {"name": "PMax - Kurtis & Sarees",
                     "locations": ["Coimbatore", "Chennai"], "language": "en",
                     "daily_budget_inr": 650},
        "settings": {"bidding_strategy": "maximize_value"},
        "pmax": {"asset_group": {
            "headlines": ["Cotton Kurtis Online", "Buy Sarees Online",
                          "Festive Sale Live", "Kurtis From Rs.699",
                          "Free Shipping Over 999", "New Ethnic Collection",
                          "Easy 7-Day Returns", "Premium Cotton Fabrics",
                          "Shop Menswear Online", "Sarees For Every Occasion"],
            "descriptions": ["Soft cotton kurtis in sizes S-XXL.",
                             "Easy returns and COD available.",
                             "New styles every week.",
                             "Secure payments, fast delivery."],
            "images": ["Kurti photo", "Saree photo", "Menswear photo",
                       "Sale banner", "Store photo"],
            "logo_text": "Kavya Clothing", "business_name": "Kavya Clothing",
            "final_url": "https://example-clothing.test/"},
            "audience_signals": ["Women interested in ethnic wear",
                                 "Past website visitors", "Festive shoppers"]},
        "landing": {"headline_match": "good", "cta": "good", "trust": "good",
                    "mobile": "good", "speed": "good"},
        "tracking_enabled": True,
    }


class AdLabExtendedEngineTests(SimpleTestCase):
    """Close-matching console features: optimisation, search terms, QS,
    value/manual bidding, conversion actions, audiences, schedule,
    devices, Performance Max, policy, auction insights."""

    def variant(self, mutate):
        campaign = good_campaign()
        mutate(campaign)
        return run_google_ads(campaign)

    def test_result_contract_fields_on_old_payload(self):
        result = run_google_ads(good_campaign())
        self.assertEqual(result["campaign_type"], "search")
        self.assertEqual(result["bidding_strategy"], "maximize_conversions")
        for field in ("optimisation_score", "recommendations", "search_terms",
                      "device_segments", "channel_breakdown", "asset_strength",
                      "policy_issues", "impression_share", "lost_is_budget",
                      "lost_is_rank", "auction_insights", "learning_status"):
            self.assertIn(field, result)
        self.assertEqual(result["channel_breakdown"], [])
        self.assertIsNone(result["asset_strength"])
        self.assertEqual(result["learning_status"]["status"], "learning")
        self.assertTrue(result["learning_status"]["message"])

    def test_optimisation_score_and_recommendations(self):
        good = run_google_ads(good_campaign())
        self.assertTrue(0 <= good["optimisation_score"] <= 100)
        actions = [r["action"] for r in good["recommendations"]]
        # Only what is actually missing: good campaign already has
        # headlines, negatives, sitelinks and tracking.
        for absent in ("add_headlines", "add_negatives", "enable_tracking",
                       "add_sitelinks", "improve_landing"):
            self.assertNotIn(absent, actions)
        for rec in good["recommendations"]:
            for field in ("id", "title", "detail", "impact_percent", "action"):
                self.assertIn(field, rec)
            self.assertGreater(rec["impact_percent"], 0)

        def weaken(c):
            c["tracking_enabled"] = False
            c["negatives"] = []
            c["assets"] = {"sitelinks": [], "callouts": [], "snippets": []}
            for group in c["ad_groups"]:
                group["ad"]["headlines"] = ["Kurti Sale"]
                group["ad"]["descriptions"] = []
                for keyword in group["keywords"]:
                    keyword["match_type"] = "broad"
            c["landing"] = {k: "poor" for k in c["landing"]}
        weak = self.variant(weaken)
        weak_actions = [r["action"] for r in weak["recommendations"]]
        for expected in ("enable_tracking", "add_negatives", "add_headlines",
                         "add_sitelinks", "improve_landing", "narrow_match",
                         "add_audience", "add_assets"):
            self.assertIn(expected, weak_actions)
        self.assertLess(weak["optimisation_score"],
                        good["optimisation_score"])

    def test_search_terms_waste_and_negative_suppression(self):
        def broad(c, negatives):
            for group in c["ad_groups"]:
                for keyword in group["keywords"]:
                    keyword["match_type"] = "broad"
            c["negatives"] = negatives
        wasteful = self.variant(lambda c: broad(c, []))
        waste = [t for t in wasteful["search_terms"] if t["waste"]]
        self.assertTrue(waste)
        self.assertTrue(any(any(word in t["term"] for word in
                                ("free", "jobs", "wholesale", "stitch",
                                 "images", "near me")) for t in waste))
        for term in wasteful["search_terms"]:
            for field in ("term", "keyword", "match_type", "impressions",
                          "clicks", "ctr", "cost", "conversions", "waste",
                          "reason"):
                self.assertIn(field, term)
        self.assertTrue(all(t["conversions"] == 0 for t in waste))
        cleaned = self.variant(lambda c: broad(
            c, ["free", "jobs", "wholesale", "stitch", "images", "near me"]))
        self.assertEqual([t for t in cleaned["search_terms"] if t["waste"]],
                         [])
        # Exact match stays mostly clean.
        exact = self.variant(lambda c: [k.update(match_type="exact")
                                        for g in c["ad_groups"]
                                        for k in g["keywords"]])
        self.assertEqual([t for t in exact["search_terms"] if t["waste"]], [])

    def test_quality_score_range_components_and_landing_effect(self):
        result = run_google_ads(good_campaign())
        for row in result["keyword_results"]:
            self.assertTrue(1 <= row["quality_score"] <= 10)
            self.assertEqual(set(row["qs_components"]),
                             {"expected_ctr", "ad_relevance",
                              "landing_experience"})
            for component in row["qs_components"].values():
                self.assertIn(component, ("below", "average", "above"))
        good_qs = sum(r["quality_score"] for r in result["keyword_results"])
        poor = self.variant(lambda c: c.update(
            landing={k: "poor" for k in c["landing"]}))
        poor_qs = sum(r["quality_score"] for r in poor["keyword_results"])
        self.assertGreater(good_qs, poor_qs)
        self.assertTrue(all(
            r["qs_components"]["landing_experience"] == "below"
            for r in poor["keyword_results"]))

    def test_new_bidding_strategies_differ(self):
        def with_bidding(strategy, **settings):
            return self.variant(lambda c: c.update(
                settings={"bidding_strategy": strategy, **settings}))
        clicks = with_bidding("maximize_clicks")
        value = with_bidding("maximize_value")
        self.assertGreater(value["roas"], clicks["roas"])
        self.assertGreater(value["avg_cpc_inr"], clicks["avg_cpc_inr"])
        troas_low = with_bidding("target_roas", target_roas_percent=150)
        troas_high = with_bidding("target_roas", target_roas_percent=600)
        self.assertLess(troas_high["impressions"], troas_low["impressions"])
        self.assertGreater(troas_high["roas"], troas_low["roas"])
        manual_low = with_bidding("manual_cpc", max_cpc=8)
        manual_mid = with_bidding("manual_cpc", max_cpc=25)
        self.assertLess(manual_low["impressions"], manual_mid["impressions"])
        self.assertLess(manual_low["clicks"], manual_mid["clicks"])
        self.assertLessEqual(manual_low["avg_cpc_inr"], 8)
        self.assertGreater(manual_mid["avg_cpc_inr"],
                           manual_low["avg_cpc_inr"])
        self.assertEqual(manual_low["learning_status"]["status"], "eligible")
        # Per-keyword max_cpc is honoured under manual bidding.
        def per_keyword(c):
            c["settings"] = {"bidding_strategy": "manual_cpc"}
            for group in c["ad_groups"]:
                for keyword in group["keywords"]:
                    keyword["max_cpc"] = 12
        capped = self.variant(per_keyword)
        self.assertLessEqual(capped["avg_cpc_inr"], 12)

    def test_conversion_actions_primary_effect(self):
        base = run_google_ads(good_campaign())["conversions"]
        good_actions = copy.deepcopy(SCENARIO["conversion_actions"])
        good = self.variant(
            lambda c: c.update(conversion_actions=good_actions))
        self.assertGreater(good["conversions"], base)
        bad_actions = copy.deepcopy(good_actions)
        bad_actions[0]["primary"] = False       # purchase secondary
        bad_actions[1]["primary"] = True        # add_to_cart primary
        bad = self.variant(
            lambda c: c.update(conversion_actions=bad_actions))
        self.assertLess(bad["conversions"], base)
        self.assertIn("enable_tracking",
                      [r["action"] for r in bad["recommendations"]])
        boosted = self.variant(lambda c: c.update(
            enhanced_conversions=True, consent_mode=True))
        self.assertGreater(boosted["conversions"], base)
        # Tracking off stays a critical failure even with actions defined.
        off = self.variant(lambda c: c.update(
            conversion_actions=good_actions, tracking_enabled=False))
        self.assertIn("tracking_disabled", off["critical_failures"])

    def test_audience_targeting_vs_observation(self):
        audience = {"id": "rm", "name": "Remarketing: visitors",
                    "type": "remarketing", "mode": "targeting",
                    "bid_adjustment_percent": 20}
        targeting = self.variant(lambda c: c.update(audiences=[audience]))
        observation = self.variant(lambda c: c.update(
            audiences=[dict(audience, mode="observation")]))
        self.assertLess(targeting["impressions"],
                        observation["impressions"])
        self.assertGreater(targeting["ctr_pct"], observation["ctr_pct"])
        self.assertGreater(targeting["conv_rate_pct"],
                           observation["conv_rate_pct"])

    def test_schedule_and_device_segments(self):
        base = run_google_ads(good_campaign())
        restricted = self.variant(lambda c: c.update(schedule={
            "days": ["Mon", "Tue", "Wed", "Thu", "Fri"],
            "start_hour": 9, "end_hour": 21}))
        self.assertLess(restricted["impressions"], base["impressions"])
        segments = base["device_segments"]
        self.assertEqual([s["device"] for s in segments],
                         ["mobile", "desktop", "tablet"])
        self.assertEqual(sum(s["impressions"] for s in segments),
                         base["impressions"])
        self.assertEqual(sum(s["clicks"] for s in segments), base["clicks"])
        self.assertAlmostEqual(sum(s["cost"] for s in segments),
                               base["cost_inr"], places=2)
        self.assertAlmostEqual(sum(s["conversions"] for s in segments),
                               base["conversions"], places=2)
        mobile_up = self.variant(lambda c: c.update(devices={
            "mobile_adjust_percent": 100, "desktop_adjust_percent": -50,
            "tablet_adjust_percent": 0}))
        base_mobile = segments[0]["clicks"] / base["clicks"]
        up_mobile = (mobile_up["device_segments"][0]["clicks"]
                     / mobile_up["clicks"])
        self.assertGreater(up_mobile, base_mobile)

    def test_extra_assets_lift_ctr(self):
        base = run_google_ads(good_campaign())
        with_extra = self.variant(lambda c: c["assets"].update(
            image_assets=True,
            call_asset={"enabled": True, "phone": "+91 90000 00000"},
            price_assets=["Kurtis from Rs.699"],
            promotion_asset={"enabled": True,
                             "text": "Festive sale: up to 40% off"}))
        self.assertGreater(with_extra["ctr_pct"], base["ctr_pct"])

    def test_pmax_channels_strength_and_shape(self):
        result = run_google_ads(pmax_campaign())
        self.assertEqual(result["campaign_type"], "pmax")
        self.assertEqual(result["keyword_results"], [])
        self.assertEqual(result["search_terms"], [])
        self.assertIn(result["asset_strength"],
                      ("poor", "average", "good", "excellent"))
        channels = result["channel_breakdown"]
        self.assertEqual([c["channel"] for c in channels],
                         ["Search", "YouTube", "Display", "Discover",
                          "Gmail", "Maps"])
        self.assertEqual(sum(c["impressions"] for c in channels),
                         result["impressions"])
        self.assertEqual(sum(c["clicks"] for c in channels), result["clicks"])
        self.assertAlmostEqual(sum(c["cost"] for c in channels),
                               result["cost_inr"], places=2)
        self.assertAlmostEqual(sum(c["conversions"] for c in channels),
                               result["conversions"], places=2)
        # Same KPI/rubric/mastery shape as Search; no keywords needed.
        self.assertEqual(sum(r["max"] for r in result["rubric"]), 100)
        self.assertNotIn("no_keywords", result["critical_failures"])
        self.assertGreater(result["conversions"], 0)
        self.assertEqual(len(result["daily_series"]), 30)
        self.assertEqual(
            run_google_ads(pmax_campaign()),
            run_google_ads(copy.deepcopy(pmax_campaign())))
        weak = pmax_campaign()
        weak["pmax"]["asset_group"].update(
            headlines=["Kurtis"], descriptions=[], images=[],
            logo_text="", business_name="")
        weak["pmax"]["audience_signals"] = []
        weak_result = run_google_ads(weak)
        self.assertEqual(weak_result["asset_strength"], "poor")
        self.assertLess(weak_result["conversions"], result["conversions"])
        self.assertLess(weak_result["quality_score"],
                        result["quality_score"])

    def test_policy_detection(self):
        self.assertEqual(run_google_ads(good_campaign())["policy_issues"], [])

        def bad_copy(c):
            c["ad_groups"][0]["ad"]["headlines"] = [
                "BEST KURTIS EVER!!!", "Call 98765 43210 Now",
                "100% Guaranteed Results", "Free Kurtis For Everyone"]
        result = self.variant(bad_copy)
        issues = result["policy_issues"]
        self.assertTrue(issues)
        severities = {i["severity"] for i in issues}
        self.assertIn("disapproved", severities)   # phone in headline
        self.assertIn("limited", severities)       # caps/superlative/free
        for issue in issues:
            for field in ("severity", "field", "message", "fix"):
                self.assertIn(field, issue)
        self.assertIn("fix_policy",
                      [r["action"] for r in result["recommendations"]])

    def test_auction_insights_and_impression_share(self):
        result = run_google_ads(good_campaign())
        total = (result["impression_share"] + result["lost_is_budget"]
                 + result["lost_is_rank"])
        self.assertAlmostEqual(total, 100, places=1)
        insights = result["auction_insights"]
        self.assertEqual(insights[0]["domain"], "You")
        competitors = insights[1:]
        self.assertTrue(3 <= len(competitors) <= 4)
        for row in insights:
            for field in ("domain", "impression_share", "overlap_rate",
                          "position_above_rate", "outranking_share"):
                self.assertIn(field, row)
        for row in competitors:
            self.assertTrue(row["domain"].endswith(".example"))

    def test_scenario_extended_lists(self):
        self.assertEqual(SCENARIO["campaign_types"], ["search", "pmax"])
        for strategy in ("maximize_clicks", "maximize_conversions",
                         "maximize_value", "target_cpa", "target_roas",
                         "manual_cpc"):
            self.assertIn(strategy, SCENARIO["bidding_strategies"])
        self.assertTrue(SCENARIO["audiences"])
        for audience in SCENARIO["audiences"]:
            self.assertIn(audience["type"], ("in_market", "affinity",
                                             "remarketing", "customer_list"))
            self.assertIn(audience["mode"], ("observation", "targeting"))
        actions = {a["id"]: a for a in SCENARIO["conversion_actions"]}
        self.assertTrue(actions["purchase"]["primary"])
        self.assertTrue(actions["purchase"]["enabled"])
        self.assertFalse(actions["add_to_cart"]["primary"])
        for key in ("image_assets", "call_asset", "price_assets",
                    "promotion_asset"):
            self.assertIn(key, SCENARIO["asset_options"])
        self.assertIn("asset_group", SCENARIO["pmax_defaults"])
        self.assertTrue(SCENARIO["pmax_defaults"]["audience_signals"])
        self.assertNotIn("Google", str(SCENARIO))


# TagLab tests live in taglab_tests.py; imported here so Django's test*.py
# discovery finds them (taglab_tests.py alone does not match the pattern).
from .taglab_tests import *  # noqa: F401,F403,E402
