# Module 01 — Business Strategy and Digital Marketing Planning Simulator (Prompt 29)

Phase 1 · Module 01 simulation built entirely on the Prompt 24 engine, Prompt 25
registry, Prompt 26 workspace, Prompt 27 scenarios/datasets and Prompt 28
evaluation. No new engine; Google Ads simulator untouched.

## Architecture
- **Handler:** `backend/apps/simulator_engine/m01_engine.py` (`BusinessStrategyHandler`,
  engine_key `business_strategy`, registered in `registry.py`). Pure deterministic
  stage scoring over the student's actual inputs; executions/snapshots/history via
  the generic engine (`simulation_version` + scenario slug/version recorded per run).
- **Registry:** `business-marketing-strategy-simulator` in `definitions.py` —
  status `tested`, entry `/simulations/business-marketing-strategy-simulator`.
- **Evaluation:** `rubrics.py` M01 = 10 criteria × 10 (business understanding …
  integrated strategy), budget + integrated criteria critical; each backed by a
  `stage_fraction` check against `output.stage_evaluations` (Prompt 28). Stage-level
  feedback (completed/missing/mistakes/recommendations) is produced by the handler
  per stage and shown in results; final evaluation via Prompt 28 endpoint.
- **Progression:** entered via Module 01 (module detail `simulations` +
  `scenario_assignment`); mastery only through the existing
  `ProgressionService.complete_module` gate (passed result ≥70, no critical
  failure, all prior steps). M02 stays locked until then (tested both ways).

## The 10 stages (sequential in UI; backend scores every stage from one execution)
1. **Business Discovery** — scenario card; model, problem, primary objective.
2. **Product Analysis** — key products, benefits, problems solved, USP.
3. **Target Audience** — segments, primary audience, needs, pain points.
4. **Customer Personas** — persona builder (8 attributes, multiple personas).
5. **Competitor Analysis** — editable comparison table, strengths/weaknesses, market gap.
6. **SWOT** — 4-quadrant board; relevance scored against scenario vocabulary
   (products/challenges/audience) so generic SWOTs score lower (tested).
7. **Objectives & Positioning** — objective builder (type/metric/target/timeframe),
   positioning, value proposition, message, differentiation.
8. **Channel Selection** — 7 recognised channels, each requiring a rationale.
9. **Budget Allocation** — per-selected-channel amounts; available/allocated/
   remaining shown live; over-allocation and unselected-channel allocation are
   detected mistakes; utilisation scored.
10. **Integrated Strategy** — KPI framework, action plan, summary; the final
    `strategy_report` (13 sections) is assembled **only from actual student inputs**.

## Scenarios & datasets
- **3 complete M01 scenarios** (from Prompt 27, now explicitly offered for M01
  when no Practice Brand exists): ThreadKart (e-commerce), BrightPath (education),
  CloudDesk (SaaS). With a Practice Brand, that student's own business is used
  consistently instead (Prompt 27 rule). Scenario version is stored on the execution output.
- **4 M01 datasets** (≥3 records each): market basics (pre-existing),
  products/services, customer segments, competitors/channels (Prompt 29 additions).
  Total platform datasets now **21**. All fictional; labelled as invented educational values.
- Platform totals: **8 scenarios, 21 datasets, 19 registered simulations, 3 tested/playable**
  (M01, M06 Google Ads + budget calculator).

## Frontend (`frontend/src/simulations/modules/m01/`)
- `Module01Page.tsx` — shared `SimulationWorkspace` with 10 sequential steps
  (navigation locked past incomplete stages), draft autosave/resume (Prompt 26),
  stage-score/budget results, **Evaluate final strategy** (Prompt 28 feedback panel),
  execution history. Reached from the Module 01 workspace registry card — no
  separate selection screen.
- `stages.tsx` — distinct component per stage (scenario card + decision panel,
  persona builder, competitor table, SWOT board, objective builder, channel
  checkboxes with rationale, budget controls with live remaining, KPI/action builders).

## API (unchanged generic surface)
`GET engine/simulations/` (M01 playable) · `POST engine/simulations/<slug>/start|execute/`
· draft `inputs/` save · `history/` · `POST /assessments/simulations/<id>/evaluate/`
· `GET engine/admin/executions/?slug=…` (admin-only inspection, Prompt 29 §12).

## Tests (actual results)
- Backend `test_module01` **8/8**: registration/playable + 3 scenario choices +
  datasets; full journey (10 stages >0.5, budget math, report assembled from
  inputs, scenario version); over-budget flagged; incomplete scores low;
  generic SWOT < relevant SWOT; evaluation ≥70 passes and unlocks M02 via
  progression (and M02 403 before); admin executions 403-for-student; draft resume.
- Regression: engine/registry/scenarios/evaluation/assessments/Google Ads suites
  — **59 backend tests OK** total; `manage.py check` clean; no missing migrations.
- Frontend: **34/34 tests pass** (incl. 3 new M01 stage tests: SWOT add, budget
  over-allocation flag, persona builder); production build passes; live smoke:
  M01 listed playable for demo student, page HTTP 200.

## Known limitations
- Stage order is enforced in the UI and by completeness scoring; the generic
  engine endpoint itself accepts a full-payload execution (single-run design) —
  partial-stage submissions are executed but score proportionally low.
- AI-assisted criterion (Stage 10) uses the Prompt 28 deterministic advisory;
  no external LLM is configured (documented in Prompt 28), and it cannot override rules.
- Dashboard summary (current stage/latest evaluation) is shown inside the module
  workspace/simulation page; a dedicated dashboard widget was not added.
