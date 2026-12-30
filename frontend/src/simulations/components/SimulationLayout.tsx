import type { ReactNode } from "react"
import { ExecutionSummary } from "./results"
import { SimulationWorkspace } from "./SimulationWorkspace"
import type { SimulationDetail, SimulationExecution } from "../types"

interface Props {
  simulation: SimulationDetail
  workspace: ReactNode
  results?: ReactNode
  history: SimulationExecution[]
  onRun: () => void
  onSubmit?: () => void
  isRunning: boolean
  canSubmit: boolean
  error?: string | null
}

/** Back-compat wrapper (Prompt 24 API) delegating to the Prompt 26 workspace. */
export function SimulationLayout({ simulation, workspace, results, history, onRun, onSubmit, isRunning, canSubmit, error }: Props) {
  const steps = (simulation.instructions.steps?.length ? simulation.instructions.steps : ["Configure", "Run", "Analyse", "Improve and rerun"])
    .map((label, i) => ({ id: `step-${i}`, label }))
  const hasResult = history.some((h) => h.status === "completed" || h.status === "submitted")
  return (
    <SimulationWorkspace
      simulation={simulation}
      steps={steps}
      currentStep={0}
      onStepChange={() => undefined}
      completedSteps={hasResult ? [0, 1] : []}
      workspace={workspace}
      runStatus={isRunning ? "processing" : error ? "validation_failed" : hasResult ? "success" : "waiting"}
      onRun={onRun}
      onRetry={onRun}
      isRunning={isRunning}
      onSubmit={onSubmit}
      canSubmit={canSubmit}
      error={error}
      results={<>{results}<ExecutionSummary history={history} /></>}
    />
  )
}
