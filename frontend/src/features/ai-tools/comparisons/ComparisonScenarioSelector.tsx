import { Badge } from "@/components/ui/badge"
import type { ComparisonScenarioSummary } from "@/types/aiTools"

export function ComparisonScenarioSelector({
  scenarios,
  selectedId,
  onSelect,
}: {
  scenarios: ComparisonScenarioSummary[]
  selectedId: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
      {scenarios.map((sc) => {
        const active = sc.id === selectedId
        return (
          <button
            key={sc.id}
            type="button"
            onClick={() => onSelect(sc.id)}
            className={`rounded-lg border p-3 text-left transition-colors ${
              active ? "border-blue-600 bg-blue-50/60" : "border-slate-200 bg-white hover:bg-slate-50"
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-semibold text-slate-500">Scenario {sc.order_index}</span>
              <Badge variant={sc.student_status === "submitted" ? "success" : "secondary"}>
                {sc.student_status.replace("_", " ")}
              </Badge>
            </div>
            <p className="mt-1 text-xs font-semibold text-slate-900">{sc.title.replace(/^Scenario [A-E] — /, "")}</p>
          </button>
        )
      })}
    </div>
  )
}
