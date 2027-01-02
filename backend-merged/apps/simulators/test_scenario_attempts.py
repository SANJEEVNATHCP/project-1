"""Scenario-attempt submit/grade tests (C1)."""
from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

from .models import SimulationRun
from .scenario_attempts import GRADED_TOOLS, meaningful_field_count
from .tool_brandlab import reference_workspace as brandlab_reference
from .tool_metalab import reference_workspace as metalab_reference

URL = "/api/v1/simulators/scenario-attempts/"


class ScenarioAttemptTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="student", password="test-pass-123")
        self.client = APIClient()
        self.client.force_authenticate(self.user)

    def post(self, **overrides):
        body = {"tool_id": "metalab", "attempt_id": "attempt-1",
                "mode": "actual", "brief": "Run a festive sale campaign.",
                "workspace": {}, "client_score": 100}
        body.update(overrides)
        return self.client.post(URL, body, format="json")

    def test_auth_required(self):
        anon = APIClient()
        response = anon.post(URL, {"tool_id": "metalab",
                                   "attempt_id": "anon-1",
                                   "workspace": {}}, format="json")
        self.assertIn(response.status_code, (401, 403))
        self.assertEqual(SimulationRun.objects.count(), 0)

    def test_zero_workspace_fails_and_is_saved_across_groups(self):
        # brandlab (pass 80), metalab, agentbuilder, certexam
        for tool_id in ("brandlab", "metalab", "agentbuilder", "certexam"):
            with self.subTest(tool_id=tool_id):
                response = self.post(tool_id=tool_id,
                                     attempt_id=f"zero-{tool_id}",
                                     workspace={})
                self.assertEqual(response.status_code, 200)
                data = response.json()
                self.assertEqual(data["score"], 0)
                self.assertFalse(data["passed"])
                self.assertTrue(data["saved"])
                self.assertEqual(data["graded_by"], "workspace-check")
                self.assertFalse(data["duplicate"])
                self.assertTrue(data["feedback"])
                run = SimulationRun.objects.get(
                    idempotency_key=f"scenario-attempt:{self.user.id}:"
                                    f"zero-{tool_id}")
                self.assertEqual(run.scenario,
                                 f"scenario-attempt-{tool_id}")
                self.assertEqual(run.result["score"], 0)
                self.assertFalse(run.result["passed"])
        # null workspace too
        response = self.post(tool_id="metalab", attempt_id="zero-null",
                             workspace=None)
        self.assertEqual(response.json()["score"], 0)
        self.assertFalse(response.json()["passed"])

    def test_zero_workspace_never_passes_for_any_graded_tool(self):
        self.assertEqual(len(GRADED_TOOLS), 29)
        for tool_id in sorted(GRADED_TOOLS):
            with self.subTest(tool_id=tool_id):
                response = self.post(tool_id=tool_id,
                                     attempt_id=f"zero-all-{tool_id}",
                                     workspace={})
                self.assertEqual(response.status_code, 200)
                self.assertEqual(response.json()["score"], 0)
                self.assertFalse(response.json()["passed"])
                self.assertEqual(response.json()["graded_by"],
                                 "workspace-check")

    def test_posterteach_is_teaching_only_400(self):
        response = self.post(tool_id="posterteach", attempt_id="poster-1",
                             workspace={"headline": "Festive Sale",
                                        "offer": "20% off",
                                        "cta": "Shop now"})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(SimulationRun.objects.count(), 0)

    def test_unknown_tool_400(self):
        response = self.post(tool_id="notatool", attempt_id="unknown-1")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(SimulationRun.objects.count(), 0)

    def test_good_metalab_workspace_passes_via_engine(self):
        response = self.post(tool_id="metalab", attempt_id="good-metalab",
                             workspace=metalab_reference())
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertGreaterEqual(data["score"], data["pass_score"])
        self.assertEqual(data["pass_score"], 80)
        self.assertTrue(data["passed"])
        self.assertEqual(data["graded_by"], "engine")
        self.assertEqual(data["critical_failures"], [])

    def test_good_brandlab_workspace_passes_at_80(self):
        response = self.post(tool_id="brandlab", attempt_id="good-brandlab",
                             workspace=brandlab_reference())
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data["pass_score"], 80)
        self.assertGreaterEqual(data["score"], 80)
        self.assertTrue(data["passed"])
        self.assertEqual(data["graded_by"], "engine")

    def test_duplicate_attempt_id_is_idempotent(self):
        first = self.post(tool_id="metalab", attempt_id="dup-1",
                          workspace=metalab_reference())
        second = self.post(tool_id="metalab", attempt_id="dup-1",
                           workspace={})  # even a worse resubmit
        self.assertEqual(first.status_code, 200)
        self.assertEqual(second.status_code, 200)
        self.assertFalse(first.json()["duplicate"])
        self.assertTrue(second.json()["duplicate"])
        self.assertEqual(second.json()["score"], first.json()["score"])
        self.assertEqual(second.json()["passed"], first.json()["passed"])
        self.assertEqual(
            SimulationRun.objects.filter(
                scenario="scenario-attempt-metalab").count(), 1)

    def test_weak_and_prefilled_workspaces_fail(self):
        # Prefilled identity defaults only: no real work.
        prefilled = {"name": "Kavya Clothing",
                     "business_name": "Kavya Clothing",
                     "city": "Coimbatore", "category": "clothing",
                     "mode": "actual"}
        self.assertLess(meaningful_field_count(prefilled), 3)
        response = self.post(tool_id="brandlab", attempt_id="weak-prefilled",
                             workspace=prefilled)
        data = response.json()
        self.assertEqual(data["score"], 0)
        self.assertFalse(data["passed"])
        self.assertEqual(data["graded_by"], "workspace-check")
        # One meaningful field is still too little.
        response = self.post(tool_id="metalab", attempt_id="weak-one-field",
                             workspace={"objective": "Sales"})
        data = response.json()
        self.assertEqual(data["score"], 0)
        self.assertFalse(data["passed"])
        self.assertEqual(data["graded_by"], "workspace-check")

    def test_bad_workspace_shape_never_500_and_is_saved(self):
        response = self.post(
            tool_id="metalab", attempt_id="bad-shape",
            workspace={"campaign": "not-a-dict", "adsets": 12345,
                       "ads": [{"headline": "Festive kurtis sale"}],
                       "budget": "lots"})
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("score", data)
        self.assertTrue(data["saved"])
        self.assertTrue(SimulationRun.objects.filter(
            idempotency_key=f"scenario-attempt:{self.user.id}:"
                            "bad-shape").exists())

    def test_client_score_is_not_trusted(self):
        response = self.post(tool_id="certexam", attempt_id="client-score",
                             workspace={}, client_score=100)
        self.assertEqual(response.json()["score"], 0)
        self.assertFalse(response.json()["passed"])

    def test_failed_resubmit_with_changed_work_regrades(self):
        first = self.post(tool_id="metalab", attempt_id="retry-1", workspace={})
        self.assertFalse(first.json()["passed"])
        second = self.post(tool_id="metalab", attempt_id="retry-1",
                           workspace=metalab_reference())
        data = second.json()
        self.assertFalse(data["duplicate"])
        self.assertTrue(data["resubmitted"])
        self.assertTrue(data["passed"], data)
        self.assertEqual(data["pass_score"], 80)
        # Same good workspace again is idempotent duplicate of the pass.
        third = self.post(tool_id="metalab", attempt_id="retry-1",
                          workspace=metalab_reference())
        self.assertTrue(third.json()["duplicate"])
        self.assertTrue(third.json()["passed"])
