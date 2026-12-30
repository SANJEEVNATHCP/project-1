import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

interface BiasItem {
  id: string
  recommendation: string
  assumption_options: string[]
}

export function BiasIdentificationActivity({
  items,
  submitting,
  onSubmit,
}: {
  items: BiasItem[]
  submitting: boolean
  onSubmit: (payload: Record<string, unknown>) => void
}) {
  const item = items[0]
  const [selectedIdx, setSelectedIdx] = useState(0)
  const [whyBiased, setWhyBiased] = useState("")
  const [missingEvidence, setMissingEvidence] = useState("")
  const [rewrite, setRewrite] = useState("")

  if (!item) return null

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Identify &amp; Rewrite Biased AI Recommendation</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="rounded border bg-amber-50/50 p-3 text-slate-800">
          <strong>AI Recommendation:</strong> &ldquo;{item.recommendation}&rdquo;
        </div>
        <div>
          <label className="mb-1 block font-medium">1. Identify the problematic assumption</label>
          <Select
            aria-label="Problematic assumption"
            value={String(selectedIdx)}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            options={item.assumption_options.map((opt, idx) => ({ label: opt, value: String(idx) }))}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium">2. Why is this unfair or unreliable? *</label>
          <Textarea
            aria-label="Why biased"
            value={whyBiased}
            placeholder="Explain why stereotyping age or income is unfair and inaccurate..."
            onChange={(e) => setWhyBiased(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium">3. What evidence is missing? *</label>
          <Textarea
            aria-label="Missing evidence"
            value={missingEvidence}
            placeholder="e.g., Actual adult skincare survey or conversion data..."
            onChange={(e) => setMissingEvidence(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block font-medium">4. Inclusive, evidence-based rewrite *</label>
          <Textarea
            aria-label="Inclusive rewrite"
            value={rewrite}
            placeholder="Rewrite using relevant skincare needs without demographic stereotypes..."
            onChange={(e) => setRewrite(e.target.value)}
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={submitting}
          onClick={() =>
            onSubmit({
              selected_assumption_index: selectedIdx,
              why_biased: whyBiased,
              missing_evidence: missingEvidence,
              rewrite,
            })
          }
        >
          {submitting ? "Evaluating..." : "Submit Bias Evaluation"}
        </Button>
      </CardContent>
    </Card>
  )
}
