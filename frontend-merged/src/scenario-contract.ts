// Shared contract between ScenarioFlow (core flow) and every simulator tool.
// Tools accept an optional prop { scenario?: ScenarioContext }, call
// scenario.report({ workspace, score }) in useEffect on workspace change, use
// scenario.storageKey('draft') for drafts when scenario is present, and in
// 'actual' mode start from a fresh workspace seeded only with
// scenario.business, unguided inside the tool.
export type ScenarioMode = 'guided' | 'actual';
export interface ScenarioBusiness { name: string; city: string; category: string }
export interface ScenarioReport { workspace?: unknown; score?: number | null; summary?: string }
export interface ScenarioContext {
  toolId: string;
  mode: ScenarioMode;
  attemptId: string;
  brief: string;
  business: ScenarioBusiness;
  storageKey: (suffix: string) => string;
  report: (r: ScenarioReport) => void;
}

// --- Auto-detect guide progress (reusable by every tool) ---
// A tool reports which guide steps are REALLY done, from its own state,
// by dispatching this event (or calling emitScenarioProgress). ScenarioFlow
// listens, ticks those steps automatically and shows the next step.
// No manual checkbox: the student performs, the guide reads and moves.
export const SCENARIO_PROGRESS_EVENT = 'scenario-progress';
export interface ScenarioProgress {
  toolId: string;
  stepsDone: boolean[];      // one entry per guide step, in order
  detail?: string;           // e.g. "3/3 competitors selected"
  // Optional micro-guide progress: [mission][microStep] really done,
  // from the tool's own state. When a tool emits an array for the
  // current mission, ScenarioFlow trusts it over DOM probing.
  microStepsDone?: boolean[][];
  // Optional exact fix for the current micro-step (Milo "oops" line);
  // overrides ScenarioFlow's length-based feedback.
  microFeedback?: string;
}
export function emitScenarioProgress(progress: ScenarioProgress): void {
  try {
    window.dispatchEvent(new CustomEvent<ScenarioProgress>(
      SCENARIO_PROGRESS_EVENT, { detail: progress }));
  } catch { /* non-browser */ }
}
