# Module 11 — Prompt Engineering and Testing Laboratory

## 1. Architecture Overview
The Module 11 Prompt Engineering and Testing Laboratory is embedded inside `ModuleWorkspacePage.tsx` for Module 11 (`guided_practice`, `independent_challenge`, `deliverable_submission`, and `simulated_results`) without duplicating Module 10's AI Tools Exploration workspace or bypassing sequential progression.

## 2. Database Models & Migrations
Added in `backend/apps/ai_services/models.py` (migration `0005_promptlabtask_promptlabprompt.py`):
- **`PromptLabTask`**: Stores the 8 seeded GreenLeaf Naturals marketing tasks (`product-description`, `seo-blog-intro`, `social-media-caption`, `google-ads-search`, `meta-ads-copy`, `marketing-email`, `customer-enquiry-response`, `marketing-performance-summary`) with channel, objective, target audience, context, expected output, constraints, and starter examples.
- **`PromptLabPrompt`**: Stores student-owned prompt versions (`student`, `task`, `version_number`, `parent_prompt`, 5 components, `prompting_method`, `few_shot_examples_json`, `output_format`, `combined_prompt`, `execution_mode="SIMULATED"`, `demonstration_output`, `evaluation_json`, `overall_score`, `is_final_selected`) with `UniqueConstraint(fields=["student", "task", "version_number"])` so historical versions are never overwritten.

## 3. Backend Services & API Endpoints
Implemented in `backend/apps/ai_services/prompt_lab_service.py`, `prompt_lab_views.py`, `prompt_lab_urls.py`, and wired at `/api/v1/module-11/prompt-lab/`:
- `GET /api/v1/module-11/prompt-lab/tasks/` — Retrieve 8 seeded tasks and student progress.
- `POST /api/v1/module-11/prompt-lab/preview/` — Validate components/examples and return combined prompt preview.
- `GET /api/v1/module-11/prompt-lab/prompts/` & `POST .../prompts/` — List saved versions or create + run a new prompt version in `SIMULATED` mode.
- `GET /api/v1/module-11/prompt-lab/prompts/<uuid:prompt_id>/` — Retrieve a saved prompt version (student-isolated).
- `POST /api/v1/module-11/prompt-lab/prompts/<uuid:prompt_id>/select-final/` — Mark a saved version as the final selected prompt.
- `GET /api/v1/module-11/prompt-lab/compare/?v1=<id>&v2=<id>` — Compare two saved versions side by side.
- `GET /api/v1/module-11/prompt-lab/progress/` — Retrieve laboratory completion progress.

All endpoints enforce `IsAuthenticated` and `ProgressionService._get_accessible_module_progress(student, 11)` (returning `403` if Module 11 is locked).

## 4. Demonstration Engine & Explainable Evaluation
- **Deterministic Simulation (`SIMULATED`):** Hashes `(task.slug, combined_prompt)` so identical prompts produce reproducible outputs. Weak/incomplete prompts produce generic unformatted drafts, while structured prompts produce GreenLeaf Naturals responses in the chosen format (`plain_text`, `headings`, `bullets`, `table`, or valid `json`).
- **Explainable 8-Criterion Evaluation (1–5 scale):** Scores `task_clarity`, `context_completeness`, `constraint_quality`, `output_format_precision`, `audience_suitability`, `marketing_relevance`, `brand_consistency`, and `factual_responsibility`, returning explicit reasons, strengths, missing info, improvement suggestions, and human-review disclaimers.

## 5. Progression Integration
- `ProgressionService.check_module11_workspace_gate` (`backend/apps/progress/services.py`) gates Module 11's `simulated_results` step (`409 Conflict` if incomplete) until the student saves at least 2 prompt versions (with >= 1 refinement), runs >= 1 demonstration, and selects 1 final prompt.
- Module 12 remains locked (`403`) until Module 11 assessment (>= 70) and module completion.

## 6. Frontend Components
Implemented in `frontend/src/features/ai-tools/prompt-lab/`:
- `PromptLabWorkspace.tsx`
- `TaskSelectorPanel.tsx`
- `FiveComponentBuilder.tsx`
- `MethodAndFormatPanel.tsx`
- `EvaluationFeedbackPanel.tsx`
- `VersionHistoryAndCompare.tsx`

## 7. Known Limitations
- Execution runs in `SIMULATED` demonstration mode only; no live external LLM provider is connected.
- `frontend/src/simulations/modules/m02/__tests__/stages.test.tsx` (Module 02, outside Phase 2 scope) has a pre-existing failure where `LandingPreview` renders `cta_text` twice while the test calls `getByText` instead of `getAllByText`.
