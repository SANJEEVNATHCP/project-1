from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress


class Module10AIOutputComparisonTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Kabir Mehta",
                "email": "kabir_comp@example.com",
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
                "full_name": "Tara Rao",
                "email": "tara_comp@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.other_client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg2['tokens']['access']}")

    def test_scenarios_outputs_scoring_claim_verification_decision_revision_and_isolation(self):
        # 1. All 5 scenarios load
        list_res = self.client.get("/api/v1/module-10/comparisons/")
        self.assertEqual(list_res.status_code, 200)
        scenarios = list_res.json()["scenarios"]
        self.assertEqual(len(scenarios), 5)
        self.assertEqual(len(list_res.json()["criteria"]), 8)

        # 2, 3, 4. Each scenario has >= 2 simulated outputs sharing one common prompt
        s0 = scenarios[0]
        detail = self.client.get(f"/api/v1/module-10/comparisons/{s0['id']}/").json()
        outputs = detail["scenario"]["outputs"]
        self.assertGreaterEqual(len(outputs), 2)
        self.assertTrue(all(o["is_simulated"] for o in outputs))
        self.assertIn("Simulated educational example", outputs[0]["disclaimer"])
        self.assertTrue(bool(detail["scenario"]["common_prompt"]))

        out_a = outputs[0]
        out_b = outputs[1]

        # 6. Ratings outside 1-5 rejected
        bad_rate = self.client.post(
            f"/api/v1/module-10/comparisons/{s0['id']}/evaluate/",
            {"ratings": {out_a["id"]: {"relevance": 6}}},
            format="json",
        )
        self.assertEqual(bad_rate.status_code, 400)

        # 5, 7, 8. Rate all 8 criteria and verify server-side average & individual criterion visibility
        ratings_a = {c["key"]: 5 for c in list_res.json()["criteria"]}
        ratings_b = {c["key"]: 2 for c in list_res.json()["criteria"]}
        eval1 = self.client.post(
            f"/api/v1/module-10/comparisons/{s0['id']}/evaluate/",
            {
                "ratings": {out_a["id"]: ratings_a, out_b["id"]: ratings_b},
                "evidence_comments": {out_a["id"]: "Accurate to facts", out_b["id"]: "Invented 60% claim"},
            },
            format="json",
        )
        self.assertEqual(eval1.status_code, 200)
        scores1 = eval1.json()["submission"]["calculated_scores"]
        self.assertEqual(scores1[out_a["id"]]["average_score"], 5.0)
        self.assertEqual(scores1[out_b["id"]]["average_score"], 2.0)
        self.assertEqual(scores1[out_a["id"]]["criterion_scores"]["accuracy"], 5)

        # 12. Student can revise ratings before final submission
        ratings_a_revised = {**ratings_a, "creativity": 3}  # sum = 38 / 8 = 4.75
        eval2 = self.client.post(
            f"/api/v1/module-10/comparisons/{s0['id']}/evaluate/",
            {"ratings": {out_a["id"]: ratings_a_revised, out_b["id"]: ratings_b}},
            format="json",
        )
        self.assertEqual(eval2.status_code, 200)
        self.assertEqual(eval2.json()["submission"]["calculated_scores"][out_a["id"]]["average_score"], 4.75)

        # 9. Factual verification challenge
        stmts = detail["scenario"]["claim_verification"]["statements"]
        classifications = {st["id"]: st["expected_category"] for st in stmts}
        ver_res = self.client.post(
            f"/api/v1/module-10/comparisons/{s0['id']}/verify-claims/",
            {
                "classifications": classifications,
                "additional_info_needed": "Official lab testing certificates and full ingredient list.",
            },
            format="json",
        )
        self.assertEqual(ver_res.status_code, 200)
        self.assertEqual(
            ver_res.json()["submission"]["claim_verification"]["correct_count"],
            len(stmts),
        )

        # 10. Final output selection & explanation saved + duplicate submission blocked
        sub_res = self.client.post(
            f"/api/v1/module-10/comparisons/{s0['id']}/submit/",
            {
                "selected_output_id": out_a["id"],
                "selection_reason": "Sample Output A avoids unverified clinical claims and matches brand tone.",
                "identified_weakness": "Needs a stronger product page call to action.",
                "required_changes": "Add a clear 'Shop Now' CTA and link to full ingredient list.",
                "human_verification_needed": True,
            },
            format="json",
        )
        self.assertEqual(sub_res.status_code, 200)
        self.assertEqual(sub_res.json()["submission"]["status"], "submitted")
        self.assertIn("human_judgement_explanation", sub_res.json()["submission"]["feedback"])
        self.assertEqual(sub_res.json()["progress"]["decisions_submitted_count"], 1)

        # Duplicate submission rejected
        dup_sub = self.client.post(
            f"/api/v1/module-10/comparisons/{s0['id']}/submit/",
            {
                "selected_output_id": out_a["id"],
                "selection_reason": "Resubmitting again should fail.",
                "identified_weakness": "None",
                "required_changes": "None here",
                "human_verification_needed": True,
            },
            format="json",
        )
        self.assertEqual(dup_sub.status_code, 400)

        # 11. Other student cannot see Kabir's private submission/progress
        other_detail = self.other_client.get(f"/api/v1/module-10/comparisons/{s0['id']}/").json()
        self.assertEqual(other_detail["submission"]["status"], "opened")
        self.assertEqual(other_detail["submission"]["ratings"], {})
        other_prog = self.other_client.get("/api/v1/module-10/comparisons/progress/").json()
        self.assertEqual(other_prog["decisions_submitted_count"], 0)

    def test_comparison_does_not_auto_complete_module10_or_unlock_module11(self):
        StudentModuleProgress.objects.filter(
            enrollment__student__user__email="kabir_comp@example.com",
            module__number__lte=10,
        ).update(status=StudentModuleProgress.Status.IN_PROGRESS)

        self.client.get("/api/v1/module-10/comparisons/")
        m10_prog = StudentModuleProgress.objects.get(
            enrollment__student__user__email="kabir_comp@example.com",
            module__number=10,
        )
        self.assertEqual(m10_prog.status, StudentModuleProgress.Status.IN_PROGRESS)
        self.assertEqual(self.client.get("/api/v1/learning/modules/11/player/").status_code, 403)
