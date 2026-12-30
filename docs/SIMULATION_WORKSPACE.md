# Reusable Interactive Simulation Workspace (Prompt 26)

One shared workspace for every simulation type — module-specific interfaces plug
into it; there are no per-module layouts. Builds on Prompt 24 (engine) and
Prompt 25 (registry). Legacy Google Ads simulator is reused unchanged.

## Layout (`src/simulations/components/SimulationWorkspace.tsx`)
- **Header:** simulation title, Phase/Module, instructions summary, save status
  (`Saved / Unsaved changes / Saving… / Saved on this device`), Save draft, Exit.
- **Left navigation:** ordered steps with completed ✓, current step highlighted
  (`aria-current`), remaining-steps count. On mobile it becomes a horizontal
  scroll nav; on desktop it is sticky. Semantic `header/nav/main/section`,
  labelled controls, focus-visible rings, keyboard-operable tabs/steps.
- **Main workspace:** type-specific interactive area (below).
- **Results area:** `ProcessingPanel` state (waiting / processing / success /
  validation failed / execution failed + Retry) — success is shown only from a
  confirmed backend execution; results/history components render actual API data.

`SimulationLayout.tsx` (Prompt 24) now delegates to this workspace, preserving its API.

## Interaction library (`components/controls.tsx`)
`SimTextInput`, `SimNumberInput`, `SimSelect`, `SimMultiSelect` (checkbox chips),
`SimCheckbox`, `SimSlider`, `SimTabs` (arrow-key navigation), `ExpandablePanel`,
`ScenarioCard`, `DecisionPanel` (radio decision), `StepWorkflow` (HTML5
drag-and-drop **and** keyboard ↑/↓ buttons, add/remove), `InteractiveTable`
(editable cells, horizontally scrollable).

## Simulation types A–F (`workspaces/typeWorkspaces.tsx`)
Category → type mapping in `workspaceTypeFor()`; generic page
`/simulations/:slug` picks the workspace from the Prompt 25 registry entry:
- **A Configuration** (Google Ads/budget): fields generated from `input_config`.
- **B Visual** (landing page): element score sliders in a scenario card.
- **C Data analysis** (GA4): editable dataset table + expandable guidance; charts render backend output.
- **D Decision** (strategy): scenario card + decision panel + supporting actions.
- **E Workflow** (agents/automation): reorderable step builder + trigger.
- **F AI lab** (prompt engineering): prompt tab + model select, evaluation tab.
Bespoke pages (budget calculator, legacy Google Ads/landing/optimisation) register
overrides in `registry/simulationRegistry.tsx`. Unpublished simulations load in the
workspace but Run stays disabled; the backend also rejects start/execute (403).

## Save & resume (`hooks/useSimulationDraft.ts`)
Draft state is separate from execution history:
- Autosave (400 ms debounce) to `localStorage` (`sim-draft:<slug>`: inputs + step);
  refresh/remount restores both.
- Manual **Save draft** also writes the backend in-progress draft
  (`POST start` + `PUT inputs`); failure falls back to local-only (`Saved on this device`).
- Unsaved-changes indicator via save status. Runs create immutable executions
  (Prompt 24); drafts never appear as completed history.

## Results (`components/results.tsx`)
`KpiCard`, `SimulationChart` (line/bar/pie/comparison via Recharts),
`InteractiveTable` performance tables, `FeedbackPanel`, `RecommendationsList`,
`ExecutionSummary` (run history table), `ProcessingPanel`. The budget page shows
live estimates/profitability KPIs and a scenario ROAS bar chart from the backend response.

## Tests
`src/simulations/__tests__/workspace.test.tsx` (6 tests): every control type,
workflow reorder, KPI/feedback/processing+retry, workspace header/steps and
locked-run permission, draft autosave + restore of inputs/step, A–F type mapping.
Full frontend suite: **28/28 tests pass**; `npm run build` passes.

## Limitations
- Type B–F generic workspaces collect real inputs and call the real engine; their
  backend handlers land with each module's simulation prompt — until then they are
  correctly unpublished/non-playable (no fake results).
- Charts use Recharts `ResponsiveContainer`; jsdom tests cover KPI/table components.
