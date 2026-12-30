import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ProgressBar } from "@/components/ui/progress"
import type { ResponsibleAIProgressData } from "@/types/aiTools"

export function ResponsibleAIProgress({ progress }: { progress: ResponsibleAIProgressData | null }) {
  if (!progress) return null
  return (
    <Card className="border-slate-200 bg-slate-50/70">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Responsible AI Challenge Progress</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <ProgressBar
          value={progress.total_score}
          max={progress.max_possible_score}
          label={`${progress.challenges_completed_count}/${progress.total_challenges} challenges completed (${progress.total_score}/100 pts)`}
          showValue
        />
        <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-3">
          <p><strong>Opened:</strong> {progress.challenges_opened_count}/{progress.total_challenges}</p>
          <p><strong>Completed:</strong> {progress.challenges_completed_count}/{progress.total_challenges}</p>
          <p><strong>Total Attempts:</strong> {progress.attempts_count}</p>
        </div>
      </CardContent>
    </Card>
  )
}
