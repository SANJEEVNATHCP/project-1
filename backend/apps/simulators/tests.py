from django.test import TestCase
from rest_framework.test import APIClient


class GoogleAdsSimulatorAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Siddharth Rao",
                "email": "siddharth@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

        self.valid_campaign = {
            "current_step": 10,
            "objective": "leads",
            "campaign_name": "BrewBox Search Leads",
            "practice_brand_name": "BrewBox Cafe",
            "campaign_type": "search",
            "landing_page_url": "https://brewbox.example.com/offer",
            "target_location": "Bengaluru",
            "language": "English",
            "daily_budget": 500,
            "duration_days": 30,
            "bidding_strategy": "maximize_clicks",
            "conversion_goal": "lead_form_submit",
            "ad_groups": [
                {
                    "name": "Filter Coffee",
                    "keywords": [
                        {"text": "filter coffee cafe bengaluru", "match_type": "phrase"},
                        {"text": "specialty coffee near me", "match_type": "exact"},
                    ],
                }
            ],
            "negative_keywords": ["free", "jobs", "recipe"],
            "responsive_search_ads": [
                {
                    "headlines": [
                        "BrewBox Filter Coffee",
                        "Quiet Work Cafe Bengaluru",
                        "Free Study Pass Today",
                    ],
                    "descriptions": [
                        "Enjoy authentic filter coffee and fast Wi-Fi in Indiranagar.",
                        "Book your study corner pass today with 20% off your first cup.",
                    ],
                }
            ],
            "assets": {
                "sitelinks": ["Menu", "Study Pass"],
                "callouts": ["Free Wi-Fi", "Fresh Roast"],
            },
        }

    def test_draft_creation_save_and_resume(self):
        draft1 = self.client.get("/api/v1/simulators/google-ads/draft/").json()
        self.assertEqual(draft1["input_state"]["campaign_type"], "search")

        self.client.put(
            "/api/v1/simulators/google-ads/draft/",
            {"current_step": 3, "campaign_name": "Saved Draft Name", "objective": "leads"},
            format="json",
        )
        draft2 = self.client.get("/api/v1/simulators/google-ads/draft/").json()
        self.assertEqual(draft2["input_state"]["current_step"], 3)
        self.assertEqual(draft2["input_state"]["campaign_name"], "Saved Draft Name")

    def test_validation_rejects_missing_settings_invalid_budget_empty_ad_groups_and_missing_ads(self):
        # Empty draft submission fails
        res_empty = self.client.post("/api/v1/simulators/google-ads/submit/", {}, format="json")
        self.assertEqual(res_empty.status_code, 400)
        errs = res_empty.json()["validation_errors"]
        self.assertIn("objective", errs)
        self.assertIn("campaign_name", errs)
        self.assertIn("ad_groups", errs)
        self.assertIn("responsive_search_ads", errs)

        # Invalid budget & non-search campaign type
        bad_budget = {
            **self.valid_campaign,
            "daily_budget": -100,
            "campaign_type": "display",
            "ad_groups": [{"name": "Empty Group", "keywords": []}],
            "responsive_search_ads": [],
        }
        res_bad = self.client.post("/api/v1/simulators/google-ads/submit/", bad_budget, format="json")
        self.assertEqual(res_bad.status_code, 400)
        bad_errs = res_bad.json()["validation_errors"]
        self.assertIn("daily_budget", bad_errs)
        self.assertIn("campaign_type", bad_errs)
        self.assertIn("ad_group_1_keywords", bad_errs)
        self.assertIn("responsive_search_ads", bad_errs)

    def test_successful_search_campaign_submission_returns_simulated_results(self):
        res = self.client.post(
            "/api/v1/simulators/google-ads/submit/",
            self.valid_campaign,
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertTrue(data["passed_rules"])
        self.assertTrue(data["output_data"]["is_simulated"])
        self.assertEqual(data["output_data"]["summary"]["total_budget"], 15000.0)
        self.assertGreater(data["output_data"]["metrics"]["estimated_clicks"], 0)
        self.assertGreater(data["output_data"]["metrics"]["estimated_conversions"], 0)


class AdGroupAndKeywordEngineTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Tara Menon",
                "email": "tara@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

        self.other_client = APIClient()
        reg2 = self.other_client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Dev Patel",
                "email": "dev@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.other_client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg2['tokens']['access']}")

    def test_three_ad_groups_eight_to_ten_keywords_and_all_match_types(self):
        # Clear default group or create 3 ad groups
        g1 = self.client.post(
            "/api/v1/simulators/google-ads/ad-groups/",
            {"name": "Filter Coffee", "target_theme": "Specialty Coffee", "max_cpc_bid": 15},
            format="json",
        ).json()["ad_group"]
        g2 = self.client.post(
            "/api/v1/simulators/google-ads/ad-groups/",
            {"name": "Cold Brew", "target_theme": "Iced Drinks"},
            format="json",
        ).json()["ad_group"]
        g3 = self.client.post(
            "/api/v1/simulators/google-ads/ad-groups/",
            {"name": "Study Pass", "target_theme": "Coworking"},
            format="json",
        ).json()["ad_group"]

        # Edit g2
        upd = self.client.patch(
            f"/api/v1/simulators/google-ads/ad-groups/{g2['id']}/",
            {"name": "Artisanal Cold Brew"},
            format="json",
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["ad_group"]["name"], "Artisanal Cold Brew")

        # Add 8 keywords to g1 covering broad, phrase, and exact
        match_types = ["broad", "phrase", "exact"]
        for i in range(8):
            res = self.client.post(
                f"/api/v1/simulators/google-ads/ad-groups/{g1['id']}/keywords/",
                {"text": f"specialty filter coffee {i + 1}", "match_type": match_types[i % 3]},
                format="json",
            )
            self.assertEqual(res.status_code, 201)

        summary = self.client.get("/api/v1/simulators/google-ads/ad-groups/").json()
        self.assertEqual(summary["assignment_progress"]["ad_groups_count"], 3)
        g1_prog = next(p for p in summary["assignment_progress"]["group_progress"] if p["id"] == g1["id"])
        self.assertEqual(g1_prog["keyword_count"], 8)
        self.assertTrue(g1_prog["meets_requirement"])

        # Delete g3 works cleanly
        del_res = self.client.delete(f"/api/v1/simulators/google-ads/ad-groups/{g3['id']}/")
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(del_res.json()["assignment_progress"]["ad_groups_count"], 2)

    def test_duplicate_detection_negative_keywords_search_terms_and_performance(self):
        g1 = self.client.post(
            "/api/v1/simulators/google-ads/ad-groups/",
            {"name": "Coffee", "target_theme": "Filter Coffee"},
            format="json",
        ).json()["ad_group"]

        self.client.post(
            f"/api/v1/simulators/google-ads/ad-groups/{g1['id']}/keywords/",
            {"text": "filter coffee", "match_type": "phrase"},
            format="json",
        )
        # Duplicate in same group triggers recommendation without auto-removing
        dup_res = self.client.post(
            f"/api/v1/simulators/google-ads/ad-groups/{g1['id']}/keywords/",
            {"text": "filter coffee", "match_type": "phrase"},
            format="json",
        ).json()
        self.assertEqual(dup_res["quality_check"]["relevance_status"], "needs_review")
        self.assertTrue(any("Duplicate" in r for r in dup_res["quality_check"]["recommendations"]))

        # Add 10 negative keywords including "free" and "jobs"
        negatives = ["free", "jobs", "pdf", "recipe", "diy", "salary", "course", "wholesale", "machine", "repair"]
        for neg in negatives:
            self.client.post("/api/v1/simulators/google-ads/negative-keywords/", {"text": neg}, format="json")

        # Search-term simulation shows exclusion
        st = self.client.get("/api/v1/simulators/google-ads/search-terms/").json()
        self.assertTrue(st["is_simulated"])
        self.assertTrue(any(row["excluded"] and "free" in row["search_term"] for row in st["search_terms"]))
        self.assertTrue(any(not row["excluded"] and row["ad_group"] == "Coffee" for row in st["search_terms"]))

        # Keyword performance metrics
        perf = self.client.get("/api/v1/simulators/google-ads/keyword-performance/").json()
        self.assertTrue(perf["is_simulated"])
        self.assertGreaterEqual(len(perf["rows"]), 1)
        self.assertGreater(perf["rows"][0]["impressions"], 0)
        self.assertGreater(perf["rows"][0]["clicks"], 0)

    def test_student_ownership_isolation(self):
        tara_summary = self.client.get("/api/v1/simulators/google-ads/ad-groups/").json()
        tara_session_id = tara_summary["session_id"]

        res = self.other_client.get(f"/api/v1/simulators/google-ads/ad-groups/?session_id={tara_session_id}")
        self.assertEqual(res.status_code, 403)


class RsaAndAssetsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Meera Nair",
                "email": "meera@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

        self.valid_headlines = [
            {"text": "Fresh Filter Coffee Beans", "pinned_position": 1},
            {"text": "Order Specialty Roast Online", "pinned_position": None},
            {"text": "BrewBox Cafe Bengaluru", "pinned_position": None},
            {"text": "Small Batch Arabica Roasts", "pinned_position": None},
            {"text": "Same Day Local Delivery", "pinned_position": None},
            {"text": "Start Your Morning Right", "pinned_position": None},
            {"text": "Artisan Espresso & Pour Over", "pinned_position": None},
            {"text": "Get 15% Off First Order", "pinned_position": None},
            {"text": "100% Single Origin Beans", "pinned_position": None},
            {"text": "Visit Our Indiranagar Cafe", "pinned_position": None},
        ]
        self.valid_descriptions = [
            "Discover freshly roasted filter coffee delivered straight to your door in Bengaluru.",
            "Shop single-origin Arabica beans roasted weekly. Order online and get 15% off today.",
            "Crafted for home brewers and coffee lovers. Explore medium and dark roast blends now.",
            "Book a tasting session or subscribe for monthly coffee deliveries with free shipping.",
        ]
        self.valid_sitelinks = [
            {"text": "Shop Coffee Beans", "url": "https://brewbox.example.com/beans", "description": "Single-origin roasts"},
            {"text": "Monthly Subscriptions", "url": "https://brewbox.example.com/subscribe", "description": "Save 15% monthly"},
            {"text": "Visit Our Cafe", "url": "https://brewbox.example.com/cafe", "description": "Indiranagar location"},
            {"text": "Brewing Guides", "url": "https://brewbox.example.com/guides", "description": "Pour-over & French press"},
        ]
        self.valid_callouts = [
            "Roasted Fresh Weekly",
            "Free Local Delivery",
            "Single-Origin Arabica",
            "15% Off First Order",
        ]

    def test_valid_ten_headlines_four_descriptions_and_assets_saved(self):
        # Add an ad group + keyword first so relevance check can verify keyword inclusion
        ag = self.client.post(
            "/api/v1/simulators/google-ads/ad-groups/",
            {"name": "Filter Coffee", "target_theme": "Filter Coffee"},
            format="json",
        ).json()["ad_group"]
        self.client.post(
            f"/api/v1/simulators/google-ads/ad-groups/{ag['id']}/keywords/",
            {"text": "filter coffee", "match_type": "phrase"},
            format="json",
        )

        rsa_res = self.client.put(
            "/api/v1/simulators/google-ads/rsa/",
            {
                "final_url": "https://brewbox.example.com/offer",
                "display_path_1": "coffee",
                "display_path_2": "bengaluru",
                "headlines": self.valid_headlines,
                "descriptions": self.valid_descriptions,
                "strict_counts": True,
            },
            format="json",
        )
        self.assertEqual(rsa_res.status_code, 200)
        self.assertEqual(len(rsa_res.json()["rsa"]["headlines"]), 10)
        self.assertEqual(len(rsa_res.json()["rsa"]["descriptions"]), 4)

        assets_res = self.client.put(
            "/api/v1/simulators/google-ads/assets/",
            {
                "sitelinks": self.valid_sitelinks,
                "callouts": self.valid_callouts,
                "strict_counts": True,
            },
            format="json",
        )
        self.assertEqual(assets_res.status_code, 200)
        checklist = assets_res.json()["quality_feedback"]["checklist"]
        self.assertTrue(all(checklist.values()))

    def test_character_limits_missing_url_and_duplicates_rejected(self):
        # Headline > 30 chars, missing final_url, duplicate description
        bad_headlines = [{"text": "This Headline Is Definitely Way Longer Than Thirty Characters"}] + self.valid_headlines[1:]
        res = self.client.put(
            "/api/v1/simulators/google-ads/rsa/",
            {
                "final_url": "",
                "headlines": bad_headlines,
                "descriptions": [self.valid_descriptions[0], self.valid_descriptions[0], "Desc 3", "Desc 4"],
                "strict_counts": True,
            },
            format="json",
        )
        self.assertEqual(res.status_code, 400)
        errors = res.json()["validation_errors"]
        self.assertIn("final_url", errors)
        self.assertIn("headline_1", errors)
        self.assertIn("descriptions_duplicate", errors)

        # Description > 90 chars
        long_desc = "x" * 91
        res2 = self.client.put(
            "/api/v1/simulators/google-ads/rsa/",
            {
                "final_url": "https://brewbox.example.com",
                "headlines": self.valid_headlines,
                "descriptions": [long_desc] + self.valid_descriptions[1:],
                "strict_counts": True,
            },
            format="json",
        )
        self.assertEqual(res2.status_code, 400)
        self.assertIn("description_1", res2.json()["validation_errors"])

        # Duplicate sitelink & insufficient callouts
        res3 = self.client.put(
            "/api/v1/simulators/google-ads/assets/",
            {
                "sitelinks": [self.valid_sitelinks[0], self.valid_sitelinks[0]],
                "callouts": ["Free Shipping", "Free Shipping"],
                "strict_counts": True,
            },
            format="json",
        )
        self.assertEqual(res3.status_code, 400)
        asset_errors = res3.json()["validation_errors"]
        self.assertIn("sitelinks_count", asset_errors)
        self.assertIn("callouts_count", asset_errors)
        self.assertIn("sitelink_2_dup", asset_errors)
        self.assertIn("callout_2_dup", asset_errors)

    def test_preview_generation_pinning_and_relevance_feedback(self):
        self.client.put(
            "/api/v1/simulators/google-ads/rsa/",
            {
                "final_url": "https://brewbox.example.com/offer",
                "display_path_1": "coffee",
                "display_path_2": "roast",
                "headlines": self.valid_headlines,
                "descriptions": self.valid_descriptions,
                "strict_counts": True,
            },
            format="json",
        )

        p0 = self.client.get("/api/v1/simulators/google-ads/rsa/preview/?combo=0").json()
        p1 = self.client.get("/api/v1/simulators/google-ads/rsa/preview/?combo=1").json()

        self.assertTrue(p0["is_educational_preview"])
        self.assertIn("not an exact rendering", p0["disclaimer"])
        self.assertEqual(p0["display_url"], "brewbox.example.com/coffee/roast")
        # Headline 1 is pinned to position 1 so it stays first across combinations
        self.assertEqual(p0["headlines"][0], "Fresh Filter Coffee Beans")
        self.assertEqual(p1["headlines"][0], "Fresh Filter Coffee Beans")
        # Unpinned positions rotate
        self.assertNotEqual(p0["headlines"][1], p1["headlines"][1])
        self.assertIn("quality_feedback", p0)


class CampaignBudgetCalculatorTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Arjun Verma",
                "email": "arjun@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

    def test_default_scenario_and_bidding_strategies(self):
        res = self.client.get("/api/v1/simulators/google-ads/budget-calculator/")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertTrue(data["is_educational_estimate"])
        self.assertEqual(data["default_scenario"]["monthly_budget"], 20000.0)
        self.assertEqual(data["default_scenario"]["duration_days"], 30)
        self.assertEqual(data["default_scenario"]["aov"], 1499.0)
        self.assertEqual(data["default_scenario"]["gross_margin_percent"], 50.0)
        self.assertEqual(data["profitability"]["break_even_cpa"], 749.5)
        self.assertEqual(data["profitability"]["break_even_roas"], 2.0)
        self.assertEqual(len(data["bidding_strategies"]), 5)

    def test_deterministic_formulas_profitability_and_scenarios(self):
        # Worked example:
        # Budget = 20000, Duration = 20 -> daily = 1000, total = 20000, simulated_spend = 5000 -> remaining = 15000, util = 25%
        # CPC = 25 -> clicks = 800
        # CTR = 4% -> impressions = 800 / 0.04 = 20000
        # CVR = 5% -> conversions = 800 * 0.05 = 40
        # CPA = 20000 / 40 = 500
        # AOV = 1500 -> revenue = 40 * 1500 = 60000
        # ROAS = 60000 / 20000 = 3.0
        # Margin = 50% -> gross profit = 30000, contribution after ad = 10000
        res = self.client.post(
            "/api/v1/simulators/google-ads/budget-calculator/",
            {
                "monthly_budget": 20000,
                "duration_days": 20,
                "simulated_spend": 5000,
                "avg_cpc": 25,
                "estimated_ctr_percent": 4,
                "estimated_cvr_percent": 5,
                "aov": 1500,
                "gross_margin_percent": 50,
                "target_cpa": 500,
                "bidding_strategy": "target_cpa",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        data = res.json()

        bs = data["budget_summary"]
        self.assertEqual(bs["daily_budget"], 1000.0)
        self.assertEqual(bs["total_planned_budget"], 20000.0)
        self.assertEqual(bs["remaining_budget"], 15000.0)
        self.assertEqual(bs["budget_utilisation_percent"], 25.0)

        est = data["estimates"]
        self.assertEqual(est["estimated_clicks"], 800.0)
        self.assertEqual(est["estimated_impressions"], 20000)
        self.assertEqual(est["estimated_conversions"], 40.0)
        self.assertEqual(est["estimated_cpa"], 500.0)
        self.assertEqual(est["estimated_revenue"], 60000.0)
        self.assertEqual(est["estimated_roas"], 3.0)

        prof = data["profitability"]
        self.assertEqual(prof["estimated_gross_profit"], 30000.0)
        self.assertEqual(prof["estimated_contribution_after_advertising"], 10000.0)
        self.assertTrue(prof["is_profitable"])
        self.assertTrue(prof["within_healthy_target_cpa"])

        # Scenarios present and ordered: optimistic conversions > expected > conservative
        sc = data["scenarios"]
        self.assertGreater(
            sc["optimistic"]["estimates"]["estimated_conversions"],
            sc["expected"]["estimates"]["estimated_conversions"],
        )
        self.assertGreater(
            sc["expected"]["estimates"]["estimated_conversions"],
            sc["conservative"]["estimates"]["estimated_conversions"],
        )

    def test_validation_rejects_zero_negative_missing_and_extreme_values(self):
        invalid_cases = [
            {"monthly_budget": -500, "duration_days": 30, "aov": 1499, "avg_cpc": 25, "estimated_ctr_percent": 4, "estimated_cvr_percent": 4},
            {"monthly_budget": 20000, "duration_days": 0, "aov": 1499, "avg_cpc": 25, "estimated_ctr_percent": 4, "estimated_cvr_percent": 4},
            {"monthly_budget": 20000, "duration_days": 30, "aov": 1499, "avg_cpc": 0, "estimated_ctr_percent": 4, "estimated_cvr_percent": 4},
            {"monthly_budget": 20000, "duration_days": 30, "aov": 1499, "avg_cpc": 25, "estimated_ctr_percent": 0, "estimated_cvr_percent": 4},
            {"monthly_budget": 20000, "duration_days": 30, "aov": 1499, "avg_cpc": 25, "estimated_ctr_percent": 4, "estimated_cvr_percent": 0},
            {"monthly_budget": 20000, "duration_days": 30, "avg_cpc": 25, "estimated_ctr_percent": 4, "estimated_cvr_percent": 4},  # missing AOV
            {"monthly_budget": 9999999999, "duration_days": 30, "aov": 1499, "avg_cpc": 25, "estimated_ctr_percent": 4, "estimated_cvr_percent": 4},
        ]
        for payload in invalid_cases:
            res = self.client.post("/api/v1/simulators/google-ads/budget-calculator/", payload, format="json")
            self.assertEqual(res.status_code, 400, f"Expected 400 for payload {payload}")
            self.assertIn("validation_errors", res.json())


class LandingPageEvaluationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Kavya Menon",
                "email": "kavya@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

        self.other_client = APIClient()
        reg2 = self.other_client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Rohan Das",
                "email": "rohan@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.other_client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg2['tokens']['access']}")

    def test_full_audit_scoring_conversion_event_and_student_isolation(self):
        # Configure Google Ads campaign first
        self.client.put(
            "/api/v1/simulators/google-ads/draft/",
            {
                "objective": "leads",
                "campaign_name": "Dental Leads",
                "landing_page_url": "https://smilecare.example.com/consult",
                "ad_groups": [{"name": "Implants", "keywords": [{"text": "dental implants", "match_type": "phrase"}]}],
                "responsive_search_ads": [
                    {
                        "final_url": "https://smilecare.example.com/consult",
                        "headlines": [{"text": "Book Dental Implants Consult"}],
                        "descriptions": ["Visit SmileCare for expert dental implants."],
                    }
                ],
            },
            format="json",
        )

        res = self.client.post(
            "/api/v1/simulators/landing-page/audits/",
            {
                "landing_page_url": "https://smilecare.example.com/consult",
                "page_headline": "Expert Dental Implants Consultation",
                "supporting_description": "Restore your smile with personalized dental implants care.",
                "product_service_details": "3D digital scan, titanium implants, and transparent treatment plan.",
                "main_cta": "Book Your Consultation",
                "form_fields": ["Full Name", "Phone", "Email"],
                "trust_elements": ["4.9/5 Patient Reviews", "ISO Certified Clinic"],
                "mobile_usability": {
                    "is_readable_small_screen": True,
                    "important_actions_accessible": True,
                    "content_organized_clearly": True,
                },
                "conversion_event": "booking_request",
                "self_assessment": {
                    "offer_is_clear": True,
                    "main_benefit_clear": True,
                    "explains_why_offer_matters": True,
                    "cta_visible_above_fold": True,
                    "contact_details_visible": True,
                    "form_purpose_clear": True,
                    "next_step_explained": True,
                },
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        data = res.json()
        self.assertEqual(data["overall_score"], 100.0)
        self.assertEqual(len(data["evaluation"]["criteria"]), 6)
        self.assertTrue(data["evaluation"]["conversion_tracking"]["aligned_with_objective"])
        self.assertEqual(data["evaluation"]["conversion_tracking"]["simulated_event_recorded"], "sim_event:booking_request")

        # Another student cannot access Kavya's audit
        forbidden = self.other_client.get(f"/api/v1/simulators/landing-page/audits/{data['id']}/")
        self.assertEqual(forbidden.status_code, 403)

    def test_message_mismatch_prioritisation_and_missing_fields(self):
        # Ad promises free consultation, landing page promotes paid plan only & has 9 form fields
        self.client.put(
            "/api/v1/simulators/google-ads/draft/",
            {
                "objective": "leads",
                "campaign_name": "Free Consult Campaign",
                "landing_page_url": "https://agency.example.com/audit",
                "ad_groups": [{"name": "SEO", "keywords": [{"text": "seo audit", "match_type": "phrase"}]}],
                "responsive_search_ads": [
                    {
                        "final_url": "https://agency.example.com/audit",
                        "headlines": [{"text": "Get a Free Consultation Today"}],
                        "descriptions": ["Claim your free consultation for growth."],
                    }
                ],
            },
            format="json",
        )

        # Missing required fields -> 400
        bad = self.client.post("/api/v1/simulators/landing-page/audits/", {"landing_page_url": "bad-url"}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertIn("landing_page_url", bad.json()["validation_errors"])
        self.assertIn("page_headline", bad.json()["validation_errors"])
        self.assertIn("main_cta", bad.json()["validation_errors"])

        # Mismatch payload
        res = self.client.post(
            "/api/v1/simulators/landing-page/audits/",
            {
                "landing_page_url": "https://agency.example.com/paid",
                "page_headline": "Paid Growth Retainer",
                "supporting_description": "Starting at ₹25,000 per month.",
                "product_service_details": "Paid monthly package.",
                "main_cta": "Read More",
                "form_fields": ["f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9"],
                "trust_elements": [],
                "mobile_usability": {"is_readable_small_screen": False},
                "conversion_event": "form_submission",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        eval_data = res.json()["evaluation"]
        self.assertFalse(eval_data["campaign_message_match"]["is_aligned"])
        self.assertLess(eval_data["overall_score"], 70)
        priorities = [r["priority"] for r in eval_data["recommendations"]]
        self.assertEqual(priorities[0], "critical")
        self.assertIn("high", priorities)
        self.assertIn("medium", priorities)


class CampaignSimulationEngineTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Vikram Joshi",
                "email": "vikram@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

        self.three_group_campaign = {
            "objective": "leads",
            "campaign_name": "BrewBox 3-Group Search",
            "practice_brand_name": "BrewBox Cafe",
            "campaign_type": "search",
            "landing_page_url": "https://brewbox.example.com/offer",
            "target_location": "Bengaluru",
            "language": "English",
            "daily_budget": 600,
            "duration_days": 30,
            "bidding_strategy": "maximize_clicks",
            "conversion_goal": "lead_form_submit",
            "ad_groups": [
                {"name": "Filter Coffee", "target_theme": "Filter Coffee", "keywords": [{"text": "filter coffee", "match_type": "phrase"}, {"text": "madras filter coffee", "match_type": "exact"}]},
                {"name": "Espresso Beans", "target_theme": "Espresso", "keywords": [{"text": "espresso beans online", "match_type": "phrase"}, {"text": "arabica espresso", "match_type": "exact"}]},
                {"name": "Subscriptions", "target_theme": "Subscription", "keywords": [{"text": "coffee subscription", "match_type": "phrase"}, {"text": "monthly coffee box", "match_type": "exact"}]},
            ],
            "negative_keywords": ["free", "jobs", "recipe", "diy", "pdf", "salary", "course", "wholesale", "repair", "used"],
            "responsive_search_ads": [
                {
                    "final_url": "https://brewbox.example.com/offer",
                    "headlines": [{"text": f"Headline {i}"} for i in range(1, 11)],
                    "descriptions": [f"Fresh roasted coffee description number {i}." for i in range(1, 5)],
                }
            ],
            "assets": {
                "sitelinks": [{"text": f"Link {i}", "url": f"https://brewbox.example.com/{i}"} for i in range(1, 5)],
                "callouts": ["Fresh Roast", "Free Delivery", "Single Origin", "Order Online"],
            },
        }

    def test_deterministic_reproducible_simulation_and_three_ad_groups(self):
        r1 = self.client.post("/api/v1/simulators/google-ads/submit/", self.three_group_campaign, format="json")
        self.assertEqual(r1.status_code, 201)
        d1 = r1.json()["output_data"]

        # Running again with same campaign produces identical metrics & seed
        r2 = self.client.post("/api/v1/simulators/google-ads/submit/", self.three_group_campaign, format="json")
        self.assertEqual(r2.status_code, 201)
        d2 = r2.json()["output_data"]

        self.assertTrue(d1["is_simulated"])
        self.assertEqual(d1["simulation_meta"]["seed"], d2["simulation_meta"]["seed"])
        self.assertEqual(d1["campaign_overview"], d2["campaign_overview"])
        self.assertEqual(d1["performance_metrics"], d2["performance_metrics"])
        self.assertEqual(len(d1["ad_group_performance"]), 3)
        self.assertEqual(len(d1["keyword_performance"]), 6)
        self.assertEqual(len(d1["ad_performance"]), 1)

        # Metric consistency check
        pm = d1["performance_metrics"]
        co = d1["campaign_overview"]
        self.assertAlmostEqual(pm["ctr_percent"], round((co["total_clicks"] / co["total_impressions"]) * 100, 2), places=1)
        self.assertAlmostEqual(pm["roas"], round(pm["estimated_revenue"] / pm["total_cost"], 2), places=1)

    def test_budget_constraint_warnings_and_historical_preservation(self):
        run1 = self.client.post("/api/v1/simulators/google-ads/submit/", self.three_group_campaign, format="json").json()

        # Modify campaign with low daily budget (150) & empty conversion goal -> budget warning + 400 if goal empty
        modified = {**self.three_group_campaign, "daily_budget": 150, "negative_keywords": []}
        run2 = self.client.post("/api/v1/simulators/google-ads/submit/", modified, format="json").json()

        self.assertNotEqual(run1["output_data"]["campaign_overview"]["total_planned_budget"], run2["output_data"]["campaign_overview"]["total_planned_budget"])
        warning_codes = [w["code"] for w in run2["output_data"]["warnings"]]
        self.assertIn("budget_constraint", warning_codes)
        self.assertIn("weak_keyword_relevance", warning_codes)

        # Historical runs preserved without overwriting run 1
        hist = self.client.get("/api/v1/simulators/google-ads/history/").json()["runs"]
        self.assertEqual(len(hist), 2)
        self.assertEqual(hist[0]["run_number"], 2)
        self.assertEqual(hist[1]["run_number"], 1)
        self.assertEqual(hist[1]["results"]["campaign_overview"]["total_planned_budget"], 18000.0)

    def test_invalid_submission_rejected(self):
        bad = self.client.post("/api/v1/simulators/google-ads/submit/", {"campaign_name": "", "daily_budget": 0}, format="json")
        self.assertEqual(bad.status_code, 400)
        self.assertIn("validation_errors", bad.json())


class OptimisationChallengeTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Neha Kulkarni",
                "email": "neha@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

        self.weak_campaign = {
            "objective": "leads",
            "campaign_name": "Weak Search Campaign",
            "campaign_type": "search",
            "landing_page_url": "https://neha.example.com",
            "target_location": "Pune",
            "language": "English",
            "daily_budget": 250,
            "duration_days": 30,
            "bidding_strategy": "maximize_clicks",
            "conversion_goal": "lead_form_submit",
            "ad_groups": [{"name": "Group 1", "keywords": [{"text": "marketing", "match_type": "broad"}]}],
            "negative_keywords": [],
            "responsive_search_ads": [
                {
                    "final_url": "https://neha.example.com",
                    "headlines": [{"text": "H1"}, {"text": "H2"}, {"text": "H3"}],
                    "descriptions": ["Description one here.", "Description two here."],
                }
            ],
            "assets": {"sitelinks": [], "callouts": []},
        }

    def test_challenge_generation_decisions_resimulation_comparison_and_evaluation(self):
        # 1. Baseline simulation
        sim1 = self.client.post("/api/v1/simulators/google-ads/submit/", self.weak_campaign, format="json")
        self.assertEqual(sim1.status_code, 201)

        # 2. Generate optimisation challenge from baseline simulation
        ch_res = self.client.get("/api/v1/simulators/google-ads/optimisation/")
        self.assertEqual(ch_res.status_code, 200)
        ch = ch_res.json()
        self.assertEqual(ch["status"], "open")
        self.assertGreaterEqual(len(ch["problems"]), 2)
        self.assertEqual(ch["challenge_intro"]["targets"]["target_cpa"], 500.0)
        self.assertEqual(ch["challenge_intro"]["targets"]["break_even_cpa"], 750.0)
        self.assertEqual(ch["challenge_intro"]["targets"]["target_roas"], 2.0)

        # 3. Save decisions with evidence-backed explanations
        decisions = [
            {
                "problem_code": p["code"],
                "selected_action": p["available_actions"][0]["id"],
                "reason": f"Addressing {p['code']} because CTR, CPA, and keyword relevance need improvement within budget.",
            }
            for p in ch["problems"][:2]
        ]
        dec_res = self.client.post(
            f"/api/v1/simulators/google-ads/optimisation/{ch['id']}/decisions/",
            {"decisions": decisions},
            format="json",
        )
        self.assertEqual(dec_res.status_code, 200)
        self.assertEqual(dec_res.json()["status"], "decisions_saved")

        # 4. Re-simulate with improved campaign configuration
        improved_campaign = {
            **self.weak_campaign,
            "daily_budget": 400,
            "negative_keywords": ["free", "jobs", "pdf", "diy", "salary", "course", "template", "intern", "sample", "cheap"],
            "ad_groups": [
                {"name": "Group 1", "keywords": [{"text": "b2b marketing agency pune", "match_type": "phrase"}, {"text": "digital marketing consultant", "match_type": "exact"}]},
                {"name": "Group 2", "keywords": [{"text": "seo services pune", "match_type": "phrase"}, {"text": "google ads agency", "match_type": "exact"}]},
            ],
            "responsive_search_ads": [
                {
                    "final_url": "https://neha.example.com",
                    "headlines": [{"text": f"Headline {i}"} for i in range(1, 11)],
                    "descriptions": [f"Detailed benefit description {i}." for i in range(1, 5)],
                }
            ],
        }
        resim = self.client.post(
            f"/api/v1/simulators/google-ads/optimisation/{ch['id']}/resimulate/",
            {"campaign_state": improved_campaign},
            format="json",
        )
        self.assertEqual(resim.status_code, 200)
        done = resim.json()
        self.assertEqual(done["status"], "completed")
        self.assertEqual(done["baseline_run_number"], 1)
        self.assertEqual(done["resimulated_run_number"], 2)
        self.assertEqual(len(done["comparison"]["rows"]), 6)
        self.assertEqual(len(done["evaluation"]["criteria"]), 6)
        self.assertGreaterEqual(done["evaluation_score"], 75.0)

    def test_invalid_decision_rejected(self):
        self.client.post("/api/v1/simulators/google-ads/submit/", self.weak_campaign, format="json")
        ch = self.client.get("/api/v1/simulators/google-ads/optimisation/").json()
        bad = self.client.post(
            f"/api/v1/simulators/google-ads/optimisation/{ch['id']}/decisions/",
            {"decisions": [{"problem_code": "nonexistent", "selected_action": "bad", "reason": "short"}]},
            format="json",
        )
        self.assertEqual(bad.status_code, 400)
