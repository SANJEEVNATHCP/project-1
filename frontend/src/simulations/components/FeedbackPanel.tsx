import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { InteractiveTable } from "./controls"

export interface EvaluationFeedback {
  attempt_number: number
  final_score: number
  passing_score: number
  passed: boolean
  critical_failure: boolean
  critical_failure_reasons: string[]
  criterion_results: {
    code: string; title: string; weight: number; score: number; fraction: number
    evaluation_method: string; detail: string; is_critical: boolean
  }[]
  feedback: {
    overall_result: string; strengths: string[]; weaknesses: string[]
    missing_requirements: string[]; recommendations: string[]
    suggested_revision_topics: string[]; next_learning_step: string
  }
  mastery_conditions: Record<string, boolean>
  previous_score: number | null
  score_delta: number | null
}

/** Criterion-level feedback from the Prompt 28 backend evaluation. */
export function SimulationFeedbackPanel({ feedback }: { feedback: EvaluationFeedback }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          Evaluation — Attempt #{feedback.attempt_number}: {feedback.final_score}/100{" "}
          <span className={feedback.passed ? "text-green-700" : "text-red-700"}>
            ({feedback.passed ? "Passed" : "Not yet mastered"})
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p>{feedback.feedback.overall_result}</p>
        {feedback.previous_score != null && (
          <p className="text-slate-500">Previous score: {feedback.previous_score} ({feedback.score_delta != null && feedback.score_delta >= 0 ? "+" : ""}{feedback.score_delta})</p>
        )}
        <InteractiveTable
          columns={["Criterion", "Score", "Why"]}
          rows={feedback.criterion_results.map((c) => ({
            Criterion: `${c.title}${c.is_critical ? " ★" : ""}`,
            Score: `${c.score}/${c.weight}`,
            Why: c.detail,
          }))}
        />
        {feedback.feedback.strengths.length > 0 && (
          <p><strong>Strengths:</strong> {feedback.feedback.strengths.join("; ")}</p>)}
        {feedback.feedback.weaknesses.length > 0 && (
          <p><strong>Weaknesses:</strong> {feedback.feedback.weaknesses.join("; ")}</p>)}
        {feedback.feedback.recommendations.length > 0 && (
          <div><strong>Recommendations</strong>
            <ul className="list-disc pl-5">{feedback.feedback.recommendations.map((r) => <li key={r}>{r}</li>)}</ul></div>)}
        <p><strong>Next step:</strong> {feedback.feedback.next_learning_step}</p>
      </CardContent>
    </Card>
  )
}
