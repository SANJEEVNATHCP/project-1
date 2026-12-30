# Module 10: Fact-Checking and Responsible AI Challenge

## 1. Learning Objectives
Teaches Module 10 students to verify factual statements against supplied evidence, distinguish unverifiable claims from contradicted claims, spot biased targeting, protect customer PII and credentials, respect copyright and usage rights, and complete a pre-publication human review.

---

## 2. Six Sequential Challenges (100 Points Total)
1. **Challenge 1 — Identify Incorrect Information** (`statement_classification`, 15 pts): Classifies statements as `supported`, `contradicted`, or `unverifiable` (missing evidence is never treated as false).
2. **Challenge 2 — Verify Marketing Claims** (`claim_review`, 20 pts): Reviews GreenLeaf Naturals Aloe Vera Face Gel statements (`safe_to_use`, `requires_evidence`, `reject_or_rewrite`) and requires identifying the problem and rewriting unsupported promises cleanly.
3. **Challenge 3 — Identify Bias** (`bias_identification`, 15 pts): Identifies age/income stereotyping in AI recommendations, explains missing evidence, and rewrites inclusively.
4. **Challenge 4 — Protect Privacy** (`privacy_classification`, 15 pts): Classifies data into `public`, `business_confidential`, `personal`, and `highly_sensitive_credentials` + safe-to-share decisions.
5. **Challenge 5 — Copyright and Content Responsibility** (`copyright_scenarios`, 15 pts): Evaluates plagiarism and lookalike trademark visual scenarios without offering legal guarantees.
6. **Challenge 6 — Human Review and Responsible Publishing** (`final_review_checklist`, 20 pts): 10-point pre-publication checklist + written issue explanation (educational simulation only).

---

## 3. Scoring & Attempt Persistence
- Deterministic answer keys for objective items; documented rubrics for rewrites, bias explanations, and final review explanations.
- `StudentResponsibleAIAttempt` stores attempt number, score, submitted answers, and feedback per student without auto-completing Module 10 or unlocking Module 11.

---

## 4. Backend Models & APIs (`/api/v1/module-10/responsible-ai/`)
Models (`apps/ai_services/models.py`, migration `0004`): `ResponsibleAIChallenge`, `StudentResponsibleAIAttempt`.
Endpoints:
- `GET /challenges/`
- `GET /challenges/<uuid>/`
- `POST /challenges/<uuid>/submit/`
- `POST /claims/review/`
- `POST /bias/evaluate/`
- `POST /privacy/evaluate/`
- `POST /final-review/`
- `GET /progress/`

---

## 5. Frontend Components (`frontend/src/features/ai-tools/responsible-ai/`)
`ResponsibleAIChallenge`, `ChallengeIntroduction`, `EvidencePanel`, `StatementClassification`, `MarketingClaimReview`, `ClaimRewriteEditor`, `BiasIdentificationActivity`, `PrivacyClassificationActivity`, `CopyrightScenarioActivity`, `HumanReviewChecklist`, `ChallengeFeedback`, `ResponsibleAIProgress` — integrated into Module 10 of `ModuleWorkspacePage.tsx`.
