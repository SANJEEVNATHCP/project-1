import {
  DecisionPanel, ExpandablePanel, InteractiveTable, ScenarioCard, SimCheckbox,
  SimMultiSelect, SimNumberInput, SimSelect, SimSlider, SimTabs, SimTextInput, StepWorkflow,
} from "../components/controls"
import type { SimulationDetail } from "../types"

export type WorkspaceType = "A" | "B" | "C" | "D" | "E" | "F"

const TYPE_BY_CATEGORY: Record<string, WorkspaceType> = {
  strategy: "D", website_cro: "B", seo: "C", content: "A", social: "A",
  paid_search: "A", paid_search_supporting: "A", paid_social: "A",
  lifecycle_messaging: "E", analytics: "C", ai_fundamentals: "F",
  prompt_engineering: "F", agent_fundamentals: "E", marketing_agents: "E",
  workflow_automation: "E", analytics_agent: "C", crm_agents: "E", ai_security: "D", capstone: "D",
}

export function workspaceTypeFor(s: SimulationDetail): WorkspaceType {
  return TYPE_BY_CATEGORY[s.category ?? ""] ?? "A"
}

export interface TypeWorkspaceProps {
  simulation: SimulationDetail
  inputs: Record<string, unknown>
  onChange: (patch: Record<string, unknown>) => void
}

const str = (v: unknown) => (typeof v === "string" ? v : "")
const num = (v: unknown) => (typeof v === "number" ? v : Number(v) || 0)

/** Type A — Configuration: settings fields driven by the simulation's input_config. */
export function ConfigWorkspace({ simulation, inputs, onChange }: TypeWorkspaceProps) {
  const fields = simulation.input_config.fields ?? []
  const defaults = simulation.input_config.defaults ?? {}
  if (!fields.length) return <p className="text-sm text-slate-500">No configuration fields defined for this simulation yet.</p>
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {fields.map((f) => typeof defaults[f] === "number" || f.includes("budget") || f.includes("cpc") || f.includes("percent") ? (
        <SimNumberInput key={f} id={f} label={f.replace(/_/g, " ")} value={num(inputs[f] ?? defaults[f])}
          onChange={(v) => onChange({ [f]: v })} />
      ) : (
        <SimTextInput key={f} id={f} label={f.replace(/_/g, " ")} value={str(inputs[f] ?? defaults[f])}
          onChange={(v) => onChange({ [f]: v })} />
      ))}
    </div>
  )
}

/** Type B — Visual: interact with visual marketing elements (e.g. landing page). */
export function VisualWorkspace({ inputs, onChange }: TypeWorkspaceProps) {
  const elements = ["Headline clarity", "Call-to-action", "Form friction (inverse)", "Mobile usability", "Trust signals"]
  return (
    <div className="space-y-4">
      <ScenarioCard title="Landing page under review" description="Score each visible element of the page you audited, then run the simulation to see its conversion-readiness diagnosis.">
        {elements.map((el) => (
          <SimSlider key={el} id={`score_${el}`} label={el} min={0} max={10} value={num(inputs[`score_${el}`]) || 5}
            onChange={(v) => onChange({ [`score_${el}`]: v })} />
        ))}
      </ScenarioCard>
    </div>
  )
}

/** Type C — Data analysis: inspect/edit a dataset, interpret via results charts. */
export function DataWorkspace({ inputs, onChange }: TypeWorkspaceProps) {
  const rows = (Array.isArray(inputs.rows) ? inputs.rows : [
    { Metric: "Sessions", Value: "1000" }, { Metric: "Conversions", Value: "40" },
  ]) as Record<string, string>[]
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Inspect the dataset below. Correct values if needed, then run to analyse.</p>
      <InteractiveTable columns={["Metric", "Value"]} rows={rows} editable onChange={(r) => onChange({ rows: r })} />
      <ExpandablePanel title="How to read this data"><p>Compare conversion-driving weeks against the rest; look for drop-off points before recommending changes.</p></ExpandablePanel>
    </div>
  )
}

