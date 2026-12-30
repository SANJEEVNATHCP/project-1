from django.test import TestCase
from rest_framework.test import APIClient

from apps.curriculum.models import Module
from apps.progress.models import LEARNING_STEP_SEQUENCE, StudentModuleProgress


class Module10AIToolsExplorationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Aarav Patel",
                "email": "aarav_ai@example.com",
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
                "full_name": "Diya Sen",
                "email": "diya_ai@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.other_client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg2['tokens']['access']}")

    def test_categories_catalogue_demo_mode_reflections_progress_and_isolation(self):
        # 1. All 6 categories load & demo mode is active without API key
        cats_res = self.client.get("/api/v1/module-10/ai-tools/categories/")
        self.assertEqual(cats_res.status_code, 200)
        cats_data = cats_res.json()
        self.assertEqual(len(cats_data["categories"]), 6)
        self.assertEqual(cats_data["fictional_business"]["brand"], "GreenLeaf Naturals")
        self.assertEqual(cats_data["provider_status"]["active_mode"], "demo")
        self.assertFalse(cats_data["provider_status"]["live_available"])

        # 2. Catalogue entries load and detail works
        cat_list = self.client.get("/api/v1/module-10/ai-tools/catalogue/")
        self.assertEqual(cat_list.status_code, 200)
        tools = cat_list.json()["tools"]
        self.assertGreaterEqual(len(tools), 12)
        first_tool = tools[0]
        tool_detail = self.client.get(f"/api/v1/module-10/ai-tools/catalogue/{first_tool['id']}/")
        self.assertEqual(tool_detail.status_code, 200)
        self.assertEqual(tool_detail.json()["tool"]["name"], first_tool["name"])
        self.assertIn("privacy_considerations", tool_detail.json()["tool"])

        # 3. Open category detail records opened_at
        cat0 = cats_data["categories"][0]
        detail = self.client.get(f"/api/v1/module-10/ai-tools/categories/{cat0['id']}/")
        self.assertEqual(detail.status_code, 200)
        self.assertGreaterEqual(len(detail.json()["category"]["tools"]), 2)

        # 4 & 5. Guided demo interaction returns clearly labeled output & identical inputs produce identical output
        prompt = cat0["guided_example"]["request_prompt"]
        ex1 = self.client.post(
            "/api/v1/module-10/ai-tools/explore/",
            {"category_id": cat0["id"], "prompt_text": prompt, "tool_id": first_tool["id"], "mode": "demo"},
            format="json",
        )
        ex2 = self.client.post(
            "/api/v1/module-10/ai-tools/explore/",
            {"category_id": cat0["id"], "prompt_text": prompt, "tool_id": first_tool["id"], "mode": "demo"},
            format="json",
        )
        self.assertEqual(ex1.status_code, 200)
        self.assertTrue(ex1.json()["is_demo_output"])
        self.assertEqual(ex1.json()["mode"], "demo")
        self.assertIn("Simulated Demo Output", ex1.json()["disclaimer"])
        self.assertEqual(ex1.json()["response_text"], ex2.json()["response_text"])

        # 11. Live mode rejected when no provider is configured
        live_try = self.client.post(
            "/api/v1/module-10/ai-tools/explore/",
            {"category_id": cat0["id"], "prompt_text": prompt, "mode": "live"},
            format="json",
        )
        self.assertEqual(live_try.status_code, 400)

        # 6 & 7. Submit reflection and edit own reflection
        ref1 = self.client.post(
            "/api/v1/module-10/ai-tools/reflections/",
            {
                "category_id": cat0["id"],
                "what_category_does": "Drafts product descriptions and captions from prompts.",
                "marketing_task": "Writing first drafts for GreenLeaf Naturals product pages.",
                "important_limitation": "Can hallucinate unverified ingredient claims.",
                "human_review_situation": "Always verify product ingredients and claims before publishing.",
            },
            format="json",
        )
        self.assertEqual(ref1.status_code, 200)
        self.assertEqual(ref1.json()["progress"]["reflections_submitted_count"], 1)

        # Edit reflection
        ref2 = self.client.post(
            "/api/v1/module-10/ai-tools/reflections/",
            {
                "category_id": cat0["id"],
                "what_category_does": "Drafts and rewrites marketing copy using LLMs.",
                "marketing_task": "Creating Aloe Vera Face Gel product descriptions.",
                "important_limitation": "May sound generic or invent clinical stats.",
                "human_review_situation": "Verify all claims and brand voice before publishing.",
            },
            format="json",
        )
        self.assertEqual(ref2.status_code, 200)
        self.assertEqual(ref2.json()["reflection"]["marketing_task"], "Creating Aloe Vera Face Gel product descriptions.")
        self.assertEqual(ref2.json()["progress"]["reflections_submitted_count"], 1)

        # 8. Other student cannot see Aarav's reflections or progress
        other_refs = self.other_client.get("/api/v1/module-10/ai-tools/reflections/").json()
        other_prog = self.other_client.get("/api/v1/module-10/ai-tools/progress/").json()
        self.assertEqual(len(other_refs["reflections"]), 0)
        self.assertEqual(other_prog["categories_opened_count"], 0)

        # 9. Aarav's workspace progress saved accurately
        prog = self.client.get("/api/v1/module-10/ai-tools/progress/").json()
        self.assertEqual(prog["total_categories"], 6)
        self.assertEqual(prog["categories_opened_count"], 1)
        self.assertEqual(prog["interactions_completed_count"], 1)
        self.assertEqual(prog["reflections_submitted_count"], 1)

    def test_workspace_does_not_auto_complete_module10_or_unlock_module11(self):
        StudentModuleProgress.objects.filter(
            enrollment__student__user__email="aarav_ai@example.com",
            module__number__lte=10,
        ).update(status=StudentModuleProgress.Status.IN_PROGRESS)

        cats = self.client.get("/api/v1/module-10/ai-tools/categories/").json()["categories"]
        for c in cats:
            self.client.post(
                "/api/v1/module-10/ai-tools/reflections/",
                {
                    "category_id": c["id"],
                    "what_category_does": "Assists marketers with this workflow.",
                    "marketing_task": "Supporting GreenLeaf Naturals marketing.",
                    "important_limitation": "Requires factual verification.",
                    "human_review_situation": "Final human approval before publishing.",
                },
                format="json",
            )

        # Module 10 is still in_progress and Module 11 remains locked!
        m10_prog = StudentModuleProgress.objects.get(
            enrollment__student__user__email="aarav_ai@example.com",
            module__number=10,
        )
        self.assertEqual(m10_prog.status, StudentModuleProgress.Status.IN_PROGRESS)
        self.assertEqual(self.client.get("/api/v1/learning/modules/11/player/").status_code, 403)
