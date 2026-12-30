"""Prompt 30 Module 02 journey tests."""
from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress
from apps.progress.services import ProgressionService, STEP_KEYS
from apps.simulator_engine.rubrics import ensure_module_rubrics

SLUG = "website-landing-page-simulator"

STRONG = {
    "scenario_slug": "threadkart-fashion",
    "website_purpose": "online_sales", "website_type": "E-commerce storefront with marketing landing pages",
    "target_audience_website": "Women 25-45 buying festive wear online (from Module 01 persona)",
    "required_functionality": ["Product catalogue with size filters", "Checkout with secure payment"],
    "success_criteria": "Conversion rate >= 3% and return rate below 12% within one festive season",
    "architecture": "ecommerce_platform", "domain_name": "threadkart.example",
    "hosting_type": "cloud", "https_enabled": True,
    "sitemap_pages": [
        {"title": "Home", "parent": "", "in_navigation": True},
        {"title": "About", "parent": "Home", "in_navigation": True},
        {"title": "Products", "parent": "Home", "in_navigation": True},
        {"title": "Contact", "parent": "Home", "in_navigation": True},
        {"title": "Festive Kurtas", "parent": "Products", "in_navigation": False},
    ],
    "design": {"sections": ["header", "navigation", "hero", "content", "footer"],
               "color_scheme": "Deep maroon + gold accents", "typography": "Serif headings, sans body",
               "layout": "Mobile-first single column", "navigation_placement": "Sticky top header"},
    "landing_sections": [
        {"type": "hero", "content": "Festive-ready kurtas in 3 days"},
        {"type": "benefits", "content": "True-to-size fit, free size exchange"},
        {"type": "social_proof", "content": "4.8 stars from 2,000 fictional reviews"},
        {"type": "testimonials", "content": "Wore it all evening — perfect fit (fictional)"},
        {"type": "pricing_offer", "content": "Festive combo offers"},
        {"type": "faq", "content": "Sizing and returns explained"},
        {"type": "lead_form", "content": "Get festive lookbook"},
        {"type": "cta_section", "content": "Shop festive edit"},
    ],
    "hero_headline": "Festive-ready kurtas, perfect fit guaranteed",
    "cta_text": "Shop the festive edit",
    "form_fields": ["name", "phone"],
    "homepage_headline": "Festive ethnic wear that fits true to size",
    "homepage_description": "ThreadKart festive kurtas with free size exchange and 3-day delivery.",
    "about_section": "A fictional D2C ethnic wear brand built for festive occasions.",
    "product_descriptions": "Festive kurtas in silk blends with true-to-size charts.",
    "faq_answers": ["How does size exchange work?", "When will my order arrive?"],
    "page_title": "ThreadKart | Festive Kurtas with Perfect Fit",
    "meta_description": "Shop festive kurtas with true-to-size fits, free size exchange and 3-day delivery from ThreadKart.",
    "url_slug": "festive-kurtas", "alt_text_enabled": True,
    "accessibility_checks": ["alt_text", "color_contrast", "keyboard_navigation", "form_labels"],
    "mobile_speed_score": 85, "responsive_enabled": True,
    "audit_scores": {"headline": 8, "cta": 7, "form": 9, "mobile": 8, "trust": 7},
    "improvements": ["Add customer photo testimonials above the fold", "Make CTA sticky on mobile"],
    "website_summary": "ThreadKart website: e-commerce platform on a short fictional domain over HTTPS, mobile-first design, landing page built for festive conversion with SEO basics, accessibility and speed targets.",
    "launch_checklist": ["Domain + HTTPS live", "Payments tested", "Analytics events firing"],
    "maintenance_plan": "Weekly content updates, monthly speed/a11y checks, festive seasonal refreshes.",
}


def _register(client, email):
    reg = client.post("/api/v1/auth/register/", {
        "full_name": "M02 Tester", "email": email,
        "password": "StrongPassword#2026", "password_confirm": "StrongPassword#2026",
    }, format="json").json()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")
    return reg


def _unlock(client, n):
    ov = client.get("/api/v1/progress/overview/").json()
    mp = StudentModuleProgress.objects.get(enrollment_id=ov["enrollment_id"], module__number=n)
    mp.status = StudentModuleProgress.Status.IN_PROGRESS
    mp.save(update_fields=["status"])
    return mp


