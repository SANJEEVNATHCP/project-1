import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { DecisionPanel, ExpandablePanel, InteractiveTable, ScenarioCard, SimCheckbox, SimNumberInput, SimSelect, SimTextInput } from "../../components/controls"
import type { BusinessScenarioInfo } from "../../types"

export interface M01Inputs {
  scenario_slug?: string
  business_model?: string; business_problem?: string; primary_objective?: string
  key_products?: string[]; product_benefits?: string; customer_problems_solved?: string; usp?: string
  audience_segments?: string[]; primary_audience?: string; customer_needs?: string; pain_points?: string
  personas?: Record<string, string>[]
  competitors?: Record<string, string>[]
  market_gap?: string
  swot?: Record<string, string[]>
  marketing_objectives?: { type: string; metric: string; target: string; timeframe: string }[]
  positioning?: string; value_proposition?: string; marketing_message?: string; differentiation?: string
  channels?: { name: string; reason: string }[]
  budget_allocation?: Record<string, number>
  available_budget?: number
  kpi_framework?: string[]
  action_plan?: { action: string; timeline: string; kpi: string }[]
  strategy_summary?: string
  [k: string]: unknown
}

const CHANNELS = ["SEO", "Content Marketing", "Social Media", "Google Ads", "Meta Ads", "Email Marketing", "WhatsApp Marketing"]
const OBJECTIVES = ["brand_awareness", "website_traffic", "lead_generation", "sales_growth", "customer_retention", "customer_engagement"]

function TextList({ label, values, onChange }: { label: string; values: string[]; onChange: (v: string[]) => void }) {
  const [draft, setDraft] = useState("")
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{label}</p>
      <ul className="list-disc pl-5 text-sm">{values.map((v) => <li key={v}>{v}</li>)}</ul>
      <div className="flex gap-2">
        <Input aria-label={`New ${label}`} value={draft} onChange={(e) => setDraft(e.target.value)} />
        <Button type="button" size="sm" variant="outline" disabled={!draft.trim()}
          onClick={() => { onChange([...values, draft.trim()]); setDraft("") }}>Add</Button>
      </div>
    </div>
  )
}

export function Stage1Discovery({ inputs, onChange, scenarios }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void; scenarios: BusinessScenarioInfo[] }) {
  const scen = scenarios.find((s) => s.slug === inputs.scenario_slug) ?? scenarios[0]
  return (
    <div className="space-y-4">
      {scenarios.length > 1 && (
        <SimSelect id="m01-scenario" label="Assigned business scenario" value={inputs.scenario_slug ?? scen?.slug ?? ""}
          options={scenarios.map((s) => s.slug)} onChange={(slug) => onChange({ scenario_slug: slug })} />
      )}
      {scen && (
        <ScenarioCard title={`${scen.business_name} — ${scen.industry ?? ""}`} description={scen.description ?? ""}>
          <p><strong>Products/services:</strong> {(scen.products_services ?? []).join(" · ")}</p>
          <p><strong>Challenges:</strong> {(scen.challenges ?? []).join(" · ")}</p>
          <p><strong>Existing channels:</strong> {(scen.existing_channels ?? []).join(" · ")}</p>
          {scen.available_budget != null && <p><strong>Available marketing budget:</strong> ₹{scen.available_budget.toLocaleString("en-IN")}</p>}
        </ScenarioCard>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <SimTextInput id="business_model" label="Business model" value={inputs.business_model ?? ""} onChange={(v) => onChange({ business_model: v })} />
        <SimTextInput id="business_problem" label="Main business problem" value={inputs.business_problem ?? ""} onChange={(v) => onChange({ business_problem: v })} />
      </div>
      <DecisionPanel title="Primary business objective" options={OBJECTIVES} value={inputs.primary_objective ?? ""}
        onChange={(v) => onChange({ primary_objective: v })} />
    </div>
  )
}

export function Stage2Products({ inputs, onChange }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void }) {
  return (
    <div className="space-y-4">
      <TextList label="Key products/services" values={inputs.key_products ?? []} onChange={(v) => onChange({ key_products: v })} />
      <SimTextInput id="product_benefits" label="Product benefits" value={inputs.product_benefits ?? ""} onChange={(v) => onChange({ product_benefits: v })} />
      <SimTextInput id="customer_problems_solved" label="Customer problems solved" value={inputs.customer_problems_solved ?? ""} onChange={(v) => onChange({ customer_problems_solved: v })} />
      <SimTextInput id="usp" label="Unique selling proposition" value={inputs.usp ?? ""} onChange={(v) => onChange({ usp: v })} />
    </div>
  )
}

export function Stage3Audience({ inputs, onChange }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void }) {
  return (
    <div className="space-y-4">
      <TextList label="Audience segments" values={inputs.audience_segments ?? []} onChange={(v) => onChange({ audience_segments: v })} />
      <SimTextInput id="primary_audience" label="Primary target audience" value={inputs.primary_audience ?? ""} onChange={(v) => onChange({ primary_audience: v })} />
      <SimTextInput id="customer_needs" label="Customer needs" value={inputs.customer_needs ?? ""} onChange={(v) => onChange({ customer_needs: v })} />
      <SimTextInput id="pain_points" label="Pain points" value={inputs.pain_points ?? ""} onChange={(v) => onChange({ pain_points: v })} />
    </div>
  )
}

