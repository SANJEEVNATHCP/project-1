import hashlib
import os
from django.db import transaction
from rest_framework.exceptions import ValidationError

from apps.ai_services.models import (
    AIInteraction,
    AIToolCatalogueEntry,
    AIToolCategory,
    StudentAIToolExploration,
    StudentAIToolReflection,
)
from apps.ai_services.module10_tools_seed import FICTIONAL_BUSINESS, Module10ToolsSeedService
from apps.curriculum.models import Module


class AIToolExplorationService:
    @staticmethod
    def get_provider_status() -> dict:
        # Live mode is only active when explicitly enabled AND a real API key is configured in backend env
        live_enabled = os.getenv("AI_LIVE_PROVIDER_ENABLED", "").lower() == "true"
        has_key = bool(os.getenv("OPENAI_API_KEY", "").strip() or os.getenv("GEMINI_API_KEY", "").strip())
        live_available = live_enabled and has_key
        return {
            "active_mode": "live" if live_available else "demo",
            "live_available": live_available,
            "label": (
                "Live Provider Mode (Backend API Configured)"
                if live_available
                else "Demo Mode (Deterministic Simulated Output — No Live AI Provider Configured)"
            ),
        }

    @staticmethod
    def _serialize_category(cat: AIToolCategory, include_tools: bool = False) -> dict:
        data = {
            "id": str(cat.id),
            "slug": cat.slug,
            "order_index": cat.order_index,
            "name": cat.name,
            "introduction": cat.introduction,
            "what_it_does": cat.what_it_does,
            "how_marketers_use_it": cat.how_marketers_use_it,
            "common_applications": cat.common_applications_json,
            "capabilities": cat.capabilities_json,
            "strengths": cat.strengths_json,
            "limitations": cat.limitations_json,
            "appropriate_situations": cat.appropriate_situations_json,
            "human_review_situations": cat.human_review_situations_json,
            "guided_example": cat.guided_example_json,
        }
        if include_tools:
            tools = cat.catalogue_tools.filter(is_active=True).order_by("name")
            data["tools"] = [AIToolExplorationService._serialize_tool(t) for t in tools]
        return data

    @staticmethod
    def _serialize_tool(tool: AIToolCatalogueEntry) -> dict:
        return {
            "id": str(tool.id),
            "category_id": str(tool.category_id),
            "category_name": tool.category.name,
            "category_slug": tool.category.slug,
            "name": tool.name,
            "description": tool.description,
            "main_purpose": tool.main_purpose,
            "capabilities": tool.capabilities_json,
            "typical_applications": tool.typical_applications_json,
            "strengths": tool.strengths_json,
            "limitations": tool.limitations_json,
            "example_use_case": tool.example_use_case,
            "privacy_considerations": tool.privacy_considerations,
            "integration_status": tool.integration_status,
            "integration_status_label": tool.get_integration_status_display(),
        }

    @staticmethod
    def list_categories(student) -> dict:
        Module10ToolsSeedService.ensure_seeded()
        cats = AIToolCategory.objects.all().order_by("order_index")
        return {
            "fictional_business": FICTIONAL_BUSINESS,
            "provider_status": AIToolExplorationService.get_provider_status(),
            "categories": [AIToolExplorationService._serialize_category(c) for c in cats],
        }

    @staticmethod
    @transaction.atomic
    def get_category_detail(student, category_id: str) -> dict:
        Module10ToolsSeedService.ensure_seeded()
        cat = AIToolCategory.objects.filter(id=category_id).first()
        if not cat:
            raise ValidationError({"category": "AI tool category not found."})

        StudentAIToolExploration.objects.get_or_create(student=student, category=cat)
        reflection = StudentAIToolReflection.objects.filter(student=student, category=cat).first()

        return {
            "fictional_business": FICTIONAL_BUSINESS,
            "provider_status": AIToolExplorationService.get_provider_status(),
            "category": AIToolExplorationService._serialize_category(cat, include_tools=True),
            "reflection": (
                {
                    "id": str(reflection.id),
                    "what_category_does": reflection.what_category_does,
                    "marketing_task": reflection.marketing_task,
                    "important_limitation": reflection.important_limitation,
                    "human_review_situation": reflection.human_review_situation,
                    "updated_at": reflection.updated_at.isoformat(),
                }
                if reflection
                else None
            ),
        }

    @staticmethod
    def list_catalogue(category_slug: str | None = None) -> dict:
        Module10ToolsSeedService.ensure_seeded()
        qs = AIToolCatalogueEntry.objects.select_related("category").filter(is_active=True)
        if category_slug:
            qs = qs.filter(category__slug=category_slug)
        return {
            "provider_status": AIToolExplorationService.get_provider_status(),
            "tools": [AIToolExplorationService._serialize_tool(t) for t in qs.order_by("category__order_index", "name")],
        }

    @staticmethod
    def get_catalogue_entry(tool_id: str) -> dict:
        Module10ToolsSeedService.ensure_seeded()
        tool = AIToolCatalogueEntry.objects.select_related("category").filter(id=tool_id, is_active=True).first()
        if not tool:
            raise ValidationError({"tool": "AI tool catalogue entry not found."})
        return {"tool": AIToolExplorationService._serialize_tool(tool)}

    @staticmethod
    @transaction.atomic
    def explore_interaction(student, data: dict) -> dict:
        Module10ToolsSeedService.ensure_seeded()
        category_id = str(data.get("category_id", "")).strip()
        prompt_text = str(data.get("prompt_text", "")).strip()
        tool_id = str(data.get("tool_id", "")).strip() or None
        requested_mode = str(data.get("mode", "demo")).strip().lower()

        cat = AIToolCategory.objects.filter(id=category_id).first()
        if not cat:
            raise ValidationError({"category_id": "Valid AI tool category is required."})
        if len(prompt_text) < 5:
            raise ValidationError({"prompt_text": "Enter an exploration request (at least 5 characters)."})

        provider_status = AIToolExplorationService.get_provider_status()
        if requested_mode == "live" and not provider_status["live_available"]:
            raise ValidationError(
                {"mode": "Live provider mode is not configured on the backend. Use Demo mode instead."}
            )

        tool = None
        if tool_id:
            tool = AIToolCatalogueEntry.objects.filter(id=tool_id, category=cat, is_active=True).first()

        # Deterministic demo response
        guided = cat.guided_example_json or {}
        default_prompt = str(guided.get("request_prompt", "")).strip()
        if prompt_text.lower() == default_prompt.lower() and guided.get("sample_response"):
            response_text = guided["sample_response"]
        else:
            digest = hashlib.sha256(f"{cat.slug}:{prompt_text}".encode("utf-8")).hexdigest()[:8]
            response_text = (
                f"[DEMO SAMPLE OUTPUT #{digest} — {cat.name}]\n"
                f"Business Context: GreenLeaf Naturals (Aloe Vera Face Gel)\n"
                f"Request Reviewed: {prompt_text}\n\n"
                f"{guided.get('sample_response', cat.what_it_does)}"
            )

        exploration, _ = StudentAIToolExploration.objects.get_or_create(student=student, category=cat)
        exploration.tool = tool
        exploration.interaction_completed = True
        exploration.last_prompt_text = prompt_text
        exploration.last_response_text = response_text
        exploration.mode_used = "demo"
        exploration.save()

        m10 = Module.objects.filter(number=10).first()
        AIInteraction.objects.create(
            student=student,
            module=m10,
            provider=AIInteraction.Provider.MOCK,
            model_name="deterministic-demo-m10",
            feature_context=AIInteraction.FeatureContext.MODEL_COMPARE,
            prompt_text=prompt_text,
            response_text=response_text,
        )

        return {
            "is_demo_output": True,
            "mode": "demo",
            "disclaimer": "Simulated Demo Output — generated deterministically for educational exploration, not by a live external AI model.",
            "category_id": str(cat.id),
            "category_name": cat.name,
            "prompt_text": prompt_text,
            "response_text": response_text,
            "demonstrates": guided.get("demonstrates", ""),
            "weaknesses": guided.get("weaknesses", []),
            "reflection_prompt": guided.get("reflection_prompt", ""),
        }

    @staticmethod
    @transaction.atomic
    def save_reflection(student, data: dict) -> dict:
        Module10ToolsSeedService.ensure_seeded()
        category_id = str(data.get("category_id", "")).strip()
        cat = AIToolCategory.objects.filter(id=category_id).first()
        if not cat:
            raise ValidationError({"category_id": "Valid AI tool category is required."})

        fields = {
            "what_category_does": str(data.get("what_category_does", "")).strip(),
            "marketing_task": str(data.get("marketing_task", "")).strip(),
            "important_limitation": str(data.get("important_limitation", "")).strip(),
            "human_review_situation": str(data.get("human_review_situation", "")).strip(),
        }
        errors = {
            k: f"{k.replace('_', ' ').title()} must be at least 5 characters."
            for k, v in fields.items()
            if len(v) < 5
        }
        if errors:
            raise ValidationError({"validation_errors": errors})

        StudentAIToolExploration.objects.get_or_create(student=student, category=cat)
        reflection, _ = StudentAIToolReflection.objects.update_or_create(
            student=student,
            category=cat,
            defaults=fields,
        )

        return {
            "reflection": {
                "id": str(reflection.id),
                "category_id": str(cat.id),
                "category_name": cat.name,
                **fields,
                "updated_at": reflection.updated_at.isoformat(),
            },
            "progress": AIToolExplorationService.get_progress(student),
        }

    @staticmethod
    def list_reflections(student) -> dict:
        Module10ToolsSeedService.ensure_seeded()
        refs = (
            StudentAIToolReflection.objects.select_related("category")
            .filter(student=student)
            .order_by("category__order_index")
        )
        return {
            "reflections": [
                {
                    "id": str(r.id),
                    "category_id": str(r.category_id),
                    "category_name": r.category.name,
                    "what_category_does": r.what_category_does,
                    "marketing_task": r.marketing_task,
                    "important_limitation": r.important_limitation,
                    "human_review_situation": r.human_review_situation,
                    "updated_at": r.updated_at.isoformat(),
                }
                for r in refs
            ]
        }

    @staticmethod
    def get_progress(student) -> dict:
        Module10ToolsSeedService.ensure_seeded()
        total_categories = AIToolCategory.objects.count()
        explorations = StudentAIToolExploration.objects.filter(student=student)
        reflections = StudentAIToolReflection.objects.filter(student=student)

        opened_ids = [str(e.category_id) for e in explorations]
        tools_explored_count = explorations.filter(tool__isnull=False).count()
        interactions_completed_ids = [str(e.category_id) for e in explorations if e.interaction_completed]
        reflected_ids = [str(r.category_id) for r in reflections]

        # Overall workspace completion based on opened + interacted + reflected across 6 categories
        completion_percent = (
            round((len(reflected_ids) / total_categories) * 100) if total_categories > 0 else 0
        )

        return {
            "total_categories": total_categories,
            "categories_opened_count": len(opened_ids),
            "tools_explored_count": tools_explored_count,
            "interactions_completed_count": len(interactions_completed_ids),
            "reflections_submitted_count": len(reflected_ids),
            "completion_percent": completion_percent,
            "opened_category_ids": opened_ids,
            "interaction_completed_category_ids": interactions_completed_ids,
            "reflected_category_ids": reflected_ids,
        }
