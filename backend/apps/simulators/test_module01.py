"""Prompt 29 Module 01 journey tests."""
from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress
from apps.progress.services import ProgressionService, STEP_KEYS
from apps.simulator_engine.rubrics import ensure_module_rubrics

SLUG = "business-marketing-strategy-simulator"

STRONG = {
    "scenario_slug": "threadkart-fashion",
    "business_model": "D2C e-commerce (own storefront + marketplace)",
    "business_problem": "Rising CPMs and high festive returns are squeezing growth",
    "primary_objective": "sales_growth",
    "key_products": ["Festive kurtas", "Limited-edition drops"],
    "product_benefits": "Ready-to-wear festive looks delivered in 3 days with easy size exchange",
    "customer_problems_solved": "Last-minute festive dressing without size uncertainty",
    "usp": "True-to-size festive kurtas with free 7-day size exchange",
    "audience_segments": ["Women 25-45 metro festive buyers", "Gift buyers"],
    "primary_audience": "Women 25-45 metro festive buyers",
    "customer_needs": "Trusted sizing, fast delivery, premium look",
    "pain_points": "Wrong size/colour when ordering fashion online",
    "personas": [{
        "name": "Festive Priya", "segment": "Women 25-45 metro festive buyers",
        "needs": "A reliable festive outfit without store visits", "challenges": "Size fear and last-minute delivery",
        "interests": "Festive styling reels", "motivations": "Compliments and confidence at family events",
        "channels": "Instagram and WhatsApp", "behaviour": "Compares 2-3 brands, buys 10 days before festival",
    }],
    "competitors": [
        {"name": "VastraHub", "strengths": "Deep discounts, free shipping", "weaknesses": "Poor size consistency", "gap": "Sizing trust"},
        {"name": "Local boutique chain", "strengths": "In-store trial", "weaknesses": "Limited festive range online", "gap": "Online festive edits"},
    ],
    "market_gap": "No competitor combines true-to-size festive edits with free size exchange",
    "swot": {
        "strengths": ["Festive kurta range suits the festive season", "Fast 3-day delivery from metro warehouses"],
        "weaknesses": ["High return rate on kurtas", "Dependence on rising Meta Ads costs"],
        "opportunities": ["Festive season demand spike for kurtas", "Gift-buying segment growth"],
        "threats": ["VastraHub discounting", "Rising CPMs on Meta Ads"],
    },
    "marketing_objectives": [
        {"type": "sales_growth", "metric": "Revenue", "target": "+30% festive revenue", "timeframe": "Next festive season (3 months)"},
        {"type": "customer_retention", "metric": "Repeat purchase rate", "target": "20% repeat buyers", "timeframe": "6 months"},
    ],
    "positioning": "The festive-first ethnic wear brand women trust for fit",
    "value_proposition": "True-to-size festive kurtas with free size exchange",
    "marketing_message": "Festive-ready in 3 days, perfect fit guaranteed",
    "differentiation": "Free 7-day size exchange vs competitors' paid returns",
    "channels": [
        {"name": "Meta Ads", "reason": "Primary audience lives on Instagram; visual festive creatives convert"},
        {"name": "SEO", "reason": "High-intent 'festive kurta' searches before festivals"},
        {"name": "Email Marketing", "reason": "Repeat festive buyers can be nurtured at low cost"},
    ],
    "budget_allocation": {"Meta Ads": 90000, "SEO": 30000, "Email Marketing": 30000},
    "kpi_framework": ["ROAS by channel", "Return rate %", "Repeat purchase rate", "Email revenue share"],
    "action_plan": [
        {"action": "Launch festive SEO content hub", "timeline": "Weeks 1-4", "kpi": "Organic sessions"},
        {"action": "Test UGC festive reels on Meta", "timeline": "Weeks 2-6", "kpi": "ROAS >= 3"},
    ],
    "strategy_summary": "ThreadKart wins the festive season by combining Meta-led demand capture, SEO for high-intent searches and email retention, with true-to-size promise reducing returns.",
}


def _register(client, email):
    reg = client.post("/api/v1/auth/register/", {
        "full_name": "M01 Tester", "email": email,
        "password": "StrongPassword#2026", "password_confirm": "StrongPassword#2026",
    }, format="json").json()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")
    return reg