const PERSONA_FIELDS = ["name", "segment", "needs", "challenges", "interests", "motivations", "channels", "behaviour"] as const

export function Stage4Personas({ inputs, onChange }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void }) {
  const personas = inputs.personas ?? []
  const setPersona = (idx: number, field: string, v: string) =>
    onChange({ personas: personas.map((p, i) => (i === idx ? { ...p, [field]: v } : p)) })
  return (
    <div className="space-y-4">
      {personas.map((p, idx) => (
        <Card key={idx}>
          <CardHeader><CardTitle className="text-base">Persona {idx + 1}</CardTitle></CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            {PERSONA_FIELDS.map((f) => (
              <SimTextInput key={f} id={`persona-${idx}-${f}`} label={f} value={p[f] ?? ""}
                onChange={(v) => setPersona(idx, f, v)} />
            ))}
          </CardContent>
        </Card>
      ))}
      <Button type="button" size="sm" variant="outline"
        onClick={() => onChange({ personas: [...personas, Object.fromEntries(PERSONA_FIELDS.map((f) => [f, ""]))] })}>
        + Add persona
      </Button>
    </div>
  )
}

export function Stage5Competitors({ inputs, onChange }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void }) {
  const rows = (inputs.competitors ?? []) as Record<string, string>[]
  return (
    <div className="space-y-4">
      <InteractiveTable columns={["name", "strengths", "weaknesses"]} rows={rows} editable
        onChange={(r) => onChange({ competitors: r })} />
      <Button type="button" size="sm" variant="outline"
        onClick={() => onChange({ competitors: [...rows, { name: "", strengths: "", weaknesses: "" }] })}>
        + Add competitor
      </Button>
      <SimTextInput id="market_gap" label="Market gap / differentiation opportunity" value={inputs.market_gap ?? ""}
        onChange={(v) => onChange({ market_gap: v })} />
    </div>
  )
}

export function Stage6Swot({ inputs, onChange }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void }) {
  const swot = inputs.swot ?? {}
  const QUADS: { key: string; label: string; tint: string }[] = [
    { key: "strengths", label: "Strengths", tint: "border-green-300 bg-green-50" },
    { key: "weaknesses", label: "Weaknesses", tint: "border-red-300 bg-red-50" },
    { key: "opportunities", label: "Opportunities", tint: "border-blue-300 bg-blue-50" },
    { key: "threats", label: "Threats", tint: "border-amber-300 bg-amber-50" },
  ]
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {QUADS.map((q) => (
        <div key={q.key} className={`rounded border p-3 ${q.tint}`}>
          <TextList label={q.label} values={swot[q.key] ?? []}
            onChange={(v) => onChange({ swot: { ...swot, [q.key]: v } })} />
        </div>
      ))}
    </div>
  )
}

export function Stage7Objectives({ inputs, onChange }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void }) {
  const objectives = inputs.marketing_objectives ?? []
  const setObj = (idx: number, patch: Record<string, string>) =>
    onChange({ marketing_objectives: objectives.map((o, i) => (i === idx ? { ...o, ...patch } : o)) })
  return (
    <div className="space-y-4">
      {objectives.map((o, idx) => (
        <div key={idx} className="grid gap-3 rounded border p-3 md:grid-cols-4">
          <SimSelect id={`obj-type-${idx}`} label="Objective type" value={o.type} options={OBJECTIVES} onChange={(v) => setObj(idx, { type: v })} />
          <SimTextInput id={`obj-metric-${idx}`} label="Metric" value={o.metric} onChange={(v) => setObj(idx, { metric: v })} />
          <SimTextInput id={`obj-target-${idx}`} label="Target" value={o.target} onChange={(v) => setObj(idx, { target: v })} />
          <SimTextInput id={`obj-time-${idx}`} label="Timeframe" value={o.timeframe} onChange={(v) => setObj(idx, { timeframe: v })} />
        </div>
      ))}
      <Button type="button" size="sm" variant="outline"
        onClick={() => onChange({ marketing_objectives: [...objectives, { type: "sales_growth", metric: "", target: "", timeframe: "" }] })}>
        + Add objective
      </Button>
      <div className="grid gap-4 md:grid-cols-2">
        <SimTextInput id="positioning" label="Brand positioning" value={inputs.positioning ?? ""} onChange={(v) => onChange({ positioning: v })} />
        <SimTextInput id="value_proposition" label="Value proposition" value={inputs.value_proposition ?? ""} onChange={(v) => onChange({ value_proposition: v })} />
        <SimTextInput id="marketing_message" label="Core marketing message" value={inputs.marketing_message ?? ""} onChange={(v) => onChange({ marketing_message: v })} />
        <SimTextInput id="differentiation" label="Competitive differentiation" value={inputs.differentiation ?? ""} onChange={(v) => onChange({ differentiation: v })} />
      </div>
    </div>
  )
}

