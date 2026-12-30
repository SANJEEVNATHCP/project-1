"""Prompt 27 scenario/dataset engine tests."""
from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress
from apps.simulator_engine.scenarios import ensure_scenario_data, validate_records
from apps.simulators.models import BusinessScenario, ScenarioDataset, SimulationExecution
from apps.students.models import PracticeBrand, StudentProfile


def _register(client, email, role="student"):
    reg = client.post("/api/v1/auth/register/", {
        "full_name": "Scenario Tester", "email": email,
        "password": "StrongPassword#2026", "password_confirm": "StrongPassword#2026",
    }, format="json").json()
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {reg['tokens']['access']}")
    if role != "student":
        from django.contrib.auth import get_user_model
        u = get_user_model().objects.get(email=email)
        u.role = role; u.is_staff = role == "admin"; u.save()
    return reg


def _unlock(client, module_number):
    overview = client.get("/api/v1/progress/overview/").json()
    mp = StudentModuleProgress.objects.get(enrollment_id=overview["enrollment_id"], module__number=module_number)
    mp.status = StudentModuleProgress.Status.IN_PROGRESS
    mp.save(update_fields=["status"])


class ScenarioDatasetEngineTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        ensure_scenario_data()

    def test_seed_counts_and_coverage(self):
        self.assertEqual(BusinessScenario.objects.count(), 8)
        cats = set(BusinessScenario.objects.values_list("category", flat=True))
        self.assertEqual(cats, {"retail", "education", "saas", "local_service", "ecommerce",
                                "healthcare", "professional_service", "startup"})
        self.assertEqual(ScenarioDataset.objects.filter(status="published").count(), 23)  # 18 base + 3 M01 + 2 M02
        self.assertEqual(sorted(set(ScenarioDataset.objects.values_list("module__number", flat=True))), list(range(1, 19)))
        for d in ScenarioDataset.objects.all():
            self.assertGreaterEqual(len(d.records), 3, d.slug)
            self.assertTrue(d.field_definitions and d.source_description and d.intended_use, d.slug)
            self.assertNotIn("real industry benchmark", d.source_description.lower().replace("not real industry benchmarks", ""))

    def test_dataset_validation_rules(self):
        fields = [{"name": "keyword", "type": "string"}, {"name": "volume", "type": "number"}]
        rules = {"required": ["keyword", "volume"], "types": {"volume": "number"}, "ranges": {"volume": [0, None]}}
        self.assertEqual(validate_records([{"keyword": "a", "volume": 10}], fields, rules), [])
        errs = validate_records([{"keyword": "a"}, {"volume": -1}, {"keyword": "b", "volume": "x"}], fields, rules)
        self.assertGreaterEqual(len(errs), 3)
        # admin validate endpoint
        _register(self.client, "scadmin@example.com", role="admin")
        res = self.client.post("/api/v1/simulators/engine/admin/datasets/m03-keywords-seo/validate/",
                               {"records": [{"keyword": "x"}]}, format="json")
        self.assertEqual(res.status_code, 200)
        self.assertFalse(res.json()["is_valid"])

    def test_scenario_creation_and_admin_only(self):
        _register(self.client, "sc1@example.com")
        self.assertEqual(self.client.get("/api/v1/simulators/engine/admin/scenarios/").status_code, 403)
        self.assertEqual(self.client.post("/api/v1/simulators/engine/admin/scenarios/", {"business_name": "X"}, format="json").status_code, 403)
        _register(self.client, "scadmin2@example.com", role="admin")
        res = self.client.post("/api/v1/simulators/engine/admin/scenarios/", {
            "slug": "test-bakery", "business_name": "Test Bakery", "category": "retail",
            "module_number": 1, "available_budget": 30000, "status": "draft",
        }, format="json")
        self.assertEqual(res.status_code, 201, res.content[:300])
        # publish bumps version
        pub = self.client.patch("/api/v1/simulators/engine/admin/scenarios/test-bakery/", {"status": "published"}, format="json")
        self.assertEqual(pub.json()["status"], "published")

    def test_csv_upload_creates_new_version_and_supersedes_old(self):
        _register(self.client, "scadmin3@example.com", role="admin")
        csv_text = "item,detail,value\ntarget_weekday_footfall,Goal,150\nrepeat_visit_rate_pct,Baseline,22\ncompetitor_price_index,Indexed,90\n"
        res = self.client.post("/api/v1/simulators/engine/admin/datasets/m01-market-basics/upload-csv/",
                               {"csv_text": csv_text}, format="json")
        self.assertEqual(res.status_code, 201, res.content[:400])
        self.assertEqual(res.json()["version"], 2)
        v1 = ScenarioDataset.objects.get(slug="m01-market-basics", version=1)
        self.assertEqual(v1.status, "superseded")
        self.assertEqual(len(v1.records), 3)  # old version intact

    def test_student_assignment_locked_and_practice_brand_consistency(self):
        _register(self.client, "sc2@example.com")
        # Module 3 locked for a Module-01 student
        self.assertEqual(self.client.get("/api/v1/simulators/engine/scenarios/for-module/3/").status_code, 403)
        _unlock(self.client, 1)
        res = self.client.get("/api/v1/simulators/engine/scenarios/for-module/1/").json()
        self.assertEqual(res["source"], "platform_scenario_choices")  # Prompt 29: 3 allowed choices
        self.assertEqual(len(res["scenarios"]), 3)
        # Now set a practice brand -> same identity returned for M01 and (unlocked) M06
        student = StudentProfile.objects.get(user__email="sc2@example.com")
        PracticeBrand.objects.create(student=student, brand_name="Zentro Café", industry="Food & Beverage",
                                     business_type="Café", product_or_service="Coffee & snacks",
                                     target_audience="Students", main_business_objective="Grow weekday sales")
        _unlock(self.client, 6)
        a = self.client.get("/api/v1/simulators/engine/scenarios/for-module/1/").json()
        b = self.client.get("/api/v1/simulators/engine/scenarios/for-module/6/").json()
        self.assertEqual(a["source"], "practice_brand")
        self.assertEqual(a["scenarios"][0]["business_name"], b["scenarios"][0]["business_name"])
        # module detail carries the assignment
        detail = self.client.get("/api/v1/progress/modules/6/").json()
        self.assertEqual(detail["scenario_assignment"]["scenarios"][0]["business_name"], "Zentro Café")

    def test_module_datasets_endpoint(self):
        _register(self.client, "sc3@example.com")
        res = self.client.get("/api/v1/simulators/engine/datasets/for-module/9/")
        self.assertEqual(res.status_code, 200)
        ds = res.json()["datasets"]
        self.assertEqual(len(ds), 1)
        self.assertEqual(ds[0]["slug"], "m09-ga4-traffic")
        self.assertEqual(ds[0]["record_count"], 4)

    def test_historical_execution_preserved_after_dataset_update(self):
        _register(self.client, "sc4@example.com", role="admin")
        _unlock(self.client, 6)
        ex = self.client.post("/api/v1/simulators/engine/simulations/campaign-budget-calculator/execute/",
                              {"monthly_budget": 20000, "aov": 1499, "avg_cpc": 25}, format="json").json()
        self.assertEqual(ex["status"], "completed")
        before = SimulationExecution.objects.get(id=ex["id"]).output_snapshot
        # publish a new dataset version (admin client still authed)
        res = self.client.post("/api/v1/simulators/engine/admin/datasets/m06-google-ads-reference/publish-version/",
                               {"records": [{"record_type": "budget_assumption", "name": "monthly_budget_inr", "detail": "25000 (updated)"}]}, format="json")
        self.assertEqual(res.status_code, 201, res.content[:300])
        after = SimulationExecution.objects.get(id=ex["id"]).output_snapshot
        self.assertEqual(before, after)
