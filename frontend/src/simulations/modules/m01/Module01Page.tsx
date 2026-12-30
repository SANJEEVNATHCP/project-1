import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { apiClient } from "@/services/apiClient"
import { InteractiveTable } from "../../components/controls"
import { SimulationFeedbackPanel, type EvaluationFeedback } from "../../components/FeedbackPanel"
import { ExecutionSummary, KpiCard } from "../../components/results"
import { SimulationWorkspace } from "../../components/SimulationWorkspace"
import { useSimulation } from "../../hooks/useSimulation"
import { useSimulationDraft } from "../../hooks/useSimulationDraft"
import type { BusinessScenarioInfo } from "../../types"
import {
  Stage1Discovery, Stage2Products, Stage3Audience, Stage4Personas, Stage5Competitors,
  Stage6Swot, Stage7Objectives, Stage8Channels, Stage9Budget, Stage10Integrated, type M01Inputs,
} from "./stages"

const SLUG = "business-marketing-strategy-simulator"
const STEPS = [
  "Business Discovery", "Product Analysis", "Target Audience", "Customer Personas",
  "Competitor Analysis", "SWOT Analysis", "Objectives & Positioning",
  "Channel Selection", "Budget Allocation", "Integrated Strategy",
].map((label, i) => ({ id: `stage-${i + 1}`, label }))

const has = (v: unknown) => v != null && !(typeof v === "string" && !v.trim()) && !(Array.isArray(v) && v.length === 0)
function stageComplete(i: number, x: M01Inputs): boolean {
  switch (i) {
    case 0: return has(x.business_model) && has(x.business_problem) && has(x.primary_objective)
    case 1: return (x.key_products?.length ?? 0) >= 2 && has(x.usp)
    case 2: return has(x.primary_audience) && has(x.pain_points)
    case 3: return (x.personas?.some((p) => has(p.name) && has(p.segment)) ?? false)
    case 4: return (x.competitors?.length ?? 0) >= 2 && has(x.market_gap)
    case 5: return ["strengths", "weaknesses", "opportunities", "threats"].every((q) => (x.swot?.[q]?.length ?? 0) >= 2)
    case 6: return (x.marketing_objectives?.length ?? 0) >= 2 && has(x.positioning)
    case 7: return (x.channels?.length ?? 0) >= 3
    case 8: return Object.values(x.budget_allocation ?? {}).some((v) => Number(v) > 0)
    case 9: return has(x.strategy_summary) && has(x.kpi_framework) && has(x.action_plan)
    default: return false
  }
}

export function Module01Page() {
  const navigate = useNavigate()
  const { simulation, history, latest, isRunning, error, run, submit } = useSimulation(SLUG)
  const [scenarios, setScenarios] = useState<BusinessScenarioInfo[]>([])
  const [feedback, setFeedback] = useState<EvaluationFeedback | null>(null)
  const [evaluating, setEvaluating] = useState(false)
  const draft = useSimulationDraft(SLUG, {})

  useEffect(() => {
    apiClient.getModuleScenarios(1).then((r) => {
      setScenarios(r.scenarios)
      if (!draft.inputs.scenario_slug && r.scenarios[0]) draft.setInputs({ scenario_slug: r.scenarios[0].slug })
    }).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!simulation) return <div className="p-6"><p className="text-sm text-slate-500">{error ?? "Loading simulation…"}</p></div>

  const inputs = draft.inputs as M01Inputs
  const scenario = scenarios.find((s) => s.slug === inputs.scenario_slug) ?? scenarios[0]
  const available = Number(inputs.available_budget ?? scenario?.available_budget ?? 0)
  const onChange = (p: Partial<M01Inputs>) => draft.setInputs(p as Record<string, unknown>)

  const stageNode = [
    <Stage1Discovery key="s1" inputs={inputs} onChange={onChange} scenarios={scenarios} />,
    <Stage2Products key="s2" inputs={inputs} onChange={onChange} />,
    <Stage3Audience key="s3" inputs={inputs} onChange={onChange} />,
    <Stage4Personas key="s4" inputs={inputs} onChange={onChange} />,
    <Stage5Competitors key="s5" inputs={inputs} onChange={onChange} />,
    <Stage6Swot key="s6" inputs={inputs} onChange={onChange} />,
    <Stage7Objectives key="s7" inputs={inputs} onChange={onChange} />,
    <Stage8Channels key="s8" inputs={inputs} onChange={onChange} />,
    <Stage9Budget key="s9" inputs={inputs} onChange={onChange} available={available} />,
    <Stage10Integrated key="s10" inputs={inputs} onChange={onChange} />,
  ][draft.step]

  const stageEvals = (latest?.output_snapshot?.stage_evaluations ?? {}) as Record<string, { fraction: number; missing?: string[] }>
  const budget = (latest?.output_snapshot?.budget_summary ?? {}) as Record<string, unknown>
  const results = latest && latest.status === "completed" ? (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Overall score" value={`${latest.output_snapshot.overall_score ?? "—"}/100`} />
        <KpiCard label="Budget allocated" value={`₹${Number(budget.allocated ?? 0).toLocaleString("en-IN")}`} />
        <KpiCard label="Budget remaining" value={`₹${Number(budget.remaining ?? 0).toLocaleString("en-IN")}`} />
        <KpiCard label="Stages complete" value={`${Object.values(stageEvals).filter((s) => s.fraction >= 0.7).length}/10`} />
      </div>
      <InteractiveTable columns={["Stage", "Score /10", "Next improvement"]}
        rows={Object.entries(stageEvals).map(([name, s]) => ({
          Stage: name.replace(/_/g, " "), "Score /10": String(s.fraction * 10),
          "Next improvement": (s.missing ?? []).join("; ") || "—",
        }))} />
      {latest.status === "completed" && (
        <div className="space-y-3">
          <Button type="button" variant="outline" isLoading={evaluating} disabled={evaluating}
            onClick={() => { setEvaluating(true); apiClient.evaluateSimulation(latest.id).then(setFeedback).catch(() => undefined).finally(() => setEvaluating(false)) }}>
            Evaluate final strategy
          </Button>
          {feedback && <SimulationFeedbackPanel feedback={feedback} />}
        </div>
      )}
    </div>
  ) : undefined

  const runStatus = isRunning ? "processing" as const
    : error ? "validation_failed" as const
    : latest?.status === "failed" ? "execution_failed" as const
    : latest ? "success" as const : "waiting" as const

  return (
    <SimulationWorkspace
      simulation={simulation}
      steps={STEPS}
      currentStep={draft.step}
      onStepChange={(i) => {
        // Sequential stages: cannot jump past an incomplete earlier stage.
        const blocked = Array.from({ length: i }, (_, k) => k).some((k) => !stageComplete(k, inputs))
        if (!blocked) draft.changeStep(i)
      }}
      completedSteps={STEPS.map((_, i) => i).filter((i) => stageComplete(i, inputs))}
      saveStatus={draft.saveStatus}
      onSave={() => { void draft.saveToBackend() }}
      onExit={() => navigate("/modules/1")}
      runStatus={runStatus}
      error={error}
      isRunning={isRunning}
      canSubmit={latest?.status === "completed"}
      onRun={() => { void run(draft.inputs) }}
      onRetry={() => { void run(draft.inputs) }}
      onSubmit={() => { void submit() }}
      workspace={stageNode}
      results={<>{results}<ExecutionSummary history={history} /></>}
    />
  )
}
