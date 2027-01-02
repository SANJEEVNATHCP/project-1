from django.core.management import call_command
from django.test import TestCase

from apps.curriculum.curriculum_pdf18 import TOPIC_COUNT
from apps.curriculum.models import Module, Phase, Topic


class CurriculumSeedTests(TestCase):
    def test_seed_original_pdf_18_modules_idempotently(self):
        phase = Phase.objects.create(number=4, title="Old")
        Module.objects.create(number=19, phase=phase, title="Old 19")
        call_command("seed_curriculum")
        call_command("seed_curriculum")
        self.assertEqual(Phase.objects.count(), 4)
        self.assertEqual(Module.objects.count(), 18)
        self.assertFalse(Module.objects.filter(number__gt=18).exists())
        self.assertEqual(
            [p.title for p in Phase.objects.order_by("number")],
            ["Master Digital Marketing", "Understand & Apply AI",
             "Learn AI Agents for Marketing", "Build Your Capstone"])
        self.assertEqual(Module.objects.get(number=1).title,
                         "Digital Marketing Fundamentals")
        self.assertEqual(Module.objects.get(number=15).title,
                         "AI Agent for Marketing Analytics & Reporting")
        self.assertEqual(Module.objects.get(number=16).title,
                         "AI Agent for CRM & Lead Management")
        self.assertEqual(Module.objects.get(number=17).title,
                         "AI Agent Security & Responsible Automation")
        capstone = Module.objects.get(number=18)
        self.assertEqual(capstone.phase.number, 4)
        self.assertIn("Final Capstone", capstone.title)
        self.assertEqual(Topic.objects.count(), TOPIC_COUNT)
        for module in Module.objects.all():
            self.assertEqual(module.boss_pass_score, 80, module.number)
            self.assertGreater(module.topics.count(), 0, module.number)
            self.assertGreaterEqual(module.questions.count(), 8, module.number)
            self.assertEqual(module.assignments.count(), 1, module.number)
            assignment = module.assignments.get()
            self.assertIn("Student Task", assignment.title)
            self.assertIn("practice brand", assignment.instructions)
            self.assertIn("Deliverable:", assignment.instructions)
            self.assertIn("80%", assignment.instructions)
            for topic in module.topics.all():
                self.assertEqual(topic.lessons.count(), 1, topic.title)
                self.assertTrue(topic.lessons.get().is_draft)
                self.assertEqual(topic.activities.count(), 1, topic.title)
