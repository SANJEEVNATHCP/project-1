import { useCallback, useEffect, useState } from "react"
import { Alert } from "@/components/ui/alert"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, ErrorState } from "@/components/ui/state-views"
import { apiClient } from "@/services/apiClient"
import type {
  ComparisonCriterion,
  ComparisonProgressData,
  ComparisonScenarioDetail,
  ComparisonScenarioSummary,
  StudentComparisonSubmissionData,
} from "@/types/aiTools"
import { ClaimVerificationActivity } from "./ClaimVerificationActivity"
import { ComparisonFeedbackPanel } from "./ComparisonFeedbackPanel"
import { ComparisonOutputCard } from "./ComparisonOutputCard"
import { ComparisonProgress } from "./ComparisonProgress"
import { ComparisonScenarioSelector } from "./ComparisonScenarioSelector"
import { ComparisonScorePanel } from "./ComparisonScorePanel"
import { FinalOutputSelection } from "./FinalOutputSelection"
import { MarketingScenarioPanel } from "./MarketingScenarioPanel"
import { OutputEvaluationForm } from "./OutputEvaluationForm"

export function AIOutputComparisonWorkspace() {
  const [scenarios, setScenarios] = useState<ComparisonScenarioSummary[]>([])
  const [criteria, setCriteria] = useState<ComparisonCriterion[]>([])
  const [progress, setProgress] = useState<ComparisonProgressData | null>(null)
  const [detail, setDetail] = useState<ComparisonScenarioDetail | null>(null)
  const [submission, setSubmission] = useState<StudentComparisonSubmissionData | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const refreshProgress = useCallback(async () => {
    try {
      const p = await apiClient.getModule10ComparisonProgress()
      setProgress(p)
    } catch {
      // Ignore silent refresh error
    }
  }, [])

  const openScenario = useCallback(
    async (scenarioId: string) => {
      setDetailLoading(true)
      setError(null)
      try {
        const res = await apiClient.getModule10ComparisonDetail(scenarioId)
        setDetail(res.scenario)
        setCriteria(res.criteria)
        setSubmission(res.submission)
        await refreshProgress()
      } catch (err: unknown) {
        const e = err as { message?: string }
        setError(e?.message || "Could not load comparison scenario.")
      } finally {
        setDetailLoading(false)
      }
    },
    [refreshProgress]
  )

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [listRes, progRes] = await Promise.all([
        apiClient.getModule10Comparisons(),
        apiClient.getModule10ComparisonProgress(),
      ])
      setScenarios(listRes.scenarios)
      setCriteria(listRes.criteria)
      setProgress(progRes)
      if (listRes.scenarios.length > 0) {
        await openScenario(listRes.scenarios[0].id)
      }
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message || "Unable to load AI Output Comparison workspace.")
    } finally {
      setLoading(false)
    }
  }, [openScenario])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  if (loading) return <Skeleton className="h-64 w-full" />
  if (error && scenarios.length === 0) {
    return (
      <ErrorState
        title="Comparison Workspace Unavailable"
        description={error}
        actionLabel="Retry"
        onAction={() => void loadAll()}
      />
    )
  }
  if (scenarios.length === 0) {
    return <EmptyState title="No Comparison Scenarios Found" description="Scenarios will appear here once seeded." />
  }

  return (
    <div className="space-y-5">
      <Card className="border-indigo-200 bg-indigo-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Module 10: AI Output Comparison &amp; Evaluation</CardTitle>
          <CardDescription className="text-xs">
            Compare simulated AI outputs for the same GreenLeaf Naturals marketing task. A confident or attractive
            response is not automatically accurate.
          </CardDescription>
        </CardHeader>
      </Card>

      <ComparisonProgress progress={progress} />

      <ComparisonScenarioSelector
        scenarios={scenarios}
        selectedId={detail?.id || ""}
        onSelect={(id) => void openScenario(id)}
      />

      {error && <Alert variant="error">{error}</Alert>}

      {detailLoading ? (
        <Skeleton className="h-72 w-full" />
      ) : (
        detail && (
          <div className="space-y-5">
            <MarketingScenarioPanel scenario={detail} />

            {/* Side-by-side on large screens, stacked on small screens */}
            <div className="grid gap-4 lg:grid-cols-2">
              {detail.outputs.map((out) => (
                <ComparisonOutputCard key={out.id} output={out} />
              ))}
            </div>

            <OutputEvaluationForm
              scenarioId={detail.id}
              outputs={detail.outputs}
              criteria={criteria}
              submission={submission}
              onEvaluated={(sub) => {
                setSubmission(sub)
                void refreshProgress()
              }}
            />

            <ComparisonScorePanel submission={submission} />

            <ClaimVerificationActivity
              scenario={detail}
              submission={submission}
              onVerified={(sub) => {
                setSubmission(sub)
                void refreshProgress()
              }}
            />

            <FinalOutputSelection
              scenarioId={detail.id}
              outputs={detail.outputs}
              submission={submission}
              onSubmitted={(sub, prog) => {
                setSubmission(sub)
                setProgress(prog)
                setScenarios((prev) =>
                  prev.map((s) => (s.id === detail.id ? { ...s, student_status: "submitted" } : s))
                )
              }}
            />

            <ComparisonFeedbackPanel submission={submission} />
          </div>
        )
      )}
    </div>
  )
}
