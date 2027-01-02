"""Certificate/XP/badges, boss depth/scoring, leaderboard rank.

Audit fix 2026-12-31: completed student had no certificate/XP/badges,
boss was 2 questions, leaderboard had no XP/rank for the viewer.
"""
from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APITestCase

from apps.assessments.models import AssessmentAttempt
from apps.curriculum.management.commands.seed_curriculum import (
    curriculum_needs_seed,
)
from apps.curriculum.models import Module, Question, Topic
from apps.progress.models import ModuleProgress, StepCompletion, XPLedger
from apps.simulators.models import SimulationRun

User = get_user_model()
PW = "StrongPass123!"


class CertificateBossTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_curriculum")

    def make_user(self, email, **kw):
        return User.objects.create_user(
            username=email.split("@")[0], email=email, password=PW,
            role="student", **kw)

    def master(self, user, numbers, score=90):
        for n in numbers:
            ModuleProgress.objects.update_or_create(
                user=user, module=Module.objects.get(number=n),
                defaults={"status": "mastered", "best_score": score})

    # ---------------------------------------------------------- boss
    def test_every_module_boss_has_at_least_8_questions(self):
        self.assertEqual(Module.objects.count(), 18)
        for module in Module.objects.all():
            questions = list(module.questions.all())
            self.assertGreaterEqual(len(questions), 8, module.number)
            self.assertEqual(len({q.text for q in questions}),
                             len(questions), module.number)
            for q in questions:
                self.assertGreaterEqual(len(q.choices), 3, q.text)
                self.assertTrue(0 <= q.correct_index < len(q.choices))
                self.assertNotIn("DRAFT", q.text)
        self.assertFalse(curriculum_needs_seed())

    def test_boss_questions_hide_answers_and_show_pass_threshold(self):
        u = self.make_user("bossq@test.com")
        self.client.force_authenticate(u)
        r = self.client.get("/api/v1/assessments/modules/1/questions/")
        self.assertEqual(r.status_code, 200)
        self.assertGreaterEqual(len(r.data), 8)
        self.assertTrue(all("correct_index" not in q for q in r.data))
        self.assertEqual(r.headers["X-Boss-Pass-Score"], "80")
        self.assertEqual(int(r.headers["X-Boss-Question-Count"]), len(r.data))
        detail = self.client.get("/api/v1/curriculum/modules/1/")
        self.assertEqual(detail.data["boss_pass_score"], 80)
        self.assertEqual(detail.data["boss_question_count"], len(r.data))

    def test_boss_scoring_pass_and_fail(self):
        u = self.make_user("bossscore@test.com")
        self.client.force_authenticate(u)
        module = Module.objects.get(number=1)
        questions = list(module.questions.all())
        wrong = {str(q.id): (q.correct_index + 1) % len(q.choices)
                 for q in questions}
        r = self.client.post("/api/v1/assessments/modules/1/submit/",
                             {"answers": wrong,
                              "idempotency_key": "boss-fail-1"}, format="json")
        self.assertEqual((r.data["score"], r.data["passed"],
                          r.data["pass_score"], r.data["correct_count"]),
                         (0, False, 80, 0))
        self.assertEqual(r.data["question_count"], len(questions))
        self.assertFalse(ModuleProgress.objects.filter(
            user=u, module=module, status="mastered").exists())
        right = {str(q.id): q.correct_index for q in questions}
        r = self.client.post("/api/v1/assessments/modules/1/submit/",
                             {"answers": right,
                              "idempotency_key": "boss-pass-1"}, format="json")
        self.assertEqual((r.data["score"], r.data["passed"],
                          r.data["correct_count"]),
                         (100, True, len(questions)))
        self.assertTrue(ModuleProgress.objects.filter(
            user=u, module=module, status="mastered").exists())

    def test_reseed_tops_up_existing_db_without_touching_progress(self):
        u = self.make_user("reseed@test.com")
        self.master(u, [1])
        AssessmentAttempt.objects.create(
            user=u, module=Module.objects.get(number=1), score=100,
            passed=True, answers={}, idempotency_key="reseed-attempt")
        XPLedger.objects.create(user=u, amount=100, reason="mastery",
                                idempotency_key=f"mastery:{u.id}:1")
        # Simulate the old production DB: only 2 questions per module.
        for module in Module.objects.all():
            keep = list(module.questions.order_by("id")[:2]
                        .values_list("id", flat=True))
            module.questions.exclude(id__in=keep).delete()
        self.assertTrue(curriculum_needs_seed())
        call_command("seed_curriculum")
        self.assertFalse(curriculum_needs_seed())
        for module in Module.objects.all():
            self.assertGreaterEqual(module.questions.count(), 8,
                                    module.number)
        # Student state untouched by the top-up seed.
        self.assertTrue(ModuleProgress.objects.filter(
            user=u, module__number=1, status="mastered").exists())
        self.assertEqual(AssessmentAttempt.objects.filter(user=u).count(), 1)
        self.assertEqual(XPLedger.objects.filter(user=u).count(), 1)

    # --------------------------------------------------- certificate
    def test_certificate_requires_auth_and_fresh_student_not_eligible(self):
        self.assertIn(self.client.get(
            "/api/v1/progress/certificate/").status_code, (401, 403))
        u = self.make_user("fresh@test.com")
        self.client.force_authenticate(u)
        r = self.client.get("/api/v1/progress/certificate/")
        self.assertEqual(r.status_code, 200)
        self.assertFalse(r.data["eligible"])
        self.assertEqual(r.data["student_email"], "fresh@test.com")
        self.assertEqual((r.data["xp"], r.data["modules_mastered"],
                          r.data["chapters_completed"]), (0, 0, 0))
        self.assertIsNone(r.data["issued_date"])
        self.assertEqual(r.data["simulator_best"], {})
        self.assertTrue(all(not b["earned"] for b in r.data["badges"]))
        self.assertIn("0/18", r.data["career_summary"])

    def test_certificate_xp_and_badges_from_real_progress(self):
        u = self.make_user("partial@test.com")
        self.master(u, [1, 6, 7, 9, 12])
        topics = list(Topic.objects.filter(module__number=1)[:3])
        for topic in topics:
            StepCompletion.objects.create(user=u, topic=topic, step="learn")
        SimulationRun.objects.create(
            user=u, scenario="scenario-attempt-metalab",
            inputs={"tool_id": "metalab"},
            result={"score": 84, "passed": True},
            idempotency_key="sim-partial-1")
        SimulationRun.objects.create(
            user=u, scenario="scenario-attempt-ga4lab",
            inputs={"tool_id": "ga4lab"},
            result={"score": 40, "passed": False},
            idempotency_key="sim-partial-2")
        self.client.force_authenticate(u)
        r = self.client.get("/api/v1/progress/certificate/")
        self.assertFalse(r.data["eligible"])
        self.assertEqual(r.data["modules_mastered"], 5)
        self.assertEqual(r.data["chapters_completed"], 3)
        # No ledger: floor 3x10 + 5x100 = 530, + 1 passed sim x50 = 580.
        self.assertEqual(r.data["xp"], 580)
        self.assertEqual(r.data["simulator_best"],
                         {"ga4lab": 40, "metalab": 84})
        badges = {b["id"]: b["earned"] for b in r.data["badges"]}
        self.assertEqual(badges, {
            "first-module": True, "ads-specialist": True,
            "analytics-pro": True, "ai-agent-builder": True,
            "automation-builder": False, "simulator-star": False,
            "capstone-complete": False, "course-complete": False})
        # Summary alias returns the same real payload for the home screen.
        s = self.client.get("/api/v1/progress/summary/")
        self.assertEqual(s.data["xp"], 580)

    def test_certificate_eligible_at_18_of_18_with_ledger_xp(self):
        u = self.make_user("done@test.com", college_name="Test College")
        self.master(u, range(1, 19), score=95)
        for topic in Topic.objects.all():
            StepCompletion.objects.create(user=u, topic=topic, step="learn")
            XPLedger.objects.create(
                user=u, amount=10, reason="step",
                idempotency_key=f"step:{u.id}:{topic.id}:learn")
        for n in range(1, 19):
            XPLedger.objects.create(
                user=u, amount=100, reason="mastery",
                idempotency_key=f"mastery:{u.id}:{n}")
        for i, tool in enumerate(
                ["brandlab", "metalab", "ga4lab", "agentbuilder",
                 "capstonelab"]):
            SimulationRun.objects.create(
                user=u, scenario=f"scenario-attempt-{tool}",
                inputs={"tool_id": tool},
                result={"score": 90, "passed": True},
                idempotency_key=f"sim-done-{i}")
        self.client.force_authenticate(u)
        r = self.client.get("/api/v1/progress/certificate/")
        self.assertTrue(r.data["eligible"])
        self.assertEqual(r.data["modules_mastered"], 18)
        self.assertEqual(r.data["chapters_completed"], 108)
        # Ledger 108x10 + 18x100 = 2880 (= floor), + 5 passed sims x50.
        self.assertEqual(r.data["xp"], 2880 + 250)
        self.assertTrue(all(b["earned"] for b in r.data["badges"]))
        self.assertIsNotNone(r.data["issued_date"])
        self.assertIn("Completed all 18 modules", r.data["career_summary"])
        self.assertEqual(len(r.data["career_skills"]), 18)
        self.assertEqual(r.data["simulator_best"]["capstonelab"], 90)

    def test_passed_boss_attempt_counts_toward_mastery(self):
        u = self.make_user("attemptonly@test.com")
        AssessmentAttempt.objects.create(
            user=u, module=Module.objects.get(number=1), score=80,
            passed=True, answers={}, idempotency_key="attempt-only-1")
        self.client.force_authenticate(u)
        r = self.client.get("/api/v1/progress/certificate/")
        self.assertEqual(r.data["modules_mastered"], 1)
        self.assertEqual(r.data["xp"], 100)
        self.assertTrue({b["id"]: b["earned"]
                         for b in r.data["badges"]}["first-module"])

    # --------------------------------------------------- leaderboard
    def test_leaderboard_xp_rank_and_opt_in(self):
        top = self.make_user("top@test.com", leaderboard_opt_in=True)
        self.master(top, [1, 2, 3])          # floor XP 300
        me = self.make_user("me@test.com", leaderboard_opt_in=True)
        self.master(me, [1])                 # floor XP 100
        hidden = self.make_user("hidden@test.com")  # not opted in
        self.master(hidden, range(1, 19))
        self.client.force_authenticate(me)
        r = self.client.get("/api/v1/progress/leaderboard/")
        self.assertEqual([row["username"] for row in r.data],
                         ["top", "me"])
        self.assertEqual([(row["rank"], row["xp"], row["is_self"])
                          for row in r.data],
                         [(1, 300, False), (2, 100, True)])
        self.assertEqual(r.headers["X-Own-Rank"], "2")
        self.assertEqual(r.headers["X-Own-XP"], "100")
        self.assertEqual(r.headers["X-Own-Opted-In"], "true")
        # Not opted in: never listed, but own XP still reported privately.
        self.client.force_authenticate(hidden)
        r = self.client.get("/api/v1/progress/leaderboard/")
        self.assertNotIn("hidden", [row["username"] for row in r.data])
        self.assertEqual(r.headers["X-Own-Rank"], "")
        self.assertEqual(r.headers["X-Own-XP"], "1800")
        self.assertEqual(r.headers["X-Own-Opted-In"], "false")
