# Module 11 — Reusable Prompt Templates & Student Prompt Library

## 1. Reusable Prompt Template Catalogue (15 Templates)
Seeded idempotently by `Module11TemplatesSeedService.ensure_templates_seeded()` (`backend/apps/ai_services/module11_templates_seed.py`) across 5 categories using **GreenLeaf Naturals / Aloe Vera Face Gel**:

1. **SEO and Content Marketing (`seo_content`):**
   - SEO Blog Introduction Prompt
   - SEO Keyword Research Organisation Prompt
   - Product Description Prompt
   - Blog Outline Generation Prompt
2. **Social Media Marketing (`social_media`):**
   - Instagram Caption Prompt
   - Social Media Content Calendar Prompt
   - Social Media Campaign Idea Prompt
3. **Paid Advertising (`paid_advertising`):**
   - Google Ads Search Advertisement Prompt
   - Meta Ads Campaign Copy Prompt
   - Advertising Headline Variation Prompt
4. **Email and Customer Communication (`email_customer`):**
   - Marketing Email Prompt
   - Customer Enquiry Response Prompt
   - Lead Follow-Up Message Prompt
5. **Marketing Analytics (`marketing_analytics`):**
   - Marketing Performance Summary Prompt
   - Campaign Improvement Recommendation Prompt

Each template includes `when_to_use`, `common_mistakes`, `example_completed_prompt`, `variables_json`, and the five-component structure (`role`, `task_instruction`, `context`, `constraints`, `output_format`).

## 2. Variable Replacement & Prompt Lab Integration
- `POST /api/v1/module-11/prompt-lab/templates/<id>/populate/` validates required variables and replaces `[KEY]` placeholders without mutating the underlying `PromptTemplate` record.
- Students can preview the populated five-component prompt, open it directly in the existing Prompt Engineering Laboratory (without auto-running), or save it to **My Prompt Library**.

## 3. Personal Student Prompt Library
Stored in `StudentPromptLibraryEntry` (`ai_services_studentpromptlibraryentry`, migration `0006_prompttemplate_studentpromptlibraryentry.py`), scoped strictly to `student`:
- **Save:** Save from Prompt Lab, Template Catalogue, or manual input with title, description, category, and tags (preventing accidental duplicate active entries).
- **Browse, Search, Filter & Sort:** `GET /api/v1/module-11/prompt-lab/library/` supports search (`q` across title, description, category, task, tags), `category` filter, `favourites_only`, `archived`, `sort` (`recent_updated`, `recent_created`, `title_asc`, `favourites`), and pagination (`page`, `page_size`).
- **Manage:** Edit (`PATCH .../library/<id>/`, never overwriting `PromptLabPrompt` version history), Duplicate (`POST .../duplicate/`), Favourite (`POST .../favourite/`), Archive (`POST .../archive/`), Restore (`POST .../restore/`), and Reuse in Prompt Lab (`POST .../reuse/`, transferring components without auto-running).

## 4. Progression Integration
- `ProgressionService.check_module11_workspace_gate` (`backend/apps/progress/services.py`) requires both Prompt Lab completion (`>= 2` versions, `>= 1` demo, `>= 1` refinement, `>= 1` final selection) and at least `1` saved `StudentPromptLibraryEntry` before advancing `simulated_results`.
- Module 12 remains locked (`403`) until Module 11 assessment (`>= 70`) and module completion.

## 5. Known Limitations
- Execution remains in `SIMULATED` demonstration mode only (no live external LLM provider).
- `frontend/src/simulations/modules/m02/__tests__/stages.test.tsx` (Module 02, outside Phase 2) has a pre-existing failure unrelated to Module 11.
