from django.test import TestCase
from rest_framework.test import APIClient

from apps.assessments.models import AssessmentQuestion
from apps.curriculum.models import LearningActivity, LearningObjective, LearningUnit, Module, Topic
from apps.progress.models import StudentModuleProgress


class Module11PromptEngineeringTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Aarav Patel",
                "email": "aarav_m11@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

    def test_module11_locked_initially_and_seeded_in_db(self):
        m11 = Module.objects.get(number=11)
        self.assertEqual(m11.title, "Prompt Engineering for Marketing")
        self.assertEqual(LearningUnit.objects.filter(module=m11).count(), 7)
        self.assertEqual(Topic.objects.filter(module=m11).count(), 7)
        self.assertEqual(LearningObjective.objects.filter(module=m11).count(), 7)
        self.assertEqual(LearningActivity.objects.filter(module=m11).count(), 6)
        self.assertEqual(AssessmentQuestion.objects.filter(assessment__module=m11).count(), 7)

        res = self.client.get("/api/v1/learning/modules/11/player/")
        self.assertEqual(res.status_code, 403)

    def test_module11_full_journey_activities_portfolio_remediation_and_module12_unlock(self):
        StudentModuleProgress.objects.filter(
            enrollment__student__user__email="aarav_m11@example.com",
            module__number__lte=11,
        ).update(status=StudentModuleProgress.Status.IN_PROGRESS)

        # 1. Load Module 11 player -> 7 ordered learning units
        player = self.client.get("/api/v1/learning/modules/11/player/")
        self.assertEqual(player.status_code, 200)
        units = player.json()["learning_units"]
        self.assertEqual(len(units), 7)
        self.assertEqual([u["order_index"] for u in units], [1, 2, 3, 4, 5, 6, 7])

        # 2. Complete steps 1-4; step 5 (independent_challenge) blocked until all 6 activities completed
        for step_key in ("business_scenario", "concept_explanation", "interactive_tool_tour", "guided_practice"):
            r = self.client.post(f"/api/v1/progress/modules/11/steps/{step_key}/complete/", {}, format="json")
            self.assertEqual(r.status_code, 200)

        act_gate = self.client.post("/api/v1/progress/modules/11/steps/independent_challenge/complete/", {}, format="json")
        self.assertEqual(act_gate.status_code, 409)
        self.assertEqual(act_gate.json()["pending_workspaces"], ["module11_activities"])

        # Complete all 6 practical activities
        acts = self.client.get("/api/v1/learning/modules/11/activities/").json()["activities"]
        self.assertEqual(len(acts), 6)
        responses = [
            {"selected_indices": [1]},
            {"text": "Role sets the persona, Task defines the action, Context supplies brand details, Constraints set limits, and Output Format defines the layout."},
            {
                "headline": "Zero-Shot Email Subject Prompt",
                "body": "Role: Email marketer. Task: Write a subject line for GreenLeaf Naturals Aloe Vera Face Gel. Constraints: Max 45 characters, friendly tone. Get started with clear subject + preview.",
            },
            {"selected_indices": [0]},
            {
                "headline": "Structured SEO Table Prompt",
                "body": "Return a markdown table with columns: Keyword, Search Intent, Blog Title for GreenLeaf Naturals Aloe Vera Face Gel. Shop and explore structured outputs.",
            },
            {"text": "Conflict: 400 words contradicts under 30 characters. Refined prompt: Write 3 Google Search headlines (max 30 characters) for GreenLeaf Naturals Aloe Vera Face Gel."},
        ]
        for act, resp in zip(acts, responses):
            sub = self.client.post(
                f"/api/v1/learning/modules/11/activities/{act['id']}/submit/",
                {"response_json": resp},
                format="json",
            )
            self.assertEqual(sub.status_code, 200)
            self.assertEqual(sub.json()["status"], "completed")

        self.assertEqual(
            self.client.post("/api/v1/progress/modules/11/steps/independent_challenge/complete/", {}, format="json").status_code,
            200,
        )
        self.assertEqual(
            self.client.post("/api/v1/progress/modules/11/steps/deliverable_submission/complete/", {}, format="json").status_code,
            200,
        )

        # 3. Incomplete portfolio rejected (400) and simulated_results blocked (409)
        bad_port = self.client.post("/api/v1/module-11/prompt-lab/portfolio/", {}, format="json")
        self.assertEqual(bad_port.status_code, 400)
        self.assertEqual(
            self.client.post("/api/v1/progress/modules/11/steps/simulated_results/complete/", {}, format="json").status_code,
            409,
        )

        # Complete Prompt Lab (Zero-shot V1 + Few-shot structured V2 + final selected) + Library entry + Portfolio
        tasks = self.client.get("/api/v1/module-11/prompt-lab/tasks/").json()["tasks"]
        v1 = self.client.post(
            "/api/v1/module-11/prompt-lab/prompts/",
            {
                "task_id": tasks[0]["id"],
                "role": "Writer",
                "task_instruction": "Write about skincare.",
                "context": "Skincare.",
                "constraints": "Keep short.",
                "output_format": "plain_text",
                "prompting_method": "zero_shot",
            },
            format="json",
        ).json()["prompt"]
        v2 = self.client.post(
            "/api/v1/module-11/prompt-lab/prompts/",
            {
                "task_id": tasks[0]["id"],
                "parent_prompt_id": v1["id"],
                "role": "You are an experienced digital marketing content writer.",
                "task_instruction": "Write a friendly product description for GreenLeaf Naturals Aloe Vera Face Gel.",
                "context": "GreenLeaf Naturals sells botanical skincare for adults seeking lightweight daily hydration.",
                "constraints": "Use simple language. Max 100 words. Avoid unsupported medical claims.",
                "output_format": "headings",
                "prompting_method": "few_shot",
                "few_shot_examples": [
                    {"input": "Neem Cleanser", "output": "Gentle daily cleanser for fresh skin."},
                    {"input": "Rosewater Mist", "output": "Light midday mist for calm hydration."},
                ],
            },
            format="json",
        ).json()["prompt"]
        self.client.post(f"/api/v1/module-11/prompt-lab/prompts/{v2['id']}/select-final/", {}, format="json")
        self.client.post(
            "/api/v1/module-11/prompt-lab/library/",
            {
                "title": "Aloe Vera Product Description",
                "category": "seo_content",
                "task_id": tasks[0]["id"],
                "source_prompt_id": v2["id"],
                "role": v2["role"],
                "task_instruction": v2["task_instruction"],
                "context": v2["context"],
                "constraints": v2["constraints"],
                "output_format": v2["output_format"],
                "prompting_method": v2["prompting_method"],
                "few_shot_examples": v2["few_shot_examples"],
            },
            format="json",
        )
        port_res = self.client.post(
            "/api/v1/module-11/prompt-lab/portfolio/",
            {
                "zero_shot_vs_few_shot_explanation": "Few-shot matched our calm 2-sentence brand rhythm more consistently than zero-shot.",
                "refinement_explanation": "Added GreenLeaf Naturals context, 100-word limit, and anti-medical-claim constraints in V2.",
                "responsible_ai_review": "Verified no unsupported cure claims, accurate aloe vera facts, and human sign-off before publishing.",
                "human_review_confirmed": True,
            },
            format="json",
        )
        self.assertEqual(port_res.status_code, 201)
        self.assertIsNotNone(port_res.json()["submission"])

        self.assertEqual(
            self.client.post("/api/v1/progress/modules/11/steps/simulated_results/complete/", {}, format="json").status_code,
            200,
        )

        # 4. Failing assessment (<70) returns targeted remediation & keeps Module 12 locked
        questions = list(
            AssessmentQuestion.objects.filter(assessment__module__number=11).order_by("order_index")
        )
        start_fail = self.client.post("/api/v1/assessments/modules/11/start/", {}, format="json").json()
        fail_res = self.client.post(
            "/api/v1/assessments/modules/11/submit/",
            {
                "attempt_id": start_fail["attempt_id"],
                "answers": [{"question_id": str(q.id), "selected_indices": [0]} for q in questions],
            },
            format="json",
        )
        self.assertEqual(fail_res.status_code, 200)
        self.assertFalse(fail_res.json()["result"]["passed"])
        self.assertIn("Prompt fundamentals", fail_res.json()["result"]["weak_criteria"])
        self.assertIn("Unit 1: Introduction to Prompt Engineering", fail_res.json()["result"]["recommended_topics"])
        self.assertEqual(self.client.get("/api/v1/learning/modules/12/player/").status_code, 403)

        # 5. Passing assessment (>=70) + completing Module 11 unlocks Module 12
        start_pass = self.client.post("/api/v1/assessments/modules/11/start/", {}, format="json").json()
        pass_res = self.client.post(
            "/api/v1/assessments/modules/11/submit/",
            {
                "attempt_id": start_pass["attempt_id"],
                "answers": [{"question_id": str(q.id), "selected_indices": [1]} for q in questions],
            },
            format="json",
        )
        self.assertEqual(pass_res.status_code, 200)
        self.assertTrue(pass_res.json()["result"]["passed"])
        self.assertEqual(pass_res.json()["result"]["final_score"], 100.0)

        comp = self.client.post("/api/v1/progress/modules/11/complete/", {}, format="json")
        self.assertEqual(comp.status_code, 200)
        self.assertEqual(self.client.get("/api/v1/learning/modules/12/player/").status_code, 200)
