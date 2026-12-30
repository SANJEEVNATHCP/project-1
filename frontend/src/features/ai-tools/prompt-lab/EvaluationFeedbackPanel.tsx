import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PromptEvaluationData } from "@/types/promptLab"

export function EvaluationFeedbackPanel({ evaluation }: { evaluation: PromptEvaluationData }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Explainable Prompt & Output Evaluation</CardTitle>
          <Badge variant={evaluation.overall_score >= 80 ? "success" : "warning"}>
            Overall: {evaluation.average_score_out_of_5}/5 ({evaluation.overall_score}%)
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-2">
          {evaluation.criteria.map((c) => (
            <div key={c.key} className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
              <div className="flex items-center justify-between font-semibold text-slate-900">
                <span>{c.label}</span>
                <Badge variant={c.score >= 4 ? "success" : "warning"}>
                  {c.score}/{c.max}
                </Badge>
              </div>
              <p className="mt-1 text-slate-600">{c.reason}</p>
            </div>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2 text-xs">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
            <p className="font-semibold text-emerald-900">Strengths</p>
            <ul className="mt-1 list-disc pl-4 space-y-0.5 text-emerald-800">
              {evaluation.strengths.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-3">
            <p className="font-semibold text-amber-900">Missing Info & Suggestions</p>
            <ul className="mt-1 list-disc pl-4 space-y-0.5 text-amber-800">
              {[...evaluation.missing_info, ...evaluation.improvement_suggestions].length > 0 ? (
                [...evaluation.missing_info, ...evaluation.improvement_suggestions].map((s, i) => (
                  <li key={i}>{s}</li>
                ))
              ) : (
                <li>All core prompt guardrails are present.</li>
              )}
            </ul>
          </div>
        </div>

        {evaluation.claims_requiring_review.length > 0 && (
          <Alert variant="warning" title="Human Verification Required">
            <ul className="list-disc pl-4 text-xs space-y-0.5">
              {evaluation.claims_requiring_review.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
            <p className="mt-1 text-[11px] text-slate-600">{evaluation.disclaimer}</p>
          </Alert>
        )}
      </CardContent>
    </Card>
  )
}
