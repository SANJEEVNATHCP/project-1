"""TagLab Simulator tests. Simulated educational data only.

Imported from tests.py so Django's test*.py discovery finds these classes
(taglab_tests.py alone would not match the discovery pattern).
"""
import copy

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase
from rest_framework.test import APITestCase

from apps.simulators.taglab_engine import (
    SCENARIO, canonical_events, preview_container, score_container,
)
from apps.simulators.taglab_tasks import (
    TASKS, TOTAL_XP, broken_container, grade_task, public_tasks,
    solution_container,
)

__all__ = ["TagLabEngineTests", "TagLabConsentAndCriticalTests",
           "TagLabRubricTests", "TagLabTaskTests", "TagLabApiTests"]


def fired_names(entry):
    return [f["name"] for f in entry["tags_fired"]]


def entries_of(result, event_type):
    return [e for e in result["timeline"] if e["event"]["type"] == event_type]


class TagLabEngineTests(SimpleTestCase):
    def test_lifecycle_order_and_bare_page_view_expansion(self):
        result = preview_container(solution_container(), [
            {"type": "page_view", "page": "home", "path": "/"}])
        self.assertEqual([e["event"]["type"] for e in result["timeline"]],
                         ["consent_init", "init", "page_view", "dom_ready",
                          "window_loaded"])
        init = entries_of(result, "init")[0]
        self.assertIn("Google - GA4 Config", fired_names(init))
        # Shuffled consecutive lifecycle events are reordered.
        shuffled = preview_container(solution_container(), [
            {"type": "window_loaded", "page": "home", "path": "/"},
            {"type": "page_view", "page": "home", "path": "/"},
            {"type": "consent_init", "page": "home", "path": "/"},
            {"type": "dom_ready", "page": "home", "path": "/"},
            {"type": "init", "page": "home", "path": "/"}])
        self.assertEqual([e["event"]["type"] for e in shuffled["timeline"]],
                         ["consent_init", "init", "page_view", "dom_ready",
                          "window_loaded"])

    def test_trigger_conditions_and_exception_beats_firing(self):
        container = solution_container()
        # Exception: never fire the WhatsApp tag from the blog page.
        container["triggers"].append(
            {"id": "trg-exc", "name": "PV - Blog Exception",
             "type": "click_links",
             "conditions": [{"variable": "Page Path", "operator": "contains",
                             "value": "/blog"}]})
        for tag in container["tags"]:
            if tag["id"] == "tag-whatsapp":
                tag["exception_triggers"] = ["trg-exc"]
        wa_click = {"type": "click_links", "click": {
            "text": "Chat", "url": "https://wa.me/919876500000",
            "classes": "whatsapp-btn", "id": "wa"}}
        result = preview_container(container, [
            {**wa_click, "page": "home", "path": "/"},
            {**wa_click, "page": "blog", "path": "/blog/kurti-care-guide"},
            {"type": "click_links", "page": "home", "path": "/",
             "click": {"text": "Kurtis", "url": "https://x.test/kurtis",
                       "classes": "nav-link", "id": "n"}}])
        fired = [e for e in result["timeline"]
                 if "GA4 - WhatsApp Click" in fired_names(e)]
        self.assertEqual(len(fired), 1)
        self.assertEqual(fired[0]["event"]["path"], "/")
        blog_entry = result["timeline"][1]
        reason = [n["reason"] for n in blog_entry["tags_not_fired"]
                  if n["name"] == "GA4 - WhatsApp Click"][0]
        self.assertTrue(reason.startswith("exception_trigger"))

    def test_variable_resolution_merged_model_dot_notation(self):
        container = solution_container()
        container["variables"] += [
            {"id": "v-lookup", "name": "Lookup - Page Group", "type": "lookup",
             "input_variable": "Page Path",
             "rows": [{"input": "/thank-you", "output": "checkout"}],
             "default": "other"},
            {"id": "v-url", "name": "URL - utm_campaign", "type": "url",
             "key": "utm_campaign", "default": "(none)"},
        ]
        result = preview_container(container, [
            {"type": "custom_event", "page": "thank_you", "path": "/thank-you",
             "url": "https://kavya-clothing.example.test/thank-you"
                    "?utm_campaign=festive",
             "data": {"event": "purchase",
                      "ecommerce": {"transaction_id": "ORD-9", "value": 1499,
                                    "currency": "INR"}}},
            {"type": "page_view", "page": "home", "path": "/"}])
        purchase = result["timeline"][0]
        ads = [f for f in purchase["tags_fired"]
               if f["type"] == "ads_conversion"][0]
        self.assertEqual(ads["resolved_fields"]["transaction_id"], "ORD-9")
        self.assertEqual(ads["resolved_fields"]["value"], 1499)
        self.assertEqual(purchase["variables"]["Lookup - Page Group"],
                         "checkout")
        self.assertEqual(purchase["variables"]["URL - utm_campaign"],
                         "festive")
        # Merged model: ecommerce persists into the next page's events.
        later = result["timeline"][-1]
        self.assertEqual(later["data_model"]["ecommerce"]["transaction_id"],
                         "ORD-9")
        self.assertEqual(
            later["variables"]["DLV - ecommerce.transaction_id"], "ORD-9")

    def test_undefined_variable_warns_and_resolves_null(self):
        container = solution_container()
        for tag in container["tags"]:
            if tag["id"] == "tag-purchase":
                tag["fields"]["parameters"]["coupon"] = "{{DLV - coupon}}"
        result = preview_container(container, canonical_events())
        self.assertTrue(any(w.startswith("undefined_variable")
                            for w in result["warnings"]))
        purchase = [e for e in result["timeline"]
                    if e["event_name"] == "purchase"][0]
        ga4 = [f for f in purchase["tags_fired"]
               if f["name"] == "GA4 - Purchase"][0]
        self.assertIsNone(ga4["resolved_fields"]["parameters"]["coupon"])

    def test_custom_event_name_is_case_sensitive(self):
        container = solution_container()
        for trigger in container["triggers"]:
            if trigger["id"] == "trg-purchase":
                trigger["event_name"] = "Purchase"
        result = preview_container(container, canonical_events())
        purchase = [e for e in result["timeline"]
                    if e["event_name"] == "purchase"][0]
        self.assertEqual(purchase["tags_fired"], [])

    def test_paused_tag_never_fires(self):
        container = solution_container()
        for tag in container["tags"]:
            if tag["id"] == "tag-ads":
                tag["paused"] = True
        result = preview_container(container, canonical_events())
        self.assertFalse(any(f["type"] == "ads_conversion"
                             for e in result["timeline"]
                             for f in e["tags_fired"]))


