import { useEffect, useState } from "react"
import { Send } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { apiClient } from "@/services/apiClient"
import type {
  ComparisonOutputItem,
  ComparisonProgressData,
  StudentComparisonSubmissionData,
} from "@/types/aiTools"

export function FinalOutputSelection({
  scenarioId,
  outputs,
  submission,
  onSubmitted,
}: {
  scenarioId: string
  outputs: ComparisonOutputItem[]
  submission: StudentComparisonSubmissionData | null
  onSubmitted: (sub: StudentComparisonSubmissionData, progress: ComparisonProgressData) => void
}) {
  const isLocked = submission?.status === "submitted"
  const [selectedOutputId, setSelectedOutputId] = useState(
    submission?.final_selection?.selected_output_id || outputs[0]?.id || ""
  )
  const [reason, setReason] = useState(submission?.final_selection?.selection_reason || "")
  const [weakness, setWeakness] = useState(submission?.final_selection?.identified_weakness || "")
  const [changes, setChanges] = useState(submission?.final_selection?.required_changes || "")
  const [humanNeeded, setHumanNeeded] = useState(
    submission?.final_selection?.human_verification_needed ?? true
  )
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setSelectedOutputId(submission?.final_selection?.selected_output_id || outputs[0]?.id || "")
    setReason(submission?.final_selection?.selection_reason || "")
    setWeakness(submission?.final_selection?.identified_weakness || "")
    setChanges(submission?.final_selection?.required_changes || "")
    setHumanNeeded(submission?.final_selection?.human_verification_needed ?? true)
    setError(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId, submission?.id])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)
    try {
      const res = await apiClient.submitModule10ComparisonDecision(scenarioId, {
        selected_output_id: selectedOutputId,
        selection_reason: reason,
        identified_weakness: weakness,
        required_changes: changes,
        human_verification_needed: humanNeeded,
      })
      onSubmitted(res.submission, res.progress)
    } catch (err: unknown) {
      const errObj = err as { payload?: { validation_errors?: Record<string, string> }; message?: string }
      if (errObj?.payload?.validation_errors) {
        setError(Object.values(errObj.payload.validation_errors).join(" "))
      } else {
        setError(errObj?.message || "Could not submit final decision.")
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">3. Final Output Selection &amp; Evidence-Based Decision</CardTitle>
        <CardDescription className="text-xs">
          Select the most useful output (even if not the highest raw average) and explain your reasoning.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium">Most Useful Output</label>
            <Select
              aria-label="Most useful output"
              value={selectedOutputId}
              disabled={isLocked}
              onChange={(e) => setSelectedOutputId(e.target.value)}
              options={outputs.map((o) => ({ label: o.label, value: o.id }))}
            />
          </div>
          <div>
            <label className="mb-1 block font-medium">Why did you select this output? *</label>
            <Textarea
              aria-label="Selection reason"
              value={reason}
              disabled={isLocked}
              placeholder="Explain using accuracy, brand consistency, and audience suitability..."
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-medium">At least one weakness identified *</label>
              <Textarea
                aria-label="Identified weakness"
                value={weakness}
                disabled={isLocked}
                placeholder="What is missing or weak in your chosen output?"
                onChange={(e) => setWeakness(e.target.value)}
              />
            </div>
            <div>
              <label className="mb-1 block font-medium">Changes required before publishing *</label>
              <Textarea
                aria-label="Required changes"
                value={changes}
                disabled={isLocked}
                placeholder="What would you edit or verify before using it?"
                onChange={(e) => setChanges(e.target.value)}
              />
            </div>
          </div>
          <Checkbox
            label="Human verification is necessary before publishing this output"
            checked={humanNeeded}
            disabled={isLocked}
            onChange={(e) => setHumanNeeded(e.target.checked)}
          />

          {error && <Alert variant="error">{error}</Alert>}

          {!isLocked && (
            <Button type="submit" size="sm" disabled={submitting}>
              <Send className="h-3.5 w-3.5" />
              {submitting ? "Submitting..." : "Submit Final Comparison Decision"}
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
