import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { ResponsibleAIAttemptData } from "@/types/aiTools"

export function ChallengeFeedback({
  attempt,
  maxPoints,
}: {
  attempt: ResponsibleAIAttemptData | null
  maxPoints: number
}) {
  if (!attempt || attempt.status !== "completed") return null
  const fb = attempt.feedback || {}
  const details = (fb.details as Record<string, unknown>[] | undefined) ?? []

  return (
    <Card className="border-emerald-200 bg-emerald-50/40">
      <CardHeader className="pb-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-sm">
            Challenge Feedback (Attempt #{attempt.attempt_number})
          </CardTitle>
          <Badge variant={attempt.score >= maxPoints * 0.7 ? "success" : "warning"}>
            Score: {attempt.score} / {maxPoints}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {Boolean(fb.principle) && (
          <p>
            <strong>Principle:</strong> {String(fb.principle)}
          </p>
        )}
        {details.map((d, idx) => (
          <div key={idx} className="rounded border bg-white p-2.5 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                {String(d.statement || d.item_label || d.id || `Item ${idx + 1}`)}
              </span>
              {"is_correct" in d && (
                <Badge variant={d.is_correct ? "success" : "warning"}>
                  {d.is_correct ? "Correct" : "Review"}
                </Badge>
              )}
            </div>
            {Boolean(d.explanation) && <p className="text-slate-700">{String(d.explanation)}</p>}
            {Boolean(d.why_others_do_not_apply) && (
              <p className="text-slate-500">{String(d.why_others_do_not_apply)}</p>
            )}
          </div>
        ))}
        {Boolean(fb.model_explanation) && (
          <Alert variant="info" title="Model Explanation">
            {String(fb.model_explanation)}
          </Alert>
        )}
        {Boolean(fb.takeaway) && (
          <Alert variant="success" title="Key Takeaway">
            {String(fb.takeaway)}
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