class TagLabConsentAndCriticalTests(SimpleTestCase):
    def test_consent_basic_blocks_ads_and_ga4(self):
        container = solution_container()
        container["consent"]["mode"] = "basic"  # defaults already denied
        result = preview_container(container, canonical_events(9))
        before_accept = result["timeline"][:6]  # up to WhatsApp click
        self.assertFalse(any(f["type"] in ("google_tag", "ga4_event",
                                           "ads_conversion")
                             for e in before_accept
                             for f in e["tags_fired"]))
        reasons = [n["reason"] for e in before_accept
                   for n in e["tags_not_fired"]]
        self.assertTrue(any(r.startswith("consent_denied") for r in reasons))
        purchase = [e for e in result["timeline"]
                    if e["event_name"] == "purchase"][0]
        self.assertIn("Ads - Purchase Conversion", fired_names(purchase))

    def test_consent_advanced_fires_modelled_with_warning(self):
        container = solution_container()  # denied defaults, advanced mode
        result = preview_container(container, canonical_events(9))
        init = entries_of(result, "init")[0]
        google = [f for f in init["tags_fired"]
                  if f["type"] == "google_tag"][0]
        self.assertTrue(google["modelled"])
        self.assertTrue(any(w.startswith("consent_modelled")
                            for w in result["warnings"]))
        self.assertEqual(result["critical_failures"], [])

    def test_duplicate_purchase_conversion_is_critical(self):
        container = solution_container()
        duplicate = copy.deepcopy(
            [t for t in container["tags"] if t["id"] == "tag-ads"][0])
        duplicate["id"] = "tag-ads-2"
        duplicate["name"] = "Ads - Purchase (copy)"
        container["tags"].append(duplicate)
        result = preview_container(container, canonical_events())
        self.assertIn("duplicate_purchase_conversion",
                      result["critical_failures"])

    def test_conversion_on_all_pages_and_missing_linker_critical(self):
        container = solution_container()
        container["tags"] = [t for t in container["tags"]
                             if t["type"] != "conversion_linker"]
        for tag in container["tags"]:
            if tag["id"] == "tag-ads":
                tag["firing_triggers"] = ["trg-page-view"]
        result = preview_container(container, canonical_events())
        self.assertIn("conversion_on_all_pages", result["critical_failures"])
        self.assertIn("missing_conversion_linker", result["critical_failures"])

    def test_pii_and_custom_html_script_are_critical(self):
        result = preview_container(broken_container(), canonical_events())
        for code in ("pii_in_parameters", "custom_html_script",
                     "duplicate_google_tag", "conversion_on_all_pages",
                     "missing_conversion_linker"):
            self.assertIn(code, result["critical_failures"])
        # The business wa.me link_url is not user PII.
        clean = preview_container(solution_container(), canonical_events())
        self.assertNotIn("pii_in_parameters", clean["critical_failures"])

    def test_publish_without_preview_independent_is_critical(self):
        container = solution_container(mode="independent")
        container["previewed"] = False
        result = preview_container(container, canonical_events())
        self.assertIn("publish_without_preview", result["critical_failures"])
        guided = solution_container(mode="guided")
        guided["previewed"] = False
        self.assertNotIn("publish_without_preview",
                         preview_container(guided, canonical_events())
                         ["critical_failures"])


