from django.core.paginator import Paginator
from django.db import transaction
from django.db.models import Q
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.ai_services.models import (
    PromptLabPrompt,
    PromptLabTask,
    PromptTemplate,
    PromptTemplateCategory,
    StudentPromptLibraryEntry,
)
from apps.ai_services.module11_templates_seed import Module11TemplatesSeedService
from apps.ai_services.prompt_lab_service import OUTPUT_FORMAT_LABELS, PromptLabService, _clean_text, _validate_examples

CATEGORY_LABELS = dict(PromptTemplateCategory.choices)


def _replace_variables(template_text: str, values: dict[str, str]) -> str:
    result = template_text
    for key, val in values.items():
        result = result.replace(f"[{key}]", val)
    return result


def _clean_tags(raw_tags: object) -> list[str]:
    if not raw_tags:
        return []
    if isinstance(raw_tags, str):
        raw_tags = [t.strip() for t in raw_tags.split(",")]
    if not isinstance(raw_tags, list):
        raise ValidationError({"tags": ["Tags must be a list of short labels."]})
    cleaned = []
    for t in raw_tags[:10]:
        s = str(t).strip()[:40]
        if s and s not in cleaned:
            cleaned.append(s)
    return cleaned


class PromptLibraryService:
    @staticmethod
    def serialize_template(t: PromptTemplate) -> dict:
        return {
            "id": str(t.id),
            "slug": t.slug,
            "order_index": t.order_index,
            "name": t.name,
            "category": t.category,
            "category_label": CATEGORY_LABELS.get(t.category, t.category),
            "description": t.description,
            "marketing_objective": t.marketing_objective,
            "target_audience": t.target_audience,
            "role": t.role,
            "task_instruction": t.task_instruction,
            "context": t.context,
            "constraints": t.constraints,
            "output_format": t.output_format,
            "output_format_label": OUTPUT_FORMAT_LABELS.get(t.output_format, t.output_format),
            "recommended_method": t.recommended_method,
            "variables": t.variables_json,
            "example_completed_prompt": t.example_completed_prompt,
            "when_to_use": t.when_to_use,
            "common_mistakes": t.common_mistakes,
        }

    @staticmethod
    def serialize_library_entry(entry: StudentPromptLibraryEntry) -> dict:
        combined = PromptLabService.build_combined_prompt(
            role=entry.role,
            task_instruction=entry.task_instruction,
            context=entry.context,
            constraints=entry.constraints,
            output_format=entry.output_format,
            prompting_method=entry.prompting_method,
            examples=entry.few_shot_examples_json or [],
        )
        return {
            "id": str(entry.id),
            "title": entry.title,
            "description": entry.description,
            "category": entry.category,
            "category_label": CATEGORY_LABELS.get(entry.category, entry.category),
            "task_id": str(entry.task_id) if entry.task_id else None,
            "task_title": entry.task.title if entry.task else None,
            "source_template_id": str(entry.source_template_id) if entry.source_template_id else None,
            "source_template_name": entry.source_template.name if entry.source_template else None,
            "source_prompt_id": str(entry.source_prompt_id) if entry.source_prompt_id else None,
            "role": entry.role,
            "task_instruction": entry.task_instruction,
            "context": entry.context,
            "constraints": entry.constraints,
            "output_format": entry.output_format,
            "output_format_label": OUTPUT_FORMAT_LABELS.get(entry.output_format, entry.output_format),
            "prompting_method": entry.prompting_method,
            "few_shot_examples": entry.few_shot_examples_json,
            "combined_prompt": combined,
            "tags": entry.tags_json,
            "is_favourite": entry.is_favourite,
            "is_archived": entry.is_archived,
            "reused_count": entry.reused_count,
            "created_at": entry.created_at.isoformat(),
            "updated_at": entry.updated_at.isoformat(),
        }

    @staticmethod
    def list_templates(category: str | None = None, q: str | None = None) -> dict:
        Module11TemplatesSeedService.ensure_templates_seeded()
        qs = PromptTemplate.objects.all()
        if category and category in PromptTemplateCategory.values:
            qs = qs.filter(category=category)
        if q:
            query = q.strip()
            qs = qs.filter(Q(name__icontains=query) | Q(description__icontains=query))
        return {
            "categories": [{"value": k, "label": v} for k, v in PromptTemplateCategory.choices],
            "templates": [PromptLibraryService.serialize_template(t) for t in qs.order_by("order_index")],
        }

    @staticmethod
    def get_template(template_id: str) -> dict:
        Module11TemplatesSeedService.ensure_templates_seeded()
        tpl = PromptTemplate.objects.filter(id=template_id).first()
        if not tpl:
            raise NotFound(detail="Prompt template not found.")
        return PromptLibraryService.serialize_template(tpl)

    @staticmethod
    def populate_template(template_id: str, raw_variables: object) -> dict:
        Module11TemplatesSeedService.ensure_templates_seeded()
        tpl = PromptTemplate.objects.filter(id=template_id).first()
        if not tpl:
            raise NotFound(detail="Prompt template not found.")
        if not isinstance(raw_variables, dict):
            raise ValidationError({"variables": ["Variables must be an object mapping placeholder names to values."]})

        cleaned_vars: dict[str, str] = {}
        missing_keys: list[str] = []
        for var_def in tpl.variables_json:
            key = var_def["key"]
            val = str(raw_variables.get(key) or "").strip()
            if var_def.get("required", True) and not val:
                missing_keys.append(var_def.get("label", key))
            elif len(val) > 500:
                raise ValidationError({"variables": [f"{var_def.get('label', key)} must be 500 characters or fewer."]})
            else:
                cleaned_vars[key] = val

        if missing_keys:
            raise ValidationError({"variables": [f"Please fill in required variables: {', '.join(missing_keys)}."]})

        role = _replace_variables(tpl.role, cleaned_vars)
        task_inst = _replace_variables(tpl.task_instruction, cleaned_vars)
        context = _replace_variables(tpl.context, cleaned_vars)
        constraints = _replace_variables(tpl.constraints, cleaned_vars)
        combined = PromptLabService.build_combined_prompt(
            role=role,
            task_instruction=task_inst,
            context=context,
            constraints=constraints,
            output_format=tpl.output_format,
            prompting_method=tpl.recommended_method,
            examples=[],
        )
        return {
            "template_id": str(tpl.id),
            "template_name": tpl.name,
            "category": tpl.category,
            "variables": cleaned_vars,
            "role": role,
            "task_instruction": task_inst,
            "context": context,
            "constraints": constraints,
            "output_format": tpl.output_format,
            "output_format_label": OUTPUT_FORMAT_LABELS.get(tpl.output_format, tpl.output_format),
            "prompting_method": tpl.recommended_method,
            "combined_prompt": combined,
        }

    @staticmethod
    def _get_student_entry(student, entry_id: str) -> StudentPromptLibraryEntry:
        entry = (
            StudentPromptLibraryEntry.objects.select_related("task", "source_template", "source_prompt")
            .filter(id=entry_id)
            .first()
        )
        if not entry:
            raise NotFound(detail="Library entry not found.")
        if entry.student_id != student.id:
            raise PermissionDenied(detail="You cannot access another student's prompt library entry.")
        return entry

    @staticmethod
    def list_library(
        student,
        *,
        category: str | None = None,
        q: str | None = None,
        favourites_only: bool = False,
        archived: bool = False,
        sort: str = "recent_updated",
        page: int = 1,
        page_size: int = 12,
    ) -> dict:
        qs = StudentPromptLibraryEntry.objects.filter(student=student, is_archived=archived).select_related(
            "task", "source_template", "source_prompt"
        )
        if category and category in PromptTemplateCategory.values:
            qs = qs.filter(category=category)
        if favourites_only:
            qs = qs.filter(is_favourite=True)
        if q:
            query = q.strip()
            qs = qs.filter(
                Q(title__icontains=query)
                | Q(description__icontains=query)
                | Q(category__icontains=query)
                | Q(task__title__icontains=query)
                | Q(tags_json__icontains=query)
            )

        sort_map = {
            "recent_updated": ("-updated_at",),
            "recent_created": ("-created_at",),
            "title_asc": ("title",),
            "favourites": ("-is_favourite", "-updated_at"),
        }
        qs = qs.order_by(*sort_map.get(sort, ("-updated_at",)))

        safe_page_size = max(1, min(int(page_size or 12), 50))
        paginator = Paginator(qs, safe_page_size)
        page_obj = paginator.get_page(max(1, int(page or 1)))

        return {
            "entries": [PromptLibraryService.serialize_library_entry(e) for e in page_obj.object_list],
            "pagination": {
                "page": page_obj.number,
                "page_size": safe_page_size,
                "total_items": paginator.count,
                "total_pages": paginator.num_pages,
            },
            "progress": PromptLibraryService.get_library_progress(student),
        }

    @staticmethod
    @transaction.atomic
    def save_to_library(student, payload: dict) -> dict:
        title = _clean_text(payload.get("title"), "title")
        if len(title) > 180:
            raise ValidationError({"title": ["Title must be 180 characters or fewer."]})
        description = _clean_text(payload.get("description"), "description", required=False)

        category = str(payload.get("category") or PromptTemplateCategory.SEO_CONTENT)
        if category not in PromptTemplateCategory.values:
            raise ValidationError({"category": ["Invalid marketing category."]})

        role = _clean_text(payload.get("role"), "role")
        task_instruction = _clean_text(payload.get("task_instruction"), "task_instruction")
        context = _clean_text(payload.get("context"), "context")
        constraints = _clean_text(payload.get("constraints"), "constraints")

        output_format = str(payload.get("output_format") or PromptLabPrompt.OutputFormat.PLAIN_TEXT)
        if output_format not in PromptLabPrompt.OutputFormat.values:
            raise ValidationError({"output_format": ["Invalid output format."]})

        prompting_method = str(payload.get("prompting_method") or PromptLabPrompt.PromptingMethod.ZERO_SHOT)
        if prompting_method not in PromptLabPrompt.PromptingMethod.values:
            raise ValidationError({"prompting_method": ["Invalid prompting method."]})

        examples = _validate_examples(prompting_method, payload.get("few_shot_examples"))
        tags = _clean_tags(payload.get("tags"))

        task_obj = None
        if payload.get("task_id"):
            task_obj = PromptLabTask.objects.filter(id=payload["task_id"]).first()
            if not task_obj:
                raise NotFound(detail="Referenced Prompt Lab task not found.")

        tpl_obj = None
        if payload.get("source_template_id"):
            tpl_obj = PromptTemplate.objects.filter(id=payload["source_template_id"]).first()
            if not tpl_obj:
                raise NotFound(detail="Referenced prompt template not found.")

        src_prompt = None
        if payload.get("source_prompt_id"):
            src_prompt = PromptLabPrompt.objects.filter(id=payload["source_prompt_id"]).first()
            if not src_prompt:
                raise NotFound(detail="Referenced Prompt Lab version not found.")
            if src_prompt.student_id != student.id:
                raise PermissionDenied(detail="You cannot reference another student's prompt.")

        if not payload.get("allow_duplicate", False):
            dup_exists = StudentPromptLibraryEntry.objects.filter(
                student=student,
                is_archived=False,
                title__iexact=title,
                task_instruction=task_instruction,
            ).exists()
            if dup_exists:
                raise ValidationError(
                    {"title": ["An active library entry with this exact title and task already exists. Use a distinct title or Duplicate instead."]}
                )

        entry = StudentPromptLibraryEntry.objects.create(
            student=student,
            title=title,
            description=description,
            category=category,
            task=task_obj,
            source_template=tpl_obj,
            source_prompt=src_prompt,
            role=role,
            task_instruction=task_instruction,
            context=context,
            constraints=constraints,
            output_format=output_format,
            prompting_method=prompting_method,
            few_shot_examples_json=examples,
            tags_json=tags,
            is_favourite=bool(payload.get("is_favourite", False)),
        )
        return PromptLibraryService.serialize_library_entry(entry)

    @staticmethod
    @transaction.atomic
    def update_library_entry(student, entry_id: str, payload: dict) -> dict:
        entry = PromptLibraryService._get_student_entry(student, entry_id)

        if "title" in payload:
            title = _clean_text(payload["title"], "title")
            if len(title) > 180:
                raise ValidationError({"title": ["Title must be 180 characters or fewer."]})
            entry.title = title
        if "description" in payload:
            entry.description = _clean_text(payload["description"], "description", required=False)
        if "category" in payload:
            cat = str(payload["category"])
            if cat not in PromptTemplateCategory.values:
                raise ValidationError({"category": ["Invalid marketing category."]})
            entry.category = cat
        if "role" in payload:
            entry.role = _clean_text(payload["role"], "role")
        if "task_instruction" in payload:
            entry.task_instruction = _clean_text(payload["task_instruction"], "task_instruction")
        if "context" in payload:
            entry.context = _clean_text(payload["context"], "context")
        if "constraints" in payload:
            entry.constraints = _clean_text(payload["constraints"], "constraints")
        if "output_format" in payload:
            fmt = str(payload["output_format"])
            if fmt not in PromptLabPrompt.OutputFormat.values:
                raise ValidationError({"output_format": ["Invalid output format."]})
            entry.output_format = fmt
        if "prompting_method" in payload or "few_shot_examples" in payload:
            method = str(payload.get("prompting_method", entry.prompting_method))
            if method not in PromptLabPrompt.PromptingMethod.values:
                raise ValidationError({"prompting_method": ["Invalid prompting method."]})
            examples = _validate_examples(
                method,
                payload.get("few_shot_examples", entry.few_shot_examples_json),
            )
            entry.prompting_method = method
            entry.few_shot_examples_json = examples
        if "tags" in payload:
            entry.tags_json = _clean_tags(payload["tags"])

        entry.save()
        return PromptLibraryService.serialize_library_entry(entry)

    @staticmethod
    @transaction.atomic
    def duplicate_library_entry(student, entry_id: str) -> dict:
        orig = PromptLibraryService._get_student_entry(student, entry_id)
        base_title = f"{orig.title} (Copy)"[:180]
        copy_entry = StudentPromptLibraryEntry.objects.create(
            student=student,
            title=base_title,
            description=orig.description,
            category=orig.category,
            task=orig.task,
            source_template=orig.source_template,
            source_prompt=orig.source_prompt,
            role=orig.role,
            task_instruction=orig.task_instruction,
            context=orig.context,
            constraints=orig.constraints,
            output_format=orig.output_format,
            prompting_method=orig.prompting_method,
            few_shot_examples_json=list(orig.few_shot_examples_json or []),
            tags_json=list(orig.tags_json or []),
            is_favourite=False,
            is_archived=False,
            reused_count=0,
        )
        return PromptLibraryService.serialize_library_entry(copy_entry)

    @staticmethod
    def set_favourite(student, entry_id: str, is_favourite: bool | None = None) -> dict:
        entry = PromptLibraryService._get_student_entry(student, entry_id)
        entry.is_favourite = (not entry.is_favourite) if is_favourite is None else bool(is_favourite)
        entry.save(update_fields=["is_favourite", "updated_at"])
        return PromptLibraryService.serialize_library_entry(entry)

    @staticmethod
    def archive_entry(student, entry_id: str) -> dict:
        entry = PromptLibraryService._get_student_entry(student, entry_id)
        entry.is_archived = True
        entry.save(update_fields=["is_archived", "updated_at"])
        return PromptLibraryService.serialize_library_entry(entry)

    @staticmethod
    def restore_entry(student, entry_id: str) -> dict:
        entry = PromptLibraryService._get_student_entry(student, entry_id)
        entry.is_archived = False
        entry.save(update_fields=["is_archived", "updated_at"])
        return PromptLibraryService.serialize_library_entry(entry)

    @staticmethod
    def reuse_in_prompt_lab(student, entry_id: str) -> dict:
        entry = PromptLibraryService._get_student_entry(student, entry_id)
        entry.reused_count += 1
        entry.save(update_fields=["reused_count", "updated_at"])
        return {
            "entry": PromptLibraryService.serialize_library_entry(entry),
            "lab_payload": {
                "task_id": str(entry.task_id) if entry.task_id else None,
                "role": entry.role,
                "task_instruction": entry.task_instruction,
                "context": entry.context,
                "constraints": entry.constraints,
                "output_format": entry.output_format,
                "prompting_method": entry.prompting_method,
                "few_shot_examples": entry.few_shot_examples_json or [],
            },
        }

    @staticmethod
    def get_library_progress(student) -> dict:
        qs = StudentPromptLibraryEntry.objects.filter(student=student)
        return {
            "active_entries_count": qs.filter(is_archived=False).count(),
            "archived_entries_count": qs.filter(is_archived=True).count(),
            "favourites_count": qs.filter(is_archived=False, is_favourite=True).count(),
            "templates_used_count": qs.filter(source_template__isnull=False).count(),
            "reused_entries_count": qs.filter(reused_count__gte=1).count(),
        }
