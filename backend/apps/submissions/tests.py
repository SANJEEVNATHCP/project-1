from django.contrib.auth import get_user_model
from django.test import TestCase
from rest_framework.test import APIClient

User = get_user_model()


class PracticeBrandAndWorkspaceTests(TestCase):
    def setUp(self):
        self.client_a = APIClient()
        reg_a = self.client_a.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Ananya Iyer",
                "email": "ananya@example.com",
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
                "full_name": "Rahul Verma",
                "email": "rahul@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client_b.credentials(HTTP_AUTHORIZATION=f"Bearer {reg_b['tokens']['access']}")

    def test_brand_creation_samples_editing_and_data_reuse(self):
        # Fetch platform samples
        samples = self.client_a.get("/api/v1/students/practice-brand/samples/").json()["samples"]
        self.assertGreaterEqual(len(samples), 3)

        # Create brand
        res = self.client_a.put(
            "/api/v1/students/practice-brand/",
            {
                "brand_name": "BrewBox Filter Cafe",
                "brand_source": "platform_sample",
                "business_type": "Local B2C Cafe",
                "industry": "Food & Beverage",
                "product_or_service": "Filter coffee & cold brews",
                "business_description": "Specialty coffee corner for remote workers.",
                "target_location": "Bengaluru",
                "target_audience": "Remote developers aged 22-35",
                "main_business_objective": "150 repeat orders/month",
            },
            format="json",
        )
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["practice_brand"]["brand_name"], "BrewBox Filter Cafe")

        # Edit brand
        res_edit = self.client_a.put(
            "/api/v1/students/practice-brand/",
            {
                "brand_name": "BrewBox Roasters",
                "positioning_statement": "Quiet neighborhood coffee for focused work.",
            },
            format="json",
        )
        self.assertEqual(res_edit.status_code, 200)
        self.assertEqual(res_edit.json()["practice_brand"]["brand_name"], "BrewBox Roasters")

        # Cross-module reuse context
        reuse = self.client_a.get("/api/v1/students/practice-brand/reuse/?module=3").json()
        self.assertEqual(reuse["practice_brand"]["brand_name"], "BrewBox Roasters")
        self.assertEqual(reuse["practice_brand"]["target_audience"], "Remote developers aged 22-35")

    def test_project_saving_submission_attachment_validation_and_preservation(self):
        self.client_a.put(
            "/api/v1/students/practice-brand/",
            {"brand_name": "Original Brand Name"},
            format="json",
        )

        # Save draft
        draft = self.client_a.put(
            "/api/v1/submissions/modules/1/marketing_strategy/draft/",
            {"payload_json": {"brand_snapshot": "Original Brand Name", "goal": "60 leads"}},
            format="json",
        ).json()
        self.assertEqual(draft["status"], "draft")
        self.assertEqual(draft["version"], 1)

        # Invalid attachment MIME rejected
        bad_att = self.client_a.post(
            f"/api/v1/submissions/{draft['id']}/attachments/",
            {
                "file_name": "script.exe",
                "file_url": "https://example.com/script.exe",
                "mime_type": "application/x-msdownload",
                "file_size_bytes": 1024,
            },
            format="json",
        )
        self.assertEqual(bad_att.status_code, 400)

        # Valid attachment accepted
        good_att = self.client_a.post(
            f"/api/v1/submissions/{draft['id']}/attachments/",
            {
                "file_name": "strategy.pdf",
                "file_url": "https://example.com/strategy.pdf",
                "mime_type": "application/pdf",
                "file_size_bytes": 204800,
            },
            format="json",
        )
        self.assertEqual(good_att.status_code, 201)

        # Submit deliverable v1
        sub = self.client_a.post(
            "/api/v1/submissions/modules/1/marketing_strategy/submit/",
            {"payload_json": {"brand_snapshot": "Original Brand Name", "goal": "60 leads"}},
            format="json",
        ).json()
        self.assertEqual(sub["status"], "submitted")
        self.assertEqual(sub["version"], 1)

        # Edit Practice Brand -> earlier submitted deliverable must NOT be overwritten
        self.client_a.put(
            "/api/v1/students/practice-brand/",
            {"brand_name": "Renamed Brand After Submission"},
            format="json",
        )
        preserved = self.client_a.get(f"/api/v1/submissions/{sub['id']}/").json()
        self.assertEqual(preserved["payload_json"]["brand_snapshot"], "Original Brand Name")

        # Revision creates version 2 draft without touching version 1
        v2 = self.client_a.put(
            "/api/v1/submissions/modules/1/marketing_strategy/draft/",
            {"payload_json": {"brand_snapshot": "Renamed Brand After Submission", "goal": "80 leads"}},
            format="json",
        ).json()
        self.assertEqual(v2["version"], 2)

    def test_access_control_isolates_student_workspaces(self):
        self.client_a.put(
            "/api/v1/students/practice-brand/",
            {"brand_name": "Ananya Private Brand"},
            format="json",
        )
        sub_a = self.client_a.post(
            "/api/v1/submissions/modules/1/marketing_strategy/submit/",
            {"payload_json": {"secret": "Ananya work"}},
            format="json",
        ).json()

        # Student B has no access to Student A's brand or submission
        brand_b = self.client_b.get("/api/v1/students/practice-brand/").json()
        self.assertIsNone(brand_b["practice_brand"])
        self.assertEqual(self.client_b.get(f"/api/v1/submissions/{sub_a['id']}/").status_code, 403)


