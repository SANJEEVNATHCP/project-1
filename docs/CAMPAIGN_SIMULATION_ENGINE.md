# Google Ads Campaign Simulation Engine

## Overview
`CampaignSimulationEngine` (`backend/apps/simulators/simulation_engine.py`) processes a validated Google Ads Search campaign configuration and produces deterministic, reproducible educational simulation results. All outputs are explicitly labeled as **educational simulated data** and do not reproduce Google's internal auction algorithm or spend real money.

---

## 1. Deterministic Reproducibility
- Each simulation computes a deterministic SHA-256 seed from `(SIMULATION_VERSION, ASSUMPTION_DATASET_VERSION, canonical_campaign_state)` unless an explicit seed is supplied.
- Running the same campaign configuration with the same simulation version, assumption dataset (`edu-2026.1`), and seed always yields identical metrics, ad group breakdowns, keyword breakdowns, and warnings.

---

## 2. Simulation Inputs & Documented Factors
Inputs:
- Campaign objective, daily budget, duration, bidding strategy, conversion goal
- Ad groups, keywords, match types, negative keywords
- Responsive Search Ads & ad assets (sitelinks, callouts)
- Latest `LandingPageAudit` score & message-match alignment (when available)

Documented Educational Factors:
1. **Keyword Relevance (`keyword_relevance`)**: Scales with keyword count and exact/phrase match coverage.
2. **Search Intent Alignment (`search_intent_alignment`)**: Improves with negative keyword filtering (`0–10+` negatives).
3. **Ad Relevance (`ad_relevance`)**: Improves with 10 headlines, 4 descriptions, and 4 sitelinks + 4 callouts.
4. **Landing-Page Relevance (`landing_page_relevance`)**: Derived from the student's latest `LandingPageAudit` score.
5. **Conversion Tracking (`conversion_tracking_factor`)**: Penalizes simulated conversion rate when conversion tracking is incomplete.
6. **Budget Availability & Duration (`budget_availability_factor`, `campaign_duration_factor`)**: Modulates pacing ratio and flags low daily budgets (`< ₹300/day`).

---

## 3. Simulation Output & Warnings
- **Campaign Overview**: Status, planned budget, simulated spend, duration, impressions, clicks, conversions.
- **Performance Metrics**: CTR %, Average CPC, Total Cost, Conversion Rate %, CPA, Estimated Revenue, ROAS.
- **Ad Group Performance**: Separate metrics for every configured ad group (e.g., all 3 ad groups).
- **Keyword Performance**: Per-keyword impressions, clicks, CTR, Avg CPC, cost, conversions.
- **Ad Performance**: Per-RSA impressions, clicks, CTR, conversions, and asset variety notes.
- **Explanatory Warnings**: `missing_conversion_tracking`, `weak_keyword_relevance`, `poor_ad_relevance`, `incomplete_ad_assets`, `weak_landing_page_match`, `budget_constraint`, `expensive_acquisition`.

---

## 4. Simulation History
- Every completed run creates a new `SimulatorResult` row (`run_number` 1, 2, 3...) without overwriting earlier runs.
- Endpoint: `GET /api/v1/simulators/google-ads/history/` returns all runs with `campaign_version`, `simulation_version`, `seed`, `inputs_snapshot`, `results`, and `created_at`.
