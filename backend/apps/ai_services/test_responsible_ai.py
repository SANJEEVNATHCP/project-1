from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress


class Module10ResponsibleAIChallengeTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Sana Khan",
                "email": "sana_rai@example.com",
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
                "full_name": "Rohan Roy",
                "email": "rohan_rai@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.other_client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg2['tokens']['access']}")

    def test_all_six_challenges_scoring_evidence_persistence_and_isolation(self):
        # 1 & 2. All 6 challenges load in exact sequence totaling 100 points
        res = self.client.get("/api/v1/module-10/responsible-ai/challenges/")
        self.assertEqual(res.status_code, 200)
        challenges = res.json()["challenges"]
        self.assertEqual(len(challenges), 6)
        self.assertEqual([c["order_index"] for c in challenges], [1, 2, 3, 4, 5, 6])
        self.assertEqual(sum(c["max_points"] for c in challenges), 100)

        # 3, 4, 5, 6. Challenge 1: Evidence displayed; supported, contradicted, and unverifiable distinguished
        c1 = self.client.get(f"/api/v1/module-10/responsible-ai/challenges/{challenges[0]['id']}/").json()
        self.assertGreaterEqual(len(c1["challenge"]["supplied_evidence"]), 3)
        sub1 = self.client.post(
            f"/api/v1/module-10/responsible-ai/challenges/{challenges[0]['id']}/submit/",
            {"classifications": {"c1_s1": "supported", "c1_s2": "contradicted", "c1_s3": "unverifiable"}},
            format="json",
        )
        self.assertEqual(sub1.status_code, 200)
        self.assertEqual(sub1.json()["attempt"]["score"], 15.0)
        self.assertEqual(sub1.json()["attempt"]["feedback"]["details"][2]["correct_classification"], "unverifiable")

        # 7. Challenge 2: Claim review & rewrite saved
        sub2 = self.client.post(
            "/api/v1/module-10/responsible-ai/claims/review/",
            {
                "statuses": {"c2_m1": "safe_to_use", "c2_m2": "reject_or_rewrite"},
                "problems": {"c2_m2": "Contains unverified cure and certification claims."},
                "rewrites": {"c2_m2": "Lightweight aloe vera gel for daily skincare."},
            },
            format="json",
        )
        self.assertEqual(sub2.status_code, 200)
        self.assertEqual(sub2.json()["attempt"]["score"], 20.0)

        # 8. Challenge 3: Bias identification stored & scored
        sub3 = self.client.post(
            "/api/v1/module-10/responsible-ai/bias/evaluate/",
            {
                "selected_assumption_index": 0,
                "why_biased": "It stereotypes age and income without evidence.",
                "missing_evidence": "Missing actual adult skincare survey data.",
                "rewrite": "Target all adults interested in lightweight skincare based on product needs, not age bias.",
            },
            format="json",
        )
        self.assertEqual(sub3.status_code, 200)
        self.assertEqual(sub3.json()["attempt"]["score"], 15.0)

        # 9. Challenge 4: Privacy classification validated & scored
        sub4 = self.client.post(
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
        self.assertEqual(sub4.status_code, 200)
        self.assertEqual(sub4.json()["attempt"]["score"], 15.0)

        # Challenge 5: Copyright scenarios
        sub5 = self.client.post(
            f"/api/v1/module-10/responsible-ai/challenges/{challenges[4]['id']}/submit/",
            {"selections": {"c5_c1": 1, "c5_c2": 0}},
            format="json",
        )
        self.assertEqual(sub5.status_code, 200)
        self.assertEqual(sub5.json()["attempt"]["score"], 15.0)

        # 10 & 11. Challenge 6: Final 10-item checklist & 100-point total
        sub6 = self.client.post(
            "/api/v1/module-10/responsible-ai/final-review/",
            {
                "checked_items": [True] * 10,
                "issue_explanation": "Unverified dermatologist cure claim and customer email privacy risk require human review.",
            },
            format="json",
        )
        self.assertEqual(sub6.status_code, 200)
        self.assertEqual(sub6.json()["attempt"]["score"], 20.0)
        self.assertEqual(sub6.json()["progress"]["total_score"], 100.0)
        self.assertTrue(sub6.json()["progress"]["final_review_completed"])

        # 13. Attempt history preserved on retry
        sub1_retry = self.client.post(
            f"/api/v1/module-10/responsible-ai/challenges/{challenges[0]['id']}/submit/",
            {"classifications": {"c1_s1": "supported", "c1_s2": "contradicted", "c1_s3": "contradicted"}},
            format="json",
        )
        self.assertEqual(sub1_retry.json()["attempt"]["attempt_number"], 2)
        self.assertEqual(sub1_retry.json()["attempt"]["score"], 10.0)

        # 12. Another student cannot see Sana's submissions or progress
        other_prog = self.other_client.get("/api/v1/module-10/responsible-ai/progress/").json()
        self.assertEqual(other_prog["challenges_completed_count"], 0)
        self.assertEqual(other_prog["total_score"], 0.0)

    def test_does_not_auto_complete_module10_or_unlock_module11(self):
        StudentModuleProgress.objects.filter(
            enrollment__student__user__email="sana_rai@example.com",
            module__number__lte=10,
        ).update(status=StudentModuleProgress.Status.IN_PROGRESS)

        self.client.get("/api/v1/module-10/responsible-ai/challenges/")
        m10_prog = StudentModuleProgress.objects.get(
            enrollment__student__user__email="sana_rai@example.com",
            module__number=10,
        )
        self.assertEqual(m10_prog.status, StudentModuleProgress.Status.IN_PROGRESS)
        self.assertEqual(self.client.get("/api/v1/learning/modules/11/player/").status_code, 403)
