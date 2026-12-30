# Module 11 — Practical Activities, Mastery Assessment, and Completion Integration

## 1. Implementation Audit & Gap Resolution
- **Curriculum & Activities:** 7 ordered `LearningUnit` items and 6 `LearningActivity` items (`multiple_choice`, `short_answer`, `content_creation`) were already seeded and integrated with `ActivityEngineService`. Gap resolved: `independent_challenge` now enforces completion of all 6 activities (`409 Conflict` if incomplete).
- **Assessment & Remediation:** Extended Module 11's `AssessmentQuestion` bank from 5 to **7 questions** (100 marks total) covering all 7 units, including scenario-based questions. `AssessmentEngineService.submit_assessment` maps missed Module 11 questions to exact unit remediation (`Unit 1`–`Unit 7`) in `weak_criteria` and `recommended_topics`.
- **Portfolio Deliverables:** Added `Module11PortfolioService` (`backend/apps/ai_services/module11_portfolio_service.py`) and `Module11PortfolioPanel.tsx` (`GET/POST /api/v1/module-11/prompt-lab/portfolio/`) backed by `StudentSubmission` and `SubmissionFeedback`.

## 2. Six Portfolio Deliverables Validated on Backend
1. **Five-Component Prompt:** At least 1 Prompt Lab prompt with Role, Task, Context, Constraints, and Output Format.
2. **Zero-Shot & Few-Shot Comparison:** Both `zero_shot` and `few_shot` prompts executed in Prompt Lab + >= 20-char comparison explanation.
3. **Prompt Refinement Evidence:** >= 2 prompt versions + 1 final selected prompt + >= 20-char refinement explanation.
4. **Structured Output Prompt:** At least 1 prompt using `headings`, `bullets`, `table`, or `json`.
5. **Reusable Prompt Library:** At least 1 active `StudentPromptLibraryEntry`.
6. **Responsible AI Review:** >= 25-char human review notes + explicit `human_review_confirmed` checkbox.

## 3. Mastery & Module 12 Unlock Rules
- `ProgressionService.check_module11_workspace_gate` enforces:
  - `independent_challenge`: all 6 Module 11 practical activities completed (`409` otherwise).
  - `simulated_results` & `complete_module(11)`: all 6 activities + all 6 portfolio deliverables + submitted portfolio (`409` otherwise).
- Module 11 mastery requires assessment score >= 70% (`MASTERY_MIN_SCORE = 70`). Failing (<70%) returns targeted unit remediation and keeps Module 12 locked (`403`). Passing (>=70%) + completing Module 11 unlocks Module 12 (`200`).
