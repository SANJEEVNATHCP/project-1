import { useState, type ReactNode } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

/** Reusable interaction library for simulation types A–F (Prompt 26).
 *  All controls are native/labelled for keyboard + screen-reader access. */

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
      {hint && <p className="text-xs text-slate-400">{hint}</p>}
    </div>
  )
}

export function SimTextInput(p: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; error?: string }) {
  return <Field id={p.id} label={p.label} hint={p.hint}><Input id={p.id} value={p.value} error={p.error} onChange={(e) => p.onChange(e.target.value)} /></Field>
}

export function SimNumberInput(p: { id: string; label: string; hint?: string; value: number | ""; min?: number; max?: number; step?: number; onChange: (v: number) => void; error?: string }) {
  return (
    <Field id={p.id} label={p.label} hint={p.hint}>
      <Input id={p.id} type="number" value={p.value} min={p.min} max={p.max} step={p.step ?? "any"} error={p.error}
        onChange={(e) => p.onChange(Number(e.target.value))} />
    </Field>
  )
}

export function SimSelect(p: { id: string; label: string; value: string; options: string[]; onChange: (v: string) => void }) {
  return (
    <Field id={p.id} label={p.label}>
      <select id={p.id} value={p.value} onChange={(e) => p.onChange(e.target.value)}
        className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
        {p.options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </Field>
  )
}

export function SimMultiSelect(p: { label: string; options: string[]; values: string[]; onChange: (v: string[]) => void }) {
  const toggle = (o: string) => p.onChange(p.values.includes(o) ? p.values.filter((x) => x !== o) : [...p.values, o])
  return (
    <fieldset className="space-y-1">
      <legend className="text-sm font-medium">{p.label}</legend>
      <div className="flex flex-wrap gap-2">
        {p.options.map((o) => (
          <label key={o} className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2 py-1 text-sm focus-within:ring-2 focus-within:ring-blue-600">
            <input type="checkbox" checked={p.values.includes(o)} onChange={() => toggle(o)} /> {o}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function SimCheckbox(p: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label htmlFor={p.id} className="flex cursor-pointer items-center gap-2 text-sm">
      <input id={p.id} type="checkbox" checked={p.checked} onChange={(e) => p.onChange(e.target.checked)} /> {p.label}
    </label>
  )
}

export function SimSlider(p: { id: string; label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <Field id={p.id} label={`${p.label}: ${p.value}`}>
      <input id={p.id} type="range" min={p.min} max={p.max} value={p.value} className="w-full accent-blue-600"
        onChange={(e) => p.onChange(Number(e.target.value))} />
    </Field>
  )
}

export function SimTabs(p: { tabs: { id: string; label: string; content: ReactNode }[] }) {
  const [active, setActive] = useState(p.tabs[0]?.id)
  return (
    <div>
      <div role="tablist" aria-label="Simulation sections" className="flex flex-wrap gap-1">
        {p.tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={active === t.id} tabIndex={active === t.id ? 0 : -1}
            className={`rounded px-3 py-1 text-sm ${active === t.id ? "bg-blue-600 text-white" : "bg-slate-100"}`}
            onClick={() => setActive(t.id)} onKeyDown={(e) => { if (e.key === "ArrowRight") setActive(p.tabs[(p.tabs.findIndex((x) => x.id === active) + 1) % p.tabs.length].id) }}>
            {t.label}
          </button>
        ))}
      </div>
      <div role="tabpanel" className="mt-3">{p.tabs.find((t) => t.id === active)?.content}</div>
    </div>
  )
}

export function ExpandablePanel(p: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(p.defaultOpen ?? false)
  return (
    <div className="rounded border">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="w-full px-3 py-2 text-left text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
        {open ? "▾" : "▸"} {p.title}
      </button>
      {open && <div className="border-t px-3 py-2 text-sm">{p.children}</div>}
    </div>
  )
}

export function ScenarioCard(p: { title: string; description: string; children?: ReactNode }) {
  return (
    <Card><CardHeader><CardTitle className="text-base">{p.title}</CardTitle></CardHeader>
      <CardContent className="space-y-2 text-sm text-slate-600"><p>{p.description}</p>{p.children}</CardContent></Card>
  )
}

export function DecisionPanel(p: { title: string; options: string[]; value: string; onChange: (v: string) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{p.title}</legend>
      {p.options.map((o) => (
        <label key={o} className="flex cursor-pointer items-center gap-2 rounded border px-3 py-2 text-sm has-[:checked]:border-blue-600 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blue-600">
          <input type="radio" name={p.title} checked={p.value === o} onChange={() => p.onChange(o)} /> {o}
        </label>
      ))}
    </fieldset>
  )
}

/** Ordered workflow steps: HTML5 drag-and-drop plus keyboard-accessible move buttons. */
export function StepWorkflow(p: { steps: string[]; onChange: (steps: string[]) => void; available?: string[] }) {
  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir
    if (j < 0 || j >= p.steps.length) return
    const next = [...p.steps]; [next[i], next[j]] = [next[j], next[i]]; p.onChange(next)
  }
  const [dragIdx, setDragIdx] = useState<number | null>(null)
  return (
    <div className="space-y-2">
      <ol className="space-y-1">
        {p.steps.map((s, i) => (
          <li key={`${s}-${i}`} draggable onDragStart={() => setDragIdx(i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragIdx === null || dragIdx === i) return
              const next = [...p.steps]; const [item] = next.splice(dragIdx, 1); next.splice(i, 0, item); p.onChange(next); setDragIdx(null)
            }}
            className="flex items-center gap-2 rounded border px-3 py-2 text-sm">
            <span aria-hidden className="cursor-grab text-slate-400">⠿</span>
            <span className="flex-1">{i + 1}. {s}</span>
            <Button type="button" size="sm" variant="outline" aria-label={`Move ${s} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</Button>
            <Button type="button" size="sm" variant="outline" aria-label={`Move ${s} down`} disabled={i === p.steps.length - 1} onClick={() => move(i, 1)}>↓</Button>
            <Button type="button" size="sm" variant="ghost" aria-label={`Remove ${s}`} onClick={() => p.onChange(p.steps.filter((_, x) => x !== i))}>✕</Button>
          </li>
        ))}
      </ol>
      {p.available && (
        <div className="flex flex-wrap gap-1">
          {p.available.filter((a) => !p.steps.includes(a)).map((a) => (
            <Button key={a} type="button" size="sm" variant="outline" onClick={() => p.onChange([...p.steps, a])}>+ {a}</Button>
          ))}
        </div>
      )}
    </div>
  )
}

export function InteractiveTable(p: {
  columns: string[]; rows: Record<string, string>[]; onChange?: (rows: Record<string, string>[]) => void; editable?: boolean
}) {
  const setCell = (ri: number, col: string, v: string) =>
    p.onChange?.(p.rows.map((r, i) => (i === ri ? { ...r, [col]: v } : r)))
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead><tr>{p.columns.map((c) => <th key={c} className="border-b px-2 py-1 text-left">{c}</th>)}</tr></thead>
        <tbody>
          {p.rows.map((r, ri) => (
            <tr key={ri}>{p.columns.map((c) => (
              <td key={c} className="border-b px-2 py-1">
                {p.editable ? (
                  <input aria-label={`${c} row ${ri + 1}`} value={r[c] ?? ""} onChange={(e) => setCell(ri, c, e.target.value)}
                    className="w-full rounded border px-1 py-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600" />
                ) : (r[c] ?? "")}
              </td>))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