export function Stage8Channels({ inputs, onChange }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void }) {
  const channels = inputs.channels ?? []
  const toggle = (name: string, on: boolean) =>
    onChange({ channels: on ? [...channels, { name, reason: "" }] : channels.filter((c) => c.name !== name) })
  return (
    <div className="space-y-3">
      {CHANNELS.map((ch) => {
        const sel = channels.find((c) => c.name === ch)
        return (
          <div key={ch} className="rounded border p-3">
            <SimCheckbox id={`ch-${ch}`} label={ch} checked={Boolean(sel)} onChange={(v) => toggle(ch, v)} />
            {sel && (
              <SimTextInput id={`ch-reason-${ch}`} label={`Why ${ch}?`} value={sel.reason}
                onChange={(v) => onChange({ channels: channels.map((c) => (c.name === ch ? { ...c, reason: v } : c)) })} />
            )}
          </div>
        )
      })}
    </div>
  )
}

export function Stage9Budget({ inputs, onChange, available }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void; available: number }) {
  const alloc = inputs.budget_allocation ?? {}
  const allocated = Object.values(alloc).reduce((a, b) => a + (Number(b) || 0), 0)
  const remaining = available - allocated
  const selected = (inputs.channels ?? []).map((c) => c.name)
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 text-sm">
        <p>Available: <strong>₹{available.toLocaleString("en-IN")}</strong></p>
        <p>Allocated: <strong>₹{allocated.toLocaleString("en-IN")}</strong></p>
        <p className={remaining < 0 ? "font-semibold text-red-700" : "font-semibold text-green-700"}>
          Remaining: ₹{remaining.toLocaleString("en-IN")}{remaining < 0 ? " — over budget!" : ""}
        </p>
      </div>
      {selected.length === 0 && <p className="text-sm text-amber-700">Select channels in Stage 8 first — allocations must match selected channels.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {selected.map((ch) => (
          <SimNumberInput key={ch} id={`alloc-${ch}`} label={`${ch} allocation (₹)`} value={(alloc[ch] as number) ?? ""}
            onChange={(v) => onChange({ budget_allocation: { ...alloc, [ch]: v } })} />
        ))}
      </div>
      <ExpandablePanel title="What to avoid">Allocating to unselected channels, exceeding the budget, or leaving most funds unallocated will reduce your Stage 9 score.</ExpandablePanel>
    </div>
  )
}

export function Stage10Integrated({ inputs, onChange }: { inputs: M01Inputs; onChange: (p: Partial<M01Inputs>) => void }) {
  const actions = inputs.action_plan ?? []
  return (
    <div className="space-y-4">
      <TextList label="KPI framework (one KPI per item)" values={inputs.kpi_framework ?? []}
        onChange={(v) => onChange({ kpi_framework: v })} />
      {actions.map((a, idx) => (
        <div key={idx} className="grid gap-3 rounded border p-3 md:grid-cols-3">
          <SimTextInput id={`act-${idx}`} label="Action" value={a.action}
            onChange={(v) => onChange({ action_plan: actions.map((x, i) => (i === idx ? { ...x, action: v } : x)) })} />
          <SimTextInput id={`act-time-${idx}`} label="Timeline" value={a.timeline}
            onChange={(v) => onChange({ action_plan: actions.map((x, i) => (i === idx ? { ...x, timeline: v } : x)) })} />
          <SimTextInput id={`act-kpi-${idx}`} label="Success KPI" value={a.kpi}
            onChange={(v) => onChange({ action_plan: actions.map((x, i) => (i === idx ? { ...x, kpi: v } : x)) })} />
        </div>
      ))}
      <Button type="button" size="sm" variant="outline"
        onClick={() => onChange({ action_plan: [...actions, { action: "", timeline: "", kpi: "" }] })}>
        + Add action
      </Button>
      <label htmlFor="strategy_summary" className="text-sm font-medium">Integrated strategy summary</label>
      <textarea id="strategy_summary" rows={5} value={inputs.strategy_summary ?? ""}
        onChange={(e) => onChange({ strategy_summary: e.target.value })}
        className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        placeholder="Connect business, audience, positioning, channels, budget, KPIs and actions into one strategy…" />
    </div>
  )
}
