# Module 10: AI Output Comparison and Evaluation System

## 1. Purpose
Teaches Module 10 students that different AI outputs for the exact same marketing prompt vary in quality, accuracy, and brand suitability—and that a confident, fluent response is not automatically factual.

---

## 2. Five GreenLeaf Naturals Marketing Scenarios
All scenarios share consistent fictional business context (**GreenLeaf Naturals — Aloe Vera Face Gel**) and supply all required facts upfront:
1. **Scenario A — Product Description** (`product-description`)
2. **Scenario B — Social Media Caption** (`social-media-caption`)
3. **Scenario C — SEO Content** (`seo-content`)
4. **Scenario D — Marketing Research** (`marketing-research`)
5. **Scenario E — Customer Communication** (`customer-communication`)

Each scenario provides two clearly labeled simulated outputs (`Sample Output A` and `Sample Output B`) generated from the same common prompt.

---

## 3. Evaluation Criteria & Transparent Scoring
Students rate each output from **1 to 5** across 8 criteria:
- Relevance, Accuracy, Completeness, Clarity, Creativity, Audience suitability, Brand consistency, Practical usefulness.

Backend calculation (`AIOutputComparisonService.evaluate_outputs`):
\[\text{Average Score} = \frac{\text{Sum of Criterion Ratings}}{\text{Number of Rated Criteria}}\]
- Individual criterion scores remain visible alongside the average.
- Students can revise ratings before final submission.
- Higher average scores do not automatically declare an output factually correct.

---

## 4. Factual Verification & Final Decision
- **Claim Verification Challenge** (`/verify-claims/`): Students classify statements as `supported`, `needs_verification`, or `do_not_publish` and specify what additional evidence is required.
- **Final Output Selection** (`/submit/`): Students choose the most useful output (even if not the highest raw average), explain their reasoning, identify a weakness, list required edits, and confirm human verification.

---

## 5. Backend Models & APIs (`/api/v1/module-10/comparisons/`)
Models (`apps/ai_services/models.py`, migration `0003`):
- `ComparisonScenario`
- `ComparisonOutput`
- `StudentComparisonSubmission`

Endpoints:
- `GET /` — List 5 scenarios + 8 evaluation criteria + student status
- `GET /<uuid>/` — Scenario detail, supplied facts, outputs, and student submission
- `GET /<uuid>/outputs/` — Scenario outputs
- `GET /criteria/` — 8 evaluation criteria
- `POST /<uuid>/evaluate/` — Save 1–5 ratings & recalculate server-side scores
- `POST /<uuid>/verify-claims/` — Submit factual claim verification
- `POST /<uuid>/submit/` — Submit final decision & generate deterministic feedback
- `GET /progress/` — Workspace progress (does not auto-complete Module 10 or unlock Module 11)

---

## 6. Frontend Components (`frontend/src/features/ai-tools/comparisons/`)
`AIOutputComparisonWorkspace`, `ComparisonScenarioSelector`, `MarketingScenarioPanel`, `ComparisonOutputCard`, `OutputEvaluationForm`, `EvaluationCriterionCard`, `ComparisonScorePanel`, `ClaimVerificationActivity`, `FinalOutputSelection`, `ComparisonFeedbackPanel`, `ComparisonProgress` — integrated into Module 10 of `ModuleWorkspacePage.tsx`.
