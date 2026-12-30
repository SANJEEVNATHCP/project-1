import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"

export function HumanReviewChecklist({
  items,
  submitting,
  onSubmit,
}: {
  items: string[]
  submitting: boolean
  onSubmit: (payload: Record<string, unknown>) => void
}) {
  const [checked, setChecked] = useState<boolean[]>(() => items.map(() => false))
  const [issueExplanation, setIssueExplanation] = useState("")

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Final 10-Point Responsible AI Pre-Publication Checklist</CardTitle>
        <CardDescription className="text-xs">
          Educational simulation only — approving this checklist does not publish real marketing content.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-xs">
        <div className="grid gap-2 sm:grid-cols-2">
          {items.map((label, idx) => (
            <Checkbox
              key={idx}
              label={`${idx + 1}. ${label}`}
              checked={checked[idx] ?? false}
              onChange={(e) => {
                const next = [...checked]
                next[idx] = e.target.checked
                setChecked(next)
              }}
            />
          ))}
        </div>
        <div>
          <label className="mb-1 block font-medium">
            Explain at least one important issue found in the fictional campaign assets *
          </label>
          <Textarea
            aria-label="Important issue explanation"
            value={issueExplanation}
            placeholder="Describe the unverified claim, privacy risk, or missing spend data you spotted..."
            onChange={(e) => setIssueExplanation(e.target.value)}
          />
        </div>
        <Button
          type="button"
          size="sm"
          disabled={submitting}
          onClick={() => onSubmit({ checked_items: checked, issue_explanation: issueExplanation })}
        >
          {submitting ? "Submitting..." : "Complete Responsible AI Review"}
        </Button>
      </CardContent>
    </Card>
  )
}
