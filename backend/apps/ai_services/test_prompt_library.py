from django.test import TestCase
from rest_framework.test import APIClient

from apps.ai_services.models import PromptTemplate
from apps.ai_services.module11_templates_seed import Module11TemplatesSeedService
from apps.progress.models import StudentModuleProgress


class PromptTemplatesAndLibraryTests(TestCase):
    def setUp(self):
        self.client_a = APIClient()
        reg_a = self.client_a.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Student Alpha",
                "email": "alpha_lib@example.com",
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
                "full_name": "Student Beta",
                "email": "beta_lib@example.com",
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

    def test_auth_and_module11_lock(self):
        anon = APIClient()
        self.assertEqual(anon.get("/api/v1/module-11/prompt-lab/templates/").status_code, 401)
        self.assertEqual(self.client_a.get("/api/v1/module-11/prompt-lab/templates/").status_code, 403)

    def test_idempotent_template_seeding_and_variable_population(self):
        self._unlock_m11("alpha_lib@example.com")
        Module11TemplatesSeedService.ensure_templates_seeded()
        Module11TemplatesSeedService.ensure_templates_seeded()
        self.assertEqual(PromptTemplate.objects.count(), 15)

        res = self.client_a.get("/api/v1/module-11/prompt-lab/templates/")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(len(data["categories"]), 5)
        self.assertEqual(len(data["templates"]), 15)

        # Category filter
        social = self.client_a.get("/api/v1/module-11/prompt-lab/templates/?category=social_media").json()
        self.assertEqual(len(social["templates"]), 3)

        # Missing required variable -> 400
        tpl = data["templates"][0]
        bad_pop = self.client_a.post(
            f"/api/v1/module-11/prompt-lab/templates/{tpl['id']}/populate/",
            {"variables": {}},
            format="json",
        )
        self.assertEqual(bad_pop.status_code, 400)

        # Populate with valid variables
        vars_payload = {v["key"]: v["default_example"] for v in tpl["variables"]}
        pop = self.client_a.post(
            f"/api/v1/module-11/prompt-lab/templates/{tpl['id']}/populate/",
            {"variables": vars_payload},
            format="json",
        )
        self.assertEqual(pop.status_code, 200)
        self.assertIn("GreenLeaf Naturals", pop.json()["combined_prompt"])

    def test_library_crud_search_filter_sort_archive_reuse_and_isolation(self):
        self._unlock_m11("alpha_lib@example.com")
        self._unlock_m11("beta_lib@example.com")

        # Create a Prompt Lab prompt first to verify editing library doesn't mutate PromptLabPrompt
        tasks = self.client_a.get("/api/v1/module-11/prompt-lab/tasks/").json()["tasks"]
        lab_p = self.client_a.post(
            "/api/v1/module-11/prompt-lab/prompts/",
            {
                "task_id": tasks[0]["id"],
                "role": "Digital marketing writer",
                "task_instruction": "Original Lab Task Instruction",
                "context": "GreenLeaf Naturals Aloe Vera Face Gel",
                "constraints": "Max 100 words",
                "output_format": "headings",
                "prompting_method": "zero_shot",
            },
            format="json",
        ).json()["prompt"]

        # Save to library
        e1_res = self.client_a.post(
            "/api/v1/module-11/prompt-lab/library/",
            {
                "title": "Alpha SEO Intro",
                "description": "Intro for blog",
                "category": "seo_content",
                "task_id": tasks[0]["id"],
                "source_prompt_id": lab_p["id"],
                "role": lab_p["role"],
                "task_instruction": lab_p["task_instruction"],
                "context": lab_p["context"],
                "constraints": lab_p["constraints"],
                "output_format": "headings",
                "prompting_method": "zero_shot",
                "tags": ["seo", "aloe-gel"],
            },
            format="json",
        )
        self.assertEqual(e1_res.status_code, 201)
        e1 = e1_res.json()["entry"]

        # Accidental duplicate blocked
        dup_block = self.client_a.post(
            "/api/v1/module-11/prompt-lab/library/",
            {
                "title": "Alpha SEO Intro",
                "category": "seo_content",
                "role": lab_p["role"],
                "task_instruction": lab_p["task_instruction"],
                "context": lab_p["context"],
                "constraints": lab_p["constraints"],
            },
            format="json",
        )
        self.assertEqual(dup_block.status_code, 400)

        # Duplicate intentionally
        e2 = self.client_a.post(f"/api/v1/module-11/prompt-lab/library/{e1['id']}/duplicate/", {}, format="json").json()["entry"]
        self.assertIn("(Copy)", e2["title"])

        # Edit e1 -> does NOT mutate historical PromptLabPrompt
        self.client_a.patch(
            f"/api/v1/module-11/prompt-lab/library/{e1['id']}/",
            {"title": "Beta Edited Title", "task_instruction": "Updated Library Instruction"},
            format="json",
        )
        lab_reloaded = self.client_a.get(f"/api/v1/module-11/prompt-lab/prompts/{lab_p['id']}/").json()
        self.assertEqual(lab_reloaded["task_instruction"], "Original Lab Task Instruction")

        # Favourite e1 & filter
        self.client_a.post(f"/api/v1/module-11/prompt-lab/library/{e1['id']}/favourite/", {}, format="json")
        favs = self.client_a.get("/api/v1/module-11/prompt-lab/library/?favourites_only=true").json()["entries"]
        self.assertEqual(len(favs), 1)
        self.assertEqual(favs[0]["id"], e1["id"])

        # Search & Sort & Pagination
        searched = self.client_a.get("/api/v1/module-11/prompt-lab/library/?q=aloe-gel&sort=title_asc&page=1&page_size=1").json()
        self.assertEqual(searched["pagination"]["page_size"], 1)
        self.assertEqual(len(searched["entries"]), 1)

        # Archive & Restore
        self.client_a.post(f"/api/v1/module-11/prompt-lab/library/{e2['id']}/archive/", {}, format="json")
        active_list = self.client_a.get("/api/v1/module-11/prompt-lab/library/").json()["entries"]
        self.assertEqual(len(active_list), 1)
        arch_list = self.client_a.get("/api/v1/module-11/prompt-lab/library/?archived=true").json()["entries"]
        self.assertEqual(len(arch_list), 1)
        self.client_a.post(f"/api/v1/module-11/prompt-lab/library/{e2['id']}/restore/", {}, format="json")
        self.assertEqual(len(self.client_a.get("/api/v1/module-11/prompt-lab/library/").json()["entries"]), 2)

        # Reuse in Prompt Lab
        reuse = self.client_a.post(f"/api/v1/module-11/prompt-lab/library/{e1['id']}/reuse/", {}, format="json")
        self.assertEqual(reuse.status_code, 200)
        self.assertEqual(reuse.json()["entry"]["reused_count"], 1)
        self.assertEqual(reuse.json()["lab_payload"]["task_instruction"], "Updated Library Instruction")

        # Student B isolation
        self.assertEqual(self.client_b.get(f"/api/v1/module-11/prompt-lab/library/{e1['id']}/").status_code, 403)
        self.assertEqual(self.client_b.patch(f"/api/v1/module-11/prompt-lab/library/{e1['id']}/", {"title": "Hack"}, format="json").status_code, 403)
        self.assertEqual(self.client_b.post(f"/api/v1/module-11/prompt-lab/library/{e1['id']}/archive/", {}, format="json").status_code, 403)
