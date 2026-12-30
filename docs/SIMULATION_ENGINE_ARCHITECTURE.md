# Simulation Engine Architecture (Prompt 24)

Central reusable engine for all 18 modules. Legacy Google Ads simulator
(Prompts 14–23) is **unchanged** — its endpoints/tests keep working; the
generic engine wraps its budget calculator as the reference simulation.

## Backend (`backend/apps/simulator_engine/`, service layer over `apps.simulators` models)

| File | Role |
|---|---|
| `base.py` | `BaseSimulationHandler` contract: `validate(inputs, config) -> {field: msg}`, `run(...) -> SimulationResult{output, score, passed, evaluation}` |
| `registry.py` | `engine_key -> handler` registry. Registering a new simulation = 1 handler + 1 registry line + 1 DB `Simulation` row |
| `budget_engine.py` | Reference handler delegating to existing `CampaignBudgetCalculatorService` |
| `service.py` | `SimulationExecutionService`: access checks (locked module ⇒ 403), lifecycle, persistence, history, compare, submit-for-assessment. No business logic in views |
| `views.py` | Thin DRF `APIView`s, `IsAuthenticated` everywhere |

### Models (migration `simulators 0004`)
- `Simulation` — DB config: slug (Simulation ID), name, description, module (+phase via FK), simulator_type, engine_key, learning_objectives, instructions, input/processing/output config, evaluation_criteria, version, status.
- `SimulationExecution` — student, simulation, module_progress, `run_number` (unique per student+simulation), status, simulation_version, input/output snapshots, validation_errors, error_message, score/passed/evaluation, timestamps. Associated per student/phase/module/simulation; queries are always student-scoped.

### Lifecycle (explicit states)
`not_started → ready → in_progress → processing → completed | failed → submitted`
- `start` creates/reuses the in-progress draft; `save inputs` mutates only non-terminal rows.
- `execute` on a draft completes that row; executing a completed row **creates a new row** (`run_number+1`) — history is never overwritten.
- Validation errors or handler exceptions persist a `failed` execution (422) instead of crashing.
- `submit` (completed → submitted) is the assessment-evidence handoff.

### API (`/api/v1/simulators/engine/`)
```
GET  simulations/                                  list (+ is_accessible per student)
GET  simulations/<slug>/                           detail + history
POST simulations/<slug>/start/                     create/reuse draft
POST simulations/<slug>/execute/                   direct run (new execution)
GET  simulations/<slug>/history/                   own executions, newest first
GET  simulations/<slug>/compare/?from_run=&to_run= numeric diff of outputs
GET  executions/<id>/                              own execution only
PUT  executions/<id>/inputs/                       save draft inputs
POST executions/<id>/execute/                      run draft / rerun completed (new row)
POST executions/<id>/submit/                       completed → submitted
```

## Frontend (`frontend/src/simulations/`)
- `components/SimulationLayout.tsx` — reusable shell: title, objectives, instructions, workspace slot, Run button + processing state, results slot, previous executions, submit action.
- `hooks/useSimulation.ts` — load detail/history, run (handles 422 failed-execution payloads), submit.
- `services/simulationApi.ts` + methods on `apiClient` — engine endpoints.
- `registry/simulationRegistry.tsx` — slug → workspace component.
- `pages/BudgetSimulationPage.tsx` — reference workspace at `/simulations/budget-calculator`.

## Verification
- `apps.simulators.test_simulation_engine` (6 tests): registry/seed, full lifecycle + history-on-rerun, draft start→save→execute, invalid-input FAILED record, locked-module 403 / cross-student isolation / unknown slug / unauthenticated, handler-exception FAILED record.
- Legacy `apps.simulators.tests` (19 Google Ads tests) still pass.
- Reference simulation seeded lazily (`ensure_reference_simulation`, Module 06, slug `campaign-budget-calculator`) so no data migration is required.

## Limitations / next steps
- Only the budget-calculator reference simulation is registered; the other 17 module simulations are subsequent prompts (add handler + registry line + `Simulation` row + frontend workspace each).
- Assessment integration is the `submitted` status + stored score/passed/evaluation; wiring into `EvaluationService` mastery gates happens per-module when those simulations land.
- `processing` is synchronous (no queue); long simulations should move execution to Celery/n8n later without changing the API.
