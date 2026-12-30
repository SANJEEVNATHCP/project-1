# Responsive Search Ad & Asset Engine

## Overview
Module 06's Google Ads Search Simulator includes an educational **Responsive Search Ad (RSA)** editor, **Ad Assets** manager (Sitelinks & Callouts), **Fictional Search Ad Preview**, and an **Ad Quality & Relevance Evaluator**.

All validation, previews, and quality feedback are strictly educational and deterministic. The platform does not connect to Google Ads or guarantee live ad approval or Quality Score.

---

## 1. Backend Architecture
Implemented in `backend/apps/simulators/rsa_engine.py` (`RsaAndAssetsService`) and exposed via `backend/apps/simulators/views.py` and `backend/apps/simulators/urls.py`:

| Endpoint | Method | Purpose |
|---|---|---|
| `/api/v1/simulators/google-ads/rsa/` | `GET` | Retrieve saved RSA draft and current quality feedback |
| `/api/v1/simulators/google-ads/rsa/` | `PUT` | Validate and save Final URL, Display Paths, 10 Headlines, 4 Descriptions |
| `/api/v1/simulators/google-ads/rsa/preview/?combo=N` | `GET` | Generate an educational Search ad preview combination |
| `/api/v1/simulators/google-ads/assets/` | `GET` | Retrieve saved Sitelinks and Callouts with quality feedback |
| `/api/v1/simulators/google-ads/assets/` | `PUT` | Validate and save 4 Sitelinks and 4 Callouts |

### Validation Rules
- **Final URL**: Must be a valid `http://` or `https://` URL.
- **Display Paths 1 & 2**: Maximum 15 characters each.
- **Headlines**: 10 non-empty headlines required for assignment completion, each `<= 30` characters, no duplicates, optional `pinned_position` (`1`, `2`, or `3`).
- **Descriptions**: 4 non-empty descriptions required, each `<= 90` characters, no duplicates.
- **Sitelinks**: 4 sitelinks required, each with `text` (`<= 25` chars), valid destination `url`, and optional `description`; duplicates rejected.
- **Callouts**: 4 callouts required, each `<= 25` characters; duplicates rejected.

### Ad Quality & Relevance Feedback
Evaluates an 8-item checklist (`required_headlines_completed`, `required_descriptions_completed`, `character_limits_respected`, `landing_page_url_provided`, `clear_cta_included`, `relevant_keywords_included`, `four_sitelinks_added`, `four_callouts_added`) and produces actionable recommendations (CTA presence, keyword-to-ad alignment, product/service alignment, duplicate detection, unsupported superlative claim warnings).

---

## 2. Frontend Architecture
- `frontend/src/features/simulators/components/RsaAndAssetsPanel.tsx`:
  - `RsaEditorPanel`: Final URL, Display Paths, 10 headlines with live `X/30` counters and optional pinning dropdown + educational explanation, 4 descriptions with live `X/90` counters, Fictional Search Ad Preview with combination cycler, and 8-item Ad Quality Checklist.
  - `AdAssetsPanel`: 4 Sitelinks (`text`, `url`, `description`) and 4 Callouts with live `X/25` counters and progress badges.
- Wired into Steps 8 and 9 of `frontend/src/features/simulators/GoogleAdsSimulatorPage.tsx`.

---

## 3. Verification
- **Backend tests**: `apps.simulators.tests.RsaAndAssetsTests` verifies 10 headlines, 4 descriptions, `>30` / `>90` char limit rejection, missing URL rejection, 4 sitelinks, 4 callouts, duplicate detection, preview generation with pinning, and 8-item quality feedback.
- **Frontend tests**: `frontend/src/features/simulators/__tests__/rsaAndAssets.test.tsx` verifies live character counters, disabled save on character limit violation, optional pinning guide, preview rotation, 8-item checklist, and 4 sitelink / 4 callout slots.
