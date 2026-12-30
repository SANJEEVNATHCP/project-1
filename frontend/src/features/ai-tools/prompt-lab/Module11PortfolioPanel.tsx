import * as React from "react"
import { CheckCircle2, Circle, ClipboardCheck } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Skeleton } from "@/components/ui/skeleton"
import { ErrorState } from "@/components/ui/state-views"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/toast"
import { ApiError, apiClient } from "@/services/apiClient"
import type { Module11PortfolioData } from "@/types/promptLab"

export function Module11PortfolioPanel({ refreshToken }: { refreshToken: number }) {
  const { toast } = useToast()
  const [loading, setLoading] = React.useState(true)
  const [busy, setBusy] = React.useState(false)
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null)
  const [formError, setFormError] = React.useState<string | null>(null)
  const [portfolio, setPortfolio] = React.useState<Module11PortfolioData | null>(null)

  const [zeroFewExp, setZeroFewExp] = React.useState("")
  const [refinementExp, setRefinementExp] = React.useState("")
  const [raiReview, setRaiReview] = React.useState("")
  const [humanConfirmed, setHumanConfirmed] = React.useState(false)

  const loadPortfolio = React.useCallback(async () => {
    setLoading(true)
    setErrorMsg(null)
    try {
      const data = await apiClient.getModule11Portfolio()
      setPortfolio(data)
      if (data.submission?.payload) {
        setZeroFewExp(data.submission.payload.zero_shot_vs_few_shot_explanation || "")
        setRefinementExp(data.submission.payload.refinement_explanation || "")
        setRaiReview(data.submission.payload.responsible_ai_review || "")
        setHumanConfirmed(Boolean(data.submission.payload.human_review_confirmed))
      }
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : "Unable to load Module 11 Portfolio.")
    } finally {
      setLoading(false)
    }
  }, [refreshToken])

  React.useEffect(() => {
    void loadPortfolio()
  }, [loadPortfolio])

  const handleSubmit = async () => {
    setBusy(true)
    setFormError(null)
    try {
      const res = await apiClient.submitModule11Portfolio({
        zero_shot_vs_few_shot_explanation: zeroFewExp,
        refinement_explanation: refinementExp,
        responsible_ai_review: raiReview,
        human_review_confirmed: humanConfirmed,
      })
      setPortfolio(res)
      toast({ title: "Marketing Prompt Engineering Portfolio submitted", variant: "success" })
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Unable to submit portfolio.")
    } finally {
      setBusy(false)
    }
  }

  if (loading && !portfolio) {
    return <Skeleton className="h-48 w-full" />
  }

  if (errorMsg || !portfolio) {
    return (
      <ErrorState
        title="Portfolio Unavailable"
        description={errorMsg ?? "Unable to load portfolio."}
        actionLabel="Retry"
        onAction={() => void loadPortfolio()}
      />
    )
  }

  const completedDeliverables = portfolio.deliverables.filter((d) => d.completed).length

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <ClipboardCheck className="h-4 w-4 text-blue-600" />
              Marketing Prompt Engineering Portfolio (6 Deliverables)
            </CardTitle>
            <div className="flex flex-wrap gap-2">
              <Badge variant={portfolio.all_activities_completed ? "success" : "warning"}>
                Activities: {portfolio.activities_completed}/{portfolio.total_activities}
              </Badge>
              <Badge variant={completedDeliverables === 6 ? "success" : "warning"}>
                Deliverables: {completedDeliverables}/6
              </Badge>
              {portfolio.submission && (
                <Badge variant="success">
                  {portfolio.submission.status.toUpperCase()} (v{portfolio.submission.version})
                </Badge>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-2 sm:grid-cols-2">
            {portfolio.deliverables.map((d) => (
              <div
                key={d.key}
                className={`rounded-lg border p-3 text-xs ${
                  d.completed ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex items-center gap-2 font-semibold text-slate-900">
                  {d.completed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-4 w-4 shrink-0 text-slate-300" />
                  )}
                  <span>{d.title}</span>
                </div>
                <p className="mt-1 pl-6 text-slate-600">{d.detail}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
            <div className="space-y-1">
              <label htmlFor="m11-zero-few" className="block text-xs font-semibold text-slate-800">
                Deliverable 2 Reflection — Zero-Shot vs Few-Shot Comparison *
              </label>
              <Textarea
                id="m11-zero-few"
                rows={2}
                placeholder="Explain how your Few-Shot examples changed tone/structure compared with Zero-Shot..."
                value={zeroFewExp}
                onChange={(e) => setZeroFewExp(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="m11-refinement" className="block text-xs font-semibold text-slate-800">
                Deliverable 3 Reflection — Prompt Refinement Explanation *
              </label>
              <Textarea
                id="m11-refinement"
                rows={2}
                placeholder="Explain what weak area you fixed between Version 1 and your Final Prompt..."
                value={refinementExp}
                onChange={(e) => setRefinementExp(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="m11-rai-review" className="block text-xs font-semibold text-slate-800">
                Deliverable 6 — Responsible AI & Human Review Notes *
              </label>
              <Textarea
                id="m11-rai-review"
                rows={2}
                placeholder="Verify unsupported claims, accuracy, audience suitability, brand consistency, privacy, and human sign-off..."
                value={raiReview}
                onChange={(e) => setRaiReview(e.target.value)}
              />
            </div>

            <Checkbox
              label="I confirm a human marketer must review all AI-generated marketing outputs for accuracy, claims, and privacy before publishing."
              checked={humanConfirmed}
              onChange={(e) => setHumanConfirmed(e.target.checked)}
            />

            {formError && (
              <Alert variant="error" title="Portfolio Validation Error">
                {formError}
              </Alert>
            )}

            <Button type="button" onClick={() => void handleSubmit()} disabled={busy}>
              {portfolio.submission ? "Resubmit Marketing Prompt Portfolio" : "Submit Marketing Prompt Portfolio"}
            </Button>
          </div>

          {portfolio.submission?.feedback && portfolio.submission.feedback.length > 0 && (
            <Alert variant="success" title="Portfolio Submission Feedback">
              <p className="text-xs">{portfolio.submission.feedback[0].overall_feedback}</p>
              <p className="mt-1 text-xs">
                <strong>Strengths:</strong> {portfolio.submission.feedback[0].strengths}
              </p>
              <p className="mt-0.5 text-xs">
                <strong>Next Step:</strong> {portfolio.submission.feedback[0].improvement_areas}
              </p>
            </Alert>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
