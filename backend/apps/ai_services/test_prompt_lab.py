import json
from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress


class PromptLabModule11Tests(TestCase):
    def setUp(self):
        self.client_a = APIClient()
        reg_a = self.client_a.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Student A",
                "email": "student_a_plab@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client_a.credentials(HTTP_AUTHORIZATION=f"Bearer {reg_a['tokens']['access']}")

        self.client_b = APIClient()
        reg_b = self.client_b.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Student B",
                "email": "student_b_plab@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client_b.credentials(HTTP_AUTHORIZATION=f"Bearer {reg_b['tokens']['access']}")

    def _unlock_m11(self, email: str):
        StudentModuleProgress.objects.filter(
            enrollment__student__user__email=email,
            module__number__lte=11,
        ).update(status=StudentModuleProgress.Status.IN_PROGRESS)

    def test_unauthenticated_and_locked_module11_rejected(self):
        anon = APIClient()
        self.assertEqual(anon.get("/api/v1/module-11/prompt-lab/tasks/").status_code, 401)
        # Module 11 is locked initially
        self.assertEqual(self.client_a.get("/api/v1/module-11/prompt-lab/tasks/").status_code, 403)

    def test_prompt_lab_workflow_validation_determinism_versioning_and_isolation(self):
        self._unlock_m11("student_a_plab@example.com")
        self._unlock_m11("student_b_plab@example.com")

        # 1. Retrieve 8 GreenLeaf Naturals marketing tasks
        tasks_res = self.client_a.get("/api/v1/module-11/prompt-lab/tasks/")
        self.assertEqual(tasks_res.status_code, 200)
        tasks = tasks_res.json()["tasks"]
        self.assertEqual(len(tasks), 8)
        task_id = tasks[0]["id"]

        # 2. Validation: empty component & few-shot with <2 examples rejected
        bad_empty = self.client_a.post(
            "/api/v1/module-11/prompt-lab/prompts/",
            {"task_id": task_id, "role": "", "task_instruction": "Write", "context": "x", "constraints": "y"},
            format="json",
        )
        self.assertEqual(bad_empty.status_code, 400)

        bad_few_shot = self.client_a.post(
            "/api/v1/module-11/prompt-lab/prompts/",
            {
                "task_id": task_id,
                "role": "Marketer",
                "task_instruction": "Write product description",
                "context": "GreenLeaf Naturals Aloe Vera Face Gel",
                "constraints": "Max 100 words",
                "prompting_method": "few_shot",
                "few_shot_examples": [{"input": "Only one", "output": "One output"}],
            },
            format="json",
        )
        self.assertEqual(bad_few_shot.status_code, 400)

        # 3. Preview combined prompt
        prev = self.client_a.post(
            "/api/v1/module-11/prompt-lab/preview/",
            {
                "role": "Digital marketing writer",
                "task_instruction": "Write a description",
                "context": "GreenLeaf Naturals Aloe Vera Face Gel",
                "constraints": "Max 100 words",
                "output_format": "json",
                "prompting_method": "zero_shot",
            },
            format="json",
        )
        self.assertEqual(prev.status_code, 200)
        self.assertIn("[ROLE] Digital marketing writer", prev.json()["combined_prompt"])

        # 4. Run Version 1 (weak zero-shot) & Version 2 (strong few-shot JSON)
        v1 = self.client_a.post(
            "/api/v1/module-11/prompt-lab/prompts/",
            {
                "task_id": task_id,
                "role": "Writer",
                "task_instruction": "Write about skincare.",
                "context": "Skincare gel.",
                "constraints": "Make it good.",
                "output_format": "plain_text",
                "prompting_method": "zero_shot",
            },
            format="json",
        )
        self.assertEqual(v1.status_code, 201)
        p1 = v1.json()["prompt"]
        self.assertEqual(p1["version_number"], 1)
        self.assertEqual(p1["execution_mode"], "SIMULATED")
        self.assertEqual(len(p1["evaluation"]["criteria"]), 8)

        strong_payload = {
            "task_id": task_id,
            "parent_prompt_id": p1["id"],
            "role": "You are an experienced digital marketing content writer.",
            "task_instruction": "Write a friendly product description for GreenLeaf Naturals Aloe Vera Face Gel.",
            "context": "GreenLeaf Naturals sells botanical skincare to adults interested in everyday lightweight hydration.",
            "constraints": "Use simple language. Maximum 100 words. Avoid unsupported medical claims.",
            "output_format": "json",
            "prompting_method": "few_shot",
            "few_shot_examples": [
                {"input": "Neem Cleanser", "output": "Gentle daily cleanser for fresh skin."},
                {"input": "Rosewater Mist", "output": "Light midday mist for calm hydration."},
            ],
        }
        v2 = self.client_a.post("/api/v1/module-11/prompt-lab/prompts/", strong_payload, format="json")
        self.assertEqual(v2.status_code, 201)
        p2 = v2.json()["prompt"]
        self.assertEqual(p2["version_number"], 2)
        self.assertGreater(p2["overall_score"], p1["overall_score"])
        # JSON output format must parse cleanly
        parsed_json = json.loads(p2["demonstration_output"])
        self.assertEqual(parsed_json["execution_mode"], "SIMULATED")

        # Deterministic check: identical payload produces identical demonstration_output
        v3 = self.client_a.post("/api/v1/module-11/prompt-lab/prompts/", strong_payload, format="json")
        self.assertEqual(v3.status_code, 201)
        self.assertEqual(v3.json()["prompt"]["demonstration_output"], p2["demonstration_output"])

        # Historical V1 preserved
        v1_reloaded = self.client_a.get(f"/api/v1/module-11/prompt-lab/prompts/{p1['id']}/").json()
        self.assertEqual(v1_reloaded["task_instruction"], "Write about skincare.")

        # 5. Compare V1 and V2
        cmp_res = self.client_a.get(f"/api/v1/module-11/prompt-lab/compare/?v1={p1['id']}&v2={p2['id']}")
        self.assertEqual(cmp_res.status_code, 200)
        self.assertGreater(cmp_res.json()["score_delta"], 0)

        # 6. Select final prompt
        fin = self.client_a.post(f"/api/v1/module-11/prompt-lab/prompts/{p2['id']}/select-final/", {}, format="json")
        self.assertEqual(fin.status_code, 200)
        self.assertTrue(fin.json()["prompt"]["is_final_selected"])
        self.assertTrue(fin.json()["progress"]["lab_completed"])

        # 7. Student B isolation
        self.assertEqual(self.client_b.get(f"/api/v1/module-11/prompt-lab/prompts/{p1['id']}/").status_code, 403)
        self.assertEqual(
            self.client_b.post(f"/api/v1/module-11/prompt-lab/prompts/{p1['id']}/select-final/", {}, format="json").status_code,
            403,
        )
