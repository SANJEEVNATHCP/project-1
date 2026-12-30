from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.curriculum.models import LearningUnit
from apps.progress.models import StudentLearningStepProgress
from apps.progress.services import STEP_KEYS, ProgressionService


class LearningPlayerService:
    @staticmethod
    def get_player_payload(student, module_number: int) -> dict:
        if module_number == 10:
            from apps.curriculum.module10_seed import Module10SeedService

            Module10SeedService.ensure_module10_seeded()
        elif module_number == 11:
            from apps.curriculum.module11_seed import Module11SeedService

            Module11SeedService.ensure_module11_seeded()

        detail = ProgressionService.get_module_detail(student, module_number)
        units = list(
            LearningUnit.objects.filter(module__number=module_number).order_by("order_index")
        )
        units_payload = [
            {
                "id": str(u.id),
                "order_index": u.order_index,
                "title": u.title,
                "unit_type": u.unit_type,
                "content_markdown": u.content_markdown,
                "real_world_examples": u.real_world_examples,
                "ai_agent_connection": u.ai_agent_connection,
                "key_takeaways": u.key_takeaways,
                "content_blocks": u.content_blocks,
                "interactive_config": u.interactive_config,
            }
            for u in units
        ]
        overview = ProgressionService.get_overview(student)
        return {
            "course_title": overview["course_title"],
            "module": detail,
            "has_content": len(units_payload) > 0,
            "learning_units": units_payload,
        }

    @staticmethod
    @transaction.atomic
    def save_step_progress(student, module_number: int, step_type: str, activity_state: dict) -> dict:
        if step_type not in STEP_KEYS:
            raise ValidationError({"step_type": ["Invalid learning step."]})

        mp = ProgressionService._get_accessible_module_progress(student, module_number)
        step_obj = mp.step_progress.get(step_type=step_type)
        if step_obj.status == StudentLearningStepProgress.Status.NOT_STARTED:
            # Only allow saving in-progress state on current or already-started steps
            if mp.current_step != step_type:
                raise ValidationError({"step": ["Cannot save progress on a locked future step."]})
            step_obj.status = StudentLearningStepProgress.Status.IN_PROGRESS
            step_obj.started_at = timezone.now()

        merged_state = {**(step_obj.activity_state or {}), **(activity_state or {})}
        step_obj.activity_state = merged_state
        step_obj.save()

        return {
            "step_type": step_obj.step_type,
            "status": step_obj.status,
            "activity_state": step_obj.activity_state,
        }
