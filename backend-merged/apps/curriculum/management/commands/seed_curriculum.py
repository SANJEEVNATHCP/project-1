"""Seed the 15-module curriculum (user brief 2026-12-31).

4 phases / 15 modules, exact module + chapter titles from
curriculum_phase1-4 data modules. Phase 2 ships titles only, so draft
lessons/activities/questions/assignment are generated here. All content
is DRAFT — trainer verification required. Idempotent and self-healing:
re-running updates titles/content and removes old Modules 16-18.
"""
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.curriculum import curriculum_phase1 as p1
from apps.curriculum import curriculum_phase2 as p2
from apps.curriculum import curriculum_phase3 as p3
from apps.curriculum import curriculum_phase4 as p4
from apps.curriculum.models import Activity, Assignment, Lesson, Module, Phase, Question, Topic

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


class Command(BaseCommand):
    help = ("Idempotent seed: 4 phases, 15 modules with exact chapters, draft "
            "lesson/activity/questions/assignment per module. Removes old "
            "Modules 16-18. Trainer must replace/verify draft content.")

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
                Lesson.objects.update_or_create(
                    topic=topic, title=t["lesson"]["title"],
                    defaults={"body": t["lesson"]["body"],
                              "is_draft": t["lesson"].get("is_draft", True)})
                topic.lessons.exclude(title=t["lesson"]["title"]).delete()
                Activity.objects.update_or_create(
                    topic=topic, title=t["activity"]["title"],
                    defaults={"instructions": t["activity"]["instructions"],
                              "xp": t["activity"].get("xp", 10)})
                topic.activities.exclude(title=t["activity"]["title"]).delete()
            texts = [q["text"] for q in data["questions"]]
            module.questions.exclude(text__in=texts).delete()
            for q in data["questions"]:
                Question.objects.update_or_create(
                    module=module, text=q["text"],
                    defaults={"choices": q["choices"], "correct_index": q["correct_index"]})
            Assignment.objects.update_or_create(
                module=module, title=data["assignment"]["title"],
                defaults={"instructions": data["assignment"]["instructions"]})
            module.assignments.exclude(title=data["assignment"]["title"]).delete()
        topics = sum(len(m["topics"]) for m in MODULES)
        self.stdout.write(self.style.SUCCESS(
            f"Seeded 4 phases / 15 modules / {topics} chapters "
            "(draft content, trainer verification required)."))
