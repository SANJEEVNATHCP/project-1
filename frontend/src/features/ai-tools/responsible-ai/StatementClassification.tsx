import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"

interface StatementItem {
  id: string
  statement: string
}

export function StatementClassification({
  items,
  submitting,
  onSubmit,
}: {
  items: StatementItem[]
  submitting: boolean
  onSubmit: (payload: Record<string, unknown>) => void
}) {
  const [answers, setAnswers] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((it) => [it.id, "supported"]))
  )

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Classify Each Statement Against Supplied Evidence</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {items.map((it) => (
          <div key={it.id} className="flex flex-col gap-2 rounded border bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex-1 text-slate-800">&ldquo;{it.statement}&rdquo;</p>
            <div className="w-full sm:w-64">
              <Select
                aria-label={`Classification for ${it.id}`}
                value={answers[it.id] ?? "supported"}
                onChange={(e) => setAnswers((prev) => ({ ...prev, [it.id]: e.target.value }))}
                options={[
                  { label: "Supported by supplied evidence", value: "supported" },
                  { label: "Contradicted by supplied evidence", value: "contradicted" },
                  { label: "Cannot be verified with available info", value: "unverifiable" },
                ]}
              />
            </div>
          </div>
        ))}
        <Button type="button" size="sm" disabled={submitting} onClick={() => onSubmit({ classifications: answers })}>
          {submitting ? "Checking..." : "Submit Classifications"}
        </Button>
      </CardContent>
    </Card>
  )
}
