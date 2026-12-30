import hashlib
import json
from django.db import transaction
from django.db.models import Max
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError

from apps.ai_services.models import AIInteraction, PromptLabPrompt, PromptLabTask
from apps.ai_services.module11_prompt_lab_seed import Module11PromptLabSeedService
from apps.curriculum.models import Module

MAX_COMPONENT_LENGTH = 2000
MAX_FEW_SHOT_EXAMPLES = 5

OUTPUT_FORMAT_LABELS = {
    PromptLabPrompt.OutputFormat.PLAIN_TEXT: "Plain text",
    PromptLabPrompt.OutputFormat.HEADINGS: "Headings and sections",
    PromptLabPrompt.OutputFormat.BULLETS: "Bullet points",
    PromptLabPrompt.OutputFormat.TABLE: "Table",
    PromptLabPrompt.OutputFormat.JSON: "JSON-style structured output",
}

RISKY_CLAIM_TERMS = ("cure", "miracle", "100%", "#1", "dermatologist-certified", "clinically proven", "guaranteed")


def _clean_text(value: object, field_name: str, *, required: bool = True) -> str:
    text = str(value or "").strip()
    if required and not text:
        raise ValidationError({field_name: [f"{field_name.replace('_', ' ').title()} is required."]})
    if len(text) > MAX_COMPONENT_LENGTH:
        raise ValidationError({field_name: [f"{field_name.replace('_', ' ').title()} must be {MAX_COMPONENT_LENGTH} characters or fewer."]})
    return text


def _validate_examples(method: str, raw_examples: object) -> list[dict[str, str]]:
    if method == PromptLabPrompt.PromptingMethod.ZERO_SHOT:
        return []
    if not isinstance(raw_examples, list):
        raise ValidationError({"few_shot_examples": ["Provide at least 2 few-shot examples (input and output)."]})
    cleaned: list[dict[str, str]] = []
    for item in raw_examples[:MAX_FEW_SHOT_EXAMPLES]:
        if not isinstance(item, dict):
            continue
        inp = str(item.get("input") or "").strip()
        out = str(item.get("output") or "").strip()
        if inp or out:
            if not inp or not out:
                raise ValidationError({"few_shot_examples": ["Each few-shot example must include both an input and an output."]})
            cleaned.append({"input": inp[:600], "output": out[:800]})
    if len(cleaned) < 2:
        raise ValidationError({"few_shot_examples": ["Few-shot prompting requires at least 2 complete examples."]})
    return cleaned


