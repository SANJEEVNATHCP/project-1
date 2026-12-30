# Landing-Page Quality and Conversion Evaluation System

## Overview
The Landing-Page Quality & Conversion Evaluation System connects a student's Google Ads campaign to their destination page through a **structured manual audit** (V1 does not perform external web crawling).

---

## 1. Data Source Distinction
- **Student-Entered Information**: Landing-page URL, page headline, supporting description, product/service details, main CTA, form fields, trust elements, mobile usability checks, and self-assessment items.
- **Automated Checks**: Deterministic comparison against the student's active Google Ads `SimulatorSession` (campaign objective, keywords, RSA headlines/descriptions, and Final URL), rubric-weighted scoring, form-length checks, and unsupported-claim checks.
- **Simulated Recommendations**: Prioritised optimisation items (`critical`, `high`, `medium`, `low`) and fictional conversion event logging (`sim_event:<event_name>`).

---

## 2. Evaluation Rubric (Total = 100)
| Criterion | Weight |
|---|---:|
| Message Relevance | 25 |
| Headline & Value Proposition | 20 |
| Call to Action (CTA) | 20 |
| Trust & Credibility | 15 |
| Form Experience | 10 |
| Mobile Experience | 10 |
| **Total** | **100** |

---

## 3. Campaign Message-Match & Conversion Tracking
- Compares ad copy and keywords against the landing-page headline, description, product details, and CTA.
- Flags offer mismatches (e.g., ad promises `"free consultation"` while landing page promotes paid pricing only), missing keywords, objective-to-CTA mismatches, and URL mismatches.
- Educates students on selecting a meaningful conversion event (`form_submission`, `purchase`, `booking_request`, `qualified_lead`, `phone_call_click`) rather than counting passive page visits.

---

## 4. Backend & Frontend Files
- Model: `backend/apps/simulators/models.py` (`LandingPageAudit`)
- Engine: `backend/apps/simulators/landing_page_engine.py` (`LandingPageEvaluationService`)
- Endpoints: `GET/POST /api/v1/simulators/landing-page/audits/`, `GET /api/v1/simulators/landing-page/audits/<uuid>/`
- Frontend: `frontend/src/features/simulators/LandingPageAuditPage.tsx` (route `/simulators/landing-page`)
- Tests: `apps.simulators.tests.LandingPageEvaluationTests` and `frontend/src/features/simulators/__tests__/landingPageAudit.test.tsx`
