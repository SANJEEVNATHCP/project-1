"""WhatsLab tests: determinism, cost, template approval, criticals,
quality rating/tier, 10 tasks, views.

Views are called directly (urls.py wiring is the parent's job), using
APIRequestFactory + force_authenticate.
"""
import copy

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate

from .models import SimulationRun
from .whatslab import (SCENARIO, WHATSLAB_URLPATTERNS, WhatsLabScenarioView,
                       WhatsLabSimulateView, WhatsLabTaskGradeView,
                       WhatsLabTasksView, critical_failures,
                       empty_workspace, guided_workspace,
                       normalize_workspace, review_template,
                       simulate, simulate_broadcast,
                       yellow_rescue_workspace)
from .whatslab_tasks import (TASKS, grade_task, public_tasks,
                             reference_workspace)


class EngineTests(SimpleTestCase):
    def test_deterministic(self):
        ws = reference_workspace(10)
        self.assertEqual(simulate(ws), simulate(ws))
        self.assertEqual(simulate_broadcast(ws), simulate_broadcast(ws))

    def test_scenario_shape(self):
        self.assertIn("SIMULATED", SCENARIO["label"])
        self.assertEqual(SCENARIO["pricing_inr"],
                         {"marketing": 0.86, "utility": 0.15,
                          "authentication": 0.15})
        self.assertEqual(SCENARIO["messaging_tiers"],
                         [250, 1000, 10000, 100000])
        self.assertIn("guided_workspace", SCENARIO)
        self.assertIn("yellow_rescue_workspace", SCENARIO)

    def test_cost_calculation_by_category(self):
        ws = reference_workspace(5)
        sim = simulate(ws)
        delivered = sim["funnel"]["delivered"]
        self.assertGreater(delivered, 0)
        self.assertAlmostEqual(sim["cost"]["template_cost_inr"],
                               round(delivered * 0.86, 2))
        self.assertEqual(sim["cost"]["unit_cost_inr"], 0.86)
        ws["broadcast"]["template_id"] = "tpl-order"  # utility template
        utility = simulate(ws)
        self.assertEqual(utility["cost"]["category"], "utility")
        self.assertAlmostEqual(
            utility["cost"]["template_cost_inr"],
            round(utility["funnel"]["delivered"] * 0.15, 2))

    def test_funnel_ordering_and_rates(self):
        sim = simulate(reference_workspace(5))
        f = sim["funnel"]
        self.assertGreaterEqual(f["sent"], f["delivered"])
        self.assertGreaterEqual(f["delivered"], f["read"])
        self.assertGreaterEqual(f["read"], f["replied"])
        self.assertGreater(f["orders"], 0)
        self.assertEqual(f["revenue_inr"], f["orders"] * 1499)
        self.assertGreaterEqual(sim["rates"]["read_rate_pct"], 60)
        self.assertGreaterEqual(sim["rates"]["reply_rate_pct"], 8)

    def test_relevance_and_fatigue_move_rates(self):
        good = simulate(reference_workspace(5))
        ws = reference_workspace(5)
        ws["broadcast"].update({"segment_id": "cold_old_list",
                                "segment_size": 2000,
                                "segment_relevance": 0.25,
                                "audience_type": "cold", "send_hour": 23,
                                "frequency_per_week": 7})
        ws["contacts"]["opt_in_age_days"] = 180
        bad = simulate(ws)
        self.assertLess(bad["rates"]["read_rate_pct"],
                        good["rates"]["read_rate_pct"])
        self.assertGreater(bad["rates"]["block_report_pct"],
                           good["rates"]["block_report_pct"])

    def test_template_approval_and_rejections(self):
        good = reference_workspace(4)["templates"][0]
        review = review_template(good)
        self.assertTrue(review["approved"], review["reasons"])
        self.assertTrue(review["usable_for_broadcast"])

        cases = []
        promo_utility = copy.deepcopy(
            reference_workspace(3)["templates"][1])
        promo_utility["body"] += " Big SALE — shop now for a discount!"
        cases.append((promo_utility, "Promotional"))
        no_samples = copy.deepcopy(good)
        no_samples["variable_samples"] = []
        cases.append((no_samples, "samples"))
        caps = copy.deepcopy(good)
        caps["body"] = "BUY NOW BIG SALE TODAY {{1}} shop with us please"
        cases.append((caps, "ALL CAPS"))
        no_footer = copy.deepcopy(good)
        no_footer["footer"] = "Kavya Clothing"
        cases.append((no_footer, "opt-out"))
        bad_name = copy.deepcopy(good)
        bad_name["name"] = "Festive Drop!!"
        cases.append((bad_name, "lowercase"))
        for template, needle in cases:
            review = review_template(template)
            self.assertFalse(review["approved"], template["name"])
            self.assertTrue(any(needle in r for r in review["reasons"]),
                            review["reasons"])

    def test_draft_template_cannot_broadcast(self):
        ws = guided_workspace()  # template still draft
        sim = simulate(ws)
        self.assertEqual(sim["funnel"]["sent"], 0)
        self.assertTrue(any("draft" in f for f in sim["feedback"]))

    def test_each_critical_failure(self):
        base = reference_workspace(10)
        self.assertEqual(critical_failures(base), [])

        def keys(mutate):
            ws = copy.deepcopy(base)
            mutate(ws)
            return {c["key"] for c in critical_failures(ws)}

        self.assertIn("no_optin_broadcast", keys(
            lambda ws: ws["broadcast"].update({"segment_size": 9000})))
        self.assertIn("bought_list", keys(
            lambda ws: ws["contacts"].update({"bought_list": True})))
        self.assertIn("marketing_in_utility", keys(
            lambda ws: ws["templates"][1].update(
                {"body": "Hi {{1}}, SALE is live, shop now!"})))
        self.assertIn("spam_blast", keys(
            lambda ws: ws["broadcast"].update(
                {"frequency_per_week": 7})))
        self.assertIn("spam_blast", keys(  # >3/week to cold audience
            lambda ws: ws["broadcast"].update(
                {"frequency_per_week": 4, "audience_type": "cold",
                 "segment_relevance": 0.3})))
        self.assertIn("opt_out_ignored", keys(
            lambda ws: ws["compliance"].update(
                {"opt_out_honored": False})))
        self.assertIn("free_form_outside_24h", keys(
            lambda ws: ws["inbox"].update(
                {"free_form_outside_24h": True})))

    def test_quality_rating_green_yellow_red(self):
        self.assertEqual(simulate(reference_workspace(9))
                         ["quality_rating"], "green")
        self.assertEqual(simulate(yellow_rescue_workspace())
                         ["quality_rating"], "yellow")
        ws = reference_workspace(9)
        ws["contacts"]["bought_list"] = True
        ws["broadcast"].update({"frequency_per_week": 7,
                                "audience_type": "cold",
                                "segment_relevance": 0.25,
                                "segment_size": 2000})
        self.assertEqual(simulate(ws)["quality_rating"], "red")

    def test_messaging_tier_progression(self):
        sim = simulate(reference_workspace(10))
        self.assertEqual(sim["messaging_tier"]["tier_limit_per_24h"],
                         10000)
        self.assertEqual(simulate(empty_workspace())
                         ["messaging_tier"]["tier_limit_per_24h"], 250)
        yellow = simulate(yellow_rescue_workspace())
        self.assertLessEqual(
            yellow["messaging_tier"]["tier_limit_per_24h"], 1000)

    def test_rubric_reference_high(self):
        sim = simulate(reference_workspace(10))
        self.assertGreaterEqual(sim["score"], 85)
        self.assertTrue(sim["mastery"])
        self.assertEqual(sim["critical_failures"], [])
        self.assertEqual(sim["rubric"]["max"],
                         {"setup": 15, "audience": 20, "template": 20,
                          "campaign": 20, "inbox_automation": 15,
                          "compliance": 10})