/** Type D — Decision: scenario + business decision with simulated consequences. */
export function DecisionWorkspace({ inputs, onChange }: TypeWorkspaceProps) {
  return (
    <div className="space-y-4">
      <ScenarioCard title="Business scenario" description="Your practice brand faces a growing competitor and a flat budget. Choose a strategy, run the simulation, and observe the consequences." />
      <DecisionPanel title="Primary strategy decision"
        options={["Focus on SEO long-tail content", "Increase paid search budget", "Launch referral programme", "Improve landing-page conversion"]}
        value={str(inputs.decision)} onChange={(v) => onChange({ decision: v })} />
      <SimMultiSelect label="Supporting actions" options={["Email nurture", "Social proof", "Retargeting", "Local SEO"]}
        values={(inputs.supporting as string[]) ?? []} onChange={(v) => onChange({ supporting: v })} />
      <SimCheckbox id="human_approval" label="Require human approval before acting" checked={Boolean(inputs.human_approval)}
        onChange={(v) => onChange({ human_approval: v })} />
    </div>
  )
}

const WORKFLOW_BLOCKS = ["Trigger", "Collect data", "AI analysis", "Condition / branch", "Draft action", "Human approval", "Execute", "Log result", "Error alert"]

/** Type E — Workflow: construct and order an agent workflow. */
export function WorkflowWorkspace({ inputs, onChange }: TypeWorkspaceProps) {
  const steps = (Array.isArray(inputs.workflow_steps) ? inputs.workflow_steps : ["Trigger", "Collect data", "Log result"]) as string[]
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600">Build the workflow sequence (drag, or use ↑/↓ buttons), then run it.</p>
      <StepWorkflow steps={steps} available={WORKFLOW_BLOCKS} onChange={(s) => onChange({ workflow_steps: s })} />
      <SimTextInput id="wf_trigger" label="Trigger description" value={str(inputs.workflow_trigger)}
        onChange={(v) => onChange({ workflow_trigger: v })} />
    </div>
  )
}

/** Type F — AI interaction lab: prompt, inspect, evaluate. */
export function AiLabWorkspace({ inputs, onChange }: TypeWorkspaceProps) {
  return (
    <SimTabs tabs={[
      { id: "prompt", label: "Prompt", content: (
        <div className="space-y-3">
          <label htmlFor="ai_prompt" className="text-sm font-medium">Your prompt</label>
          <textarea id="ai_prompt" rows={5} value={str(inputs.prompt)} onChange={(e) => onChange({ prompt: e.target.value })}
            className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600" />
          <SimSelect id="ai_model" label="Model to test" value={str(inputs.model) || "Model A"}
            options={["Model A", "Model B"]} onChange={(v) => onChange({ model: v })} />
        </div>) },
      { id: "evaluate", label: "Evaluate response", content: (
        <div className="space-y-3">
          <SimSlider id="ai_accuracy" label="Accuracy (/10)" min={0} max={10} value={num(inputs.accuracy) || 5} onChange={(v) => onChange({ accuracy: v })} />
          <SimSlider id="ai_tone" label="On-brand tone (/10)" min={0} max={10} value={num(inputs.tone) || 5} onChange={(v) => onChange({ tone: v })} />
          <SimCheckbox id="ai_verified" label="I verified factual claims against a trusted source" checked={Boolean(inputs.verified)}
            onChange={(v) => onChange({ verified: v })} />
        </div>) },
    ]} />
  )
}

export const WORKSPACE_BY_TYPE: Record<WorkspaceType, (p: TypeWorkspaceProps) => React.ReactNode> = {
  A: ConfigWorkspace, B: VisualWorkspace, C: DataWorkspace,
  D: DecisionWorkspace, E: WorkflowWorkspace, F: AiLabWorkspace,
}