class Module01Tests(TestCase):
    def setUp(self):
        self.client = APIClient()
        ensure_module_rubrics()

    def _execute(self, inputs):
        return self.client.post(f"/api/v1/simulators/engine/simulations/{SLUG}/execute/", inputs, format="json")

    def test_registration_playable_and_scenario_choices(self):
        _register(self.client, "m01a@example.com")
        lst = self.client.get("/api/v1/simulators/engine/simulations/").json()["simulations"]
        m01 = next(s for s in lst if s["slug"] == SLUG)
        self.assertTrue(m01["is_playable"])
        self.assertEqual(m01["entry_point"], "/simulations/business-marketing-strategy-simulator")
        sc = self.client.get("/api/v1/simulators/engine/scenarios/for-module/1/").json()
        self.assertEqual({s["slug"] for s in sc["scenarios"]},
                         {"threadkart-fashion", "brightpath-tuition", "clouddesk-saas"})
        ds = self.client.get("/api/v1/simulators/engine/datasets/for-module/1/").json()["datasets"]
        self.assertGreaterEqual(len(ds), 4)  # base + 3 Prompt-29 datasets

    def test_full_journey_all_stages_and_report(self):
        _register(self.client, "m01b@example.com")
        res = self._execute(STRONG)
        self.assertEqual(res.status_code, 201, res.content[:500])
        body = res.json()
        self.assertEqual(body["status"], "completed")
        stages = body["output_snapshot"]["stage_evaluations"]
        self.assertEqual(len(stages), 10)
        for name, s in stages.items():
            self.assertGreater(s["fraction"], 0.5, f"{name}: {s}")
        budget = body["output_snapshot"]["budget_summary"]
        self.assertEqual(budget["allocated"], 150000)
        self.assertEqual(budget["remaining"], budget["available"] - 150000)
        report = body["output_snapshot"]["strategy_report"]
        self.assertEqual(report["personas"][0]["name"], "Festive Priya")
        self.assertEqual(report["business_overview"]["scenario"], "ThreadKart")
        self.assertEqual(body["output_snapshot"]["scenario"]["version"], 1)

    def test_budget_over_limit_fails_budget_stage(self):
        _register(self.client, "m01c@example.com")
        over = {**STRONG, "budget_allocation": {"Meta Ads": 90000, "SEO": 90000}}
        body = self._execute(over).json()
        stage = body["output_snapshot"]["stage_evaluations"]["budget_allocation"]
        self.assertTrue(any("exceeds" in m for m in stage["mistakes"]), stage)
        self.assertLess(stage["fraction"], 1.0)

    def test_incomplete_submission_scores_low(self):
        _register(self.client, "m01d@example.com")
        body = self._execute({"scenario_slug": "threadkart-fashion"}).json()
        self.assertLess(body["output_snapshot"]["overall_score"], 70)
        stages = body["output_snapshot"]["stage_evaluations"]
        self.assertEqual(stages["customer_personas"]["fraction"], 0)
        self.assertTrue(stages["swot_analysis"]["missing"])

    def test_swot_generic_items_score_lower_than_relevant(self):
        _register(self.client, "m01e@example.com")
        generic = {**STRONG, "swot": {k: ["We are good", "Things are fine"] for k in
                                      ("strengths", "weaknesses", "opportunities", "threats")}}
        body = self._execute(generic).json()
        stage = body["output_snapshot"]["stage_evaluations"]["swot_analysis"]
        self.assertLess(stage["fraction"], 0.8, stage)

    def test_evaluation_passes_and_unlocks_module02(self):
        _register(self.client, "m01f@example.com")
        # Module 02 locked before mastery
        self.assertEqual(self.client.get("/api/v1/progress/modules/2/").status_code, 403)
        ex = self._execute(STRONG).json()
        self.assertEqual(ex["status"], "completed")
        ev = self.client.post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json").json()
        self.assertGreaterEqual(ev["final_score"], 70, ev)
        self.assertTrue(ev["passed"], ev)
        self.assertEqual(len(ev["criterion_results"]), 10)
        # complete learning steps via progression engine, then complete module
        overview = self.client.get("/api/v1/progress/overview/").json()
        mp = StudentModuleProgress.objects.get(enrollment_id=overview["enrollment_id"], module__number=1)
        mp.completed_steps = list(dict.fromkeys([*(mp.completed_steps or []), *STEP_KEYS[:-1]]))
        mp.save(update_fields=["completed_steps"])
        ProgressionService.complete_module(mp.enrollment.student, 1)
        mp.refresh_from_db()
        self.assertEqual(mp.status, StudentModuleProgress.Status.MASTERED)
        self.assertEqual(self.client.get("/api/v1/progress/modules/2/").status_code, 200)

    def test_admin_executions_inspection_and_student_denied(self):
        _register(self.client, "m01g@example.com")
        self._execute(STRONG)
        self.assertEqual(self.client.get("/api/v1/simulators/engine/admin/executions/").status_code, 403)
        admin = APIClient(); _register(admin, "m01admin@example.com")
        from django.contrib.auth import get_user_model
        u = get_user_model().objects.get(email="m01admin@example.com")
        u.role = "admin"; u.is_staff = True; u.save()
        res = admin.get(f"/api/v1/simulators/engine/admin/executions/?slug={SLUG}")
        self.assertEqual(res.status_code, 200)
        self.assertGreaterEqual(len(res.json()["executions"]), 1)

    def test_draft_save_resume_via_engine(self):
        _register(self.client, "m01h@example.com")
        started = self.client.post(f"/api/v1/simulators/engine/simulations/{SLUG}/start/", {}, format="json").json()
        self.assertEqual(started["status"], "in_progress")
        saved = self.client.put(f"/api/v1/simulators/engine/executions/{started['id']}/inputs/",
                                {"business_model": "D2C e-commerce"}, format="json").json()
        self.assertEqual(saved["input_snapshot"]["business_model"], "D2C e-commerce")
