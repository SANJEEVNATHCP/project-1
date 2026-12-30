import { Bar, BarChart, CartesianGrid, Cell, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { InteractiveTable } from "./controls"
import type { SimulationExecution } from "../types"

/** Reusable result components. All data comes from actual backend responses. */

export function KpiCard(p: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded border bg-white p-3">
      <p className="text-xs text-slate-500">{p.label}</p>
      <p className="text-xl font-semibold">{p.value}</p>
      {p.hint && <p className="text-xs text-slate-400">{p.hint}</p>}
    </div>
  )
}

export function SimulationChart(p: {
  kind: "line" | "bar" | "pie" | "comparison"
  data: { name: string; value: number; [k: string]: number | string }[]
}) {
  const chart = p.kind === "line" ? (
    <LineChart data={p.data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Legend /><Line dataKey="value" /></LineChart>
  ) : p.kind === "pie" ? (
    <PieChart><Tooltip /><Legend />{p.data.map((d, i) => <Cell key={d.name} fill={["#2563eb", "#16a34a", "#f59e0b", "#dc2626"][i % 4]} />)}<Pie data={p.data} dataKey="value" nameKey="name" /></PieChart>
  ) : p.kind === "comparison" ? (
    <BarChart data={p.data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Legend />
      <Bar dataKey="value" name="Current" fill="#2563eb" />{p.data[0]?.previous !== undefined && <Bar dataKey="previous" name="Previous" fill="#94a3b8" />}</BarChart>
  ) : (
    <BarChart data={p.data}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis /><Tooltip /><Legend /><Bar dataKey="value" fill="#2563eb" /></BarChart>
  )
  return (
    <div className="h-64 w-full" role="img" aria-label={`${p.kind} chart`}>
      <ResponsiveContainer width="100%" height="100%">{chart}</ResponsiveContainer>
    </div>
  )
}

export function FeedbackPanel(p: { title?: string; messages: string[]; tone?: "success" | "warning" | "error" | "info" }) {
  const cls = p.tone === "success" ? "bg-green-50 text-green-800" : p.tone === "error" ? "bg-red-50 text-red-700"
    : p.tone === "warning" ? "bg-amber-50 text-amber-800" : "bg-blue-50 text-blue-800"
  return (
    <div role="status" className={`rounded p-3 text-sm ${cls}`}>
      <p className="font-medium">{p.title ?? "Feedback"}</p>
      <ul className="list-disc pl-5">{p.messages.map((m) => <li key={m}>{m}</li>)}</ul>
    </div>
  )
}

export function RecommendationsList(p: { items: string[] }) {
  if (!p.items.length) return null
  return <FeedbackPanel title="Recommendations" tone="info" messages={p.items} />
}

export type SimRunStatus = "waiting" | "processing" | "success" | "validation_failed" | "execution_failed"

export function ProcessingPanel(p: { status: SimRunStatus; onRetry?: () => void }) {
  if (p.status === "waiting") return <FeedbackPanel title="Waiting" tone="info" messages={["Configure your inputs and run the simulation."]} />
  if (p.status === "processing") return <FeedbackPanel title="Processing…" tone="info" messages={["Running the simulation on the server. Results appear only after confirmation."]} />
  if (p.status === "success") return <FeedbackPanel title="Simulation complete" tone="success" messages={["Results below come from the latest confirmed backend execution."]} />
  return (
    <div role="alert" className="flex items-center justify-between rounded bg-red-50 p-3 text-sm text-red-700">
      <span>{p.status === "validation_failed" ? "Validation failed — fix the highlighted inputs and retry." : "Execution failed — please retry."}</span>
      {p.onRetry && <Button type="button" size="sm" variant="outline" onClick={p.onRetry}>Retry</Button>}
    </div>
  )
}

export function ExecutionSummary(p: { history: SimulationExecution[] }) {
  return (
    <Card><CardHeader><CardTitle className="text-base">Execution history</CardTitle></CardHeader>
      <CardContent>
        {p.history.length === 0 ? <p className="text-sm text-slate-500">No executions yet.</p> : (
          <InteractiveTable columns={["Run", "Status", "Score", "When"]}
            rows={p.history.map((h) => ({
              Run: `#${h.run_number}`, Status: h.status,
              Score: h.score == null ? "—" : String(h.score),
              When: new Date(h.created_at).toLocaleString(),
            }))} />
        )}
      </CardContent></Card>
  )
}

export { InteractiveTable }
