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
  Stage1Requirements, Stage2Architecture, Stage3Sitemap, Stage4Design, Stage5Landing,
  Stage6Content, Stage7Seo, Stage8Performance, Stage9Cro, Stage10Integrated, type M02Inputs,
} from "./stages"

const SLUG = "website-landing-page-simulator"
const STEPS = [
  "Website Requirements", "Domain & Architecture", "Sitemap", "Design & UI/UX",
  "Landing-Page Builder", "Website Content", "SEO Configuration",
  "Accessibility & Performance", "CRO Optimisation", "Integrated Report",
].map((label, i) => ({ id: `stage-${i + 1}`, label }))

const has = (v: unknown) => v != null && !(typeof v === "string" && !v.trim()) && !(Array.isArray(v) && v.length === 0)
function stageComplete(i: number, x: M02Inputs): boolean {
  switch (i) {
    case 0: return has(x.website_purpose) && has(x.success_criteria)
    case 1: return has(x.architecture) && has(x.domain_name) && Boolean(x.https_enabled)
    case 2: return (x.sitemap_pages?.length ?? 0) >= 4
    case 3: return (x.design?.sections?.length ?? 0) >= 4 && has(x.design?.color_scheme)
    case 4: return (x.landing_sections?.length ?? 0) >= 8 && has(x.cta_text)
    case 5: return has(x.homepage_headline) && has(x.about_section)
    case 6: return has(x.page_title) && has(x.meta_description) && has(x.url_slug)
    case 7: return (x.accessibility_checks?.length ?? 0) >= 3 && Boolean(x.responsive_enabled)
    case 8: return (x.improvements?.length ?? 0) >= 2
    case 9: return has(x.website_summary) && has(x.launch_checklist)
    default: return false
  }
}

export function Module02Page() {
  const navigate = useNavigate()
  const { simulation, history, latest, isRunning, error, run, submit } = useSimulation(SLUG)
  const [scenarios, setScenarios] = useState<BusinessScenarioInfo[]>([])
  const [feedback, setFeedback] = useState<EvaluationFeedback | null>(null)
  const [evaluating, setEvaluating] = useState(false)
  const draft = useSimulationDraft(SLUG, {})

  useEffect(() => {
    apiClient.getModuleScenarios(2).then((r) => {
      setScenarios(r.scenarios)
      if (!draft.inputs.scenario_slug && r.scenarios[0]) draft.setInputs({ scenario_slug: r.scenarios[0].slug })
    }).catch(() => undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!simulation) return <div className="p-6"><p className="text-sm text-slate-500">{error ?? "Loading simulation…"}</p></div>

  const inputs = draft.inputs as M02Inputs
  const onChange = (p: Partial<M02Inputs>) => draft.setInputs(p as Record<string, unknown>)
  const stageNode = [
    <Stage1Requirements key="s1" inputs={inputs} onChange={onChange} scenarios={scenarios} />,
    <Stage2Architecture key="s2" inputs={inputs} onChange={onChange} />,
    <Stage3Sitemap key="s3" inputs={inputs} onChange={onChange} />,
    <Stage4Design key="s4" inputs={inputs} onChange={onChange} />,
    <Stage5Landing key="s5" inputs={inputs} onChange={onChange} />,
    <Stage6Content key="s6" inputs={inputs} onChange={onChange} />,
    <Stage7Seo key="s7" inputs={inputs} onChange={onChange} />,
    <Stage8Performance key="s8" inputs={inputs} onChange={onChange} />,
    <Stage9Cro key="s9" inputs={inputs} onChange={onChange} />,
    <Stage10Integrated key="s10" inputs={inputs} onChange={onChange} />,
  ][draft.step]

  const stageEvals = (latest?.output_snapshot?.stage_evaluations ?? {}) as Record<string, { fraction: number; missing?: string[] }>
  const results = latest && latest.status === "completed" ? (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <KpiCard label="Overall score" value={`${latest.output_snapshot.overall_score ?? "—"}/100`} />
        <KpiCard label="Est. conversion rate" value={`${latest.output_snapshot.estimated_conversion_rate_pct ?? "—"}%`} hint="Teaching estimate from your config" />
        <KpiCard label="Stages complete" value={`${Object.values(stageEvals).filter((s) => s.fraction >= 0.7).length}/10`} />
        <KpiCard label="Landing sections" value={(inputs.landing_sections ?? []).length} />
      </div>
      <InteractiveTable columns={["Stage", "Score /10", "Next improvement"]}
        rows={Object.entries(stageEvals).map(([name, s]) => ({
          Stage: name.replace(/_/g, " "), "Score /10": String(s.fraction * 10),
          "Next improvement": (s.missing ?? []).join("; ") || "—",
        }))} />
      <div className="space-y-3">
        <Button type="button" variant="outline" isLoading={evaluating} disabled={evaluating}
          onClick={() => { setEvaluating(true); apiClient.evaluateSimulation(latest.id).then(setFeedback).catch(() => undefined).finally(() => setEvaluating(false)) }}>
          Evaluate final website
        </Button>
        {feedback && <SimulationFeedbackPanel feedback={feedback} />}
      </div>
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
        const blocked = Array.from({ length: i }, (_, k) => k).some((k) => !stageComplete(k, inputs))
        if (!blocked) draft.changeStep(i)
      }}
      completedSteps={STEPS.map((_, i) => i).filter((i) => stageComplete(i, inputs))}
      saveStatus={draft.saveStatus}
      onSave={() => { void draft.saveToBackend() }}
      onExit={() => navigate("/modules/2")}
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
