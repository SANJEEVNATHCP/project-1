import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ProgressBar } from "@/components/ui/progress"
import type { ComparisonProgressData } from "@/types/aiTools"

export function ComparisonProgress({ progress }: { progress: ComparisonProgressData | null }) {
  if (!progress) return null
  return (
    <Card className="border-slate-200 bg-slate-50/70">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">AI Output Comparison Progress</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <ProgressBar
          value={progress.completion_percent}
          max={100}
          label={`${progress.decisions_submitted_count}/${progress.total_scenarios} scenarios submitted`}
          showValue
        />
        <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-4">
          <p><strong>Opened:</strong> {progress.scenarios_opened_count}/{progress.total_scenarios}</p>
          <p><strong>Evaluated:</strong> {progress.evaluations_completed_count}/{progress.total_scenarios}</p>
          <p><strong>Claims Verified:</strong> {progress.verifications_completed_count}/{progress.total_scenarios}</p>
          <p><strong>Submitted:</strong> {progress.decisions_submitted_count}/{progress.total_scenarios}</p>
        </div>
      </CardContent>
    </Card>
  )
}