class TagLabRubricTests(SimpleTestCase):
    def test_rubric_areas_sum_to_100_and_solution_mastery(self):
        result = score_container(solution_container(mode="independent"))
        rubric = result["rubric"]
        self.assertEqual(
            {k: result["rubric_max"][k] for k in
             ("tag", "trigger", "variables", "preview", "publish",
              "consent_safety")},
            {"tag": 20, "trigger": 25, "variables": 20, "preview": 15,
             "publish": 10, "consent_safety": 10})
        self.assertEqual(sum(rubric[k] for k in
                             ("tag", "trigger", "variables", "preview",
                              "publish", "consent_safety")),
                         rubric["total"])
        self.assertGreaterEqual(rubric["total"], 85)
        self.assertTrue(result["mastery"])
        self.assertEqual(result["critical_failures"], [])

    def test_broken_container_scores_low_without_mastery(self):
        result = score_container(broken_container())
        self.assertLess(result["rubric"]["total"], 70)
        self.assertFalse(result["mastery"])
        self.assertTrue(result["feedback"])

    def test_scenario_contract_fields(self):
        self.assertEqual(SCENARIO["container_id"], "GTM-TAGLAB1")
        self.assertEqual(SCENARIO["ga4_id"], "G-TAGLAB123")
        self.assertEqual(SCENARIO["ads_id"], "AW-123456789")
        self.assertEqual(SCENARIO["aov"], 1499)
        self.assertTrue(SCENARIO["brand"] and SCENARIO["conversion_label"])
        self.assertTrue(SCENARIO["pages"])
        self.assertIn("Click URL", SCENARIO["builtin_variable_names"])
        self.assertEqual(SCENARIO["tag_type_ids"],
                         ["google_tag", "ga4_event", "ads_conversion",
                          "conversion_linker", "remarketing", "custom_html"])
        self.assertEqual(len(SCENARIO["trigger_type_ids"]), 12)


class TagLabTaskTests(SimpleTestCase):
    def test_ten_tasks_xp_sequence_870(self):
        self.assertEqual([t["id"] for t in TASKS], list(range(1, 11)))
        self.assertEqual([t["xp"] for t in TASKS],
                         [50, 60, 60, 80, 70, 100, 100, 120, 80, 150])
        self.assertEqual(TOTAL_XP, 870)
        for task in TASKS:
            self.assertTrue(task["brief"] and task["objective"])
            self.assertGreaterEqual(len(task["criteria"]), 4)
            self.assertIn("starter_container", task)

    def test_correct_solution_passes_every_task(self):
        for task_id in range(1, 11):
            container = solution_container(
                mode="independent" if task_id == 10 else "guided")
            report = grade_task(task_id, container)
            self.assertTrue(report["passed"],
                            f"task {task_id}: "
                            f"{[c for c in report['criteria'] if not c['met']]} "
                            f"{report['critical_failures']}")
            self.assertEqual(report["score"], 100)
            self.assertEqual(report["xp_earned"], report["xp"])
            self.assertTrue(all(c["met"] for c in report["criteria"]))

    def test_broken_container_fails_task_8(self):
        report = grade_task(8, broken_container())
        self.assertFalse(report["passed"])
        self.assertEqual(report["xp_earned"], 0)
        self.assertTrue(report["critical_failures"])
        failed = [c for c in report["criteria"] if not c["met"]]
        self.assertTrue(failed)
        self.assertTrue(all(c["feedback"] for c in failed))
        # The seeded starter for task 8 is that same broken container.
        self.assertEqual(TASKS[7]["starter_container"], broken_container())

    def test_task_10_needs_independent_and_85(self):
        guided = grade_task(10, solution_container(mode="guided"))
        self.assertFalse(guided["passed"])
        self.assertIsNone(grade_task(99, solution_container()))

    def test_public_tasks_status_locking(self):
        listing = public_tasks()
        self.assertEqual(listing["total_xp"], 870)
        self.assertEqual(listing["tasks"][0]["status"], "available")
        self.assertEqual(listing["tasks"][1]["status"], "locked")
        listing = public_tasks({1: {"passed": True, "best_score": 100,
                                    "attempts": 1, "xp": 50}})
        self.assertEqual(listing["tasks"][0]["status"], "passed")
        self.assertEqual(listing["tasks"][1]["status"], "available")
        self.assertEqual(listing["xp_earned"], 50)


