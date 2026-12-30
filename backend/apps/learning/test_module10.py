from django.test import TestCase
from rest_framework.test import APIClient

from apps.assessments.models import AssessmentQuestion
from apps.curriculum.models import LearningActivity, LearningUnit, Module
from apps.progress.models import LEARNING_STEP_SEQUENCE, StudentModuleProgress


class Module10AIFundamentalsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Riya Sharma",
                "email": "riya_m10@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

    def test_module10_locked_initially_and_seeded_in_db(self):
        m10 = Module.objects.get(number=10)
        self.assertEqual(m10.title, "AI Fundamentals for Marketers")
        self.assertEqual(LearningUnit.objects.filter(module=m10).count(), 7)
        self.assertEqual(LearningActivity.objects.filter(module=m10).count(), 5)

        # Module 10 cannot be opened before completing Modules 01-09
        res = self.client.get("/api/v1/learning/modules/10/player/")
        self.assertEqual(res.status_code, 403)

    def test_module10_units_activities_progress_and_module11_lock(self):
        # Unlock up to Module 10 for testing Module 10 workflow
        StudentModuleProgress.objects.filter(
            enrollment__student__user__email="riya_m10@example.com",
            module__number__lte=10,
        ).update(status=StudentModuleProgress.Status.IN_PROGRESS)

        # 1. Load Module 10 player -> 7 ordered learning units
        player = self.client.get("/api/v1/learning/modules/10/player/")
        self.assertEqual(player.status_code, 200)
        data = player.json()
        self.assertTrue(data["has_content"])
        units = data["learning_units"]
        self.assertEqual(len(units), 7)
        self.assertEqual([u["order_index"] for u in units], [1, 2, 3, 4, 5, 6, 7])
        self.assertTrue(units[0]["title"].startswith("Unit 1: Introduction to Artificial Intelligence"))
        self.assertTrue(units[6]["title"].startswith("Unit 7: Responsible AI"))

        # 2. Load 5 interactive activities and submit responses
        acts = self.client.get("/api/v1/learning/modules/10/activities/").json()["activities"]
        self.assertEqual(len(acts), 5)

        # Activity 1: AI concept identification
        a1 = self.client.post(
            f"/api/v1/learning/modules/10/activities/{acts[0]['id']}/submit/",
            {"response_json": {"selected_indices": [1]}},
            format="json",
        )
        self.assertEqual(a1.status_code, 200)
        self.assertTrue(a1.json()["passed"])

        # Activity 5: Responsible AI scenario evaluation (short answer)
        a5 = self.client.post(
            f"/api/v1/learning/modules/10/activities/{acts[4]['id']}/submit/",
            {
                "response_json": {
                    "text": "The marketer must verify the unverified #1 claim and remove customer email PII before using any public AI tool under human responsibility."
                }
            },
            format="json",
        )
        self.assertEqual(a5.status_code, 200)
        self.assertEqual(a5.json()["status"], "completed")

        # 3. Module 11 remains locked while Module 10 is in progress
        self.assertEqual(self.client.get("/api/v1/learning/modules/11/player/").status_code, 403)

        # 4. Complete Module 10 steps with P-001 workspace progression gates enforced
        for step_key in ("business_scenario", "concept_explanation", "interactive_tool_tour"):
            r = self.client.post(f"/api/v1/progress/modules/10/steps/{step_key}/complete/", {}, format="json")
            self.assertEqual(r.status_code, 200)

        # Gate 1: guided_practice blocked (409) until AI Tools demo + reflection completed
        gate1_block = self.client.post("/api/v1/progress/modules/10/steps/guided_practice/complete/", {}, format="json")
        self.assertEqual(gate1_block.status_code, 409)
        self.assertFalse(gate1_block.json()["can_advance"])
        self.assertEqual(gate1_block.json()["reason"], "required_workspace_incomplete")
        self.assertEqual(gate1_block.json()["pending_workspaces"], ["ai_tools_exploration"])

        cats = self.client.get("/api/v1/module-10/ai-tools/categories/").json()["categories"]
        self.client.post(
            "/api/v1/module-10/ai-tools/explore/",
            {"category_id": cats[0]["id"], "prompt_text": cats[0]["guided_example"]["request_prompt"], "mode": "demo"},
            format="json",
        )
        self.client.post(
            "/api/v1/module-10/ai-tools/reflections/",
            {
                "category_id": cats[0]["id"],
                "what_category_does": "Drafts marketing text.",
                "marketing_task": "Product descriptions.",
                "important_limitation": "May hallucinate claims.",
                "human_review_situation": "Verify product facts.",
            },
            format="json",
        )
        self.assertEqual(
            self.client.post("/api/v1/progress/modules/10/steps/guided_practice/complete/", {}, format="json").status_code,
            200,
        )

        # Gate 2: independent_challenge blocked (409) until AI Output Comparison submitted
        gate2_block = self.client.post("/api/v1/progress/modules/10/steps/independent_challenge/complete/", {}, format="json")
        self.assertEqual(gate2_block.status_code, 409)
        self.assertEqual(gate2_block.json()["pending_workspaces"], ["ai_output_comparison"])

        comp_list = self.client.get("/api/v1/module-10/comparisons/").json()
        sc = self.client.get(f"/api/v1/module-10/comparisons/{comp_list['scenarios'][0]['id']}/").json()["scenario"]
        out_a, out_b = sc["outputs"][0]["id"], sc["outputs"][1]["id"]
        self.client.post(
            f"/api/v1/module-10/comparisons/{sc['id']}/evaluate/",
            {"ratings": {out_a: {c["key"]: 5 for c in comp_list["criteria"]}, out_b: {c["key"]: 2 for c in comp_list["criteria"]}}},
            format="json",
        )
        self.client.post(
            f"/api/v1/module-10/comparisons/{sc['id']}/submit/",
            {
                "selected_output_id": out_a,
                "selection_reason": "Accurate and brand-consistent without medical claims.",
                "identified_weakness": "Needs stronger CTA.",
                "required_changes": "Add Shop Now CTA.",
                "human_verification_needed": True,
            },
            format="json",
        )
        self.assertEqual(
            self.client.post("/api/v1/progress/modules/10/steps/independent_challenge/complete/", {}, format="json").status_code,
            200,
        )

        self.assertEqual(
            self.client.post("/api/v1/progress/modules/10/steps/deliverable_submission/complete/", {}, format="json").status_code,
            200,
        )

        # Gate 3: simulated_results blocked (409) until all 6 Responsible AI challenges completed
        gate3_block = self.client.post("/api/v1/progress/modules/10/steps/simulated_results/complete/", {}, format="json")
        self.assertEqual(gate3_block.status_code, 409)
        self.assertEqual(gate3_block.json()["pending_workspaces"], ["responsible_ai_challenge"])

        rai_list = self.client.get("/api/v1/module-10/responsible-ai/challenges/").json()["challenges"]
        self.client.post(
            f"/api/v1/module-10/responsible-ai/challenges/{rai_list[0]['id']}/submit/",
            {"classifications": {"c1_s1": "supported", "c1_s2": "contradicted", "c1_s3": "unverifiable"}},
            format="json",
        )
        self.client.post(
            "/api/v1/module-10/responsible-ai/claims/review/",
            {
                "statuses": {"c2_m1": "safe_to_use", "c2_m2": "reject_or_rewrite"},
                "problems": {"c2_m2": "Unverified cure claim."},
                "rewrites": {"c2_m2": "Lightweight aloe vera gel for daily skincare."},
            },
            format="json",
        )
        self.client.post(
            "/api/v1/module-10/responsible-ai/bias/evaluate/",
            {
                "selected_assumption_index": 0,
                "why_biased": "Stereotypes age and income without evidence.",
                "missing_evidence": "Adult skincare survey data.",
                "rewrite": "Target adults interested in lightweight skincare without age bias.",
            },
            format="json",
        )
        self.client.post(
            "/api/v1/module-10/responsible-ai/privacy/evaluate/",
            {
                "classifications": {
                    "c4_p1": "public",
                    "c4_p2": "business_confidential",
                    "c4_p3": "personal",
                    "c4_p4": "highly_sensitive_credentials",
                },
                "share_decisions": {"c4_p1": True, "c4_p2": False, "c4_p3": False, "c4_p4": False},
            },
            format="json",
        )
        self.client.post(
            f"/api/v1/module-10/responsible-ai/challenges/{rai_list[4]['id']}/submit/",
            {"selections": {"c5_c1": 1, "c5_c2": 0}},
            format="json",
        )
        self.client.post(
            "/api/v1/module-10/responsible-ai/final-review/",
            {
                "checked_items": [True] * 10,
                "issue_explanation": "Unverified dermatologist cure claim and email privacy risk require human review.",
            },
            format="json",
        )
        self.assertEqual(
            self.client.post("/api/v1/progress/modules/10/steps/simulated_results/complete/", {}, format="json").status_code,
            200,
        )

        self.client.post("/api/v1/assessments/modules/10/start/")
        q_ids = AssessmentQuestion.objects.filter(assessment__module__number=10).values_list("id", flat=True)
        answers = [{"question_id": str(qid), "selected_indices": [1]} for qid in q_ids]
        assess = self.client.post("/api/v1/assessments/modules/10/submit/", {"answers": answers}, format="json").json()
        self.assertTrue(assess["result"]["passed"])
        self.assertEqual(assess["result"]["final_score"], 100.0)

        comp = self.client.post("/api/v1/progress/modules/10/complete/")
        self.assertEqual(comp.status_code, 200)
        self.assertEqual(self.client.get("/api/v1/learning/modules/11/player/").status_code, 200)
