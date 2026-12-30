"""Prompt Template Catalogue tests (Module 11, process 6/7)."""
from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_promptcatalogue import (
    BY_ID, PROMPTCATALOGUE_URLPATTERNS, SCENARIO, TEMPLATES, TOTAL_XP,
    PromptCatalogueTaskGradeView, PromptCatalogueTasksView,
    PromptCatalogueTemplatesView, PromptCatalogueUseView,
    fill_template, grade_task, public_tasks, reference_workspace,
    search_templates)

class CatalogueTests(SimpleTestCase):
    def test_templates_cover_modules(self):
        self.assertGreaterEqual(len(TEMPLATES), 30)
        self.assertEqual({t["module"] for t in TEMPLATES}, set(range(1, 19)))
        for t in TEMPLATES:
            self.assertTrue(t["variables"] and t["prompt"] and t["caution"])
            for v in t["variables"]:
                self.assertIn("{{" + v + "}}", t["prompt"])
    def test_search_and_filters(self):
        self.assertEqual(search_templates("RSA")[0]["id"], "rsa-builder")
        self.assertTrue(all(t["module"] == 6 for t in search_templates(module=6)))
        self.assertTrue(all(t["category"] == "SEO" for t in search_templates(category="SEO")))
        self.assertEqual(search_templates("zzzznope"), [])
    def test_fill_complete_and_missing(self):
        ok = fill_template("rsa-builder", {"product": "cotton kurtis",
            "keyword": "buy kurtis online", "offer": "20% off", "city": "Coimbatore"})
        self.assertEqual(ok["missing"], []); self.assertGreaterEqual(ok["quality"], 80)
        self.assertNotIn("{{", ok["filled_prompt"])
        bad = fill_template("rsa-builder", {"product": "kurtis"})
        self.assertTrue(bad["missing"]); self.assertLess(bad["quality"], 80)
    def test_safety_flags(self):
        r = fill_template("buyer-persona", {"brand": "Kavya", "product": "kurtis",
            "city": "Coimbatore", "price_range": "share my password"})
        self.assertTrue(r["flags"]); self.assertLessEqual(r["quality"], 40)
    def test_reference_passes_all_tasks(self):
        ws = reference_workspace()
        for tid in range(1, 6):
            rep = grade_task(tid, ws)
            self.assertTrue(rep["passed"], (tid, rep))
        self.assertEqual(TOTAL_XP, 280)
    def test_empty_fails(self):
        for tid in range(1, 6):
            self.assertFalse(grade_task(tid, {})["passed"])
    def test_public_tasks_locking(self):
        data = public_tasks({})
        self.assertEqual(data["tasks"][0]["status"], "available")
        self.assertEqual(data["tasks"][1]["status"], "locked")
        self.assertIn("SIMULATED", SCENARIO["label"])

class ViewTests(TestCase):
    def setUp(self):
        self.factory = APIRequestFactory()
        self.user = get_user_model().objects.create_user(
            username="catstudent", email="cat@example.com", password="x")
    def call(self, view, method, data=None, params=""):
        req = getattr(self.factory, method)("/x/" + params, data or {}, format="json")
        force_authenticate(req, user=self.user)
        return view.as_view()(req)
    def test_templates_and_use_views(self):
        r = self.call(PromptCatalogueTemplatesView, "get", params="?q=RSA")
        self.assertEqual(r.data["templates"][0]["id"], "rsa-builder")
        r = self.call(PromptCatalogueUseView, "post",
            {"template_id": "rsa-builder", "values": {"product": "cotton kurtis",
             "keyword": "buy kurtis online", "offer": "20% off", "city": "Coimbatore"}})
        self.assertEqual(r.status_code, 200); self.assertEqual(r.data["missing"], [])
    def test_grade_lock_pass_unlock(self):
        ws = reference_workspace()
        r = self.call(PromptCatalogueTaskGradeView, "post", {"task_id": 2, "workspace": ws})
        self.assertEqual(r.status_code, 403)
        r = self.call(PromptCatalogueTaskGradeView, "post",
                      {"task_id": 1, "workspace": ws, "attempt_id": "a1"})
        self.assertTrue(r.data["passed"])
        r = self.call(PromptCatalogueTasksView, "get")
        self.assertEqual(r.data["tasks"][1]["status"], "available")
        self.assertEqual(r.data["xp_earned"], 40)
    def test_urlpatterns(self):
        routes = [str(p.pattern) for p in PROMPTCATALOGUE_URLPATTERNS]
        self.assertTrue(any("promptcatalogue/tasks/grade" in r for r in routes))