class TagLabApiTests(APITestCase):
    def setUp(self):
        user = get_user_model().objects.create_user(
            username="taglab", email="taglab@test.com", password="x")
        self.client.force_authenticate(user)

    def test_scenario_preview_submit_endpoints(self):
        scenario = self.client.get("/api/v1/simulators/taglab/scenario/")
        self.assertEqual(scenario.status_code, 200)
        self.assertEqual(scenario.data["container_id"], "GTM-TAGLAB1")
        container = solution_container(mode="independent")
        preview = self.client.post(
            "/api/v1/simulators/taglab/preview/",
            {"container": container, "events": canonical_events()},
            format="json")
        self.assertEqual(preview.status_code, 200)
        self.assertTrue(preview.data["timeline"])
        first = preview.data["timeline"][0]
        for key in ("event", "tags_fired", "tags_not_fired", "variables",
                    "data_model", "consent_state"):
            self.assertIn(key, first)
        submit = self.client.post(
            "/api/v1/simulators/taglab/submit/",
            {"container": container, "events": canonical_events(),
             "idempotency_key": "taglab-test-1"}, format="json")
        self.assertEqual(submit.status_code, 200)
        self.assertTrue(submit.data["mastery"])
        self.assertEqual(submit.data["rubric"]["total"],
                         sum(submit.data["rubric"][k] for k in
                             ("tag", "trigger", "variables", "preview",
                              "publish", "consent_safety")))
        again = self.client.post(
            "/api/v1/simulators/taglab/submit/",
            {"container": container, "events": canonical_events(),
             "idempotency_key": "taglab-test-1"}, format="json")
        self.assertTrue(again.data["duplicate"])

    def test_task_list_grade_unlock_and_progress(self):
        listing = self.client.get("/api/v1/simulators/taglab/tasks/")
        self.assertEqual(listing.status_code, 200)
        self.assertEqual(len(listing.data["tasks"]), 10)
        self.assertEqual(listing.data["total_xp"], 870)
        self.assertEqual(listing.data["tasks"][0]["status"], "available")
        self.assertEqual(listing.data["tasks"][1]["status"], "locked")
        locked = self.client.post(
            "/api/v1/simulators/taglab/tasks/grade/",
            {"task_id": 2, "container": solution_container(), "events": []},
            format="json")
        self.assertEqual(locked.status_code, 403)
        graded = self.client.post(
            "/api/v1/simulators/taglab/tasks/grade/",
            {"task_id": 1, "container": solution_container(), "events": [],
             "attempt_id": "t1-a"}, format="json")
        self.assertEqual(graded.status_code, 200)
        self.assertTrue(graded.data["passed"])
        self.assertEqual(graded.data["xp_earned"], 50)
        self.assertEqual(graded.data["next_task_id"], 2)
        for criterion in graded.data["criteria"]:
            for key in ("label", "target", "achieved", "met", "feedback"):
                self.assertIn(key, criterion)
        graded2 = self.client.post(
            "/api/v1/simulators/taglab/tasks/grade/",
            {"task_id": 2, "container": solution_container(), "events": [],
             "attempt_id": "t2-a"}, format="json")
        self.assertTrue(graded2.data["passed"])
        listing = self.client.get("/api/v1/simulators/taglab/tasks/")
        self.assertEqual(listing.data["passed_count"], 2)
        self.assertEqual(listing.data["xp_earned"], 50 + 60)
        self.assertEqual(listing.data["tasks"][2]["status"], "available")
        bad = self.client.post("/api/v1/simulators/taglab/tasks/grade/",
                               {"task_id": 99, "container": {}}, format="json")
        self.assertEqual(bad.status_code, 400)
