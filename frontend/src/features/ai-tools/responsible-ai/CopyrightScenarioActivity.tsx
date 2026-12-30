import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"

interface CopyrightItem {
  id: string
  scenario: string
  options: string[]
}

export function CopyrightScenarioActivity({
  items,
  submitting,
  onSubmit,
}: {
  items: CopyrightItem[]
  submitting: boolean
  onSubmit: (payload: Record<string, unknown>) => void
}) {
  const [selections, setSelections] = useState<Record<string, number>>(() =>
    Object.fromEntries(items.map((it) => [it.id, 0]))
  )

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Copyright &amp; Content Responsibility Scenarios</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {items.map((it) => (
          <div key={it.id} className="space-y-2 rounded border bg-slate-50 p-3">
            <p className="font-medium text-slate-900">{it.scenario}</p>
            <Select
              aria-label={`Copyright decision for ${it.id}`}
              value={String(selections[it.id] ?? 0)}
              onChange={(e) => setSelections((prev) => ({ ...prev, [it.id]: Number(e.target.value) }))}
              options={it.options.map((opt, idx) => ({ label: opt, value: String(idx) }))}
            />
          </div>
        ))}
        <Button type="button" size="sm" disabled={submitting} onClick={() => onSubmit({ selections })}>
          {submitting ? "Checking..." : "Submit Copyright Decisions"}
        </Button>
      </CardContent>
    </Card>
  )
}
