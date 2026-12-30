import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { StudentComparisonSubmissionData } from "@/types/aiTools"

export function ComparisonScorePanel({
  submission,
}: {
  submission: StudentComparisonSubmissionData | null
}) {
  const entries = Object.values(submission?.calculated_scores || {})
  if (entries.length === 0) return null

  return (
    <Card className="border-blue-200 bg-blue-50/40">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Transparent Score Breakdown (Backend-Calculated)</CardTitle>
        <CardDescription className="text-xs">
          Average Score = Sum of Criterion Ratings / Number of Rated Criteria. Higher average does not automatically mean factually accurate.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        {entries.map((item) => (
          <div key={item.label} className="rounded-lg border bg-white p-3 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-900">{item.label}</span>
              <Badge variant="secondary">
                {item.average_score} / {item.max_score}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600">
              {Object.entries(item.criterion_scores).map(([k, v]) => (
                <div key={k} className="flex justify-between rounded bg-slate-50 px-2 py-1">
                  <span>{k.replace(/_/g, " ")}</span>
                  <strong>{v}/5</strong>
                </div>
              ))}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
