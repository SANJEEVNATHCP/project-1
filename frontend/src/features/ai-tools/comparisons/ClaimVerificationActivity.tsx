import { useEffect, useState } from "react"
import { ShieldCheck } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/services/apiClient"
import type { ComparisonScenarioDetail, StudentComparisonSubmissionData } from "@/types/aiTools"

export function ClaimVerificationActivity({
  scenario,
  submission,
  onVerified,
}: {
  scenario: ComparisonScenarioDetail
  submission: StudentComparisonSubmissionData | null
  onVerified: (sub: StudentComparisonSubmissionData) => void
}) {
  const isLocked = submission?.status === "submitted"
  const statements = scenario.claim_verification?.statements || []

  const buildInitial = () => {
    const map: Record<string, string> = {}
    for (const st of statements) {
      map[st.id] = submission?.claim_verification?.classifications?.[st.id] ?? "supported"
    }
    return map
  }

  const [classifications, setClassifications] = useState<Record<string, string>>(buildInitial)
  const [additionalInfo, setAdditionalInfo] = useState(
    submission?.claim_verification?.additional_info_needed ?? ""
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setClassifications(buildInitial())
    setAdditionalInfo(submission?.claim_verification?.additional_info_needed ?? "")
    setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario.id, submission?.id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSaving(true)
    try {
      const res = await apiClient.verifyModule10ComparisonClaims(scenario.id, {
        classifications,
        additional_info_needed: additionalInfo,
      })
      onVerified(res.submission)
    } catch (err: unknown) {
      const errObj = err as { message?: string }
      setError(errObj?.message || "Could not verify claims.")
    } finally {
      setSaving(false)
    }
  }

  const results = submission?.claim_verification?.results

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          2. Factual Verification Challenge
        </CardTitle>
        <CardDescription className="text-xs">
          Classify each statement against the supplied fictional facts. Never treat plausible wording as verified evidence.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {statements.map((st) => (
            <div key={st.id} className="flex flex-col gap-2 rounded border bg-slate-50 p-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex-1 text-slate-800">&ldquo;{st.text}&rdquo;</p>
              <div className="w-full sm:w-56">
                <Select
                  aria-label={`Classify ${st.id}`}
                  value={classifications[st.id] ?? "supported"}
                  disabled={isLocked}
                  onChange={(e) => setClassifications((prev) => ({ ...prev, [st.id]: e.target.value }))}
                  options={[
                    { label: "Supported by supplied facts", value: "supported" },
                    { label: "Requires verification", value: "needs_verification" },
                    { label: "Do not publish without evidence", value: "do_not_publish" },
                  ]}
                />
              </div>
            </div>
          ))}

          <div>
            <label className="mb-1 block font-medium text-slate-700">
              What additional information would be required before publishing? *
            </label>
            <Textarea
              aria-label="Additional information required"
              value={additionalInfo}
              disabled={isLocked}
              placeholder="e.g., Official lab test reports, full INCI ingredient list..."
              onChange={(e) => setAdditionalInfo(e.target.value)}
            />
          </div>

          {error && <Alert variant="error">{error}</Alert>}

          {!isLocked && (
            <Button type="submit" size="sm" variant="outline" disabled={saving}>
              {saving ? "Checking..." : "Submit Claim Verification"}
            </Button>
          )}

          {results && results.length > 0 && (
            <div className="space-y-2 pt-2">
              <Alert variant="info" title={submission?.claim_verification?.feedback_summary || "Verification Feedback"}>
                <div className="space-y-1.5 text-xs">
                  {results.map((r) => (
                    <div key={r.id} className="flex items-start justify-between gap-2 rounded border bg-white p-2">
                      <div>
                        <p className="font-medium">{r.text}</p>
                        <p className="text-slate-600">{r.explanation}</p>
                      </div>
                      <Badge variant={r.is_correct ? "success" : "warning"}>
                        {r.is_correct ? "Accurate" : `Expected: ${r.expected_category.replace(/_/g, " ")}`}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Alert>
            </div>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
