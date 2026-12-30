"""Prompt 25 registry tests."""
from django.test import TestCase
from rest_framework.test import APIClient

from apps.progress.models import StudentModuleProgress
from apps.simulator_engine.definitions import DEFINITIONS, definition_counts, ensure_simulation_registry
from apps.simulators.models import Simulation


def _register(client, email, role="student"):
    reg = client.post("/api/v1/auth/register/", {
        "full_name": "Registry Tester", "email": email,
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


VALID = {"monthly_budget": 20000, "aov": 1499, "avg_cpc": 25}


class SimulationRegistryTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        ensure_simulation_registry()

    def test_all_18_modules_registered_unique_and_phases_correct(self):
        rows = Simulation.objects.all()
        self.assertEqual(rows.count(), 19)  # 18 main + 1 supporting (budget calculator)
        main_modules = sorted(r.module.number for r in rows.filter(is_main=True))
        self.assertEqual(main_modules, list(range(1, 19)))
        slugs = [r.slug for r in rows]
        self.assertEqual(len(slugs), len(set(slugs)))
        expected_phase = {**{i: 1 for i in range(1, 10)}, 10: 2, 11: 2,
                          **{i: 3 for i in range(12, 18)}, 18: 4}
        for r in rows.filter(is_main=True):
            self.assertEqual(r.module.phase.number, expected_phase[r.module.number], r.slug)
            self.assertTrue(r.required_inputs and r.expected_outputs, r.slug)

    def test_counts_honest(self):
        c = definition_counts()
        self.assertEqual((c["registered"], c["main"], c["supporting"]), (19, 18, 1))
        self.assertEqual(c["tested_or_published"], 4)  # google_ads + budget + M01 + M02 (Prompt 30)
        self.assertEqual(c["ready_for_testing"], 0)
        self.assertEqual(c["planned_or_in_development"], 15)
        self.assertEqual(len(DEFINITIONS), 19)

    def test_student_list_hides_unpublished_but_module_detail_shows_planned(self):
        _register(self.client, "reg1@example.com")
        lst = self.client.get("/api/v1/simulators/engine/simulations/").json()["simulations"]
        self.assertEqual({s["slug"] for s in lst},
                         {"google-ads-search-simulator", "campaign-budget-calculator", "business-marketing-strategy-simulator", "website-landing-page-simulator"})
        self.assertTrue(all(s["is_playable"] for s in lst))
        detail = self.client.get("/api/v1/progress/modules/1/").json()
        sims = detail["simulations"]
        self.assertEqual(len(sims), 1)
        self.assertTrue(sims[0]["is_playable"])  # M01 published in Prompt 29
        self.assertEqual(sims[0]["implementation_status"], "tested")
        # A still-planned module (M03) is visible in detail but never playable.
        from apps.progress.models import StudentModuleProgress as _SMP
        mp3 = _SMP.objects.get(enrollment__student__user__email="reg1@example.com", module__number=3)
        mp3.status = _SMP.Status.IN_PROGRESS; mp3.save(update_fields=["status"])
        d3 = self.client.get("/api/v1/progress/modules/3/").json()
        self.assertFalse(d3["simulations"][0]["is_playable"])
        self.assertEqual(d3["simulations"][0]["implementation_status"], "planned")

    def test_unpublished_cannot_be_started_or_executed(self):
        _register(self.client, "reg2@example.com")
        _unlock(self.client, 3)
        start = self.client.post("/api/v1/simulators/engine/simulations/seo-keyword-research-simulator/start/", {}, format="json")
        self.assertEqual(start.status_code, 403)
        self.assertIn("SIMULATION_NOT_PUBLISHED", str(start.json()))
        exe = self.client.post("/api/v1/simulators/engine/simulations/seo-keyword-research-simulator/execute/", {"title_tag": "x"}, format="json")
        self.assertEqual(exe.status_code, 403)

    def test_admin_catalogue_permissions(self):
        _register(self.client, "reg3@example.com")
        self.assertEqual(self.client.get("/api/v1/simulators/engine/catalogue/").status_code, 403)
        _register(self.client, "regadmin@example.com", role="admin")
        res = self.client.get("/api/v1/simulators/engine/catalogue/")
        self.assertEqual(res.status_code, 200, res.content[:300])
        self.assertEqual(res.json()["counts"]["registered"], 19)
        self.assertEqual(len(res.json()["simulations"]), 19)

    def test_module6_integrations_preserved(self):
        _register(self.client, "reg4@example.com")
        _unlock(self.client, 6)
        # legacy Google Ads dashboard/draft still works
        self.assertEqual(self.client.get("/api/v1/simulators/google-ads/draft/").status_code, 200)
        # generic budget engine still executes
        ex = self.client.post("/api/v1/simulators/engine/simulations/campaign-budget-calculator/execute/", VALID, format="json").json()
        self.assertEqual(ex["status"], "completed", ex)
        # module detail exposes both M06 simulations
        detail = self.client.get("/api/v1/progress/modules/6/").json()
        self.assertEqual({s["slug"] for s in detail["simulations"]},
                         {"google-ads-search-simulator", "campaign-budget-calculator"})

    def test_progression_still_locked_sequence(self):
        _register(self.client, "reg5@example.com")
        # Module 2 detail still locked before Module 1 mastered
        self.assertEqual(self.client.get("/api/v1/progress/modules/2/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/progress/modules/1/").status_code, 200)
