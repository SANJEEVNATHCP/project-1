import { Alert } from "@/components/ui/alert"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { StudentComparisonSubmissionData } from "@/types/aiTools"

export function ComparisonFeedbackPanel({
  submission,
}: {
  submission: StudentComparisonSubmissionData | null
}) {
  if (!submission || submission.status !== "submitted") return null
  const fb = submission.feedback || {}

  return (
    <Card className="border-emerald-200 bg-emerald-50/40">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Comparison Evaluation Feedback</CardTitle>
        <CardDescription className="text-xs">
          Selected: <strong>{fb.selected_output_label}</strong>
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        {fb.strengths_and_weaknesses && (
          <div className="grid gap-3 sm:grid-cols-2">
            {fb.strengths_and_weaknesses.map((item) => (
              <div key={item.label} className="rounded border bg-white p-3 space-y-1">
                <p className="font-semibold text-slate-900">
                  {item.label} (Avg: {fb.average_scores?.[item.label] ?? "-"}/5)
                </p>
                <p className="text-emerald-700"><strong>Strengths:</strong> {item.strengths.join(" · ")}</p>
                <p className="text-amber-800"><strong>Weaknesses:</strong> {item.weaknesses.join(" · ")}</p>
              </div>
            ))}
          </div>
        )}
        {fb.unsupported_claims_identified && fb.unsupported_claims_identified.length > 0 && (
          <Alert variant="warning" title="Important Unsupported Claims Flagged">
            <ul className="list-disc pl-4">
              {fb.unsupported_claims_identified.map((c, i) => <li key={i}>{c}</li>)}
            </ul>
          </Alert>
        )}
        {fb.human_judgement_explanation && (
          <Alert variant="info" title="Why Human Judgement Matters">
            {fb.human_judgement_explanation}
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