class Module06DeliverableSubmissionTests(TestCase):
    def setUp(self):
        from apps.progress.models import StudentModuleProgress

        self.client = APIClient()
        reg = self.client.post(
            "/api/v1/auth/register/",
            {
                "full_name": "Priya Nair",
                "email": "priya@example.com",
                "password": "StrongPassword#2026",
                "password_confirm": "StrongPassword#2026",
            },
            format="json",
        ).json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")

        # Unlock Module 06 for Priya
        user = User.objects.get(email="priya@example.com")
        StudentModuleProgress.objects.filter(
            enrollment__student__user=user, module__number__lte=6
        ).update(status=StudentModuleProgress.Status.IN_PROGRESS)

        # Create instructor reviewer
        self.instructor = User.objects.create_user(
            email="reviewer@example.com",
            password="StrongPassword#2026",
            first_name="Instructor",
            last_name="Reviewer",
            role="instructor",
            is_staff=True,
        )
        self.reviewer_client = APIClient()
        self.reviewer_client.force_authenticate(user=self.instructor)

        self.complete_campaign = {
            "objective": "leads",
            "campaign_name": "Priya Search Campaign",
            "campaign_type": "search",
            "landing_page_url": "https://priya.example.com/offer",
            "target_location": "Chennai",
            "language": "English",
            "daily_budget": 500,
            "duration_days": 30,
            "bidding_strategy": "maximize_clicks",
            "conversion_goal": "lead_form_submit",
            "ad_groups": [
                {"name": "G1", "keywords": [{"text": "digital course", "match_type": "phrase"}]},
                {"name": "G2", "keywords": [{"text": "seo training", "match_type": "exact"}]},
                {"name": "G3", "keywords": [{"text": "ads workshop", "match_type": "phrase"}]},
            ],
            "negative_keywords": ["free", "jobs", "pdf", "diy", "salary", "cheap", "pirated", "torrent", "intern", "sample"],
            "responsive_search_ads": [
                {
                    "final_url": "https://priya.example.com/offer",
                    "headlines": [{"text": f"Headline {i}"} for i in range(1, 11)],
                    "descriptions": [f"Description text {i} for campaign." for i in range(1, 5)],
                }
            ],
            "assets": {
                "sitelinks": [{"text": f"Link {i}", "url": f"https://priya.example.com/{i}"} for i in range(1, 5)],
                "callouts": ["Live Mentors", "Capstone Project", "Job Support", "Flexible Timing"],
            },
        }

    def test_module06_checklist_snapshot_review_revision_and_file_security(self):
        # 1. Incomplete Module 06 checklist blocks final submission
        incomplete = self.client.post(
            "/api/v1/submissions/modules/6/google_ads_campaign/submit/",
            {"payload_json": {"performance_analysis": "Initial notes"}},
            format="json",
        )
        self.assertEqual(incomplete.status_code, 400)
        self.assertIn("checklist", incomplete.json()["validation_errors"])

        # 2. Run simulation so campaign & simulation results exist
        sim = self.client.post("/api/v1/simulators/google-ads/submit/", self.complete_campaign, format="json")
        self.assertEqual(sim.status_code, 201)

        # 3. Save draft with analysis & recommendations -> status becomes ready_for_submission
        payload = {
            "performance_analysis": "CTR is strong at 4.5% and CPA is ₹460.",
            "optimisation_recommendations": "Add 2 more exact match keywords and test headline 3.",
        }
        draft = self.client.put(
            "/api/v1/submissions/modules/6/google_ads_campaign/draft/",
            {"payload_json": payload},
            format="json",
        ).json()
        self.assertEqual(draft["status"], "ready_for_submission")

        # 4. Spoofed executable filename rejected even with PDF mime type
        spoofed = self.client.post(
            f"/api/v1/submissions/{draft['id']}/attachments/",
            {
                "file_name": "malware.exe",
                "file_url": "https://example.com/malware.exe",
                "mime_type": "application/pdf",
                "file_size_bytes": 1024,
            },
            format="json",
        )
        self.assertEqual(spoofed.status_code, 400)

        # Valid attachment stored with private storage key
        valid_att = self.client.post(
            f"/api/v1/submissions/{draft['id']}/attachments/",
            {
                "file_name": "report final.pdf",
                "file_url": "https://example.com/report.pdf",
                "mime_type": "application/pdf",
                "file_size_bytes": 2048,
            },
            format="json",
        )
        self.assertEqual(valid_att.status_code, 201)
        self.assertTrue(valid_att.json()["is_private"])
        self.assertTrue(valid_att.json()["storage_key"].startswith("private/submissions/"))

        # 5. Final submission captures snapshot & is NOT auto-approved
        sub = self.client.post(
            "/api/v1/submissions/modules/6/google_ads_campaign/submit/",
            {"payload_json": payload},
            format="json",
        ).json()
        self.assertEqual(sub["status"], "submitted")
        self.assertEqual(sub["snapshot_json"]["campaign_configuration_version"], 1)
        self.assertIsNotNone(sub["snapshot_json"]["simulation_result"])

        # 6. Student cannot review own submission; instructor can review with rubric scores
        self.assertEqual(
            self.client.post(
                f"/api/v1/submissions/{sub['id']}/review/",
                {"review_status": "approved", "feedback_text": "Self approve"},
                format="json",
            ).status_code,
            403,
        )

        reviewed = self.reviewer_client.post(
            f"/api/v1/submissions/{sub['id']}/review/",
            {
                "review_status": "revision_requested",
                "feedback_text": "Good structure; expand keyword match-type rationale.",
                "criterion_scores": {
                    "campaign_structure": 14,
                    "keywords_match_types_negatives": 15,
                    "rsa_message_relevance": 13,
                    "budget_bidding_estimates": 13,
                    "conversion_tracking": 9,
                    "simulated_campaign_outcome": 8,
                    "explanation_and_optimisation": 10,
                },
                "strengths": ["Clear 3 ad groups", "Complete RSA assets"],
                "improvement_areas": ["Match-type justification"],
                "recommended_changes": ["Explain why exact match was chosen for G2"],
            },
            format="json",
        )
        self.assertEqual(reviewed.status_code, 200)
        self.assertEqual(reviewed.json()["status"], "revision_requested")

        # 7. Student revises and resubmits -> creates v2 with status 'resubmitted' without mutating v1
        v2 = self.client.post(
            "/api/v1/submissions/modules/6/google_ads_campaign/submit/",
            {
                "payload_json": {
                    **payload,
                    "performance_analysis": "Expanded match-type rationale for G2 exact keywords.",
                }
            },
            format="json",
        ).json()
        self.assertEqual(v2["version"], 2)
        self.assertEqual(v2["status"], "resubmitted")
