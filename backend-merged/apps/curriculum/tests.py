from django.core.management import call_command
from django.test import TestCase

from apps.curriculum.models import Module, Phase


class CurriculumSeedTests(TestCase):
    def test_seed_4_phases_18_modules_idempotently(self):
        call_command("seed_curriculum")
        call_command("seed_curriculum")
        self.assertEqual(Phase.objects.count(), 4)
        self.assertEqual(Module.objects.count(), 18)
        self.assertFalse(Module.objects.filter(number=19).exists())
        self.assertEqual(Module.objects.get(number=18).phase.number, 4)
