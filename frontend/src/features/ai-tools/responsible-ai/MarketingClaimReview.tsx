import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select } from "@/components/ui/select"
import { ClaimRewriteEditor } from "./ClaimRewriteEditor"

interface ClaimItem {
  id: string
  original_statement: string
  requires_rewrite?: boolean
}

export function MarketingClaimReview({
  items,
  submitting,
  onSubmit,
}: {
  items: ClaimItem[]
  submitting: boolean
  onSubmit: (payload: Record<string, unknown>) => void
}) {
  const [statuses, setStatuses] = useState<Record<string, string>>(() =>
    Object.fromEntries(items.map((it) => [it.id, "safe_to_use"]))
  )
  const [problems, setProblems] = useState<Record<string, string>>({})
  const [rewrites, setRewrites] = useState<Record<string, string>>({})

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Review &amp; Rewrite AI Marketing Claims</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        {items.map((it) => (
          <div key={it.id} className="space-y-2 rounded border p-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="flex-1 text-slate-800">&ldquo;{it.original_statement}&rdquo;</p>
              <div className="w-full sm:w-56">
                <Select
                  aria-label={`Claim status for ${it.id}`}
                  value={statuses[it.id] ?? "safe_to_use"}
                  onChange={(e) => setStatuses((prev) => ({ ...prev, [it.id]: e.target.value }))}
                  options={[
                    { label: "Safe to use", value: "safe_to_use" },
                    { label: "Requires evidence", value: "requires_evidence" },
                    { label: "Reject or rewrite", value: "reject_or_rewrite" },
                  ]}
                />
              </div>
            </div>
            {it.requires_rewrite && (
              <ClaimRewriteEditor
                itemId={it.id}
                originalStatement={it.original_statement}
                problemValue={problems[it.id] ?? ""}
                rewriteValue={rewrites[it.id] ?? ""}
                onProblemChange={(val) => setProblems((prev) => ({ ...prev, [it.id]: val }))}
                onRewriteChange={(val) => setRewrites((prev) => ({ ...prev, [it.id]: val }))}
              />
            )}
          </div>
        ))}
        <Button
          type="button"
          size="sm"
          disabled={submitting}
          onClick={() => onSubmit({ statuses, problems, rewrites })}
        >
          {submitting ? "Evaluating..." : "Submit Claim Review & Rewrites"}
        </Button>
      </CardContent>
    </Card>
  )
}
