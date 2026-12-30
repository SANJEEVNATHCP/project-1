from django.test import TestCase
from rest_framework.test import APIClient

from apps.assessments.models import Assessment
from apps.curriculum.models import Module
from apps.progress.models import LEARNING_STEP_SEQUENCE


class Module06EndToEndJourneyTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "E2E Student",
                "email": "e2e_m6@example.com",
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
                "full_name": "Other Student",
                "email": "other_m6@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.other_client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg2['tokens']['access']}")

    def _complete_module_through_progression(self, mod_num: int):
        m = Module.objects.get(number=mod_num)
        assessment = Assessment.objects.get(module=m)
        assessment.questions.all().delete()
        for step_key, _ in LEARNING_STEP_SEQUENCE[:7]:
            self.client.post(f"/api/v1/progress/modules/{mod_num}/steps/{step_key}/complete/", {}, format="json")
        self.client.post(f"/api/v1/assessments/modules/{mod_num}/start/")
        self.client.post(f"/api/v1/assessments/modules/{mod_num}/submit/", {"score": 85}, format="json")
        res = self.client.post(f"/api/v1/progress/modules/{mod_num}/complete/")
        self.assertEqual(res.status_code, 200)

    def _unlock_up_to_module_06(self):
        for mod_num in range(1, 6):
            self._complete_module_through_progression(mod_num)

    def test_scenario_a_c_d_f_full_module06_journey_and_progression(self):
        # Scenario A: Progress cleanly from Module 01 -> Module 06
        self._unlock_up_to_module_06()
        overview = self.client.get("/api/v1/progress/overview/").json()
        self.assertEqual(overview["current_module_number"], 6)

        # Practice brand setup
        self.client.put(
            "/api/v1/students/practice-brand/",
            {
                "brand_name": "BrewBox Roasters",
                "product_or_service": "Single-Origin Filter Coffee",
                "target_location": "Bengaluru",
                "main_business_objective": "Generate qualified cafe & online orders",
            },
            format="json",
        )

        # Configure campaign settings + 3 ad groups + keywords + 10 negatives + RSA + assets
        self.client.put(
            "/api/v1/simulators/google-ads/draft/",
            {
                "objective": "leads",
                "campaign_name": "BrewBox Search Campaign",
                "campaign_type": "search",
                "landing_page_url": "https://brewbox.example.com/offer",
                "target_location": "Bengaluru",
                "language": "English",
                "daily_budget": 500,
                "duration_days": 30,
                "bidding_strategy": "maximize_clicks",
                "conversion_goal": "lead_form_submit",
            },
            format="json",
        )
        for idx, g_name in enumerate(["Filter Coffee", "Espresso Beans", "Subscriptions"], start=1):
            ag = self.client.post(
                "/api/v1/simulators/google-ads/ad-groups/",
                {"name": g_name, "target_theme": g_name},
                format="json",
            ).json()["ad_group"]
            self.client.post(
                f"/api/v1/simulators/google-ads/ad-groups/{ag['id']}/keywords/",
                {"text": f"{g_name.lower()} bengaluru", "match_type": "phrase"},
                format="json",
            )
            self.client.post(
                f"/api/v1/simulators/google-ads/ad-groups/{ag['id']}/keywords/",
                {"text": f"buy {g_name.lower()}", "match_type": "exact"},
                format="json",
            )

        for neg in ["free", "jobs", "pdf", "diy", "salary", "cheap", "pirated", "course", "repair", "used"]:
            self.client.post("/api/v1/simulators/google-ads/negative-keywords/", {"text": neg}, format="json")

        self.client.put(
            "/api/v1/simulators/google-ads/rsa/",
            {
                "final_url": "https://brewbox.example.com/offer",
                "display_path_1": "coffee",
                "display_path_2": "bengaluru",
                "headlines": [{"text": f"Filter Coffee Deal {i}"} for i in range(1, 11)],
                "descriptions": [f"Order freshly roasted filter coffee description {i}." for i in range(1, 5)],
                "strict_counts": True,
            },
            format="json",
        )
        self.client.put(
            "/api/v1/simulators/google-ads/assets/",
            {
                "sitelinks": [{"text": f"Link {i}", "url": f"https://brewbox.example.com/{i}"} for i in range(1, 5)],
                "callouts": ["Fresh Roast", "Free Delivery", "Single Origin", "Order Online"],
                "strict_counts": True,
            },
            format="json",
        )

        # Budget calculator
        calc = self.client.post(
            "/api/v1/simulators/google-ads/budget-calculator/",
            {"monthly_budget": 15000, "duration_days": 30, "aov": 1499, "avg_cpc": 20, "estimated_ctr_percent": 4, "estimated_cvr_percent": 4},
            format="json",
        )
        self.assertEqual(calc.status_code, 200)

        # Landing page audit
        lp = self.client.post(
            "/api/v1/simulators/landing-page/audits/",
            {
                "landing_page_url": "https://brewbox.example.com/offer",
                "page_headline": "Order Fresh Filter Coffee in Bengaluru",
                "supporting_description": "Single-origin Arabica roasted weekly.",
                "product_service_details": "Filter coffee, espresso beans, and monthly subscriptions.",
                "main_cta": "Order Coffee Online",
                "form_fields": ["Name", "Email", "Phone"],
                "trust_elements": ["4.9/5 Reviews", "Local Roastery Address"],
                "mobile_usability": {"is_readable_small_screen": True, "important_actions_accessible": True, "content_organized_clearly": True},
                "conversion_event": "booking_request",
            },
            format="json",
        )
        self.assertEqual(lp.status_code, 201)

        # Baseline Simulation (Run 1)
        sim1 = self.client.post("/api/v1/simulators/google-ads/submit/", {}, format="json")
        self.assertEqual(sim1.status_code, 201)
        self.assertEqual(sim1.json()["run_number"], 1)

        # Optimisation Challenge + Scenario F (Re-simulation preserving Run 1)
        ch = self.client.get("/api/v1/simulators/google-ads/optimisation/").json()
        p0 = ch["problems"][0]
        self.client.post(
            f"/api/v1/simulators/google-ads/optimisation/{ch['id']}/decisions/",
            {
                "decisions": [
                    {
                        "problem_code": p0["code"],
                        "selected_action": p0["available_actions"][0]["id"],
                        "reason": "Improving ad relevance and keyword targeting based on CTR and CPA metrics.",
                    }
                ]
            },
            format="json",
        )
        resim = self.client.post(f"/api/v1/simulators/google-ads/optimisation/{ch['id']}/resimulate/", {}, format="json")
        self.assertEqual(resim.status_code, 200)
        self.assertEqual(resim.json()["resimulated_run_number"], 2)

        hist = self.client.get("/api/v1/simulators/google-ads/history/").json()["runs"]
        self.assertEqual(len(hist), 2)

        # Module 06 Deliverable Submission
        sub = self.client.post(
            "/api/v1/submissions/modules/6/google_ads_campaign/submit/",
            {
                "payload_json": {
                    "performance_analysis": "Run 2 improved keyword relevance and kept CPA within target.",
                    "optimisation_recommendations": "Continue refining negative keywords weekly.",
                }
            },
            format="json",
        )
        self.assertEqual(sub.status_code, 200)
        self.assertEqual(sub.json()["status"], "submitted")

        # Complete learning steps 1..7 for Module 06
        for step_key, _ in LEARNING_STEP_SEQUENCE[:7]:
            self.client.post(f"/api/v1/progress/modules/6/steps/{step_key}/complete/", {}, format="json")

        # Scenario C: Assessment failure (< 70) keeps Module 07 locked
        m6 = Module.objects.get(number=6)
        m6_assess = Assessment.objects.get(module=m6)
        m6_assess.questions.all().delete()
        self.client.post("/api/v1/assessments/modules/6/start/")
        fail_res = self.client.post("/api/v1/assessments/modules/6/submit/", {"score": 65}, format="json").json()
        self.assertFalse(fail_res["result"]["passed"])
        self.assertEqual(self.client.post("/api/v1/progress/modules/6/complete/").status_code, 400)
        self.assertEqual(self.client.get("/api/v1/progress/overview/").json()["current_module_number"], 6)

        # Scenario D: Assessment success (>= 70) unlocks Module 07
        self.client.post("/api/v1/assessments/modules/6/start/")
        pass_res = self.client.post("/api/v1/assessments/modules/6/submit/", {"score": 82}, format="json").json()
        self.assertTrue(pass_res["result"]["passed"])
        comp = self.client.post("/api/v1/progress/modules/6/complete/")
        self.assertEqual(comp.status_code, 200)
        self.assertEqual(self.client.get("/api/v1/progress/overview/").json()["current_module_number"], 7)

    def test_scenario_b_incomplete_campaign_persists_and_cannot_submit(self):
        # Save partial draft without keywords
        self.client.put(
            "/api/v1/simulators/google-ads/draft/",
            {
                "objective": "leads",
                "campaign_name": "Incomplete Draft",
                "campaign_type": "search",
                "target_location": "Mumbai",
                "daily_budget": 400,
                "duration_days": 15,
                "ad_groups": [{"name": "Empty Group", "keywords": []}],
            },
            format="json",
        )
        # Resume draft
        resumed = self.client.get("/api/v1/simulators/google-ads/draft/").json()
        self.assertEqual(resumed["input_state"]["campaign_name"], "Incomplete Draft")

        # Premature simulation rejected
        bad_sim = self.client.post("/api/v1/simulators/google-ads/submit/", {}, format="json")
        self.assertEqual(bad_sim.status_code, 400)

    def test_scenario_e_security_cross_student_isolation(self):
        # Student A creates draft, LP audit, and submission
        draft = self.client.put(
            "/api/v1/simulators/google-ads/draft/",
            {"campaign_name": "Student A Private Campaign"},
            format="json",
        ).json()
        lp = self.client.post(
            "/api/v1/simulators/landing-page/audits/",
            {
                "landing_page_url": "https://a.example.com",
                "page_headline": "Private Offer",
                "main_cta": "Sign Up",
            },
            format="json",
        ).json()
        sub = self.client.post(
            "/api/v1/submissions/modules/1/marketing_strategy/submit/",
            {"payload_json": {"notes": "Private strategy"}},
            format="json",
        ).json()

        # Student B denied access to Student A's session, LP audit, and submission
        self.assertEqual(
            self.other_client.get(f"/api/v1/simulators/google-ads/ad-groups/?session_id={draft['session_id']}").status_code,
            403,
        )
        self.assertEqual(
            self.other_client.get(f"/api/v1/simulators/landing-page/audits/{lp['id']}/").status_code,
            403,
        )
        self.assertEqual(
            self.other_client.get(f"/api/v1/submissions/{sub['id']}/").status_code,
            403,
        )
