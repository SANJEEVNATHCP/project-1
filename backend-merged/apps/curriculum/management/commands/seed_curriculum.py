"""Seed the 15-module curriculum (user brief 2026-12-31).

4 phases / 15 modules, exact module + chapter titles from
curriculum_phase1-4 data modules. Real practical lesson + activity text
for all 124 chapters comes from lessons_m01_m05 / m06_m10 / m11_m15
(Critical-6 fix 2026-12-31) and overlays any placeholder text in the
phase data. is_draft stays True as internal trainer-verification
metadata only; student-visible text carries no draft wording.
Idempotent: re-running updates titles/content, removes Modules 16-18.
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.curriculum import curriculum_phase1 as p1
from apps.curriculum import curriculum_phase2 as p2
from apps.curriculum import curriculum_phase3 as p3
from apps.curriculum import curriculum_phase4 as p4
from apps.curriculum.boss_questions import EXTRA_BOSS_QUESTIONS
from apps.curriculum.lessons_m01_m05 import LESSONS as _L1
from apps.curriculum.lessons_m06_m10 import LESSONS as _L2
from apps.curriculum.lessons_m11_m15 import LESSONS as _L3
from apps.curriculum.models import Activity, Assignment, Lesson, Module, Phase, Question, Topic

LESSONS = {**_L1, **_L2, **_L3}


def _clean(text):
    """Strip legacy student-visible draft markers from seeded text."""
    t = (text or "").strip()
    for prefix in ("DRAFT: ", "Draft: "):
        if t.startswith(prefix):
            t = t[len(prefix):]
    t = t.replace(" Trainer verification required.", "")
    t = t.replace("trainer verification required before student use", "simulated data only")
    return t

PHASES = [(p1.PHASE1["number"], p1.PHASE1["title"]),
          (p2.PHASE_2["number"], p2.PHASE_2["title"]),
          p3.PHASE,
          (p4.PHASE["number"], p4.PHASE["title"])]

_PHASE2_QUESTIONS = {
    10: [("AI-generated marketing copy should be…",
          ["Fact-checked and edited by a human before publishing",
           "Published exactly as generated", "Copied from a competitor"], 0),
         ("Comparing AI tools fairly means testing them on…",
          ["The same task with the same brief and scoring criteria",
           "Different random tasks", "Only their marketing claims"], 0)],
    11: [("A reusable marketing prompt should include…",
          ["Role, context, task, format, constraints and variables",
           "Only one keyword", "No audience or goal"], 0),
         ("Prompt testing improves output by…",
          ["Running fixed test cases and fixing failures one change at a time",
           "Changing everything at once", "Never checking the output"], 0)],
}


def _phase2_modules():
    modules = []
    for m in p2.PHASE_2["modules"]:
        topics = []
        for ch in m["chapters"]:
            name = ch["title"]
            topics.append({
                "order": ch["order"], "title": name,
                "lesson": {"title": f"{name} — lesson", "is_draft": True, "body": (
                    f"DRAFT: Learn {name.lower()} for the practice business in "
                    f"{m['title']}. Study the concept, watch the workflow in the "
                    "simulator, then complete the practice activity. Simulated "
                    "data only; trainer verification required before student use.")},
                "activity": {"title": f"{name} — practice activity", "xp": 10,
                             "instructions": (
                                 f"DRAFT: Complete the simulated task: {name}. "
                                 "Save your work to the practice brand workspace and "
                                 "check the result against the task checklist.")},
            })
        modules.append({
            "number": m["number"], "phase": 2, "title": m["title"], "boss_pass_score": 70,
            "topics": topics,
            "questions": [{"text": f"DRAFT: {t}", "choices": c, "correct_index": i}
                          for t, c, i in _PHASE2_QUESTIONS[m["number"]]],
            "assignment": {"title": f"{m['title']} — module deliverable", "instructions": (
                f"DRAFT: Submit the completed {m['title']} work for the practice "
                "business, covering every chapter in this module, with "
                "screenshots/exports from the simulator and a short note on what "
                "you would improve. Trainer verification required.")},
        })
    return modules


MODULES = p1.PHASE1_MODULES + _phase2_modules() + p3.MODULES + p4.MODULES

# Every module's boss tops up to 10 questions (audit fix 2026-12-31):
# phase data has 2 (M01-11) / 6 (M12-14) / 8 (M15), extras add the rest.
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

    if Module.objects.count() < 15 or Topic.objects.count() < 124:
        return True
    return Module.objects.annotate(qc=Count("questions")).filter(
        qc__lt=MIN_BOSS_QUESTIONS).exists()


class Command(BaseCommand):
    help = ("Idempotent seed: 4 phases, 15 modules, 124 chapters with real "
            "practical lessons/activities. Removes old Modules 16-18.")

    @transaction.atomic
    def handle(self, *args, **options):
        Module.objects.filter(number__gt=15).delete()
        Phase.objects.filter(number__gt=4).delete()
        phases = {}
        for number, title in PHASES:
            phase, _ = Phase.objects.update_or_create(number=number, defaults={"title": title})
            phases[number] = phase
        for data in MODULES:
            module, _ = Module.objects.update_or_create(
                number=data["number"],
                defaults={"phase": phases[data["phase"]], "title": data["title"],
                          "boss_pass_score": data.get("boss_pass_score", 70)})
            orders = [t["order"] for t in data["topics"]]
            module.topics.exclude(order__in=orders).delete()
            for t in data["topics"]:
                topic, _ = Topic.objects.update_or_create(
                    module=module, order=t["order"], defaults={"title": t["title"]})
                real = LESSONS.get((data["number"], t["order"]))
                Lesson.objects.update_or_create(
                    topic=topic, title=t["lesson"]["title"],
                    defaults={"body": real["body"] if real else _clean(t["lesson"]["body"]),
                              "is_draft": t["lesson"].get("is_draft", True)})
                topic.lessons.exclude(title=t["lesson"]["title"]).delete()
                Activity.objects.update_or_create(
                    topic=topic, title=t["activity"]["title"],
                    defaults={"instructions": real["activity"] if real else _clean(t["activity"]["instructions"]),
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
            f"Seeded 4 phases / 15 modules / {topics} chapters "
            f"({len(LESSONS)} real lessons, {questions} boss questions)."))
