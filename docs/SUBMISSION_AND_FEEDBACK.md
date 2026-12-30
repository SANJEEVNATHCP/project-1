# Student Deliverable Submission and Feedback System

## Overview
A reusable, versioned deliverable submission and reviewer feedback system supporting all 18 course modules, starting with the **Module 06 Google Ads Campaign Plan and Performance Report**.

---

## 1. Submission Lifecycle & Statuses
Supported statuses (`StudentSubmission.Status`):
- `draft`
- `ready_for_submission`
- `submitted`
- `under_review`
- `feedback_available`
- `revision_requested`
- `resubmitted`
- `approved`

Deadlines (`deadline_at`) are optional and nullable — no synthetic deadlines are invented when none are configured.

---

## 2. Module 06 12-Item Required Deliverables Checklist
Before allowing final submission of `google_ads_campaign`, `SubmissionService.get_module06_checklist` verifies:
1. Campaign objective and settings
2. Three ad groups
3. Keyword plan with match types
4. Ten negative keywords
5. Responsive search ad with 10 headlines and 4 descriptions
6. Four sitelinks
7. Four callouts
8. Budget and bidding plan
9. Conversion tracking plan
10. Campaign simulation results
11. Performance analysis
12. Optimisation recommendations

---

## 3. Immutable Snapshots, Revisions & Assessment Rubric
- On submission, `snapshot_json` freezes `submitted_content`, `campaign_configuration_version`, `simulation_result`, and `submitted_at`.
- Submissions are never auto-approved merely because all fields are filled.
- Revising after feedback or revision requests creates a new `version` with status `resubmitted`, preserving earlier versions untouched.
- Authorised reviewers (`instructor`, `admin`, `is_staff`) evaluate submissions against the Module 06 rubric (`campaign_structure`: 15, `keywords_match_types_negatives`: 20, `rsa_message_relevance`: 15, `budget_bidding_estimates`: 15, `conversion_tracking`: 10, `simulated_campaign_outcome`: 10, `explanation_and_optimisation`: 15), recording overall feedback, strengths, improvement areas, recommended changes, and an `AuditLog` entry.

---

## 4. File Security & Permissions
- Blocks executable extensions (`.exe`, `.bat`, `.cmd`, `.sh`, `.ps1`, `.js`, `.msi`, `.dll`, `.scr`, `.php`, `.py`, `.vbs`), validates MIME types (`PDF`, `PNG`, `JPEG`, `CSV`, `DOCX`) and size (`<= 10 MB`), generates private UUID-prefixed `storage_key` paths (`is_private=True`).
- Students can access and modify only their own drafts/submissions; only authorised reviewers can post reviews.
