from django.core.management import call_command
from django.test import TestCase

from apps.curriculum.models import Module, Phase, Topic


class CurriculumSeedTests(TestCase):
    def test_seed_4_phases_15_modules_idempotently(self):
        # Simulate an old 18-module database: seed must remove 16-18.
        phase = Phase.objects.create(number=4, title="Capstone")
        for n in (16, 17, 18):
            Module.objects.create(number=n, phase=phase, title=f"Old {n}")
        call_command("seed_curriculum")
        call_command("seed_curriculum")
        self.assertEqual(Phase.objects.count(), 4)
        self.assertEqual(Module.objects.count(), 15)
        self.assertFalse(Module.objects.filter(number__gt=15).exists())
        self.assertEqual(
            [p.title for p in Phase.objects.order_by("number")],
            ["Digital Marketing Execution", "AI-Powered Marketing",
             "AI Agent Development & Automation", "Final Practical Capstone"])
        self.assertEqual(Module.objects.get(number=1).title, "Brand Setup & Market Research")
        self.assertEqual(Module.objects.get(number=10).title,
                         "AI Marketing Tools & Prompt Execution")
        self.assertEqual(Module.objects.get(number=14).title,
                         "AI Analytics, CRM & Responsible Automation")
        capstone = Module.objects.get(number=15)
        self.assertEqual(capstone.phase.number, 4)
        self.assertEqual(capstone.title, "Complete AI-Powered Digital Marketing Project")
        # Every module has chapters, each with a draft lesson + activity,
        # plus boss questions and an assignment.
        self.assertEqual(Topic.objects.count(), 124)
        for module in Module.objects.all():
            self.assertGreater(module.topics.count(), 0, module.number)
            self.assertGreaterEqual(module.questions.count(), 2, module.number)
            self.assertEqual(module.assignments.count(), 1, module.number)
            for topic in module.topics.all():
                self.assertEqual(topic.lessons.count(), 1, topic.title)
                self.assertTrue(topic.lessons.get().is_draft)
                self.assertEqual(topic.activities.count(), 1, topic.title)
        # Module 14 keeps its three practical parts.
        titles = list(Module.objects.get(number=14).topics.values_list("title", flat=True))
        self.assertTrue(any(t.startswith("Part A:") for t in titles))
        self.assertTrue(any(t.startswith("Part B:") for t in titles))
        self.assertTrue(any(t.startswith("Part C:") for t in titles))
