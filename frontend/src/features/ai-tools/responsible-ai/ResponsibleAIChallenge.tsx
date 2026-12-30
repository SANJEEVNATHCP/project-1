import { useCallback, useEffect, useState } from "react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { EmptyState, ErrorState } from "@/components/ui/state-views"
import { apiClient } from "@/services/apiClient"
import type {
  ResponsibleAIAttemptData,
  ResponsibleAIChallengeDetail,
  ResponsibleAIChallengeSummary,
  ResponsibleAIProgressData,
} from "@/types/aiTools"
import { BiasIdentificationActivity } from "./BiasIdentificationActivity"
import { ChallengeFeedback } from "./ChallengeFeedback"
import { ChallengeIntroduction } from "./ChallengeIntroduction"
import { CopyrightScenarioActivity } from "./CopyrightScenarioActivity"
import { EvidencePanel } from "./EvidencePanel"
import { HumanReviewChecklist } from "./HumanReviewChecklist"
import { MarketingClaimReview } from "./MarketingClaimReview"
import { PrivacyClassificationActivity } from "./PrivacyClassificationActivity"
import { ResponsibleAIProgress } from "./ResponsibleAIProgress"
import { StatementClassification } from "./StatementClassification"

export function ResponsibleAIChallenge() {
  const [challenges, setChallenges] = useState<ResponsibleAIChallengeSummary[]>([])
  const [progress, setProgress] = useState<ResponsibleAIProgressData | null>(null)
  const [detail, setDetail] = useState<ResponsibleAIChallengeDetail | null>(null)
  const [attempt, setAttempt] = useState<ResponsibleAIAttemptData | null>(null)
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const openChallenge = useCallback(async (challengeId: string) => {
    setDetailLoading(true)
    setError(null)
    try {
      const res = await apiClient.getModule10ResponsibleAIChallengeDetail(challengeId)
      setDetail(res.challenge)
      setAttempt(res.latest_attempt)
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message || "Could not load challenge.")
    } finally {
      setDetailLoading(false)
    }
  }, [])

  const loadAll = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await apiClient.getModule10ResponsibleAIChallenges()
      setChallenges(res.challenges)
      setProgress(res.progress)
      if (res.challenges.length > 0) {
        await openChallenge(res.challenges[0].id)
      }
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message || "Unable to load Responsible AI challenges.")
    } finally {
      setLoading(false)
    }
  }, [openChallenge])

  useEffect(() => {
    void loadAll()
  }, [loadAll])

  const handleSubmit = async (payload: Record<string, unknown>) => {
    if (!detail) return
    setError(null)
    setSubmitting(true)
    try {
      const res = await apiClient.submitModule10ResponsibleAIChallenge(detail.id, payload)
      setAttempt(res.attempt)
      setProgress(res.progress)
      setChallenges((prev) =>
        prev.map((c) =>
          c.id === detail.id ? { ...c, status: "completed", latest_score: res.attempt.score } : c
        )
      )
    } catch (err: unknown) {
      const e = err as { message?: string }
      setError(e?.message || "Please complete all required fields before submitting.")
    } finally {
      setSubmitting(false)
    }
  }

  if (loading) return <Skeleton className="h-64 w-full" />
  if (error && challenges.length === 0) {
    return (
      <ErrorState
        title="Responsible AI Challenge Unavailable"
        description={error}
        actionLabel="Retry"
        onAction={() => void loadAll()}
      />
    )
  }
  if (challenges.length === 0) {
    return <EmptyState title="No Challenges Available" description="Challenges will appear once seeded." />
  }

  return (
    <div className="space-y-5">
      <Card className="border-emerald-200 bg-emerald-50/40">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Module 10: Fact-Checking &amp; Responsible AI Challenge</CardTitle>
          <CardDescription className="text-xs">
            Complete all 6 sequential challenges (100 points total) to practise verifying facts, spotting bias,
            protecting privacy, and reviewing AI-assisted marketing work.
          </CardDescription>
        </CardHeader>
      </Card>

      <ResponsibleAIProgress progress={progress} />

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {challenges.map((ch) => {
          const active = detail?.id === ch.id
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => void openChallenge(ch.id)}
              className={`rounded-lg border p-3 text-left transition-colors ${
                active ? "border-blue-600 bg-blue-50/60" : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-slate-500">
                  Challenge {ch.order_index} ({ch.max_points} pts)
                </span>
                <Badge variant={ch.status === "completed" ? "success" : "secondary"}>
                  {ch.status === "completed" ? `${ch.latest_score}/${ch.max_points}` : ch.status.replace("_", " ")}
                </Badge>
              </div>
              <p className="mt-1 text-xs font-semibold text-slate-900">
                {ch.title.replace(/^Challenge \d+ — /, "")}
              </p>
            </button>
          )
        })}
      </div>

      {error && <Alert variant="error">{error}</Alert>}

      {detailLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        detail && (
          <div className="space-y-4">
            <ChallengeIntroduction challenge={detail} />
            <EvidencePanel evidence={detail.supplied_evidence} />

            {detail.challenge_type === "statement_classification" && (
              <StatementClassification
                items={detail.items as { id: string; statement: string }[]}
                submitting={submitting}
                onSubmit={handleSubmit}
              />
            )}
            {detail.challenge_type === "claim_review" && (
              <MarketingClaimReview
                items={detail.items as { id: string; original_statement: string; requires_rewrite?: boolean }[]}
                submitting={submitting}
                onSubmit={handleSubmit}
              />
            )}
            {detail.challenge_type === "bias_identification" && (
              <BiasIdentificationActivity
                items={detail.items as { id: string; recommendation: string; assumption_options: string[] }[]}
                submitting={submitting}
                onSubmit={handleSubmit}
              />
            )}
            {detail.challenge_type === "privacy_classification" && (
              <PrivacyClassificationActivity
                items={detail.items as { id: string; item_label: string }[]}
                submitting={submitting}
                onSubmit={handleSubmit}
              />
            )}
            {detail.challenge_type === "copyright_scenarios" && (
              <CopyrightScenarioActivity
                items={detail.items as { id: string; scenario: string; options: string[] }[]}
                submitting={submitting}
                onSubmit={handleSubmit}
              />
            )}
            {detail.challenge_type === "final_review_checklist" && (
              <HumanReviewChecklist
                items={detail.items as string[]}
                submitting={submitting}
                onSubmit={handleSubmit}
              />
            )}

            <ChallengeFeedback attempt={attempt} maxPoints={detail.max_points} />
          </div>
        )
      )}
    </div>
  )
}
