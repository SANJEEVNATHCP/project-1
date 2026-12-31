from django.core.management.base import BaseCommand
from django.db import transaction
from apps.curriculum.models import Activity, Assignment, Lesson, Module, Phase, Question, Topic

PHASES = [(1, "Digital Marketing Foundations"), (2, "Understand and Apply AI"),
          (3, "AI Agents and Automation"), (4, "Capstone")]
MODULES = [
    (1, 1, "Business Strategy and Practice Brand"), (2, 1, "Landing Pages and CRO"),
    (3, 1, "SEO and AEO"), (4, 1, "Content Marketing"), (5, 1, "Social Media Marketing"),
    (6, 1, "Google Ads"), (7, 1, "Meta Ads"), (8, 1, "Email and WhatsApp Marketing"),
    (9, 1, "Analytics and GA4"), (10, 2, "AI Fundamentals for Marketers"),
    (11, 2, "Prompt Engineering for Marketing"), (12, 3, "AI Agent Design"),
    (13, 3, "AI Agent Workflows"), (14, 3, "No-Code Automation"),
    (15, 3, "AI Analytics and Reporting"), (16, 3, "CRM and Lead Management"),
    (17, 3, "AI Security and Governance"), (18, 4, "Capstone Portfolio Delivery"),
]


class Command(BaseCommand):
    help = "Idempotent seed: 4 phases, 18 modules, placeholder DRAFT lesson/activity/questions/assignment per module. Trainer must replace/verify draft content."
    @transaction.atomic
    def handle(self, *args, **options):
        phases = {n: Phase.objects.get_or_create(number=n, defaults={"title": t})[0] for n, t in PHASES}
        for number, phase_no, title in MODULES:
            module, _ = Module.objects.get_or_create(
                number=number, defaults={"phase": phases[phase_no], "title": title, "boss_pass_score": 70})
            topic, _ = Topic.objects.get_or_create(module=module, order=1, defaults={"title": f"{title} — Core Concepts"})
            Lesson.objects.get_or_create(topic=topic, title=f"{title} introduction", defaults={
                "body": "DRAFT placeholder lesson — trainer verification required before student use.",
                "is_draft": True})
            Activity.objects.get_or_create(topic=topic, title=f"{title} practice activity",
                                           defaults={"instructions": "DRAFT placeholder activity.", "xp": 10})
            if not module.questions.exists():
                Question.objects.bulk_create([
                    Question(module=module, text=f"DRAFT: What is the main goal of {title}?",
                             choices=["Measure and improve outcomes", "Spend without tracking", "Copy competitors blindly"],
                             correct_index=0),
                    Question(module=module, text="DRAFT: Simulated practice data should be…",
                             choices=["Labelled as simulated", "Presented as real client data"],
                             correct_index=0)])
            Assignment.objects.get_or_create(module=module, title=f"{title} deliverable",
                                             defaults={"instructions": "DRAFT placeholder assignment."})
        self.stdout.write(self.style.SUCCESS("Seeded 4 phases / 18 modules (draft content, trainer verification required)."))
