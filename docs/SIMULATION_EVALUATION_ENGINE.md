# Simulation Evaluation & Feedback Engine (Prompt 28)

Common, server-side evaluation for all 18 simulations, built on the existing
`assessments` app (Assessment/Criterion/Attempt/Result + progression). Scores
are computed **only** from simulation execution snapshots on the backend —
client-supplied `criterion_scores` are never accepted by this engine (the
legacy quiz endpoint is unchanged).

## Architecture (`backend/apps/simulator_engine/evaluation.py`)
Separate evaluator layers — no single mega-function:
- **InputValidationEvaluator** — failed/not-completed executions gate everything (score 0, critical).
- **RuleEvaluator (A)** — objective checks: output flags, thresholds, character/word limits, sums, sequences, and **calculation validation** (ROAS recomputed from revenue ÷ spend, 5% tolerance).
- **RubricEvaluator (B)** — evidence coverage: presence, counts, keyword/concept coverage, length.
- **ScenarioEvaluator (C)** — decision quality (preferred = full, acceptable = half, else 0).
- **AiAdvisoryEvaluator (D)** — strengths/missing concepts/suggestions only. **Cannot override** scores, pass/fail, or critical failures (tested). Currently a deterministic local advisor — no external LLM is configured/hard-coded; LLM narrative feedback is the remaining incomplete piece (below).
- **FeedbackService** — overall result (explains *why*), criterion scores, strengths, weaknesses, missing requirements, recommendations, revision topics, next learning step.
- **MasteryService** — configurable conditions: score ≥ module passing score (default 70), no critical failure, required steps completed, deliverable submitted, mandatory assessment passed. Computed and persisted backend-side only.

## Rubrics (`rubrics.py`, migration `assessments 0004`)
18 distinct module rubrics (3–7 criteria each), every module's weights sum to
100 (verified in DB and tests). Each criterion: title/description, weight,
evaluation method (rule/rubric/scenario/ai_assisted), scoring scale
(`0-weight`), expected evidence, feedback rules, recommended topic, critical
flag, and a deterministic `check_spec`. M06 reuses the pre-existing Google Ads
rubric codes/weights (conversion-tracking remains critical). Examples:
M03 keyword intent + on-page limits + AEO; M06 campaign structure/negatives/RSA/
budget math; M11 five-part prompt formula; M14 trigger→condition→approval board;
M18 coherence/working workflow/portfolio/business value.

## API
```
POST /api/v1/assessments/simulations/<execution_id>/evaluate/   -> attempt-scoped feedback (201)
GET  /api/v1/assessments/modules/<n>/rubric/                    -> criteria, total weight
GET  /api/v1/assessments/modules/<n>/feedback-history/          -> all attempts, preserved
```
Every evaluation creates a **new** `AssessmentAttempt`+`AssessmentResult`;
retakes preserve history and return `previous_score`/`score_delta`. Frontend:
`SimulationFeedbackPanel` (criterion table with per-criterion "why", strengths/
weaknesses, recommendations, next step) wired into the budget simulation page
via **Evaluate my simulation**.

## Progression integration
A passing result (≥70, no critical failure) records the attempt as passed and
marks assessment/mastery steps; the existing
`ProgressionService.complete_module` — which independently re-checks a passed
result ≥70 with no critical failure plus all prior steps — is the only path
that marks `MASTERED` and unlocks Module N+1. Students/frontend cannot set
mastery directly (tested: failing evaluation leaves the next module locked).

## Test results (actual, this run)
- New: `apps.simulators.test_evaluation_engine` — **8/8 pass**: all-module rubric totals/distinctness, strong execution passes with server-recomputed ROAS (fraction 1.0), weak execution critical-fails (conversion tracking) and advisory cannot override, failed execution scores 0, retakes preserved with delta + history, passing evaluation unlocks next module via progression, failing evaluation does not, cross-student (400) and unauthenticated (401) rejection.
- Regression: existing assessments + Prompt 24/25/27 suites — **24/24 pass**; frontend **30/30 pass**; production build passes; live rubric endpoint verified (M06: 7 criteria, total 100).

## Incomplete / limitations
- **AI-assisted evaluation is advisory-only and non-LLM**: notes are generated deterministically from criterion evidence (no external provider configured). Wiring a real provider behind the same `AiAdvisoryEvaluator` interface (with mandatory-rule override prohibition intact) is future work; no scores depend on it.
- Rubric `check_spec`s for Modules 01–05 and 07–18 reference the input fields their (planned) simulations will produce; until those simulations land, those rubrics evaluate any execution-shaped evidence deterministically but have no playable simulations to grade. M06 (budget/Google Ads) is fully exercised end-to-end today.
- The legacy quiz `submit_attempt` still accepts client `criterion_scores` for quiz-based attempts; the simulation evaluation endpoint does not. Unifying the legacy path to server-side rubric scoring is recommended follow-up.
