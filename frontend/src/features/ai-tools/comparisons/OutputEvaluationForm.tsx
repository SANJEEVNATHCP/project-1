import { useEffect, useState } from "react"
import { Save } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/services/apiClient"
import type {
  ComparisonCriterion,
  ComparisonOutputItem,
  StudentComparisonSubmissionData,
} from "@/types/aiTools"
import { EvaluationCriterionCard } from "./EvaluationCriterionCard"

export function OutputEvaluationForm({
  scenarioId,
  outputs,
  criteria,
  submission,
  onEvaluated,
}: {
  scenarioId: string
  outputs: ComparisonOutputItem[]
  criteria: ComparisonCriterion[]
  submission: StudentComparisonSubmissionData | null
  onEvaluated: (sub: StudentComparisonSubmissionData) => void
}) {
  const isLocked = submission?.status === "submitted"

  const buildInitialRatings = () => {
    const map: Record<string, Record<string, number>> = {}
    for (const o of outputs) {
      map[o.id] = {}
      for (const c of criteria) {
        map[o.id][c.key] = submission?.ratings?.[o.id]?.[c.key] ?? 3
      }
    }
    return map
  }

  const [ratings, setRatings] = useState<Record<string, Record<string, number>>>(buildInitialRatings)
  const [comments, setComments] = useState<Record<string, string>>(submission?.evidence_comments ?? {})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  useEffect(() => {
    setRatings(buildInitialRatings())
    setComments(submission?.evidence_comments ?? {})
    setError(null)
    setSavedMsg(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId, submission?.id])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSavedMsg(null)
    setSaving(true)
    try {
      const res = await apiClient.evaluateModule10Comparison(scenarioId, {
        ratings,
        evidence_comments: comments,
      })
      setSavedMsg("Evaluation scores calculated on the backend. You can still revise before final submission.")
      onEvaluated(res.submission)
    } catch (err: unknown) {
      const errObj = err as { message?: string }
      setError(errObj?.message || "Could not save ratings.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">1. Evaluate Each Output (1–5 Scale)</CardTitle>
        <CardDescription className="text-xs">
          Rate all 8 criteria per output and add written evidence. Scores are recalculated server-side.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid gap-4 lg:grid-cols-2">
            {outputs.map((out) => (
              <div key={out.id} className="space-y-2 rounded-lg border bg-slate-50/70 p-3">
                <p className="text-xs font-semibold text-slate-900">{out.label} Ratings</p>
                <div className="space-y-2">
                  {criteria.map((c) => (
                    <EvaluationCriterionCard
                      key={c.key}
                      criterion={c}
                      outputLabel={out.label}
                      value={ratings[out.id]?.[c.key] ?? 3}
                      disabled={isLocked}
                      onChange={(score) =>
                        setRatings((prev) => ({
                          ...prev,
                          [out.id]: { ...(prev[out.id] || {}), [c.key]: score },
                        }))
                      }
                    />
                  ))}
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Evidence / Comments for {out.label}
                  </label>
                  <Textarea
                    aria-label={`Evidence for ${out.label}`}
                    value={comments[out.id] ?? ""}
                    disabled={isLocked}
                    placeholder="Note specific strengths, inaccuracies, or unsupported claims..."
                    onChange={(e) => setComments((prev) => ({ ...prev, [out.id]: e.target.value }))}
                  />
                </div>
              </div>
            ))}
          </div>

          {error && <Alert variant="error">{error}</Alert>}
          {savedMsg && <Alert variant="success">{savedMsg}</Alert>}

          {!isLocked && (
            <Button type="submit" size="sm" disabled={saving}>
              <Save className="h-3.5 w-3.5" />
              {saving ? "Calculating Scores..." : "Save Ratings & Calculate Average"}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
