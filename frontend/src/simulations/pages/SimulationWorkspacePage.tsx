import { useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { ExecutionSummary, FeedbackPanel, KpiCard } from "../components/results"
import { ScenarioPanel } from "../components/ScenarioPanel"
import { SimulationWorkspace } from "../components/SimulationWorkspace"
import { useSimulation } from "../hooks/useSimulation"
import { useSimulationDraft } from "../hooks/useSimulationDraft"
import { WORKSPACE_BY_TYPE, workspaceTypeFor } from "../workspaces/typeWorkspaces"
import type { SimulationExecution } from "../types"

function flattenNumbers(obj: Record<string, unknown>, prefix = "", out: [string, number][] = []): [string, number][] {
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === "number") out.push([`${prefix}${k}`, v])
    else if (v && typeof v === "object" && !Array.isArray(v)) flattenNumbers(v as Record<string, unknown>, `${prefix}${k}.`, out)
  }
  return out
}

function GenericResults({ latest }: { latest: SimulationExecution | null }) {
  if (!latest || latest.status === "failed") return null
  const kpis = flattenNumbers(latest.output_snapshot).slice(0, 8)
  const summary = typeof latest.evaluation?.summary === "string" ? latest.evaluation.summary : null
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {kpis.map(([k, v]) => <KpiCard key={k} label={k} value={Math.round(v * 100) / 100} />)}
      </div>
      {summary && <FeedbackPanel title={latest.passed ? "Passed" : "Feedback"} tone={latest.passed ? "success" : "warning"} messages={[summary]} />}
    </div>
  )
}

/** Generic registry-driven simulation page (Prompt 26): any slug, workspace
 *  chosen by type A–F. Planned simulations load but cannot be run. */
export function SimulationWorkspacePage() {
  const { slug = "" } = useParams()
  const navigate = useNavigate()
  const { simulation, history, latest, isRunning, error, run, submit } = useSimulation(slug)
  const [localError, setLocalError] = useState<string | null>(null)
  const draft = useSimulationDraft(slug, simulation?.input_config.defaults ?? {})

  if (!simulation) {
    return <div className="p-6"><p className="text-sm text-slate-500">{error ?? "Loading simulation…"}</p></div>
  }

  const TypeWorkspace = WORKSPACE_BY_TYPE[workspaceTypeFor(simulation)]
  const steps = (simulation.instructions.steps?.length ? simulation.instructions.steps : ["Configure", "Run", "Analyse", "Improve and rerun"])
    .map((label, i) => ({ id: `step-${i}`, label }))
  const runStatus = isRunning ? "processing" as const
    : error ? "validation_failed" as const
    : latest?.status === "failed" ? "execution_failed" as const
    : latest ? "success" as const : "waiting" as const

  const handleRun = async () => {
    setLocalError(null)
    await run(draft.inputs)
  }

  return (
    <SimulationWorkspace
      simulation={simulation}
      steps={steps}
      currentStep={draft.step}
      onStepChange={(i) => { draft.changeStep(i); if (i >= 2) setLocalError(null) }}
      completedSteps={latest ? [0, 1] : []}
      saveStatus={draft.saveStatus}
      onSave={() => { void draft.saveToBackend() }}
      onExit={() => navigate(`/modules/${simulation.module_number}`)}
      runStatus={runStatus}
      error={localError ?? error}
      isRunning={isRunning}
      canSubmit={latest?.status === "completed"}
      onRun={() => { void handleRun() }}
      onRetry={() => { void handleRun() }}
      onSubmit={() => { void submit() }}
      workspace={<><ScenarioPanel moduleNumber={simulation.module_number} /><TypeWorkspace simulation={simulation} inputs={draft.inputs} onChange={draft.setInputs} /></>}
      results={<><GenericResults latest={latest} /><ExecutionSummary history={history} /></>}
    />
  )
}
