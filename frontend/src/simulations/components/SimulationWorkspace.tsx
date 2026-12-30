import type { ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { ProcessingPanel, type SimRunStatus } from "./results"
import type { SaveStatus } from "../hooks/useSimulationDraft"
import type { SimulationDetail } from "../types"

export interface WorkspaceStep { id: string; label: string }

interface Props {
  simulation: SimulationDetail
  steps: WorkspaceStep[]
  currentStep: number
  onStepChange: (i: number) => void
  completedSteps?: number[]
  workspace: ReactNode
  results?: ReactNode
  runStatus: SimRunStatus
  onRun: () => void
  onRetry?: () => void
  isRunning: boolean
  onSubmit?: () => void
  canSubmit: boolean
  saveStatus?: SaveStatus
  onSave?: () => void
  onExit?: () => void
  error?: string | null
}

const SAVE_LABEL: Record<SaveStatus, string> = {
  saved: "Saved", unsaved: "Unsaved changes", saving: "Saving…", local_only: "Saved on this device", error: "Save failed",
}

/**
 * Shared simulation workspace (Prompt 26 §1): header (title, phase/module,
 * instructions, save status, exit), left step navigation, main interactive
 * area, results area. Responsive: steps become a horizontal scroll nav on
 * mobile; grids collapse via Tailwind breakpoints. No module-specific layout.
 */
export function SimulationWorkspace(p: Props) {
  const s = p.simulation
  const runnable = s.is_playable !== false && s.is_accessible
  return (
    <div className="mx-auto max-w-7xl p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b pb-4">
        <div>
          <p className="text-sm text-slate-500">Phase {s.phase_number} · Module {String(s.module_number).padStart(2, "0")} · {s.module_title}</p>
          <h1 className="text-2xl font-bold">{s.name}</h1>
          {s.description && <p className="mt-1 max-w-2xl text-sm text-slate-600">{s.description}</p>}
          {s.instructions.steps && s.instructions.steps.length > 0 && (
            <p className="mt-1 text-xs text-slate-500">Instructions: {s.instructions.steps.join(" → ")}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {p.saveStatus && <span role="status" className="text-xs text-slate-500">{SAVE_LABEL[p.saveStatus]}</span>}
          {p.onSave && <Button type="button" size="sm" variant="outline" onClick={p.onSave}>Save draft</Button>}
          {p.onExit && <Button type="button" size="sm" variant="ghost" onClick={p.onExit}>Exit</Button>}
        </div>
      </header>

      <div className="mt-4 grid gap-6 lg:grid-cols-[220px_minmax(0,1fr)]">
        <nav aria-label="Simulation steps" className="lg:sticky lg:top-4 lg:self-start">
          <ol className="flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            {p.steps.map((step, i) => {
              const done = p.completedSteps?.includes(i)
              const current = i === p.currentStep
              return (
                <li key={step.id} className="shrink-0">
                  <button type="button" aria-current={current ? "step" : undefined}
                    onClick={() => p.onStepChange(i)}
                    className={`w-full rounded px-3 py-2 text-left text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${current ? "bg-blue-600 text-white" : "bg-slate-100 hover:bg-slate-200"}`}>
                    {done ? "✓ " : ""}{i + 1}. {step.label}
                  </button>
                </li>
              )
            })}
          </ol>
          <p className="mt-2 hidden text-xs text-slate-400 lg:block">{p.steps.length - p.currentStep - 1} steps remaining</p>
        </nav>

        <main className="min-w-0 space-y-6">
          <section aria-label="Simulation workspace" className="space-y-4">{p.workspace}</section>

          {p.error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{p.error}</p>}

          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={p.onRun} isLoading={p.isRunning} disabled={p.isRunning || !runnable}>
              {p.isRunning ? "Running…" : "Run Simulation"}
            </Button>
            {p.onSubmit && (
              <Button type="button" variant="outline" onClick={p.onSubmit} disabled={!p.canSubmit || p.isRunning}>
                Submit result for assessment
              </Button>
            )}
          </div>
          {!runnable && (
            <p className="text-sm text-slate-500">
              {!s.is_accessible ? "Locked — complete your current module first." : "This simulation is not published yet and cannot be run."}
            </p>
          )}

          <section aria-label="Simulation results" className="space-y-4">
            <ProcessingPanel status={p.runStatus} onRetry={p.onRetry} />
            {p.results}
          </section>
        </main>
      </div>
    </div>
  )
}