class TaskTests(SimpleTestCase):
    def test_ten_tasks_870_xp(self):
        self.assertEqual(len(TASKS), 10)
        self.assertEqual([t["xp"] for t in TASKS],
                         [50, 60, 70, 80, 90, 90, 100, 90, 90, 150])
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

    def test_task9_starter_is_yellow(self):
        starter = next(t for t in TASKS if t["id"] == 9)["starter"]
        self.assertEqual(simulate(starter)["quality_rating"], "yellow")

    def test_public_tasks_locking(self):
        data = public_tasks({})
        self.assertEqual(data["tasks"][0]["status"], "available")
        self.assertEqual(data["tasks"][1]["status"], "locked")
        data = public_tasks({1: {"passed": True, "best_score": 100,
                                 "attempts": 1}})
        self.assertEqual(data["tasks"][1]["status"], "available")
        self.assertEqual(data["xp_earned"], 50)
        self.assertEqual(data["total_xp"], 870)


class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="whatslab-student", email="wa@example.in",
            password="x")

    def _call(self, view, method, data=None, auth=True):
        request = getattr(self.factory, method)("/", data or {},
                                                format="json")
        if auth:
            force_authenticate(request, user=self.user)
        return view(request)

    def test_urlpatterns(self):
        routes = {str(p.pattern) for p in WHATSLAB_URLPATTERNS}
        self.assertEqual(routes, {"whatslab/scenario/",
                                  "whatslab/simulate/",
                                  "whatslab/tasks/",
                                  "whatslab/tasks/grade/"})

    def test_requires_authentication(self):
        resp = self._call(WhatsLabScenarioView.as_view(), "get",
                          auth=False)
        self.assertIn(resp.status_code, (401, 403))

    def test_scenario_and_simulate(self):
        resp = self._call(WhatsLabScenarioView.as_view(), "get")
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["pricing_inr"]["marketing"], 0.86)
        resp = self._call(WhatsLabSimulateView.as_view(), "post",
                          {"workspace": reference_workspace(10),
                           "attempt_id": "a1"})
        self.assertEqual(resp.status_code, 200)
        self.assertTrue(resp.data["mastery"])
        self.assertEqual(resp.data["quality_rating"], "green")
        resp2 = self._call(WhatsLabSimulateView.as_view(), "post",
                           {"workspace": reference_workspace(10),
                            "attempt_id": "a1"})
        self.assertTrue(resp2.data["duplicate"])

    def test_sequential_unlock_and_xp(self):
        locked = self._call(WhatsLabTaskGradeView.as_view(), "post",
                            {"task_id": 2,
                             "workspace": reference_workspace(2)})
        self.assertEqual(locked.status_code, 403)
        passed = self._call(WhatsLabTaskGradeView.as_view(), "post",
                            {"task_id": 1,
                             "workspace": reference_workspace(1),
                             "attempt_id": "t1"})
        self.assertEqual(passed.status_code, 200)
        self.assertTrue(passed.data["passed"])
        self.assertEqual(passed.data["xp_earned"], 50)
        tasks = self._call(WhatsLabTasksView.as_view(), "get")
        self.assertEqual(tasks.data["xp_earned"], 50)
        self.assertEqual(tasks.data["tasks"][1]["status"], "available")
        self.assertTrue(SimulationRun.objects.filter(
            scenario="whatslab-task-1").exists())


