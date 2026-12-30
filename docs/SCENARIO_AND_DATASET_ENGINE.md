# Business Scenario & Dataset Engine (Prompt 27)

Fictional, internally consistent businesses and datasets for the 18 module
simulations. All names/values are invented for education — no real customer
data, and invented values are never labelled as real industry benchmarks
(every seeded dataset states this in `source_description`).

## Actual counts (honest)
- **Scenarios created: 8** — one per category: retail (BrewBox Café), education
  (BrightPath Learning Centre), SaaS (CloudDesk), local service (FitFirst Gym),
  e-commerce (ThreadKart), healthcare (CarePlus Dental Clinic), professional
  services (LexBridge Consulting), startup (SnapByte Studio). All published.
- **Datasets created: 18** — one initial published dataset per module (M01–M18),
  each with ≥3 real records (min 3, verified by test), field definitions with
  types, validation rules (required fields, numeric types/ranges), dataset
  version, generation/source description and intended learning use.
  M06 reuses the Prompt 14–23 Google Ads reference data (ad-group/keyword
  suggestions/budget assumption tied to the existing engines).

## Models (migration `simulators 0006`)
- `BusinessScenario`: slug (Scenario ID), business_name, industry, business_type,
  category, description, products_services, target_audience, objectives,
  challenges, available_budget + currency, existing_channels, competitors,
  difficulty, associated `module` (phase derived), version, publication status.
- `ScenarioDataset`: slug + `version` unique together, scenario + module FKs,
  type (`csv | json | database`), `records` (structured JSON), field_definitions,
  validation_rules, source_description, intended_use, status
  (`draft | published | superseded | archived`), checksum helper.

## Services (`backend/apps/simulator_engine/scenarios.py`)
- `ensure_scenario_data()` — idempotent seeding; never overwrites existing v1 rows.
- `validate_records()` — required/type/range validation returning structured errors.
- `parse_csv_upload()` + `publish_dataset_version()` — CSV or JSON records become
  **version+1 published**; the previous version is marked `superseded` but kept
  intact. Historical student executions snapshot their own inputs/outputs, so
  scenario/dataset updates never silently change them (tested).
- `scenarios_for_module(student, n)` — student assignment with **cross-module
  consistency**: if the student has a Practice Brand (Module 01 deliverable), that
  same business identity/products/audience/objectives are returned for every
  module; otherwise the published scenario mapped to the module (fallback:
  BrewBox). Locked modules → 403. No selection screen anywhere.
- Admin operations (`require_admin`: staff/admin/instructor only): scenario
  create/list/patch+publish (publish bumps scenario version), dataset list,
  dataset validate, publish-version, CSV upload.

## API (`/api/v1/simulators/engine/`)
```
GET  scenarios/for-module/<n>/        assigned scenario(s) for current activity
GET  datasets/for-module/<n>/         published datasets for a module
GET/POST admin/scenarios/             list / create (draft)
PATCH admin/scenarios/<slug>/         update fields; publish bumps version
GET  admin/datasets/                  all dataset versions
POST admin/datasets/<slug>/validate/  validate records against the dataset rules
POST admin/datasets/<slug>/publish-version/   JSON records -> new published version
POST admin/datasets/<slug>/upload-csv/        CSV text -> new published version
```
Module detail (`GET /progress/modules/<n>/`) also carries `scenario_assignment`.

## Frontend
- `ScenarioPanel` inside the generic simulation workspace: shows the assigned
  business, products, objectives, challenges and budget for the module — inside
  the activity, not a selection screen.
- Admin page `/admin/scenarios`: scenario list with Publish, create-scenario form,
  dataset versions list, CSV upload-as-new-version.
- API methods added to `apiClient` (getModuleScenarios/Datasets, admin CRUD/upload).

## Tests
`apps.simulators.test_scenarios_datasets` (7 tests, passing with the full
Prompt 24/25/26 suites): seed counts/categories/coverage/≥3 records and honest
source text, validation rules + validate endpoint, admin-only scenario creation +
publish versioning, CSV upload → v2 with v1 superseded-but-intact, student
assignment locking + Practice-Brand consistency across M01/M06 (incl. module
detail), datasets endpoint, and historical execution preservation after a
dataset update. Frontend suite: 29/29 pass; production build passes; live smoke
verified (admin lists 8 scenarios; demo student M01 assignment resolves;
M09 dataset returns 4 records).
