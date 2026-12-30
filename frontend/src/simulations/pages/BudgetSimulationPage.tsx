import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { apiClient } from "@/services/apiClient"
import { SimulationFeedbackPanel, type EvaluationFeedback } from "../components/FeedbackPanel"
import { SimNumberInput } from "../components/controls"
import { ExecutionSummary, FeedbackPanel, KpiCard, SimulationChart } from "../components/results"
import { SimulationWorkspace } from "../components/SimulationWorkspace"
import { useSimulation } from "../hooks/useSimulation"
import { useSimulationDraft } from "../hooks/useSimulationDraft"
import { registerSimulationWorkspace } from "../registry/simulationRegistry"

const FIELDS: { key: string; label: string; hint: string }[] = [
  { key: "monthly_budget", label: "Monthly budget (₹)", hint: "Total ad spend for the month" },
  { key: "aov", label: "Average order value (₹)", hint: "Revenue per conversion" },
  { key: "avg_cpc", label: "Average CPC (₹)", hint: "Cost per click" },
  { key: "estimated_ctr_percent", label: "CTR (%)", hint: "Click-through rate" },
  { key: "estimated_cvr_percent", label: "CVR (%)", hint: "Click-to-conversion rate" },
  { key: "gross_margin_percent", label: "Gross margin (%)", hint: "Share kept before ad spend" },
]

const STEPS = [
  { id: "configure", label: "Configure budget" },
  { id: "run", label: "Run simulation" },
  { id: "analyse", label: "Analyse results" },
  { id: "improve", label: "Improve and rerun" },
]

/** Type A (configuration) reference simulation on the shared workspace. */
export function BudgetSimulationPage() {
  const slug = "campaign-budget-calculator"
  const navigate = useNavigate()
  const { simulation, history, latest, isRunning, error, run, submit } = useSimulation(slug)
  const draft = useSimulationDraft(slug, simulation?.input_config.defaults ?? {})
  const [feedback, setFeedback] = useState<EvaluationFeedback | null>(null)
  const [evaluating, setEvaluating] = useState(false)

  if (!simulation) {
    return <div className="p-6"><p className="text-sm text-slate-500">{error ?? "Loading simulation…"}</p></div>
  }

  const estimates = (latest?.output_snapshot?.estimates ?? {}) as Record<string, number>
  const profitability = (latest?.output_snapshot?.profitability ?? {}) as Record<string, unknown>
  const scenarios = (latest?.output_snapshot?.scenarios ?? {}) as Record<string, { estimates?: Record<string, number> }>
  const scenarioData = Object.entries(scenarios).map(([name, s]) => ({
    name, value: s.estimates?.estimated_roas ?? 0,
  }))

  const runStatus = isRunning ? "processing" as const
    : error ? "validation_failed" as const
    : latest?.status === "failed" ? "execution_failed" as const
    : latest ? "success" as const : "waiting" as const

  const results = latest && latest.status !== "failed" && (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
        <KpiCard label="Est. clicks" value={estimates.estimated_clicks ?? "—"} />
        <KpiCard label="Est. conversions" value={estimates.estimated_conversions ?? "—"} />
        <KpiCard label="Est. CPA (₹)" value={estimates.estimated_cpa ?? "—"} />
        <KpiCard label="Est. ROAS" value={estimates.estimated_roas != null ? `${estimates.estimated_roas}x` : "—"} />
        <KpiCard label="Break-even CPA (₹)" value={String(profitability.break_even_cpa ?? "—")} />
        <KpiCard label="Profitable?" value={profitability.is_profitable ? "Yes" : "No"} hint={profitability.is_profitable ? undefined : "Improve CVR, CPC or AOV"} />
      </div>
      {scenarioData.length > 0 && <SimulationChart kind="bar" data={scenarioData} />}
      {typeof latest.evaluation?.summary === "string" && (
        <FeedbackPanel tone={latest.passed ? "success" : "warning"} messages={[String(latest.evaluation.summary)]} />
      )}
    </div>
  )

  return (
    <SimulationWorkspace
      simulation={simulation}
      steps={STEPS}
      currentStep={draft.step}
      onStepChange={draft.changeStep}
      completedSteps={latest ? [0, 1, 2] : []}
      saveStatus={draft.saveStatus}
      onSave={() => { void draft.saveToBackend() }}
      onExit={() => navigate(`/modules/${simulation.module_number}`)}
      runStatus={runStatus}
      error={error}
      isRunning={isRunning}
      canSubmit={latest?.status === "completed"}
      onRun={() => { void run(draft.inputs) }}
      onRetry={() => { void run(draft.inputs) }}
      onSubmit={() => { void submit() }}
      workspace={
        <div className="grid gap-4 md:grid-cols-2">
          {FIELDS.map((f) => (
            <SimNumberInput key={f.key} id={f.key} label={f.label} hint={f.hint}
              value={typeof draft.inputs[f.key] === "number" ? (draft.inputs[f.key] as number) : ""}
              onChange={(v) => draft.setInputs({ [f.key]: v })} />
          ))}
        </div>
      }
      results={<>
        {results}
        {latest?.status === "completed" && (
          <div className="space-y-3">
            <Button type="button" variant="outline" isLoading={evaluating} disabled={evaluating}
              onClick={() => {
                setEvaluating(true)
                apiClient.evaluateSimulation(latest.id).then(setFeedback).catch(() => undefined).finally(() => setEvaluating(false))
              }}>
              Evaluate my simulation
            </Button>
            {feedback && <SimulationFeedbackPanel feedback={feedback} />}
          </div>
        )}
        <ExecutionSummary history={history} />
      </>}
    />
  )
}

registerSimulationWorkspace("campaign-budget-calculator", BudgetSimulationPage)