class PromptLabService:
    @staticmethod
    def validate_and_build_preview(payload: dict) -> dict:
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
        combined_prompt = PromptLabService.build_combined_prompt(
            role=role,
            task_instruction=task_instruction,
            context=context,
            constraints=constraints,
            output_format=output_format,
            prompting_method=prompting_method,
            examples=examples,
        )
        return {
            "role": role,
            "task_instruction": task_instruction,
            "context": context,
            "constraints": constraints,
            "output_format": output_format,
            "output_format_label": OUTPUT_FORMAT_LABELS[output_format],
            "prompting_method": prompting_method,
            "few_shot_examples": examples,
            "combined_prompt": combined_prompt,
        }

    @staticmethod
    def build_combined_prompt(
        *,
        role: str,
        task_instruction: str,
        context: str,
        constraints: str,
        output_format: str,
        prompting_method: str,
        examples: list[dict[str, str]],
    ) -> str:
        format_label = OUTPUT_FORMAT_LABELS.get(output_format, "Plain text")
        method_label = "Few-Shot Prompting" if prompting_method == PromptLabPrompt.PromptingMethod.FEW_SHOT else "Zero-Shot Prompting"
        sections = [
            f"[METHOD] {method_label}",
            f"[ROLE] {role}",
            f"[TASK] {task_instruction}",
            f"[CONTEXT] {context}",
            f"[CONSTRAINTS] {constraints}",
            f"[OUTPUT FORMAT] Present the response as: {format_label}.",
        ]
        if prompting_method == PromptLabPrompt.PromptingMethod.FEW_SHOT and examples:
            ex_lines = ["[EXAMPLES]"]
            for idx, ex in enumerate(examples, start=1):
                ex_lines.append(f"Example {idx} Input: {ex['input']}")
                ex_lines.append(f"Example {idx} Output: {ex['output']}")
            sections.append("\n".join(ex_lines))
        return "\n\n".join(sections)

    @staticmethod
    def _evaluate_prompt(task: PromptLabTask, parsed: dict) -> dict:
        role = parsed["role"]
        task_inst = parsed["task_instruction"]
        context = parsed["context"]
        constraints = parsed["constraints"]
        output_format = parsed["output_format"]
        method = parsed["prompting_method"]
        examples = parsed["few_shot_examples"]
        combined_lower = parsed["combined_prompt"].lower()

        criteria = []
        strengths = []
        missing_info = []
        suggestions = []
        claims_requiring_review = []

        # 1. Task clarity
        t_words = len(task_inst.split())
        if t_words >= 8 and any(v in task_inst.lower() for v in ("write", "create", "draft", "summarise", "summarize", "generate", "reply")):
            t_score, t_reason = 5, "Task specifies a clear marketing action and deliverable."
            strengths.append("Clear, action-oriented task instruction.")
        elif t_words >= 4:
            t_score, t_reason = 3, "Task names a topic but could be more specific about the deliverable."
            suggestions.append("Add the exact deliverable and channel in the Task field.")
        else:
            t_score, t_reason = 2, "Task instruction is too brief and leaves the AI guessing."
            missing_info.append("Specific marketing deliverable in Task.")
            suggestions.append("Expand the Task with a concrete verb and target asset.")
        criteria.append({"key": "task_clarity", "label": "Task Clarity", "score": t_score, "max": 5, "reason": t_reason})

        # 2. Context completeness
        has_brand = "greenleaf" in combined_lower or "aloe" in combined_lower
        c_words = len(context.split())
        if has_brand and c_words >= 12:
            c_score, c_reason = 5, "Context includes GreenLeaf Naturals brand and product details."
            strengths.append("Strong brand and product context supplied.")
        elif has_brand or c_words >= 8:
            c_score, c_reason = 3, "Partial context provided; adding product specifics will sharpen relevance."
            missing_info.append("Additional product or campaign background in Context.")
        else:
            c_score, c_reason = 2, "Missing brand and product context; output may become generic."
            missing_info.append("Brand name (GreenLeaf Naturals) and product context.")
            suggestions.append("Include GreenLeaf Naturals product details in Context.")
        criteria.append({"key": "context_completeness", "label": "Context Completeness", "score": c_score, "max": 5, "reason": c_reason})

        # 3. Constraint quality
        con_lower = constraints.lower()
        has_limit = any(k in con_lower for k in ("word", "char", "limit", "max", "under", "sentence"))
        has_guardrail = any(k in con_lower for k in ("claim", "simple", "tone", "avoid", "only", "no "))
        if has_limit and has_guardrail:
            con_score, con_reason = 5, "Constraints define both length limits and brand/claim guardrails."
            strengths.append("Well-defined length and safety constraints.")
        elif has_limit or has_guardrail:
            con_score, con_reason = 3, "Constraints cover one guardrail, but adding both length and claim limits is stronger."
            suggestions.append("Combine a word/character limit with an accuracy or tone guardrail.")
        else:
            con_score, con_reason = 2, "Constraints are vague; AI may exceed ideal length or add risky claims."
            missing_info.append("Explicit length limit and claim-safety constraints.")
            suggestions.append("Add measurable constraints (e.g., max 100 words, avoid unsupported claims).")
        criteria.append({"key": "constraint_quality", "label": "Constraint Quality", "score": con_score, "max": 5, "reason": con_reason})

        # 4. Output-format precision
        fmt_score = 5 if output_format in (PromptLabPrompt.OutputFormat.TABLE, PromptLabPrompt.OutputFormat.JSON, PromptLabPrompt.OutputFormat.HEADINGS, PromptLabPrompt.OutputFormat.BULLETS) else 3
        fmt_reason = (
            f"Explicit structured format ({OUTPUT_FORMAT_LABELS[output_format]}) selected for predictable layout."
            if fmt_score == 5
            else "Plain text selected; structured headings, bullets, tables, or JSON offer tighter formatting control."
        )
        criteria.append({"key": "output_format_precision", "label": "Output-Format Precision", "score": fmt_score, "max": 5, "reason": fmt_reason})

        # 5. Audience suitability
        has_aud = any(k in combined_lower for k in ("adult", "skincare", "shopper", "subscriber", "customer", "beginner", "manager", "audience"))
        aud_score = 5 if has_aud else 3
        aud_reason = "Target audience is clearly referenced to guide vocabulary." if has_aud else "Audience is implied rather than explicitly named."
        if not has_aud:
            suggestions.append("Name the target audience explicitly so tone and reading level match.")
        criteria.append({"key": "audience_suitability", "label": "Audience Suitability", "score": aud_score, "max": 5, "reason": aud_reason})

        # 6. Marketing relevance
        has_role = len(role.split()) >= 4 and any(k in role.lower() for k in ("market", "writer", "seo", "ad", "email", "social", "care", "analyst"))
        mkt_score = 5 if has_role and task.channel.split()[0].lower() in combined_lower or has_role else 3
        mkt_reason = "Role and task align closely with the selected marketing channel." if mkt_score == 5 else "Specify a channel-specific marketing role for stronger framing."
        criteria.append({"key": "marketing_relevance", "label": "Marketing Relevance", "score": mkt_score, "max": 5, "reason": mkt_reason})

        # 7. Brand consistency
        if method == PromptLabPrompt.PromptingMethod.FEW_SHOT and len(examples) >= 2:
            brand_score, brand_reason = 5, "Few-shot examples anchor GreenLeaf Naturals tone and structure."
            strengths.append("Few-shot examples reinforce consistent brand voice.")
        elif has_brand and ("friendly" in con_lower or "warm" in con_lower or "greenleaf" in con_lower):
            brand_score, brand_reason = 4, "Brand name and tone cues support GreenLeaf Naturals consistency."
        else:
            brand_score, brand_reason = 3, "Add brand voice cues or few-shot examples to keep tone consistent."
        criteria.append({"key": "brand_consistency", "label": "Brand Consistency", "score": brand_score, "max": 5, "reason": brand_reason})

        # 8. Factual responsibility
        risky_hits = [term for term in RISKY_CLAIM_TERMS if term in combined_lower and f"avoid {term}" not in combined_lower and f"no {term}" not in combined_lower]
        if risky_hits:
            fact_score = 2
            fact_reason = f"Prompt contains unverified claim terms ({', '.join(risky_hits)}) without an exclusion rule."
            claims_requiring_review.append(
                f"Review unverified/superlative terms ({', '.join(risky_hits)}) — human verification required before publishing."
            )
            suggestions.append("Remove unsupported medical or superlative claims and state 'avoid unsupported claims'.")
        elif "claim" in con_lower or "invent" in con_lower or "only" in con_lower:
            fact_score = 5
            fact_reason = "Prompt explicitly restricts unsupported claims and fabricated facts."
            claims_requiring_review.append("Even with high prompt scores, a human marketer must verify all product facts before launch.")
        else:
            fact_score = 4
            fact_reason = "No risky claim terms detected, though explicit anti-hallucination constraints are recommended."
            claims_requiring_review.append("Confirm all product details against GreenLeaf Naturals reference facts before use.")
        criteria.append({"key": "factual_responsibility", "label": "Factual Responsibility", "score": fact_score, "max": 5, "reason": fact_reason})

        avg_five = round(sum(c["score"] for c in criteria) / len(criteria), 2)
        overall_pct = round((avg_five / 5.0) * 100.0, 1)

        return {
            "criteria": criteria,
            "average_score_out_of_5": avg_five,
            "overall_score": overall_pct,
            "strengths": strengths or ["Prompt includes all five structural sections."],
            "missing_info": missing_info,
            "improvement_suggestions": suggestions,
            "claims_requiring_review": claims_requiring_review,
            "disclaimer": "Educational evaluation only — a high prompt score does not verify factual truth.",
        }

    @staticmethod
    def _generate_demonstration_output(task: PromptLabTask, parsed: dict, evaluation: dict) -> str:
        avg = evaluation["average_score_out_of_5"]
        fmt = parsed["output_format"]
        method = parsed["prompting_method"]
        examples = parsed["few_shot_examples"]
        seed_tag = hashlib.sha256(f"{task.slug}|{parsed['combined_prompt']}".encode("utf-8")).hexdigest()[:6].upper()

        if avg < 3.4:
            # Weak/incomplete prompt produces visibly generic output
            raw_body = (
                f"[SIMULATED DEMO #{seed_tag} — Weak/Incomplete Prompt Effect]\n"
                f"Skincare is very important for everyone today. Many people look for good gels and creams to use "
                f"every day. A basic product can help your skin feel nice and fresh when used regularly."
            )
            if fmt == PromptLabPrompt.OutputFormat.JSON:
                return json.dumps(
                    {
                        "execution_mode": "SIMULATED",
                        "quality_note": "Generic response due to missing brand context or constraints",
                        "title": "General Skincare Gel",
                        "copy": "Skincare is important for daily routines.",
                    },
                    indent=2,
                )
            return raw_body

        method_note = (
            f"Pattern aligned with {len(examples)} supplied few-shot example(s)."
            if method == PromptLabPrompt.PromptingMethod.FEW_SHOT
            else "Generated via zero-shot instruction following."
        )
        headline = f"GreenLeaf Naturals Aloe Vera Face Gel — {task.title}"
        core_copy = (
            "Meet GreenLeaf Naturals Aloe Vera Face Gel — a lightweight daily botanical gel crafted with aloe vera "
            "extract for comfortable, everyday skin hydration without heavy residue."
        )
        if task.slug == "google-ads-search":
            core_copy = "Headline 1: Aloe Vera Face Gel (19 chars) | Headline 2: Light Daily Hydration (21 chars) | Description: Lightweight GreenLeaf Naturals Aloe Vera Face Gel for simple everyday care."
        elif task.slug == "marketing-performance-summary":
            core_copy = "Wins: ₹9,800 revenue from 14 conversions (₹357 CPA) on ₹5,000 spend. Risks: 2.4% CTR leaves room to improve ad relevance. Next Actions: Test 2 new Search headlines; review landing-page CTA."
        elif task.slug == "customer-enquiry-response":
            core_copy = "Thank you for asking! GreenLeaf Naturals Aloe Vera Face Gel is a lightweight cosmetic gel designed for comfortable daily hydration. Please note it is not a medical acne treatment or cure; we recommend speaking with a dermatologist for medical skin concerns."

        if fmt == PromptLabPrompt.OutputFormat.JSON:
            return json.dumps(
                {
                    "execution_mode": "SIMULATED",
                    "task": task.title,
                    "brand": "GreenLeaf Naturals",
                    "product": "Aloe Vera Face Gel",
                    "headline": headline,
                    "content": core_copy,
                    "cta": "Explore Daily Care",
                    "method_note": method_note,
                    "human_review_required": True,
                },
                indent=2,
            )
        if fmt == PromptLabPrompt.OutputFormat.TABLE:
            return (
                f"| Field | Simulated Output ({seed_tag}) |\n"
                f"|---|---|\n"
                f"| Channel | {task.channel} |\n"
                f"| Headline | {headline} |\n"
                f"| Draft Copy | {core_copy} |\n"
                f"| Method Note | {method_note} |"
            )
        if fmt == PromptLabPrompt.OutputFormat.BULLETS:
            return (
                f"- **Channel:** {task.channel}\n"
                f"- **Headline:** {headline}\n"
                f"- **Draft Copy:** {core_copy}\n"
                f"- **Method Note:** {method_note}"
            )
        if fmt == PromptLabPrompt.OutputFormat.HEADINGS:
            return (
                f"### {headline}\n\n"
                f"{core_copy}\n\n"
                f"**Call to Action:** Explore GreenLeaf Naturals\n"
                f"*(Simulated Demo #{seed_tag} · {method_note})*"
            )
        return f"{core_copy} (Simulated Demo #{seed_tag} · {method_note})"

    @staticmethod
    def serialize_prompt(p: PromptLabPrompt) -> dict:
        return {
            "id": str(p.id),
            "task_id": str(p.task_id),
            "task_slug": p.task.slug,
            "task_title": p.task.title,
            "task_channel": p.task.channel,
            "version_number": p.version_number,
            "parent_prompt_id": str(p.parent_prompt_id) if p.parent_prompt_id else None,
            "role": p.role,
            "task_instruction": p.task_instruction,
            "context": p.context,
            "constraints": p.constraints,
            "output_format": p.output_format,
            "output_format_label": OUTPUT_FORMAT_LABELS.get(p.output_format, p.output_format),
            "prompting_method": p.prompting_method,
            "few_shot_examples": p.few_shot_examples_json,
            "combined_prompt": p.combined_prompt,
            "execution_mode": p.execution_mode,
            "demonstration_output": p.demonstration_output,
            "evaluation": p.evaluation_json,
            "overall_score": p.overall_score,
            "is_final_selected": p.is_final_selected,
            "created_at": p.created_at.isoformat(),
            "updated_at": p.updated_at.isoformat(),
        }

    @staticmethod
    def list_tasks(student) -> dict:
        tasks = Module11PromptLabSeedService.ensure_prompt_lab_seeded()
        prompts = list(PromptLabPrompt.objects.filter(student=student).select_related("task"))
        counts: dict[str, int] = {}
        finals: dict[str, str] = {}
        for p in prompts:
            tid = str(p.task_id)
            counts[tid] = counts.get(tid, 0) + 1
            if p.is_final_selected:
                finals[tid] = str(p.id)

        return {
            "execution_mode": "SIMULATED",
            "live_provider_configured": False,
            "tasks": [
                {
                    "id": str(t.id),
                    "slug": t.slug,
                    "order_index": t.order_index,
                    "title": t.title,
                    "channel": t.channel,
                    "business_objective": t.business_objective,
                    "target_audience": t.target_audience,
                    "business_context": t.business_context,
                    "expected_output": t.expected_output,
                    "constraints": t.constraints_json,
                    "starter_example": t.starter_example_json,
                    "saved_versions_count": counts.get(str(t.id), 0),
                    "final_prompt_id": finals.get(str(t.id)),
                }
                for t in tasks
            ],
            "progress": PromptLabService.get_progress(student),
        }

    @staticmethod
    @transaction.atomic
    def create_and_run_prompt(student, payload: dict) -> dict:
        Module11PromptLabSeedService.ensure_prompt_lab_seeded()
        task_id = payload.get("task_id")
        task = PromptLabTask.objects.filter(id=task_id).first() if task_id else None
        if not task:
            raise NotFound(detail="Prompt Lab task not found.")

        parsed = PromptLabService.validate_and_build_preview(payload)
        parent_prompt = None
        parent_id = payload.get("parent_prompt_id")
        if parent_id:
            parent_prompt = PromptLabPrompt.objects.filter(id=parent_id).first()
            if not parent_prompt:
                raise NotFound(detail="Parent prompt version not found.")
            if parent_prompt.student_id != student.id:
                raise PermissionDenied(detail="You cannot refine another student's prompt.")

        max_ver = (
            PromptLabPrompt.objects.filter(student=student, task=task).aggregate(m=Max("version_number"))["m"] or 0
        )
        evaluation = PromptLabService._evaluate_prompt(task, parsed)
        demo_output = PromptLabService._generate_demonstration_output(task, parsed, evaluation)

        prompt_obj = PromptLabPrompt.objects.create(
            student=student,
            task=task,
            version_number=max_ver + 1,
            parent_prompt=parent_prompt,
            role=parsed["role"],
            task_instruction=parsed["task_instruction"],
            context=parsed["context"],
            constraints=parsed["constraints"],
            output_format=parsed["output_format"],
            prompting_method=parsed["prompting_method"],
            few_shot_examples_json=parsed["few_shot_examples"],
            combined_prompt=parsed["combined_prompt"],
            execution_mode="SIMULATED",
            demonstration_output=demo_output,
            evaluation_json=evaluation,
            overall_score=evaluation["overall_score"],
            is_final_selected=False,
        )

        m11 = Module.objects.filter(number=11).first()
        AIInteraction.objects.create(
            student=student,
            module=m11,
            provider=AIInteraction.Provider.MOCK,
            model_name="prompt-lab-simulator-v1",
            feature_context=AIInteraction.FeatureContext.PROMPT_LAB,
            prompt_text=parsed["combined_prompt"],
            response_text=demo_output,
            tokens_in=len(parsed["combined_prompt"].split()),
            tokens_out=len(demo_output.split()),
        )

        return PromptLabService.serialize_prompt(prompt_obj)

    @staticmethod
    def list_versions(student, task_id: str | None = None) -> list[dict]:
        qs = PromptLabPrompt.objects.filter(student=student).select_related("task")
        if task_id:
            qs = qs.filter(task_id=task_id)
        return [PromptLabService.serialize_prompt(p) for p in qs.order_by("task__order_index", "-version_number")]

    @staticmethod
    def get_prompt(student, prompt_id: str) -> dict:
        prompt_obj = PromptLabPrompt.objects.select_related("task").filter(id=prompt_id).first()
        if not prompt_obj:
            raise NotFound(detail="Prompt version not found.")
        if prompt_obj.student_id != student.id:
            raise PermissionDenied(detail="You cannot access another student's prompt.")
        return PromptLabService.serialize_prompt(prompt_obj)

    @staticmethod
    def compare_versions(student, v1_id: str, v2_id: str) -> dict:
        p1 = PromptLabPrompt.objects.select_related("task").filter(id=v1_id).first()
        p2 = PromptLabPrompt.objects.select_related("task").filter(id=v2_id).first()
        if not p1 or not p2:
            raise NotFound(detail="One or both prompt versions were not found.")
        if p1.student_id != student.id or p2.student_id != student.id:
            raise PermissionDenied(detail="You cannot compare another student's prompts.")

        changed_fields = [
            f
            for f in ("role", "task_instruction", "context", "constraints", "output_format", "prompting_method")
            if getattr(p1, f) != getattr(p2, f)
        ]
        return {
            "version_1": PromptLabService.serialize_prompt(p1),
            "version_2": PromptLabService.serialize_prompt(p2),
            "changed_fields": changed_fields,
            "score_delta": round(p2.overall_score - p1.overall_score, 1),
        }

    @staticmethod
    @transaction.atomic
    def select_final_prompt(student, prompt_id: str) -> dict:
        prompt_obj = PromptLabPrompt.objects.select_related("task").filter(id=prompt_id).first()
        if not prompt_obj:
            raise NotFound(detail="Prompt version not found.")
        if prompt_obj.student_id != student.id:
            raise PermissionDenied(detail="You cannot select another student's prompt.")

        PromptLabPrompt.objects.filter(student=student, task=prompt_obj.task, is_final_selected=True).update(
            is_final_selected=False
        )
        prompt_obj.is_final_selected = True
        prompt_obj.save(update_fields=["is_final_selected", "updated_at"])
        return PromptLabService.serialize_prompt(prompt_obj)

    @staticmethod
    def get_progress(student) -> dict:
        qs = PromptLabPrompt.objects.filter(student=student)
        total_versions = qs.count()
        demo_runs = qs.exclude(demonstration_output="").count()
        refinements = qs.filter(version_number__gte=2).count()
        final_selected = qs.filter(is_final_selected=True).count()
        completed = total_versions >= 2 and demo_runs >= 1 and refinements >= 1 and final_selected >= 1
        return {
            "total_versions_saved": total_versions,
            "demonstration_runs_count": demo_runs,
            "refinements_count": refinements,
            "final_prompts_selected_count": final_selected,
            "lab_completed": completed,
        }