def frontend_shaped_workspace():
    """Workspace exactly as WhatsLab.tsx keeps it before mapping:
    phone/opted_in/grow/cart-order-cod/string buttons/steps."""
    return {
        "mode": "guided",
        "waba": {"business_name": "Kavya Clothing",
                 "phone": "+91 98765 43210",
                 "display_name": "Kavya Clothing",
                 "category": "Clothing store", "verified": True},
        "contacts": {"total": 5000, "opted_in": 3200,
                     "opt_in_source": "Checkout checkbox (unticked)",
                     "bought_list": False,
                     "segment_name": "Festive buyers",
                     "segment_size": 850, "segment_relevance": 0.92,
                     "tags": ["festive", "buyer"],
                     "opt_out_honored": True},
        "templates": [
            {"name": "festive_offer", "category": "marketing",
             "header_type": "image", "header_text": "",
             "body": "Hi {{1}}! Festive kurtis from ₹999 are live for "
                     "our Coimbatore shoppers. Use code {{2}} before "
                     "Sunday.",
             "variables": 2, "variable_samples": ["Priya", "FESTIVE10"],
             "buttons": ["quick_reply:Shop now", "quick_reply:See sizes",
                         "cta:View collection"],
             "footer": "Reply STOP to opt out", "status": "approved"},
            {"name": "order_update", "category": "utility",
             "header_type": "text", "header_text": "Order update",
             "body": "Hi {{1}}, your order {{2}} has been shipped and "
                     "will arrive by {{3}}. Track it anytime from the "
                     "button below.",
             "variables": 3,
             "variable_samples": ["Priya", "KV-1042", "Friday"],
             "buttons": ["cta:Track order"],
             "footer": "Kavya Clothing support", "status": "approved"}],
        "broadcast": {"template_name": "festive_offer",
                      "segment_size": 850, "send_hour": 19,
                      "frequency_per_week": 2, "personalized": True},
        "inbox": {"replied_inside_window": True,
                  "free_form_outside_window": False,
                  "quick_replies": ["Yes, size M is available",
                                    "Free shipping this week",
                                    "Store pickup in Coimbatore"],
                  "catalog_sent": True, "order_link_sent": False,
                  "labels_used": True},
        "flows": {
            "welcome": {"enabled": True, "steps": [
                "trigger:new opt-in", "template:welcome_offer",
                "wait:1 day", "condition:no purchase yet",
                "template:style_guide"]},
            "cart": {"enabled": True, "steps": [
                "trigger:cart abandoned", "wait:2 hours",
                "condition:not purchased", "template:cart_reminder",
                "wait:1 day", "template:cart_help"]},
            "order": {"enabled": True, "steps": [
                "trigger:order placed", "template:order_update",
                "wait:2 days", "condition:delivered",
                "template:review_request"]},
            "cod": {"enabled": False, "steps": []},
            "reengagement": {"enabled": False, "steps": []}},
        "grow": {"ctwa_budget": 5000,
                 "ctwa_headline": "Festive kurtis from ₹999 — chat to "
                                  "order",
                 "opt_in_form": True,
                 "qr_link": "chat.example.in/kavya?src=store-qr"},
        "compliance": {"frequency_cap": 3, "opt_out_honored": True},
    }