class Module02Tests(TestCase):
    def setUp(self):
        self.client = APIClient()
        ensure_module_rubrics()

    def _execute(self, inputs):
        return self.client.post(f"/api/v1/simulators/engine/simulations/{SLUG}/execute/", inputs, format="json")

    def test_registration_playable_and_datasets(self):
        _register(self.client, "m02a@example.com")
        lst = self.client.get("/api/v1/simulators/engine/simulations/").json()["simulations"]
        m02 = next(s for s in lst if s["slug"] == SLUG)
        self.assertTrue(m02["is_playable"])
        self.assertEqual(m02["entry_point"], "/simulations/website-landing-page-simulator")
        ds = self.client.get("/api/v1/simulators/engine/datasets/for-module/2/").json()["datasets"]
        self.assertGreaterEqual(len(ds), 3)

    def test_full_journey(self):
        _register(self.client, "m02b@example.com")
        _unlock(self.client, 2)
        res = self._execute(STRONG)
        self.assertEqual(res.status_code, 201, res.content[:600])
        body = res.json()
        out = body["output_snapshot"]
        self.assertEqual(len(out["stage_evaluations"]), 10)
        for name, s in out["stage_evaluations"].items():
            self.assertGreater(s["fraction"], 0.5, f"{name}: {s}")
        self.assertGreater(out["estimated_conversion_rate_pct"], 2.0)
        self.assertEqual(out["website_report"]["landing_page"]["cta_text"], "Shop the festive edit")
        self.assertEqual(out["scenario"]["business_name"], "ThreadKart")

    def test_form_friction_and_generic_cta_penalised(self):
        _register(self.client, "m02c@example.com")
        _unlock(self.client, 2)
        weak = {**STRONG, "form_fields": ["a", "b", "c", "d", "e", "f"], "cta_text": "Submit"}
        body = self._execute(weak).json()
        s5 = body["output_snapshot"]["stage_evaluations"]["landing_page_builder"]
        self.assertTrue(any("friction" in m or "fields" in m for m in s5["mistakes"]) or s5["fraction"] < 0.8, s5)
        generic_est = body["output_snapshot"]["estimated_conversion_rate_pct"]
        strong_est = self._execute(STRONG).json()["output_snapshot"]["estimated_conversion_rate_pct"]
        self.assertLess(generic_est, strong_est)

    def test_incomplete_and_bad_domain(self):
        _register(self.client, "m02d@example.com")
        _unlock(self.client, 2)
        body = self._execute({"domain_name": "not a domain!", "architecture": "magic"}).json()
        out = body["output_snapshot"]
        self.assertLess(out["overall_score"], 70)
        self.assertEqual(out["stage_evaluations"]["landing_page_builder"]["fraction"], 0)

    def test_seo_limits_enforced(self):
        _register(self.client, "m02e@example.com")
        _unlock(self.client, 2)
        body = self._execute({**STRONG, "page_title": "x" * 90, "meta_description": "y" * 300}).json()
        s7 = body["output_snapshot"]["stage_evaluations"]["seo_configuration"]
        self.assertLess(s7["fraction"], 1.0)
        self.assertTrue(s7["missing"])

    def test_evaluation_pass_and_module03_unlock(self):
        _register(self.client, "m02f@example.com")
        mp = _unlock(self.client, 2)
        self.assertEqual(self.client.get("/api/v1/progress/modules/3/").status_code, 403)
        ex = self._execute(STRONG).json()
        ev = self.client.post(f"/api/v1/assessments/simulations/{ex['id']}/evaluate/", {}, format="json").json()
        self.assertGreaterEqual(ev["final_score"], 70, ev)
        self.assertTrue(ev["passed"], ev)
        self.assertEqual(len(ev["criterion_results"]), 10)
        mp.refresh_from_db()
        mp.completed_steps = list(dict.fromkeys([*(mp.completed_steps or []), *STEP_KEYS[:-1]]))
        mp.save(update_fields=["completed_steps"])
        ProgressionService.complete_module(mp.enrollment.student, 2)
        self.assertEqual(self.client.get("/api/v1/progress/modules/3/").status_code, 200)

    def test_legacy_landing_audit_preserved(self):
        _register(self.client, "m02g@example.com")
        res = self.client.get("/api/v1/simulators/landing-page/audits/")
        self.assertEqual(res.status_code, 200)
