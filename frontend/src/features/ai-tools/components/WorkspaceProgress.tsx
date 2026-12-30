import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { ProgressBar } from "@/components/ui/progress"
import type { AIToolProviderStatus, AIToolsWorkspaceProgress } from "@/types/aiTools"

export function WorkspaceProgress({
  progress,
  providerStatus,
}: {
  progress: AIToolsWorkspaceProgress | null
  providerStatus: AIToolProviderStatus | null
}) {
  if (!progress) return null

  return (
    <Card className="border-slate-200 bg-slate-50/70">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">AI Tools Exploration Progress</CardTitle>
          {providerStatus && (
            <Badge variant={providerStatus.live_available ? "success" : "secondary"}>
              {providerStatus.live_available ? "Live Provider Active" : "Demo Mode (Simulated)"}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <ProgressBar
          value={progress.completion_percent}
          max={100}
          label={`${progress.reflections_submitted_count}/${progress.total_categories} categories reflected`}
          showValue
        />
        <div className="grid gap-2 text-xs text-slate-600 sm:grid-cols-4">
          <p>
            <strong>Opened:</strong> {progress.categories_opened_count}/{progress.total_categories}
          </p>
          <p>
            <strong>Tools explored:</strong> {progress.tools_explored_count}
          </p>
          <p>
            <strong>Demos run:</strong> {progress.interactions_completed_count}/{progress.total_categories}
          </p>
          <p>
            <strong>Reflections:</strong> {progress.reflections_submitted_count}/{progress.total_categories}
          </p>
        </div>
      </CardContent>
    </Card>
  )
}
