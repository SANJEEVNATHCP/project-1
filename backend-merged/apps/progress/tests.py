from django.contrib.auth import get_user_model
from django.core.management import call_command
from rest_framework.test import APITestCase
from apps.curriculum.models import Assignment, Module
from apps.progress.models import ModuleProgress, XPLedger
from apps.simulators.engine import run_google_ads
from apps.submissions.models import Submission

User = get_user_model()
PW = "StrongPass123!"

class MergedBackendTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("seed_curriculum")

    def make_user(self, email, role="student", **kw):
        return User.objects.create_user(username=email.split("@")[0], email=email, password=PW, role=role, **kw)

    def test_registration_forces_student_role(self):
        r = self.client.post("/api/v1/auth/register/",
                             {"email": "a@test.com", "password": PW, "role": "admin"}, format="json")
        self.assertEqual(r.status_code, 201)
        self.assertEqual(r.data["role"], "student")
        self.assertEqual(User.objects.get(email="a@test.com").role, "student")

    def test_locked_module_403(self):
        u = self.make_user("b@test.com"); self.client.force_authenticate(u)
        self.assertEqual(self.client.get("/api/v1/curriculum/modules/2/").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/curriculum/modules/1/").status_code, 200)

    def test_mastery_unlock_and_xp_idempotency(self):
        u = self.make_user("c@test.com"); self.client.force_authenticate(u)
        module = Module.objects.get(number=1)
        answers = {str(q.id): q.correct_index for q in module.questions.all()}
        payload = {"answers": answers, "idempotency_key": "test-attempt-1"}
        r1 = self.client.post("/api/v1/assessments/modules/1/submit/", payload, format="json")
        r2 = self.client.post("/api/v1/assessments/modules/1/submit/", payload, format="json")
        self.assertEqual((r1.data["score"], r1.data["passed"]), (100, True))
        self.assertTrue(r2.data["duplicate"])
        self.assertEqual(XPLedger.objects.filter(user=u, idempotency_key=f"mastery:{u.id}:1").count(), 1)
        self.assertTrue(ModuleProgress.objects.filter(user=u, module__number=1, status="mastered").exists())
        self.assertEqual(self.client.get("/api/v1/curriculum/modules/2/").status_code, 200)

    def test_questions_hide_answers(self):
        u = self.make_user("d@test.com"); self.client.force_authenticate(u)
        r = self.client.get("/api/v1/assessments/modules/1/questions/")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(all("correct_index" not in q for q in r.data))

    def test_staff_sees_only_assigned_students(self):
        staff = self.make_user("staff@test.com", role="staff")
        mine = self.make_user("mine@test.com", assigned_staff=staff)
        other = self.make_user("other@test.com")
        assignment = Assignment.objects.first()
        Submission.objects.create(user=mine, assignment=assignment, text="mine")
        Submission.objects.create(user=other, assignment=assignment, text="other")
        self.client.force_authenticate(staff)
        r = self.client.get("/api/v1/submissions/staff/queue/")
        texts = [s["text"] for s in r.data["results"]]
        self.assertEqual(texts, ["mine"])

    def test_google_ads_deterministic(self):
        inputs = {"daily_budget_inr": 650,
                  "keywords": [{"text": "cotton kurti", "match_type": "exact"},
                               {"text": "kurti online", "match_type": "phrase"},
                               {"text": "women clothing", "match_type": "broad"}],
                  "headlines": ["A", "B", "C", "D", "E"], "negatives": ["free"]}
        self.assertEqual(run_google_ads(inputs), run_google_ads(inputs))
        over = run_google_ads({**inputs, "daily_budget_inr": 1000})
        self.assertIn("budget_over_cap", over["critical_failures"])

    def test_step_xp_idempotent_and_leaderboard_opt_in(self):
        u = self.make_user("e@test.com"); self.client.force_authenticate(u)
        topic_id = Module.objects.get(number=1).topics.first().id
        for _ in range(2):
            self.client.post("/api/v1/progress/steps/complete/",
                             {"topic_id": topic_id, "step": "learn"}, format="json")
        self.assertEqual(XPLedger.objects.filter(user=u).count(), 1)
        self.assertEqual(self.client.get("/api/v1/progress/leaderboard/").data, [])
        self.client.patch("/api/v1/auth/me/", {"leaderboard_opt_in": True}, format="json")
        self.assertEqual(len(self.client.get("/api/v1/progress/leaderboard/").data), 1)