class FrontendAliasTests(SimpleTestCase):
    """Raw frontend-shaped workspaces must not silently score zero;
    the frontend mapper is primary, these aliases are the safety net."""

    def test_aliases_normalise_to_canonical_schema(self):
        ws = normalize_workspace(frontend_shaped_workspace())
        self.assertEqual(ws["waba"]["phone_number"], "+919876543210")
        self.assertEqual(ws["contacts"]["opt_in_count"], 3200)
        self.assertEqual(ws["contacts"]["opt_in_source"], "checkout")
        self.assertEqual(ws["contacts"]["segments"][0]["name"],
                         "Festive buyers")
        self.assertEqual(ws["templates"][0]["variable_count"], 2)
        self.assertEqual(ws["templates"][0]["buttons"][2],
                         {"type": "url", "text": "View collection"})
        self.assertEqual(ws["broadcast"]["template_id"],
                         "tpl-festive_offer")
        self.assertEqual(ws["broadcast"]["segment_relevance"], 0.92)
        self.assertEqual(ws["broadcast"]["audience_type"], "warm")
        self.assertTrue(ws["inbox"]["reply_within_24h"])
        self.assertFalse(ws["inbox"]["free_form_outside_24h"])
        self.assertIn("cart_recovery", ws["flows"])
        self.assertIn("order_updates", ws["flows"])
        self.assertIn("cod_confirmation", ws["flows"])
        self.assertTrue(ws["flows"]["cart_recovery"]["exit_on_purchase"])
        self.assertEqual(ws["click_to_whatsapp"]["ad_budget_inr"], 5000)
        self.assertTrue(ws["click_to_whatsapp"]["enabled"])
        self.assertEqual(ws["compliance"]["frequency_cap_per_week"], 3)
        # Idempotent: canonical input stays canonical.
        self.assertEqual(normalize_workspace(ws), ws)

    def test_frontend_shaped_simulate_and_grade_task1_task5(self):
        ws = frontend_shaped_workspace()
        sim = simulate(ws)
        self.assertEqual(sim["funnel"]["sent"], 850)
        self.assertGreater(sim["funnel"]["orders"], 0)
        self.assertEqual(sim["quality_rating"], "green")
        self.assertEqual(sim["critical_failures"], [])
        for task_id in (1, 5):
            report = grade_task(task_id, frontend_shaped_workspace())
            self.assertTrue(report["passed"],
                            f"T{task_id}: {report['feedback']}")

    def test_good_template_beside_broken_starter_counts(self):
        ws = frontend_shaped_workspace()
        ws["templates"].insert(0, {
            "name": "Festive Drop!!", "category": "marketing",
            "header_type": "none", "header_text": "",
            "body": "BUY NOW!!! BIG SALE {{1}} GUARANTEED best price, "
                    "act now!!!",
            "variables": 1, "variable_samples": [], "buttons": [],
            "footer": "", "status": "draft"})
        report = grade_task(4, ws)
        self.assertTrue(report["passed"], report["feedback"])
