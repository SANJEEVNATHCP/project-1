"""Seed original-PDF curriculum: 4 phases / 18 modules.

Module titles, Student Tasks, steps and deliverables come from
curriculum_pdf18 (DIGITAL_MARKETING_WITH_AGENT_AI_GUIDE.pdf). One
practice brand is carried Module 1 to Module 18 capstone. Boss pass
and scenario mastery are 80%. Idempotent: re-running updates
titles/content and removes modules above 18; attempts/progress/XP
are never touched. is_draft is internal trainer-verification metadata.
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.curriculum import curriculum_pdf18 as pdf
from apps.curriculum.boss_questions import EXTRA_BOSS_QUESTIONS
from apps.curriculum.models import Activity, Assignment, Lesson, Module, Phase, Question, Topic

PHASES = pdf.PHASES
MODULES = pdf.MODULES


def _clean(text):
    return (text or "").strip()

# Every module's boss tops up to 10 questions (audit fix 2026-12-31):
# PDF data has 2 per module, extras top up to 8-10.
# Existing question texts are kept, so re-seeding an existing Postgres
# only ADDS rows; attempts/progress/XP are never touched.
MIN_BOSS_QUESTIONS = 8


def _all_questions(data):
    """Phase questions + extras, deduped, answer position normalised.

    Legacy questions almost all had the correct answer first (M15: 9/10),
    which students can pattern-guess. Choices are deterministically
    rotated by question text so the correct position varies; the same
    text always seeds the same order (idempotent re-seed).
    """
    import hashlib

    extra = [{"text": text, "choices": list(choices), "correct_index": idx}
             for text, choices, idx in EXTRA_BOSS_QUESTIONS.get(data["number"], [])]
    seen, merged = set(), []
    for q in list(data["questions"]) + extra:
        text = _clean(q["text"])
        if text in seen:
            continue
        seen.add(text)
        choices = list(q["choices"])
        correct = choices[q["correct_index"]]
        target = int(hashlib.md5(text.encode()).hexdigest(), 16) % len(choices)
        rest = [c for i, c in enumerate(choices) if i != q["correct_index"]]
        rotated = rest[:target] + [correct] + rest[target:]
        merged.append({"text": text, "choices": rotated,
                       "correct_index": target})
    return merged


def curriculum_needs_seed():
    """True when an existing DB is missing curriculum/boss content.

    Bootstrap uses this so new boss questions seed into an EXISTING
    Postgres on deploy, not only into a fresh database.
    """
    from django.db.models import Count

    if Module.objects.count() < 18 or Topic.objects.count() < pdf.TOPIC_COUNT:
        return True
    if Module.objects.exclude(boss_pass_score=80).exists():
        return True
    if Module.objects.get(number=18).title != pdf.MODULES[-1]["title"]:
        return True
    return Module.objects.annotate(qc=Count("questions")).filter(
        qc__lt=MIN_BOSS_QUESTIONS).exists()


class Command(BaseCommand):
    help = "Idempotent seed: original PDF 4 phases / 18 modules / tasks."

    @transaction.atomic
    def handle(self, *args, **options):
        Module.objects.filter(number__gt=18).delete()
        Phase.objects.filter(number__gt=4).delete()
        phases = {}
        for number, title in PHASES:
            phase, _ = Phase.objects.update_or_create(number=number, defaults={"title": title})
            phases[number] = phase
        for data in MODULES:
            module, _ = Module.objects.update_or_create(
                number=data["number"],
                defaults={"phase": phases[data["phase"]], "title": data["title"],
                          "boss_pass_score": 80})
            orders = [t["order"] for t in data["topics"]]
            module.topics.exclude(order__in=orders).delete()
            for t in data["topics"]:
                topic, _ = Topic.objects.update_or_create(
                    module=module, order=t["order"], defaults={"title": t["title"]})
                Lesson.objects.update_or_create(
                    topic=topic, title=t["lesson"]["title"],
                    defaults={"body": _clean(t["lesson"]["body"]),
                              "is_draft": t["lesson"].get("is_draft", True)})
                topic.lessons.exclude(title=t["lesson"]["title"]).delete()
                Activity.objects.update_or_create(
                    topic=topic, title=t["activity"]["title"],
                    defaults={"instructions": _clean(t["activity"]["instructions"]),
                              "xp": t["activity"].get("xp", 10)})
                topic.activities.exclude(title=t["activity"]["title"]).delete()
            questions = _all_questions(data)
            texts = [q["text"] for q in questions]
            module.questions.exclude(text__in=texts).delete()
            for q in questions:
                Question.objects.update_or_create(
                    module=module, text=q["text"],
                    defaults={"choices": q["choices"], "correct_index": q["correct_index"]})
            Assignment.objects.update_or_create(
                module=module, title=data["assignment"]["title"],
                defaults={"instructions": _clean(data["assignment"]["instructions"])})
            module.assignments.exclude(title=data["assignment"]["title"]).delete()
        topics = sum(len(m["topics"]) for m in MODULES)
        questions = sum(len(_all_questions(m)) for m in MODULES)
        self.stdout.write(self.style.SUCCESS(
            f"Seeded 4 phases / 18 modules / {topics} topics "
            f"({questions} boss questions, pass 80)."))
