# Simulation Registry (Prompt 25)

Central registry connecting Phases 1–4 and Modules 01–18 to their simulation
experiences. Built on the Prompt 24 engine (`docs/SIMULATION_ENGINE_ARCHITECTURE.md`);
Module 06 legacy integration is preserved.

## Honest counts (registered ≠ implemented)

| Category | Count |
|---|---|
| Registered simulations | **19** (18 main — one per module — + 1 supporting) |
| Tested / published (playable) | **2** — `google-ads-search-simulator` (M06, legacy, entry `/simulators/google-ads`), `campaign-budget-calculator` (M06 supporting, generic engine, entry `/simulations/budget-calculator`) |
| Ready for testing | **1** — `website-landing-page-simulator` (M02, legacy audit exists, not yet on generic engine, entry `/simulators/landing-page`) |
| Planned / in development | **16** — all other modules |

Only `tested`/`published` entries are playable. Planned simulations are never
shown as playable to students and cannot be started/executed (403
`SIMULATION_NOT_PUBLISHED`).

## Registry fields (DB: `Simulation`, migration `simulators 0005`)
Stable unique `slug` (Simulation ID), name, category, engine type (`engine_key`),
module → phase (via FK), `required_inputs`, `expected_outputs`, `prerequisites`
(module numbers), `completion_requirements`, `evaluation_method`,
`implementation_status` (`planned | in_development | ready_for_testing | tested | published`),
`entry_point` (frontend route), `is_main` (main vs supporting — a module may have
multiple supporting simulations/activities).

Definitions live in `backend/apps/simulator_engine/definitions.py` as data;
`ensure_simulation_registry()` upserts them idempotently; `definition_counts()`
reports registered vs playable honestly.

## The 18 main entries
| Module | Slug | Status |
|---|---|---|
| 01 | business-marketing-strategy-simulator | planned |
| 02 | website-landing-page-simulator | ready_for_testing (legacy) |
| 03 | seo-keyword-research-simulator | planned |
| 04 | content-marketing-simulator | planned |
| 05 | social-media-campaign-simulator | planned |
| 06 | google-ads-search-simulator (+ supporting campaign-budget-calculator) | **tested** |
| 07 | meta-ads-campaign-simulator | planned |
| 08 | email-whatsapp-nurturing-simulator | planned |
| 09 | ga4-analytics-simulator | planned |
| 10 | ai-model-exploration-lab | planned |
| 11 | prompt-engineering-lab | planned |
| 12 | ai-agent-architecture-lab | planned |
| 13 | ai-marketing-agent-lab | planned |
| 14 | agent-workflow-automation-lab | planned |
| 15 | analytics-agent-lab | planned |
| 16 | crm-lead-management-lab | planned |
| 17 | ai-security-lab | planned |
| 18 | capstone-simulation | planned |

## Integration points
- **Student list** (`GET /simulators/engine/simulations/`): only tested/published.
- **Module detail** (`GET /progress/modules/<n>/`): includes `simulations` for that
  module; the module workspace renders a registry card — playable entries link to
  `entry_point`, planned entries render disabled with their status. No
  simulation-selection screen; entry is always via the current module, and the
  fixed `01 → … → 18` progression/locking is unchanged.
- **History/assessment**: unchanged from Prompt 24 (executions per student, submit handoff).
- **Admin catalogue** (`GET /simulators/engine/catalogue/`, frontend
  `/admin/simulations`): all 19 entries with module, phase, category, engine,
  implementation/test/publication status. Backend enforces admin/instructor/staff
  (students → 403); frontend guard is defence-in-depth. Demo admin:
  `admin@platform.local` / `admin1234` (local dev only).

## Tests
`apps.simulators.test_simulation_registry` (7 tests, all passing alongside the 6
Prompt 24 engine tests): 18 modules registered, unique slugs, phase mapping,
honest counts, student list hides unpublished, module detail shows planned as
non-playable, unpublished start/execute → 403, catalogue permissions, M06 legacy
+ generic integrations preserved, progression locking intact.
