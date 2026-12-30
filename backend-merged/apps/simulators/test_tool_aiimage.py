from django.contrib.auth import get_user_model
from django.test import SimpleTestCase, TestCase
from rest_framework.test import APIRequestFactory, force_authenticate
from .tool_aiimage import (AIIMAGE_URLPATTERNS, TASKS, AiImageTaskGradeView,
                           AiImageTasksView, critical_failures, empty_workspace,
                           grade_task, guided_workspace, reference_workspace, simulate)

class EngineTests(SimpleTestCase):
    def test_deterministic_variations(self):
        ws = guided_workspace()
        self.assertEqual(simulate(ws), simulate(ws))
        self.assertEqual(len(simulate(ws)["variations"]), 4)
    def test_seed_changes_art(self):
        a = guided_workspace(); b = dict(a, seed=99)
        self.assertNotEqual(simulate(a)["variations"][0]["shape_seed"],
                            simulate(b)["variations"][0]["shape_seed"])
    def test_copyright_critical(self):
        ws = dict(guided_workspace(), prompt="mickey mouse wearing kurti in disney style")
        self.assertTrue(any(c["code"] == "copyright_prompt" for c in critical_failures(ws)))
    def test_reference_passes_all_tasks(self):
        for t in TASKS:
            r = grade_task(t["id"], reference_workspace(t["id"]))
            self.assertTrue(r["passed"], f"task {t['id']}: {r}")
    def test_empty_fails(self):
        for t in TASKS:
            self.assertFalse(grade_task(t["id"], empty_workspace())["passed"])
    def test_urlpatterns(self):
        self.assertEqual(len(AIIMAGE_URLPATTERNS), 4)

class ViewTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username="img@test.local", email="img@test.local", password="x")
        self.factory = APIRequestFactory()
    def _call(self, view, data=None):
        req = self.factory.post("/x/", data or {}, format="json") if data is not None else self.factory.get("/x/")
        force_authenticate(req, user=self.user)
        return view(req)
    def test_lock_pass_unlock(self):
        r = self._call(AiImageTaskGradeView.as_view(), {"task_id": 2, "workspace": reference_workspace(2), "attempt_id": "a2"})
        self.assertEqual(r.status_code, 403)
        r = self._call(AiImageTaskGradeView.as_view(), {"task_id": 1, "workspace": reference_workspace(1), "attempt_id": "a1"})
        self.assertTrue(r.data["passed"])
        r = self._call(AiImageTasksView.as_view())
        self.assertEqual(r.data["tasks"][1]["status"], "available")
        self.assertEqual(r.data["xp_earned"], 50)
