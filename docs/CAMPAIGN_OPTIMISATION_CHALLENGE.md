# Google Ads Campaign Optimisation Challenge

## Overview
The Campaign Optimisation Challenge turns a student's baseline Google Ads simulation into an interactive diagnostic and decision-making exercise.

---

## 1. Challenge Generation & Evidence
- `OptimisationChallengeService.generate_problems_from_result` inspects the student's latest `SimulatorResult` (`performance_metrics`, `campaign_overview`, `summary`, and `warnings`) and surfaces only problems supported by actual simulation data (e.g., `high_cpa`, `low_ctr`, `high_cpc`, `weak_keyword_relevance`, `poor_landing_page_match`, `missing_conversion_tracking`, `budget_allocation`).
- Displays business objective, budget constraints, target CPA (₹500), break-even CPA (₹750), and target ROAS (2.0x).

---

## 2. Student Decisions & Re-Simulation
- Students select a targeted improvement action per problem and write an evidence-backed explanation (`OptimisationDecisionRecord`).
- Re-simulation saves a new `SimulatorResult` version (`run_number + 1`) without overwriting the baseline run, and computes a **Before-and-After Comparison** across CTR, Average CPC, Conversions, CPA, ROAS, and Budget Utilisation %, explicitly noting trade-offs.

---

## 3. 6-Criterion Decision Evaluation (100 Points)
Decisions are evaluated on reasoning quality rather than solely on whether a metric increased:
1. Problem Understanding (15)
2. Evidence-Based Reasoning (20)
3. Relevance of Selected Action (25)
4. Budget Awareness (15)
5. Business Objective Alignment (15)
6. Explanation Quality (10)

---

## 4. Endpoints & UI
- `GET /api/v1/simulators/google-ads/optimisation/`
- `POST /api/v1/simulators/google-ads/optimisation/<uuid>/decisions/`
- `POST /api/v1/simulators/google-ads/optimisation/<uuid>/resimulate/`
- Frontend: `frontend/src/features/simulators/OptimisationChallengePage.tsx` (route `/simulators/optimisation`).
